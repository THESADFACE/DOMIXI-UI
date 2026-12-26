import 'dart:math' as math;
import '../entities/raw_pcm_buffer.dart';

enum AudioGuardStatus { ready, recheck, blocked }

final class AudioGuardReport {
  const AudioGuardReport({
    required this.status,
    required this.durationMs,
    required this.snrDb,
    required this.clippingPercent,
    required this.silenceOk,
    required this.waveformPeaks,
  });

  final AudioGuardStatus status;
  final int durationMs;
  final double snrDb;
  final double clippingPercent;
  final bool silenceOk;
  final List<double> waveformPeaks;
}

/// On-device Audio Guard QC evaluator (REQ-VOICE-03).
final class AudioGuardEvaluator {
  const AudioGuardEvaluator();

  AudioGuardReport evaluate(RawPcmBuffer buffer) {
    final samples = buffer.readSamples();
    final durationMs = buffer.durationMs;
    final durationOk = durationMs >= 1000 && durationMs <= 300000;

    var finiteOk = true;
    var sumSq = 0.0;
    var noiseSq = 0.0;
    var clipped = 0;

    for (var i = 0; i < samples.length; i++) {
      final s = samples[i];
      if (!s.isFinite) {
        finiteOk = false;
        break;
      }
      sumSq += s * s;
      final abs = s.abs();
      if (abs >= 0.99) clipped++;
      if (abs < 0.02) noiseSq += s * s;
    }

    final rms = finiteOk ? math.sqrt(sumSq / math.max(1, samples.length)) : 0.0;
    final silenceOk = finiteOk && rms >= 0.008;
    final clippingPercent =
        finiteOk ? (clipped / math.max(1, samples.length)) * 100.0 : 100.0;
    final noiseRms =
        math.max(1e-5, math.sqrt(noiseSq / math.max(1, samples.length)));
    final snrDb = finiteOk && rms > 0
        ? (20 * (math.log(rms / noiseRms) / math.ln10)).clamp(-30.0, 120.0)
        : -30.0;

    final AudioGuardStatus status;
    if (!finiteOk || !durationOk || !silenceOk) {
      status = AudioGuardStatus.blocked;
    } else if (clippingPercent >= 2.0 || snrDb < 8.0) {
      status = AudioGuardStatus.recheck;
    } else {
      status = AudioGuardStatus.ready;
    }

    const bars = 48;
    final blockSize = math.max(1, samples.length ~/ bars);
    final peaks = List<double>.generate(bars, (b) {
      if (!finiteOk) return 0.05;
      final start = b * blockSize;
      final end = math.min(samples.length, start + blockSize);
      var m = 0.0;
      for (var i = start; i < end; i++) {
        final a = samples[i].abs();
        if (a > m) m = a;
      }
      return m.clamp(0.0, 1.0);
    }, growable: false);

    return AudioGuardReport(
      status: status,
      durationMs: durationMs,
      snrDb: double.parse(snrDb.toStringAsFixed(2)),
      clippingPercent: double.parse(clippingPercent.toStringAsFixed(2)),
      silenceOk: silenceOk,
      waveformPeaks: peaks,
    );
  }
}
