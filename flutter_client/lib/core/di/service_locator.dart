import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import '../../features/auth/data/repositories/local_firebase_ready_auth_repository.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/health_screening/data/gateways/rest_health_risk_gateway.dart';
import '../../features/health_screening/domain/entities/health_screening_advisory.dart';
import '../../features/health_screening/domain/presenters/voice_insight_presenter.dart';
import '../../features/journal/domain/entities/voice_journal_session.dart';
import '../../features/localization/data/repositories/in_memory_localization_repository.dart';
import '../../features/localization/data/strategies/en_translation_strategy.dart';
import '../../features/localization/data/strategies/vi_translation_strategy.dart';
import '../../features/localization/presentation/controllers/locale_controller.dart';
import '../../features/minigame/data/engines/tree_streak_game.dart';
import '../../features/minigame/domain/interfaces/minigame_engine.dart';
import '../../features/navigation/presentation/controllers/navigation_controller.dart';
import '../../features/privacy/domain/privacy_consent_state.dart';
import '../../features/voice_pipeline/data/extractors/dsp_edge_feature_extractor.dart';
import '../../features/voice_pipeline/data/gateways/synthetic_audio_recorder_gateway.dart';
import '../../features/voice_pipeline/data/platform/platform_audio_bridge_factory.dart';
import '../../features/voice_pipeline/data/repositories/offline_queue_voice_sync_repository.dart';
import '../../features/voice_pipeline/domain/codecs/wav_codec.dart';
import '../../features/voice_pipeline/domain/entities/audio_guard_report.dart';
import '../../features/voice_pipeline/domain/entities/raw_pcm_buffer.dart';
import '../../features/voice_pipeline/domain/entities/voice_feature_payload.dart';
import '../../features/voice_pipeline/domain/interfaces/live_audio_platform_bridge.dart';
import '../../features/voice_pipeline/domain/interfaces/local_audio_replay_store.dart';
import '../../features/voice_pipeline/domain/interfaces/voice_pipeline_interfaces.dart';
import '../../features/voice_pipeline/domain/usecases/capture_and_extract_voice_usecase.dart';

/// Constructor-injected OOP Dependency Container (Dependency Inversion Principle).
final class DomixiContainer {
  DomixiContainer({
    String aiServiceBaseUrl = 'http://127.0.0.1:8080',
    AudioRecorderGateway? recorderGateway,
    LiveAudioPlatformBridge? audioBridge,
    EdgeFeatureExtractor? featureExtractor,
    VoiceSyncRepository? syncRepository,
    HealthRiskGateway? healthRiskGateway,
    StudyCollectionGateway? studyCollectionGateway,
    LocalAudioReplayStore? replayStore,
  }) {
    localeController = LocaleController(
      repository: InMemoryLocalizationRepository(),
      registry: TranslationRegistry(const [
        ViTranslationStrategy(),
        EnTranslationStrategy(),
      ]),
    );
    authController = AuthController(
      repository: LocalFirebaseReadyAuthRepository(),
    );
    navigationController = NavigationController();
    privacyController = AppModeAndPrivacyController();
    this.recorderGateway =
        recorderGateway ?? const SyntheticAudioRecorderGateway();
    this.audioBridge = audioBridge ?? createPlatformAudioBridge();
    this.featureExtractor =
        featureExtractor ?? const DspEdgeFeatureExtractor();
    this.syncRepository = syncRepository ?? OfflineQueueVoiceSyncRepository();
    this.healthRiskGateway = healthRiskGateway ??
        RestHealthRiskGateway(baseUrl: aiServiceBaseUrl);
    this.studyCollectionGateway = studyCollectionGateway ??
        RestStudyCollectionGateway(baseUrl: aiServiceBaseUrl);
    this.replayStore = replayStore ?? InMemoryLocalAudioReplayStore();
    journalRepository =
        LocalVoiceJournalRepository(replayStore: this.replayStore);
    audioGuardEvaluator = const AudioGuardEvaluator();
    insightPresenter = const VoiceInsightPresenter();
    treeStreakGame = TreeStreakGame();
    demoTreeStreakGame = TreeStreakGame();
    minigameRegistry = MinigameRegistry()..register(treeStreakGame);
    captureUseCase = CaptureAndExtractVoiceUseCase(
      recorder: this.recorderGateway,
      extractor: this.featureExtractor,
      syncRepository: this.syncRepository,
      minigameRegistry: minigameRegistry,
    );
  }

  late final LocaleController localeController;
  late final AuthController authController;
  late final NavigationController navigationController;
  late final AppModeAndPrivacyController privacyController;
  late final AudioRecorderGateway recorderGateway;
  late final LiveAudioPlatformBridge audioBridge;
  late final EdgeFeatureExtractor featureExtractor;
  late final VoiceSyncRepository syncRepository;
  late final HealthRiskGateway healthRiskGateway;
  late final StudyCollectionGateway studyCollectionGateway;
  late final LocalAudioReplayStore replayStore;
  late final LocalVoiceJournalRepository journalRepository;
  late final AudioGuardEvaluator audioGuardEvaluator;
  late final VoiceInsightPresenter insightPresenter;
  late final MinigameRegistry minigameRegistry;
  late final TreeStreakGame treeStreakGame;
  late final TreeStreakGame demoTreeStreakGame;
  late final CaptureAndExtractVoiceUseCase captureUseCase;

  TreeStreakGame treeGameForMode(DomixiAppMode mode) =>
      mode == DomixiAppMode.demo ? demoTreeStreakGame : treeStreakGame;

  /// Seeds 3 deterministic, 0-raw-audio Demo Mode sessions + 3-day Sprout streak
  /// strictly inside the isolated `'demo'` bucket.
  Future<void> seedDemoDataIfEmpty(String subjectId) async {
    if (journalRepository.listSessions('demo').isNotEmpty) return;

    final now = DateTime.now();
    final offsetMin = now.timeZoneOffset.inMinutes;
    final platformName = kIsWeb
        ? 'web'
        : switch (defaultTargetPlatform) {
            TargetPlatform.iOS => 'ios',
            TargetPlatform.android => 'android',
            _ => 'web',
          };
    final presets = <({int daysAgo, int durationMs, double snrDb, double f0, double jitter, double shimmer})>[
      (daysAgo: 3, durationMs: 2800, snrDb: 29.31, f0: 178.4, jitter: 0.42, shimmer: 2.10),
      (daysAgo: 1, durationMs: 3100, snrDb: 29.69, f0: 181.2, jitter: 0.39, shimmer: 1.98),
      (daysAgo: 0, durationMs: 3000, snrDb: 29.71, f0: 182.6, jitter: 0.36, shimmer: 1.92),
    ];

    for (var i = 0; i < presets.length; i++) {
      final preset = presets[i];
      final localDay = now.subtract(Duration(days: preset.daysAgo));
      final localDate =
          '${localDay.year.toString().padLeft(4, '0')}-${localDay.month.toString().padLeft(2, '0')}-${localDay.day.toString().padLeft(2, '0')}';
      final recordedUtc = localDay.toUtc();
      final key = '00000000-0000-4000-8000-demo0000000${i + 1}';

      final payload = VoiceFeaturePayload(
        idempotencyKey: key,
        pseudonymousSubjectId: subjectId,
        recordedAtUtc: recordedUtc,
        clientTimezoneOffsetMinutes: offsetMin,
        platform: platformName,
        extractorVersion: '0.3.1',
        audioMetrics: AudioMetrics(
          durationMs: preset.durationMs,
          sampleRateHz: 16000,
          snrDb: preset.snrDb,
        ),
        features: AcousticFeatures(
          mfccMean: List<double>.generate(13, (k) => double.parse((0.25 + k * 0.04).toStringAsFixed(3))),
          mfccStd: List<double>.generate(13, (k) => double.parse((0.08 + k * 0.01).toStringAsFixed(3))),
          pitchF0Hz: preset.f0,
          jitterPercent: preset.jitter,
          shimmerPercent: preset.shimmer,
        ),
      );

      final peaks = List<double>.generate(
        48,
        (idx) => (0.22 + 0.58 * math.sin((idx + i * 5) * 0.31).abs()).clamp(0.12, 0.92),
        growable: false,
      );

      // Synthesize audible local-only WAV for Demo Instant & A/B Replay,
      // then wipe temporary RawPcmBuffer immediately in finally (Rule #4).
      const sampleRate = 16000;
      final totalSamples = (sampleRate * preset.durationMs) ~/ 1000;
      final samples = Float64List(totalSamples);
      final durationSec = preset.durationMs / 1000.0;
      for (var s = 0; s < totalSamples; s++) {
        final t = s / sampleRate;
        final env = math.sin(math.pi * (t / durationSec).clamp(0.0, 1.0)) *
            (0.7 + 0.3 * math.sin(2 * math.pi * 2.2 * t));
        final tone = 0.32 * math.sin(2 * math.pi * preset.f0 * t) +
            0.13 * math.sin(2 * math.pi * preset.f0 * 2 * t) +
            0.05 * math.sin(2 * math.pi * preset.f0 * 3 * t);
        samples[s] = (tone * env).clamp(-1.0, 1.0);
      }
      final rawBuf = RawPcmBuffer(samples: samples, sampleRateHz: sampleRate);
      late final Uint8List wavBytes;
      try {
        wavBytes = WavCodec.encodePcmToWav(
          rawBuf.readSamples(),
          sampleRateHz: sampleRate,
        );
      } finally {
        rawBuf.wipe();
      }

      await journalRepository.saveSession(
        'demo',
        VoiceJournalSession(
          sessionId: 'demo-sess-${i + 1}',
          idempotencyKey: key,
          localDate: localDate,
          recordedAtUtc: recordedUtc,
          taskId: 'daily_quest_v1',
          qcStatus: AudioGuardStatus.ready,
          durationMs: preset.durationMs,
          snrDb: preset.snrDb,
          waveformPeaks: peaks,
          selfReportTags: const <String>[],
          hasLocalAudio: true,
          isDemo: true,
          payload: payload,
        ),
        wavBytes: wavBytes,
      );

      demoTreeStreakGame.onValidRecordingCompleted(
        idempotencyKey: key,
        recordedAtUtc: recordedUtc,
        clientTimezoneOffsetMinutes: offsetMin,
      );
    }
  }
}
