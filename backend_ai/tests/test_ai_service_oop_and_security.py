from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "backend_ai"))

from domixi_ai.domain.analyzers.base import AnalyzerRegistry, BaseHealthAnalyzer
from domixi_ai.domain.contracts import AnalyzerSignal, VoiceFeaturePayload
from domixi_ai.domain.security.log_scrubber import PiiAndHealthLogScrubber
from domixi_ai.presentation.controller import ScreeningApiController


def sample_payload(subject_id: str = "dmx_1234567890abcdef12345678") -> dict:
    return {
        "schemaVersion": "1.0.0",
        "idempotencyKey": "00000000-0000-4000-8000-000000000042",
        "pseudonymousSubjectId": subject_id,
        "recordedAtUtc": "2026-12-26T02:00:00Z",
        "clientTimezoneOffsetMinutes": 420,
        "platform": "web",
        "extractorVersion": "0.2.0",
        "audioMetrics": {
            "durationMs": 5000,
            "sampleRateHz": 16000,
            "snrDb": 24.5,
        },
        "features": {
            "mfccMean": [float(i) * 0.5 for i in range(13)],
            "mfccStd": [0.6 + float(i) * 0.05 for i in range(13)],
            "pitchF0Hz": 182.4,
            "jitterPercent": 0.62,
            "shimmerPercent": 2.41,
        },
    }


class TestDomixiAiServiceOopAndSecurity(unittest.TestCase):
    def setUp(self) -> None:
        self.controller = ScreeningApiController()
        self.valid_token = "Bearer dev-token:dmx_1234567890abcdef12345678"

    def test_contract_schema_parity(self) -> None:
        schema_path = REPO_ROOT / "docs" / "contracts" / "voice_feature_payload.schema.json"
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        required = set(schema["required"])
        model_fields = set(VoiceFeaturePayload.model_fields.keys())
        self.assertEqual(required, model_fields)
        self.assertEqual(schema["properties"]["schemaVersion"]["const"], "1.0.0")

    def test_happy_path_screening_non_diagnostic(self) -> None:
        body = json.dumps(sample_payload()).encode("utf-8")
        status, resp = self.controller.handle_screen(body, self.valid_token)
        self.assertEqual(status, 200)
        self.assertIs(resp["isMedicalDiagnosis"], False)
        self.assertEqual(resp["signalCode"], "screening.normal_variation")
        self.assertIn("vocal_stability_v1", resp["analyzerVersions"])
        self.assertIn("hoarseness_acoustic_v1", resp["analyzerVersions"])

    def test_rejects_raw_audio_fields_strict_edge_privacy(self) -> None:
        tampered = sample_payload()
        tampered["rawAudio"] = "UklGRiQAAABXQVZF"
        status, resp = self.controller.handle_screen(
            json.dumps(tampered).encode("utf-8"), self.valid_token
        )
        self.assertEqual(status, 422)
        self.assertEqual(resp["error"], "SCHEMA_VALIDATION_FAILED")

    def test_rejects_oversized_payload(self) -> None:
        huge = b"{" + b" " * (70 * 1024) + b"}"
        status, resp = self.controller.handle_screen(huge, self.valid_token)
        self.assertEqual(status, 413)
        self.assertEqual(resp["error"], "PAYLOAD_TOO_LARGE")

    def test_rejects_nan_and_inf_in_features(self) -> None:
        bad = sample_payload()
        bad["features"]["pitchF0Hz"] = float("nan")
        status, _ = self.controller.handle_screen(
            json.dumps(bad, allow_nan=True).encode("utf-8"), self.valid_token
        )
        self.assertEqual(status, 422)

    def test_rejects_missing_or_invalid_token_401(self) -> None:
        body = json.dumps(sample_payload()).encode("utf-8")
        status_missing, _ = self.controller.handle_screen(body, None)
        status_forged, _ = self.controller.handle_screen(body, "Bearer forged-token")
        self.assertEqual(status_missing, 401)
        self.assertEqual(status_forged, 401)

    def test_blocks_cross_user_idor_403(self) -> None:
        other_user_payload = sample_payload(subject_id="dmx_aaaaaaaaaaaaaaaaaaaaaaaa")
        status, resp = self.controller.handle_screen(
            json.dumps(other_user_payload).encode("utf-8"), self.valid_token
        )
        self.assertEqual(status, 403)
        self.assertEqual(resp["error"], "IDOR_SUBJECT_MISMATCH")

    def test_log_scrubber_redacts_pii_and_biometric_vectors(self) -> None:
        raw_log = {
            "authorization": "Bearer secret",
            "email": "user@domixi.vn",
            "features": {"mfccMean": [1.0, 2.0]},
            "idempotencyKey": "00000000-0000-4000-8000-000000000042",
        }
        scrubbed = PiiAndHealthLogScrubber.scrub(raw_log)
        self.assertEqual(scrubbed["authorization"], "[REDACTED]")
        self.assertEqual(scrubbed["email"], "[REDACTED]")
        self.assertEqual(scrubbed["features"], "[REDACTED]")
        self.assertEqual(scrubbed["idempotencyKey"], "00000000-0000-4000-8000-000000000042")

    def test_analyzer_registry_supports_ocp_plugin_extension(self) -> None:
        class AsthmaPauseResearchAnalyzer(BaseHealthAnalyzer):
            @property
            def analyzer_id(self) -> str:
                return "asthma_pause_research_v0"

            @property
            def version(self) -> str:
                return "0.1.0"

            def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
                return AnalyzerSignal(
                    analyzerId=self.analyzer_id,
                    analyzerVersion=self.version,
                    signalCode="screening.normal_variation",
                    confidence=0.65,
                    advisoryVi="Tín hiệu nghiên cứu minh họa.",
                    advisoryEn="Research illustration signal.",
                )

        reg = AnalyzerRegistry()
        reg.register(AsthmaPauseResearchAnalyzer())
        ctrl = ScreeningApiController(registry=reg)
        status, resp = ctrl.handle_screen(
            json.dumps(sample_payload()).encode("utf-8"), self.valid_token
        )
        self.assertEqual(status, 200)
        self.assertIn("asthma_pause_research_v0", resp["analyzerVersions"])


if __name__ == "__main__":
    unittest.main()
