from __future__ import annotations

import statistics

from ...domain.analyzers.base import BaseHealthAnalyzer
from ...domain.contracts import AnalyzerSignal, VoiceFeaturePayload


class VocalStabilityAnalyzer(BaseHealthAnalyzer):
    @property
    def analyzer_id(self) -> str:
        return "vocal_stability_v1"

    @property
    def version(self) -> str:
        return "0.2.0"

    def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
        if payload.audioMetrics.snrDb < 8.0:
            return AnalyzerSignal(
                analyzerId=self.analyzer_id,
                analyzerVersion=self.version,
                signalCode="screening.noisy_environment_recheck",
                confidence=0.85,
                advisoryVi="Môi trường nhiễu — nên thu lại ở nơi yên tĩnh hơn (chỉ mang tính tham khảo).",
                advisoryEn="Noisy environment — please re-record in a quieter spot (advisory only).",
            )

        if payload.features.jitterPercent > 2.5 or payload.features.shimmerPercent > 6.0:
            return AnalyzerSignal(
                analyzerId=self.analyzer_id,
                analyzerVersion=self.version,
                signalCode="screening.mild_vocal_fatigue_signal",
                confidence=0.71,
                advisoryVi="Ghi nhận dao động chất giọng nhẹ — hãy nghỉ ngơi giọng và theo dõi thêm.",
                advisoryEn="Mild vocal variation observed — rest your voice and keep tracking.",
            )

        return AnalyzerSignal(
            analyzerId=self.analyzer_id,
            analyzerVersion=self.version,
            signalCode="screening.normal_variation",
            confidence=0.82,
            advisoryVi="Biến thiên giọng nằm trong dải ổn định tham khảo.",
            advisoryEn="Voice variation is within the reference stability range.",
        )


class HoarsenessScreeningAnalyzer(BaseHealthAnalyzer):
    @property
    def analyzer_id(self) -> str:
        return "hoarseness_acoustic_v1"

    @property
    def version(self) -> str:
        return "0.2.0"

    def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
        mean_std = statistics.fmean(payload.features.mfccStd)
        if mean_std > 3.5 and payload.features.shimmerPercent > 5.0:
            return AnalyzerSignal(
                analyzerId=self.analyzer_id,
                analyzerVersion=self.version,
                signalCode="screening.mild_vocal_fatigue_signal",
                confidence=0.68,
                advisoryVi="Có dấu hiệu khàn/mỏi giọng nhẹ theo phổ âm (không phải chẩn đoán y khoa).",
                advisoryEn="Mild spectral roughness detected (non-diagnostic advisory only).",
            )
        return AnalyzerSignal(
            analyzerId=self.analyzer_id,
            analyzerVersion=self.version,
            signalCode="screening.normal_variation",
            confidence=0.78,
            advisoryVi="Phổ âm học ổn định theo mốc tham khảo.",
            advisoryEn="Acoustic spectrum is stable against reference bounds.",
        )
