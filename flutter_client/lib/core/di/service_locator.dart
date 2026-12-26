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
import '../../features/voice_pipeline/data/repositories/offline_queue_voice_sync_repository.dart';
import '../../features/voice_pipeline/domain/entities/audio_guard_report.dart';
import '../../features/voice_pipeline/domain/interfaces/local_audio_replay_store.dart';
import '../../features/voice_pipeline/domain/interfaces/voice_pipeline_interfaces.dart';
import '../../features/voice_pipeline/domain/usecases/capture_and_extract_voice_usecase.dart';

/// Constructor-injected OOP Dependency Container (Dependency Inversion Principle).
final class DomixiContainer {
  DomixiContainer({
    String aiServiceBaseUrl = 'http://127.0.0.1:8080',
    AudioRecorderGateway? recorderGateway,
    EdgeFeatureExtractor? featureExtractor,
    VoiceSyncRepository? syncRepository,
    HealthRiskGateway? healthRiskGateway,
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
    this.syncRepository = syncRepository ?? OfflineQueueVoiceSyncRepository();
    this.healthRiskGateway = healthRiskGateway ??
        RestHealthRiskGateway(baseUrl: aiServiceBaseUrl);
    this.replayStore = replayStore ?? InMemoryLocalAudioReplayStore();
    journalRepository = LocalVoiceJournalRepository(replayStore: this.replayStore);
    audioGuardEvaluator = const AudioGuardEvaluator();
    insightPresenter = const VoiceInsightPresenter();
    treeStreakGame = TreeStreakGame();
    minigameRegistry = MinigameRegistry()..register(treeStreakGame);
    captureUseCase = CaptureAndExtractVoiceUseCase(
      recorder: recorderGateway ?? const SyntheticAudioRecorderGateway(),
      extractor: featureExtractor ?? const DspEdgeFeatureExtractor(),
      syncRepository: this.syncRepository,
      minigameRegistry: minigameRegistry,
    );
  }

  late final LocaleController localeController;
  late final AuthController authController;
  late final NavigationController navigationController;
  late final AppModeAndPrivacyController privacyController;
  late final VoiceSyncRepository syncRepository;
  late final HealthRiskGateway healthRiskGateway;
  late final LocalAudioReplayStore replayStore;
  late final LocalVoiceJournalRepository journalRepository;
  late final AudioGuardEvaluator audioGuardEvaluator;
  late final VoiceInsightPresenter insightPresenter;
  late final MinigameRegistry minigameRegistry;
  late final TreeStreakGame treeStreakGame;
  late final CaptureAndExtractVoiceUseCase captureUseCase;
}
