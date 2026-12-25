export class TranslationStrategy {
  constructor(code, messages) {
    this.code = code;
    this.messages = Object.freeze({ ...messages });
    Object.freeze(this);
  }

  t(key) {
    return this.messages[key] ?? key;
  }
}

export class VietnameseTranslationStrategy extends TranslationStrategy {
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

export class EnglishTranslationStrategy extends TranslationStrategy {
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

export class LocaleController {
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
