import 'dart:typed_data';
import '../../../voice_pipeline/domain/entities/audio_guard_report.dart';
import '../../../voice_pipeline/domain/entities/voice_feature_payload.dart';
import '../../../voice_pipeline/domain/interfaces/local_audio_replay_store.dart';

final class VoiceJournalSession {
  const VoiceJournalSession({
    required this.sessionId,
    required this.idempotencyKey,
    required this.localDate,
    required this.recordedAtUtc,
    required this.taskId,
    required this.qcStatus,
    required this.durationMs,
    required this.snrDb,
    required this.waveformPeaks,
    required this.selfReportTags,
    required this.hasLocalAudio,
    required this.isDemo,
    this.payload,
  });

  final String sessionId;
  final String idempotencyKey;
  final String localDate;
  final DateTime recordedAtUtc;
  final String taskId;
  final AudioGuardStatus qcStatus;
  final int durationMs;
  final double snrDb;
  final List<double> waveformPeaks;
  final List<String> selfReportTags;
  final bool hasLocalAudio;
  final bool isDemo;
  final VoiceFeaturePayload? payload;
}

/// Mode-isolated Voice Journal Repository (Demo vs Personal/Study never mix).
final class LocalVoiceJournalRepository {
  LocalVoiceJournalRepository({required LocalAudioReplayStore replayStore})
      : _replayStore = replayStore;

  final LocalAudioReplayStore _replayStore;
  final Map<String, List<VoiceJournalSession>> _buckets = {
    'demo': <VoiceJournalSession>[],
    'personal': <VoiceJournalSession>[],
  };

  List<VoiceJournalSession> listSessions(String mode) {
    final list = List<VoiceJournalSession>.from(_buckets[mode] ?? const []);
    list.sort((a, b) => b.recordedAtUtc.compareTo(a.recordedAtUtc));
    return List.unmodifiable(list);
  }

  List<VoiceJournalSession> getComparableSessions(
    String mode, {
    String taskId = 'daily_quest_v1',
  }) {
    return listSessions(mode)
        .where((s) => s.taskId == taskId && s.hasLocalAudio)
        .toList(growable: false);
  }

  Future<void> saveSession(
    String mode,
    VoiceJournalSession session, {
    Uint8List? wavBytes,
  }) async {
    final list = _buckets.putIfAbsent(mode, () => <VoiceJournalSession>[]);
    list.removeWhere((s) => s.idempotencyKey == session.idempotencyKey);
    list.insert(0, session);
    if (wavBytes != null) {
      await _replayStore.saveWav(mode, session.sessionId, wavBytes);
    }
  }

  Future<Uint8List?> getLocalAudioWav(String mode, String sessionId) =>
      _replayStore.getWav(mode, sessionId);

  Future<void> deleteSession(String mode, String sessionId) async {
    _buckets[mode]?.removeWhere((s) => s.sessionId == sessionId);
    await _replayStore.deleteWav(mode, sessionId);
  }

  Future<void> hardDeleteAll(String mode) async {
    _buckets[mode]?.clear();
    await _replayStore.clearMode(mode);
  }
}
