from __future__ import annotations

from pathlib import Path

from ...domain.analyzers.base import BaseHealthAnalyzer
from ...domain.contracts import AnalyzerSignal, VoiceFeaturePayload
from ..models.respiratory_mlp import RespiratoryMlpModel

BACKEND_AI_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_RESPIRATORY_ARTIFACT_PATH = BACKEND_AI_ROOT / "artifacts" / "respiratory_predictor_v1.json"

_ADVISORIES: dict[str, tuple[str, str]] = {
    "screening.normal_variation": (
        "Đặc trưng âm thanh và nhịp thở giọng nói nằm trong dải tham khảo ổn định (không phải chẩn đoán y khoa).",
        "Vocal and respiratory rhythm features are within the reference stability range (non-diagnostic advisory only).",
    ),
    "screening.hoarseness_vocal_signal": (
        "Phát hiện dấu hiệu khàn giọng hoặc thay đổi phổ thanh quản — nên nghỉ ngơi giọng, nghe lại bản ghi và theo dõi thêm (chỉ mang tính sàng lọc, không phải chẩn đoán y khoa).",
        "Elevated vocal roughness / hoarseness acoustic pattern observed — rest your voice and keep tracking (non-diagnostic screening advisory only).",
    ),
    "screening.respiratory_rhythm_signal": (
        "Ghi nhận biến thiên nhịp ngắt hơi hoặc cộng hưởng hô hấp khi nói — hãy thử lại ở nơi yên tĩnh và cân nhắc tham vấn chuyên môn nếu có triệu chứng (không phải chẩn đoán y khoa).",
        "Speaking-rhythm pause or respiratory resonance variation observed — recheck in a quiet spot and consult a clinician if symptomatic (non-diagnostic advisory only).",
    ),
}


class RespiratoryScreeningAnalyzer(BaseHealthAnalyzer):
    """Calibrated pure-NumPy respiratory & vocal screening analyzer (`respiratory_screening_v1`)."""

    def __init__(self, artifact_path: Path | str | None = None) -> None:
        self._artifact_path = (
            DEFAULT_RESPIRATORY_ARTIFACT_PATH if artifact_path is None else Path(artifact_path)
        )
        self._model = RespiratoryMlpModel.from_artifact(self._artifact_path)

    @property
    def analyzer_id(self) -> str:
        return "respiratory_screening_v1"

    @property
    def version(self) -> str:
        return "0.4.0"

    def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
        if payload.audioMetrics.snrDb < self._model.min_snr_db_for_inference:
            return AnalyzerSignal(
                analyzerId=self.analyzer_id,
                analyzerVersion=self.version,
                signalCode="screening.noisy_environment_recheck",
                confidence=0.85,
                advisoryVi="Môi trường nhiễu — nên thu lại ở nơi yên tĩnh hơn trước khi sàng lọc (không phải chẩn đoán y khoa).",
                advisoryEn="Noisy environment — please re-record in a quieter spot before screening (non-diagnostic advisory only).",
            )

        _label, signal_code, confidence, _probs = self._model.predict_payload(payload)
        advisory_vi, advisory_en = _ADVISORIES.get(
            signal_code,
            _ADVISORIES["screening.normal_variation"],
        )
        return AnalyzerSignal(
            analyzerId=self.analyzer_id,
            analyzerVersion=self.version,
            signalCode=signal_code,
            confidence=confidence,
            advisoryVi=advisory_vi,
            advisoryEn=advisory_en,
        )
