import { Result } from '../core/result.mjs';
import { EDGE_EXTRACTOR_WEIGHTS_V1 } from './edge_extractor_weights_v1.mjs';

export class RawPcmBuffer {
  constructor(samples, sampleRateHz = 16000) {
    this._samples = new Float32Array(samples);
    this.sampleRateHz = sampleRateHz;
    this._wiped = false;
  }

  get isWiped() {
    return this._wiped;
  }

  get durationMs() {
    return Math.round((this._samples.length / this.sampleRateHz) * 1000);
  }

  readSamples() {
    if (this._wiped) {
      throw new Error('Cannot read RawPcmBuffer after wipe()');
    }
    return this._samples;
  }

  wipe() {
    if (this._wiped) return;
    this._samples.fill(0);
    this._wiped = true;
  }
}

export class EdgeFeatureExtractor {
  get extractorVersion() {
    throw new Error('Abstract getter extractorVersion must be implemented');
  }

  async extract(_params) {
    throw new Error('Abstract method extract() must be implemented');
  }
}

function clampVal(val, lo, hi) {
  return val > hi ? hi : val < lo ? lo : val;
}

function linearPercentile(sortedArr, q) {
  const n = sortedArr.length;
  if (n === 0) return 0.0;
  if (n === 1) return sortedArr[0];
  const idx = q * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sortedArr[lo] * (1.0 - frac) + sortedArr[hi] * frac;
}

function buildWebDspTables() {
  const cfg = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig;
  const n = cfg.frameSize;
  const nBins = (n >> 1) + 1;
  const log2N = 9;
  const melBands = cfg.melBands;
  const mfccCount = cfg.mfccCount;
  const targetSr = cfg.targetSampleRateHz;

  const hamming = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    hamming[i] = 0.54 - 0.46 * Math.cos((2.0 * Math.PI * i) / (n - 1));
  }

  const bitRev = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let b = 0;
    let x = i;
    for (let s = 0; s < log2N; s++) {
      b = (b << 1) | (x & 1);
      x >>= 1;
    }
    bitRev[i] = b;
  }

  const twiddleCos = [];
  const twiddleSin = [];
  for (let s = 1; s <= log2N; s++) {
    const m = 1 << s;
    const half = m >> 1;
    const wc = new Float64Array(half);
    const ws = new Float64Array(half);
    for (let j = 0; j < half; j++) {
      const ang = (-2.0 * Math.PI * j) / m;
      wc[j] = Math.cos(ang);
      ws[j] = Math.sin(ang);
    }
    twiddleCos.push(wc);
    twiddleSin.push(ws);
  }

  const freqs = new Float64Array(nBins);
  for (let k = 0; k < nBins; k++) {
    freqs[k] = k * (targetSr / n);
  }

  const melLow = 2595.0 * Math.log10(1.0 + cfg.fLowHz / 700.0);
  const melHigh = 2595.0 * Math.log10(1.0 + cfg.fHighHz / 700.0);
  const fc = new Float64Array(melBands + 2);
  for (let p = 0; p < melBands + 2; p++) {
    const melP = melLow + (p * (melHigh - melLow)) / (melBands + 1);
    fc[p] = 700.0 * (Math.pow(10.0, melP / 2595.0) - 1.0);
  }

  const melFilterbank = [];
  for (let m = 0; m < melBands; m++) {
    const row = new Float64Array(nBins);
    for (let k = 0; k < nBins; k++) {
      const f = freqs[k];
      const left = (f - fc[m]) / (fc[m + 1] - fc[m]);
      const right = (fc[m + 2] - f) / (fc[m + 2] - fc[m + 1]);
      row[k] = Math.max(0.0, Math.min(left, right));
    }
    melFilterbank.push(row);
  }

  const dctMatrix = [];
  for (let c = 0; c < mfccCount; c++) {
    const row = new Float64Array(melBands);
    const scale = c === 0 ? Math.sqrt(1.0 / melBands) : Math.sqrt(2.0 / melBands);
    for (let m = 0; m < melBands; m++) {
      row[m] = scale * Math.cos((Math.PI * c * (m + 0.5)) / melBands);
    }
    dctMatrix.push(row);
  }

  const mask2000to6000 = new Uint8Array(nBins);
  const mask80to1000 = new Uint8Array(nBins);
  const mask3000to7600 = new Uint8Array(nBins);
  const mask350to1100 = new Uint8Array(nBins);
  let wheezeBinCount = 0;
  for (let k = 0; k < nBins; k++) {
    const f = freqs[k];
    if (f >= 2000.0 && f <= 6000.0) mask2000to6000[k] = 1;
    if (f >= 80.0 && f <= 1000.0) mask80to1000[k] = 1;
    if (f >= 3000.0 && f <= 7600.0) mask3000to7600[k] = 1;
    if (f >= 350.0 && f <= 1100.0) {
      mask350to1100[k] = 1;
      wheezeBinCount++;
    }
  }

  return {
    hamming,
    bitRev,
    twiddleCos,
    twiddleSin,
    freqs,
    melFilterbank,
    dctMatrix,
    mask2000to6000,
    mask80to1000,
    mask3000to7600,
    mask350to1100,
    wheezeBinCount,
  };
}

let cachedWebDspTables = null;
function getWebDspTables() {
  if (!cachedWebDspTables) {
    cachedWebDspTables = buildWebDspTables();
  }
  return cachedWebDspTables;
}

export class WebDspEdgeFeatureExtractor extends EdgeFeatureExtractor {
  get extractorVersion() {
    return EDGE_EXTRACTOR_WEIGHTS_V1.extractorVersion;
  }

  _resampleLinear16k(samples64, sampleRateHz) {
    const targetSr = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig.targetSampleRateHz;
    if (sampleRateHz === targetSr) {
      return new Float64Array(samples64);
    }
    const nIn = samples64.length;
    const mOut = Math.max(1, Math.round((nIn * targetSr) / sampleRateHz));
    const out = new Float64Array(mOut);
    if (mOut === 1) {
      out[0] = samples64[0];
      return out;
    }
    const step = (nIn - 1) / (mOut - 1);
    for (let i = 0; i < mOut; i++) {
      const pos = i * step;
      const i0 = Math.floor(pos);
      const i1 = Math.min(nIn - 1, i0 + 1);
      const frac = pos - i0;
      out[i] = samples64[i0] * (1.0 - frac) + samples64[i1] * frac;
    }
    return out;
  }

  _radix2PowerSpectrum(peSource, start, t) {
    const n = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig.frameSize;
    const nBins = (n >> 1) + 1;
    const xr = new Float64Array(n);
    const xi = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const srcIdx = t.bitRev[i];
      xr[i] = peSource[start + srcIdx] * t.hamming[srcIdx];
    }

    for (let s = 0; s < t.twiddleCos.length; s++) {
      const m = 1 << (s + 1);
      const half = m >> 1;
      const wr = t.twiddleCos[s];
      const wi = t.twiddleSin[s];
      for (let block = 0; block < n; block += m) {
        for (let j = 0; j < half; j++) {
          const idx1 = block + j;
          const idx2 = idx1 + half;
          const ur = xr[idx1];
          const ui = xi[idx1];
          const vr = xr[idx2];
          const vi = xi[idx2];
          const tr = wr[j] * vr - wi[j] * vi;
          const ti = wr[j] * vi + wi[j] * vr;
          xr[idx1] = ur + tr;
          xi[idx1] = ui + ti;
          xr[idx2] = ur - tr;
          xi[idx2] = ui - ti;
        }
      }
    }

    const power = new Float64Array(nBins);
    for (let k = 0; k < nBins; k++) {
      power[k] = (xr[k] * xr[k] + xi[k] * xi[k]) / n;
    }
    return power;
  }

  extractRaw49(samples, sampleRateHz) {
    const nIn = samples.length;
    if (nIn === 0) {
      throw new Error('NON_FINITE_PCM: Audio samples must be non-empty.');
    }
    if (sampleRateHz <= 0) {
      throw new Error('INVALID_SAMPLE_RATE: sampleRateHz must be positive.');
    }
    const durationMs = Math.round((nIn / sampleRateHz) * 1000);
    if (durationMs < 1000 || durationMs > 300000) {
      throw new Error(`INVALID_DURATION: durationMs=${durationMs}`);
    }

    const x = new Float64Array(nIn);
    let sumSq = 0.0;
    let noiseSq = 0.0;
    for (let i = 0; i < nIn; i++) {
      const s = Number(samples[i]);
      if (!Number.isFinite(s)) {
        throw new Error(`NON_FINITE_PCM: Sample at ${i} is non-finite.`);
      }
      x[i] = s;
      const sq = s * s;
      sumSq += sq;
      if (Math.abs(s) < 0.02) {
        noiseSq += sq;
      }
    }
    const rmsIn = Math.sqrt(sumSq / nIn);
    if (rmsIn < 1e-4) {
      throw new Error('SILENT_AUDIO: Input RMS below 1e-4.');
    }
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / nIn));
    const snrDb = clampVal(20.0 * Math.log10(rmsIn / noiseRms), -30.0, 120.0);

    const cfg = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig;
    const t = getWebDspTables();
    const targetSr = cfg.targetSampleRateHz;
    const nFft = cfg.frameSize;
    const hop = cfg.hopSize;
    const maxFrames = cfg.maxFrames;
    const preEmph = cfg.preEmphasis;
    const melBands = cfg.melBands;
    const mfccCount = cfg.mfccCount;
    const nBins = (nFft >> 1) + 1;

    let y = this._resampleLinear16k(x, sampleRateHz);
    let yPe = new Float64Array(y.length);
    yPe[0] = y[0];
    for (let i = 1; i < y.length; i++) {
      yPe[i] = y[i] - preEmph * y[i - 1];
    }

    if (y.length < nFft) {
      const paddedY = new Float64Array(nFft);
      const paddedYPe = new Float64Array(nFft);
      paddedY.set(y);
      paddedYPe.set(yPe);
      y = paddedY;
      yPe = paddedYPe;
    }

    const fTotal = 1 + Math.floor((y.length - nFft) / hop);
    let starts;
    if (fTotal <= maxFrames) {
      starts = new Int32Array(fTotal);
      for (let f = 0; f < fTotal; f++) starts[f] = f * hop;
    } else {
      starts = new Int32Array(maxFrames);
      for (let k = 0; k < maxFrames; k++) {
        starts[k] = Math.floor((k * (fTotal - 1)) / (maxFrames - 1)) * hop;
      }
    }

    const fCount = starts.length;
    const durS = y.length / targetSr;
    const dt = durS / fCount;

    const powerFrames = new Array(fCount);
    const mfccFrames = new Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const pRow = this._radix2PowerSpectrum(yPe, starts[f], t);
      powerFrames[f] = pRow;
      const logMel = new Float64Array(melBands);
      for (let m = 0; m < melBands; m++) {
        const fbRow = t.melFilterbank[m];
        let acc = 0.0;
        for (let k = 0; k < nBins; k++) {
          acc += pRow[k] * fbRow[k];
        }
        logMel[m] = Math.log(Math.max(1e-10, acc));
      }
      const mfccRow = new Float64Array(mfccCount);
      for (let c = 0; c < mfccCount; c++) {
        const dctRow = t.dctMatrix[c];
        let acc = 0.0;
        for (let m = 0; m < melBands; m++) {
          acc += logMel[m] * dctRow[m];
        }
        mfccRow[c] = acc;
      }
      mfccFrames[f] = mfccRow;
    }

    const frameRms = new Float64Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const st = starts[f];
      let sq = 0.0;
      for (let n = 0; n < nFft; n++) {
        const v = y[st + n];
        sq += v * v;
      }
      frameRms[f] = Math.sqrt(sq / nFft);
    }

    const sortedRms = Float64Array.from(frameRms).sort();
    const p75Rms = linearPercentile(sortedRms, 0.75);
    const thetaE = Math.max(0.008, 0.20 * p75Rms);

    const active = new Uint8Array(fCount);
    const actIndices = [];
    for (let f = 0; f < fCount; f++) {
      if (frameRms[f] >= thetaE) {
        active[f] = 1;
        actIndices.push(f);
      }
    }
    const actIdx =
      actIndices.length >= 3 ? actIndices : Array.from({ length: fCount }, (_, f) => f);

    const mfccMean = new Float64Array(mfccCount);
    const mfccStd = new Float64Array(mfccCount);
    for (let c = 0; c < mfccCount; c++) {
      let sum = 0.0;
      for (let i = 0; i < actIdx.length; i++) {
        sum += mfccFrames[actIdx[i]][c];
      }
      const mean = sum / actIdx.length;
      mfccMean[c] = mean;
      let varSum = 0.0;
      for (let i = 0; i < actIdx.length; i++) {
        const d = mfccFrames[actIdx[i]][c] - mean;
        varSum += d * d;
      }
      mfccStd[c] = Math.sqrt(varSum / actIdx.length);
    }

    // Autocorrelation F0, HNR, Jitter & Shimmer
    const tauMin = Math.floor(targetSr / cfg.f0MaxHz); // 35
    const tauMax = Math.floor(targetSr / cfg.f0MinHz); // 246
    const nLags = tauMax - tauMin + 1;
    const rBuf = new Float64Array(nLags);
    const x0 = new Float64Array(nFft);

    const f0Voiced = [];
    const hnrVoiced = [];
    const ampVoiced = [];

    for (let f = 0; f < fCount; f++) {
      const st = starts[f];
      let frameMean = 0.0;
      for (let n = 0; n < nFft; n++) frameMean += y[st + n];
      frameMean /= nFft;
      for (let n = 0; n < nFft; n++) x0[n] = y[st + n] - frameMean;

      let jBest = 0;
      let rPeak = -Infinity;
      for (let j = 0; j < nLags; j++) {
        const tau = tauMin + j;
        const limit = nFft - tau;
        let num = 0.0;
        let aa = 0.0;
        let bb = 0.0;
        for (let n = 0; n < limit; n++) {
          const a = x0[n];
          const b = x0[n + tau];
          num += a * b;
          aa += a * a;
          bb += b * b;
        }
        const rVal = num / (Math.sqrt(aa * bb) + 1e-12);
        rBuf[j] = rVal;
        if (rVal > rPeak) {
          rPeak = rVal;
          jBest = j;
        }
      }

      if (rPeak >= cfg.voicingCorrThreshold && frameRms[f] >= 0.01) {
        const tauBest = tauMin + jBest;
        let tauRef;
        if (tauBest > tauMin && tauBest < tauMax) {
          const rM1 = rBuf[jBest - 1];
          const rP1 = rBuf[jBest + 1];
          const denom = 2.0 * (rM1 - 2.0 * rPeak + rP1);
          const delta = Math.abs(denom) > 1e-9 ? clampVal((rM1 - rP1) / denom, -0.5, 0.5) : 0.0;
          tauRef = tauBest + delta;
        } else {
          tauRef = tauBest;
        }
        const f0F = targetSr / tauRef;
        const rC = clampVal(rPeak, 1e-4, 0.9999);
        const hnrF = 10.0 * Math.log10(rC / (1.0 - rC));
        f0Voiced.push(f0F);
        hnrVoiced.push(hnrF);
        ampVoiced.push(frameRms[f]);
      }
    }

    const nVoiced = f0Voiced.length;
    let pitchF0Hz;
    let hnrDbMean;
    let hnrDbStd;
    let f0StdHz;
    let f0IqrHz;
    let jitterPercent;
    let shimmerPercent;

    if (nVoiced > 0) {
      const f0Sorted = Float64Array.from(f0Voiced).sort();
      pitchF0Hz = clampVal(linearPercentile(f0Sorted, 0.5), 40.0, 1000.0);

      let hnrSum = 0.0;
      for (let i = 0; i < nVoiced; i++) hnrSum += hnrVoiced[i];
      hnrDbMean = hnrSum / nVoiced;

      if (nVoiced >= 2) {
        let hnrVar = 0.0;
        let f0Sum = 0.0;
        for (let i = 0; i < nVoiced; i++) {
          const dh = hnrVoiced[i] - hnrDbMean;
          hnrVar += dh * dh;
          f0Sum += f0Voiced[i];
        }
        hnrDbStd = Math.sqrt(hnrVar / nVoiced);
        const f0Mean = f0Sum / nVoiced;
        let f0Var = 0.0;
        for (let i = 0; i < nVoiced; i++) {
          const df = f0Voiced[i] - f0Mean;
          f0Var += df * df;
        }
        f0StdHz = Math.sqrt(f0Var / nVoiced);
        f0IqrHz = linearPercentile(f0Sorted, 0.75) - linearPercentile(f0Sorted, 0.25);

        let periodSum = 1.0 / f0Voiced[0];
        let periodDiffSum = 0.0;
        let prevPeriod = periodSum;
        let ampSum = ampVoiced[0];
        let ampDiffSum = 0.0;
        for (let i = 1; i < nVoiced; i++) {
          const p = 1.0 / f0Voiced[i];
          periodSum += p;
          periodDiffSum += Math.abs(p - prevPeriod);
          prevPeriod = p;
          ampSum += ampVoiced[i];
          ampDiffSum += Math.abs(ampVoiced[i] - ampVoiced[i - 1]);
        }
        jitterPercent = clampVal(
          (100.0 * (periodDiffSum / (nVoiced - 1))) / Math.max(1e-6, periodSum / nVoiced),
          0.0,
          100.0,
        );
        shimmerPercent = clampVal(
          (100.0 * (ampDiffSum / (nVoiced - 1))) / Math.max(1e-6, ampSum / nVoiced),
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

    // 20 descriptors u[0..19]
    const voicedRatio = nVoiced / fCount;
    const firstAct = actIdx[0];
    const lastAct = actIdx[actIdx.length - 1];
    let pauseRatio = 0.0;
    let pauseRatePerSec = 0.0;
    if (lastAct > firstAct) {
      const spanLen = lastAct - firstAct + 1;
      let pauseCount = 0;
      let pauseRuns = 0;
      let inRun = false;
      let runLen = 0;
      let runStart = 0;
      for (let idxP = 0; idxP < spanLen; idxP++) {
        const isP = frameRms[firstAct + idxP] < thetaE;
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
          if (runStart > 0 && runLen * dt >= 0.08) pauseRuns++;
          inRun = false;
          runLen = 0;
        }
      }
      if (inRun && runStart > 0 && runStart + runLen < spanLen && runLen * dt >= 0.08) {
        pauseRuns++;
      }
      pauseRatio = pauseCount / spanLen;
      pauseRatePerSec = pauseRuns / Math.max(1.0, durS);
    }

    let burstSum = 0.0;
    let burstCount = 0;
    let burstLen = 0;
    for (let f = 0; f < fCount; f++) {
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
    const meanBurstDurationSec = burstCount > 0 ? burstSum / burstCount : 0.0;

    const eSpec = new Float64Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const pRow = powerFrames[f];
      let s = 0.0;
      for (let k = 0; k < nBins; k++) s += pRow[k];
      eSpec[f] = s + 1e-12;
    }

    let centroidSum = 0.0;
    let rolloffSum = 0.0;
    let tiltSum = 0.0;
    let highTurbSum = 0.0;
    let wheezeSum = 0.0;

    for (let idx = 0; idx < actIdx.length; idx++) {
      const f = actIdx[idx];
      const pRow = powerFrames[f];
      const eF = eSpec[f];
      let weightedFreq = 0.0;
      let cum = 0.0;
      const threshold = 0.85 * eF;
      let rolloffAssigned = false;
      let rolloffFreq = t.freqs[nBins - 1];
      let eHigh = 0.0;
      let eLow = 0.0;
      let eTurb = 0.0;
      let wheezeSumF = 0.0;
      let wheezeMaxF = 0.0;

      for (let k = 0; k < nBins; k++) {
        const pk = pRow[k];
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

      centroidSum += weightedFreq / eF / 1000.0;
      rolloffSum += rolloffFreq / 1000.0;
      tiltSum += Math.log10((eHigh + 1e-12) / (eLow + 1e-12));
      highTurbSum += eTurb / eF;
      const wheezeMeanF = t.wheezeBinCount > 0 ? wheezeSumF / t.wheezeBinCount : 0.0;
      wheezeSum += wheezeMaxF / (wheezeMeanF + 1e-12);
    }

    const actLen = actIdx.length;
    const spectralCentroidKhz = centroidSum / actLen;
    const spectralRolloff85Khz = rolloffSum / actLen;
    const spectralTilt = tiltSum / actLen;
    const highBandTurbulenceRatio = highTurbSum / actLen;
    const wheezeBandModulation = wheezeSum / actLen;

    let spectralFluxMean = 0.0;
    if (fCount >= 2) {
      let fluxSum = 0.0;
      let fluxCount = 0;
      for (let idx = 0; idx < actLen; idx++) {
        const f = actIdx[idx];
        if (f >= 1) {
          const pCurr = powerFrames[f];
          const pPrev = powerFrames[f - 1];
          const eCurr = eSpec[f];
          const ePrev = eSpec[f - 1];
          let diffSq = 0.0;
          for (let k = 0; k < nBins; k++) {
            const d = pCurr[k] / eCurr - pPrev[k] / ePrev;
            diffSq += d * d;
          }
          fluxSum += Math.sqrt(diffSq);
          fluxCount++;
        }
      }
      if (fluxCount > 0) spectralFluxMean = fluxSum / fluxCount;
    }

    const zcrAct = new Float64Array(actLen);
    let zcrSum = 0.0;
    for (let i = 0; i < actLen; i++) {
      const st = starts[actIdx[i]];
      let zc = 0;
      for (let n = 1; n < nFft; n++) {
        const sPrev = y[st + n - 1];
        const sCurr = y[st + n];
        if ((sPrev >= 0.0 && sCurr < 0.0) || (sPrev < 0.0 && sCurr >= 0.0)) {
          zc++;
        }
      }
      const z = zc / (nFft - 1);
      zcrAct[i] = z;
      zcrSum += z;
    }
    const zcrMean = zcrSum / actLen;
    let zcrStd = 0.0;
    if (actLen >= 2) {
      let zVar = 0.0;
      for (let i = 0; i < actLen; i++) {
        const d = zcrAct[i] - zcrMean;
        zVar += d * d;
      }
      zcrStd = Math.sqrt(zVar / actLen);
    }

    const maxK = Math.floor(fCount / 2);
    let energyMod3to8 = 0.0;
    if (maxK >= 1) {
      let meanFrameRms = 0.0;
      for (let f = 0; f < fCount; f++) meanFrameRms += frameRms[f];
      meanFrameRms /= fCount;
      const eDetrend = new Float64Array(fCount);
      for (let f = 0; f < fCount; f++) eDetrend[f] = frameRms[f] - meanFrameRms;

      let totalEnv = 0.0;
      let bandEnv = 0.0;
      for (let k = 1; k <= maxK; k++) {
        let re = 0.0;
        let im = 0.0;
        const baseAngle = (-2.0 * Math.PI * k) / fCount;
        for (let f = 0; f < fCount; f++) {
          const ang = baseAngle * f;
          re += Math.cos(ang) * eDetrend[f];
          im += Math.sin(ang) * eDetrend[f];
        }
        const pEnv = re * re + im * im;
        totalEnv += pEnv;
        const fMod = k / (fCount * dt);
        if (fMod >= 3.0 && fMod <= 8.0) bandEnv += pEnv;
      }
      energyMod3to8 = bandEnv / (totalEnv + 1e-12);
    }

    const logE = new Float64Array(fCount);
    let logESum = 0.0;
    for (let f = 0; f < fCount; f++) {
      const le = Math.log(Math.max(1e-6, frameRms[f]));
      logE[f] = le;
      logESum += le;
    }
    const logEnergyMean = logESum / fCount;
    let logEVar = 0.0;
    for (let f = 0; f < fCount; f++) {
      const d = logE[f] - logEnergyMean;
      logEVar += d * d;
    }
    const logEnergyStd = Math.sqrt(logEVar / fCount);

    const out = new Float64Array(49);
    for (let i = 0; i < 13; i++) {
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

    for (let i = 0; i < 49; i++) {
      if (!Number.isFinite(out[i])) {
        throw new Error(`NON_FINITE_FEATURE: raw49[${i}] is not finite.`);
      }
    }
    return out;
  }

  computeEmbedding32(raw49) {
    const { scalerMean49, scalerStd49, domainIndices16, projectionWeights16x49, projectionBias16 } =
      EDGE_EXTRACTOR_WEIGHTS_V1;
    const z49 = new Float64Array(49);
    for (let i = 0; i < 49; i++) {
      const std = Math.max(scalerStd49[i], 1e-6);
      const z = (raw49[i] - scalerMean49[i]) / std;
      z49[i] = clampVal(z, -8.0, 8.0);
    }

    const emb = new Float64Array(32);
    for (let j = 0; j < 16; j++) {
      emb[j] = z49[domainIndices16[j]];
    }
    for (let r = 0; r < 16; r++) {
      const row = projectionWeights16x49[r];
      let acc = projectionBias16[r];
      for (let c = 0; c < 49; c++) {
        acc += row[c] * z49[c];
      }
      emb[16 + r] = Math.tanh(acc);
    }
    for (let i = 0; i < 32; i++) {
      if (!Number.isFinite(emb[i])) {
        throw new Error(`NON_FINITE_EMBEDDING: emb[${i}] is not finite.`);
      }
    }
    return emb;
  }

  async extract({
    buffer,
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
  }) {
    try {
      if (!buffer || buffer.sampleRateHz <= 0) {
        return Result.fail('INVALID_SAMPLE_RATE', 'audio.errorCorrupt');
      }
      const samples = buffer.readSamples();
      const durationMs = buffer.durationMs;
      if (samples.length === 0 || durationMs < 1000 || durationMs > 300000) {
        return Result.fail('INVALID_DURATION', 'audio.errorDuration');
      }

      let sumSq = 0.0;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (!Number.isFinite(s)) {
          return Result.fail('NON_FINITE_PCM', 'audio.errorCorrupt');
        }
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / samples.length);
      if (rms < 1e-4) {
        return Result.fail('SILENT_AUDIO', 'audio.errorSilence');
      }

      const raw49 = this.extractRaw49(samples, buffer.sampleRateHz);
      const emb32 = this.computeEmbedding32(raw49);

      return Result.success(
        Object.freeze({
          schemaVersion: '1.0.0',
          idempotencyKey,
          pseudonymousSubjectId,
          recordedAtUtc,
          clientTimezoneOffsetMinutes,
          platform,
          extractorVersion: this.extractorVersion,
          audioMetrics: Object.freeze({
            durationMs,
            sampleRateHz: buffer.sampleRateHz,
            snrDb: raw49[48],
          }),
          features: Object.freeze({
            mfccMean: Object.freeze(Array.from(raw49.subarray(0, 13))),
            mfccStd: Object.freeze(Array.from(raw49.subarray(13, 26))),
            pitchF0Hz: raw49[26],
            jitterPercent: raw49[27],
            shimmerPercent: raw49[28],
            embedding: Object.freeze(Array.from(emb32)),
          }),
        }),
      );
    } finally {
      if (buffer && typeof buffer.wipe === 'function') {
        buffer.wipe();
      }
    }
  }
}

export class OfflineVoiceSyncRepository {
  static FORBIDDEN_RAW_KEYS = new Set([
    'rawAudio',
    'wavBase64',
    'wavBytes',
    'pcmBytes',
    'audioBytes',
    'audioFile',
  ]);

  constructor() {
    this._entries = new Map();
  }

  get entries() {
    return Array.from(this._entries.values());
  }

  get pendingCount() {
    return this.entries.filter((e) => e.status === 'queuedOffline').length;
  }

  async enqueueAndSync(payload, { isOnline = true } = {}) {
    for (const key of Object.keys(payload || {})) {
      if (OfflineVoiceSyncRepository.FORBIDDEN_RAW_KEYS.has(key)) {
        return Result.fail('RAW_AUDIO_FORBIDDEN', 'privacy.errorRawAudioBlocked');
      }
    }
    if (this._entries.has(payload.idempotencyKey)) {
      return Result.success(this._entries.get(payload.idempotencyKey));
    }
    const entry = Object.freeze({
      payload,
      status: isOnline ? 'synced' : 'queuedOffline',
      attemptCount: 1,
    });
    this._entries.set(payload.idempotencyKey, entry);
    return Result.success(entry);
  }

  async flushOfflineQueue() {
    let flushed = 0;
    for (const [k, entry] of this._entries.entries()) {
      if (entry.status === 'queuedOffline') {
        this._entries.set(
          k,
          Object.freeze({
            payload: entry.payload,
            status: 'synced',
            attemptCount: entry.attemptCount + 1,
          }),
        );
        flushed++;
      }
    }
    return flushed;
  }
}

export class SyntheticWebRecorderGateway {
  constructor(fundamentalHz = 182) {
    this.fundamentalHz = fundamentalHz;
  }

  async captureSample({ sampleRateHz = 16000, durationMs = 5000 } = {}) {
    const count = Math.floor((sampleRateHz * durationMs) / 1000);
    const samples = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRateHz;
      samples[i] =
        (0.35 * Math.sin(2 * Math.PI * this.fundamentalHz * t) +
          0.12 * Math.sin(2 * Math.PI * this.fundamentalHz * 2 * t)) *
        (1 + 0.02 * Math.sin(2 * Math.PI * 4.5 * t));
    }
    return Result.success(new RawPcmBuffer(samples, sampleRateHz));
  }
}

export class CaptureAndExtractVoiceUseCase {
  constructor({ recorder, extractor, syncRepository, minigameRegistry }) {
    this._recorder = recorder;
    this._extractor = extractor;
    this._syncRepository = syncRepository;
    this._minigameRegistry = minigameRegistry;
  }

  async execute({
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
    isOnline = true,
  }) {
    const capRes = await this._recorder.captureSample();
    if (!capRes.ok) return capRes;
    const rawBuffer = capRes.value;
    try {
      const extractRes = await this._extractor.extract({
        buffer: rawBuffer,
        idempotencyKey,
        pseudonymousSubjectId,
        platform,
        recordedAtUtc,
        clientTimezoneOffsetMinutes,
      });
      if (!extractRes.ok) return extractRes;
      const syncRes = await this._syncRepository.enqueueAndSync(extractRes.value, { isOnline });
      if (!syncRes.ok) return syncRes;

      for (const engine of this._minigameRegistry.all) {
        engine.onValidRecordingCompleted({
          idempotencyKey,
          recordedAtUtc,
          clientTimezoneOffsetMinutes,
        });
      }
      return Result.success({
        payload: extractRes.value,
        syncEntry: syncRes.value,
        bufferRef: rawBuffer,
      });
    } finally {
      rawBuffer.wipe();
    }
  }
}
