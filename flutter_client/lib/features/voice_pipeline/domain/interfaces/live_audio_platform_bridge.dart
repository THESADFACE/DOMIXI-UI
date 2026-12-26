import 'package:flutter/foundation.dart';
import '../../../../core/result/result.dart';
import '../entities/raw_pcm_buffer.dart';

/// Platform abstraction for real microphone recording, local .wav file picking,
/// local audio playback (Instant Replay & A/B Replay), and local JSON export download.
/// Enforces Strict Edge-First Privacy (Rule #4): all audio stays strictly on-device.
abstract interface class LiveAudioPlatformBridge {
  bool get isLiveMicSupported;
  bool get isRecording;

  /// Live normalized microphone input amplitude in [0.0, 1.0] while recording.
  double get liveInputLevel;

  Future<Result<bool, AppFailure>> startRecording();
  Future<Result<RawPcmBuffer, AppFailure>> stopRecording();
  Future<void> cancelRecording();

  /// Opens a local .wav file picker and returns raw file bytes (<= 15 MB).
  Future<Result<Uint8List, AppFailure>> pickWavFile();

  /// Plays local WAV bytes on-device. Returns true if real audio playback started,
  /// or false if the current platform/headless runtime does not support playback.
  Future<bool> playWavBytes(
    Uint8List wavBytes, {
    required void Function(double progress) onProgress,
    required VoidCallback onCompleted,
  });

  Future<void> stopPlayback();

  /// Triggers a local file download on Web; returns false on non-web platforms.
  bool triggerJsonDownload({
    required String filename,
    required String jsonText,
  });

  void dispose();
}
