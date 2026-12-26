import 'dart:math' as math;
import 'dart:typed_data';
import '../../../../core/result/result.dart';
import '../../domain/entities/raw_pcm_buffer.dart';
import '../../domain/entities/voice_feature_payload.dart';
import '../../domain/interfaces/voice_pipeline_interfaces.dart';
import 'edge_extractor_weights_v1.dart';

double _clamp(double value, double lo, double hi) =>
    value > hi ? hi : (value < lo ? lo : value);

double _log10(double value) => math.log(value) / math.ln10;

double _tanh(double value) {
  if (value > 20.0) return 1.0;
  if (value < -20.0) return -1.0;
  final ePos = math.exp(value);
  final eNeg = math.exp(-value);
  return (ePos - eNeg) / (ePos + eNeg);
}

double _linearPercentile(Float64List sorted, double q) {
  final n = sorted.length;
  if (n == 0) return 0.0;
  if (n == 1) return sorted[0];
  final idx = q * (n - 1);
  final lo = idx.floor();
  final hi = idx.ceil();
  final frac = idx - lo;
  return sorted[lo] * (1.0 - frac) + sorted[hi] * frac;
}

final class _EdgeDspTables {
  _EdgeDspTables() {
    const n = EdgeExtractorWeightsV1.frameSize;
    const nBins = n ~/ 2 + 1;
    const log2N = 9;
    const melBands = EdgeExtractorWeightsV1.melBands;
    const mfccCount = EdgeExtractorWeightsV1.mfccCount;
    const targetSr = EdgeExtractorWeightsV1.targetSampleRateHz;

    hamming = Float64List(n);
    for (var i = 0; i < n; i++) {
      hamming[i] = 0.54 - 0.46 * math.cos((2.0 * math.pi * i) / (n - 1));
    }

    bitRev = Int32List(n);
    for (var i = 0; i < n; i++) {
      var b = 0;
      var x = i;
      for (var s = 0; s < log2N; s++) {
        b = (b << 1) | (x & 1);
        x >>= 1;
      }
      bitRev[i] = b;
    }

    twiddleCos = List<Float64List>.generate(log2N, (stageIdx) {
      final m = 1 << (stageIdx + 1);
      final half = m >> 1;
      final arr = Float64List(half);
      for (var j = 0; j < half; j++) {
        arr[j] = math.cos((-2.0 * math.pi * j) / m);
      }
      return arr;
    }, growable: false);

    twiddleSin = List<Float64List>.generate(log2N, (stageIdx) {
      final m = 1 << (stageIdx + 1);
      final half = m >> 1;
      final arr = Float64List(half);
      for (var j = 0; j < half; j++) {
        arr[j] = math.sin((-2.0 * math.pi * j) / m);
      }
      return arr;
    }, growable: false);

    freqs = Float64List(nBins);
    for (var k = 0; k < nBins; k++) {
      freqs[k] = k * (targetSr / n);
    }

    final melLow =
        2595.0 * _log10(1.0 + EdgeExtractorWeightsV1.fLowHz / 700.0);
    final melHigh =
        2595.0 * _log10(1.0 + EdgeExtractorWeightsV1.fHighHz / 700.0);
    final fc = Float64List(melBands + 2);
    for (var p = 0; p < melBands + 2; p++) {
      final melP = melLow + p * (melHigh - melLow) / (melBands + 1);
      fc[p] = 700.0 * (math.pow(10.0, melP / 2595.0).toDouble() - 1.0);
    }

    melFilterbank = List<Float64List>.generate(melBands, (m) {
      final row = Float64List(nBins);
      for (var k = 0; k < nBins; k++) {
        final f = freqs[k];
        final left = (f - fc[m]) / (fc[m + 1] - fc[m]);
        final right = (fc[m + 2] - f) / (fc[m + 2] - fc[m + 1]);
        row[k] = math.max(0.0, math.min(left, right));
      }
      return row;
    }, growable: false);

    dctMatrix = List<Float64List>.generate(mfccCount, (c) {
      final row = Float64List(melBands);
      final scale = c == 0
          ? math.sqrt(1.0 / melBands)
          : math.sqrt(2.0 / melBands);
      for (var m = 0; m < melBands; m++) {
        row[m] = scale * math.cos(math.pi * c * (m + 0.5) / melBands);
      }
      return row;
    }, growable: false);

    mask2000to6000 = List<bool>.generate(
      nBins,
      (k) => freqs[k] >= 2000.0 && freqs[k] <= 6000.0,
      growable: false,
    );
    mask80to1000 = List<bool>.generate(
      nBins,
      (k) => freqs[k] >= 80.0 && freqs[k] <= 1000.0,
      growable: false,
    );
    mask3000to7600 = List<bool>.generate(
      nBins,
      (k) => freqs[k] >= 3000.0 && freqs[k] <= 7600.0,
      growable: false,
    );
    mask350to1100 = List<bool>.generate(
      nBins,
      (k) => freqs[k] >= 350.0 && freqs[k] <= 1100.0,
      growable: false,
    );
  }

  late final Float64List hamming;
  late final Int32List bitRev;
  late final List<Float64List> twiddleCos;
  late final List<Float64List> twiddleSin;
  late final Float64List freqs;
  late final List<Float64List> melFilterbank;
  late final List<Float64List> dctMatrix;
  late final List<bool> mask2000to6000;
  late final List<bool> mask80to1000;
  late final List<bool> mask3000to7600;
  late final List<bool> mask350to1100;
}

/// Pure Dart first-principles DSP extractor (v0.4.0) mirroring `EdgeVoiceExtractor`
/// in `float64` (`Float64List`) with strict `RawPcmBuffer.wipe()` hygiene.
final class DspEdgeFeatureExtractor implements EdgeFeatureExtractor {
  const DspEdgeFeatureExtractor();

  static final _EdgeDspTables _tables = _EdgeDspTables();

  @override
  String get extractorVersion => EdgeExtractorWeightsV1.extractorVersion;

  static Float64List _resampleLinear16k(Float64List samples, int sampleRateHz) {
    const targetSr = EdgeExtractorWeightsV1.targetSampleRateHz;
    if (sampleRateHz == targetSr) {
      return Float64List.fromList(samples);
    }
    final nIn = samples.length;
    final mOut = math.max(1, ((nIn * targetSr) / sampleRateHz).round());
    final out = Float64List(mOut);
    if (mOut == 1) {
      out[0] = samples[0];
      return out;
    }
    final step = (nIn - 1) / (mOut - 1);
    for (var i = 0; i < mOut; i++) {
      final pos = i * step;
      final i0 = pos.floor();
      final i1 = math.min(nIn - 1, i0 + 1);
      final frac = pos - i0;
      out[i] = samples[i0] * (1.0 - frac) + samples[i1] * frac;
    }
    return out;
  }

  static Float64List _radix2PowerSpectrum(
    Float64List peSource,
    int start,
    _EdgeDspTables t,
  ) {
    const n = EdgeExtractorWeightsV1.frameSize;
    const nBins = n ~/ 2 + 1;
    final xr = Float64List(n);
    final xi = Float64List(n);
    for (var i = 0; i < n; i++) {
      final srcIdx = t.bitRev[i];
      xr[i] = peSource[start + srcIdx] * t.hamming[srcIdx];
    }

    for (var s = 0; s < t.twiddleCos.length; s++) {
      final m = 1 << (s + 1);
      final half = m >> 1;
      final wr = t.twiddleCos[s];
      final wi = t.twiddleSin[s];
      for (var block = 0; block < n; block += m) {
        for (var j = 0; j < half; j++) {
          final idx1 = block + j;
          final idx2 = idx1 + half;
          final ur = xr[idx1];
          final ui = xi[idx1];
          final vr = xr[idx2];
          final vi = xi[idx2];
          final tr = wr[j] * vr - wi[j] * vi;
          final ti = wr[j] * vi + wi[j] * vr;
          xr[idx1] = ur + tr;
          xi[idx1] = ui + ti;
          xr[idx2] = ur - tr;
          xi[idx2] = ui - ti;
        }
      }
    }

    final power = Float64List(nBins);
    for (var k = 0; k < nBins; k++) {
      power[k] = (xr[k] * xr[k] + xi[k] * xi[k]) / n;
    }
    return power;
  }

  /// Extracts the unstandardized 49-dimensional raw feature vector (`float64`).
  Float64List extractRaw49(Float64List samples, int sampleRateHz) {
    final nIn = samples.length;
    if (nIn == 0) {
      throw StateError('NON_FINITE_PCM: Audio samples must be non-empty.');
    }
    if (sampleRateHz <= 0) {
      throw StateError('INVALID_SAMPLE_RATE: sampleRateHz must be positive.');
    }
    final durationMs = ((nIn / sampleRateHz) * 1000.0).round();
    if (durationMs < 1000 || durationMs > 300000) {
      throw StateError('INVALID_DURATION: durationMs=$durationMs');
    }

    var sumSq = 0.0;
    var noiseSq = 0.0;
    for (var i = 0; i < nIn; i++) {
      final s = samples[i];
      if (!s.isFinite) {
        throw StateError('NON_FINITE_PCM: Sample at $i is non-finite.');
      }
      final sq = s * s;
      sumSq += sq;
      if (s.abs() < 0.02) {
        noiseSq += sq;
      }
    }
    final rmsIn = math.sqrt(sumSq / nIn);
    if (rmsIn < 1e-4) {
      throw StateError('SILENT_AUDIO: Input RMS below 1e-4.');
    }
    final noiseRms = math.max(1e-5, math.sqrt(noiseSq / nIn));
    final snrDb = _clamp(20.0 * _log10(rmsIn / noiseRms), -30.0, 120.0);

    final t = _tables;
    const targetSr = EdgeExtractorWeightsV1.targetSampleRateHz;
    const nFft = EdgeExtractorWeightsV1.frameSize;
    const hop = EdgeExtractorWeightsV1.hopSize;
    const maxFrames = EdgeExtractorWeightsV1.maxFrames;
    const preEmph = EdgeExtractorWeightsV1.preEmphasis;
    const melBands = EdgeExtractorWeightsV1.melBands;
    const mfccCount = EdgeExtractorWeightsV1.mfccCount;
    const nBins = nFft ~/ 2 + 1;

    var y = _resampleLinear16k(samples, sampleRateHz);
    var yPe = Float64List(y.length);
    yPe[0] = y[0];
    for (var i = 1; i < y.length; i++) {
      yPe[i] = y[i] - preEmph * y[i - 1];
    }

    if (y.length < nFft) {
      final paddedY = Float64List(nFft);
      final paddedYPe = Float64List(nFft);
      for (var i = 0; i < y.length; i++) {
        paddedY[i] = y[i];
        paddedYPe[i] = yPe[i];
      }
      y = paddedY;
      yPe = paddedYPe;
    }

    final fTotal = 1 + ((y.length - nFft) ~/ hop);
    final starts = fTotal <= maxFrames
        ? Int32List.fromList(
            List<int>.generate(fTotal, (f) => f * hop, growable: false),
          )
        : Int32List.fromList(
            List<int>.generate(
              maxFrames,
              (k) => ((k * (fTotal - 1)) / (maxFrames - 1)).floor() * hop,
              growable: false,
            ),
          );

    final fCount = starts.length;
    final durS = y.length / targetSr;
    final dt = durS / fCount;

    final powerFrames = List<Float64List>.generate(
      fCount,
      (f) => _radix2PowerSpectrum(yPe, starts[f], t),
      growable: false,
    );

    final mfccFrames = List<Float64List>.generate(fCount, (f) {
      final pRow = powerFrames[f];
      final logMel = Float64List(melBands);
      for (var m = 0; m < melBands; m++) {
        final fbRow = t.melFilterbank[m];
        var acc = 0.0;
        for (var k = 0; k < nBins; k++) {
          acc += pRow[k] * fbRow[k];
        }
        logMel[m] = math.log(math.max(1e-10, acc));
      }
      final mfccRow = Float64List(mfccCount);
      for (var c = 0; c < mfccCount; c++) {
        final dctRow = t.dctMatrix[c];
        var acc = 0.0;
        for (var m = 0; m < melBands; m++) {
          acc += logMel[m] * dctRow[m];
        }
        mfccRow[c] = acc;
      }
      return mfccRow;
    }, growable: false);

    final frameRms = Float64List(fCount);
    for (var f = 0; f < fCount; f++) {
      final st = starts[f];
      var sq = 0.0;
      for (var n = 0; n < nFft; n++) {
        final v = y[st + n];
        sq += v * v;
      }
      frameRms[f] = math.sqrt(sq / nFft);
    }

    final sortedRms = Float64List.fromList(frameRms)..sort();
    final p75Rms = _linearPercentile(sortedRms, 0.75);
    final thetaE = math.max(0.008, 0.20 * p75Rms);

    final active = List<bool>.filled(fCount, false, growable: false);
    final actIndices = <int>[];
    for (var f = 0; f < fCount; f++) {
      if (frameRms[f] >= thetaE) {
        active[f] = true;
        actIndices.add(f);
      }
    }
    final actIdx = actIndices.length >= 3
        ? actIndices
        : List<int>.generate(fCount, (f) => f, growable: false);

    final mfccMean = Float64List(mfccCount);
    final mfccStd = Float64List(mfccCount);
    for (var c = 0; c < mfccCount; c++) {
      var sum = 0.0;
      for (final f in actIdx) {
        sum += mfccFrames[f][c];
      }
      final mean = sum / actIdx.length;
      mfccMean[c] = mean;
      var varSum = 0.0;
      for (final f in actIdx) {
        final d = mfccFrames[f][c] - mean;
        varSum += d * d;
      }
      mfccStd[c] = math.sqrt(varSum / actIdx.length);
    }

    // Autocorrelation F0, HNR, Jitter & Shimmer
    final tauMin = (targetSr / EdgeExtractorWeightsV1.f0MaxHz).floor(); // 35
    final tauMax = (targetSr / EdgeExtractorWeightsV1.f0MinHz).floor(); // 246
    final nLags = tauMax - tauMin + 1;
    final rBuf = Float64List(nLags);
    final x0 = Float64List(nFft);

    final f0Voiced = <double>[];
    final hnrVoiced = <double>[];
    final ampVoiced = <double>[];

    for (var f = 0; f < fCount; f++) {
      final st = starts[f];
      var frameMean = 0.0;
      for (var n = 0; n < nFft; n++) {
        frameMean += y[st + n];
      }
      frameMean /= nFft;
      for (var n = 0; n < nFft; n++) {
        x0[n] = y[st + n] - frameMean;
      }

      var jBest = 0;
      var rPeak = double.negativeInfinity;
      for (var j = 0; j < nLags; j++) {
        final tau = tauMin + j;
        final limit = nFft - tau;
        var num = 0.0;
        var aa = 0.0;
        var bb = 0.0;
        for (var n = 0; n < limit; n++) {
          final a = x0[n];
          final b = x0[n + tau];
          num += a * b;
          aa += a * a;
          bb += b * b;
        }
        final rVal = num / (math.sqrt(aa * bb) + 1e-12);
        rBuf[j] = rVal;
        if (rVal > rPeak) {
          rPeak = rVal;
          jBest = j;
        }
      }

      if (rPeak >= EdgeExtractorWeightsV1.voicingCorrThreshold &&
          frameRms[f] >= 0.01) {
        final tauBest = tauMin + jBest;
        double tauRef;
        if (tauBest > tauMin && tauBest < tauMax) {
          final rM1 = rBuf[jBest - 1];
          final rP1 = rBuf[jBest + 1];
          final denom = 2.0 * (rM1 - 2.0 * rPeak + rP1);
          final delta = denom.abs() > 1e-9
              ? _clamp((rM1 - rP1) / denom, -0.5, 0.5)
              : 0.0;
          tauRef = tauBest + delta;
        } else {
          tauRef = tauBest.toDouble();
        }
        final f0F = targetSr / tauRef;
        final rC = _clamp(rPeak, 1e-4, 0.9999);
        final hnrF = 10.0 * _log10(rC / (1.0 - rC));
        f0Voiced.add(f0F);
        hnrVoiced.add(hnrF);
        ampVoiced.add(frameRms[f]);
      }
    }

    final nVoiced = f0Voiced.length;
    double pitchF0Hz;
    double hnrDbMean;
    double hnrDbStd;
    double f0StdHz;
    double f0IqrHz;
    double jitterPercent;
    double shimmerPercent;

    if (nVoiced > 0) {
      final f0Sorted = Float64List.fromList(f0Voiced)..sort();
      pitchF0Hz = _clamp(_linearPercentile(f0Sorted, 0.5), 40.0, 1000.0);

      var hnrSum = 0.0;
      for (final h in hnrVoiced) {
        hnrSum += h;
      }
      hnrDbMean = hnrSum / nVoiced;

      if (nVoiced >= 2) {
        var hnrVar = 0.0;
        for (final h in hnrVoiced) {
          final d = h - hnrDbMean;
          hnrVar += d * d;
        }
        hnrDbStd = math.sqrt(hnrVar / nVoiced);

        var f0Sum = 0.0;
        for (final v in f0Voiced) {
          f0Sum += v;
        }
        final f0Mean = f0Sum / nVoiced;
        var f0Var = 0.0;
        for (final v in f0Voiced) {
          final d = v - f0Mean;
          f0Var += d * d;
        }
        f0StdHz = math.sqrt(f0Var / nVoiced);
        f0IqrHz = _linearPercentile(f0Sorted, 0.75) -
            _linearPercentile(f0Sorted, 0.25);

        var periodSum = 0.0;
        var periodDiffSum = 0.0;
        var ampSum = 0.0;
        var ampDiffSum = 0.0;
        var prevPeriod = 1.0 / f0Voiced[0];
        periodSum += prevPeriod;
        ampSum += ampVoiced[0];
        for (var i = 1; i < nVoiced; i++) {
          final p = 1.0 / f0Voiced[i];
          periodSum += p;
          periodDiffSum += (p - prevPeriod).abs();
          prevPeriod = p;

          ampSum += ampVoiced[i];
          ampDiffSum += (ampVoiced[i] - ampVoiced[i - 1]).abs();
        }
        final meanPeriod = periodSum / nVoiced;
        final meanPeriodDiff = periodDiffSum / (nVoiced - 1);
        jitterPercent = _clamp(
          100.0 * meanPeriodDiff / math.max(1e-6, meanPeriod),
          0.0,
          100.0,
        );

        final meanAmp = ampSum / nVoiced;
        final meanAmpDiff = ampDiffSum / (nVoiced - 1);
        shimmerPercent = _clamp(
          100.0 * meanAmpDiff / math.max(1e-6, meanAmp),
          0.0,
          100.0,
        );
      } else {
        hnrDbStd = 0.0;
        f0StdHz = 0.0;
        f0IqrHz = 0.0;
        jitterPercent = 0.0;
        shimmerPercent = 0.0;
      }
    } else {
      pitchF0Hz = 150.0;
      hnrDbMean = 0.0;
      hnrDbStd = 0.0;
      f0StdHz = 0.0;
      f0IqrHz = 0.0;
      jitterPercent = 0.0;
      shimmerPercent = 0.0;
    }

    // 20 Descriptors u[0..19]
    final voicedRatio = nVoiced / fCount;
    final firstAct = actIdx.first;
    final lastAct = actIdx.last;
    var pauseRatio = 0.0;
    var pauseRatePerSec = 0.0;
    if (lastAct > firstAct) {
      final spanLen = lastAct - firstAct + 1;
      var pauseCount = 0;
      var pauseRuns = 0;
      var inRun = false;
      var runLen = 0;
      var runStart = 0;
      for (var idxP = 0; idxP < spanLen; idxP++) {
        final isP = frameRms[firstAct + idxP] < thetaE;
        if (isP) {
          pauseCount++;
          if (!inRun) {
            inRun = true;
            runStart = idxP;
            runLen = 1;
          } else {
            runLen++;
          }
        } else if (inRun) {
          if (runStart > 0 && (runLen * dt) >= 0.08) {
            pauseRuns++;
          }
          inRun = false;
          runLen = 0;
        }
      }
      if (inRun &&
          runStart > 0 &&
          (runStart + runLen) < spanLen &&
          (runLen * dt) >= 0.08) {
        pauseRuns++;
      }
      pauseRatio = pauseCount / spanLen;
      pauseRatePerSec = pauseRuns / math.max(1.0, durS);
    }

    var burstSum = 0.0;
    var burstCount = 0;
    var burstLen = 0;
    for (var f = 0; f < fCount; f++) {
      if (active[f]) {
        burstLen++;
      } else if (burstLen > 0) {
        burstSum += burstLen * dt;
        burstCount++;
        burstLen = 0;
      }
    }
    if (burstLen > 0) {
      burstSum += burstLen * dt;
      burstCount++;
    }
    final meanBurstDurationSec = burstCount > 0 ? burstSum / burstCount : 0.0;

    final eSpec = Float64List(fCount);
    for (var f = 0; f < fCount; f++) {
      final pRow = powerFrames[f];
      var s = 0.0;
      for (var k = 0; k < nBins; k++) {
        s += pRow[k];
      }
      eSpec[f] = s + 1e-12;
    }

    var centroidSum = 0.0;
    var rolloffSum = 0.0;
    var tiltSum = 0.0;
    var highTurbSum = 0.0;
    var wheezeSum = 0.0;
    final wheezeBinCount = t.mask350to1100.where((b) => b).length;

    for (final f in actIdx) {
      final pRow = powerFrames[f];
      final eF = eSpec[f];
      var weightedFreq = 0.0;
      var cum = 0.0;
      final threshold = 0.85 * eF;
      var rolloffAssigned = false;
      var rolloffFreq = t.freqs[nBins - 1];

      var eHigh = 0.0;
      var eLow = 0.0;
      var eTurb = 0.0;
      var wheezeSumF = 0.0;
      var wheezeMaxF = 0.0;

      for (var k = 0; k < nBins; k++) {
        final pk = pRow[k];
        weightedFreq += t.freqs[k] * pk;
        cum += pk;
        if (!rolloffAssigned && cum >= threshold) {
          rolloffFreq = t.freqs[k];
          rolloffAssigned = true;
        }
        if (t.mask2000to6000[k]) eHigh += pk;
        if (t.mask80to1000[k]) eLow += pk;
        if (t.mask3000to7600[k]) eTurb += pk;
        if (t.mask350to1100[k]) {
          wheezeSumF += pk;
          if (pk > wheezeMaxF) wheezeMaxF = pk;
        }
      }

      centroidSum += (weightedFreq / eF) / 1000.0;
      rolloffSum += rolloffFreq / 1000.0;
      tiltSum += _log10((eHigh + 1e-12) / (eLow + 1e-12));
      highTurbSum += eTurb / eF;
      final wheezeMeanF = wheezeBinCount > 0 ? (wheezeSumF / wheezeBinCount) : 0.0;
      wheezeSum += wheezeMaxF / (wheezeMeanF + 1e-12);
    }

    final actLen = actIdx.length;
    final spectralCentroidKhz = centroidSum / actLen;
    final spectralRolloff85Khz = rolloffSum / actLen;
    final spectralTilt = tiltSum / actLen;
    final highBandTurbulenceRatio = highTurbSum / actLen;
    final wheezeBandModulation = wheezeSum / actLen;

    var spectralFluxMean = 0.0;
    if (fCount >= 2) {
      var fluxSum = 0.0;
      var fluxCount = 0;
      for (final f in actIdx) {
        if (f >= 1) {
          final pCurr = powerFrames[f];
          final pPrev = powerFrames[f - 1];
          final eCurr = eSpec[f];
          final ePrev = eSpec[f - 1];
          var diffSq = 0.0;
          for (var k = 0; k < nBins; k++) {
            final d = (pCurr[k] / eCurr) - (pPrev[k] / ePrev);
            diffSq += d * d;
          }
          fluxSum += math.sqrt(diffSq);
          fluxCount++;
        }
      }
      if (fluxCount > 0) {
        spectralFluxMean = fluxSum / fluxCount;
      }
    }

    // ZCR on active frames
    final zcrAct = Float64List(actLen);
    var zcrSum = 0.0;
    for (var i = 0; i < actLen; i++) {
      final st = starts[actIdx[i]];
      var zc = 0;
      for (var n = 1; n < nFft; n++) {
        final sPrev = y[st + n - 1];
        final sCurr = y[st + n];
        if ((sPrev >= 0.0 && sCurr < 0.0) || (sPrev < 0.0 && sCurr >= 0.0)) {
          zc++;
        }
      }
      final z = zc / (nFft - 1);
      zcrAct[i] = z;
      zcrSum += z;
    }
    final zcrMean = zcrSum / actLen;
    var zcrStd = 0.0;
    if (actLen >= 2) {
      var zVar = 0.0;
      for (var i = 0; i < actLen; i++) {
        final d = zcrAct[i] - zcrMean;
        zVar += d * d;
      }
      zcrStd = math.sqrt(zVar / actLen);
    }

    // 3-8 Hz energy modulation via direct DFT on detrended frame RMS
    final maxK = fCount ~/ 2;
    var energyMod3to8 = 0.0;
    if (maxK >= 1) {
      var meanFrameRms = 0.0;
      for (var f = 0; f < fCount; f++) {
        meanFrameRms += frameRms[f];
      }
      meanFrameRms /= fCount;
      final eDetrend = Float64List(fCount);
      for (var f = 0; f < fCount; f++) {
        eDetrend[f] = frameRms[f] - meanFrameRms;
      }

      var totalEnv = 0.0;
      var bandEnv = 0.0;
      for (var k = 1; k <= maxK; k++) {
        var re = 0.0;
        var im = 0.0;
        final baseAngle = (-2.0 * math.pi * k) / fCount;
        for (var f = 0; f < fCount; f++) {
          final ang = baseAngle * f;
          re += math.cos(ang) * eDetrend[f];
          im += math.sin(ang) * eDetrend[f];
        }
        final pEnv = re * re + im * im;
        totalEnv += pEnv;
        final fMod = k / (fCount * dt);
        if (fMod >= 3.0 && fMod <= 8.0) {
          bandEnv += pEnv;
        }
      }
      energyMod3to8 = bandEnv / (totalEnv + 1e-12);
    }

    // Log energy mean & std over all frames
    final logE = Float64List(fCount);
    var logESum = 0.0;
    for (var f = 0; f < fCount; f++) {
      final le = math.log(math.max(1e-6, frameRms[f]));
      logE[f] = le;
      logESum += le;
    }
    final logEnergyMean = logESum / fCount;
    var logEVar = 0.0;
    for (var f = 0; f < fCount; f++) {
      final d = logE[f] - logEnergyMean;
      logEVar += d * d;
    }
    final logEnergyStd = math.sqrt(logEVar / fCount);

    final out = Float64List(49);
    for (var i = 0; i < 13; i++) {
      out[i] = mfccMean[i];
      out[13 + i] = mfccStd[i];
    }
    out[26] = pitchF0Hz;
    out[27] = jitterPercent;
    out[28] = shimmerPercent;
    out[29] = voicedRatio;
    out[30] = pauseRatio;
    out[31] = pauseRatePerSec;
    out[32] = meanBurstDurationSec;
    out[33] = hnrDbMean;
    out[34] = hnrDbStd;
    out[35] = spectralCentroidKhz;
    out[36] = spectralRolloff85Khz;
    out[37] = spectralFluxMean;
    out[38] = spectralTilt;
    out[39] = highBandTurbulenceRatio;
    out[40] = wheezeBandModulation;
    out[41] = f0StdHz;
    out[42] = f0IqrHz;
    out[43] = zcrMean;
    out[44] = zcrStd;
    out[45] = energyMod3to8;
    out[46] = logEnergyMean;
    out[47] = logEnergyStd;
    out[48] = snrDb;

    for (var i = 0; i < 49; i++) {
      if (!out[i].isFinite) {
        throw StateError('NON_FINITE_FEATURE: raw49[$i] is not finite.');
      }
    }
    return out;
  }

  /// Computes the 32-dim edge embedding from a 49-dim raw feature vector.
  Float64List computeEmbedding32(Float64List raw49) {
    final z49 = Float64List(49);
    for (var i = 0; i < 49; i++) {
      final std = math.max(EdgeExtractorWeightsV1.scalerStd49[i], 1e-6);
      final z = (raw49[i] - EdgeExtractorWeightsV1.scalerMean49[i]) / std;
      z49[i] = _clamp(z, -8.0, 8.0);
    }

    final emb = Float64List(32);
    for (var j = 0; j < 16; j++) {
      emb[j] = z49[EdgeExtractorWeightsV1.domainIndices16[j]];
    }
    for (var r = 0; r < 16; r++) {
      final row = EdgeExtractorWeightsV1.projectionWeights16x49[r];
      var acc = EdgeExtractorWeightsV1.projectionBias16[r];
      for (var c = 0; c < 49; c++) {
        acc += row[c] * z49[c];
      }
      emb[16 + r] = _tanh(acc);
    }
    for (var i = 0; i < 32; i++) {
      if (!emb[i].isFinite) {
        throw StateError('NON_FINITE_EMBEDDING: emb[$i] is not finite.');
      }
    }
    return emb;
  }

  @override
  Future<Result<VoiceFeaturePayload, AppFailure>> extract({
    required RawPcmBuffer buffer,
    required String idempotencyKey,
    required String pseudonymousSubjectId,
    required String platform,
    required DateTime recordedAtUtc,
    required int clientTimezoneOffsetMinutes,
  }) async {
    try {
      if (buffer.sampleRateHz <= 0) {
        return const FailureResult(
          AudioQualityFailure(
            code: 'INVALID_SAMPLE_RATE',
            messageKey: 'audio.errorCorrupt',
          ),
        );
      }
      final samples = buffer.readSamples();
      final durationMs = buffer.durationMs;
      if (samples.isEmpty || durationMs < 1000 || durationMs > 300000) {
        return const FailureResult(
          AudioQualityFailure(
            code: 'INVALID_DURATION',
            messageKey: 'audio.errorDuration',
          ),
        );
      }

      var sumSq = 0.0;
      for (var i = 0; i < samples.length; i++) {
        final s = samples[i];
        if (!s.isFinite) {
          return const FailureResult(
            AudioQualityFailure(
              code: 'NON_FINITE_PCM',
              messageKey: 'audio.errorCorrupt',
            ),
          );
        }
        sumSq += s * s;
      }
      final rms = math.sqrt(sumSq / samples.length);
      if (rms < 1e-4) {
        return const FailureResult(
          AudioQualityFailure(
            code: 'SILENT_AUDIO',
            messageKey: 'audio.errorSilence',
          ),
        );
      }

      final raw49 = extractRaw49(samples, buffer.sampleRateHz);
      final emb32 = computeEmbedding32(raw49);

      return Success(
        VoiceFeaturePayload(
          idempotencyKey: idempotencyKey,
          pseudonymousSubjectId: pseudonymousSubjectId,
          recordedAtUtc: recordedAtUtc.toUtc(),
          clientTimezoneOffsetMinutes: clientTimezoneOffsetMinutes,
          platform: platform,
          extractorVersion: extractorVersion,
          audioMetrics: AudioMetrics(
            durationMs: durationMs,
            sampleRateHz: buffer.sampleRateHz,
            snrDb: raw49[48],
          ),
          features: AcousticFeatures(
            mfccMean: List<double>.generate(
              13,
              (i) => raw49[i],
              growable: false,
            ),
            mfccStd: List<double>.generate(
              13,
              (i) => raw49[13 + i],
              growable: false,
            ),
            pitchF0Hz: raw49[26],
            jitterPercent: raw49[27],
            shimmerPercent: raw49[28],
            embedding: List<double>.generate(
              32,
              (i) => emb32[i],
              growable: false,
            ),
          ),
        ),
      );
    } finally {
      buffer.wipe();
    }
  }
}
