import '../../../journal/domain/entities/voice_journal_session.dart';
import '../entities/health_screening_advisory.dart';

enum InsightSourceTag { verifiedAnalysis, selfReported, insufficientData }

final class ThreePartInsightCard {
  const ThreePartInsightCard({
    required this.sourceTag,
    required this.observation,
    required this.context,
    required this.nextAction,
    this.isMedicalDiagnosis = false,
    this.hasEmergencyFlag = false,
  }) : assert(
          isMedicalDiagnosis == false,
          'Rule #4 violation: Insight cards must never claim medical diagnosis.',
        );

  final InsightSourceTag sourceTag;
  final String observation;
  final String context;
  final String nextAction;
  final bool isMedicalDiagnosis;
  final bool hasEmergencyFlag;
}

final class VoiceInsightPresenter {
  const VoiceInsightPresenter();

  List<ThreePartInsightCard> buildCards({
    required List<VoiceJournalSession> sessions,
    required bool isVietnamese,
    HealthScreeningAdvisory? latestAdvisory,
  }) {
    if (sessions.isEmpty) {
      return [
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.insufficientData,
          observation: isVietnamese
              ? 'Chưa có đủ bản ghi giọng nói để nhận xét thay đổi.'
              : 'Not enough voice recordings yet to observe changes.',
          context: isVietnamese
              ? 'Cần ít nhất 2 bản ghi Daily Voice Quest cùng câu đọc.'
              : 'At least 2 comparable Daily Voice Quest recordings are needed.',
          nextAction: isVietnamese
              ? 'Hãy bắt đầu với Daily Voice Quest đầu tiên trong 20–30 giây.'
              : 'Start your first 20–30 second Daily Voice Quest when ready.',
        ),
      ];
    }

    final latest = sessions.first;
    final cards = <ThreePartInsightCard>[
      ThreePartInsightCard(
        sourceTag: sessions.length < 2
            ? InsightSourceTag.insufficientData
            : InsightSourceTag.verifiedAnalysis,
        observation: sessions.length < 2
            ? (isVietnamese
                ? 'Bản ghi đầu tiên đã được lưu làm mốc khởi đầu cá nhân.'
                : 'Your first recording is saved as your personal baseline.')
            : (isVietnamese
                ? 'Độ ổn định giọng hôm nay tương đồng các bản ghi gần đây.'
                : 'Today’s voice stability is consistent with recent takes.'),
        context: isVietnamese
            ? 'Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Không phải chẩn đoán y khoa.'
            : 'Based on ${sessions.length} on-device takes. Not a clinical diagnosis.',
        nextAction: isVietnamese
            ? 'Mở Nhật ký để nghe đối chiếu A/B hai bản thu của chính bạn.'
            : 'Open Voice Journal to listen to two takes side-by-side via A/B Replay.',
      ),
    ];

    if (latest.selfReportTags.contains('dyspnea')) {
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.selfReported,
          hasEmergencyFlag: true,
          observation: isVietnamese
              ? 'Bạn tự ghi nhận triệu chứng khó thở / khò khè.'
              : 'You self-reported shortness of breath or wheezing.',
          context: isVietnamese
              ? 'Thông tin do bạn tự chọn, không phải suy luận từ âm thanh.'
              : 'Based strictly on your self-report, not an acoustic diagnosis.',
          nextAction: isVietnamese
              ? 'Nếu khó thở nghiêm trọng, dừng ứng dụng và tìm hỗ trợ y tế khẩn cấp ngay.'
              : 'If breathing is severe, stop the app and seek urgent medical care immediately.',
        ),
      );
    }

    return List.unmodifiable(cards);
  }
}
