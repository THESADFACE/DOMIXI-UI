/**
 * 3-Part Honest Voice Insight Presenter (REQ-AI-02, REQ-AI-03).
 * Produces plain-language Observation / Context / Next Action cards with explicit source tags
 * and strict isMedicalDiagnosis = false invariant.
 */
export class VoiceInsightPresenter {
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
    const hasDyspnea = (latest.selfReportTags || []).includes('dyspnea');
    const hasHoarseOrSore =
      (latest.selfReportTags || []).includes('hoarseness') ||
      (latest.selfReportTags || []).includes('sore_throat');

    if (latest.qcStatus === 'recheck' || latest.qcStatus === 'blocked') {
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
    } else {
      const signalCode = latestAdvisory?.signalCode || 'screening.normal_variation';
      const isFatigue = signalCode === 'screening.mild_vocal_fatigue_signal';
      cards.push(
        Object.freeze({
          id: 'insight-verified',
          sourceTag: 'verified_analysis',
          sourceKey: 'insight.sourceVerified',
          isMedicalDiagnosis: false,
          hasEmergencyFlag: false,
          observation: isVi
            ? isFatigue
              ? 'Giọng hôm nay có biến thiên nhỏ về độ ổn định so với các bản ghi trước của bạn.'
              : 'Độ ổn định giọng hôm nay tương đồng với các bản ghi gần đây của bạn.'
            : isFatigue
              ? 'Today’s voice shows a slight stability variation compared to your recent takes.'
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
