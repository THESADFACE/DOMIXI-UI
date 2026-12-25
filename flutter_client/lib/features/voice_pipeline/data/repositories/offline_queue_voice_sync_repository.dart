import '../../../../core/result/result.dart';
import '../../domain/entities/voice_feature_payload.dart';
import '../../domain/interfaces/voice_pipeline_interfaces.dart';

/// Offline-first queue with idempotent deduplication and Strict Edge-First Privacy guard.
final class OfflineQueueVoiceSyncRepository implements VoiceSyncRepository {
  static const Set<String> _forbiddenRawAudioKeys = {
    'rawAudio',
    'wavBase64',
    'pcmBytes',
    'audioBytes',
    'audioFile',
  };

  final Map<String, SyncQueueEntry> _store = <String, SyncQueueEntry>{};

  @override
  List<SyncQueueEntry> get entries => List<SyncQueueEntry>.unmodifiable(_store.values);

  @override
  int get pendingCount =>
      _store.values.where((e) => e.status == SyncEntryStatus.queuedOffline).length;

  @override
  Future<Result<SyncQueueEntry, AppFailure>> enqueueAndSync(
    VoiceFeaturePayload payload, {
    bool isOnline = true,
  }) async {
    final jsonMap = payload.toJson();
    for (final forbidden in _forbiddenRawAudioKeys) {
      if (jsonMap.containsKey(forbidden)) {
        return const FailureResult(
          PrivacyViolationFailure(
            code: 'RAW_AUDIO_FORBIDDEN',
            messageKey: 'privacy.errorRawAudioBlocked',
          ),
        );
      }
    }

    final existing = _store[payload.idempotencyKey];
    if (existing != null) {
      return Success(existing);
    }

    final entry = SyncQueueEntry(
      payload: payload,
      status: isOnline ? SyncEntryStatus.synced : SyncEntryStatus.queuedOffline,
      attemptCount: 1,
    );
    _store[payload.idempotencyKey] = entry;
    return Success(entry);
  }

  @override
  Future<int> flushOfflineQueue() async {
    var syncedCount = 0;
    for (final key in _store.keys.toList()) {
      final current = _store[key]!;
      if (current.status == SyncEntryStatus.queuedOffline) {
        _store[key] = SyncQueueEntry(
          payload: current.payload,
          status: SyncEntryStatus.synced,
          attemptCount: current.attemptCount + 1,
        );
        syncedCount++;
      }
    }
    return syncedCount;
  }
}
