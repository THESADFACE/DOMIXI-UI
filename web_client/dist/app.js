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
 * `docs/contracts/ui_block_registry.json` and `flutter_client/lib/core/registry/domixi_ui_ids.dart`.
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
  badgeEdgePrivacy: 'domixi-badge-edge-privacy',
  alertAuthFeedback: 'domixi-alert-auth-feedback',

  blockTopbar: 'domixi-block-topbar',
  badgeSubjectId: 'domixi-badge-subject-id',
  badgeSyncStatus: 'domixi-badge-sync-status',
  btnSignOut: 'domixi-btn-signout',

  blockVoiceRecorder: 'domixi-block-voice-recorder',
  ctrlRecordToggle: 'domixi-ctrl-record-toggle',
  meterAudioMetrics: 'domixi-meter-audio-metrics',
  badgeBufferHygiene: 'domixi-badge-buffer-hygiene',

  blockEdgeFeatures: 'domixi-block-edge-features',
  listFeatureMetrics: 'domixi-list-feature-metrics',

  blockAiScreening: 'domixi-block-ai-screening',
  btnRunScreening: 'domixi-btn-run-screening',
  badgeNonDiagnostic: 'domixi-badge-non-diagnostic',

  blockTreeMinigame: 'domixi-block-tree-minigame',
  visualTreeStage: 'domixi-visual-tree-stage',
  metricStreakCount: 'domixi-metric-streak-count',

  blockSyncQueue: 'domixi-block-sync-queue',
  listSyncItems: 'domixi-list-sync-items',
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
  privacyBadge: 'dmx-privacy-badge',
  statusBanner: 'dmx-status-banner',
  topbar: 'dmx-topbar',
  subjectPill: 'dmx-subject-pill',
  syncPill: 'dmx-sync-pill',
  btnGhost: 'dmx-btn-ghost',
  cardRecorder: 'dmx-card-recorder',
  btnRecord: 'dmx-btn-record',
  audioMetrics: 'dmx-audio-metrics',
  hygienePill: 'dmx-hygiene-pill',
  cardFeatures: 'dmx-card-features',
  featureGrid: 'dmx-feature-grid',
  cardScreening: 'dmx-card-screening',
  btnSecondary: 'dmx-btn-secondary',
  advisoryDisclaimer: 'dmx-advisory-disclaimer',
  cardGarden: 'dmx-card-garden',
  treeStage: 'dmx-tree-stage',
  streakCounter: 'dmx-streak-counter',
  cardSyncQueue: 'dmx-card-sync-queue',
  syncList: 'dmx-sync-list',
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
      'brand.name': 'domixi.',
      'lang.vi': 'VI',
      'lang.en': 'EN',
      'lang.ariaLabel': 'Chuyển đổi ngôn ngữ Tiếng Việt / Tiếng Anh',
      'hero.sanctuaryTag': 'KHÔNG GIAN CÁ NHÂN',
      'hero.headline': 'Một góc nhỏ\nđể lắng nghe mình.',
      'hero.subtitle': 'Ghi lại giọng nói. Hiểu mình hơn mỗi ngày.',
      'auth.eyebrow': '•  TÀI KHOẢN DOMIXI',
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
      'auth.errorInvalidEmail': 'Email chưa đúng định dạng.',
      'auth.errorWeakPassword': 'Mật khẩu cần tối thiểu 8 ký tự.',
      'auth.errorEmptyName': 'Vui lòng nhập tên hiển thị.',
      'privacy.edgeBadge': 'QUYỀN RIÊNG TƯ THIẾT BỊ BIÊN · KHÔNG GỬI ÂM THANH THÔ',
      'studio.subjectPrefix': 'ID ẩn danh',
      'studio.syncSynced': 'Đã đồng bộ',
      'studio.syncQueued': 'Chờ đồng bộ',
      'studio.signOut': 'Đăng xuất',
      'studio.recorderTitle': 'Ghi âm giọng nói',
      'studio.recorderHint': 'Đọc một câu ngắn trong 5–10 giây. Đặc trưng được trích xuất ngay trên thiết bị của bạn.',
      'studio.recordStart': '●  Bắt đầu ghi âm (trích xuất biên)',
      'studio.recordStop': 'Đang trích xuất đặc trưng...',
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
      'studio.runScreening': 'Chạy sàng lọc',
      'studio.gardenTitle': 'Khu vườn giọng nói',
      'studio.streakLabel': 'ngày liên tiếp',
      'studio.syncQueueTitle': 'Hàng đợi đồng bộ ngoại tuyến',
      'studio.syncStatusSynced': 'Đã đồng bộ',
      'studio.syncStatusQueued': 'Đang chờ mạng',
      'garden.seed': 'Hạt giống',
      'garden.sprout': 'Mầm',
      'garden.sapling': 'Cây non',
      'garden.mature': 'Trưởng thành',
      'garden.blooming': 'Nở hoa',
      'screening.normal_variation': 'Biến thiên giọng bình thường',
      'screening.mild_vocal_fatigue_signal': 'Ghi nhận dấu hiệu mỏi giọng nhẹ (tham khảo)',
      'screening.noisy_environment_recheck': 'Môi trường nhiễu — nên thu lại ở nơi yên tĩnh',
    });
  }
}
class EnglishTranslationStrategy extends TranslationStrategy {
  constructor() {
    super('en', {
      'brand.name': 'domixi.',
      'lang.vi': 'VI',
      'lang.en': 'EN',
      'lang.ariaLabel': 'Switch language between Vietnamese and English',
      'hero.sanctuaryTag': 'PERSONAL SANCTUARY',
      'hero.headline': 'A quiet corner\nto listen within.',
      'hero.subtitle': 'Capture your voice. Understand yourself each day.',
      'auth.eyebrow': '•  DOMIXI ACCOUNT',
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
      'auth.switchToSignUp': 'New to Domixi? Sign Up',
      'auth.switchToSignIn': 'Already have an account? Sign In',
      'auth.errorInvalidEmail': 'Please enter a valid email address.',
      'auth.errorWeakPassword': 'Password must be at least 8 characters.',
      'auth.errorEmptyName': 'Please enter a display name.',
      'privacy.edgeBadge': 'EDGE-FIRST PRIVACY · NO RAW AUDIO UPLOADED',
      'studio.subjectPrefix': 'Anonymous ID',
      'studio.syncSynced': 'Synced',
      'studio.syncQueued': 'Queued',
      'studio.signOut': 'Sign out',
      'studio.recorderTitle': 'Voice recorder',
      'studio.recorderHint': 'Read a short sentence for 5–10 seconds. Features are extracted on your own device.',
      'studio.recordStart': '●  Start recording (edge extract)',
      'studio.recordStop': 'Extracting edge features...',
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
      'studio.runScreening': 'Run screening',
      'studio.gardenTitle': 'Voice garden',
      'studio.streakLabel': 'day streak',
      'studio.syncQueueTitle': 'Offline sync queue',
      'studio.syncStatusSynced': 'Synced',
      'studio.syncStatusQueued': 'Queued offline',
      'garden.seed': 'Seed',
      'garden.sprout': 'Sprout',
      'garden.sapling': 'Sapling',
      'garden.mature': 'Mature',
      'garden.blooming': 'Bloom',
      'screening.normal_variation': 'Normal voice variation',
      'screening.mild_vocal_fatigue_signal': 'Mild vocal fatigue signal (advisory only)',
      'screening.noisy_environment_recheck': 'Noisy environment — please re-record in a quieter spot',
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
  }

  setMode(mode) {
    this.mode = mode === 'signup' ? 'signup' : 'signin';
    this.errorKey = null;
  }

  toggleMode() {
    this.setMode(this.mode === 'signin' ? 'signup' : 'signin');
  }

  async submit({ displayName = '', email = '', password = '' }) {
    this.status = AsyncFlowStatus.LOADING;
    this.errorKey = null;

    const emailRes = EmailAddress.create(email);
    if (!emailRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = emailRes.failure.messageKey;
      return emailRes;
    }
    const passRes = PasswordValue.create(password);
    if (!passRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = passRes.failure.messageKey;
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
    }
    return res;
  }

  async signOut() {
    await this._repository.signOut();
    this.session = null;
    this.status = AsyncFlowStatus.IDLE;
    this.errorKey = null;
  }
}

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
class WebDspEdgeFeatureExtractor extends EdgeFeatureExtractor {
  get extractorVersion() {
    return '0.2.0';
  }

  async extract({
    buffer,
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
  }) {
    const samples = buffer.readSamples();
    const durationMs = buffer.durationMs;
    if (durationMs < 1000 || durationMs > 300000) {
      return Result.fail('INVALID_DURATION', 'audio.errorDuration');
    }

    let sumSq = 0;
    let noiseSq = 0;
    let zeroCrossings = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (!Number.isFinite(s)) {
        return Result.fail('NON_FINITE_PCM', 'audio.errorCorrupt');
      }
      sumSq += s * s;
      if (i > 0 && ((samples[i - 1] >= 0 && s < 0) || (samples[i - 1] < 0 && s >= 0))) {
        zeroCrossings++;
      }
      if (Math.abs(s) < 0.02) noiseSq += s * s;
    }

    const rms = Math.sqrt(sumSq / Math.max(1, samples.length));
    if (rms < 1e-4) {
      return Result.fail('SILENT_AUDIO', 'audio.errorSilence');
    }
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / Math.max(1, samples.length)));
    const snrDb = Math.max(-30, Math.min(120, 20 * Math.log10(rms / noiseRms)));
    const pitchF0Hz = Math.max(
      40,
      Math.min(1000, (zeroCrossings * buffer.sampleRateHz) / (2 * samples.length)),
    );

    const frameSize = 256;
    const frameCount = Math.max(1, Math.floor(samples.length / frameSize));
    const amps = [];
    for (let f = 0; f < frameCount; f++) {
      let acc = 0;
      const start = f * frameSize;
      const end = Math.min(samples.length, start + frameSize);
      for (let i = start; i < end; i++) acc += Math.abs(samples[i]);
      amps.push(acc / Math.max(1, end - start));
    }
    let diffSum = 0;
    for (let i = 1; i < amps.length; i++) diffSum += Math.abs(amps[i] - amps[i - 1]);
    const meanAmp = amps.reduce((a, b) => a + b, 0) / Math.max(1, amps.length);
    const shimmerPercent = Math.max(
      0,
      Math.min(100, ((diffSum / Math.max(1, amps.length - 1)) / Math.max(1e-5, meanAmp)) * 100),
    );
    const jitterPercent = Math.max(0, Math.min(100, shimmerPercent * 0.28));

    const mfccMean = Array.from({ length: 13 }, (_, idx) =>
      Number(((rms * 20 * Math.cos(idx * 0.45)) - idx * 0.7).toFixed(4)),
    );
    const mfccStd = Array.from({ length: 13 }, (_, idx) =>
      Number((0.4 + idx * 0.05 + shimmerPercent * 0.01).toFixed(4)),
    );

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
          snrDb: Number(snrDb.toFixed(2)),
        }),
        features: Object.freeze({
          mfccMean: Object.freeze(mfccMean),
          mfccStd: Object.freeze(mfccStd),
          pitchF0Hz: Number(pitchF0Hz.toFixed(2)),
          jitterPercent: Number(jitterPercent.toFixed(3)),
          shimmerPercent: Number(shimmerPercent.toFixed(3)),
        }),
      }),
    );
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
  constructor(initialStreak = 0) {
    super();
    this._processed = new Set();
    this._progress = Object.freeze({
      engineId: 'tree_streak_v1',
      streakDays: initialStreak,
      stageKey: TreeStreakGame.resolveStage(initialStreak),
      lastRecordedLocalDate: null,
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

  onValidRecordingCompleted({ idempotencyKey, recordedAtUtc, clientTimezoneOffsetMinutes }) {
    if (this._processed.has(idempotencyKey)) return this._progress;
    this._processed.add(idempotencyKey);

    const utcMs = Date.parse(recordedAtUtc);
    const localDateObj = new Date(utcMs + clientTimezoneOffsetMinutes * 60000);
    const localDate = localDateObj.toISOString().slice(0, 10);

    if (this._progress.lastRecordedLocalDate === localDate) {
      return this._progress;
    }
    const nextStreak = this._progress.streakDays + 1;
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: nextStreak,
      stageKey: TreeStreakGame.resolveStage(nextStreak),
      lastRecordedLocalDate: localDate,
    });
    return this._progress;
  }
}
class MinigameRegistry {
  constructor() {
    this._engines = new Map();
  }

  register(engine) {
    this._engines.set(engine.engineId, engine);
  }

  get(engineId) {
    return this._engines.get(engineId) ?? null;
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
class LocalAndApiScreeningGateway extends HealthScreeningGateway {
  constructor(apiBaseUrl = 'http://127.0.0.1:8080') {
    super();
    this._apiBaseUrl = apiBaseUrl;
  }

  async screen(payload, bearerToken) {
    if (typeof fetch === 'function') {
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
    let signalCode = 'screening.normal_variation';
    if (snr < 8) {
      signalCode = 'screening.noisy_environment_recheck';
    } else if (jitter > 2.5) {
      signalCode = 'screening.mild_vocal_fatigue_signal';
    }
    return Object.freeze({
      isMedicalDiagnosis: false,
      signalCode,
      confidence: 0.74,
      analyzerVersions: { edge_fallback: '0.2.0' },
    });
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

// ---- presentation/app_view.mjs ----
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderVoiceRingsSvg(compact = false) {
  const size = compact ? 300 : 540;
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
class DomixiWebApp {
  constructor({ rootEl = null, storage = null } = {}) {
    this.rootEl = rootEl;
    this.locale = new LocaleController(undefined, storage);
    this.auth = new AuthController();
    this.syncRepo = new OfflineVoiceSyncRepository();
    this.treeGame = new TreeStreakGame(0);
    this.minigameRegistry = new MinigameRegistry();
    this.minigameRegistry.register(this.treeGame);
    this.captureUseCase = new CaptureAndExtractVoiceUseCase({
      recorder: new SyntheticWebRecorderGateway(),
      extractor: new WebDspEdgeFeatureExtractor(),
      syncRepository: this.syncRepo,
      minigameRegistry: this.minigameRegistry,
    });
    this.screeningGateway = new LocalAndApiScreeningGateway();
    this.langSlider = new DomixiLanguageSliderComponent(this.locale);

    this.viewportMode = 'laptop'; // 'laptop' | 'iphone'
    this.latestPayload = null;
    this.latestAdvisory = null;
    this.bufferWiped = false;
    this.formState = { displayName: '', email: '', password: '' };

    this.locale.subscribe(() => this.render());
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
              <input id="${DOMIXI_UI_IDS.inputDisplayName}" class="${DOMIXI_CSS_CLASSES.input}" type="text" placeholder="${t('auth.displayNamePlaceholder')}" value="${escapeHtml(this.formState.displayName)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldEmail}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputEmail}">${t('auth.emailLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputEmail}" class="${DOMIXI_CSS_CLASSES.input}" type="email" placeholder="${t('auth.emailPlaceholder')}" value="${escapeHtml(this.formState.email)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldPassword}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputPassword}">${t('auth.passwordLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputPassword}" class="${DOMIXI_CSS_CLASSES.input}" type="password" placeholder="${t('auth.passwordPlaceholder')}" value="${escapeHtml(this.formState.password)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.alertAuthFeedback}" class="${DOMIXI_CSS_CLASSES.statusBanner}" role="alert">${errText}</div>

            <button type="submit" id="${DOMIXI_UI_IDS.btnAuthSubmit}" class="${DOMIXI_CSS_CLASSES.btnPrimary}">${t(isSignUp ? 'auth.submitSignUp' : 'auth.submitSignIn')}</button>

            <button type="button" id="${DOMIXI_UI_IDS.btnAuthSwitchMode}" class="${DOMIXI_CSS_CLASSES.btnLink}">
              ${t(isSignUp ? 'auth.switchToSignIn' : 'auth.switchToSignUp')}
            </button>

            <div id="${DOMIXI_UI_IDS.badgeEdgePrivacy}" class="${DOMIXI_CSS_CLASSES.privacyBadge}">
              ● ${t('privacy.edgeBadge')}
            </div>
          </form>
        </section>
      </main>
    `;
  }

  renderStudioMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const session = this.auth.session;
    const p = this.latestPayload;
    const progress = this.treeGame.progress;
    const reachedIdx = TREE_STAGES.findIndex((s) => s.key === progress.stageKey);

    const stagesHtml = TREE_STAGES.map(
      (s, i) => `
        <div class="dmx-tree-stage__step ${i <= reachedIdx ? 'is-reached' : ''}">
          <span class="dmx-tree-stage__dot"></span>
          <span>${t(`garden.${s.key}`)}</span>
        </div>
      `,
    ).join('');

    const syncRows = this.syncRepo.entries
      .map(
        (e) => `
          <div class="dmx-sync-row">
            <code>${escapeHtml(e.payload.idempotencyKey.slice(0, 18))}…</code>
            <span>${t(e.status === 'synced' ? 'studio.syncStatusSynced' : 'studio.syncStatusQueued')}</span>
          </div>
        `,
      )
      .join('');

    return `
      <main id="${DOMIXI_UI_IDS.screenStudio}" class="${DOMIXI_CSS_CLASSES.screenStudio}">
        <header id="${DOMIXI_UI_IDS.blockTopbar}" class="${DOMIXI_CSS_CLASSES.topbar}">
          <div class="dmx-topbar__group">
            <span id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}" style="font-size:24px;color:var(--dmx-color-brand-burgundy);">${t('brand.name')}</span>
            <span id="${DOMIXI_UI_IDS.badgeSubjectId}" class="${DOMIXI_CSS_CLASSES.subjectPill}">
              ${t('studio.subjectPrefix')} · ${escapeHtml(session?.pseudonymousSubjectId?.slice(0, 14) || 'dmx_preview')}…
            </span>
          </div>
          <div class="dmx-topbar__group">
            <span id="${DOMIXI_UI_IDS.badgeSyncStatus}" class="${DOMIXI_CSS_CLASSES.syncPill}">
              ● ${t(this.syncRepo.pendingCount === 0 ? 'studio.syncSynced' : 'studio.syncQueued')} · ${this.syncRepo.pendingCount}
            </span>
            ${this.langSlider.renderMarkup()}
            <button type="button" id="${DOMIXI_UI_IDS.btnSignOut}" class="${DOMIXI_CSS_CLASSES.btnGhost}">${t('studio.signOut')}</button>
          </div>
        </header>

        <div class="dmx-studio-grid">
          <section id="${DOMIXI_UI_IDS.blockVoiceRecorder}" class="${DOMIXI_CSS_CLASSES.cardRecorder}">
            <h2 style="margin:0;font-size:20px;">${t('studio.recorderTitle')}</h2>
            <p style="margin:0;font-size:13px;color:var(--dmx-color-text-on-dark-muted);">${t('studio.recorderHint')}</p>
            <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}" style="position:relative;height:220px;">
              ${renderVoiceRingsSvg(true)}
            </div>
            <div id="${DOMIXI_UI_IDS.meterAudioMetrics}" class="${DOMIXI_CSS_CLASSES.audioMetrics}">
              <div class="dmx-audio-metrics__cell">
                <div style="font-size:10px;opacity:0.8;">${t('studio.metricDuration')}</div>
                <div style="font-size:18px;font-weight:700;">${p ? `${(p.audioMetrics.durationMs / 1000).toFixed(1)}s` : '0.0s'}</div>
              </div>
              <div class="dmx-audio-metrics__cell">
                <div style="font-size:10px;opacity:0.8;">${t('studio.metricSnr')}</div>
                <div style="font-size:18px;font-weight:700;">${p ? `${p.audioMetrics.snrDb} dB` : '-- dB'}</div>
              </div>
            </div>
            <button type="button" id="${DOMIXI_UI_IDS.ctrlRecordToggle}" class="${DOMIXI_CSS_CLASSES.btnRecord}">${t('studio.recordStart')}</button>
            <div id="${DOMIXI_UI_IDS.badgeBufferHygiene}" class="${DOMIXI_CSS_CLASSES.hygienePill}">
              ● ${t(this.bufferWiped ? 'studio.bufferWiped' : 'studio.bufferIdle')}
            </div>
          </section>

          <div class="dmx-studio-right">
            <section id="${DOMIXI_UI_IDS.blockEdgeFeatures}" class="${DOMIXI_CSS_CLASSES.cardFeatures}">
              <h3 style="margin:0;font-size:16px;">${t('studio.featuresTitle')}</h3>
              <div id="${DOMIXI_UI_IDS.listFeatureMetrics}" class="${DOMIXI_CSS_CLASSES.featureGrid}">
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featPitch')}</div><strong>${p ? `${p.features.pitchF0Hz} Hz` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featJitter')}</div><strong>${p ? `${p.features.jitterPercent} %` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featShimmer')}</div><strong>${p ? `${p.features.shimmerPercent} %` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featMfcc')}</div><strong>${p ? `${p.features.mfccMean.length}-dim` : '13-dim'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featSnr')}</div><strong>${p ? `${p.audioMetrics.snrDb} dB` : '--'}</strong></div>
              </div>
            </section>

            <div class="dmx-studio-mid-row">
              <section id="${DOMIXI_UI_IDS.blockAiScreening}" class="${DOMIXI_CSS_CLASSES.cardScreening}">
                <h3 style="margin:0 0 8px 0;font-size:16px;">${t('studio.screeningTitle')}</h3>
                <div style="font-size:15px;font-weight:700;">
                  ${this.latestAdvisory ? t(this.latestAdvisory.signalCode) : t('studio.screeningPlaceholder')}
                </div>
                <div id="${DOMIXI_UI_IDS.badgeNonDiagnostic}" class="${DOMIXI_CSS_CLASSES.advisoryDisclaimer}">
                  ${t('studio.screeningDisclaimer')}
                </div>
                <button type="button" id="${DOMIXI_UI_IDS.btnRunScreening}" class="${DOMIXI_CSS_CLASSES.btnSecondary}">${t('studio.runScreening')}</button>
              </section>

              <section id="${DOMIXI_UI_IDS.blockTreeMinigame}" class="${DOMIXI_CSS_CLASSES.cardGarden}">
                <h3 style="margin:0;font-size:16px;">${t('studio.gardenTitle')}</h3>
                <div id="${DOMIXI_UI_IDS.visualTreeStage}" class="${DOMIXI_CSS_CLASSES.treeStage}">
                  ${stagesHtml}
                </div>
                <div id="${DOMIXI_UI_IDS.metricStreakCount}" class="${DOMIXI_CSS_CLASSES.streakCounter}">
                  ${progress.streakDays} <span style="font-size:14px;font-weight:600;">${t('studio.streakLabel')}</span>
                </div>
              </section>
            </div>

            <section id="${DOMIXI_UI_IDS.blockSyncQueue}" class="${DOMIXI_CSS_CLASSES.cardSyncQueue}">
              <h3 style="margin:0;font-size:16px;">${t('studio.syncQueueTitle')}</h3>
              <div id="${DOMIXI_UI_IDS.listSyncItems}" class="${DOMIXI_CSS_CLASSES.syncList}">
                ${syncRows || '<div class="dmx-sync-row"><span>schemaVersion: 1.0.0 · rawAudio: 0 bytes</span><span>Ready</span></div>'}
              </div>
            </section>
          </div>
        </div>
      </main>
    `;
  }

  renderShellMarkup() {
    const body = this.auth.session ? this.renderStudioMarkup() : this.renderAuthMarkup();
    return `
      <div id="${DOMIXI_UI_IDS.appRoot}" class="${DOMIXI_CSS_CLASSES.appShell}">
        <div class="dmx-preview-bar">
          <span>DOMIXI Responsive Preview:</span>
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
      nameEl?.addEventListener('input', (e) => { this.formState.displayName = e.target.value; });
      emailEl?.addEventListener('input', (e) => { this.formState.email = e.target.value; });
      passEl?.addEventListener('input', (e) => { this.formState.password = e.target.value; });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnAuthSwitchMode}`)?.addEventListener('click', () => {
        this.auth.toggleMode();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.formAuth}`)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.auth.submit(this.formState);
        this.render();
      });
    } else {
      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSignOut}`)?.addEventListener('click', async () => {
        await this.auth.signOut();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlRecordToggle}`)?.addEventListener('click', async () => {
        const key = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
        const res = await this.captureUseCase.execute({
          idempotencyKey: key,
          pseudonymousSubjectId: this.auth.session.pseudonymousSubjectId,
          platform: 'web',
        });
        if (res.ok) {
          this.latestPayload = res.value.payload;
          this.bufferWiped = res.value.bufferRef.isWiped;
          this.latestAdvisory = await this.screeningGateway.screen(
            this.latestPayload,
            this.auth.session.bearerToken,
          );
        }
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRunScreening}`)?.addEventListener('click', async () => {
        if (!this.latestPayload) return;
        this.latestAdvisory = await this.screeningGateway.screen(
          this.latestPayload,
          this.auth.session.bearerToken,
        );
        this.render();
      });
    }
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
