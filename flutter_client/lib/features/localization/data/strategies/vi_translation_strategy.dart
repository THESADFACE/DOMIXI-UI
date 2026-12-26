import '../../domain/entities/app_language.dart';
import '../../domain/strategies/translation_strategy.dart';

final class ViTranslationStrategy implements TranslationStrategy {
  const ViTranslationStrategy();

  @override
  AppLanguage get language => AppLanguage.vi;
  @override
  String get brandName => 'D.O.M.I.X.I';
  @override
  String get heroSanctuaryTag => 'KHÔNG GIAN CÁ NHÂN';
  @override
  String get heroHeadline => 'Một góc nhỏ\nđể lắng nghe mình.';
  @override
  String get heroSubtitle => 'Ghi lại giọng nói. Hiểu mình hơn mỗi ngày.';

  @override
  String get langSwitchAriaLabel => 'Chuyển đổi ngôn ngữ Tiếng Việt / Tiếng Anh';
  @override
  String get authEyebrow => '•  TÀI KHOẢN D.O.M.I.X.I';
  @override
  String get authTitleSignIn => 'Chào mừng trở lại';
  @override
  String get authTitleSignUp => 'Bắt đầu hành trình';
  @override
  String get authSubtitleSignIn => 'Đăng nhập để mở nhật ký giọng nói của bạn.';
  @override
  String get authSubtitleSignUp =>
      'Tạo tài khoản để lưu giữ và lắng nghe giọng nói mỗi ngày.';
  @override
  String get authTabSignIn => 'Đăng nhập';
  @override
  String get authTabSignUp => 'Đăng ký';
  @override
  String get displayNameLabel => 'Tên hiển thị';
  @override
  String get displayNamePlaceholder => 'Ví dụ: Minh Anh';
  @override
  String get emailLabel => 'Email';
  @override
  String get emailPlaceholder => 'ban@vidu.vn';
  @override
  String get passwordLabel => 'Mật khẩu';
  @override
  String get passwordPlaceholder => 'Nhập mật khẩu';
  @override
  String get submitSignIn => 'Đăng nhập →';
  @override
  String get submitSignUp => 'Tạo tài khoản →';
  @override
  String get switchToSignUp => 'Chưa có tài khoản? Đăng ký';
  @override
  String get switchToSignIn => 'Đã có tài khoản? Đăng nhập';
  @override
  String get edgePrivacyBadge =>
      'QUYỀN RIÊNG TƯ THIẾT BỊ BIÊN · KHÔNG GỬI ÂM THANH THÔ';

  @override
  String get studioSubjectPrefix => 'ID ẩn danh';
  @override
  String get studioSyncSynced => 'Đã đồng bộ';
  @override
  String get studioSyncQueued => 'Chờ đồng bộ';
  @override
  String get studioSignOut => 'Đăng xuất';
  @override
  String get studioRecorderTitle => 'Ghi âm giọng nói';
  @override
  String get studioRecorderHint =>
      'Đọc một câu ngắn trong 5–10 giây. Đặc trưng được trích xuất ngay trên thiết bị của bạn.';
  @override
  String get studioRecordStart => 'Bắt đầu ghi âm';
  @override
  String get studioRecordStop => 'Dừng & trích xuất biên';
  @override
  String get studioMetricDuration => 'THỜI LƯỢNG';
  @override
  String get studioMetricSnr => 'SNR';
  @override
  String get studioBufferWiped => 'Bộ đệm âm thanh thô đã được xóa';
  @override
  String get studioBufferIdle => 'Sẵn sàng thu âm trên thiết bị biên';
  @override
  String get studioFeaturesTitle => 'Đặc trưng trích xuất trên thiết bị';
  @override
  String get studioFeatPitch => 'Cao độ F0';
  @override
  String get studioFeatJitter => 'Jitter';
  @override
  String get studioFeatShimmer => 'Shimmer';
  @override
  String get studioFeatMfcc => 'MFCC';
  @override
  String get studioFeatSnr => 'SNR';
  @override
  String get studioScreeningTitle => 'Sàng lọc AI (tham khảo)';
  @override
  String get studioScreeningResultLabel => 'KẾT QUẢ';
  @override
  String get studioScreeningPlaceholder =>
      'Thu một đoạn giọng nói để nhận tín hiệu sàng lọc tham khảo.';
  @override
  String get studioScreeningDisclaimer =>
      'Chỉ là tín hiệu sàng lọc tham khảo, không thay thế chẩn đoán y khoa.';
  @override
  String get studioRunScreening => 'Chạy sàng lọc';
  @override
  String get studioGardenTitle => 'Khu vườn giọng nói';
  @override
  String get studioStreakLabel => 'ngày liên tiếp';
  @override
  String get studioSyncQueueTitle => 'Hàng đợi đồng bộ ngoại tuyến';
  @override
  String get studioSyncStatusSynced => 'Đã đồng bộ';
  @override
  String get studioSyncStatusQueued => 'Đang chờ mạng';

  @override
  String stageName(String stageKey) => switch (stageKey) {
        'seed' => 'Hạt giống',
        'sprout' => 'Mầm',
        'sapling' => 'Cây non',
        'mature' => 'Trưởng thành',
        'blooming' => 'Nở hoa',
        _ => stageKey,
      };

  @override
  String messageForKey(String key) => switch (key) {
        'auth.errorInvalidEmail' => 'Email chưa đúng định dạng.',
        'auth.errorWeakPassword' => 'Mật khẩu cần tối thiểu 8 ký tự.',
        'auth.errorEmptyName' => 'Vui lòng nhập tên hiển thị.',
        'screening.normal_variation' => 'Biến thiên giọng bình thường',
        'screening.mild_vocal_fatigue_signal' =>
          'Ghi nhận dấu hiệu mỏi giọng nhẹ (tham khảo)',
        'screening.hoarseness_vocal_signal' =>
          'Phát hiện dấu hiệu khàn giọng / độ ráp phổ âm (tham khảo)',
        'screening.respiratory_rhythm_signal' =>
          'Ghi nhận biến thiên nhịp ngắt hơi / cộng hưởng hô hấp (tham khảo)',
        'screening.noisy_environment_recheck' =>
          'Môi trường nhiễu — nên thu lại ở nơi yên tĩnh',
        'study.saved' => 'Đã đóng góp bản ghi nghiên cứu ẩn danh (opt-in)',
        'study.deduplicated' =>
          'Bản ghi nghiên cứu đã được đồng bộ trước đó (chống trùng lặp)',
        'study.skippedOfflineOrError' =>
          'Nghiên cứu ngoại tuyến — nhật ký cá nhân và cây vẫn được lưu bình thường',
        'study.blockedByPolicy' =>
          'Không gửi nghiên cứu theo chính sách bảo mật (Demo / Chặn QC / Chưa Opt-in)',
        _ => key,
      };
}
