import 'package:flutter/foundation.dart';
import '../../../../core/result/result.dart';
import '../../domain/entities/raw_pcm_buffer.dart';
import '../../domain/interfaces/live_audio_platform_bridge.dart';

/// Non-web / Dart VM fallback bridge until native mic plugins (`record`/`just_audio`)
/// are integrated in v0.4.0. Tests may inject a fake [LiveAudioPlatformBridge] via DI.
final class StubLiveAudioPlatformBridge implements LiveAudioPlatformBridge {
  @override
  bool get isLiveMicSupported => false;

  @override
  bool get isRecording => false;

  @override
  double get liveInputLevel => 0.0;

  @override
  Future<Result<bool, AppFailure>> startRecording() async {
    return const FailureResult(
      AudioQualityFailure(
        code: 'MIC_UNAVAILABLE',
        messageKey: 'recorder.micUnsupported',
      ),
    );
  }

  @override
  Future<Result<RawPcmBuffer, AppFailure>> stopRecording() async {
    return const FailureResult(
      AudioQualityFailure(
        code: 'MIC_UNAVAILABLE',
        messageKey: 'recorder.micUnsupported',
      ),
    );
  }

  @override
  Future<void> cancelRecording() async {}

  @override
  Future<Result<Uint8List, AppFailure>> pickWavFile() async {
    return const FailureResult(
      AudioQualityFailure(
        code: 'UNSUPPORTED',
        messageKey: 'recorder.wavUnsupported',
      ),
    );
  }

  @override
  Future<bool> playWavBytes(
    Uint8List wavBytes, {
    required void Function(double progress) onProgress,
    required VoidCallback onCompleted,
  }) async {
    return false;
  }

  @override
  Future<void> stopPlayback() async {}

  @override
  bool triggerJsonDownload({
    required String filename,
    required String jsonText,
  }) {
    return false;
  }

  @override
  void dispose() {}
}

LiveAudioPlatformBridge createPlatformAudioBridgeImpl() =>
    StubLiveAudioPlatformBridge();
