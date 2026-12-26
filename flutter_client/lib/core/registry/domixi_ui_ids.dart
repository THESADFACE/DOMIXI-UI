/// Canonical UI Block IDs & CSS Class constants synced 1-to-1 with
/// `docs/contracts/ui_block_registry.json` (v1.1.0) and `docs/UI_COMPONENT_ID_REGISTRY.md`.
abstract final class DomixiUiIds {
  static const String appRoot = 'domixi-app-root';
  static const String screenAuth = 'domixi-screen-auth';
  static const String screenStudio = 'domixi-screen-studio';

  static const String ctrlLangSlider = 'domixi-ctrl-lang-slider';
  static const String ctrlLangThumb = 'domixi-ctrl-lang-thumb';
  static const String ctrlLangOptVi = 'domixi-ctrl-lang-opt-vi';
  static const String ctrlLangOptEn = 'domixi-ctrl-lang-opt-en';

  static const String blockHeroPanel = 'domixi-block-hero-panel';
  static const String brandWordmark = 'domixi-brand-wordmark';
  static const String brandSanctuaryTag = 'domixi-brand-sanctuary-tag';
  static const String blockVoiceRings = 'domixi-block-voice-rings';
  static const String heroHeadline = 'domixi-hero-headline';
  static const String heroSubtitle = 'domixi-hero-subtitle';

  static const String blockAuthPanel = 'domixi-block-auth-panel';
  static const String authEyebrow = 'domixi-auth-eyebrow';
  static const String authTitle = 'domixi-auth-title';
  static const String authSubtitle = 'domixi-auth-subtitle';
  static const String ctrlAuthTabs = 'domixi-ctrl-auth-tabs';
  static const String tabSignIn = 'domixi-tab-signin';
  static const String tabSignUp = 'domixi-tab-signup';
  static const String formAuth = 'domixi-form-auth';
  static const String fieldDisplayName = 'domixi-field-display-name';
  static const String inputDisplayName = 'domixi-input-display-name';
  static const String fieldEmail = 'domixi-field-email';
  static const String inputEmail = 'domixi-input-email';
  static const String fieldPassword = 'domixi-field-password';
  static const String inputPassword = 'domixi-input-password';
  static const String btnAuthSubmit = 'domixi-btn-auth-submit';
  static const String btnAuthSwitchMode = 'domixi-btn-auth-switch-mode';
  static const String btnDemoEntry = 'domixi-btn-demo-entry';
  static const String badgeEdgePrivacy = 'domixi-badge-edge-privacy';
  static const String alertAuthFeedback = 'domixi-alert-auth-feedback';

  static const String blockTopbar = 'domixi-block-topbar';
  static const String badgeSubjectId = 'domixi-badge-subject-id';
  static const String badgeSyncStatus = 'domixi-badge-sync-status';
  static const String badgeAppMode = 'domixi-badge-app-mode';
  static const String btnSignOut = 'domixi-btn-signout';
  static const String btnProfileShortcut = 'domixi-btn-profile-shortcut';
  static const String navSidebar = 'domixi-nav-sidebar';
  static const String navBottom = 'domixi-nav-bottom';
  static const String navItemHome = 'domixi-nav-item-home';
  static const String navItemRecorder = 'domixi-nav-item-recorder';
  static const String navItemJournal = 'domixi-nav-item-journal';
  static const String navItemGarden = 'domixi-nav-item-garden';
  static const String navItemInsight = 'domixi-nav-item-insight';
  static const String navItemProfile = 'domixi-nav-item-profile';

  static const String pageHome = 'domixi-page-home';
  static const String blockDailyQuest = 'domixi-block-daily-quest';
  static const String btnStartQuest = 'domixi-btn-start-quest';
  static const String btnRestTodayHome = 'domixi-btn-rest-today-home';
  static const String blockHomeGardenPreview = 'domixi-block-home-garden-preview';
  static const String blockHomeRecent = 'domixi-block-home-recent';

  static const String pageRecorder = 'domixi-page-recorder';
  static const String blockVoiceRecorder = 'domixi-block-voice-recorder';
  static const String ctrlTaskTabs = 'domixi-ctrl-task-tabs';
  static const String blockReadingPrompt = 'domixi-block-reading-prompt';
  static const String ctrlRecordToggle = 'domixi-ctrl-record-toggle';
  static const String ctrlWavUpload = 'domixi-ctrl-wav-upload';
  static const String btnDemoCapture = 'domixi-btn-demo-capture';
  static const String meterAudioMetrics = 'domixi-meter-audio-metrics';
  static const String badgeBufferHygiene = 'domixi-badge-buffer-hygiene';
  static const String blockAudioGuard = 'domixi-block-audio-guard';
  static const String blockInstantReplay = 'domixi-block-instant-replay';
  static const String ctrlSelfReport = 'domixi-ctrl-self-report';
  static const String alertEmergencySafety = 'domixi-alert-emergency-safety';
  static const String ctrlLocalReplayConsent = 'domixi-ctrl-local-replay-consent';
  static const String btnSaveRecording = 'domixi-btn-save-recording';
  static const String btnRerecord = 'domixi-btn-rerecord';

  static const String pageJournal = 'domixi-page-journal';
  static const String blockJournalCalendar = 'domixi-block-journal-calendar';
  static const String listJournalSessions = 'domixi-list-journal-sessions';
  static const String blockAbPlayer = 'domixi-block-ab-player';

  static const String pageGarden = 'domixi-page-garden';
  static const String blockTreeMinigame = 'domixi-block-tree-minigame';
  static const String visualBotanicalTree = 'domixi-visual-botanical-tree';
  static const String visualTreeStage = 'domixi-visual-tree-stage';
  static const String metricStreakCount = 'domixi-metric-streak-count';
  static const String blockTreeGuard = 'domixi-block-tree-guard';
  static const String btnRestToday = 'domixi-btn-rest-today';
  static const String inputTreeName = 'domixi-input-tree-name';
  static const String blockWeeklyRecap = 'domixi-block-weekly-recap';

  static const String pageInsight = 'domixi-page-insight';
  static const String blockInsightCards = 'domixi-block-insight-cards';
  static const String blockAiScreening = 'domixi-block-ai-screening';
  static const String btnRunScreening = 'domixi-btn-run-screening';
  static const String badgeNonDiagnostic = 'domixi-badge-non-diagnostic';
  static const String ctrlTechMetricsToggle = 'domixi-ctrl-tech-metrics-toggle';
  static const String blockEdgeFeatures = 'domixi-block-edge-features';
  static const String listFeatureMetrics = 'domixi-list-feature-metrics';
  static const String blockResearchSandbox = 'domixi-block-research-sandbox';

  static const String pageProfile = 'domixi-page-profile';
  static const String blockModeSwitcher = 'domixi-block-mode-switcher';
  static const String blockConsentCenter = 'domixi-block-consent-center';
  static const String blockSyncQueue = 'domixi-block-sync-queue';
  static const String ctrlOfflineSim = 'domixi-ctrl-offline-sim';
  static const String btnFlushSync = 'domixi-btn-flush-sync';
  static const String listSyncItems = 'domixi-list-sync-items';
  static const String blockDataControls = 'domixi-block-data-controls';
  static const String btnExportData = 'domixi-btn-export-data';
  static const String btnHardDelete = 'domixi-btn-hard-delete';
  static const String modalHardDelete = 'domixi-modal-hard-delete';
}

abstract final class DomixiCssClasses {
  static const String appShell = 'dmx-app-shell';
  static const String screenAuth = 'dmx-screen-auth';
  static const String screenStudio = 'dmx-screen-studio';
  static const String langSlider = 'dmx-lang-slider';
  static const String langSliderThumb = 'dmx-lang-slider__thumb';
  static const String langSliderOption = 'dmx-lang-slider__option';
  static const String heroPanel = 'dmx-hero-panel';
  static const String heroWordmark = 'dmx-hero-panel__wordmark';
  static const String heroTag = 'dmx-hero-panel__tag';
  static const String voiceRings = 'dmx-voice-rings';
  static const String heroHeadline = 'dmx-hero-panel__headline';
  static const String heroSubtitle = 'dmx-hero-panel__subtitle';
  static const String authPanel = 'dmx-auth-panel';
  static const String authEyebrow = 'dmx-auth-panel__eyebrow';
  static const String authTitle = 'dmx-auth-panel__title';
  static const String authSubtitle = 'dmx-auth-panel__subtitle';
  static const String segmentedTabs = 'dmx-segmented-tabs';
  static const String segmentedTabsTab = 'dmx-segmented-tabs__tab';
  static const String authForm = 'dmx-auth-form';
  static const String inputGroup = 'dmx-input-group';
  static const String input = 'dmx-input';
  static const String btnPrimary = 'dmx-btn-primary';
  static const String btnLink = 'dmx-btn-link';
  static const String btnDemoEntry = 'dmx-btn-demo-entry';
  static const String privacyBadge = 'dmx-privacy-badge';
  static const String statusBanner = 'dmx-status-banner';

  static const String topbar = 'dmx-topbar';
  static const String subjectPill = 'dmx-subject-pill';
  static const String syncPill = 'dmx-sync-pill';
  static const String modePill = 'dmx-mode-pill';
  static const String btnGhost = 'dmx-btn-ghost';
  static const String btnProfileShortcut = 'dmx-btn-profile-shortcut';
  static const String navSidebar = 'dmx-nav-sidebar';
  static const String navBottom = 'dmx-nav-bottom';
  static const String navItem = 'dmx-nav-item';

  static const String pageHome = 'dmx-page-home';
  static const String cardQuest = 'dmx-card-quest';
  static const String btnQuestCta = 'dmx-btn-quest-cta';
  static const String btnRest = 'dmx-btn-rest';
  static const String cardGardenMini = 'dmx-card-garden-mini';
  static const String cardRecent = 'dmx-card-recent';

  static const String pageRecorder = 'dmx-page-recorder';
  static const String cardRecorder = 'dmx-card-recorder';
  static const String taskTabs = 'dmx-task-tabs';
  static const String readingPrompt = 'dmx-reading-prompt';
  static const String btnRecord = 'dmx-btn-record';
  static const String btnWavUpload = 'dmx-btn-wav-upload';
  static const String btnDemoCapture = 'dmx-btn-demo-capture';
  static const String audioMetrics = 'dmx-audio-metrics';
  static const String hygienePill = 'dmx-hygiene-pill';
  static const String cardAudioGuard = 'dmx-card-audio-guard';
  static const String cardReplay = 'dmx-card-replay';
  static const String selfReportChips = 'dmx-self-report-chips';
  static const String emergencyCallout = 'dmx-emergency-callout';
  static const String consentCheck = 'dmx-consent-check';
  static const String btnSaveTake = 'dmx-btn-save-take';
  static const String btnRerecord = 'dmx-btn-rerecord';

  static const String pageJournal = 'dmx-page-journal';
  static const String cardCalendar = 'dmx-card-calendar';
  static const String journalList = 'dmx-journal-list';
  static const String cardAbPlayer = 'dmx-card-ab-player';

  static const String pageGarden = 'dmx-page-garden';
  static const String cardGarden = 'dmx-card-garden';
  static const String botanicalTree = 'dmx-botanical-tree';
  static const String treeStage = 'dmx-tree-stage';
  static const String streakCounter = 'dmx-streak-counter';
  static const String cardTreeGuard = 'dmx-card-tree-guard';
  static const String btnRestToday = 'dmx-btn-rest-today';
  static const String treeNameInput = 'dmx-tree-name-input';
  static const String cardWeeklyRecap = 'dmx-card-weekly-recap';

  static const String pageInsight = 'dmx-page-insight';
  static const String insightGrid = 'dmx-insight-grid';
  static const String cardScreening = 'dmx-card-screening';
  static const String btnSecondary = 'dmx-btn-secondary';
  static const String advisoryDisclaimer = 'dmx-advisory-disclaimer';
  static const String accordionToggle = 'dmx-accordion-toggle';
  static const String cardFeatures = 'dmx-card-features';
  static const String featureGrid = 'dmx-feature-grid';
  static const String cardResearchSandbox = 'dmx-card-research-sandbox';

  static const String pageProfile = 'dmx-page-profile';
  static const String cardModeSwitcher = 'dmx-card-mode-switcher';
  static const String cardConsent = 'dmx-card-consent';
  static const String cardSyncQueue = 'dmx-card-sync-queue';
  static const String btnOfflineToggle = 'dmx-btn-offline-toggle';
  static const String btnFlushSync = 'dmx-btn-flush-sync';
  static const String syncList = 'dmx-sync-list';
  static const String cardDataControls = 'dmx-card-data-controls';
  static const String btnExportData = 'dmx-btn-export-data';
  static const String btnHardDelete = 'dmx-btn-hard-delete';
  static const String modalDelete = 'dmx-modal-delete';
}
