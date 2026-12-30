(function () {
'use strict';

// ---- core/result.mjs ----
class AppFailure {
  constructor(code, messageKey) {
    this.code = code;
    this.messageKey = messageKey;
    Object.freeze(this);
  }
}
class Result {
  constructor(ok, value, failure) {
    this.ok = ok;
    this.value = value;
    this.failure = failure;
    Object.freeze(this);
  }

  static success(value) {
    return new Result(true, value, null);
  }

  static fail(code, messageKey) {
    return new Result(false, null, new AppFailure(code, messageKey));
  }
}
const AsyncFlowStatus = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  QUEUED_OFFLINE: 'queuedOffline',
  SUCCESS: 'success',
  ERROR: 'error',
});

// ---- core/ui_ids.mjs ----
/**
 * Canonical Semantic UI Block IDs & CSS Classes synced 1-to-1 with
 * `docs/contracts/ui_block_registry.json` (v1.1.0) and
 * `flutter_client/lib/core/registry/domixi_ui_ids.dart`.
 */
const DOMIXI_UI_IDS = Object.freeze({
  appRoot: 'domixi-app-root',
  screenAuth: 'domixi-screen-auth',
  screenStudio: 'domixi-screen-studio',

  ctrlLangSlider: 'domixi-ctrl-lang-slider',
  ctrlLangThumb: 'domixi-ctrl-lang-thumb',
  ctrlLangOptVi: 'domixi-ctrl-lang-opt-vi',
  ctrlLangOptEn: 'domixi-ctrl-lang-opt-en',

  blockHeroPanel: 'domixi-block-hero-panel',
  brandWordmark: 'domixi-brand-wordmark',
  brandSanctuaryTag: 'domixi-brand-sanctuary-tag',
  blockVoiceRings: 'domixi-block-voice-rings',
  heroHeadline: 'domixi-hero-headline',
  heroSubtitle: 'domixi-hero-subtitle',

  blockAuthPanel: 'domixi-block-auth-panel',
  authEyebrow: 'domixi-auth-eyebrow',
  authTitle: 'domixi-auth-title',
  authSubtitle: 'domixi-auth-subtitle',
  ctrlAuthTabs: 'domixi-ctrl-auth-tabs',
  tabSignIn: 'domixi-tab-signin',
  tabSignUp: 'domixi-tab-signup',
  formAuth: 'domixi-form-auth',
  fieldDisplayName: 'domixi-field-display-name',
  inputDisplayName: 'domixi-input-display-name',
  fieldEmail: 'domixi-field-email',
  inputEmail: 'domixi-input-email',
  fieldPassword: 'domixi-field-password',
  inputPassword: 'domixi-input-password',
  btnAuthSubmit: 'domixi-btn-auth-submit',
  btnAuthSwitchMode: 'domixi-btn-auth-switch-mode',
  btnDemoEntry: 'domixi-btn-demo-entry',
  badgeEdgePrivacy: 'domixi-badge-edge-privacy',
  alertAuthFeedback: 'domixi-alert-auth-feedback',

  blockTopbar: 'domixi-block-topbar',
  badgeSubjectId: 'domixi-badge-subject-id',
  badgeSyncStatus: 'domixi-badge-sync-status',
  badgeAppMode: 'domixi-badge-app-mode',
  btnSignOut: 'domixi-btn-signout',
  btnProfileShortcut: 'domixi-btn-profile-shortcut',
  navSidebar: 'domixi-nav-sidebar',
  navBottom: 'domixi-nav-bottom',
  navItemHome: 'domixi-nav-item-home',
  navItemRecorder: 'domixi-nav-item-recorder',
  navItemJournal: 'domixi-nav-item-journal',
  navItemGarden: 'domixi-nav-item-garden',
  navItemInsight: 'domixi-nav-item-insight',
  navItemProfile: 'domixi-nav-item-profile',

  pageHome: 'domixi-page-home',
  blockDailyQuest: 'domixi-block-daily-quest',
  btnStartQuest: 'domixi-btn-start-quest',
  btnRestTodayHome: 'domixi-btn-rest-today-home',
  blockHomeGardenPreview: 'domixi-block-home-garden-preview',
  blockHomeRecent: 'domixi-block-home-recent',

  pageRecorder: 'domixi-page-recorder',
  blockVoiceRecorder: 'domixi-block-voice-recorder',
  ctrlTaskTabs: 'domixi-ctrl-task-tabs',
  blockReadingPrompt: 'domixi-block-reading-prompt',
  ctrlRecordToggle: 'domixi-ctrl-record-toggle',
  ctrlWavUpload: 'domixi-ctrl-wav-upload',
  btnDemoCapture: 'domixi-btn-demo-capture',
  meterAudioMetrics: 'domixi-meter-audio-metrics',
  badgeBufferHygiene: 'domixi-badge-buffer-hygiene',
  blockAudioGuard: 'domixi-block-audio-guard',
  blockInstantReplay: 'domixi-block-instant-replay',
  ctrlSelfReport: 'domixi-ctrl-self-report',
  alertEmergencySafety: 'domixi-alert-emergency-safety',
  ctrlLocalReplayConsent: 'domixi-ctrl-local-replay-consent',
  btnSaveRecording: 'domixi-btn-save-recording',
  btnRerecord: 'domixi-btn-rerecord',

  pageJournal: 'domixi-page-journal',
  blockJournalCalendar: 'domixi-block-journal-calendar',
  listJournalSessions: 'domixi-list-journal-sessions',
  blockAbPlayer: 'domixi-block-ab-player',

  pageGarden: 'domixi-page-garden',
  blockTreeMinigame: 'domixi-block-tree-minigame',
  visualBotanicalTree: 'domixi-visual-botanical-tree',
  visualTreeStage: 'domixi-visual-tree-stage',
  metricStreakCount: 'domixi-metric-streak-count',
  blockTreeGuard: 'domixi-block-tree-guard',
  btnRestToday: 'domixi-btn-rest-today',
  inputTreeName: 'domixi-input-tree-name',
  blockWeeklyRecap: 'domixi-block-weekly-recap',

  pageInsight: 'domixi-page-insight',
  blockInsightCards: 'domixi-block-insight-cards',
  blockAiScreening: 'domixi-block-ai-screening',
  btnRunScreening: 'domixi-btn-run-screening',
  badgeNonDiagnostic: 'domixi-badge-non-diagnostic',
  ctrlTechMetricsToggle: 'domixi-ctrl-tech-metrics-toggle',
  blockEdgeFeatures: 'domixi-block-edge-features',
  listFeatureMetrics: 'domixi-list-feature-metrics',
  blockResearchSandbox: 'domixi-block-research-sandbox',

  pageProfile: 'domixi-page-profile',
  blockModeSwitcher: 'domixi-block-mode-switcher',
  blockConsentCenter: 'domixi-block-consent-center',
  blockSyncQueue: 'domixi-block-sync-queue',
  ctrlOfflineSim: 'domixi-ctrl-offline-sim',
  btnFlushSync: 'domixi-btn-flush-sync',
  listSyncItems: 'domixi-list-sync-items',
  blockDataControls: 'domixi-block-data-controls',
  btnExportData: 'domixi-btn-export-data',
  btnHardDelete: 'domixi-btn-hard-delete',
  modalHardDelete: 'domixi-modal-hard-delete',
});
const DOMIXI_CSS_CLASSES = Object.freeze({
  appShell: 'dmx-app-shell',
  screenAuth: 'dmx-screen-auth',
  screenStudio: 'dmx-screen-studio',
  langSlider: 'dmx-lang-slider',
  langSliderThumb: 'dmx-lang-slider__thumb',
  langSliderOption: 'dmx-lang-slider__option',
  heroPanel: 'dmx-hero-panel',
  heroWordmark: 'dmx-hero-panel__wordmark',
  heroTag: 'dmx-hero-panel__tag',
  voiceRings: 'dmx-voice-rings',
  heroHeadline: 'dmx-hero-panel__headline',
  heroSubtitle: 'dmx-hero-panel__subtitle',
  authPanel: 'dmx-auth-panel',
  authEyebrow: 'dmx-auth-panel__eyebrow',
  authTitle: 'dmx-auth-panel__title',
  authSubtitle: 'dmx-auth-panel__subtitle',
  segmentedTabs: 'dmx-segmented-tabs',
  segmentedTabsTab: 'dmx-segmented-tabs__tab',
  authForm: 'dmx-auth-form',
  inputGroup: 'dmx-input-group',
  input: 'dmx-input',
  btnPrimary: 'dmx-btn-primary',
  btnLink: 'dmx-btn-link',
  btnDemoEntry: 'dmx-btn-demo-entry',
  privacyBadge: 'dmx-privacy-badge',
  statusBanner: 'dmx-status-banner',

  topbar: 'dmx-topbar',
  subjectPill: 'dmx-subject-pill',
  syncPill: 'dmx-sync-pill',
  modePill: 'dmx-mode-pill',
  btnGhost: 'dmx-btn-ghost',
  btnProfileShortcut: 'dmx-btn-profile-shortcut',
  navSidebar: 'dmx-nav-sidebar',
  navBottom: 'dmx-nav-bottom',
  navItem: 'dmx-nav-item',

  pageHome: 'dmx-page-home',
  cardQuest: 'dmx-card-quest',
  btnQuestCta: 'dmx-btn-quest-cta',
  btnRest: 'dmx-btn-rest',
  cardGardenMini: 'dmx-card-garden-mini',
  cardRecent: 'dmx-card-recent',

  pageRecorder: 'dmx-page-recorder',
  cardRecorder: 'dmx-card-recorder',
  taskTabs: 'dmx-task-tabs',
  readingPrompt: 'dmx-reading-prompt',
  btnRecord: 'dmx-btn-record',
  btnWavUpload: 'dmx-btn-wav-upload',
  btnDemoCapture: 'dmx-btn-demo-capture',
  audioMetrics: 'dmx-audio-metrics',
  hygienePill: 'dmx-hygiene-pill',
  cardAudioGuard: 'dmx-card-audio-guard',
  cardReplay: 'dmx-card-replay',
  selfReportChips: 'dmx-self-report-chips',
  emergencyCallout: 'dmx-emergency-callout',
  consentCheck: 'dmx-consent-check',
  btnSaveTake: 'dmx-btn-save-take',
  btnRerecord: 'dmx-btn-rerecord',

  pageJournal: 'dmx-page-journal',
  cardCalendar: 'dmx-card-calendar',
  journalList: 'dmx-journal-list',
  cardAbPlayer: 'dmx-card-ab-player',

  pageGarden: 'dmx-page-garden',
  cardGarden: 'dmx-card-garden',
  botanicalTree: 'dmx-botanical-tree',
  treeStage: 'dmx-tree-stage',
  streakCounter: 'dmx-streak-counter',
  cardTreeGuard: 'dmx-card-tree-guard',
  btnRestToday: 'dmx-btn-rest-today',
  treeNameInput: 'dmx-tree-name-input',
  cardWeeklyRecap: 'dmx-card-weekly-recap',

  pageInsight: 'dmx-page-insight',
  insightGrid: 'dmx-insight-grid',
  cardScreening: 'dmx-card-screening',
  btnSecondary: 'dmx-btn-secondary',
  advisoryDisclaimer: 'dmx-advisory-disclaimer',
  accordionToggle: 'dmx-accordion-toggle',
  cardFeatures: 'dmx-card-features',
  featureGrid: 'dmx-feature-grid',
  cardResearchSandbox: 'dmx-card-research-sandbox',

  pageProfile: 'dmx-page-profile',
  cardModeSwitcher: 'dmx-card-mode-switcher',
  cardConsent: 'dmx-card-consent',
  cardSyncQueue: 'dmx-card-sync-queue',
  btnOfflineToggle: 'dmx-btn-offline-toggle',
  btnFlushSync: 'dmx-btn-flush-sync',
  syncList: 'dmx-sync-list',
  cardDataControls: 'dmx-card-data-controls',
  btnExportData: 'dmx-btn-export-data',
  btnHardDelete: 'dmx-btn-hard-delete',
  modalDelete: 'dmx-modal-delete',
});

// ---- localization/translations.mjs ----
class TranslationStrategy {
  constructor(code, messages) {
    this.code = code;
    this.messages = Object.freeze({ ...messages });
    Object.freeze(this);
  }

  t(key) {
    return this.messages[key] ?? key;
  }
}
class VietnameseTranslationStrategy extends TranslationStrategy {
  constructor() {
    super('vi', {
      'brand.name': 'D.O.M.I.X.I',
      'lang.vi': 'VI',
      'lang.en': 'EN',
      'lang.ariaLabel': 'Chuyển đổi ngôn ngữ Tiếng Việt / Tiếng Anh',
      'hero.sanctuaryTag': 'KHÔNG GIAN CÁ NHÂN',
      'hero.headline': 'Một góc nhỏ\nđể lắng nghe mình.',
      'hero.subtitle': 'Ghi lại giọng nói. Hiểu mình hơn mỗi ngày.',
      'auth.eyebrow': '•  TÀI KHOẢN D.O.M.I.X.I',
      'auth.titleSignIn': 'Chào mừng trở lại',
      'auth.titleSignUp': 'Bắt đầu hành trình',
      'auth.subtitleSignIn': 'Đăng nhập để mở nhật ký giọng nói của bạn.',
      'auth.subtitleSignUp': 'Tạo tài khoản để lưu giữ và lắng nghe giọng nói mỗi ngày.',
      'auth.tabSignIn': 'Đăng nhập',
      'auth.tabSignUp': 'Đăng ký',
      'auth.displayNameLabel': 'Tên hiển thị',
      'auth.displayNamePlaceholder': 'Ví dụ: Minh Anh',
      'auth.emailLabel': 'Email',
      'auth.emailPlaceholder': 'ban@vidu.vn',
      'auth.passwordLabel': 'Mật khẩu',
      'auth.passwordPlaceholder': 'Nhập mật khẩu',
      'auth.submitSignIn': 'Đăng nhập →',
      'auth.submitSignUp': 'Tạo tài khoản →',
      'auth.switchToSignUp': 'Chưa có tài khoản? Đăng ký',
      'auth.switchToSignIn': 'Đã có tài khoản? Đăng nhập',
      'auth.demoEntry': 'Dùng thử nhanh (Chế độ Demo) →',
      'auth.passwordHint': 'Tối thiểu 8 ký tự',
      'auth.showPassword': 'Hiện',
      'auth.hidePassword': 'Ẩn',
      'auth.orDivider': 'hoặc',
      'auth.demoHint': 'Xem trước 3 bản ghi mẫu · Không cần tạo tài khoản',
      'home.greetingPrefix': 'Chào',
      'auth.errorInvalidEmail': 'Email chưa đúng định dạng.',
      'auth.errorWeakPassword': 'Mật khẩu cần tối thiểu 8 ký tự.',
      'auth.errorEmptyName': 'Vui lòng nhập tên hiển thị.',
      'privacy.edgeBadge': 'QUYỀN RIÊNG TƯ THIẾT BỊ BIÊN · KHÔNG GỬI ÂM THANH THÔ',

      'nav.home': 'Tổng quan',
      'nav.recorder': 'Ghi âm & Audio Guard',
      'nav.journal': 'Nhật ký & A/B Replay',
      'nav.garden': 'Khu vườn & Tree Guard',
      'nav.insight': 'Nhận xét (Insight)',
      'nav.profile': 'Hồ sơ & Quyền riêng tư',
      'nav.homeShort': 'Tổng quan',
      'nav.recorderShort': 'Ghi âm',
      'nav.journalShort': 'Nhật ký',
      'nav.gardenShort': 'Khu vườn',
      'nav.insightShort': 'Nhận xét',
      'nav.profileShort': 'Hồ sơ',

      'mode.demoBadge': 'CHẾ ĐỘ DEMO',
      'mode.personalBadge': 'CÁ NHÂN / STUDY',
      'mode.title': 'Chế độ Dữ liệu (Tách biệt hoàn toàn)',
      'mode.desc': 'Chế độ Demo có sẵn 3 bản ghi WAV tổng hợp để thử nghe lại A/B ngay. Chế độ Cá nhân/Nghiên cứu khởi đầu trống trung thực.',
      'mode.demoBtn': 'Chế độ Demo (3 mẫu sẵn)',
      'mode.personalBtn': 'Cá nhân / Nghiên cứu',

      'home.title': 'Chào bạn · Daily Voice Quest',
      'home.subtitle': 'Ghi một đoạn giọng ngắn 20–30 giây để nuôi cây và tạo nhật ký giọng nói cá nhân.',
      'home.questTitle': 'Nhiệm vụ hôm nay · Gửi lời chào cho khu vườn',
      'home.startQuestCta': '● Bắt đầu ghi âm (20–30s)',
      'home.recentTitle': 'Phiên ghi âm gần đây',
      'home.recentEmpty': 'Chưa có bản ghi nào trong chế độ này. Hãy thực hiện Daily Voice Quest đầu tiên của bạn!',

      'recorder.pageTitle': 'Ghi âm & Audio Guard · Nghe lại cục bộ',
      'recorder.pageSubtitle': 'Kiểm tra chất lượng âm thanh trước khi lưu. Bộ đệm PCM luôn bị xóa sạch trong khối finally.',
      'recorder.taskQuest': 'Daily Voice Quest (Chuẩn so sánh)',
      'recorder.taskPostcard': 'Voice Postcard (Lời nhắn tự do)',
      'recorder.questPrompt': '“Hôm nay tôi thức dậy vào buổi sáng và chuẩn bị bắt đầu một ngày mới.”',
      'recorder.postcardPrompt': 'Nói vài câu tự do về cảm xúc hôm nay của bạn. Postcard được lưu tách biệt khỏi tập so sánh Daily Quest.',
      'recorder.micStart': '● Ghi âm Micro',
      'recorder.micStop': '■ Dừng ghi âm',
      'recorder.uploadWav': 'Tải file .WAV',
      'recorder.demoSample': 'Mẫu Demo (Rõ)',
      'recorder.demoNoisy': 'Mẫu Demo (Nhiễu)',
      'recorder.replayTitle': 'Nghe lại tức thời (Cục bộ trên thiết bị)',
      'recorder.replayEmpty': 'Hãy ghi âm, tải file .WAV hoặc bấm Mẫu Demo để nghe lại và kiểm tra Audio Guard.',
      'recorder.play': '▶ Nghe lại',
      'recorder.pause': '❚❚ Tạm dừng',
      'recorder.selfReportTitle': 'Tự báo cáo cảm giác hôm nay (tùy chọn)',
      'recorder.localReplayConsent': 'Đồng ý lưu bản thu cục bộ trên thiết bị để nghe lại & đối chiếu A/B (0 byte tải lên mạng).',
      'recorder.saveAndGrow': 'Lưu & Nuôi cây →',
      'recorder.rerecord': 'Bỏ & Thu lại',
      'recorder.savedToast': 'Đã trích xuất đặc trưng biên, xóa bộ đệm PCM và cập nhật Khu vườn!',
      'recorder.micError': 'Không thể truy cập Micro. Hãy cấp quyền hoặc dùng nút Tải file .WAV / Mẫu Demo.',

      'guard.title': 'Audio Guard · Kiểm tra chất lượng',
      'guard.idle': 'Chờ bản thu',
      'guard.ready': 'Sẵn sàng lưu',
      'guard.recheck': 'Nên thu lại (Nhiễu/Nhỏ)',
      'guard.blocked': 'Chặn lưu (Lỗi âm thanh)',
      'guard.duration': 'Thời lượng',
      'guard.snr': 'SNR',
      'guard.clipping': 'Clipping',
      'guard.silence': 'Tín hiệu',
      'guard.ok': 'Đạt',
      'guard.fail': 'Cần kiểm tra',
      'guard.summaryIdle': 'Audio Guard sẽ tự động kiểm tra im lặng, cắt đỉnh (clipping), độ dài và tiếng ồn nền.',
      'guard.summaryReady': 'Âm lượng rõ ràng, không cắt đỉnh. Bản thu đủ điều kiện trích xuất đặc trưng biên.',
      'guard.summaryRecheck': 'Phát hiện tiếng ồn nền hoặc mức tín hiệu chưa tối ưu. Bạn có thể thu lại ở nơi yên tĩnh hơn.',
      'guard.summaryBlocked': 'Bản thu quá ngắn, im lặng hoặc chứa dữ liệu hỏng. Không thể phân tích hay lưu.',

      'symptom.hoarseness': 'Khàn giọng',
      'symptom.soreThroat': 'Đau / rát họng',
      'symptom.fatigue': 'Mệt giọng',
      'symptom.dyspnea': 'Khó thở / Khò khè',
      'safety.emergencyDyspnea': 'CẢNH BÁO AN TOÀN Y TẾ: Bạn vừa ghi nhận triệu chứng khó thở/khò khè. Nếu khó thở nghiêm trọng hoặc không thể nói trọn câu, hãy DỪNG ứng dụng và tìm hỗ trợ y tế khẩn cấp ngay lập tức. D.O.M.I.X.I không đánh giá mức độ nguy hiểm hay chẩn đoán bệnh.',

      'journal.title': 'Nhật ký Giọng nói & Nghe đối chiếu A/B',
      'journal.subtitle': 'Chỉ cho phép đối chiếu A/B giữa hai bản thu cùng nhiệm vụ. Ngày trống hiển thị trung thực.',
      'journal.calendarTitle': 'Lịch 14 ngày gần nhất',
      'journal.legendRecorded': 'Đã ghi',
      'journal.legendGuarded': 'Tree Guard / Nghỉ',
      'journal.legendEmpty': 'Trống',
      'journal.emptyTitle': 'Nhật ký đang trống',
      'journal.emptyDesc': 'Chưa có bản ghi nào được lưu ở chế độ hiện tại. Hãy sang trang Ghi âm để lưu bản đầu tiên.',
      'journal.abTitle': 'Trình nghe đối chiếu A/B (Dual-Waveform · Cục bộ 100%)',
      'journal.abNeedTwo': 'Cần tối thiểu 2 bản ghi cục bộ cùng nhiệm vụ (Daily Quest) để bật đối chiếu A/B.',
      'journal.selectA': 'Bản thu A',
      'journal.selectB': 'Bản thu B',
      'journal.playA': '▶ Nghe A',
      'journal.playB': '▶ Nghe B',
      'journal.toggleAB': '⇄ Đổi A / B',
      'journal.deleteItem': 'Xóa bản ghi',
      'journal.noLocalAudio': 'Chỉ lưu đặc trưng (không giữ audio)',

      'garden.pageTitle': 'Khu vườn Giọng nói & Bảo vệ Cây (Tree Guard)',
      'garden.pageSubtitle': 'Cây lớn lên theo thói quen tự nguyện (tối đa 1 bước/ngày). Nghỉ hôm nay không bao giờ bị phạt.',
      'garden.guardTitle': 'Tree Guard · Khiên bảo vệ chuỗi ngày',
      'garden.guardShields': 'Khiên đang có',
      'garden.guardRule': 'Khởi đầu 2 khiên · Nhận +1 khiên mỗi 5 ngày streak (tối đa 3). Nghỉ hôm nay giúp cây an toàn không mất chuỗi.',
      'garden.restToday': '🛡 Nghỉ hôm nay (Không mất streak)',
      'garden.restedBadge': '🛡 Hôm nay đã được Tree Guard bảo vệ',
      'garden.renameLabel': 'Tên cây của bạn',
      'garden.renamePlaceholder': 'Đặt tên cho cây...',
      'garden.weeklyRecapTitle': 'Tổng kết 7 ngày qua (Số liệu thực tế)',
      'garden.weeklySessions': 'Phiên đã lưu',
      'garden.weeklyGuarded': 'Ngày Tree Guard',
      'garden.weeklyNote': 'Chỉ đếm hoạt động thực tế trong lịch sử — không tính điểm sức khỏe.',
      'garden.seed': 'Hạt giống',
      'garden.sprout': 'Mầm',
      'garden.sapling': 'Cây non',
      'garden.mature': 'Trưởng thành',
      'garden.blooming': 'Nở hoa',

      'insight.title': 'Nhận xét Giọng nói (3 phần trung thực)',
      'insight.subtitle': 'Chuyển dữ liệu thành ngôn ngữ đời thường dễ hiểu, tách bạch nguồn dữ liệu và luôn phi chẩn đoán.',
      'insight.observation': '1. Quan sát',
      'insight.context': '2. Bối cảnh & Giới hạn',
      'insight.nextAction': '3. Gợi ý hành động',
      'insight.sourceVerified': 'PHÂN TÍCH ĐÃ KIỂM CHỨNG',
      'insight.sourceSelfReport': 'NGƯỜI DÙNG TỰ BÁO CÁO',
      'insight.sourceInsufficient': 'CHƯA ĐỦ DỮ LIỆU',
      'insight.techToggle': 'Thông số âm học kỹ thuật (F0 · Jitter · Shimmer · MFCC · SNR)',
      'insight.researchBadge': 'MINH HỌA NGHIÊN CỨU · RESEARCH ILLUSTRATION ONLY',
      'insight.researchTitle': 'Research Lab Sandbox (Thử nghiệm AnalyzerRegistry)',
      'insight.researchDesc': 'Khu vực dành cho nhóm nghiên cứu kiểm thử các bộ sàng lọc ứng viên (ổn định giọng, khàn giọng). Kết quả chỉ mang tính minh họa kỹ thuật, không dùng cho chẩn đoán lâm sàng.',

      'profile.title': 'Hồ sơ & Trung tâm Quyền riêng tư',
      'profile.subtitle': 'Kiểm soát hoàn toàn đồng ý 3 tầng, hàng đợi đồng bộ, xuất dữ liệu và xóa tận gốc (NĐ 13/2023/NĐ-CP).',
      'privacy.consentTitle': 'Quản lý Đồng ý 3 Tầng (Granular Consent)',
      'privacy.consentLocalReplay': 'Tầng 1: Lưu bản thu cục bộ trên thiết bị để nghe lại A/B (IndexedDB)',
      'privacy.consentLocalReplayDesc': 'Âm thanh chỉ nằm trên thiết bị của bạn, 0 byte gửi đi.',
      'privacy.consentEdgeSync': 'Tầng 2: Đồng bộ vector đặc trưng ẩn danh (không chứa audio thô)',
      'privacy.consentEdgeSyncDesc': 'Chỉ gửi JSON đặc trưng tuân thủ schema v1.0.0.',
      'privacy.consentResearch': 'Tầng 3: Opt-in đóng góp nghiên cứu học thuật (Mặc định TẮT)',
      'privacy.consentResearchDesc': 'Tách biệt hoàn toàn khỏi nhật ký cá nhân, có thể rút lại bất cứ lúc nào.',
      'profile.simOffline': 'Mô phỏng mất mạng (Offline)',
      'profile.simOnline': 'Đang Offline · Bấm để nối mạng',
      'profile.flushSync': 'Đồng bộ ngay (Flush Queue)',
      'profile.dataTitle': 'Xuất dữ liệu & Xóa tận gốc (Cascade Hard-Delete)',
      'profile.exportBtn': 'Xuất Nhật ký (JSON & Tóm tắt in)',
      'profile.deleteBtn': 'Xóa tận gốc 1-Click',
      'profile.deleteModalTitle': 'Xác nhận Xóa tận gốc Toàn bộ Dữ liệu?',
      'profile.deleteModalDesc': 'Hành động này sẽ xóa vĩnh viễn tất cả bản thu cục bộ, lịch sử Nhật ký, trạng thái Khu vườn và hàng đợi đồng bộ của chế độ hiện tại.',
      'profile.deleteModalConfirm': 'Xác nhận xóa vĩnh viễn',
      'profile.deleteModalCancel': 'Hủy',
      'profile.exportedNotice': 'Đã tạo tệp xuất nhật ký cá nhân kèm khuyến cáo giới hạn khoa học.',

      'studio.subjectPrefix': 'ID ẩn danh',
      'studio.syncSynced': 'Đã đồng bộ',
      'studio.syncQueued': 'Chờ đồng bộ',
      'studio.signOut': 'Đăng xuất',
      'studio.recorderTitle': 'Ghi âm giọng nói',
      'studio.recorderHint': 'Đọc một câu ngắn trong 5–10 giây. Đặc trưng được trích xuất ngay trên thiết bị của bạn.',
      'studio.recordStart': '●  Ghi âm Micro',
      'studio.recordStop': '■  Dừng ghi âm',
      'studio.metricDuration': 'THỜI LƯỢNG',
      'studio.metricSnr': 'SNR',
      'studio.bufferWiped': 'Bộ đệm âm thanh thô đã được xóa (0 byte giữ lại)',
      'studio.bufferIdle': 'Sẵn sàng thu âm trên thiết bị biên',
      'studio.featuresTitle': 'Đặc trưng trích xuất trên thiết bị',
      'studio.featPitch': 'Cao độ F0',
      'studio.featJitter': 'Jitter',
      'studio.featShimmer': 'Shimmer',
      'studio.featMfcc': 'MFCC',
      'studio.featSnr': 'SNR',
      'studio.screeningTitle': 'Sàng lọc AI (tham khảo)',
      'studio.screeningPlaceholder': 'Thu một đoạn giọng nói để nhận tín hiệu sàng lọc tham khảo.',
      'studio.screeningDisclaimer': 'Chỉ là tín hiệu sàng lọc tham khảo, không thay thế chẩn đoán y khoa (isMedicalDiagnosis: false).',
      'studio.runScreening': 'Chạy sàng lọc Research Lab',
      'studio.gardenTitle': 'Khu vườn giọng nói',
      'studio.streakLabel': 'ngày liên tiếp',
      'studio.syncQueueTitle': 'Hàng đợi đồng bộ ngoại tuyến',
      'studio.syncStatusSynced': 'Đã đồng bộ',
      'studio.syncStatusQueued': 'Đang chờ mạng',
      'screening.normal_variation': 'Biến thiên giọng bình thường',
      'screening.mild_vocal_fatigue_signal': 'Ghi nhận dấu hiệu mỏi giọng nhẹ (tham khảo)',
      'screening.hoarseness_vocal_signal': 'Phát hiện dấu hiệu khàn giọng / độ ráp phổ âm (tham khảo)',
      'screening.respiratory_rhythm_signal': 'Ghi nhận biến thiên nhịp ngắt hơi / cộng hưởng hô hấp (tham khảo)',
      'screening.noisy_environment_recheck': 'Môi trường nhiễu — nên thu lại ở nơi yên tĩnh',
      'study.optInActive': 'Opt-in Nghiên cứu: Đang bật (chỉ gửi vector biên ẩn danh, loại trừ Demo)',
      'study.saved': 'Đã đóng góp bản ghi nghiên cứu ẩn danh (opt-in)',
      'study.deduplicated': 'Bản ghi nghiên cứu đã được đồng bộ trước đó (chống trùng lặp)',
      'study.queuedStudyLocal': 'Nghiên cứu ngoại tuyến — đã xếp hàng cục bộ, nhật ký & cây vẫn được lưu',
      'study.blockedByPolicy': 'Không gửi nghiên cứu theo chính sách bảo mật (Demo / Chặn QC / Chưa Opt-in)',
      'study.summaryCount': 'Tổng bản ghi nghiên cứu đã lưu',
    });
  }
}
class EnglishTranslationStrategy extends TranslationStrategy {
  constructor() {
    super('en', {
      'brand.name': 'D.O.M.I.X.I',
      'lang.vi': 'VI',
      'lang.en': 'EN',
      'lang.ariaLabel': 'Switch language between Vietnamese and English',
      'hero.sanctuaryTag': 'PERSONAL SANCTUARY',
      'hero.headline': 'A quiet corner\nto listen within.',
      'hero.subtitle': 'Capture your voice. Understand yourself each day.',
      'auth.eyebrow': '•  D.O.M.I.X.I ACCOUNT',
      'auth.titleSignIn': 'Welcome back',
      'auth.titleSignUp': 'Begin your journey',
      'auth.subtitleSignIn': 'Sign in to open your personal voice journal.',
      'auth.subtitleSignUp': 'Create an account to capture and track your voice daily.',
      'auth.tabSignIn': 'Sign In',
      'auth.tabSignUp': 'Sign Up',
      'auth.displayNameLabel': 'Display Name',
      'auth.displayNamePlaceholder': 'e.g., Alex Nguyen',
      'auth.emailLabel': 'Email',
      'auth.emailPlaceholder': 'you@example.com',
      'auth.passwordLabel': 'Password',
      'auth.passwordPlaceholder': 'Enter your password',
      'auth.submitSignIn': 'Sign In →',
      'auth.submitSignUp': 'Create Account →',
      'auth.switchToSignUp': 'New to D.O.M.I.X.I? Sign Up',
      'auth.switchToSignIn': 'Already have an account? Sign In',
      'auth.demoEntry': 'Enter Demo Mode (1-Click) →',
      'auth.passwordHint': 'At least 8 characters',
      'auth.showPassword': 'Show',
      'auth.hidePassword': 'Hide',
      'auth.orDivider': 'or',
      'auth.demoHint': 'Preview with 3 sample recordings · No account needed',
      'home.greetingPrefix': 'Hello',
      'auth.errorInvalidEmail': 'Please enter a valid email address.',
      'auth.errorWeakPassword': 'Password must be at least 8 characters.',
      'auth.errorEmptyName': 'Please enter a display name.',
      'privacy.edgeBadge': 'EDGE-FIRST PRIVACY · NO RAW AUDIO UPLOADED',

      'nav.home': 'Overview',
      'nav.recorder': 'Recorder & Audio Guard',
      'nav.journal': 'Journal & A/B Replay',
      'nav.garden': 'Garden & Tree Guard',
      'nav.insight': 'Voice Insight',
      'nav.profile': 'Profile & Privacy',
      'nav.homeShort': 'Home',
      'nav.recorderShort': 'Record',
      'nav.journalShort': 'Journal',
      'nav.gardenShort': 'Garden',
      'nav.insightShort': 'Insight',
      'nav.profileShort': 'Profile',

      'mode.demoBadge': 'DEMO MODE',
      'mode.personalBadge': 'PERSONAL / STUDY',
      'mode.title': 'Data Mode (Strictly Isolated)',
      'mode.desc': 'Demo Mode ships with 3 playable synthetic WAV sessions for immediate A/B Replay. Personal/Study Mode starts honestly empty.',
      'mode.demoBtn': 'Demo Mode (3 Seeded)',
      'mode.personalBtn': 'Personal / Study',

      'home.title': 'Welcome · Daily Voice Quest',
      'home.subtitle': 'Capture a quick 20–30 second voice note to nurture your tree and build your personal voice journal.',
      'home.questTitle': 'Today’s Quest · Say hello to your garden',
      'home.startQuestCta': '● Start Recording (20–30s)',
      'home.recentTitle': 'Recent Voice Sessions',
      'home.recentEmpty': 'No recordings yet in this mode. Complete your first Daily Voice Quest to begin.',

      'recorder.pageTitle': 'Recorder & Audio Guard · Local Replay',
      'recorder.pageSubtitle': 'Verify audio quality before saving. Raw PCM extraction buffers are always wiped in finally.',
      'recorder.taskQuest': 'Daily Voice Quest (Comparable)',
      'recorder.taskPostcard': 'Voice Postcard (Free-form)',
      'recorder.questPrompt': '“Today I woke up in the morning and prepared to start a calm new day.”',
      'recorder.postcardPrompt': 'Record a free-form personal note. Postcards are stored separately from comparable Daily Quest baselines.',
      'recorder.micStart': '● Record Mic',
      'recorder.micStop': '■ Stop Recording',
      'recorder.uploadWav': 'Upload .WAV',
      'recorder.demoSample': 'Demo Sample (Clean)',
      'recorder.demoNoisy': 'Demo Sample (Noisy)',
      'recorder.replayTitle': 'Instant Replay (On-Device Only)',
      'recorder.replayEmpty': 'Record via mic, upload a .WAV file, or try a Demo Sample to replay and inspect Audio Guard.',
      'recorder.play': '▶ Play',
      'recorder.pause': '❚❚ Pause',
      'recorder.selfReportTitle': 'Optional self-report for today',
      'recorder.localReplayConsent': 'Keep audio locally on this device for Journal & A/B Replay (0 bytes uploaded to server).',
      'recorder.saveAndGrow': 'Save & Grow Tree →',
      'recorder.rerecord': 'Discard & Re-record',
      'recorder.savedToast': 'Edge features extracted, raw PCM wiped, and Voice Garden updated!',
      'recorder.micError': 'Microphone unavailable or denied. Use Upload .WAV or Demo Sample instead.',

      'guard.title': 'Audio Guard · Quality Shield',
      'guard.idle': 'Awaiting take',
      'guard.ready': 'Ready to save',
      'guard.recheck': 'Recheck (Noisy/Low)',
      'guard.blocked': 'Blocked (Invalid audio)',
      'guard.duration': 'Duration',
      'guard.snr': 'SNR',
      'guard.clipping': 'Clipping',
      'guard.silence': 'Signal',
      'guard.ok': 'Pass',
      'guard.fail': 'Check',
      'guard.summaryIdle': 'Audio Guard inspects duration, silence, peak clipping, and background SNR automatically.',
      'guard.summaryReady': 'Clear voice level with zero clipping. Ready for on-device feature extraction.',
      'guard.summaryRecheck': 'Background noise or low level detected. Consider re-recording in a quieter space.',
      'guard.summaryBlocked': 'Recording is too short, silent, or corrupted. Cannot extract or save.',

      'symptom.hoarseness': 'Hoarseness',
      'symptom.soreThroat': 'Sore throat',
      'symptom.fatigue': 'Vocal fatigue',
      'symptom.dyspnea': 'Shortness of breath / Wheezing',
      'safety.emergencyDyspnea': 'URGENT SAFETY NOTICE: You reported breathing difficulty or wheezing. If breathing is severe or you cannot speak full sentences, STOP using this app and seek immediate emergency medical care. D.O.M.I.X.I does not assess severity or diagnose conditions.',

      'journal.title': 'Personal Voice Journal & A/B Replay',
      'journal.subtitle': 'A/B comparison strictly pairs recordings from the same task. Empty days are displayed honestly.',
      'journal.calendarTitle': 'Last 14 Days Calendar',
      'journal.legendRecorded': 'Recorded',
      'journal.legendGuarded': 'Tree Guard / Rest',
      'journal.legendEmpty': 'Empty',
      'journal.emptyTitle': 'Journal is empty',
      'journal.emptyDesc': 'No sessions saved in this mode yet. Head to Recorder to capture your first take.',
      'journal.abTitle': 'Dual-Waveform A/B Replay Player (100% On-Device)',
      'journal.abNeedTwo': 'Save at least 2 local recordings with the same task (Daily Quest) to unlock A/B Replay.',
      'journal.selectA': 'Recording A',
      'journal.selectB': 'Recording B',
      'journal.playA': '▶ Play A',
      'journal.playB': '▶ Play B',
      'journal.toggleAB': '⇄ Toggle A / B',
      'journal.deleteItem': 'Delete',
      'journal.noLocalAudio': 'Features only (no audio retained)',

      'garden.pageTitle': 'Voice Garden & Tree Guard',
      'garden.pageSubtitle': 'Your tree grows with voluntary daily check-ins (max 1 step/day). Resting today never penalizes you.',
      'garden.guardTitle': 'Tree Guard · Streak Shield',
      'garden.guardShields': 'Active shields',
      'garden.guardRule': 'Start with 2 shields · Earn +1 every 5 streak days (max 3). Rest Today keeps your tree safe without breaking streak.',
      'garden.restToday': '🛡 Rest Today (No Penalty)',
      'garden.restedBadge': '🛡 Protected by Tree Guard today',
      'garden.renameLabel': 'Your tree name',
      'garden.renamePlaceholder': 'Name your tree...',
      'garden.weeklyRecapTitle': '7-Day Weekly Recap (Real Counts)',
      'garden.weeklySessions': 'Sessions saved',
      'garden.weeklyGuarded': 'Tree Guard rest days',
      'garden.weeklyNote': 'Counts real logged activity only — never computes a health score.',
      'garden.seed': 'Seed',
      'garden.sprout': 'Sprout',
      'garden.sapling': 'Sapling',
      'garden.mature': 'Mature',
      'garden.blooming': 'Bloom',

      'insight.title': 'Voice Insight (3-Part Honest Guidance)',
      'insight.subtitle': 'Plain-language observations with transparent data sources and strict non-diagnostic boundaries.',
      'insight.observation': '1. Observation',
      'insight.context': '2. Context & Limits',
      'insight.nextAction': '3. Suggested Next Step',
      'insight.sourceVerified': 'VERIFIED ANALYSIS',
      'insight.sourceSelfReport': 'SELF-REPORTED',
      'insight.sourceInsufficient': 'INSUFFICIENT DATA',
      'insight.techToggle': 'Technical Acoustic Metrics (F0 · Jitter · Shimmer · MFCC · SNR)',
      'insight.researchBadge': 'RESEARCH ILLUSTRATION ONLY · MINH HỌA NGHIÊN CỨU',
      'insight.researchTitle': 'Research Lab Sandbox (AnalyzerRegistry Preview)',
      'insight.researchDesc': 'Experimental space for testing candidate vocal stability & hoarseness screening analyzers. Strictly illustrative — never a clinical diagnosis.',

      'profile.title': 'Profile & Privacy Center',
      'profile.subtitle': 'Full control over 3-tier consent, offline sync queue, 1-click export, and cascade hard-delete.',
      'privacy.consentTitle': '3-Tier Granular Consent Center',
      'privacy.consentLocalReplay': 'Tier 1: Local on-device audio replay storage (IndexedDB)',
      'privacy.consentLocalReplayDesc': 'Audio stays strictly on your device — 0 bytes transmitted.',
      'privacy.consentEdgeSync': 'Tier 2: Anonymous edge feature vector sync (no raw audio)',
      'privacy.consentEdgeSyncDesc': 'Syncs schema v1.0.0 acoustic feature JSON only.',
      'privacy.consentResearch': 'Tier 3: Academic research opt-in (Default OFF)',
      'privacy.consentResearchDesc': 'Strictly isolated from your personal journal; revocable anytime.',
      'profile.simOffline': 'Simulate Offline Mode',
      'profile.simOnline': 'Offline Active · Go Online',
      'profile.flushSync': 'Flush Sync Queue',
      'profile.dataTitle': 'Data Portability & Cascade Hard-Delete',
      'profile.exportBtn': 'Export Journal (JSON & Printable Summary)',
      'profile.deleteBtn': '1-Click Cascade Hard-Delete',
      'profile.deleteModalTitle': 'Confirm Permanent Hard-Delete?',
      'profile.deleteModalDesc': 'This permanently wipes all local audio blobs, journal entries, garden progress, and sync queue items for the active mode.',
      'profile.deleteModalConfirm': 'Delete Permanently',
      'profile.deleteModalCancel': 'Cancel',
      'profile.exportedNotice': 'Personal voice journal export prepared with scientific disclaimer.',

      'studio.subjectPrefix': 'Anonymous ID',
      'studio.syncSynced': 'Synced',
      'studio.syncQueued': 'Queued',
      'studio.signOut': 'Sign out',
      'studio.recorderTitle': 'Voice recorder',
      'studio.recorderHint': 'Read a short sentence for 5–10 seconds. Features are extracted on your own device.',
      'studio.recordStart': '●  Record Mic',
      'studio.recordStop': '■  Stop Recording',
      'studio.metricDuration': 'DURATION',
      'studio.metricSnr': 'SNR',
      'studio.bufferWiped': 'Raw audio buffer wiped (0 bytes retained)',
      'studio.bufferIdle': 'Ready for on-device capture',
      'studio.featuresTitle': 'On-device extracted features',
      'studio.featPitch': 'Pitch F0',
      'studio.featJitter': 'Jitter',
      'studio.featShimmer': 'Shimmer',
      'studio.featMfcc': 'MFCC',
      'studio.featSnr': 'SNR',
      'studio.screeningTitle': 'AI screening (advisory)',
      'studio.screeningPlaceholder': 'Capture a voice sample to receive a non-diagnostic screening signal.',
      'studio.screeningDisclaimer': 'Screening signal only, not a medical diagnosis (isMedicalDiagnosis: false).',
      'studio.runScreening': 'Run Research Lab Screening',
      'studio.gardenTitle': 'Voice garden',
      'studio.streakLabel': 'day streak',
      'studio.syncQueueTitle': 'Offline sync queue',
      'studio.syncStatusSynced': 'Synced',
      'studio.syncStatusQueued': 'Queued offline',
      'screening.normal_variation': 'Normal voice variation',
      'screening.mild_vocal_fatigue_signal': 'Mild vocal fatigue signal (advisory only)',
      'screening.hoarseness_vocal_signal': 'Elevated vocal roughness / hoarseness pattern (advisory only)',
      'screening.respiratory_rhythm_signal': 'Speaking-rhythm pause or respiratory resonance variation (advisory only)',
      'screening.noisy_environment_recheck': 'Noisy environment — please re-record in a quieter spot',
      'study.optInActive': 'Study Opt-In: Enabled (anonymized edge vectors only, Demo excluded)',
      'study.saved': 'Anonymized opt-in study record saved',
      'study.deduplicated': 'Study record already synced (idempotent deduplication)',
      'study.queuedStudyLocal': 'Study endpoint offline — queued locally without affecting journal or streak',
      'study.blockedByPolicy': 'Skipped study submission per privacy policy (Demo / QC blocked / Opt-out)',
      'study.summaryCount': 'Stored study records summary',
    });
  }
}
class LocaleController {
  constructor(strategies = [new VietnameseTranslationStrategy(), new EnglishTranslationStrategy()], storage = null) {
    this._strategies = new Map(strategies.map((s) => [s.code, s]));
    this._storage = storage;
    this._listeners = new Set();
    const saved = storage?.getItem?.('domixi_lang');
    this._lang = this._strategies.has(saved) ? saved : 'vi';
  }

  get language() {
    return this._lang;
  }

  get strategy() {
    return this._strategies.get(this._lang);
  }

  t(key) {
    return this.strategy.t(key);
  }

  setLanguage(code) {
    if (!this._strategies.has(code) || this._lang === code) return;
    this._lang = code;
    try {
      this._storage?.setItem?.('domixi_lang', code);
    } catch (_) {
      // Ignore storage quota / private mode restrictions.
    }
    for (const cb of this._listeners) cb(this._lang);
  }

  toggle() {
    this.setLanguage(this._lang === 'vi' ? 'en' : 'vi');
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}

// ---- auth/auth_domain.mjs ----
class EmailAddress {
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  static create(raw) {
    const clean = String(raw || '').trim().toLowerCase();
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(clean)) {
      return Result.fail('INVALID_EMAIL', 'auth.errorInvalidEmail');
    }
    return Result.success(new EmailAddress(clean));
  }
}
class PasswordValue {
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  static create(raw) {
    const val = String(raw || '');
    if (val.length < 8) {
      return Result.fail('WEAK_PASSWORD', 'auth.errorWeakPassword');
    }
    return Result.success(new PasswordValue(val));
  }
}

function deterministicHex(input) {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const p1 = ((h1 >>> 0).toString(16)).padStart(8, '0');
  const p2 = ((h2 >>> 0).toString(16)).padStart(8, '0');
  return `${p1}${p2}${p1.split('').reverse().join('')}`;
}
class LocalFirebaseReadyAuthRepository {
  async signIn(email, _password) {
    const subjectId = `dmx_${deterministicHex(email.value)}`;
    return Result.success(
      Object.freeze({
        uid: `uid_${subjectId.slice(4, 20)}`,
        displayName: email.value.split('@')[0],
        email: email.value,
        pseudonymousSubjectId: subjectId,
        bearerToken: `dev-token:${subjectId}`,
      }),
    );
  }

  async signUp(displayName, email, _password) {
    const cleanName = String(displayName || '').trim();
    if (!cleanName) {
      return Result.fail('EMPTY_DISPLAY_NAME', 'auth.errorEmptyName');
    }
    const subjectId = `dmx_${deterministicHex(email.value)}`;
    return Result.success(
      Object.freeze({
        uid: `uid_${subjectId.slice(4, 20)}`,
        displayName: cleanName,
        email: email.value,
        pseudonymousSubjectId: subjectId,
        bearerToken: `dev-token:${subjectId}`,
      }),
    );
  }

  async signOut() {}
}
class AuthController {
  constructor(repository = new LocalFirebaseReadyAuthRepository()) {
    this._repository = repository;
    this.mode = 'signin';
    this.status = AsyncFlowStatus.IDLE;
    this.session = null;
    this.errorKey = null;
    this.invalidField = null;
  }

  setMode(mode) {
    this.mode = mode === 'signup' ? 'signup' : 'signin';
    this.errorKey = null;
    this.invalidField = null;
  }

  toggleMode() {
    this.setMode(this.mode === 'signin' ? 'signup' : 'signin');
  }

  clearError(field = null) {
    if (!field || this.invalidField === field) {
      this.errorKey = null;
      this.invalidField = null;
    }
  }

  async submit({ displayName = '', email = '', password = '' }) {
    this.status = AsyncFlowStatus.LOADING;
    this.errorKey = null;
    this.invalidField = null;

    if (this.mode === 'signup' && !String(displayName || '').trim()) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = 'auth.errorEmptyName';
      this.invalidField = 'displayName';
      return Result.fail('EMPTY_DISPLAY_NAME', 'auth.errorEmptyName');
    }

    const emailRes = EmailAddress.create(email);
    if (!emailRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = emailRes.failure.messageKey;
      this.invalidField = 'email';
      return emailRes;
    }
    const passRes = PasswordValue.create(password);
    if (!passRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = passRes.failure.messageKey;
      this.invalidField = 'password';
      return passRes;
    }

    const res =
      this.mode === 'signin'
        ? await this._repository.signIn(emailRes.value, passRes.value)
        : await this._repository.signUp(displayName, emailRes.value, passRes.value);

    if (res.ok) {
      this.session = res.value;
      this.status = AsyncFlowStatus.SUCCESS;
    } else {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = res.failure.messageKey;
      this.invalidField = res.failure.code === 'EMPTY_DISPLAY_NAME' ? 'displayName' : null;
    }
    return res;
  }

  async signOut() {
    await this._repository.signOut();
    this.session = null;
    this.status = AsyncFlowStatus.IDLE;
    this.errorKey = null;
    this.invalidField = null;
  }
}

// ---- voice/edge_extractor_weights_v1.mjs ----
// GENERATED / SYNCHRONIZED FROM backend_ai/artifacts/edge_voice_extractor_v1.json
// Seed: 20261226 | Provenance: benchmark_synthetic_pilot
const EDGE_EXTRACTOR_WEIGHTS_V1 = Object.freeze({
  schemaVersion: "1.0.0",
  extractorVersion: "0.4.0",
  dspConfig: Object.freeze({
    "targetSampleRateHz": 16000,
    "frameSize": 512,
    "hopSize": 160,
    "maxFrames": 1500,
    "preEmphasis": 0.97,
    "melBands": 26,
    "mfccCount": 13,
    "fLowHz": 80.0,
    "fHighHz": 7600.0,
    "f0MinHz": 65.0,
    "f0MaxHz": 450.0,
    "voicingCorrThreshold": 0.45
}),
  domainIndices16: Object.freeze([29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44]),
  scalerMean49: Object.freeze([
    -38.87979727530123,
    2.1061954647828762,
    3.346048039244823,
    -1.1811119863434385,
    1.0119069141265482,
    0.05304777874451594,
    -0.6347346636845336,
    -0.3574066366186516,
    0.10525980020089819,
    -0.048862771478693834,
    -0.05240094081352162,
    -0.09756320389099234,
    0.03895587060694466,
    1.803705108424309,
    1.0705258938083697,
    0.6146251557830519,
    0.8705873625171993,
    0.8177924931825094,
    0.5947320655301395,
    0.6462461934214774,
    0.4924447223311902,
    0.5360490378189773,
    0.3985452835156339,
    0.35137200655185197,
    0.3115718398722483,
    0.29192450475484333,
    170.12651171524894,
    16.48935835288462,
    5.497901368651047,
    0.9828804744239985,
    0.031647377795826485,
    0.2501387691214732,
    2.3558672857161747,
    18.77400138518244,
    2.533886559554872,
    2.549634400264559,
    3.974091414024304,
    0.05432864043883607,
    -0.6088123001503414,
    0.293310740201338,
    8.91035362371689,
    36.910369332305415,
    49.375952908444816,
    0.10763716290299061,
    0.02298189643282058,
    0.2492075138199373,
    -2.3252300170493196,
    0.43372734203406216,
    27.300085486403745
]),
  scalerStd49: Object.freeze([
    4.822194603869637,
    3.3622193576507473,
    0.985498222359202,
    0.7549166631326212,
    0.598838939568448,
    0.7389103777252132,
    0.44760783415462896,
    0.33225185744362845,
    0.4453633566932933,
    0.4431689182236946,
    0.46247341733244013,
    0.2843841734764646,
    0.4112233914173463,
    0.6264063015123883,
    0.6210274178173367,
    0.10033226845888636,
    0.13628452626506307,
    0.10632051407307587,
    0.08106796188150006,
    0.0960257126011872,
    0.12101522377847677,
    0.10304103052022236,
    0.0945458681046273,
    0.12765447684310516,
    0.10979385427435999,
    0.08734012463504774,
    36.20312113790131,
    12.979008015965432,
    1.290643079679262,
    0.025272841154058426,
    0.04426619718711572,
    0.38978996149153483,
    1.380578433310342,
    7.38182183424073,
    1.0389279719563704,
    1.959545724719891,
    2.630803115751551,
    0.02722572376430599,
    0.6759768555492226,
    0.2671961728616318,
    2.697291044707919,
    16.49626100477063,
    48.25249546390604,
    0.05220900508824223,
    0.006791538636942022,
    0.09496777135174578,
    0.3188799975264705,
    0.24903359982850146,
    2.8147105298960047
]),
  projectionWeights16x49: Object.freeze([
    Object.freeze([0.12872155607677924, 0.01824047619987133, -0.04582147511650248, -0.07331843075738967, -0.07061037015843433, -0.048934310201011896, 0.017655995258959584, -0.02088403467657233, 0.002067263044449994, -0.014879353933794998, 0.05778997852828276, 0.03218545129896928, -0.03382539924546774, 0.09842976366497734, -0.09503102178314654, -0.028476859750551562, -0.030406077621189836, -0.008169908101064799, -0.01600152548907558, -0.02732951960783751, -0.010821770672925305, -0.031708755573429316, -0.027610108893914756, -0.029238379803593215, -0.03150766782899275, -0.029179149433884558, -0.009082556578112043, 0.040926518938246156, 0.17934291379982703, 0.03201481119292371, -0.03939523618753569, -0.012494247708703533, 0.03375419118921145, 0.028125463367881645, -0.09723325796698269, 0.06467443683632428, 0.14938255955124413, 0.09004069993825499, 0.03741965383597286, 0.1133022410292552, -0.1729330750600971, -0.026460610923344383, -0.08828838619534247, 0.10396513865406747, 0.12408033479159815, 0.13619766483684792, -0.11759928522286045, -0.039244613310656484, -0.13685278271472712]),
    Object.freeze([-0.1078162700146256, 0.022445472069617292, 0.01277363387956144, 0.04282721015294012, 0.005666764631370785, -0.002096878517230213, -0.0017227420234331968, 0.010312059046507602, 0.013737078417594665, -0.011891311933409438, -0.02249457799274252, -0.024542208696213597, -0.02674211856673334, 0.038956772619191574, -0.018085918436185004, 0.11687507553928568, 0.08398659179210821, 0.05833153596568131, 0.010999261906696532, 0.053979007270363207, 0.11227283420303612, 0.005137732421365367, 0.11754155578520327, 0.05295300880032333, 0.0060525196925870365, 0.10419325513617113, -0.005401530401650044, -0.0736500652066658, 0.059697242879914576, -0.19472918065305667, 0.21392550653256154, 0.1550192932392721, -0.010823086161828468, -0.010211618941289734, -0.008471161845296428, -0.02710356656111976, -0.01711108664203067, 0.06590174267463107, -0.030982769460196246, -0.024010540486830198, 0.0080152884760386, 0.011748107872923828, 0.027880835630675907, -0.033759835132819986, 0.08171231903193943, -0.03612085841333133, -0.05516980213427802, 0.1742720996706089, 0.002509573484816138]),
    Object.freeze([-0.028814121069703203, 0.05378493440505312, -0.029462624105190762, 0.038384612469019835, 0.028713155942569926, 0.018057328502691233, 0.00521947192751229, -0.002129116655701875, -0.004368271095872419, 0.0024612911182787106, -0.0035097308631758923, 0.010090173333987446, 0.019085452213396064, -0.09841537585386091, -0.04226447158463261, -0.0427899352050497, -0.01770129719970212, -0.029018863543954675, -0.030197453115062233, -0.012144993437289342, -0.01776680884791663, -0.012010414931138344, -0.03244493810558613, -0.029059200059344686, -0.032833336909671766, -0.044599199521596675, 0.009719573862974146, 0.017877706541532732, -0.06139815555338707, 0.06525151392463258, -0.05942316245877407, -0.05209209794623854, 0.038809137451910704, 0.08827172985405515, -0.049171481057222834, -0.05332833978391851, -0.06570616595552548, -0.0790767287140599, -0.05266338111022202, -0.053503789884797884, 0.0216180741639236, 0.005306069686339524, -0.006850619119106994, -0.03969524164878665, -0.09303845140031801, 0.020894180845913206, 0.07719814982514632, -0.06763602093548568, 0.07220853029105793]),
    Object.freeze([-0.0020530454242942324, 0.01416008810464707, 0.003952981985339661, 0.0628778659770316, 0.010054782791617412, -0.003387887350933898, 0.017371314586896804, 0.05104339191147939, 0.026330153556271968, 0.00560532015623646, -0.010008540195168378, -0.032572060334675766, -0.016385619351454203, 0.06431491025509982, 0.13828383652900583, 0.031178387010820846, 0.010085594457384398, 0.0022620593923345883, 0.026970816015888348, 0.02250788597433046, 0.008662001260919427, 0.016828917336653225, 0.07525093748806047, 0.06736449691225266, 0.058315017765529435, 0.06526676526643546, 0.0039116472405737466, -0.036478459144197777, 0.048197213042303975, -0.12750421943393622, 0.13198906165839075, 0.07089711872098768, -0.11302710225804267, -0.03165355199497496, 0.11012671280229779, -0.08188541291681721, 0.028317525745929356, -0.011248091397107293, 0.0046347084912008564, 0.0257464447840984, 0.026857987102063857, -0.005147412800140682, 0.014859527248977534, -0.04744754648297438, 0.032292686870838486, -0.11450440576487181, -0.037574690684954865, 0.13005087132832438, -0.04863030030744009]),
    Object.freeze([-0.06037301724673404, 0.008334857782527953, -0.08054010521489262, 0.06090127377884911, 0.0037072241714978843, 0.024189361600918082, 0.004210336032833317, 0.010424158772788386, 0.011604430632858619, 0.0015388001940083032, -0.025453357614220032, -0.0005085373524204504, 0.00905652633498336, -0.03654334255682101, 0.009178575990962518, -0.01972548677700692, 0.0021917503226629217, -0.011140388522048288, -0.015812439572132426, 0.007613775880050986, -0.012288073160254433, 0.00789843557267264, -0.014288942401331446, -0.008885138104860066, -0.00014039738180066612, -0.004861051723731205, 0.014339922038744566, 0.004676987066433954, -0.09520077491725036, 0.01527384681761389, -0.034508170398209775, -0.04038749021417642, 0.005352487710292166, 0.22553380937178627, -0.007483199622747695, -0.008336748754789665, -0.1920792362822659, -0.024248029880244038, -0.10992254553082806, -0.13735977460288637, 0.06586198862203237, 0.018643605766862498, 0.00019131895473455154, -0.12310442028798046, -0.1834340727742521, -0.0142882540650328, 0.01429412384861415, -0.017204925811431716, 0.04491895418229441]),
    Object.freeze([0.03291337494633936, 0.0006389157424228326, -0.01228780781006155, -0.013328247286868924, 0.02303350999945579, 0.010918753266026034, 0.0057343961305582475, -0.01618994945223069, -0.016862857410231812, 0.012176772973525506, 0.022347912159130134, 0.01901826962588924, 0.02132142961419832, -0.10211359132267739, -0.0773800410601944, -0.06827580533428587, -0.033992622053850244, -0.04727220334559836, -0.03501406644274325, -0.030989468179704858, -0.030802484530290854, -0.02738900797255263, -0.05065853769285298, -0.040002131682942886, -0.053897148029229125, -0.07852476401699636, 0.004540427340178836, 0.03689387441024175, -0.05513089193685861, 0.09592007368873544, -0.10322565983295354, -0.08479564167661502, 0.06751302368436281, 0.05751625295470061, -0.06581977549296178, 0.004207813864470132, -0.012810132886412738, -0.04096533768553871, 0.003640539789143524, 0.0034946985206112946, -0.0026949228080006713, -0.002746195131909238, -0.01463000098638048, 0.014404906981496608, -0.07201154310003288, 0.07190814663581832, 0.08382854976359928, -0.11743719133098578, 0.060297022594990916]),
    Object.freeze([-0.07076843896854038, 0.01919782982479237, 0.00377819417735935, 0.042347389877478187, -0.019685937165427197, -0.012028528424603994, -0.013369176487621003, 0.03842251546641201, 0.04432250241629151, -0.022532768850965713, -0.05751126284701805, -0.030737085971582097, -0.013495127042339504, 0.09938377302212467, 0.12488052006029184, 0.1630087240301445, 0.10469726505204403, -0.00027457093467054205, 0.0060761037665525265, 0.03508691918118577, -0.048750798494465314, 0.09462374364951764, 0.12268504418082614, -0.00887941625779824, 0.06119565104085325, 0.030855602349770136, 0.003252436747181253, -0.07786357342706882, 0.09050192072267567, -0.21089575246181025, 0.033978610273808996, 0.13204028638612803, -0.029657871735673937, -0.08427551740092905, 0.12161125781819186, -0.02612193015322807, -0.006264318800488992, 0.03297113008490266, -0.022998702662502542, -0.01596199829347166, 0.01945541698655293, 0.010983100705202845, 0.025276868078545296, -0.04298580411051881, 0.032220335253278984, 0.014443956138676915, -0.22735373928735741, -0.02888949404001198, 0.028116388195585686]),
    Object.freeze([-0.17629953091910938, 0.2928165036963758, 0.05084781818945428, 0.2815302992414218, 0.04503463056093056, 0.013442460883651216, 0.006078744626235582, 0.0516070240431334, 0.022417783027515726, -0.02202585351745243, -0.05574091039278704, 0.0399476784295364, 0.06082701990634647, -0.05683747595941986, 0.1794305468189519, 0.023844211256794236, 0.029534095601908086, -0.012147583806586716, 0.009595867195295635, 0.01754027376789005, 0.022295705000236532, 0.0391753467717053, 0.00733087298370282, 0.03370659809713646, 0.007773651665475876, 0.010160658070570653, 0.011130251764376339, -0.017485182284783303, -0.1499765666865403, -0.008901401300426338, 0.033306334191172224, 0.014165894071808299, 0.003896616721543875, 0.20933312682812139, 0.08125260410264445, -0.1335864006609237, -0.2348251444713008, 0.07429070562880129, 0.09204651288447732, -0.09995327818242196, 0.01764580057585606, -0.04769067809411781, 0.04625968704607753, 0.0030894456723335392, -0.06963336818393503, 0.019717497471855548, 0.06759746831433436, 0.011276323827683975, 0.07668814964469726]),
    Object.freeze([0.054680199336870225, -0.09393077338113191, 0.04106188210281244, -0.07462303009545374, -0.023804520652790515, -0.02381065847798233, -0.0028550401907849535, 0.004004749034301794, 0.003606380101860686, -0.0017686200122939866, 0.009171848079037906, -0.011139502504354758, -0.024302830259717845, 0.08281171375897416, 0.005234547281559803, 0.07115984013235808, 0.01096934050356956, 0.03172781587410441, 0.034777817562819335, 0.009309367856368185, 0.0071173813460637695, 0.008742408294403842, 0.03848598022140836, 0.03836748600719166, 0.0602060106512407, 0.032228980424025826, -0.016658871652480024, -0.022260381317662926, 0.11478131303421685, -0.04232174573149232, 0.040212644289261405, 0.08229256058833319, -0.032106012438784484, -0.13759933388078388, 0.05890220449213969, 0.09079081495076013, 0.11628031436539586, 0.1243398507572697, 0.09040748406255096, 0.09263102515302121, -0.037362951876559324, -0.01169099123996435, 0.005461290312751564, 0.06849602975248018, 0.15746396453813422, -0.009816522865486583, -0.08075783558693352, 0.12423690441588954, -0.13678806908473387]),
    Object.freeze([-0.1822271449105093, 0.02061197488524276, 0.011657118390743777, 0.043487526851377814, -0.04419845229085051, -0.018016059209990946, 0.020138122918983762, 0.000432358616138176, 0.09375394757155539, -0.02383070801597664, -0.04058502408786988, -0.01033068973543359, -0.030777643358909836, -0.01319085523863836, -0.04087009470661562, 0.061151006001946694, 0.10064820534802507, -0.015447501558921184, 0.11641228925570693, 0.005070027955382069, 0.019742417314176225, -0.061976337637595115, 0.12382577858764345, 0.19821861798463616, -0.06360587045460626, 0.16247978458841789, -0.001093600073899521, -0.0433089602837205, -0.006499736886586585, -0.023816273050142445, 0.013148877468233127, -0.010375977222035856, -0.13691284056700012, -0.058449723850177715, 0.07173917414316522, -0.06265433044744405, -0.023085647531083744, 0.008672494261130351, -0.08505717528806687, 0.004057059681443067, 0.020739379066461068, 0.0016658302070083368, 0.018079029982061116, -0.14916119677854595, 0.10460936821726088, -0.1368951341969127, -0.06580595700727578, 0.19694407838393066, -0.14623486986464573]),
    Object.freeze([-0.0699299781197384, 0.12222067957746052, -0.04216346482282934, 0.030493843588358226, 0.08552276117061015, 0.0134759405222871, 0.01165423842970265, 0.001439173205203496, 0.0009791497685612703, 0.01921148306923092, -0.012980784005023773, 0.009648949886982753, 0.02194629993863345, -0.07325040551260437, -0.009003129552745773, -0.06322680734942236, -0.01676428461647487, -0.03427162841595433, -0.02772603504913266, -0.008164446740209544, -0.04948782602466135, -0.0194125693145488, -0.030045398913600994, -0.008266574673399493, -0.008491564244996459, -0.009119204587998189, 0.01665326374189951, 0.010492242537930489, -0.03145314497877898, 0.012318838150936139, -0.07178318297787145, -0.06051328042501061, 0.012933508208934512, 0.09070287991803622, -0.054790187288940376, -0.1286739369438074, -0.05567943716742814, -0.19299364268167954, -0.07632587220150143, -0.13143710189542313, 0.03906068126783465, 0.008866378202977098, -0.008408599890831323, -0.10790055818478594, -0.10885544899997042, 0.007996984114382776, 0.11965166391258679, -0.12854015631190252, 0.08964855021798478]),
    Object.freeze([-0.17452301210558577, 0.22977656516888723, 0.05718455292357681, 0.09913724325522519, 0.09104817187805883, 0.049549239283540734, 0.04929681063236216, -0.03570425518594383, 0.040601596166251086, -0.014011995385687346, 0.014127439324696277, 0.08811196948196877, 0.0569929909753639, -0.25758869943013046, -0.03825242056028983, -0.1071526908123371, -0.09604093641488491, -0.10189805993739494, -0.08539392371828883, -0.04611761439195216, -0.04075664003730621, -0.020889637051050864, -0.11656163689396706, 0.07553800494189658, -0.015244697401834227, -0.20611488395684197, 0.03952162209580593, 0.026226182121346493, 0.0021747425333434483, -0.06446485237726361, 0.017251518888272543, -0.0347651539145723, -0.0784064528857344, 0.02984976945877151, 0.010074911051963986, 0.06443215813141524, -0.31577486323289927, -0.09975292062363818, -0.29474896592666955, -0.10185675410086713, 0.026395795996633647, 0.11017545236713716, -0.08248478212483608, 0.021734840111116333, -0.07364005191698594, 0.017805559480928018, 0.003718703307800782, -0.1609170934378869, -0.04408240186218443]),
    Object.freeze([-0.032119460610274014, 0.06835277422905459, -0.03639214783972887, 0.05422389981758796, 0.03889089115632761, 0.017564803833485593, -0.0028332665367648787, -0.004604856191160476, -0.006141055513043133, -0.0009484191630188169, -0.003856865282248879, 0.015698529126528308, 0.022224894115302308, -0.1181060523163871, -0.03738805300977788, -0.047298149405220716, -0.02199911209997483, -0.031542223501482475, -0.03143351243141945, -0.0127563511209108, -0.02222410992729033, -0.01599109370240737, -0.03770021009764152, -0.03355210810104635, -0.0430340572206565, -0.05212755851169287, 0.01350560362151697, 0.020820854990309525, -0.0814648870585671, 0.062329665988677965, -0.06126677376701756, -0.05557302172378652, 0.03393870736265809, 0.12355894272438539, -0.047626024934557344, -0.06842355283875146, -0.08486347897386752, -0.11038432359272761, -0.06675988143563562, -0.06864158898138721, 0.02902721203491862, 0.010692218554297485, -0.0036689300270522493, -0.047077282523473714, -0.10904891428485873, 0.01766476511449648, 0.07704690310102032, -0.06959309478301645, 0.09348173898438193]),
    Object.freeze([0.22032284292970353, -0.21067019435993153, 0.015638526612336136, -0.07365627546717278, -0.018374323933156855, -0.007110615407811495, 0.019112468361367946, -0.006677118136227262, -0.005388860276445746, 0.011808976420779544, 0.02358073373589493, 0.006984031622711344, -0.0052663201926400225, 0.09189862693589258, -0.059031539137943595, -0.02942515925519113, -0.01730569197130931, -0.018656785585735382, -0.00852962619869194, -0.020643138670545656, -0.010520612755915995, -0.019225191332215952, -0.02623298191530503, -0.02658443072916715, -0.029466890329172178, -0.027297325944669496, -0.017756473057112847, 0.026459466624859762, 0.03663721273409178, 0.04331029896751252, -0.043694977543918434, -0.033486865068948365, 0.04256899723345201, 0.011333307905577858, -0.06863545467862045, -0.003144227475139878, 0.08846090857639648, 0.04891949186679136, 0.12412988588561212, 0.2259624026689148, -0.05008893221666079, -0.03233207758654349, -0.021886544742526794, 0.10336848260375277, 0.12435371301250228, 0.09648273220406973, 0.005559360266031771, -0.04493378812300019, -0.12911736615189925]),
    Object.freeze([-0.05391169826571611, 0.014344246153506901, 0.01914459756796337, 0.03385370361493428, -0.030161864813154166, -0.007258243189108705, -0.002473110096349117, 0.016360254688929547, 0.02474403417645951, -0.01343315347750571, -0.029098994183372473, -0.017340446967896113, -0.022489357643617754, 0.12848837059221216, 0.07929588635443413, 0.0797127870178237, 0.03684254704091431, 0.0547487229311231, 0.04262325232579955, 0.03859934944464497, 0.03592252883861884, 0.03572840292494891, 0.05284655985546022, 0.0652982639599065, 0.055898934745825773, 0.08217832317000039, -0.003260061039748771, -0.04720811188521128, 0.04574758384457864, -0.12111365429285957, 0.0684589693185306, 0.0749355144112075, -0.08510077648160841, -0.06189032613539263, 0.09270529310364217, -0.026213206131441756, -0.00809175690719354, -0.00025442055021142714, -0.026019903596816746, -0.0240705231930748, 0.014194842179954453, 0.005125136828230903, 0.016898126556589642, -0.04607303257101832, 0.06546616295336241, -0.08277309364446643, -0.10403249154334777, 0.08712085311015655, -0.04955281287510805]),
    Object.freeze([-0.040270241511536256, -0.09538747276538345, 0.019866170550450386, -0.10673520773667186, 0.02612795530890406, -0.005575305089582034, -0.02764355491386232, 0.04820248206121211, -0.02256009651775574, 0.011041461630677887, 0.012921081586319999, 0.06644314297621257, 0.018042424901483965, 0.007294113406678497, -0.23213905645644042, -0.11071446019839298, 0.04890185924201867, 0.06466464168154877, -0.0081131992808174, -0.1184995177046458, -0.139122378537197, -0.08623286871828106, -0.18587427103444523, 0.0794296559989993, 0.0428757558205874, 0.04674532377804684, 0.0007185712740564767, -0.009635066138625765, 0.09241119722216133, 0.17256467657425606, -0.2629835740191121, 0.04514517868610598, -0.02047260461785244, -0.04676402639576113, -0.0033165343328520796, 0.09326734705208557, 0.08147358304326685, 0.05256749494636062, 0.18426975262847406, 0.13711117101977993, 0.011508206920060838, -0.010203618308820692, -0.03729690745901217, 0.03884561939349994, -0.00810267253709087, 0.036978320551278435, -0.0662342454100914, -0.2690891493621795, 0.09018740559353879]),
  ]),
  projectionBias16: Object.freeze([
    -0.12945814612801324,
    -0.09245268551089013,
    -0.09933327716550203,
    -0.21304367782766515,
    -0.08331378037547849,
    0.09826856811488272,
    -0.10883954170022771,
    0.10922977246318459,
    0.4748936819053474,
    -0.068911665677821,
    -0.31376077063545665,
    -0.15541754941427618,
    -0.46089450181410346,
    -0.4476343323082609,
    -0.1881845459268108,
    -0.11399118496759329
]),
});

// ---- voice/edge_audio_pipeline.mjs ----
class RawPcmBuffer {
  constructor(samples, sampleRateHz = 16000) {
    this._samples = new Float32Array(samples);
    this.sampleRateHz = sampleRateHz;
    this._wiped = false;
  }

  get isWiped() {
    return this._wiped;
  }

  get durationMs() {
    return Math.round((this._samples.length / this.sampleRateHz) * 1000);
  }

  readSamples() {
    if (this._wiped) {
      throw new Error('Cannot read RawPcmBuffer after wipe()');
    }
    return this._samples;
  }

  wipe() {
    if (this._wiped) return;
    this._samples.fill(0);
    this._wiped = true;
  }
}
class EdgeFeatureExtractor {
  get extractorVersion() {
    throw new Error('Abstract getter extractorVersion must be implemented');
  }

  async extract(_params) {
    throw new Error('Abstract method extract() must be implemented');
  }
}

function clampVal(val, lo, hi) {
  return val > hi ? hi : val < lo ? lo : val;
}

function linearPercentile(sortedArr, q) {
  const n = sortedArr.length;
  if (n === 0) return 0.0;
  if (n === 1) return sortedArr[0];
  const idx = q * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sortedArr[lo] * (1.0 - frac) + sortedArr[hi] * frac;
}

function buildWebDspTables() {
  const cfg = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig;
  const n = cfg.frameSize;
  const nBins = (n >> 1) + 1;
  const log2N = 9;
  const melBands = cfg.melBands;
  const mfccCount = cfg.mfccCount;
  const targetSr = cfg.targetSampleRateHz;

  const hamming = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    hamming[i] = 0.54 - 0.46 * Math.cos((2.0 * Math.PI * i) / (n - 1));
  }

  const bitRev = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let b = 0;
    let x = i;
    for (let s = 0; s < log2N; s++) {
      b = (b << 1) | (x & 1);
      x >>= 1;
    }
    bitRev[i] = b;
  }

  const twiddleCos = [];
  const twiddleSin = [];
  for (let s = 1; s <= log2N; s++) {
    const m = 1 << s;
    const half = m >> 1;
    const wc = new Float64Array(half);
    const ws = new Float64Array(half);
    for (let j = 0; j < half; j++) {
      const ang = (-2.0 * Math.PI * j) / m;
      wc[j] = Math.cos(ang);
      ws[j] = Math.sin(ang);
    }
    twiddleCos.push(wc);
    twiddleSin.push(ws);
  }

  const freqs = new Float64Array(nBins);
  for (let k = 0; k < nBins; k++) {
    freqs[k] = k * (targetSr / n);
  }

  const melLow = 2595.0 * Math.log10(1.0 + cfg.fLowHz / 700.0);
  const melHigh = 2595.0 * Math.log10(1.0 + cfg.fHighHz / 700.0);
  const fc = new Float64Array(melBands + 2);
  for (let p = 0; p < melBands + 2; p++) {
    const melP = melLow + (p * (melHigh - melLow)) / (melBands + 1);
    fc[p] = 700.0 * (Math.pow(10.0, melP / 2595.0) - 1.0);
  }

  const melFilterbank = [];
  for (let m = 0; m < melBands; m++) {
    const row = new Float64Array(nBins);
    for (let k = 0; k < nBins; k++) {
      const f = freqs[k];
      const left = (f - fc[m]) / (fc[m + 1] - fc[m]);
      const right = (fc[m + 2] - f) / (fc[m + 2] - fc[m + 1]);
      row[k] = Math.max(0.0, Math.min(left, right));
    }
    melFilterbank.push(row);
  }

  const dctMatrix = [];
  for (let c = 0; c < mfccCount; c++) {
    const row = new Float64Array(melBands);
    const scale = c === 0 ? Math.sqrt(1.0 / melBands) : Math.sqrt(2.0 / melBands);
    for (let m = 0; m < melBands; m++) {
      row[m] = scale * Math.cos((Math.PI * c * (m + 0.5)) / melBands);
    }
    dctMatrix.push(row);
  }

  const mask2000to6000 = new Uint8Array(nBins);
  const mask80to1000 = new Uint8Array(nBins);
  const mask3000to7600 = new Uint8Array(nBins);
  const mask350to1100 = new Uint8Array(nBins);
  let wheezeBinCount = 0;
  for (let k = 0; k < nBins; k++) {
    const f = freqs[k];
    if (f >= 2000.0 && f <= 6000.0) mask2000to6000[k] = 1;
    if (f >= 80.0 && f <= 1000.0) mask80to1000[k] = 1;
    if (f >= 3000.0 && f <= 7600.0) mask3000to7600[k] = 1;
    if (f >= 350.0 && f <= 1100.0) {
      mask350to1100[k] = 1;
      wheezeBinCount++;
    }
  }

  return {
    hamming,
    bitRev,
    twiddleCos,
    twiddleSin,
    freqs,
    melFilterbank,
    dctMatrix,
    mask2000to6000,
    mask80to1000,
    mask3000to7600,
    mask350to1100,
    wheezeBinCount,
  };
}

let cachedWebDspTables = null;
function getWebDspTables() {
  if (!cachedWebDspTables) {
    cachedWebDspTables = buildWebDspTables();
  }
  return cachedWebDspTables;
}
class WebDspEdgeFeatureExtractor extends EdgeFeatureExtractor {
  get extractorVersion() {
    return EDGE_EXTRACTOR_WEIGHTS_V1.extractorVersion;
  }

  _resampleLinear16k(samples64, sampleRateHz) {
    const targetSr = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig.targetSampleRateHz;
    if (sampleRateHz === targetSr) {
      return new Float64Array(samples64);
    }
    const nIn = samples64.length;
    const mOut = Math.max(1, Math.round((nIn * targetSr) / sampleRateHz));
    const out = new Float64Array(mOut);
    if (mOut === 1) {
      out[0] = samples64[0];
      return out;
    }
    const step = (nIn - 1) / (mOut - 1);
    for (let i = 0; i < mOut; i++) {
      const pos = i * step;
      const i0 = Math.floor(pos);
      const i1 = Math.min(nIn - 1, i0 + 1);
      const frac = pos - i0;
      out[i] = samples64[i0] * (1.0 - frac) + samples64[i1] * frac;
    }
    return out;
  }

  _radix2PowerSpectrum(peSource, start, t) {
    const n = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig.frameSize;
    const nBins = (n >> 1) + 1;
    const xr = new Float64Array(n);
    const xi = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const srcIdx = t.bitRev[i];
      xr[i] = peSource[start + srcIdx] * t.hamming[srcIdx];
    }

    for (let s = 0; s < t.twiddleCos.length; s++) {
      const m = 1 << (s + 1);
      const half = m >> 1;
      const wr = t.twiddleCos[s];
      const wi = t.twiddleSin[s];
      for (let block = 0; block < n; block += m) {
        for (let j = 0; j < half; j++) {
          const idx1 = block + j;
          const idx2 = idx1 + half;
          const ur = xr[idx1];
          const ui = xi[idx1];
          const vr = xr[idx2];
          const vi = xi[idx2];
          const tr = wr[j] * vr - wi[j] * vi;
          const ti = wr[j] * vi + wi[j] * vr;
          xr[idx1] = ur + tr;
          xi[idx1] = ui + ti;
          xr[idx2] = ur - tr;
          xi[idx2] = ui - ti;
        }
      }
    }

    const power = new Float64Array(nBins);
    for (let k = 0; k < nBins; k++) {
      power[k] = (xr[k] * xr[k] + xi[k] * xi[k]) / n;
    }
    return power;
  }

  extractRaw49(samples, sampleRateHz) {
    const nIn = samples.length;
    if (nIn === 0) {
      throw new Error('NON_FINITE_PCM: Audio samples must be non-empty.');
    }
    if (sampleRateHz <= 0) {
      throw new Error('INVALID_SAMPLE_RATE: sampleRateHz must be positive.');
    }
    const durationMs = Math.round((nIn / sampleRateHz) * 1000);
    if (durationMs < 1000 || durationMs > 300000) {
      throw new Error(`INVALID_DURATION: durationMs=${durationMs}`);
    }

    const x = new Float64Array(nIn);
    let sumSq = 0.0;
    let noiseSq = 0.0;
    for (let i = 0; i < nIn; i++) {
      const s = Number(samples[i]);
      if (!Number.isFinite(s)) {
        throw new Error(`NON_FINITE_PCM: Sample at ${i} is non-finite.`);
      }
      x[i] = s;
      const sq = s * s;
      sumSq += sq;
      if (Math.abs(s) < 0.02) {
        noiseSq += sq;
      }
    }
    const rmsIn = Math.sqrt(sumSq / nIn);
    if (rmsIn < 1e-4) {
      throw new Error('SILENT_AUDIO: Input RMS below 1e-4.');
    }
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / nIn));
    const snrDb = clampVal(20.0 * Math.log10(rmsIn / noiseRms), -30.0, 120.0);

    const cfg = EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig;
    const t = getWebDspTables();
    const targetSr = cfg.targetSampleRateHz;
    const nFft = cfg.frameSize;
    const hop = cfg.hopSize;
    const maxFrames = cfg.maxFrames;
    const preEmph = cfg.preEmphasis;
    const melBands = cfg.melBands;
    const mfccCount = cfg.mfccCount;
    const nBins = (nFft >> 1) + 1;

    let y = this._resampleLinear16k(x, sampleRateHz);
    let yPe = new Float64Array(y.length);
    yPe[0] = y[0];
    for (let i = 1; i < y.length; i++) {
      yPe[i] = y[i] - preEmph * y[i - 1];
    }

    if (y.length < nFft) {
      const paddedY = new Float64Array(nFft);
      const paddedYPe = new Float64Array(nFft);
      paddedY.set(y);
      paddedYPe.set(yPe);
      y = paddedY;
      yPe = paddedYPe;
    }

    const fTotal = 1 + Math.floor((y.length - nFft) / hop);
    let starts;
    if (fTotal <= maxFrames) {
      starts = new Int32Array(fTotal);
      for (let f = 0; f < fTotal; f++) starts[f] = f * hop;
    } else {
      starts = new Int32Array(maxFrames);
      for (let k = 0; k < maxFrames; k++) {
        starts[k] = Math.floor((k * (fTotal - 1)) / (maxFrames - 1)) * hop;
      }
    }

    const fCount = starts.length;
    const durS = y.length / targetSr;
    const dt = durS / fCount;

    const powerFrames = new Array(fCount);
    const mfccFrames = new Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const pRow = this._radix2PowerSpectrum(yPe, starts[f], t);
      powerFrames[f] = pRow;
      const logMel = new Float64Array(melBands);
      for (let m = 0; m < melBands; m++) {
        const fbRow = t.melFilterbank[m];
        let acc = 0.0;
        for (let k = 0; k < nBins; k++) {
          acc += pRow[k] * fbRow[k];
        }
        logMel[m] = Math.log(Math.max(1e-10, acc));
      }
      const mfccRow = new Float64Array(mfccCount);
      for (let c = 0; c < mfccCount; c++) {
        const dctRow = t.dctMatrix[c];
        let acc = 0.0;
        for (let m = 0; m < melBands; m++) {
          acc += logMel[m] * dctRow[m];
        }
        mfccRow[c] = acc;
      }
      mfccFrames[f] = mfccRow;
    }

    const frameRms = new Float64Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const st = starts[f];
      let sq = 0.0;
      for (let n = 0; n < nFft; n++) {
        const v = y[st + n];
        sq += v * v;
      }
      frameRms[f] = Math.sqrt(sq / nFft);
    }

    const sortedRms = Float64Array.from(frameRms).sort();
    const p75Rms = linearPercentile(sortedRms, 0.75);
    const thetaE = Math.max(0.008, 0.20 * p75Rms);

    const active = new Uint8Array(fCount);
    const actIndices = [];
    for (let f = 0; f < fCount; f++) {
      if (frameRms[f] >= thetaE) {
        active[f] = 1;
        actIndices.push(f);
      }
    }
    const actIdx =
      actIndices.length >= 3 ? actIndices : Array.from({ length: fCount }, (_, f) => f);

    const mfccMean = new Float64Array(mfccCount);
    const mfccStd = new Float64Array(mfccCount);
    for (let c = 0; c < mfccCount; c++) {
      let sum = 0.0;
      for (let i = 0; i < actIdx.length; i++) {
        sum += mfccFrames[actIdx[i]][c];
      }
      const mean = sum / actIdx.length;
      mfccMean[c] = mean;
      let varSum = 0.0;
      for (let i = 0; i < actIdx.length; i++) {
        const d = mfccFrames[actIdx[i]][c] - mean;
        varSum += d * d;
      }
      mfccStd[c] = Math.sqrt(varSum / actIdx.length);
    }

    // Autocorrelation F0, HNR, Jitter & Shimmer
    const tauMin = Math.floor(targetSr / cfg.f0MaxHz); // 35
    const tauMax = Math.floor(targetSr / cfg.f0MinHz); // 246
    const nLags = tauMax - tauMin + 1;
    const rBuf = new Float64Array(nLags);
    const x0 = new Float64Array(nFft);

    const f0Voiced = [];
    const hnrVoiced = [];
    const ampVoiced = [];

    for (let f = 0; f < fCount; f++) {
      const st = starts[f];
      let frameMean = 0.0;
      for (let n = 0; n < nFft; n++) frameMean += y[st + n];
      frameMean /= nFft;
      for (let n = 0; n < nFft; n++) x0[n] = y[st + n] - frameMean;

      let jBest = 0;
      let rPeak = -Infinity;
      for (let j = 0; j < nLags; j++) {
        const tau = tauMin + j;
        const limit = nFft - tau;
        let num = 0.0;
        let aa = 0.0;
        let bb = 0.0;
        for (let n = 0; n < limit; n++) {
          const a = x0[n];
          const b = x0[n + tau];
          num += a * b;
          aa += a * a;
          bb += b * b;
        }
        const rVal = num / (Math.sqrt(aa * bb) + 1e-12);
        rBuf[j] = rVal;
        if (rVal > rPeak) {
          rPeak = rVal;
          jBest = j;
        }
      }

      if (rPeak >= cfg.voicingCorrThreshold && frameRms[f] >= 0.01) {
        const tauBest = tauMin + jBest;
        let tauRef;
        if (tauBest > tauMin && tauBest < tauMax) {
          const rM1 = rBuf[jBest - 1];
          const rP1 = rBuf[jBest + 1];
          const denom = 2.0 * (rM1 - 2.0 * rPeak + rP1);
          const delta = Math.abs(denom) > 1e-9 ? clampVal((rM1 - rP1) / denom, -0.5, 0.5) : 0.0;
          tauRef = tauBest + delta;
        } else {
          tauRef = tauBest;
        }
        const f0F = targetSr / tauRef;
        const rC = clampVal(rPeak, 1e-4, 0.9999);
        const hnrF = 10.0 * Math.log10(rC / (1.0 - rC));
        f0Voiced.push(f0F);
        hnrVoiced.push(hnrF);
        ampVoiced.push(frameRms[f]);
      }
    }

    const nVoiced = f0Voiced.length;
    let pitchF0Hz;
    let hnrDbMean;
    let hnrDbStd;
    let f0StdHz;
    let f0IqrHz;
    let jitterPercent;
    let shimmerPercent;

    if (nVoiced > 0) {
      const f0Sorted = Float64Array.from(f0Voiced).sort();
      pitchF0Hz = clampVal(linearPercentile(f0Sorted, 0.5), 40.0, 1000.0);

      let hnrSum = 0.0;
      for (let i = 0; i < nVoiced; i++) hnrSum += hnrVoiced[i];
      hnrDbMean = hnrSum / nVoiced;

      if (nVoiced >= 2) {
        let hnrVar = 0.0;
        let f0Sum = 0.0;
        for (let i = 0; i < nVoiced; i++) {
          const dh = hnrVoiced[i] - hnrDbMean;
          hnrVar += dh * dh;
          f0Sum += f0Voiced[i];
        }
        hnrDbStd = Math.sqrt(hnrVar / nVoiced);
        const f0Mean = f0Sum / nVoiced;
        let f0Var = 0.0;
        for (let i = 0; i < nVoiced; i++) {
          const df = f0Voiced[i] - f0Mean;
          f0Var += df * df;
        }
        f0StdHz = Math.sqrt(f0Var / nVoiced);
        f0IqrHz = linearPercentile(f0Sorted, 0.75) - linearPercentile(f0Sorted, 0.25);

        let periodSum = 1.0 / f0Voiced[0];
        let periodDiffSum = 0.0;
        let prevPeriod = periodSum;
        let ampSum = ampVoiced[0];
        let ampDiffSum = 0.0;
        for (let i = 1; i < nVoiced; i++) {
          const p = 1.0 / f0Voiced[i];
          periodSum += p;
          periodDiffSum += Math.abs(p - prevPeriod);
          prevPeriod = p;
          ampSum += ampVoiced[i];
          ampDiffSum += Math.abs(ampVoiced[i] - ampVoiced[i - 1]);
        }
        jitterPercent = clampVal(
          (100.0 * (periodDiffSum / (nVoiced - 1))) / Math.max(1e-6, periodSum / nVoiced),
          0.0,
          100.0,
        );
        shimmerPercent = clampVal(
          (100.0 * (ampDiffSum / (nVoiced - 1))) / Math.max(1e-6, ampSum / nVoiced),
          0.0,
          100.0,
        );
      } else {
        hnrDbStd = 0.0;
        f0StdHz = 0.0;
        f0IqrHz = 0.0;
        jitterPercent = 0.0;
        shimmerPercent = 0.0;
      }
    } else {
      pitchF0Hz = 150.0;
      hnrDbMean = 0.0;
      hnrDbStd = 0.0;
      f0StdHz = 0.0;
      f0IqrHz = 0.0;
      jitterPercent = 0.0;
      shimmerPercent = 0.0;
    }

    // 20 descriptors u[0..19]
    const voicedRatio = nVoiced / fCount;
    const firstAct = actIdx[0];
    const lastAct = actIdx[actIdx.length - 1];
    let pauseRatio = 0.0;
    let pauseRatePerSec = 0.0;
    if (lastAct > firstAct) {
      const spanLen = lastAct - firstAct + 1;
      let pauseCount = 0;
      let pauseRuns = 0;
      let inRun = false;
      let runLen = 0;
      let runStart = 0;
      for (let idxP = 0; idxP < spanLen; idxP++) {
        const isP = frameRms[firstAct + idxP] < thetaE;
        if (isP) {
          pauseCount++;
          if (!inRun) {
            inRun = true;
            runStart = idxP;
            runLen = 1;
          } else {
            runLen++;
          }
        } else if (inRun) {
          if (runStart > 0 && runLen * dt >= 0.08) pauseRuns++;
          inRun = false;
          runLen = 0;
        }
      }
      if (inRun && runStart > 0 && runStart + runLen < spanLen && runLen * dt >= 0.08) {
        pauseRuns++;
      }
      pauseRatio = pauseCount / spanLen;
      pauseRatePerSec = pauseRuns / Math.max(1.0, durS);
    }

    let burstSum = 0.0;
    let burstCount = 0;
    let burstLen = 0;
    for (let f = 0; f < fCount; f++) {
      if (active[f]) {
        burstLen++;
      } else if (burstLen > 0) {
        burstSum += burstLen * dt;
        burstCount++;
        burstLen = 0;
      }
    }
    if (burstLen > 0) {
      burstSum += burstLen * dt;
      burstCount++;
    }
    const meanBurstDurationSec = burstCount > 0 ? burstSum / burstCount : 0.0;

    const eSpec = new Float64Array(fCount);
    for (let f = 0; f < fCount; f++) {
      const pRow = powerFrames[f];
      let s = 0.0;
      for (let k = 0; k < nBins; k++) s += pRow[k];
      eSpec[f] = s + 1e-12;
    }

    let centroidSum = 0.0;
    let rolloffSum = 0.0;
    let tiltSum = 0.0;
    let highTurbSum = 0.0;
    let wheezeSum = 0.0;

    for (let idx = 0; idx < actIdx.length; idx++) {
      const f = actIdx[idx];
      const pRow = powerFrames[f];
      const eF = eSpec[f];
      let weightedFreq = 0.0;
      let cum = 0.0;
      const threshold = 0.85 * eF;
      let rolloffAssigned = false;
      let rolloffFreq = t.freqs[nBins - 1];
      let eHigh = 0.0;
      let eLow = 0.0;
      let eTurb = 0.0;
      let wheezeSumF = 0.0;
      let wheezeMaxF = 0.0;

      for (let k = 0; k < nBins; k++) {
        const pk = pRow[k];
        weightedFreq += t.freqs[k] * pk;
        cum += pk;
        if (!rolloffAssigned && cum >= threshold) {
          rolloffFreq = t.freqs[k];
          rolloffAssigned = true;
        }
        if (t.mask2000to6000[k]) eHigh += pk;
        if (t.mask80to1000[k]) eLow += pk;
        if (t.mask3000to7600[k]) eTurb += pk;
        if (t.mask350to1100[k]) {
          wheezeSumF += pk;
          if (pk > wheezeMaxF) wheezeMaxF = pk;
        }
      }

      centroidSum += weightedFreq / eF / 1000.0;
      rolloffSum += rolloffFreq / 1000.0;
      tiltSum += Math.log10((eHigh + 1e-12) / (eLow + 1e-12));
      highTurbSum += eTurb / eF;
      const wheezeMeanF = t.wheezeBinCount > 0 ? wheezeSumF / t.wheezeBinCount : 0.0;
      wheezeSum += wheezeMaxF / (wheezeMeanF + 1e-12);
    }

    const actLen = actIdx.length;
    const spectralCentroidKhz = centroidSum / actLen;
    const spectralRolloff85Khz = rolloffSum / actLen;
    const spectralTilt = tiltSum / actLen;
    const highBandTurbulenceRatio = highTurbSum / actLen;
    const wheezeBandModulation = wheezeSum / actLen;

    let spectralFluxMean = 0.0;
    if (fCount >= 2) {
      let fluxSum = 0.0;
      let fluxCount = 0;
      for (let idx = 0; idx < actLen; idx++) {
        const f = actIdx[idx];
        if (f >= 1) {
          const pCurr = powerFrames[f];
          const pPrev = powerFrames[f - 1];
          const eCurr = eSpec[f];
          const ePrev = eSpec[f - 1];
          let diffSq = 0.0;
          for (let k = 0; k < nBins; k++) {
            const d = pCurr[k] / eCurr - pPrev[k] / ePrev;
            diffSq += d * d;
          }
          fluxSum += Math.sqrt(diffSq);
          fluxCount++;
        }
      }
      if (fluxCount > 0) spectralFluxMean = fluxSum / fluxCount;
    }

    const zcrAct = new Float64Array(actLen);
    let zcrSum = 0.0;
    for (let i = 0; i < actLen; i++) {
      const st = starts[actIdx[i]];
      let zc = 0;
      for (let n = 1; n < nFft; n++) {
        const sPrev = y[st + n - 1];
        const sCurr = y[st + n];
        if ((sPrev >= 0.0 && sCurr < 0.0) || (sPrev < 0.0 && sCurr >= 0.0)) {
          zc++;
        }
      }
      const z = zc / (nFft - 1);
      zcrAct[i] = z;
      zcrSum += z;
    }
    const zcrMean = zcrSum / actLen;
    let zcrStd = 0.0;
    if (actLen >= 2) {
      let zVar = 0.0;
      for (let i = 0; i < actLen; i++) {
        const d = zcrAct[i] - zcrMean;
        zVar += d * d;
      }
      zcrStd = Math.sqrt(zVar / actLen);
    }

    const maxK = Math.floor(fCount / 2);
    let energyMod3to8 = 0.0;
    if (maxK >= 1) {
      let meanFrameRms = 0.0;
      for (let f = 0; f < fCount; f++) meanFrameRms += frameRms[f];
      meanFrameRms /= fCount;
      const eDetrend = new Float64Array(fCount);
      for (let f = 0; f < fCount; f++) eDetrend[f] = frameRms[f] - meanFrameRms;

      let totalEnv = 0.0;
      let bandEnv = 0.0;
      for (let k = 1; k <= maxK; k++) {
        let re = 0.0;
        let im = 0.0;
        const baseAngle = (-2.0 * Math.PI * k) / fCount;
        for (let f = 0; f < fCount; f++) {
          const ang = baseAngle * f;
          re += Math.cos(ang) * eDetrend[f];
          im += Math.sin(ang) * eDetrend[f];
        }
        const pEnv = re * re + im * im;
        totalEnv += pEnv;
        const fMod = k / (fCount * dt);
        if (fMod >= 3.0 && fMod <= 8.0) bandEnv += pEnv;
      }
      energyMod3to8 = bandEnv / (totalEnv + 1e-12);
    }

    const logE = new Float64Array(fCount);
    let logESum = 0.0;
    for (let f = 0; f < fCount; f++) {
      const le = Math.log(Math.max(1e-6, frameRms[f]));
      logE[f] = le;
      logESum += le;
    }
    const logEnergyMean = logESum / fCount;
    let logEVar = 0.0;
    for (let f = 0; f < fCount; f++) {
      const d = logE[f] - logEnergyMean;
      logEVar += d * d;
    }
    const logEnergyStd = Math.sqrt(logEVar / fCount);

    const out = new Float64Array(49);
    for (let i = 0; i < 13; i++) {
      out[i] = mfccMean[i];
      out[13 + i] = mfccStd[i];
    }
    out[26] = pitchF0Hz;
    out[27] = jitterPercent;
    out[28] = shimmerPercent;
    out[29] = voicedRatio;
    out[30] = pauseRatio;
    out[31] = pauseRatePerSec;
    out[32] = meanBurstDurationSec;
    out[33] = hnrDbMean;
    out[34] = hnrDbStd;
    out[35] = spectralCentroidKhz;
    out[36] = spectralRolloff85Khz;
    out[37] = spectralFluxMean;
    out[38] = spectralTilt;
    out[39] = highBandTurbulenceRatio;
    out[40] = wheezeBandModulation;
    out[41] = f0StdHz;
    out[42] = f0IqrHz;
    out[43] = zcrMean;
    out[44] = zcrStd;
    out[45] = energyMod3to8;
    out[46] = logEnergyMean;
    out[47] = logEnergyStd;
    out[48] = snrDb;

    for (let i = 0; i < 49; i++) {
      if (!Number.isFinite(out[i])) {
        throw new Error(`NON_FINITE_FEATURE: raw49[${i}] is not finite.`);
      }
    }
    return out;
  }

  computeEmbedding32(raw49) {
    const { scalerMean49, scalerStd49, domainIndices16, projectionWeights16x49, projectionBias16 } =
      EDGE_EXTRACTOR_WEIGHTS_V1;
    const z49 = new Float64Array(49);
    for (let i = 0; i < 49; i++) {
      const std = Math.max(scalerStd49[i], 1e-6);
      const z = (raw49[i] - scalerMean49[i]) / std;
      z49[i] = clampVal(z, -8.0, 8.0);
    }

    const emb = new Float64Array(32);
    for (let j = 0; j < 16; j++) {
      emb[j] = z49[domainIndices16[j]];
    }
    for (let r = 0; r < 16; r++) {
      const row = projectionWeights16x49[r];
      let acc = projectionBias16[r];
      for (let c = 0; c < 49; c++) {
        acc += row[c] * z49[c];
      }
      emb[16 + r] = Math.tanh(acc);
    }
    for (let i = 0; i < 32; i++) {
      if (!Number.isFinite(emb[i])) {
        throw new Error(`NON_FINITE_EMBEDDING: emb[${i}] is not finite.`);
      }
    }
    return emb;
  }

  async extract({
    buffer,
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
  }) {
    try {
      if (!buffer || buffer.sampleRateHz <= 0) {
        return Result.fail('INVALID_SAMPLE_RATE', 'audio.errorCorrupt');
      }
      const samples = buffer.readSamples();
      const durationMs = buffer.durationMs;
      if (samples.length === 0 || durationMs < 1000 || durationMs > 300000) {
        return Result.fail('INVALID_DURATION', 'audio.errorDuration');
      }

      let sumSq = 0.0;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        if (!Number.isFinite(s)) {
          return Result.fail('NON_FINITE_PCM', 'audio.errorCorrupt');
        }
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / samples.length);
      if (rms < 1e-4) {
        return Result.fail('SILENT_AUDIO', 'audio.errorSilence');
      }

      const raw49 = this.extractRaw49(samples, buffer.sampleRateHz);
      const emb32 = this.computeEmbedding32(raw49);

      return Result.success(
        Object.freeze({
          schemaVersion: '1.0.0',
          idempotencyKey,
          pseudonymousSubjectId,
          recordedAtUtc,
          clientTimezoneOffsetMinutes,
          platform,
          extractorVersion: this.extractorVersion,
          audioMetrics: Object.freeze({
            durationMs,
            sampleRateHz: buffer.sampleRateHz,
            snrDb: raw49[48],
          }),
          features: Object.freeze({
            mfccMean: Object.freeze(Array.from(raw49.subarray(0, 13))),
            mfccStd: Object.freeze(Array.from(raw49.subarray(13, 26))),
            pitchF0Hz: raw49[26],
            jitterPercent: raw49[27],
            shimmerPercent: raw49[28],
            embedding: Object.freeze(Array.from(emb32)),
          }),
        }),
      );
    } finally {
      if (buffer && typeof buffer.wipe === 'function') {
        buffer.wipe();
      }
    }
  }
}
class OfflineVoiceSyncRepository {
  static FORBIDDEN_RAW_KEYS = new Set([
    'rawAudio',
    'wavBase64',
    'wavBytes',
    'pcmBytes',
    'audioBytes',
    'audioFile',
  ]);

  constructor() {
    this._entries = new Map();
  }

  get entries() {
    return Array.from(this._entries.values());
  }

  get pendingCount() {
    return this.entries.filter((e) => e.status === 'queuedOffline').length;
  }

  async enqueueAndSync(payload, { isOnline = true } = {}) {
    for (const key of Object.keys(payload || {})) {
      if (OfflineVoiceSyncRepository.FORBIDDEN_RAW_KEYS.has(key)) {
        return Result.fail('RAW_AUDIO_FORBIDDEN', 'privacy.errorRawAudioBlocked');
      }
    }
    if (this._entries.has(payload.idempotencyKey)) {
      return Result.success(this._entries.get(payload.idempotencyKey));
    }
    const entry = Object.freeze({
      payload,
      status: isOnline ? 'synced' : 'queuedOffline',
      attemptCount: 1,
    });
    this._entries.set(payload.idempotencyKey, entry);
    return Result.success(entry);
  }

  async flushOfflineQueue() {
    let flushed = 0;
    for (const [k, entry] of this._entries.entries()) {
      if (entry.status === 'queuedOffline') {
        this._entries.set(
          k,
          Object.freeze({
            payload: entry.payload,
            status: 'synced',
            attemptCount: entry.attemptCount + 1,
          }),
        );
        flushed++;
      }
    }
    return flushed;
  }
}
class SyntheticWebRecorderGateway {
  constructor(fundamentalHz = 182) {
    this.fundamentalHz = fundamentalHz;
  }

  async captureSample({ sampleRateHz = 16000, durationMs = 5000 } = {}) {
    const count = Math.floor((sampleRateHz * durationMs) / 1000);
    const samples = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRateHz;
      samples[i] =
        (0.35 * Math.sin(2 * Math.PI * this.fundamentalHz * t) +
          0.12 * Math.sin(2 * Math.PI * this.fundamentalHz * 2 * t)) *
        (1 + 0.02 * Math.sin(2 * Math.PI * 4.5 * t));
    }
    return Result.success(new RawPcmBuffer(samples, sampleRateHz));
  }
}
class CaptureAndExtractVoiceUseCase {
  constructor({ recorder, extractor, syncRepository, minigameRegistry }) {
    this._recorder = recorder;
    this._extractor = extractor;
    this._syncRepository = syncRepository;
    this._minigameRegistry = minigameRegistry;
  }

  async execute({
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
    isOnline = true,
  }) {
    const capRes = await this._recorder.captureSample();
    if (!capRes.ok) return capRes;
    const rawBuffer = capRes.value;
    try {
      const extractRes = await this._extractor.extract({
        buffer: rawBuffer,
        idempotencyKey,
        pseudonymousSubjectId,
        platform,
        recordedAtUtc,
        clientTimezoneOffsetMinutes,
      });
      if (!extractRes.ok) return extractRes;
      const syncRes = await this._syncRepository.enqueueAndSync(extractRes.value, { isOnline });
      if (!syncRes.ok) return syncRes;

      for (const engine of this._minigameRegistry.all) {
        engine.onValidRecordingCompleted({
          idempotencyKey,
          recordedAtUtc,
          clientTimezoneOffsetMinutes,
        });
      }
      return Result.success({
        payload: extractRes.value,
        syncEntry: syncRes.value,
        bufferRef: rawBuffer,
      });
    } finally {
      rawBuffer.wipe();
    }
  }
}

// ---- voice/audio_guard_and_replay.mjs ----
/**
 * Pure-JS 16-bit mono RIFF/WAVE encoder & strict validator/decoder.
 * Used strictly on-device for Instant Replay, WAV upload fallback, and local A/B Replay.
 */
class WavCodec {
  static MAX_WAV_BYTES = 15 * 1024 * 1024;

  static encodePcmToWav(samples, sampleRateHz = 16000) {
    const len = samples.length;
    const buffer = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + len * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRateHz, true);
    view.setUint32(28, sampleRateHz * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i] || 0));
      view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    }
    return new Uint8Array(buffer);
  }

  static decodeWavBuffer(arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength < 44 || arrayBuffer.byteLength > WavCodec.MAX_WAV_BYTES) {
      return Result.fail('INVALID_WAV_SIZE', 'guard.summaryBlocked');
    }
    const view = new DataView(arrayBuffer);
    const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
    if (riff !== 'RIFF' || wave !== 'WAVE') {
      return Result.fail('INVALID_WAV_HEADER', 'guard.summaryBlocked');
    }
    const audioFormat = view.getUint16(20, true);
    const numChannels = view.getUint16(22, true);
    const sampleRateHz = view.getUint32(24, true);
    const bitsPerSample = view.getUint16(34, true);
    if (audioFormat !== 1 || bitsPerSample !== 16 || numChannels < 1 || numChannels > 2) {
      return Result.fail('UNSUPPORTED_WAV_FORMAT', 'guard.summaryBlocked');
    }

    // Locate 'data' chunk
    let offset = 12;
    let dataOffset = -1;
    let dataSize = 0;
    while (offset + 8 <= view.byteLength) {
      const chunkId = String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3),
      );
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, view.byteLength - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    if (dataOffset < 0 || dataSize < 2) {
      return Result.fail('MISSING_WAV_DATA', 'guard.summaryBlocked');
    }

    const frameCount = Math.floor(dataSize / (2 * numChannels));
    const samples = new Float32Array(frameCount);
    for (let i = 0; i < frameCount; i++) {
      let mono = 0;
      for (let ch = 0; ch < numChannels; ch++) {
        mono += view.getInt16(dataOffset + (i * numChannels + ch) * 2, true) / 0x8000;
      }
      samples[i] = mono / numChannels;
    }
    const supportedRates = [16000, 22050, 44100, 48000];
    const normalizedRate = supportedRates.includes(sampleRateHz) ? sampleRateHz : 16000;
    return Result.success({ samples, sampleRateHz: normalizedRate });
  }
}

/**
 * Audio Guard QC Evaluator (REQ-VOICE-03).
 * Evaluates raw PCM on-device for duration, finite values, silence, clipping, and SNR.
 */
class AudioGuardEvaluator {
  static computeWaveformPeaks(samples, bars = 48) {
    const peaks = [];
    const blockSize = Math.max(1, Math.floor(samples.length / bars));
    for (let b = 0; b < bars; b++) {
      const start = b * blockSize;
      const end = Math.min(samples.length, start + blockSize);
      let maxVal = 0;
      for (let i = start; i < end; i++) {
        const a = Math.abs(samples[i] || 0);
        if (a > maxVal) maxVal = a;
      }
      peaks.push(Number(Math.min(1, maxVal).toFixed(3)));
    }
    return Object.freeze(peaks);
  }

  evaluate(rawBuffer) {
    const samples = rawBuffer.readSamples();
    const durationMs = rawBuffer.durationMs;
    const durationOk = durationMs >= 1000 && durationMs <= 300000;

    let finiteOk = true;
    let sumSq = 0;
    let noiseSq = 0;
    let clippedCount = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (!Number.isFinite(s)) {
        finiteOk = false;
        break;
      }
      sumSq += s * s;
      const abs = Math.abs(s);
      if (abs >= 0.99) clippedCount++;
      if (abs < 0.02) noiseSq += s * s;
    }

    const rms = finiteOk ? Math.sqrt(sumSq / Math.max(1, samples.length)) : 0;
    const silenceOk = finiteOk && rms >= 0.008;
    const clippingPercent = finiteOk ? Number(((clippedCount / Math.max(1, samples.length)) * 100).toFixed(2)) : 100;
    const clippingOk = clippingPercent < 2.0;
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / Math.max(1, samples.length)));
    const snrDb = finiteOk && rms > 0 ? Number(Math.max(-30, Math.min(120, 20 * Math.log10(rms / noiseRms))).toFixed(2)) : -30;
    const snrOk = snrDb >= 8.0;

    let status = 'ready';
    let summaryKey = 'guard.summaryReady';
    if (!finiteOk || !durationOk || !silenceOk) {
      status = 'blocked';
      summaryKey = 'guard.summaryBlocked';
    } else if (!clippingOk || !snrOk) {
      status = 'recheck';
      summaryKey = 'guard.summaryRecheck';
    }

    return Object.freeze({
      status,
      summaryKey,
      durationMs,
      snrDb,
      clippingPercent,
      rms: Number(rms.toFixed(4)),
      checks: Object.freeze({
        durationOk,
        finiteOk,
        silenceOk,
        clippingOk,
        snrOk,
      }),
      waveformPeaks: finiteOk ? AudioGuardEvaluator.computeWaveformPeaks(samples) : Object.freeze(Array(48).fill(0.05)),
    });
  }
}

/**
 * Abstract Local-Only Audio Replay Store (Rule #4: 0 bytes ever leave device).
 */
class LocalAudioReplayStore {
  async saveWav(_mode, _sessionId, _wavBytes) {
    throw new Error('Abstract method saveWav() must be implemented');
  }
  async getWav(_mode, _sessionId) {
    throw new Error('Abstract method getWav() must be implemented');
  }
  async deleteWav(_mode, _sessionId) {
    throw new Error('Abstract method deleteWav() must be implemented');
  }
  async clearMode(_mode) {
    throw new Error('Abstract method clearMode() must be implemented');
  }
}
class InMemoryAudioReplayStore extends LocalAudioReplayStore {
  constructor() {
    super();
    this._map = new Map();
  }

  _key(mode, sessionId) {
    return `${mode}::${sessionId}`;
  }

  async saveWav(mode, sessionId, wavBytes) {
    this._map.set(this._key(mode, sessionId), new Uint8Array(wavBytes));
  }

  async getWav(mode, sessionId) {
    return this._map.get(this._key(mode, sessionId)) ?? null;
  }

  async deleteWav(mode, sessionId) {
    this._map.delete(this._key(mode, sessionId));
  }

  async clearMode(mode) {
    const prefix = `${mode}::`;
    for (const key of Array.from(this._map.keys())) {
      if (key.startsWith(prefix)) this._map.delete(key);
    }
  }
}
class IndexedDbAudioReplayStore extends LocalAudioReplayStore {
  constructor(dbName = 'domixi_local_replay_v1') {
    super();
    this._dbName = dbName;
    this._fallback = new InMemoryAudioReplayStore();
  }

  _openDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(this._dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('audio_blobs')) {
            db.createObjectStore('audio_blobs');
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async saveWav(mode, sessionId, wavBytes) {
    await this._fallback.saveWav(mode, sessionId, wavBytes);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        tx.objectStore('audio_blobs').put(new Uint8Array(wavBytes), `${mode}::${sessionId}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async getWav(mode, sessionId) {
    const mem = await this._fallback.getWav(mode, sessionId);
    if (mem) return mem;
    const db = await this._openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readonly');
        const req = tx.objectStore('audio_blobs').get(`${mode}::${sessionId}`);
        req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result) : null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async deleteWav(mode, sessionId) {
    await this._fallback.deleteWav(mode, sessionId);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        tx.objectStore('audio_blobs').delete(`${mode}::${sessionId}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async clearMode(mode) {
    await this._fallback.clearMode(mode);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        const store = tx.objectStore('audio_blobs');
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (cursor) {
            if (String(cursor.key).startsWith(`${mode}::`)) cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }
}

/**
 * Live Browser Microphone Gateway with clean fallback to synthetic/WAV capture.
 */
class BrowserMicRecorderGateway {
  constructor() {
    this._stream = null;
    this._audioCtx = null;
    this._processor = null;
    this._chunks = [];
    this._sampleRate = 16000;
    this._recording = false;
  }

  get isRecording() {
    return this._recording;
  }

  async start() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return Result.fail('MIC_UNAVAILABLE', 'recorder.micError');
    }
    try {
      this._stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this._audioCtx = new AudioCtx({ sampleRate: 16000 });
      this._sampleRate = this._audioCtx.sampleRate || 16000;
      const source = this._audioCtx.createMediaStreamSource(this._stream);
      this._processor = this._audioCtx.createScriptProcessor(4096, 1, 1);
      this._chunks = [];
      this._processor.onaudioprocess = (ev) => {
        if (!this._recording) return;
        this._chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      };
      source.connect(this._processor);
      this._processor.connect(this._audioCtx.destination);
      this._recording = true;
      return Result.success(true);
    } catch (_) {
      this._cleanup();
      return Result.fail('MIC_DENIED', 'recorder.micError');
    }
  }

  async stop() {
    this._recording = false;
    const total = this._chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(total);
    let offset = 0;
    for (const chunk of this._chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    const rate = [16000, 22050, 44100, 48000].includes(this._sampleRate) ? this._sampleRate : 16000;
    this._cleanup();
    if (merged.length === 0) {
      return Result.fail('EMPTY_CAPTURE', 'guard.summaryBlocked');
    }
    return Result.success(new RawPcmBuffer(merged, rate));
  }

  _cleanup() {
    try { this._processor?.disconnect(); } catch (_) {}
    try { this._audioCtx?.close(); } catch (_) {}
    try { this._stream?.getTracks?.().forEach((t) => t.stop()); } catch (_) {}
    this._processor = null;
    this._audioCtx = null;
    this._stream = null;
    this._chunks = [];
    this._recording = false;
  }

  static generateSyntheticSample({ fundamentalHz = 185, durationMs = 3200, noiseLevel = 0.005, sampleRateHz = 16000 } = {}) {
    const count = Math.floor((sampleRateHz * durationMs) / 1000);
    const samples = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRateHz;
      const env = Math.sin(Math.PI * Math.min(1, t / (durationMs / 1000))) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 2.2 * t));
      const tone =
        0.34 * Math.sin(2 * Math.PI * fundamentalHz * t) +
        0.14 * Math.sin(2 * Math.PI * fundamentalHz * 2 * t) +
        0.06 * Math.sin(2 * Math.PI * fundamentalHz * 3 * t);
      const pseudoNoise = noiseLevel * Math.sin(i * 12.9898) * Math.cos(i * 78.233);
      samples[i] = tone * env + pseudoNoise;
    }
    return new RawPcmBuffer(samples, sampleRateHz);
  }
}

// ---- journal/voice_journal_repository.mjs ----
/**
 * Isolated Personal / Demo Voice Journal Repository (REQ-VOICE-03, REQ-SEC-03).
 * Never mixes Demo Mode sessions with Personal/Study Mode sessions.
 */
class VoiceJournalRepository {
  constructor(replayStore) {
    this._replayStore = replayStore;
    this._buckets = {
      demo: [],
      personal: [],
    };
  }

  listSessions(mode) {
    return [...(this._buckets[mode] || [])].sort((a, b) =>
      String(b.recordedAtUtc).localeCompare(String(a.recordedAtUtc)),
    );
  }

  getById(mode, sessionId) {
    return (this._buckets[mode] || []).find((s) => s.sessionId === sessionId) ?? null;
  }

  async saveSession(mode, session, wavBytes = null) {
    const list = this._buckets[mode] || [];
    const existingIdx = list.findIndex((s) => s.idempotencyKey === session.idempotencyKey);
    const frozen = Object.freeze({
      ...session,
      hasLocalAudio: Boolean(wavBytes),
    });
    if (existingIdx >= 0) {
      list[existingIdx] = frozen;
    } else {
      list.unshift(frozen);
    }
    this._buckets[mode] = list;
    if (wavBytes && this._replayStore) {
      await this._replayStore.saveWav(mode, frozen.sessionId, wavBytes);
    }
    return frozen;
  }

  async deleteSession(mode, sessionId) {
    this._buckets[mode] = (this._buckets[mode] || []).filter((s) => s.sessionId !== sessionId);
    if (this._replayStore) {
      await this._replayStore.deleteWav(mode, sessionId);
    }
  }

  async getLocalAudioWav(mode, sessionId) {
    if (!this._replayStore) return null;
    return this._replayStore.getWav(mode, sessionId);
  }

  /**
   * Strictly enforces same taskId when pairing A/B recordings (e.g. daily_quest_v1 only).
   */
  getComparableSessions(mode, taskId = 'daily_quest_v1') {
    return this.listSessions(mode).filter((s) => s.taskId === taskId && s.hasLocalAudio);
  }

  exportBundle(mode, subjectId, gardenSummary) {
    return Object.freeze({
      exportedAtUtc: new Date().toISOString(),
      mode,
      pseudonymousSubjectId: subjectId,
      isMedicalDiagnosis: false,
      scientificDisclaimer:
        'DOMIXI personal voice journal export for self-reflection or clinician reference. Acoustic signals are screening/informational only and do NOT constitute a medical diagnosis.',
      gardenSummary,
      sessions: this.listSessions(mode).map((s) => ({
        sessionId: s.sessionId,
        localDate: s.localDate,
        recordedAtUtc: s.recordedAtUtc,
        taskId: s.taskId,
        qcStatus: s.qcStatus,
        durationMs: s.durationMs,
        snrDb: s.snrDb,
        selfReportTags: s.selfReportTags,
        isDemo: s.isDemo,
        features: s.payload?.features ?? null,
      })),
    });
  }

  async hardDeleteAll(mode) {
    this._buckets[mode] = [];
    if (this._replayStore) {
      await this._replayStore.clearMode(mode);
    }
  }
}

/**
 * Seeds 3 realistic, playable synthetic WAV sessions into Demo Mode ONLY,
 * leaving Personal/Study Mode honestly empty.
 */
class DemoJournalSeeder {
  static async seedDemoMode({ journalRepo, treeGame, subjectId = 'dmx_demo_0000000000000001' }) {
    if (journalRepo.listSessions('demo').length > 0) return;

    const evaluator = new AudioGuardEvaluator();
    const extractor = new WebDspEdgeFeatureExtractor();
    const now = new Date();
    const offsetMin = -now.getTimezoneOffset();

    const presets = [
      {
        daysAgo: 3,
        id: 'demo-sess-01',
        key: '00000000-0000-4000-8000-00000000d001',
        fundamentalHz: 186,
        durationMs: 2800,
        noiseLevel: 0.004,
        selfReportTags: [],
      },
      {
        daysAgo: 1,
        id: 'demo-sess-02',
        key: '00000000-0000-4000-8000-00000000d002',
        fundamentalHz: 162,
        durationMs: 3100,
        noiseLevel: 0.012,
        selfReportTags: ['fatigue'],
      },
      {
        daysAgo: 0,
        id: 'demo-sess-03',
        key: '00000000-0000-4000-8000-00000000d003',
        fundamentalHz: 192,
        durationMs: 3000,
        noiseLevel: 0.005,
        selfReportTags: [],
      },
    ];

    for (const preset of presets) {
      const dt = new Date(now.getTime() - preset.daysAgo * 86400000);
      const localDate = new Date(dt.getTime() + offsetMin * 60000).toISOString().slice(0, 10);
      const rawBuf = BrowserMicRecorderGateway.generateSyntheticSample({
        fundamentalHz: preset.fundamentalHz,
        durationMs: preset.durationMs,
        noiseLevel: preset.noiseLevel,
      });
      try {
        const guard = evaluator.evaluate(rawBuf);
        const wavBytes = WavCodec.encodePcmToWav(rawBuf.readSamples(), rawBuf.sampleRateHz);
        const extRes = await extractor.extract({
          buffer: rawBuf,
          idempotencyKey: preset.key,
          pseudonymousSubjectId: subjectId,
          platform: 'web',
          recordedAtUtc: dt.toISOString(),
          clientTimezoneOffsetMinutes: offsetMin,
        });
        if (extRes.ok) {
          await journalRepo.saveSession(
            'demo',
            {
              sessionId: preset.id,
              idempotencyKey: preset.key,
              recordedAtUtc: dt.toISOString(),
              localDate,
              taskId: 'daily_quest_v1',
              qcStatus: guard.status,
              durationMs: guard.durationMs,
              snrDb: guard.snrDb,
              waveformPeaks: guard.waveformPeaks,
              selfReportTags: preset.selfReportTags,
              payload: extRes.value,
              isDemo: true,
            },
            wavBytes,
          );
          treeGame?.onValidRecordingCompleted({
            idempotencyKey: preset.key,
            recordedAtUtc: dt.toISOString(),
            clientTimezoneOffsetMinutes: offsetMin,
          });
        }
      } finally {
        rawBuf.wipe();
      }
    }

    // Mark Day -2 as a Tree Guard rested day so calendar shows all 3 states cleanly
    const restDt = new Date(now.getTime() - 2 * 86400000 + offsetMin * 60000).toISOString().slice(0, 10);
    treeGame?.activateRestToday(restDt);
  }
}

// ---- minigame/tree_streak_engine.mjs ----
const TREE_STAGES = Object.freeze([
  { key: 'seed', minStreak: 0 },
  { key: 'sprout', minStreak: 2 },
  { key: 'sapling', minStreak: 4 },
  { key: 'mature', minStreak: 7 },
  { key: 'blooming', minStreak: 14 },
]);
class MinigameEngine {
  get engineId() {
    throw new Error('Abstract getter engineId must be implemented');
  }

  onValidRecordingCompleted(_event) {
    throw new Error('Abstract method onValidRecordingCompleted() must be implemented');
  }
}
class TreeStreakGame extends MinigameEngine {
  static MAX_SHIELDS = 3;
  static INITIAL_SHIELDS = 2;

  constructor(initialStreak = 0, treeName = 'Cây Nhỏ') {
    super();
    this._processed = new Set();
    this._recordedDates = new Set();
    this._restedDates = new Set();
    this._treeName = treeName;
    this._guardShields = TreeStreakGame.INITIAL_SHIELDS;
    this._progress = Object.freeze({
      engineId: 'tree_streak_v1',
      streakDays: initialStreak,
      stageKey: TreeStreakGame.resolveStage(initialStreak),
      lastRecordedLocalDate: null,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
  }

  static resolveStage(streakDays) {
    let stage = 'seed';
    for (const s of TREE_STAGES) {
      if (streakDays >= s.minStreak) stage = s.key;
    }
    return stage;
  }

  get engineId() {
    return 'tree_streak_v1';
  }

  get progress() {
    return this._progress;
  }

  get treeName() {
    return this._treeName;
  }

  get guardShields() {
    return this._guardShields;
  }

  get recordedDates() {
    return Array.from(this._recordedDates).sort();
  }

  get restedDates() {
    return Array.from(this._restedDates).sort();
  }

  isGuardedDate(localDate) {
    return this._restedDates.has(localDate);
  }

  renameTree(nextName) {
    const clean = String(nextName || '').trim().slice(0, 32);
    if (!clean) return this._progress;
    this._treeName = clean;
    this._syncProgress();
    return this._progress;
  }

  activateRestToday(localDate) {
    if (!localDate || this._restedDates.has(localDate)) return this._progress;
    this._restedDates.add(localDate);
    this._syncProgress();
    return this._progress;
  }

  onValidRecordingCompleted({ idempotencyKey, recordedAtUtc, clientTimezoneOffsetMinutes }) {
    if (this._processed.has(idempotencyKey)) return this._progress;
    this._processed.add(idempotencyKey);

    const utcMs = Date.parse(recordedAtUtc);
    const localDateObj = new Date(utcMs + clientTimezoneOffsetMinutes * 60000);
    const localDate = localDateObj.toISOString().slice(0, 10);

    this._recordedDates.add(localDate);
    if (this._progress.lastRecordedLocalDate === localDate) {
      return this._progress;
    }
    const nextStreak = this._progress.streakDays + 1;
    if (nextStreak > 0 && nextStreak % 5 === 0) {
      this._guardShields = Math.min(TreeStreakGame.MAX_SHIELDS, this._guardShields + 1);
    }
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: nextStreak,
      stageKey: TreeStreakGame.resolveStage(nextStreak),
      lastRecordedLocalDate: localDate,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
    return this._progress;
  }

  getWeeklyRecap(todayLocalDate) {
    const baseMs = Date.parse(`${todayLocalDate}T00:00:00.000Z`);
    let sessionsCount = 0;
    let guardedDaysCount = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(baseMs - i * 86400000).toISOString().slice(0, 10);
      if (this._recordedDates.has(d)) sessionsCount++;
      if (this._restedDates.has(d)) guardedDaysCount++;
    }
    return Object.freeze({
      sessionsCount,
      guardedDaysCount,
      streakDays: this._progress.streakDays,
      stageKey: this._progress.stageKey,
    });
  }

  reset() {
    this._processed.clear();
    this._recordedDates.clear();
    this._restedDates.clear();
    this._guardShields = TreeStreakGame.INITIAL_SHIELDS;
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: 0,
      stageKey: 'seed',
      lastRecordedLocalDate: null,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
    return this._progress;
  }

  _syncProgress() {
    this._progress = Object.freeze({
      ...this._progress,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
  }
}
class MinigameRegistry {
  constructor() {
    this._engines = new Map();
  }

  register(engine) {
    this._engines.set(engine.engineId, engine);
  }

  get all() {
    return Array.from(this._engines.values());
  }
}

// ---- screening/health_screening_service.mjs ----
class HealthScreeningGateway {
  async screen(_payload, _bearerToken) {
    throw new Error('Abstract method screen() must be implemented');
  }
}

const FORBIDDEN_RAW_KEYS = new Set([
  'rawAudio',
  'wavBase64',
  'wavBytes',
  'pcmBytes',
  'audioBytes',
  'audioFile',
]);

function containsForbiddenRawKey(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    return node.some((item) => containsForbiddenRawKey(item));
  }
  for (const [k, v] of Object.entries(node)) {
    if (FORBIDDEN_RAW_KEYS.has(k)) return true;
    if (containsForbiddenRawKey(v)) return true;
  }
  return false;
}
class LocalAndApiScreeningGateway extends HealthScreeningGateway {
  constructor(apiBaseUrl = 'http://127.0.0.1:8080') {
    super();
    this._apiBaseUrl = apiBaseUrl;
    this._localStudyQueue = new Map();
  }

  get localStudyQueue() {
    return Array.from(this._localStudyQueue.values());
  }

  async screen(payload, bearerToken) {
    if (typeof fetch === 'function' && ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)) {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/voice/screen`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) {
            throw new Error('Rule #4 violation: isMedicalDiagnosis must be false');
          }
          return Object.freeze(data);
        }
      } catch (_) {
        // Offline / failure isolation fallback (Rule #5)
      }
    }

    const snr = payload.audioMetrics?.snrDb ?? 20;
    const jitter = payload.features?.jitterPercent ?? 0.5;
    const shimmer = payload.features?.shimmerPercent ?? 1.0;
    let signalCode = 'screening.normal_variation';
    if (snr < 8) {
      signalCode = 'screening.noisy_environment_recheck';
    } else if (jitter > 2.5 || shimmer > 6.0) {
      signalCode = 'screening.mild_vocal_fatigue_signal';
    }
    return Object.freeze({
      isMedicalDiagnosis: false,
      signalCode,
      confidence: 0.74,
      analyzerVersions: { edge_fallback: '0.4.0' },
    });
  }

  async submitStudyRecord(record, bearerToken) {
    if (!record || record.researchOptIn !== true) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'CONSENT_REQUIRED',
        idempotencyKey: record?.idempotencyKey ?? null,
        isMedicalDiagnosis: false,
      });
    }
    if (record.dataMode === 'demo') {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'DEMO_DATA_EXCLUDED_FROM_STUDY',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (record.qcStatus === 'blocked') {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'QC_BLOCKED_RECORD',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (record.screeningSummary?.isMedicalDiagnosis !== false) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'MEDICAL_DIAGNOSIS_FORBIDDEN',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (containsForbiddenRawKey(record)) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'RAW_AUDIO_FORBIDDEN',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }

    if (typeof fetch === 'function' && ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)) {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/study/records`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify(record),
        });
        if (res.status === 201 || res.status === 200) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) {
            throw new Error('Rule #4 violation: isMedicalDiagnosis must be false');
          }
          const deduplicated = res.status === 200 || data.deduplicated === true;
          return Object.freeze({
            status: deduplicated ? 'deduplicated' : 'saved',
            deduplicated,
            idempotencyKey: data.idempotencyKey ?? record.idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
        if (res.status === 400 || res.status === 403 || res.status === 422) {
          let reasonCode = `POLICY_REJECTED_${res.status}`;
          try {
            const errData = await res.json();
            if (errData?.error) reasonCode = errData.error;
          } catch (_) {}
          return Object.freeze({
            status: 'blockedByPolicy',
            reasonCode,
            idempotencyKey: record.idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
      } catch (_) {
        // Offline / failure isolation fallback (Rule #5)
      }
    }

    this._localStudyQueue.set(record.idempotencyKey, Object.freeze({ ...record }));
    return Object.freeze({
      status: 'queuedStudyLocal',
      idempotencyKey: record.idempotencyKey,
      isMedicalDiagnosis: false,
    });
  }

  async fetchStudySummary(bearerToken) {
    if (typeof fetch === 'function' && ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)) {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/study/summary`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) return null;
          return Object.freeze(data);
        }
      } catch (_) {
        // Non-blocking Rule #5 fallback
      }
    }
    return null;
  }
}

// ---- screening/voice_insight_presenter.mjs ----
/**
 * 3-Part Honest Voice Insight Presenter (REQ-AI-02, REQ-AI-03, REQ-AI-04).
 * Produces plain-language Observation / Context / Next Action cards with explicit source tags
 * and strict isMedicalDiagnosis = false invariant.
 */
class VoiceInsightPresenter {
  buildCards({ sessions = [], latestAdvisory = null, lang = 'vi' }) {
    const isVi = lang === 'vi';
    const cards = [];

    if (!sessions.length) {
      cards.push(
        Object.freeze({
          id: 'insight-insufficient',
          sourceTag: 'insufficient_data',
          sourceKey: 'insight.sourceInsufficient',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? 'Chưa có đủ bản ghi giọng nói để đưa ra nhận xét so sánh theo thời gian.'
            : 'Not enough voice recordings yet to observe longitudinal changes.',
          context: isVi
            ? 'Cần ít nhất 2 bản ghi Daily Voice Quest cùng câu đọc ở môi trường tương đồng.'
            : 'At least 2 Daily Voice Quest recordings using the same prompt are needed.',
          nextAction: isVi
            ? 'Hãy bắt đầu với Daily Voice Quest đầu tiên trong 20–30 giây khi bạn thấy thoải mái.'
            : 'Start with your first 20–30 second Daily Voice Quest whenever you feel comfortable.',
        }),
      );
      return cards;
    }

    const latest = sessions[0];
    const signalCode = latestAdvisory?.signalCode || 'screening.normal_variation';
    const hasDyspnea = (latest.selfReportTags || []).includes('dyspnea');
    const hasHoarseOrSore =
      (latest.selfReportTags || []).includes('hoarseness') ||
      (latest.selfReportTags || []).includes('sore_throat');

    if (
      latest.qcStatus === 'recheck' ||
      latest.qcStatus === 'blocked' ||
      signalCode === 'screening.noisy_environment_recheck'
    ) {
      cards.push(
        Object.freeze({
          id: 'insight-noisy',
          sourceTag: 'insufficient_data',
          sourceKey: 'insight.sourceInsufficient',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? 'Bản ghi gần nhất có tiếng ồn nền hoặc mức tín hiệu chưa đạt chuẩn Audio Guard.'
            : 'Your latest recording had background noise or suboptimal signal level.',
          context: isVi
            ? `SNR đo được ${latest.snrDb} dB. Ứng dụng không suy luận thay đổi giọng từ bản thu nhiễu.`
            : `Measured SNR was ${latest.snrDb} dB. DOMIXI never infers voice changes from noisy takes.`,
          nextAction: isVi
            ? 'Chọn nơi yên tĩnh hơn và thu lại, hoặc chọn Nghỉ hôm nay trong Khu vườn.'
            : 'Try re-recording in a quieter spot, or tap Rest Today in Voice Garden.',
        }),
      );
    } else if (sessions.length === 1) {
      cards.push(
        Object.freeze({
          id: 'insight-baseline',
          sourceTag: 'insufficient_data',
          sourceKey: 'insight.sourceInsufficient',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? 'Bản ghi hôm nay đã lưu thành công. Chưa đủ bản ghi tương đương để nhận xét sự thay đổi.'
            : 'Today’s recording is saved. More comparable sessions are needed before noting changes.',
          context: isVi
            ? 'Bản ghi đầu tiên đóng vai trò mốc khởi đầu cá nhân (chưa có kết luận hay điểm bệnh).'
            : 'Your first take establishes a personal starting point without generating any clinical score.',
          nextAction: isVi
            ? 'Quay lại vào ngày mai để mở khóa nghe đối chiếu A/B trong Nhật ký.'
            : 'Return tomorrow to unlock Dual-Waveform A/B Replay in Voice Journal.',
        }),
      );
    } else if (signalCode === 'screening.respiratory_rhythm_signal') {
      cards.push(
        Object.freeze({
          id: 'insight-verified-respiratory',
          sourceTag: 'verified_analysis',
          sourceKey: 'insight.sourceVerified',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? 'Ghi nhận biến thiên nhịp ngắt hơi hoặc độ ổn định nhịp nói so với các bản thu gần đây của bạn.'
            : 'Speaking-rhythm pause or respiratory resonance variation observed compared to your recent takes.',
          context: isVi
            ? `Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Chỉ là tín hiệu sàng lọc tham khảo, không phải chẩn đoán y khoa.`
            : `Based on ${sessions.length} on-device sessions. Non-diagnostic advisory only, not a clinical diagnosis.`,
          nextAction: isVi
            ? 'Mở Nhật ký để nghe đối chiếu A/B và cân nhắc tham vấn bác sĩ nếu có triệu chứng hô hấp.'
            : 'Open Voice Journal to compare via A/B Replay and consult a clinician if symptomatic.',
        }),
      );
    } else if (
      signalCode === 'screening.hoarseness_vocal_signal' ||
      signalCode === 'screening.mild_vocal_fatigue_signal'
    ) {
      const isHoarse = signalCode === 'screening.hoarseness_vocal_signal';
      cards.push(
        Object.freeze({
          id: isHoarse ? 'insight-verified-hoarseness' : 'insight-verified',
          sourceTag: 'verified_analysis',
          sourceKey: 'insight.sourceVerified',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? isHoarse
              ? 'Giọng hôm nay có dấu hiệu khàn hoặc thay đổi độ ráp phổ âm so với các bản ghi trước.'
              : 'Giọng hôm nay có biến thiên nhỏ về độ ổn định so với các bản ghi trước của bạn.'
            : isHoarse
              ? 'Today’s voice shows mild vocal roughness / hoarseness pattern compared to recent takes.'
              : 'Today’s voice shows a slight stability variation compared to your recent takes.',
          context: isVi
            ? `Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Mệt mỏi, nói nhiều hoặc khô cổ đều có thể làm thay đổi giọng — không phải chẩn đoán y khoa.`
            : `Based on ${sessions.length} on-device sessions. Fatigue, heavy speaking, or dryness can shift voice metrics — not a medical diagnosis.`,
          nextAction: isVi
            ? 'Mở Nhật ký để nghe đối chiếu A/B hai bản thu của chính bạn và nghỉ giọng nếu thấy khô cổ.'
            : 'Open Voice Journal to compare two takes via A/B Replay and rest your voice if needed.',
        }),
      );
    } else {
      cards.push(
        Object.freeze({
          id: 'insight-verified',
          sourceTag: 'verified_analysis',
          sourceKey: 'insight.sourceVerified',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? 'Độ ổn định giọng hôm nay tương đồng với các bản ghi gần đây của bạn.'
            : 'Today’s voice stability appears consistent with your recent recordings.',
          context: isVi
            ? `Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Mệt mỏi, nói nhiều hoặc thiết bị đều có thể làm thay đổi giọng.`
            : `Based on ${sessions.length} on-device sessions. Fatigue, heavy speaking, or microphone distance can also shift voice metrics.`,
          nextAction: isVi
            ? 'Mở Nhật ký để nghe đối chiếu A/B hai bản thu của chính bạn và nghỉ giọng nếu thấy khô cổ.'
            : 'Open Voice Journal to compare two takes via A/B Replay and rest your voice if needed.',
        }),
      );
    }

    if (hasDyspnea || hasHoarseOrSore) {
      cards.push(
        Object.freeze({
          id: 'insight-self-report',
          sourceTag: 'self_reported',
          sourceKey: 'insight.sourceSelfReport',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: hasDyspnea,
          observation: isVi
            ? hasDyspnea
              ? 'Bạn tự ghi nhận triệu chứng hô hấp (khó thở / khò khè).'
              : 'Bạn tự ghi nhận cảm giác khàn giọng hoặc rát họng.'
            : hasDyspnea
              ? 'You self-reported respiratory symptoms (shortness of breath / wheezing).'
              : 'You self-reported hoarseness or throat discomfort.',
          context: isVi
            ? 'Thông tin này xuất phát từ mục tự báo cáo, không phải chẩn đoán từ âm thanh. Nhiều nguyên nhân khác nhau có thể gây ra triệu chứng này.'
            : 'This note comes strictly from your self-report, not an acoustic diagnosis. Many factors can cause these symptoms.',
          nextAction: isVi
            ? hasDyspnea
              ? 'Nếu khó thở nặng hoặc không nói được trọn câu, hãy dừng ứng dụng và tìm hỗ trợ y tế khẩn cấp ngay.'
              : 'Uống đủ nước, nghỉ giọng và trao đổi với bác sĩ nếu triệu chứng kéo dài hoặc nặng hơn.'
            : hasDyspnea
              ? 'If breathing is severe or you cannot finish sentences, stop the app and seek urgent medical care immediately.'
              : 'Hydrate, rest your voice, and consult a healthcare professional if symptoms persist or worsen.',
        }),
      );
    }

    return cards;
  }
}

// ---- presentation/language_slider.mjs ----
/**
 * Tactile sliding language switch (VI <-> EN) supporting click, keyboard
 * (Space/Enter/ArrowLeft/ArrowRight), and horizontal pointer drag.
 */
class DomixiLanguageSliderComponent {
  constructor(localeController) {
    this._locale = localeController;
  }

  renderMarkup() {
    const lang = this._locale.language;
    const isEn = lang === 'en';
    return `
      <div
        id="${DOMIXI_UI_IDS.ctrlLangSlider}"
        class="${DOMIXI_CSS_CLASSES.langSlider}"
        role="switch"
        tabindex="0"
        aria-checked="${isEn ? 'true' : 'false'}"
        aria-label="${this._locale.t('lang.ariaLabel')}"
        data-lang="${lang}"
      >
        <span id="${DOMIXI_UI_IDS.ctrlLangThumb}" class="${DOMIXI_CSS_CLASSES.langSliderThumb}" aria-hidden="true"></span>
        <button type="button" id="${DOMIXI_UI_IDS.ctrlLangOptVi}" class="${DOMIXI_CSS_CLASSES.langSliderOption} ${!isEn ? 'is-active' : ''}" data-set-lang="vi">
          ${this._locale.t('lang.vi')}
        </button>
        <button type="button" id="${DOMIXI_UI_IDS.ctrlLangOptEn}" class="${DOMIXI_CSS_CLASSES.langSliderOption} ${isEn ? 'is-active' : ''}" data-set-lang="en">
          ${this._locale.t('lang.en')}
        </button>
      </div>
    `;
  }

  bindEvents(rootEl) {
    const slider = rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlLangSlider}`);
    if (!slider) return;

    let pointerStartX = null;
    slider.addEventListener('pointerdown', (e) => {
      pointerStartX = e.clientX;
    });
    slider.addEventListener('pointerup', (e) => {
      if (pointerStartX === null) return;
      const dx = e.clientX - pointerStartX;
      pointerStartX = null;
      if (dx > 18) this._locale.setLanguage('en');
      else if (dx < -18) this._locale.setLanguage('vi');
    });

    slider.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-lang]');
      if (btn) {
        this._locale.setLanguage(btn.getAttribute('data-set-lang'));
      } else {
        this._locale.toggle();
      }
    });

    slider.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this._locale.setLanguage('en');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this._locale.setLanguage('vi');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this._locale.toggle();
      }
    });
  }
}

// ---- presentation/botanical_tree_svg.mjs ----
/**
 * Botanical Tree SVG Renderer across 5 growth stages with optional Tree Guard shield aura.
 * Uses DOMIXI Garden Sage (#426F5B), Mist (#E3EDE5), Studio Wine (#302126), Terracotta (#EB9C82).
 */
function renderBotanicalTreeSvg({ stageKey = 'seed', guarded = false, size = 180 } = {}) {
  const aura = guarded
    ? `<circle cx="90" cy="86" r="76" fill="rgba(227,237,229,0.55)" stroke="#426F5B" stroke-width="2" stroke-dasharray="6 4" />
       <circle cx="90" cy="86" r="66" fill="none" stroke="#EB9C82" stroke-width="1.2" opacity="0.7" />`
    : `<circle cx="90" cy="86" r="68" fill="rgba(255,252,250,0.75)" />`;

  const soil = `<ellipse cx="90" cy="146" rx="52" ry="12" fill="#302126" opacity="0.16" />
                <path d="M52 146 Q90 132 128 146 Z" fill="#5C4045" opacity="0.35" />`;

  let plant = '';
  if (stageKey === 'seed') {
    plant = `
      <ellipse cx="90" cy="136" rx="14" ry="10" fill="#853D3D" />
      <path d="M90 128 Q94 118 100 116" stroke="#426F5B" stroke-width="3" fill="none" stroke-linecap="round" />
      <ellipse cx="102" cy="115" rx="7" ry="4" transform="rotate(-20 102 115)" fill="#426F5B" />
    `;
  } else if (stageKey === 'sprout') {
    plant = `
      <path d="M90 142 Q90 116 90 102" stroke="#426F5B" stroke-width="4.5" fill="none" stroke-linecap="round" />
      <path d="M90 114 Q70 102 64 114 Q76 126 90 118 Z" fill="#426F5B" />
      <path d="M90 108 Q112 94 118 108 Q106 122 90 112 Z" fill="#538870" />
    `;
  } else if (stageKey === 'sapling') {
    plant = `
      <rect x="85" y="96" width="10" height="48" rx="5" fill="#5C4045" />
      <circle cx="90" cy="78" r="28" fill="#426F5B" />
      <circle cx="72" cy="86" r="18" fill="#538870" />
      <circle cx="108" cy="86" r="18" fill="#538870" />
    `;
  } else if (stageKey === 'mature') {
    plant = `
      <path d="M84 144 L86 92 L94 92 L96 144 Z" fill="#302126" />
      <path d="M90 112 L72 96 M90 108 L108 94" stroke="#302126" stroke-width="4" stroke-linecap="round" />
      <circle cx="90" cy="64" r="34" fill="#426F5B" />
      <circle cx="64" cy="80" r="24" fill="#4D7E68" />
      <circle cx="116" cy="80" r="24" fill="#4D7E68" />
      <circle cx="90" cy="86" r="22" fill="#5A9178" />
    `;
  } else {
    // blooming
    plant = `
      <path d="M83 144 L86 90 L94 90 L97 144 Z" fill="#302126" />
      <circle cx="90" cy="62" r="36" fill="#426F5B" />
      <circle cx="62" cy="80" r="25" fill="#4D7E68" />
      <circle cx="118" cy="80" r="25" fill="#4D7E68" />
      <circle cx="90" cy="86" r="24" fill="#5A9178" />
      <circle cx="74" cy="56" r="6" fill="#EB9C82" />
      <circle cx="106" cy="60" r="7" fill="#F2B59E" />
      <circle cx="90" cy="44" r="6" fill="#FFE3C7" />
      <circle cx="66" cy="82" r="5" fill="#F2B59E" />
      <circle cx="114" cy="84" r="6" fill="#EB9C82" />
    `;
  }

  return `
    <svg viewBox="0 0 180 170" width="${size}" height="${Math.round(size * 0.94)}" aria-hidden="true">
      ${aura}
      ${soil}
      ${plant}
    </svg>
  `;
}

// ---- presentation/waveform_svg.mjs ----
/**
 * Real-Peak SVG Waveform Renderer for Instant Replay and Dual-Waveform A/B Replay.
 */
function renderWaveformSvg({ peaks = [], progress = 0, accent = 'burgundy', height = 52 } = {}) {
  const safePeaks = peaks && peaks.length ? peaks : Array.from({ length: 40 }, (_, i) => 0.12 + 0.1 * Math.abs(Math.sin(i * 0.6)));
  const count = safePeaks.length;
  const barW = 6;
  const gap = 3;
  const totalW = count * (barW + gap);
  const activeColor = accent === 'sage' ? '#426F5B' : '#853D3D';
  const idleColor = accent === 'sage' ? '#A4C3B2' : '#EB9C82';
  const playedIdx = Math.floor(Math.max(0, Math.min(1, progress)) * count);

  const rects = safePeaks
    .map((p, idx) => {
      const h = Math.max(6, Math.round(Math.min(1, p) * (height - 8)));
      const y = Math.round((height - h) / 2);
      const x = idx * (barW + gap);
      const fill = idx <= playedIdx && progress > 0 ? activeColor : idleColor;
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="3" fill="${fill}" />`;
    })
    .join('');

  return `<svg viewBox="0 0 ${totalW} ${height}" width="100%" height="${height}" preserveAspectRatio="none" aria-hidden="true">${rects}</svg>`;
}

// ---- presentation/page_views.mjs ----
function escHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
class DomixiPageViews {
  static renderHomePage({ t, displayName = '', sessions, treeGame, todayLocalDate, renderVoiceRingsSvg }) {
    const progress = treeGame.progress;
    const guardedToday = treeGame.isGuardedDate(todayLocalDate);
    const recent = sessions.slice(0, 3);
    const greetingTitle = displayName
      ? `${t('home.greetingPrefix')} ${displayName} · Daily Voice Quest`
      : t('home.title');

    const recentHtml = recent.length
      ? recent
          .map(
            (s) => `
              <div class="dmx-recent-row">
                <div>
                  <strong>${escHtml(s.localDate)}</strong> ·
                  <span>${escHtml(s.taskId === 'voice_postcard_v1' ? t('recorder.taskPostcard') : t('recorder.taskQuest'))}</span>
                  ${s.isDemo ? '<span class="dmx-demo-chip">DEMO</span>' : ''}
                </div>
                <div class="dmx-recent-row__meta">
                  <span>${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</span>
                  <span class="dmx-qc-pill dmx-qc-pill--${escHtml(s.qcStatus)}">${escHtml(t(`guard.${s.qcStatus}`))}</span>
                </div>
              </div>
            `,
          )
          .join('')
      : `<div class="dmx-empty-state">${escHtml(t('home.recentEmpty'))}</div>`;

    return `
      <div id="${DOMIXI_UI_IDS.pageHome}" class="${DOMIXI_CSS_CLASSES.pageHome}">
        <div class="dmx-page-header">
          <h2>${escHtml(greetingTitle)}</h2>
          <p>${escHtml(t('home.subtitle'))}</p>
        </div>

        <div class="dmx-home-grid">
          <section id="${DOMIXI_UI_IDS.blockDailyQuest}" class="${DOMIXI_CSS_CLASSES.cardQuest}">
            <div class="dmx-card-quest__rings">${renderVoiceRingsSvg(true)}</div>
            <div class="dmx-card-quest__body">
              <div class="dmx-card-quest__eyebrow">${escHtml(t('home.questTitle'))}</div>
              <p class="dmx-card-quest__prompt">${escHtml(t('recorder.questPrompt'))}</p>
              <div class="dmx-card-quest__actions">
                <button type="button" id="${DOMIXI_UI_IDS.btnStartQuest}" class="${DOMIXI_CSS_CLASSES.btnQuestCta}">
                  ${escHtml(t('home.startQuestCta'))}
                </button>
                <button type="button" id="${DOMIXI_UI_IDS.btnRestTodayHome}" class="${DOMIXI_CSS_CLASSES.btnRest}">
                  ${escHtml(guardedToday ? t('garden.restedBadge') : t('garden.restToday'))}
                </button>
              </div>
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockHomeGardenPreview}" class="${DOMIXI_CSS_CLASSES.cardGardenMini}">
            <div class="dmx-card-garden-mini__head">
              <strong>${escHtml(treeGame.treeName)}</strong>
              <span class="dmx-shield-pill">🛡 ${treeGame.guardShields}/3</span>
            </div>
            <div class="dmx-card-garden-mini__art">
              ${renderBotanicalTreeSvg({ stageKey: progress.stageKey, guarded: guardedToday, size: 132 })}
            </div>
            <div class="dmx-card-garden-mini__foot">
              <strong>${progress.streakDays} ${escHtml(t('studio.streakLabel'))}</strong>
              <span>${escHtml(t(`garden.${progress.stageKey}`))}</span>
            </div>
          </section>
        </div>

        <section id="${DOMIXI_UI_IDS.blockHomeRecent}" class="${DOMIXI_CSS_CLASSES.cardRecent}">
          <h3>${escHtml(t('home.recentTitle'))}</h3>
          <div class="dmx-recent-list">${recentHtml}</div>
        </section>
      </div>
    `;
  }

  static renderRecorderPage({
    t,
    taskId,
    isMicRecording,
    pendingTake,
    latestPayload,
    bufferWiped,
    localReplayConsent,
    selfReportTags,
    recorderFeedback,
    playingId,
    playbackProgress,
    renderVoiceRingsSvg,
  }) {
    const guard = pendingTake?.guard ?? null;
    const guardStatus = guard ? guard.status : 'idle';
    const guardSummary = guard ? t(guard.summaryKey) : t('guard.summaryIdle');
    const hasDyspnea = selfReportTags.includes('dyspnea');
    const isPlayingPreview = playingId === '__preview__';
    const canSave = Boolean(pendingTake && guard && guard.status !== 'blocked');

    const symptoms = [
      ['hoarseness', 'symptom.hoarseness'],
      ['sore_throat', 'symptom.soreThroat'],
      ['fatigue', 'symptom.fatigue'],
      ['dyspnea', 'symptom.dyspnea'],
    ];

    return `
      <div id="${DOMIXI_UI_IDS.pageRecorder}" class="${DOMIXI_CSS_CLASSES.pageRecorder}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('recorder.pageTitle'))}</h2>
          <p>${escHtml(t('recorder.pageSubtitle'))}</p>
        </div>

        <div class="dmx-recorder-grid">
          <section id="${DOMIXI_UI_IDS.blockVoiceRecorder}" class="${DOMIXI_CSS_CLASSES.cardRecorder}">
            <div id="${DOMIXI_UI_IDS.ctrlTaskTabs}" class="${DOMIXI_CSS_CLASSES.taskTabs}" role="tablist">
              <button type="button" class="dmx-task-tabs__btn ${taskId === 'daily_quest_v1' ? 'is-active' : ''}" data-task-id="daily_quest_v1">
                ${escHtml(t('recorder.taskQuest'))}
              </button>
              <button type="button" class="dmx-task-tabs__btn ${taskId === 'voice_postcard_v1' ? 'is-active' : ''}" data-task-id="voice_postcard_v1">
                ${escHtml(t('recorder.taskPostcard'))}
              </button>
            </div>

            <div id="${DOMIXI_UI_IDS.blockReadingPrompt}" class="${DOMIXI_CSS_CLASSES.readingPrompt}">
              ${escHtml(taskId === 'voice_postcard_v1' ? t('recorder.postcardPrompt') : t('recorder.questPrompt'))}
            </div>

            <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}" style="position:relative;height:180px;">
              ${renderVoiceRingsSvg(true)}
            </div>

            <div id="${DOMIXI_UI_IDS.meterAudioMetrics}" class="${DOMIXI_CSS_CLASSES.audioMetrics}">
              <div class="dmx-audio-metrics__cell">
                <div class="dmx-mini-label">${escHtml(t('studio.metricDuration'))}</div>
                <div class="dmx-mini-val">${guard ? `${(guard.durationMs / 1000).toFixed(1)}s` : latestPayload ? `${(latestPayload.audioMetrics.durationMs / 1000).toFixed(1)}s` : '0.0s'}</div>
              </div>
              <div class="dmx-audio-metrics__cell">
                <div class="dmx-mini-label">${escHtml(t('studio.metricSnr'))}</div>
                <div class="dmx-mini-val">${guard ? `${guard.snrDb} dB` : latestPayload ? `${latestPayload.audioMetrics.snrDb} dB` : '-- dB'}</div>
              </div>
            </div>

            <div class="dmx-recorder-controls">
              <button type="button" id="${DOMIXI_UI_IDS.ctrlRecordToggle}" class="${DOMIXI_CSS_CLASSES.btnRecord}">
                ${escHtml(isMicRecording ? t('recorder.micStop') : t('recorder.micStart'))}
              </button>
              <div class="dmx-recorder-secondary-row">
                <label id="${DOMIXI_UI_IDS.ctrlWavUpload}" class="${DOMIXI_CSS_CLASSES.btnWavUpload}">
                  ${escHtml(t('recorder.uploadWav'))}
                  <input type="file" accept=".wav,audio/wav" data-wav-input hidden />
                </label>
                <button type="button" id="${DOMIXI_UI_IDS.btnDemoCapture}" class="${DOMIXI_CSS_CLASSES.btnDemoCapture}" data-demo-preset="clean">
                  ${escHtml(t('recorder.demoSample'))}
                </button>
                <button type="button" class="${DOMIXI_CSS_CLASSES.btnDemoCapture}" data-demo-preset="noisy">
                  ${escHtml(t('recorder.demoNoisy'))}
                </button>
              </div>
            </div>

            ${recorderFeedback ? `<div class="dmx-recorder-feedback">${escHtml(recorderFeedback)}</div>` : ''}

            <div id="${DOMIXI_UI_IDS.badgeBufferHygiene}" class="${DOMIXI_CSS_CLASSES.hygienePill}">
              ● ${escHtml(bufferWiped ? t('studio.bufferWiped') : t('studio.bufferIdle'))}
            </div>
          </section>

          <div class="dmx-recorder-right">
            <section id="${DOMIXI_UI_IDS.blockAudioGuard}" class="${DOMIXI_CSS_CLASSES.cardAudioGuard}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('guard.title'))}</h3>
                <span class="dmx-qc-pill dmx-qc-pill--${escHtml(guardStatus)}">${escHtml(t(`guard.${guardStatus}`))}</span>
              </div>
              <div class="dmx-guard-grid">
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.duration'))}</span>
                  <strong>${guard ? `${(guard.durationMs / 1000).toFixed(1)}s` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.snr'))}</span>
                  <strong>${guard ? `${guard.snrDb} dB` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.clipping'))}</span>
                  <strong>${guard ? `${guard.clippingPercent}%` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.silence'))}</span>
                  <strong>${guard ? escHtml(guard.checks.silenceOk ? t('guard.ok') : t('guard.fail')) : '--'}</strong>
                </div>
              </div>
              <p class="dmx-card-note">${escHtml(guardSummary)}</p>
            </section>

            <section id="${DOMIXI_UI_IDS.blockInstantReplay}" class="${DOMIXI_CSS_CLASSES.cardReplay}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('recorder.replayTitle'))}</h3>
                ${
                  pendingTake
                    ? `<button type="button" class="dmx-btn-mini" data-play-preview>${escHtml(isPlayingPreview ? t('recorder.pause') : t('recorder.play'))}</button>`
                    : ''
                }
              </div>
              ${
                pendingTake
                  ? `<div class="dmx-waveform-box">${renderWaveformSvg({ peaks: guard.waveformPeaks, progress: isPlayingPreview ? playbackProgress : 0, accent: 'burgundy' })}</div>`
                  : `<p class="dmx-card-note">${escHtml(t('recorder.replayEmpty'))}</p>`
              }
            </section>

            <section class="dmx-card-surface">
              <h3>${escHtml(t('recorder.selfReportTitle'))}</h3>
              <div id="${DOMIXI_UI_IDS.ctrlSelfReport}" class="${DOMIXI_CSS_CLASSES.selfReportChips}">
                ${symptoms
                  .map(
                    ([code, key]) => `
                      <button type="button" class="dmx-chip ${selfReportTags.includes(code) ? 'is-selected' : ''}" data-symptom="${code}">
                        ${escHtml(t(key))}
                      </button>
                    `,
                  )
                  .join('')}
              </div>

              <div id="${DOMIXI_UI_IDS.alertEmergencySafety}" class="${DOMIXI_CSS_CLASSES.emergencyCallout} ${hasDyspnea ? '' : 'is-hidden'}" role="alert">
                ⚠ ${escHtml(t('safety.emergencyDyspnea'))}
              </div>

              <label id="${DOMIXI_UI_IDS.ctrlLocalReplayConsent}" class="${DOMIXI_CSS_CLASSES.consentCheck}">
                <input type="checkbox" data-local-replay-consent ${localReplayConsent ? 'checked' : ''} />
                <span>${escHtml(t('recorder.localReplayConsent'))}</span>
              </label>

              <div class="dmx-save-actions">
                <button type="button" id="${DOMIXI_UI_IDS.btnSaveRecording}" class="${DOMIXI_CSS_CLASSES.btnSaveTake}" ${canSave ? '' : 'disabled'}>
                  ${escHtml(t('recorder.saveAndGrow'))}
                </button>
                <button type="button" id="${DOMIXI_UI_IDS.btnRerecord}" class="${DOMIXI_CSS_CLASSES.btnRerecord}" ${pendingTake ? '' : 'disabled'}>
                  ${escHtml(t('recorder.rerecord'))}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  static renderJournalPage({ t, sessions, comparableSessions, selectedAId, selectedBId, treeGame, todayLocalDate, playingId, playbackProgress }) {
    const baseMs = Date.parse(`${todayLocalDate}T00:00:00.000Z`);
    const recordedSet = new Set(sessions.map((s) => s.localDate));
    const calCells = [];
    for (let i = 13; i >= 0; i--) {
      const dateStr = new Date(baseMs - i * 86400000).toISOString().slice(0, 10);
      const dayNum = dateStr.slice(8, 10);
      const isRec = recordedSet.has(dateStr);
      const isGuard = treeGame.isGuardedDate(dateStr);
      const cls = isRec ? 'is-recorded' : isGuard ? 'is-guarded' : 'is-empty';
      calCells.push(`
        <div class="dmx-cal-cell ${cls}" title="${dateStr}">
          <span class="dmx-cal-cell__day">${dayNum}</span>
          <span class="dmx-cal-cell__dot">${isRec ? '●' : isGuard ? '🛡' : '○'}</span>
        </div>
      `);
    }

    const sessionA = comparableSessions.find((s) => s.sessionId === selectedAId) || comparableSessions[0] || null;
    const sessionB =
      comparableSessions.find((s) => s.sessionId === selectedBId && s.sessionId !== sessionA?.sessionId) ||
      comparableSessions[1] ||
      null;

    const abContent =
      sessionA && sessionB
        ? `
          <div class="dmx-ab-selectors">
            <label>
              <span>${escHtml(t('journal.selectA'))}</span>
              <select data-ab-select="A">
                ${comparableSessions
                  .map(
                    (s) =>
                      `<option value="${escHtml(s.sessionId)}" ${s.sessionId === sessionA.sessionId ? 'selected' : ''}>${escHtml(s.localDate)} · ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</option>`,
                  )
                  .join('')}
              </select>
            </label>
            <label>
              <span>${escHtml(t('journal.selectB'))}</span>
              <select data-ab-select="B">
                ${comparableSessions
                  .map(
                    (s) =>
                      `<option value="${escHtml(s.sessionId)}" ${s.sessionId === sessionB.sessionId ? 'selected' : ''}>${escHtml(s.localDate)} · ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</option>`,
                  )
                  .join('')}
              </select>
            </label>
          </div>
          <div class="dmx-ab-tracks">
            <div class="dmx-ab-track">
              <div class="dmx-ab-track__head">
                <strong>A · ${escHtml(sessionA.localDate)}</strong>
                <button type="button" class="dmx-btn-mini" data-play-session="${escHtml(sessionA.sessionId)}">
                  ${escHtml(playingId === sessionA.sessionId ? t('recorder.pause') : t('journal.playA'))}
                </button>
              </div>
              ${renderWaveformSvg({ peaks: sessionA.waveformPeaks, progress: playingId === sessionA.sessionId ? playbackProgress : 0, accent: 'burgundy' })}
            </div>
            <div class="dmx-ab-track">
              <div class="dmx-ab-track__head">
                <strong>B · ${escHtml(sessionB.localDate)}</strong>
                <button type="button" class="dmx-btn-mini" data-play-session="${escHtml(sessionB.sessionId)}">
                  ${escHtml(playingId === sessionB.sessionId ? t('recorder.pause') : t('journal.playB'))}
                </button>
              </div>
              ${renderWaveformSvg({ peaks: sessionB.waveformPeaks, progress: playingId === sessionB.sessionId ? playbackProgress : 0, accent: 'sage' })}
            </div>
          </div>
          <div class="dmx-ab-footer">
            <span>Δ Duration: ${((sessionB.durationMs - sessionA.durationMs) / 1000).toFixed(1)}s · Δ SNR: ${(sessionB.snrDb - sessionA.snrDb).toFixed(1)} dB</span>
            <button type="button" class="dmx-btn-mini" data-ab-toggle>${escHtml(t('journal.toggleAB'))}</button>
          </div>
        `
        : `<div class="dmx-empty-state">${escHtml(t('journal.abNeedTwo'))}</div>`;

    const listHtml = sessions.length
      ? sessions
          .map((s) => {
            const isPlaying = playingId === s.sessionId;
            return `
              <article class="dmx-journal-item">
                <div class="dmx-journal-item__info">
                  <div>
                    <strong>${escHtml(s.localDate)}</strong>
                    <span class="dmx-task-badge">${escHtml(s.taskId === 'voice_postcard_v1' ? t('recorder.taskPostcard') : t('recorder.taskQuest'))}</span>
                    ${s.isDemo ? '<span class="dmx-demo-chip">DEMO</span>' : ''}
                    <span class="dmx-qc-pill dmx-qc-pill--${escHtml(s.qcStatus)}">${escHtml(t(`guard.${s.qcStatus}`))}</span>
                  </div>
                  <div class="dmx-journal-item__meta">
                    ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB
                    ${(s.selfReportTags || []).length ? ` · ${s.selfReportTags.map((tag) => escHtml(t(`symptom.${tag === 'sore_throat' ? 'soreThroat' : tag}`))).join(', ')}` : ''}
                  </div>
                </div>
                <div class="dmx-journal-item__actions">
                  ${
                    s.hasLocalAudio
                      ? `<button type="button" class="dmx-btn-mini" data-play-session="${escHtml(s.sessionId)}">${escHtml(isPlaying ? t('recorder.pause') : t('recorder.play'))}</button>`
                      : `<span class="dmx-mini-muted">${escHtml(t('journal.noLocalAudio'))}</span>`
                  }
                  <button type="button" class="dmx-btn-danger-ghost" data-delete-session="${escHtml(s.sessionId)}">${escHtml(t('journal.deleteItem'))}</button>
                </div>
              </article>
            `;
          })
          .join('')
      : `<div class="dmx-empty-state"><strong>${escHtml(t('journal.emptyTitle'))}</strong><p>${escHtml(t('journal.emptyDesc'))}</p></div>`;

    return `
      <div id="${DOMIXI_UI_IDS.pageJournal}" class="${DOMIXI_CSS_CLASSES.pageJournal}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('journal.title'))}</h2>
          <p>${escHtml(t('journal.subtitle'))}</p>
        </div>

        <section id="${DOMIXI_UI_IDS.blockJournalCalendar}" class="${DOMIXI_CSS_CLASSES.cardCalendar}">
          <div class="dmx-card-head">
            <h3>${escHtml(t('journal.calendarTitle'))}</h3>
            <div class="dmx-cal-legend">
              <span>● ${escHtml(t('journal.legendRecorded'))}</span>
              <span>🛡 ${escHtml(t('journal.legendGuarded'))}</span>
              <span>○ ${escHtml(t('journal.legendEmpty'))}</span>
            </div>
          </div>
          <div class="dmx-cal-strip">${calCells.join('')}</div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockAbPlayer}" class="${DOMIXI_CSS_CLASSES.cardAbPlayer}">
          <h3>${escHtml(t('journal.abTitle'))}</h3>
          ${abContent}
        </section>

        <section class="dmx-card-surface">
          <h3>${escHtml(t('home.recentTitle'))}</h3>
          <div id="${DOMIXI_UI_IDS.listJournalSessions}" class="${DOMIXI_CSS_CLASSES.journalList}">
            ${listHtml}
          </div>
        </section>
      </div>
    `;
  }

  static renderGardenPage({ t, treeGame, todayLocalDate }) {
    const progress = treeGame.progress;
    const guardedToday = treeGame.isGuardedDate(todayLocalDate);
    const reachedIdx = TREE_STAGES.findIndex((s) => s.key === progress.stageKey);
    const recap = treeGame.getWeeklyRecap(todayLocalDate);

    const stagesHtml = TREE_STAGES.map(
      (s, i) => `
        <div class="dmx-tree-stage__step ${i <= reachedIdx ? 'is-reached' : ''}">
          <span class="dmx-tree-stage__dot"></span>
          <span>${escHtml(t(`garden.${s.key}`))}</span>
        </div>
      `,
    ).join('');

    return `
      <div id="${DOMIXI_UI_IDS.pageGarden}" class="${DOMIXI_CSS_CLASSES.pageGarden}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('garden.pageTitle'))}</h2>
          <p>${escHtml(t('garden.pageSubtitle'))}</p>
        </div>

        <div class="dmx-garden-grid">
          <section id="${DOMIXI_UI_IDS.blockTreeMinigame}" class="${DOMIXI_CSS_CLASSES.cardGarden}">
            <div class="dmx-card-head">
              <h3>${escHtml(treeGame.treeName)}</h3>
              <span class="dmx-shield-pill">🛡 ${treeGame.guardShields}/3</span>
            </div>

            <div id="${DOMIXI_UI_IDS.visualBotanicalTree}" class="${DOMIXI_CSS_CLASSES.botanicalTree}">
              ${renderBotanicalTreeSvg({ stageKey: progress.stageKey, guarded: guardedToday, size: 196 })}
            </div>

            <div id="${DOMIXI_UI_IDS.visualTreeStage}" class="${DOMIXI_CSS_CLASSES.treeStage}">
              ${stagesHtml}
            </div>

            <div id="${DOMIXI_UI_IDS.metricStreakCount}" class="${DOMIXI_CSS_CLASSES.streakCounter}">
              ${progress.streakDays} <span style="font-size:15px;font-weight:600;">${escHtml(t('studio.streakLabel'))}</span>
            </div>

            <label class="dmx-tree-rename-row">
              <span>${escHtml(t('garden.renameLabel'))}</span>
              <input id="${DOMIXI_UI_IDS.inputTreeName}" class="${DOMIXI_CSS_CLASSES.treeNameInput}" type="text" maxlength="32" value="${escHtml(treeGame.treeName)}" placeholder="${escHtml(t('garden.renamePlaceholder'))}" />
            </label>
          </section>

          <div class="dmx-garden-side">
            <section id="${DOMIXI_UI_IDS.blockTreeGuard}" class="${DOMIXI_CSS_CLASSES.cardTreeGuard}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('garden.guardTitle'))}</h3>
                <span class="dmx-shield-pill">🛡 ${treeGame.guardShields} / 3</span>
              </div>
              <p class="dmx-card-note">${escHtml(t('garden.guardRule'))}</p>
              <button type="button" id="${DOMIXI_UI_IDS.btnRestToday}" class="${DOMIXI_CSS_CLASSES.btnRestToday}">
                ${escHtml(guardedToday ? t('garden.restedBadge') : t('garden.restToday'))}
              </button>
            </section>

            <section id="${DOMIXI_UI_IDS.blockWeeklyRecap}" class="${DOMIXI_CSS_CLASSES.cardWeeklyRecap}">
              <h3>${escHtml(t('garden.weeklyRecapTitle'))}</h3>
              <div class="dmx-recap-metrics">
                <div class="dmx-recap-cell">
                  <span>${escHtml(t('garden.weeklySessions'))}</span>
                  <strong>${recap.sessionsCount}</strong>
                </div>
                <div class="dmx-recap-cell">
                  <span>${escHtml(t('garden.weeklyGuarded'))}</span>
                  <strong>${recap.guardedDaysCount}</strong>
                </div>
              </div>
              <p class="dmx-card-note">${escHtml(t('garden.weeklyNote'))}</p>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  static renderInsightPage({
    t,
    insightCards,
    latestPayload,
    latestAdvisory,
    techExpanded,
    consent = null,
    latestStudyResult = null,
    studySummary = null,
  }) {
    const cardsHtml = insightCards
      .map(
        (c) => `
          <article class="dmx-insight-card">
            <span class="dmx-source-pill dmx-source-pill--${escHtml(c.sourceTag)}">${escHtml(t(c.sourceKey))}</span>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.observation'))}</strong>
              <p>${escHtml(c.observation)}</p>
            </div>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.context'))}</strong>
              <p>${escHtml(c.context)}</p>
            </div>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.nextAction'))}</strong>
              <p>${escHtml(c.nextAction)}</p>
            </div>
          </article>
        `,
      )
      .join('');

    const p = latestPayload;
    return `
      <div id="${DOMIXI_UI_IDS.pageInsight}" class="${DOMIXI_CSS_CLASSES.pageInsight}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('insight.title'))}</h2>
          <p>${escHtml(t('insight.subtitle'))}</p>
        </div>

        <div id="${DOMIXI_UI_IDS.badgeNonDiagnostic}" class="${DOMIXI_CSS_CLASSES.advisoryDisclaimer}">
          ⚠ ${escHtml(t('studio.screeningDisclaimer'))}
        </div>

        <section id="${DOMIXI_UI_IDS.blockInsightCards}" class="${DOMIXI_CSS_CLASSES.insightGrid}">
          ${cardsHtml}
        </section>

        <section id="${DOMIXI_UI_IDS.blockEdgeFeatures}" class="${DOMIXI_CSS_CLASSES.cardFeatures}">
          <button type="button" id="${DOMIXI_UI_IDS.ctrlTechMetricsToggle}" class="${DOMIXI_CSS_CLASSES.accordionToggle}" aria-expanded="${techExpanded ? 'true' : 'false'}">
            <span>${techExpanded ? '▾' : '▸'} ${escHtml(t('insight.techToggle'))}</span>
          </button>
          <div id="${DOMIXI_UI_IDS.listFeatureMetrics}" class="${DOMIXI_CSS_CLASSES.featureGrid} ${techExpanded ? '' : 'is-collapsed'}">
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featPitch'))}</div><strong>${p ? `${p.features.pitchF0Hz} Hz` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featJitter'))}</div><strong>${p ? `${p.features.jitterPercent} %` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featShimmer'))}</div><strong>${p ? `${p.features.shimmerPercent} %` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featMfcc'))}</div><strong>${p ? `${p.features.mfccMean.length}-dim` : '13-dim'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featSnr'))}</div><strong>${p ? `${p.audioMetrics.snrDb} dB` : '--'}</strong></div>
          </div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockResearchSandbox}" class="${DOMIXI_CSS_CLASSES.cardResearchSandbox}">
          <div class="dmx-research-badge">${escHtml(t('insight.researchBadge'))}</div>
          <h3>${escHtml(t('insight.researchTitle'))}</h3>
          <p class="dmx-card-note">${escHtml(t('insight.researchDesc'))}</p>
          <div id="${DOMIXI_UI_IDS.blockAiScreening}" class="${DOMIXI_CSS_CLASSES.cardScreening}">
            <div style="font-weight:700;margin-bottom:8px;">
              ${latestAdvisory ? escHtml(t(latestAdvisory.signalCode)) : escHtml(t('studio.screeningPlaceholder'))}
            </div>
            ${
              latestAdvisory
                ? `<div class="dmx-mini-muted" style="margin-bottom:8px;">Confidence: ${Math.round((latestAdvisory.confidence ?? 0) * 100)}% · isMedicalDiagnosis: false</div>`
                : ''
            }
            ${
              consent?.researchOptIn || latestStudyResult || studySummary
                ? `<div class="dmx-mini-muted" style="margin-bottom:10px;color:var(--dmx-color-garden-sage);font-weight:600;">
                    ${escHtml(latestStudyResult ? t(`study.${latestStudyResult.status}`) : t('study.optInActive'))}
                    ${studySummary ? ` · ${escHtml(t('study.summaryCount'))}: ${Number(studySummary.totalRecords ?? 0)} (isMedicalDiagnosis: false)` : ''}
                  </div>`
                : ''
            }
            <button type="button" id="${DOMIXI_UI_IDS.btnRunScreening}" class="${DOMIXI_CSS_CLASSES.btnSecondary}">
              ${escHtml(t('studio.runScreening'))}
            </button>
          </div>
        </section>
      </div>
    `;
  }

  static renderProfilePage({ t, appMode, consent, isOfflineSim, syncRepo, exportNotice, showHardDeleteModal }) {
    const syncRows = syncRepo.entries
      .map(
        (e) => `
          <div class="dmx-sync-row">
            <code>${escHtml(e.payload.idempotencyKey.slice(0, 18))}…</code>
            <span>${escHtml(t(e.status === 'synced' ? 'studio.syncStatusSynced' : 'studio.syncStatusQueued'))}</span>
          </div>
        `,
      )
      .join('');

    return `
      <div id="${DOMIXI_UI_IDS.pageProfile}" class="${DOMIXI_CSS_CLASSES.pageProfile}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('profile.title'))}</h2>
          <p>${escHtml(t('profile.subtitle'))}</p>
        </div>

        <div class="dmx-profile-grid">
          <section id="${DOMIXI_UI_IDS.blockModeSwitcher}" class="${DOMIXI_CSS_CLASSES.cardModeSwitcher}">
            <h3>${escHtml(t('mode.title'))}</h3>
            <p class="dmx-card-note">${escHtml(t('mode.desc'))}</p>
            <div class="dmx-mode-btns">
              <button type="button" class="dmx-mode-btn ${appMode === 'demo' ? 'is-active' : ''}" data-app-mode="demo">
                ${escHtml(t('mode.demoBtn'))}
              </button>
              <button type="button" class="dmx-mode-btn ${appMode === 'personal' ? 'is-active' : ''}" data-app-mode="personal">
                ${escHtml(t('mode.personalBtn'))}
              </button>
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockConsentCenter}" class="${DOMIXI_CSS_CLASSES.cardConsent}">
            <h3>${escHtml(t('privacy.consentTitle'))}</h3>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="localReplay" ${consent.localReplay ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentLocalReplay'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentLocalReplayDesc'))}</div>
              </div>
            </label>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="edgeSync" ${consent.edgeSync ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentEdgeSync'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentEdgeSyncDesc'))}</div>
              </div>
            </label>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="researchOptIn" ${consent.researchOptIn ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentResearch'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentResearchDesc'))}</div>
              </div>
            </label>
          </section>

          <section id="${DOMIXI_UI_IDS.blockSyncQueue}" class="${DOMIXI_CSS_CLASSES.cardSyncQueue}">
            <h3>${escHtml(t('studio.syncQueueTitle'))}</h3>
            <div class="dmx-sync-actions">
              <button type="button" id="${DOMIXI_UI_IDS.ctrlOfflineSim}" class="${DOMIXI_CSS_CLASSES.btnOfflineToggle}">
                ${escHtml(isOfflineSim ? t('profile.simOnline') : t('profile.simOffline'))}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnFlushSync}" class="${DOMIXI_CSS_CLASSES.btnFlushSync}">
                ${escHtml(t('profile.flushSync'))}
              </button>
            </div>
            <div id="${DOMIXI_UI_IDS.listSyncItems}" class="${DOMIXI_CSS_CLASSES.syncList}">
              ${syncRows || '<div class="dmx-sync-row"><span>schemaVersion: 1.0.0 · rawAudio: 0 bytes</span><span>Ready</span></div>'}
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockDataControls}" class="${DOMIXI_CSS_CLASSES.cardDataControls}">
            <h3>${escHtml(t('profile.dataTitle'))}</h3>
            <div class="dmx-data-btns">
              <button type="button" id="${DOMIXI_UI_IDS.btnExportData}" class="${DOMIXI_CSS_CLASSES.btnExportData}">
                ${escHtml(t('profile.exportBtn'))}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnHardDelete}" class="${DOMIXI_CSS_CLASSES.btnHardDelete}">
                ${escHtml(t('profile.deleteBtn'))}
              </button>
            </div>
            <button type="button" class="dmx-profile-signout" data-profile-signout>
              ${escHtml(t('studio.signOut'))}
            </button>
            ${exportNotice ? `<p class="dmx-card-note" style="margin-top:10px;color:var(--dmx-color-garden-sage);font-weight:600;">${escHtml(exportNotice)}</p>` : ''}
          </section>
        </div>

        <div id="${DOMIXI_UI_IDS.modalHardDelete}" class="${DOMIXI_CSS_CLASSES.modalDelete} ${showHardDeleteModal ? 'is-open' : ''}" role="dialog" aria-modal="true">
          <div class="dmx-modal-delete__card">
            <h3>${escHtml(t('profile.deleteModalTitle'))}</h3>
            <p>${escHtml(t('profile.deleteModalDesc'))}</p>
            <div class="dmx-modal-delete__actions">
              <button type="button" class="dmx-btn-ghost" data-cancel-delete>${escHtml(t('profile.deleteModalCancel'))}</button>
              <button type="button" class="dmx-btn-hard-delete" data-confirm-delete>${escHtml(t('profile.deleteModalConfirm'))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

// ---- presentation/app_view.mjs ----
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderVoiceRingsSvg(compact = false) {
  const size = compact ? 240 : 540;
  const cx = size * 0.52;
  const cy = size * 0.46;
  const scale = size / 676;
  const rings = [270, 328, 386, 444, 502, 560, 618, 676]
    .map(
      (d) =>
        `<circle cx="${cx}" cy="${cy}" r="${(d * scale) / 2}" fill="none" stroke="#5C4045" stroke-width="0.9" />`,
    )
    .join('');
  return `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      ${rings}
      <circle cx="${cx}" cy="${cy}" r="${106 * scale}" fill="#EB9C82" />
      <circle cx="${cx + 24 * scale}" cy="${cy - 19 * scale}" r="${60 * scale}" fill="#F2B59E" />
      <circle cx="${cx - 143 * scale}" cy="${cy - 63 * scale}" r="${4 * scale}" fill="#FFE3C7" />
      <circle cx="${cx + 95 * scale}" cy="${cy - 116 * scale}" r="${3 * scale}" fill="#FFE3C7" />
    </svg>
  `;
}

function getTodayLocalDate() {
  const now = new Date();
  const offsetMin = -now.getTimezoneOffset();
  return new Date(now.getTime() + offsetMin * 60000).toISOString().slice(0, 10);
}
class DomixiWebApp {
  constructor({ rootEl = null, storage = null, replayStore = null } = {}) {
    this.rootEl = rootEl;
    this.locale = new LocaleController(undefined, storage);
    this.auth = new AuthController();
    this.syncRepo = new OfflineVoiceSyncRepository();
    this.replayStore = replayStore || new IndexedDbAudioReplayStore();
    this.journalRepo = new VoiceJournalRepository(this.replayStore);
    this.audioGuard = new AudioGuardEvaluator();
    this.extractor = new WebDspEdgeFeatureExtractor();
    this.micGateway = new BrowserMicRecorderGateway();
    this.insightPresenter = new VoiceInsightPresenter();

    this.treeGames = {
      demo: new TreeStreakGame(0, 'Cây Nhỏ'),
      personal: new TreeStreakGame(0, 'Cây Nhỏ'),
    };
    this.minigameRegistry = new MinigameRegistry();
    this.minigameRegistry.register(this.treeGames.demo);

    this.captureUseCase = new CaptureAndExtractVoiceUseCase({
      recorder: new SyntheticWebRecorderGateway(),
      extractor: this.extractor,
      syncRepository: this.syncRepo,
      minigameRegistry: this.minigameRegistry,
    });
    this.screeningGateway = new LocalAndApiScreeningGateway();
    this.langSlider = new DomixiLanguageSliderComponent(this.locale);

    // Navigation & UI state
    this.viewportMode = 'laptop'; // 'laptop' | 'iphone'
    this.activeRoute = 'home'; // 'home' | 'recorder' | 'journal' | 'garden' | 'insight' | 'profile'
    this.appMode = 'personal'; // 'demo' | 'personal'
    this.showPassword = false;
    this.taskId = 'daily_quest_v1';
    this.pendingTake = null; // { samples, sampleRateHz, wavBytes, guard }
    this.selfReportTags = [];
    this.consent = { localReplay: true, edgeSync: true, researchOptIn: false };
    this.isOfflineSim = false;
    this.techExpanded = false;
    this.showHardDeleteModal = false;
    this.recorderFeedback = '';
    this.exportNotice = '';
    this.selectedAId = null;
    this.selectedBId = null;
    this.latestPayload = null;
    this.latestAdvisory = null;
    this.latestStudyResult = null;
    this.studySummary = null;
    this.bufferWiped = false;
    this.formState = { displayName: '', email: '', password: '' };

    // Audio playback state
    this._audioEl = null;
    this._activeObjectUrl = null;
    this.playingId = null;
    this.playbackProgress = 0;

    this.locale.subscribe(() => this.render());
  }

  get activeTreeGame() {
    return this.treeGames[this.appMode];
  }

  async ensureDemoSeeded() {
    if (this.appMode === 'demo' && this.journalRepo.listSessions('demo').length === 0) {
      await DemoJournalSeeder.seedDemoMode({
        journalRepo: this.journalRepo,
        treeGame: this.treeGames.demo,
        subjectId: this.auth.session?.pseudonymousSubjectId || 'dmx_demo_0000000000000001',
      });
      const seeded = this.journalRepo.listSessions('demo');
      if (seeded[0]) {
        this.latestPayload = seeded[0].payload;
        this.bufferWiped = true;
      }
    }
  }

  async enterDemoMode() {
    this.appMode = 'demo';
    this.formState.password = '';
    this.showPassword = false;
    this.auth.setMode('signin');
    await this.auth.submit({ email: 'demo@domixi.vn', password: 'password123' });
    await this.ensureDemoSeeded();
    this.activeRoute = 'home';
    this.render();
  }

  _stopAudioPlayback() {
    try {
      if (this._audioEl) {
        this._audioEl.pause();
        this._audioEl = null;
      }
      if (this._activeObjectUrl && typeof URL !== 'undefined') {
        URL.revokeObjectURL(this._activeObjectUrl);
        this._activeObjectUrl = null;
      }
    } catch (_) {}
    this.playingId = null;
    this.playbackProgress = 0;
  }

  async _playWavBytes(id, wavBytes) {
    if (this.playingId === id) {
      this._stopAudioPlayback();
      this.render();
      return;
    }
    this._stopAudioPlayback();
    if (!wavBytes || typeof Blob === 'undefined' || typeof Audio === 'undefined') {
      this.playingId = id;
      this.playbackProgress = 0.5;
      this.render();
      return;
    }
    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    this._activeObjectUrl = url;
    const audio = new Audio(url);
    this._audioEl = audio;
    this.playingId = id;
    this.playbackProgress = 0.05;
    audio.addEventListener('timeupdate', () => {
      if (audio.duration > 0) {
        this.playbackProgress = audio.currentTime / audio.duration;
        this.render();
      }
    });
    audio.addEventListener('ended', () => {
      this._stopAudioPlayback();
      this.render();
    });
    try {
      await audio.play();
    } catch (_) {
      // Browser autoplay restriction fallback
    }
    this.render();
  }

  _stageRawBuffer(rawBuffer) {
    try {
      const guard = this.audioGuard.evaluate(rawBuffer);
      const samplesCopy = new Float32Array(rawBuffer.readSamples());
      const wavBytes = guard.checks.finiteOk
        ? WavCodec.encodePcmToWav(samplesCopy, rawBuffer.sampleRateHz)
        : null;
      this.pendingTake = {
        samples: samplesCopy,
        sampleRateHz: rawBuffer.sampleRateHz,
        wavBytes,
        guard,
      };
      this.recorderFeedback = '';
    } finally {
      rawBuffer.wipe();
    }
    this.bufferWiped = true;
  }

  async savePendingTake() {
    if (!this.pendingTake || this.pendingTake.guard.status === 'blocked') return;
    const session = this.auth.session;
    if (!session) return;

    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
    const nowIso = new Date().toISOString();
    const offsetMin = -new Date().getTimezoneOffset();
    const localDate = getTodayLocalDate();

    const rawBuf = new RawPcmBuffer(this.pendingTake.samples, this.pendingTake.sampleRateHz);
    try {
      const extRes = await this.extractor.extract({
        buffer: rawBuf,
        idempotencyKey,
        pseudonymousSubjectId: session.pseudonymousSubjectId,
        platform: 'web',
        recordedAtUtc: nowIso,
        clientTimezoneOffsetMinutes: offsetMin,
      });
      if (!extRes.ok) {
        this.recorderFeedback = this.locale.t('guard.summaryBlocked');
        return;
      }

      this.latestPayload = extRes.value;
      if (this.consent.edgeSync) {
        await this.syncRepo.enqueueAndSync(extRes.value, { isOnline: !this.isOfflineSim });
      }
      this.activeTreeGame.onValidRecordingCompleted({
        idempotencyKey,
        recordedAtUtc: nowIso,
        clientTimezoneOffsetMinutes: offsetMin,
      });

      const savedWav = this.consent.localReplay ? this.pendingTake.wavBytes : null;
      const savedTags = [...this.selfReportTags];
      const qcStatus = this.pendingTake.guard.status;
      await this.journalRepo.saveSession(
        this.appMode,
        {
          sessionId: `sess-${Date.now()}`,
          idempotencyKey,
          recordedAtUtc: nowIso,
          localDate,
          taskId: this.taskId,
          qcStatus,
          durationMs: this.pendingTake.guard.durationMs,
          snrDb: this.pendingTake.guard.snrDb,
          waveformPeaks: this.pendingTake.guard.waveformPeaks,
          selfReportTags: savedTags,
          payload: extRes.value,
          isDemo: this.appMode === 'demo',
        },
        savedWav,
      );

      this.latestAdvisory = await this.screeningGateway.screen(extRes.value, session.bearerToken);
      if (this.consent.researchOptIn === true && this.appMode !== 'demo' && qcStatus !== 'blocked') {
        try {
          const studyRecord = {
            schemaVersion: '1.0.0',
            idempotencyKey,
            pseudonymousSubjectId: session.pseudonymousSubjectId,
            researchOptIn: true,
            dataMode: 'personal',
            taskId: this.taskId,
            qcStatus,
            selfReportTags: savedTags,
            featurePayload: extRes.value,
            screeningSummary: {
              signalCode: this.latestAdvisory.signalCode,
              confidence: this.latestAdvisory.confidence ?? 0.5,
              analyzerVersions: this.latestAdvisory.analyzerVersions || {},
              isMedicalDiagnosis: false,
            },
          };
          this.latestStudyResult = await this.screeningGateway.submitStudyRecord(
            studyRecord,
            session.bearerToken,
          );
          const summary = await this.screeningGateway.fetchStudySummary(session.bearerToken);
          if (summary) this.studySummary = summary;
        } catch (_) {
          this.latestStudyResult = Object.freeze({
            status: 'queuedStudyLocal',
            idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
      }
      this.pendingTake = null;
      this.selfReportTags = [];
      this.recorderFeedback = this.locale.t('recorder.savedToast');
    } finally {
      rawBuf.wipe();
      this.bufferWiped = rawBuf.isWiped;
    }
  }

  renderAuthMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const isSignUp = this.auth.mode === 'signup';
    const isIphone = this.viewportMode === 'iphone';
    const errText = this.auth.errorKey ? t(this.auth.errorKey) : '';

    return `
      <main id="${DOMIXI_UI_IDS.screenAuth}" class="${DOMIXI_CSS_CLASSES.screenAuth} ${isIphone ? 'is-compact' : ''}">
        <section id="${DOMIXI_UI_IDS.blockHeroPanel}" class="${DOMIXI_CSS_CLASSES.heroPanel}">
          <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}">
            ${renderVoiceRingsSvg(isIphone)}
          </div>
          <div class="dmx-hero-panel__top">
            <h1 id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}">${t('brand.name')}</h1>
            ${isIphone ? this.langSlider.renderMarkup() : `<span id="${DOMIXI_UI_IDS.brandSanctuaryTag}" class="${DOMIXI_CSS_CLASSES.heroTag}">${t('hero.sanctuaryTag')}</span>`}
          </div>
          <div class="dmx-hero-panel__bottom">
            ${isIphone ? `<div id="${DOMIXI_UI_IDS.brandSanctuaryTag}" class="${DOMIXI_CSS_CLASSES.heroTag}" style="margin-bottom:8px;">${t('hero.sanctuaryTag')}</div>` : ''}
            <h2 id="${DOMIXI_UI_IDS.heroHeadline}" class="${DOMIXI_CSS_CLASSES.heroHeadline}">${t('hero.headline')}</h2>
            <p id="${DOMIXI_UI_IDS.heroSubtitle}" class="${DOMIXI_CSS_CLASSES.heroSubtitle}">${t('hero.subtitle')}</p>
          </div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockAuthPanel}" class="${DOMIXI_CSS_CLASSES.authPanel}">
          ${!isIphone ? `<div class="dmx-auth-panel__lang-corner">${this.langSlider.renderMarkup()}</div>` : ''}
          <form id="${DOMIXI_UI_IDS.formAuth}" class="${DOMIXI_CSS_CLASSES.authForm}" novalidate>
            <div id="${DOMIXI_UI_IDS.authEyebrow}" class="${DOMIXI_CSS_CLASSES.authEyebrow}">${t('auth.eyebrow')}</div>
            <h2 id="${DOMIXI_UI_IDS.authTitle}" class="${DOMIXI_CSS_CLASSES.authTitle}">${t(isSignUp ? 'auth.titleSignUp' : 'auth.titleSignIn')}</h2>
            <p id="${DOMIXI_UI_IDS.authSubtitle}" class="${DOMIXI_CSS_CLASSES.authSubtitle}">${t(isSignUp ? 'auth.subtitleSignUp' : 'auth.subtitleSignIn')}</p>

            <div id="${DOMIXI_UI_IDS.ctrlAuthTabs}" class="${DOMIXI_CSS_CLASSES.segmentedTabs}" role="tablist">
              <button type="button" id="${DOMIXI_UI_IDS.tabSignIn}" class="${DOMIXI_CSS_CLASSES.segmentedTabsTab} ${!isSignUp ? 'is-active' : ''}" data-auth-mode="signin">${t('auth.tabSignIn')}</button>
              <button type="button" id="${DOMIXI_UI_IDS.tabSignUp}" class="${DOMIXI_CSS_CLASSES.segmentedTabsTab} ${isSignUp ? 'is-active' : ''}" data-auth-mode="signup">${t('auth.tabSignUp')}</button>
            </div>

            <div id="${DOMIXI_UI_IDS.fieldDisplayName}" class="${DOMIXI_CSS_CLASSES.inputGroup}" style="${isSignUp ? '' : 'display:none;'}">
              <label for="${DOMIXI_UI_IDS.inputDisplayName}">${t('auth.displayNameLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputDisplayName}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'displayName' ? 'is-invalid' : ''}" type="text" autocomplete="name" aria-invalid="${this.auth.invalidField === 'displayName' ? 'true' : 'false'}" placeholder="${t('auth.displayNamePlaceholder')}" value="${escapeHtml(this.formState.displayName)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldEmail}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputEmail}">${t('auth.emailLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputEmail}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'email' ? 'is-invalid' : ''}" type="email" inputmode="email" autocomplete="email" aria-invalid="${this.auth.invalidField === 'email' ? 'true' : 'false'}" placeholder="${t('auth.emailPlaceholder')}" value="${escapeHtml(this.formState.email)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldPassword}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <div class="dmx-input-group__head">
                <label for="${DOMIXI_UI_IDS.inputPassword}">${t('auth.passwordLabel')}</label>
                <span class="dmx-field-hint">${t('auth.passwordHint')}</span>
              </div>
              <div class="dmx-input-password-wrap">
                <input id="${DOMIXI_UI_IDS.inputPassword}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'password' ? 'is-invalid' : ''}" type="${this.showPassword ? 'text' : 'password'}" autocomplete="${isSignUp ? 'new-password' : 'current-password'}" aria-invalid="${this.auth.invalidField === 'password' ? 'true' : 'false'}" placeholder="${t('auth.passwordPlaceholder')}" value="${escapeHtml(this.formState.password)}" />
                <button type="button" class="dmx-btn-pass-toggle" data-toggle-password aria-label="${t(this.showPassword ? 'auth.hidePassword' : 'auth.showPassword')}">
                  ${t(this.showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                </button>
              </div>
            </div>

            <div id="${DOMIXI_UI_IDS.alertAuthFeedback}" class="${DOMIXI_CSS_CLASSES.statusBanner}" role="alert">${errText}</div>

            <button type="submit" id="${DOMIXI_UI_IDS.btnAuthSubmit}" class="${DOMIXI_CSS_CLASSES.btnPrimary}">${t(isSignUp ? 'auth.submitSignUp' : 'auth.submitSignIn')}</button>

            <button type="button" id="${DOMIXI_UI_IDS.btnAuthSwitchMode}" class="${DOMIXI_CSS_CLASSES.btnLink}">
              ${t(isSignUp ? 'auth.switchToSignIn' : 'auth.switchToSignUp')}
            </button>

            <div class="dmx-auth-divider"><span>${t('auth.orDivider')}</span></div>

            <button type="button" id="${DOMIXI_UI_IDS.btnDemoEntry}" class="${DOMIXI_CSS_CLASSES.btnDemoEntry}">
              ${t('auth.demoEntry')}
            </button>
            <div class="dmx-auth-demo-hint">${t('auth.demoHint')}</div>

            <div id="${DOMIXI_UI_IDS.badgeEdgePrivacy}" class="${DOMIXI_CSS_CLASSES.privacyBadge}">
              ● ${t('privacy.edgeBadge')}
            </div>
          </form>
        </section>
      </main>
    `;
  }

  renderActivePageMarkup() {
    const t = (k) => this.locale.t(k);
    const todayLocalDate = getTodayLocalDate();
    const sessions = this.journalRepo.listSessions(this.appMode);
    const comparable = this.journalRepo.getComparableSessions(this.appMode, 'daily_quest_v1');

    if (this.activeRoute === 'recorder') {
      return DomixiPageViews.renderRecorderPage({
        t,
        taskId: this.taskId,
        isMicRecording: this.micGateway.isRecording,
        pendingTake: this.pendingTake,
        latestPayload: this.latestPayload,
        bufferWiped: this.bufferWiped,
        localReplayConsent: this.consent.localReplay,
        selfReportTags: this.selfReportTags,
        recorderFeedback: this.recorderFeedback,
        playingId: this.playingId,
        playbackProgress: this.playbackProgress,
        renderVoiceRingsSvg,
      });
    }
    if (this.activeRoute === 'journal') {
      return DomixiPageViews.renderJournalPage({
        t,
        sessions,
        comparableSessions: comparable,
        selectedAId: this.selectedAId,
        selectedBId: this.selectedBId,
        treeGame: this.activeTreeGame,
        todayLocalDate,
        playingId: this.playingId,
        playbackProgress: this.playbackProgress,
      });
    }
    if (this.activeRoute === 'garden') {
      return DomixiPageViews.renderGardenPage({
        t,
        treeGame: this.activeTreeGame,
        todayLocalDate,
      });
    }
    if (this.activeRoute === 'insight') {
      const cards = this.insightPresenter.buildCards({
        sessions,
        latestAdvisory: this.latestAdvisory,
        lang: this.locale.language,
      });
      return DomixiPageViews.renderInsightPage({
        t,
        insightCards: cards,
        latestPayload: this.latestPayload || sessions[0]?.payload || null,
        latestAdvisory: this.latestAdvisory,
        techExpanded: this.techExpanded,
        consent: this.consent,
        latestStudyResult: this.latestStudyResult,
        studySummary: this.studySummary,
      });
    }
    if (this.activeRoute === 'profile') {
      return DomixiPageViews.renderProfilePage({
        t,
        appMode: this.appMode,
        consent: this.consent,
        isOfflineSim: this.isOfflineSim,
        syncRepo: this.syncRepo,
        exportNotice: this.exportNotice,
        showHardDeleteModal: this.showHardDeleteModal,
      });
    }
    return DomixiPageViews.renderHomePage({
      t,
      displayName: this.auth.session?.displayName || '',
      sessions,
      treeGame: this.activeTreeGame,
      todayLocalDate,
      renderVoiceRingsSvg,
    });
  }

  renderStudioMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const session = this.auth.session;
    const isIphone = this.viewportMode === 'iphone';

    const sidebarItems = [
      ['home', DOMIXI_UI_IDS.navItemHome, 'nav.home', '⌂'],
      ['recorder', DOMIXI_UI_IDS.navItemRecorder, 'nav.recorder', '●'],
      ['journal', DOMIXI_UI_IDS.navItemJournal, 'nav.journal', '◷'],
      ['garden', DOMIXI_UI_IDS.navItemGarden, 'nav.garden', '✿'],
      ['insight', DOMIXI_UI_IDS.navItemInsight, 'nav.insight', '✦'],
      ['profile', DOMIXI_UI_IDS.navItemProfile, 'nav.profile', '◎'],
    ];

    const bottomItems = [
      ['home', 'nav.homeShort', '⌂', false],
      ['garden', 'nav.gardenShort', '✿', false],
      ['recorder', 'nav.recorderShort', '●', true],
      ['journal', 'nav.journalShort', '◷', false],
      ['insight', 'nav.insightShort', '✦', false],
    ];

    return `
      <main id="${DOMIXI_UI_IDS.screenStudio}" class="${DOMIXI_CSS_CLASSES.screenStudio} ${isIphone ? 'is-compact' : ''}">
        <aside id="${DOMIXI_UI_IDS.navSidebar}" class="${DOMIXI_CSS_CLASSES.navSidebar}" aria-label="Primary Navigation">
          <div class="dmx-nav-sidebar__brand">
            <span id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}" style="font-size:22px;letter-spacing:0.08em;">${t('brand.name')}</span>
            <span class="dmx-nav-sidebar__sub">VOICE GARDEN · v0.3</span>
          </div>
          <nav class="dmx-nav-sidebar__list">
            ${sidebarItems
              .map(
                ([route, id, labelKey, icon]) => `
                  <button type="button" id="${id}" class="${DOMIXI_CSS_CLASSES.navItem} ${this.activeRoute === route ? 'is-active' : ''}" data-nav-route="${route}">
                    <span class="dmx-nav-item__icon">${icon}</span>
                    <span>${t(labelKey)}</span>
                  </button>
                `,
              )
              .join('')}
          </nav>
        </aside>

        <div class="dmx-shell-main">
          <header id="${DOMIXI_UI_IDS.blockTopbar}" class="${DOMIXI_CSS_CLASSES.topbar}">
            <div class="dmx-topbar__group">
              ${isIphone ? `<span class="dmx-topbar__mobile-brand">${t('brand.name')}</span>` : ''}
              <span id="${DOMIXI_UI_IDS.badgeAppMode}" class="${DOMIXI_CSS_CLASSES.modePill} ${this.appMode === 'demo' ? 'is-demo' : 'is-personal'}">
                ${t(this.appMode === 'demo' ? 'mode.demoBadge' : 'mode.personalBadge')}
              </span>
              <span id="${DOMIXI_UI_IDS.badgeSubjectId}" class="${DOMIXI_CSS_CLASSES.subjectPill}">
                ${t('studio.subjectPrefix')} · ${escapeHtml(session?.pseudonymousSubjectId?.slice(0, 14) || 'dmx_preview')}…
              </span>
            </div>
            <div class="dmx-topbar__group">
              <span id="${DOMIXI_UI_IDS.badgeSyncStatus}" class="${DOMIXI_CSS_CLASSES.syncPill}">
                ● ${t(this.syncRepo.pendingCount === 0 ? 'studio.syncSynced' : 'studio.syncQueued')} · ${this.syncRepo.pendingCount}
              </span>
              ${this.langSlider.renderMarkup()}
              <button type="button" id="${DOMIXI_UI_IDS.btnProfileShortcut}" class="${DOMIXI_CSS_CLASSES.btnProfileShortcut}" data-nav-route="profile">
                ${t('nav.profileShort')}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnSignOut}" class="${DOMIXI_CSS_CLASSES.btnGhost}">${t('studio.signOut')}</button>
            </div>
          </header>

          <div class="dmx-page-body">
            ${this.renderActivePageMarkup()}
          </div>
        </div>

        <nav id="${DOMIXI_UI_IDS.navBottom}" class="${DOMIXI_CSS_CLASSES.navBottom}" aria-label="Mobile Navigation">
          ${bottomItems
            .map(
              ([route, labelKey, icon, isCenter]) => `
                <button type="button" class="dmx-nav-bottom__tab ${this.activeRoute === route ? 'is-active' : ''} ${isCenter ? 'is-center-record' : ''}" data-nav-route="${route}">
                  <span class="dmx-nav-bottom__icon">${icon}</span>
                  <span>${t(labelKey)}</span>
                </button>
              `,
            )
            .join('')}
        </nav>
      </main>
    `;
  }

  renderShellMarkup() {
    const body = this.auth.session ? this.renderStudioMarkup() : this.renderAuthMarkup();
    return `
      <div id="${DOMIXI_UI_IDS.appRoot}" class="${DOMIXI_CSS_CLASSES.appShell}">
        <div class="dmx-preview-bar">
          <span>D.O.M.I.X.I Responsive Preview:</span>
          <button type="button" data-viewport="laptop" class="${this.viewportMode === 'laptop' ? 'is-active' : ''}">Laptop (1440px)</button>
          <button type="button" data-viewport="iphone" class="${this.viewportMode === 'iphone' ? 'is-active' : ''}">iPhone (393px)</button>
        </div>
        <div class="dmx-viewport-stage ${this.viewportMode === 'iphone' ? 'is-iphone' : ''}">
          ${body}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.rootEl) return;
    this.rootEl.innerHTML = this.renderShellMarkup();
    this._bindEvents();
  }

  _bindEvents() {
    this.langSlider.bindEvents(this.rootEl);

    this.rootEl.querySelectorAll('[data-viewport]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewportMode = btn.getAttribute('data-viewport');
        this.render();
      });
    });

    if (!this.auth.session) {
      this.rootEl.querySelectorAll('[data-auth-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.auth.setMode(btn.getAttribute('data-auth-mode'));
          this.render();
        });
      });

      const nameEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputDisplayName}`);
      const emailEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputEmail}`);
      const passEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputPassword}`);
      const clearLiveError = (field, el) => {
        if (this.auth.invalidField === field) {
          this.auth.clearError(field);
          el?.classList.remove('is-invalid');
          el?.setAttribute('aria-invalid', 'false');
          const alertEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.alertAuthFeedback}`);
          if (alertEl) alertEl.textContent = '';
        }
      };
      nameEl?.addEventListener('input', (e) => {
        this.formState.displayName = e.target.value;
        clearLiveError('displayName', nameEl);
      });
      emailEl?.addEventListener('input', (e) => {
        this.formState.email = e.target.value;
        clearLiveError('email', emailEl);
      });
      passEl?.addEventListener('input', (e) => {
        this.formState.password = e.target.value;
        clearLiveError('password', passEl);
      });

      this.rootEl.querySelector('[data-toggle-password]')?.addEventListener('click', () => {
        this.showPassword = !this.showPassword;
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnAuthSwitchMode}`)?.addEventListener('click', () => {
        this.auth.toggleMode();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnDemoEntry}`)?.addEventListener('click', async () => {
        await this.enterDemoMode();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.formAuth}`)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.auth.submit(this.formState);
        if (this.auth.session) {
          this.appMode = 'personal';
          this.activeRoute = 'home';
          this.formState.password = '';
          this.showPassword = false;
          this.pendingTake = null;
          this.latestPayload = null;
          this.latestAdvisory = null;
        }
        this.render();
      });
      return;
    }

    // Navigation
    this.rootEl.querySelectorAll('[data-nav-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._stopAudioPlayback();
        this.activeRoute = btn.getAttribute('data-nav-route');
        this.render();
      });
    });

    const handleSignOut = async () => {
      this._stopAudioPlayback();
      await this.auth.signOut();
      this.formState.password = '';
      this.showPassword = false;
      this.activeRoute = 'home';
      this.render();
    };
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSignOut}`)?.addEventListener('click', handleSignOut);
    this.rootEl.querySelector('[data-profile-signout]')?.addEventListener('click', handleSignOut);

    // Home actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnStartQuest}`)?.addEventListener('click', () => {
      this.activeRoute = 'recorder';
      this.taskId = 'daily_quest_v1';
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRestTodayHome}`)?.addEventListener('click', () => {
      this.activeTreeGame.activateRestToday(getTodayLocalDate());
      this.render();
    });

    // Recorder actions
    this.rootEl.querySelectorAll('[data-task-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.taskId = btn.getAttribute('data-task-id');
        this.render();
      });
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlRecordToggle}`)?.addEventListener('click', async () => {
      if (this.micGateway.isRecording) {
        const stopRes = await this.micGateway.stop();
        if (stopRes.ok) {
          this._stageRawBuffer(stopRes.value);
        } else {
          this.recorderFeedback = this.locale.t(stopRes.failure.messageKey);
        }
      } else {
        const startRes = await this.micGateway.start();
        if (!startRes.ok) {
          this.recorderFeedback = this.locale.t(startRes.failure.messageKey);
        }
      }
      this.render();
    });

    this.rootEl.querySelector('[data-wav-input]')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const arrBuf = await file.arrayBuffer();
      const decoded = WavCodec.decodeWavBuffer(arrBuf);
      if (!decoded.ok) {
        this.recorderFeedback = this.locale.t(decoded.failure.messageKey);
      } else {
        this._stageRawBuffer(new RawPcmBuffer(decoded.value.samples, decoded.value.sampleRateHz));
      }
      this.render();
    });

    this.rootEl.querySelectorAll('[data-demo-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-demo-preset');
        const buf = BrowserMicRecorderGateway.generateSyntheticSample(
          preset === 'noisy'
            ? { fundamentalHz: 158, durationMs: 2600, noiseLevel: 0.14 }
            : { fundamentalHz: 190, durationMs: 3100, noiseLevel: 0.004 },
        );
        this._stageRawBuffer(buf);
        this.render();
      });
    });

    this.rootEl.querySelector('[data-play-preview]')?.addEventListener('click', async () => {
      if (this.pendingTake?.wavBytes) {
        await this._playWavBytes('__preview__', this.pendingTake.wavBytes);
      }
    });

    this.rootEl.querySelectorAll('[data-symptom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-symptom');
        if (this.selfReportTags.includes(code)) {
          this.selfReportTags = this.selfReportTags.filter((c) => c !== code);
        } else {
          this.selfReportTags = [...this.selfReportTags, code];
        }
        this.render();
      });
    });

    this.rootEl.querySelector('[data-local-replay-consent]')?.addEventListener('change', (e) => {
      this.consent.localReplay = Boolean(e.target.checked);
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSaveRecording}`)?.addEventListener('click', async () => {
      this._stopAudioPlayback();
      await this.savePendingTake();
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRerecord}`)?.addEventListener('click', () => {
      this._stopAudioPlayback();
      this.pendingTake = null;
      this.recorderFeedback = '';
      this.render();
    });

    // Journal & A/B Replay actions
    this.rootEl.querySelectorAll('[data-ab-select]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        if (sel.getAttribute('data-ab-select') === 'A') this.selectedAId = e.target.value;
        else this.selectedBId = e.target.value;
        this.render();
      });
    });

    this.rootEl.querySelector('[data-ab-toggle]')?.addEventListener('click', async () => {
      const comparable = this.journalRepo.getComparableSessions(this.appMode, 'daily_quest_v1');
      if (comparable.length < 2) return;
      const aId = this.selectedAId || comparable[0].sessionId;
      const bId = this.selectedBId || comparable[1].sessionId;
      const nextId = this.playingId === aId ? bId : aId;
      const wav = await this.journalRepo.getLocalAudioWav(this.appMode, nextId);
      if (wav) await this._playWavBytes(nextId, wav);
    });

    this.rootEl.querySelectorAll('[data-play-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.getAttribute('data-play-session');
        const wav = await this.journalRepo.getLocalAudioWav(this.appMode, sid);
        if (wav) await this._playWavBytes(sid, wav);
      });
    });

    this.rootEl.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this._stopAudioPlayback();
        await this.journalRepo.deleteSession(this.appMode, btn.getAttribute('data-delete-session'));
        this.render();
      });
    });

    // Garden & Tree Guard actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRestToday}`)?.addEventListener('click', () => {
      this.activeTreeGame.activateRestToday(getTodayLocalDate());
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputTreeName}`)?.addEventListener('change', (e) => {
      this.activeTreeGame.renameTree(e.target.value);
      this.render();
    });

    // Insight actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlTechMetricsToggle}`)?.addEventListener('click', () => {
      this.techExpanded = !this.techExpanded;
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRunScreening}`)?.addEventListener('click', async () => {
      const targetPayload = this.latestPayload || this.journalRepo.listSessions(this.appMode)[0]?.payload;
      if (!targetPayload) return;
      this.latestAdvisory = await this.screeningGateway.screen(targetPayload, this.auth.session.bearerToken);
      this.render();
    });

    // Profile & Privacy actions
    this.rootEl.querySelectorAll('[data-app-mode]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this._stopAudioPlayback();
        this.appMode = btn.getAttribute('data-app-mode');
        this.pendingTake = null;
        if (this.appMode === 'demo') await this.ensureDemoSeeded();
        this.render();
      });
    });

    this.rootEl.querySelectorAll('[data-consent-key]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const key = cb.getAttribute('data-consent-key');
        this.consent[key] = Boolean(e.target.checked);
      });
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlOfflineSim}`)?.addEventListener('click', () => {
      this.isOfflineSim = !this.isOfflineSim;
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnFlushSync}`)?.addEventListener('click', async () => {
      this.isOfflineSim = false;
      await this.syncRepo.flushOfflineQueue();
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnExportData}`)?.addEventListener('click', () => {
      const bundle = this.journalRepo.exportBundle(
        this.appMode,
        this.auth.session.pseudonymousSubjectId,
        this.activeTreeGame.progress,
      );
      if (typeof Blob !== 'undefined' && typeof document !== 'undefined') {
        try {
          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `domixi_journal_${this.appMode}_${getTodayLocalDate()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        } catch (_) {}
      }
      this.exportNotice = this.locale.t('profile.exportedNotice');
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnHardDelete}`)?.addEventListener('click', () => {
      this.showHardDeleteModal = true;
      this.render();
    });
    this.rootEl.querySelector('[data-cancel-delete]')?.addEventListener('click', () => {
      this.showHardDeleteModal = false;
      this.render();
    });
    this.rootEl.querySelector('[data-confirm-delete]')?.addEventListener('click', async () => {
      this._stopAudioPlayback();
      await this.journalRepo.hardDeleteAll(this.appMode);
      this.activeTreeGame.reset();
      this.pendingTake = null;
      this.latestPayload = null;
      this.latestAdvisory = null;
      this.latestStudyResult = null;
      this.studySummary = null;
      this.showHardDeleteModal = false;
      this.render();
    });
  }
}
function mountDomixiWebApp() {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('app');
  if (!root) return null;
  const app = new DomixiWebApp({
    rootEl: root,
    storage: typeof window !== 'undefined' ? window.localStorage : null,
  });
  app.render();
  return app;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { window.__DOMIXI_APP__ = mountDomixiWebApp(); });
  } else {
    window.__DOMIXI_APP__ = mountDomixiWebApp();
  }
}
})();
