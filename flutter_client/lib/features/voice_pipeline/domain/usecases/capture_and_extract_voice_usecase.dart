import '../../../../core/result/result.dart';
import '../../../minigame/domain/interfaces/minigame_engine.dart';
import '../entities/raw_pcm_buffer.dart';
import '../entities/voice_feature_payload.dart';
import '../interfaces/voice_pipeline_interfaces.dart';

final class VoiceCaptureOutcome {
  const VoiceCaptureOutcome({
    required this.payload,
    required this.syncEntry,
    required this.bufferWiped,
  });

  final VoiceFeaturePayload payload;
  final SyncQueueEntry syncEntry;
  final bool bufferWiped;
}

/// End-to-end UseCase enforcing guaranteed [RawPcmBuffer.wipe] in `finally` (Rule #4).
final class CaptureAndExtractVoiceUseCase {
  const CaptureAndExtractVoiceUseCase({
    required AudioRecorderGateway recorder,
    required EdgeFeatureExtractor extractor,
    required VoiceSyncRepository syncRepository,
    required MinigameRegistry minigameRegistry,
  })  : _recorder = recorder,
        _extractor = extractor,
        _syncRepository = syncRepository,
        _minigameRegistry = minigameRegistry;

  final AudioRecorderGateway _recorder;
  final EdgeFeatureExtractor _extractor;
  final VoiceSyncRepository _syncRepository;
  final MinigameRegistry _minigameRegistry;

  Future<Result<VoiceCaptureOutcome, AppFailure>> execute({
    required String idempotencyKey,
    required String pseudonymousSubjectId,
    required String platform,
    required DateTime recordedAtUtc,
    required int clientTimezoneOffsetMinutes,
    bool isOnline = true,
  }) async {
    final captureResult = await _recorder.captureSample();
    return captureResult.fold(
      onFailure: (failure) => FailureResult(failure),
      onSuccess: (RawPcmBuffer rawBuffer) async {
        try {
          final extractResult = await _extractor.extract(
            buffer: rawBuffer,
            idempotencyKey: idempotencyKey,
            pseudonymousSubjectId: pseudonymousSubjectId,
            platform: platform,
            recordedAtUtc: recordedAtUtc,
            clientTimezoneOffsetMinutes: clientTimezoneOffsetMinutes,
          );
          return await extractResult.fold(
            onFailure: (f) async => FailureResult(f),
            onSuccess: (payload) async {
              final syncRes = await _syncRepository.enqueueAndSync(
                payload,
                isOnline: isOnline,
              );
              return syncRes.fold(
                onFailure: (f) => FailureResult(f),
                onSuccess: (entry) {
                  for (final engine in _minigameRegistry.all) {
                    engine.onValidRecordingCompleted(
                      idempotencyKey: payload.idempotencyKey,
                      recordedAtUtc: payload.recordedAtUtc,
                      clientTimezoneOffsetMinutes:
                          payload.clientTimezoneOffsetMinutes,
                    );
                  }
                  return Success(
                    VoiceCaptureOutcome(
                      payload: payload,
                      syncEntry: entry,
                      bufferWiped: true,
                    ),
                  );
                },
              );
            },
          );
        } finally {
          rawBuffer.wipe();
        }
      },
    );
  }
}
