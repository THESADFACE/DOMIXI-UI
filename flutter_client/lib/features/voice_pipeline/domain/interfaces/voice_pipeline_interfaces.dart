import '../../../../core/result/result.dart';
import '../entities/raw_pcm_buffer.dart';
import '../entities/voice_feature_payload.dart';

/// Platform audio capture abstraction (Web Audio / iOS AVAudioEngine / Android AudioRecord).
abstract interface class AudioRecorderGateway {
  Future<Result<RawPcmBuffer, AppFailure>> captureSample({
    int sampleRateHz = 16000,
    int durationMs = 5000,
  });
}

/// Mandatory Rule #3 extension point for swapping C++/FFI, ONNX, TFLite, or WASM extractors.
abstract interface class EdgeFeatureExtractor {
  String get extractorVersion;

  Future<Result<VoiceFeaturePayload, AppFailure>> extract({
    required RawPcmBuffer buffer,
    required String idempotencyKey,
    required String pseudonymousSubjectId,
    required String platform,
    required DateTime recordedAtUtc,
    required int clientTimezoneOffsetMinutes,
  });
}

enum SyncEntryStatus { queuedOffline, synced }

final class SyncQueueEntry {
  const SyncQueueEntry({
    required this.payload,
    required this.status,
    required this.attemptCount,
  });

  final VoiceFeaturePayload payload;
  final SyncEntryStatus status;
  final int attemptCount;
}

/// Mandatory Rule #3 & #5 offline-first sync repository contract.
abstract interface class VoiceSyncRepository {
  List<SyncQueueEntry> get entries;
  int get pendingCount;

  Future<Result<SyncQueueEntry, AppFailure>> enqueueAndSync(
    VoiceFeaturePayload payload, {
    bool isOnline = true,
  });

  Future<int> flushOfflineQueue();
}
