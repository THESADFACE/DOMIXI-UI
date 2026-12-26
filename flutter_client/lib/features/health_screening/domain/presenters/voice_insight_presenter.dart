import '../../../journal/domain/entities/voice_journal_session.dart';
import '../../../voice_pipeline/domain/entities/audio_guard_report.dart';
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
    final signalCode = latestAdvisory?.signalCode ?? 'screening.normal_variation';
    final cards = <ThreePartInsightCard>[];

    if (latest.qcStatus == AudioGuardStatus.recheck ||
        latest.qcStatus == AudioGuardStatus.blocked ||
        signalCode == 'screening.noisy_environment_recheck') {
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.insufficientData,
          observation: isVietnamese
              ? 'Bản ghi gần nhất có tiếng ồn nền hoặc mức tín hiệu chưa đạt chuẩn Audio Guard.'
              : 'Your latest recording had background noise or suboptimal signal level.',
          context: isVietnamese
              ? 'SNR đo được ${latest.snrDb} dB. Ứng dụng không suy luận thay đổi giọng từ bản thu nhiễu.'
              : 'Measured SNR was ${latest.snrDb} dB. DOMIXI never infers voice changes from noisy takes.',
          nextAction: isVietnamese
              ? 'Hãy chọn nơi yên tĩnh hơn và thu lại, hoặc dùng Nghỉ hôm nay trong Khu vườn.'
              : 'Please re-record in a quieter spot, or tap Rest Today in Voice Garden.',
        ),
      );
    } else if (sessions.length < 2) {
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.insufficientData,
          observation: isVietnamese
              ? 'Bản ghi đầu tiên đã được lưu làm mốc khởi đầu cá nhân.'
              : 'Your first recording is saved as your personal baseline.',
          context: isVietnamese
              ? 'Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Không phải chẩn đoán y khoa.'
              : 'Based on ${sessions.length} on-device take. Not a clinical diagnosis.',
          nextAction: isVietnamese
              ? 'Quay lại vào ngày mai để mở khóa nghe đối chiếu A/B hai bản thu.'
              : 'Return tomorrow to unlock A/B Replay between two comparable takes.',
        ),
      );
    } else if (signalCode == 'screening.respiratory_rhythm_signal') {
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.verifiedAnalysis,
          observation: isVietnamese
              ? 'Ghi nhận biến thiên nhịp ngắt hơi hoặc độ ổn định nhịp nói so với mốc gần đây.'
              : 'Speaking-rhythm or pause-pattern variation observed compared to recent takes.',
          context: isVietnamese
              ? 'Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Chỉ là tín hiệu sàng lọc tham khảo, không phải chẩn đoán y khoa.'
              : 'Based on ${sessions.length} on-device takes. Non-diagnostic advisory only, not a clinical diagnosis.',
          nextAction: isVietnamese
              ? 'Mở Nhật ký để nghe đối chiếu A/B và cân nhắc tham vấn bác sĩ nếu có triệu chứng hô hấp.'
              : 'Open Voice Journal for A/B Replay and consult a healthcare professional if symptomatic.',
        ),
      );
    } else if (signalCode == 'screening.hoarseness_vocal_signal' ||
        signalCode == 'screening.mild_vocal_fatigue_signal') {
      final isHoarse = signalCode == 'screening.hoarseness_vocal_signal';
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.verifiedAnalysis,
          observation: isVietnamese
              ? (isHoarse
                  ? 'Giọng hôm nay có dấu hiệu khàn hoặc thay đổi độ ráp phổ âm so với các bản thu gần đây.'
                  : 'Giọng hôm nay có biến thiên nhẹ về độ ổn định so với các bản ghi gần đây.')
              : (isHoarse
                  ? 'Today’s voice shows mild vocal roughness / spectral variation compared to recent takes.'
                  : 'Today’s voice shows a slight stability variation compared to recent takes.'),
          context: isVietnamese
              ? 'Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Mệt mỏi, nói nhiều hoặc khô cổ đều có thể gây thay đổi này — không phải chẩn đoán y khoa.'
              : 'Based on ${sessions.length} on-device takes. Fatigue, heavy speaking, or dryness can shift voice metrics — not a medical diagnosis.',
          nextAction: isVietnamese
              ? 'Uống đủ nước, nghỉ giọng và mở Nhật ký để nghe đối chiếu A/B hai bản thu của chính bạn.'
              : 'Hydrate, rest your voice, and open Voice Journal to listen via A/B Replay.',
        ),
      );
    } else {
      cards.add(
        ThreePartInsightCard(
          sourceTag: InsightSourceTag.verifiedAnalysis,
          observation: isVietnamese
              ? 'Độ ổn định giọng hôm nay tương đồng các bản ghi gần đây.'
              : 'Today’s voice stability is consistent with recent takes.',
          context: isVietnamese
              ? 'Tổng hợp từ ${sessions.length} bản ghi trên thiết bị biên. Không phải chẩn đoán y khoa.'
              : 'Based on ${sessions.length} on-device takes. Not a clinical diagnosis.',
          nextAction: isVietnamese
              ? 'Mở Nhật ký để nghe đối chiếu A/B hai bản thu của chính bạn.'
              : 'Open Voice Journal to listen to two takes side-by-side via A/B Replay.',
        ),
      );
    }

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
