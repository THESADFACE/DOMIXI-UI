import 'dart:math' as math;
import 'dart:typed_data';
import '../../../../core/result/result.dart';
import '../../domain/entities/raw_pcm_buffer.dart';
import '../../domain/interfaces/voice_pipeline_interfaces.dart';

/// Deterministic synthetic vocal waveform generator for tests & offline previews.
/// Replace via DI with platform mic capture plugin (`record` / AVAudioEngine) in v0.3.0.
final class SyntheticAudioRecorderGateway implements AudioRecorderGateway {
  const SyntheticAudioRecorderGateway({this.fundamentalHz = 182.0});

  final double fundamentalHz;

  @override
  Future<Result<RawPcmBuffer, AppFailure>> captureSample({
    int sampleRateHz = 16000,
    int durationMs = 5000,
  }) async {
    final totalSamples = (sampleRateHz * durationMs) ~/ 1000;
    final samples = Float64List(totalSamples);
    for (var i = 0; i < totalSamples; i++) {
      final t = i / sampleRateHz;
      final harmonic = 0.35 * math.sin(2 * math.pi * fundamentalHz * t) +
          0.12 * math.sin(2 * math.pi * fundamentalHz * 2 * t);
      final subtleMod = 1.0 + 0.02 * math.sin(2 * math.pi * 4.5 * t);
      samples[i] = harmonic * subtleMod;
    }
    return Success(RawPcmBuffer(samples: samples, sampleRateHz: sampleRateHz));
  }
}
