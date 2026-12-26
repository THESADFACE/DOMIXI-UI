from __future__ import annotations

import io
import json
import math
import tempfile
import unittest
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np

from domixi_ai.data.analyzers.respiratory_screening_analyzer import RespiratoryScreeningAnalyzer
from domixi_ai.data.datasets.opc3_corpus import load_opc3_dataset
from domixi_ai.data.dsp.edge_voice_extractor import EdgeVoiceExtractor, load_wav_mono_float64
from domixi_ai.data.models.respiratory_mlp import (
    DEFAULT_LABELS,
    RespiratoryMlpModel,
    compute_classification_metrics,
    compute_ovr_roc_auc,
)
from domixi_ai.data.storage.study_collection_repository import StudyCollectionRepository
from domixi_ai.domain.analyzers.base import AnalyzerRegistry, BaseHealthAnalyzer
from domixi_ai.domain.contracts import (
    AnalyzerSignal,
    StudyCollectionRecord,
    VoiceFeaturePayload,
)
from domixi_ai.domain.dsp.base import RawPcmBuffer
from domixi_ai.domain.security.log_scrubber import PiiAndHealthLogScrubber
from domixi_ai.presentation.controller import MAX_PAYLOAD_BYTES, ScreeningApiController
from domixi_ai.presentation.http_server import create_server

REPO_ROOT = Path(__file__).resolve().parents[2]
EDGE_ARTIFACT_PATH = REPO_ROOT / "backend_ai" / "artifacts" / "edge_voice_extractor_v1.json"
RESPIRATORY_ARTIFACT_PATH = REPO_ROOT / "backend_ai" / "artifacts" / "respiratory_predictor_v1.json"
EVAL_REPORT_PATH = REPO_ROOT / "backend_ai" / "artifacts" / "eval_report_v1.json"

SUBJECT_A = "subj_study_alpha_0001"
SUBJECT_B = "subj_study_bravo_0002"
TOKEN_A = f"Bearer dev-token:{SUBJECT_A}"
TOKEN_B = f"Bearer dev-token:{SUBJECT_B}"


def _build_valid_payload_dict(
    *,
    subject_id: str = SUBJECT_A,
    idempotency_key: str | None = None,
    snr_db: float = 24.0,
    jitter_percent: float = 0.8,
    shimmer_percent: float = 2.0,
    with_embedding: bool = True,
) -> dict[str, Any]:
    key = idempotency_key or str(uuid.uuid4())
    features: dict[str, Any] = {
        "mfccMean": [-36.0 + 0.1 * i for i in range(13)],
        "mfccStd": [1.5 + 0.05 * i for i in range(13)],
        "pitchF0Hz": 165.0,
        "jitterPercent": jitter_percent,
        "shimmerPercent": shimmer_percent,
    }
    if with_embedding:
        features["embedding"] = [0.05 * ((i % 7) - 3) for i in range(32)]

    return {
        "schemaVersion": "1.0.0",
        "idempotencyKey": key,
        "pseudonymousSubjectId": subject_id,
        "recordedAtUtc": "2026-12-26T12:00:00Z",
        "clientTimezoneOffsetMinutes": 420,
        "platform": "web",
        "extractorVersion": "0.4.0",
        "audioMetrics": {
            "durationMs": 3200,
            "sampleRateHz": 16000,
            "snrDb": snr_db,
        },
        "features": features,
    }


def _build_study_record_dict(
    *,
    subject_id: str = SUBJECT_A,
    feature_subject_id: str | None = None,
    idempotency_key: str | None = None,
    feature_idempotency_key: str | None = None,
    research_opt_in: bool = True,
    data_mode: str = "personal",
    task_id: str = "daily_quest_v1",
    qc_status: str = "ready",
    self_report_tags: list[str] | None = None,
    signal_code: str = "screening.normal_variation",
    confidence: float = 0.91,
    is_medical_diagnosis: bool = False,
) -> dict[str, Any]:
    outer_key = idempotency_key or str(uuid.uuid4())
    inner_key = feature_idempotency_key or outer_key
    inner_subj = feature_subject_id or subject_id

    return {
        "schemaVersion": "1.0.0",
        "idempotencyKey": outer_key,
        "pseudonymousSubjectId": subject_id,
        "researchOptIn": research_opt_in,
        "dataMode": data_mode,
        "taskId": task_id,
        "qcStatus": qc_status,
        "selfReportTags": [] if self_report_tags is None else self_report_tags,
        "featurePayload": _build_valid_payload_dict(
            subject_id=inner_subj,
            idempotency_key=inner_key,
        ),
        "screeningSummary": {
            "signalCode": signal_code,
            "confidence": confidence,
            "analyzerVersions": {
                "vocal_stability_v1": "0.2.0",
                "respiratory_screening_v1": "0.4.0",
            },
            "isMedicalDiagnosis": is_medical_diagnosis,
        },
    }


class _StubAnalyzer(BaseHealthAnalyzer):
    def __init__(self, aid: str, signal_code: str, confidence: float) -> None:
        self._id = aid
        self._signal_code = signal_code
        self._confidence = confidence

    @property
    def analyzer_id(self) -> str:
        return self._id

    @property
    def version(self) -> str:
        return "0.4.0"

    def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
        del payload
        return AnalyzerSignal(
            analyzerId=self._id,
            analyzerVersion=self.version,
            signalCode=self._signal_code,
            confidence=self._confidence,
            advisoryVi="Thông báo thử nghiệm (không phải chẩn đoán y khoa).",
            advisoryEn="Test advisory (non-diagnostic only).",
        )


class TestArtifactsAndEvalReport(unittest.TestCase):
    def test_respiratory_artifact_and_eval_report_schema_and_metrics(self) -> None:
        self.assertTrue(RESPIRATORY_ARTIFACT_PATH.is_file())
        self.assertTrue(EVAL_REPORT_PATH.is_file())

        model = RespiratoryMlpModel.from_artifact(RESPIRATORY_ARTIFACT_PATH)
        self.assertGreater(model.temperature, 0.0)
        self.assertEqual(model.labels, DEFAULT_LABELS)
        self.assertEqual(model.w1.shape, (48, 62))
        self.assertEqual(model.w2.shape, (24, 48))
        self.assertEqual(model.w3.shape, (3, 24))

        raw_model = json.loads(RESPIRATORY_ARTIFACT_PATH.read_text(encoding="utf-8"))
        self.assertIs(raw_model["isMedicalDiagnosis"], False)

        report = json.loads(EVAL_REPORT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(report["schemaVersion"], "1.0.0")
        self.assertEqual(report["seed"], 20261226)
        self.assertIs(report["isMedicalDiagnosis"], False)

        # Splits & speaker leakage verification
        splits = report["splits"]
        self.assertTrue(splits["qcCalibration"]["excludedFromClassifier"])
        self.assertEqual(splits["qcCalibration"]["samples"], 12)
        self.assertTrue(splits["leakageCheck"]["passed"])
        self.assertEqual(splits["leakageCheck"]["speakerOverlapCount"], 0)
        self.assertGreater(splits["train"]["samples"], 0)
        self.assertGreater(splits["validation"]["samples"], 0)
        self.assertGreater(splits["test"]["samples"], 0)

        # Validation & test metrics structure
        for split_key in ("validationMetrics", "testMetrics"):
            metrics = report[split_key]
            for field in ("accuracy", "macroF1", "weightedF1", "macroOvrRocAuc"):
                self.assertIn(field, metrics)
                self.assertGreaterEqual(metrics[field], 0.0)
                self.assertLessEqual(metrics[field], 1.0)
            for lbl in DEFAULT_LABELS:
                cls_m = metrics["perClass"][lbl]
                for k in ("precision", "recall", "f1", "ovrRocAuc"):
                    self.assertIn(k, cls_m)
                    self.assertGreaterEqual(cls_m[k], 0.0)
                    self.assertLessEqual(cls_m[k], 1.0)
                self.assertGreater(cls_m["support"], 0)
            cm = metrics["confusionMatrix"]
            self.assertEqual(cm["labels"], list(DEFAULT_LABELS))
            self.assertEqual(len(cm["matrix"]), 3)

        # Baseline comparison, QC gate & zero-drift reproducibility
        base = report["baselineComparison"]
        self.assertIn("validation", base)
        self.assertIn("test", base)
        self.assertEqual(report["qcGateMetrics"]["noisySamplesTested"], 12)
        self.assertEqual(report["qcGateMetrics"]["blockedOrRecheckCount"], 12)
        self.assertEqual(report["qcGateMetrics"]["qcPassRateOnClean"], 1.0)

        repro = report["reproducibility"]
        self.assertIs(repro["verified"], True)
        self.assertEqual(repro["maxWeightDiff"], 0.0)
        self.assertEqual(repro["maxMetricDiff"], 0.0)

    def test_tie_safe_ovr_roc_auc_behavior(self) -> None:
        # Missing positives or negatives returns None
        self.assertIsNone(compute_ovr_roc_auc(np.array([0, 0, 0]), np.array([0.1, 0.5, 0.9])))
        self.assertIsNone(compute_ovr_roc_auc(np.array([1, 1, 1]), np.array([0.1, 0.5, 0.9])))

        # All-tied scores yield exact 0.5 regardless of label order
        y_a = np.array([1, 0, 1, 0])
        y_b = np.array([0, 1, 0, 1])
        scores_tied = np.array([0.5, 0.5, 0.5, 0.5])
        self.assertAlmostEqual(compute_ovr_roc_auc(y_a, scores_tied) or -1.0, 0.5, places=9)
        self.assertAlmostEqual(compute_ovr_roc_auc(y_b, scores_tied) or -1.0, 0.5, places=9)

        # Partial tie must be invariant under permutation of tied entries
        y_perm1 = np.array([1, 0, 1, 0, 0])
        s_perm1 = np.array([0.9, 0.5, 0.5, 0.5, 0.1])
        y_perm2 = np.array([1, 1, 0, 0, 0])
        s_perm2 = np.array([0.9, 0.5, 0.5, 0.5, 0.1])
        auc1 = compute_ovr_roc_auc(y_perm1, s_perm1)
        auc2 = compute_ovr_roc_auc(y_perm2, s_perm2)
        self.assertIsNotNone(auc1)
        self.assertEqual(auc1, auc2)
        self.assertAlmostEqual(auc1 or 0.0, 5.0 / 6.0, places=9)

        # Classification metrics handle single-class split gracefully (ovrRocAuc -> None)
        single_cls = compute_classification_metrics(
            np.array([0, 0]),
            np.array([[0.8, 0.1, 0.1], [0.7, 0.2, 0.1]]),
            DEFAULT_LABELS,
        )
        self.assertIsNone(single_cls["perClass"]["healthy_control"]["ovrRocAuc"])
        self.assertIsNone(single_cls["macroOvrRocAuc"])


class TestRespiratoryAnalyzerAndRegistry(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmp_dir = tempfile.TemporaryDirectory()
        cls.corpus_records = load_opc3_dataset(
            dataset_dir=Path(cls._tmp_dir.name) / "opc3",
            seed=20261226,
        )
        cls.extractor = EdgeVoiceExtractor.from_artifact(EDGE_ARTIFACT_PATH)
        cls.analyzer = RespiratoryScreeningAnalyzer(RESPIRATORY_ARTIFACT_PATH)

    @classmethod
    def tearDownClass(cls) -> None:
        cls._tmp_dir.cleanup()

    def _make_controller(self, db_path: Path | str = ":memory:", registry: AnalyzerRegistry | None = None) -> ScreeningApiController:
        repo = StudyCollectionRepository(db_path=db_path)
        self.addCleanup(repo.close)
        return ScreeningApiController(registry=registry, study_repository=repo)

    def test_low_snr_triggers_noisy_environment_recheck_immediately(self) -> None:
        payload = VoiceFeaturePayload.model_validate(_build_valid_payload_dict(snr_db=7.5))
        signal = self.analyzer.analyze(payload)
        self.assertEqual(signal.signalCode, "screening.noisy_environment_recheck")
        self.assertAlmostEqual(signal.confidence, 0.85, places=6)

        ctrl = self._make_controller()
        status, body = ctrl.handle_screen(
            json.dumps(_build_valid_payload_dict(snr_db=6.2)).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(status, 200)
        self.assertEqual(body["signalCode"], "screening.noisy_environment_recheck")
        self.assertIs(body["isMedicalDiagnosis"], False)

    def test_end_to_end_held_out_test_samples_and_signal_precedence(self) -> None:
        ctrl = self._make_controller()
        expected_map = {
            "healthy_control": "screening.normal_variation",
            "hoarseness_laryngitis": "screening.hoarseness_vocal_signal",
            "asthma_respiratory_rhythm": "screening.respiratory_rhythm_signal",
        }

        for label, expected_code in expected_map.items():
            with self.subTest(label=label):
                test_rec = next(
                    r for r in self.corpus_records if r.split == "test" and r.label == label
                )
                samples, sr = load_wav_mono_float64(test_rec.wav_path)
                buf = RawPcmBuffer(samples, sample_rate_hz=sr)
                payload = self.extractor.extract_payload(
                    buf,
                    idempotency_key=uuid.uuid4(),
                    pseudonymous_subject_id=SUBJECT_A,
                    platform="web",
                    recorded_at_utc=datetime(2026, 12, 26, 12, 0, 0, tzinfo=timezone.utc),
                )
                self.assertTrue(buf.is_wiped)

                direct_sig = self.analyzer.analyze(payload)
                self.assertEqual(direct_sig.signalCode, expected_code)
                self.assertTrue(direct_sig.advisoryVi.strip())
                self.assertTrue(direct_sig.advisoryEn.strip())

                status, resp = ctrl.handle_screen(payload.model_dump_json().encode("utf-8"), TOKEN_A)
                self.assertEqual(status, 200)
                self.assertIs(resp["isMedicalDiagnosis"], False)
                self.assertEqual(resp["signalCode"], expected_code)
                self.assertIn("respiratory_screening_v1", resp["analyzerVersions"])
                self.assertIn("vocal_stability_v1", resp["analyzerVersions"])

    def test_signal_precedence_ranks_respiratory_and_hoarseness_above_mild_fatigue(self) -> None:
        # Even if VocalStabilityAnalyzer has higher confidence on mild_vocal_fatigue_signal,
        # hoarseness_vocal_signal & respiratory_rhythm_signal must NOT be masked.
        for target_code in ("screening.hoarseness_vocal_signal", "screening.respiratory_rhythm_signal"):
            with self.subTest(target_code=target_code):
                reg = AnalyzerRegistry()
                reg.register(_StubAnalyzer("vocal_stability_v1", "screening.mild_vocal_fatigue_signal", 0.99))
                reg.register(_StubAnalyzer("respiratory_screening_v1", target_code, 0.55))
                ctrl = self._make_controller(registry=reg)

                status, resp = ctrl.handle_screen(
                    json.dumps(_build_valid_payload_dict()).encode("utf-8"),
                    TOKEN_A,
                )
                self.assertEqual(status, 200)
                self.assertEqual(resp["signalCode"], target_code)

        # Noisy recheck overrides respiratory_rhythm_signal
        reg_noisy = AnalyzerRegistry()
        reg_noisy.register(_StubAnalyzer("respiratory_screening_v1", "screening.respiratory_rhythm_signal", 0.99))
        reg_noisy.register(_StubAnalyzer("vocal_stability_v1", "screening.noisy_environment_recheck", 0.85))
        ctrl_noisy = self._make_controller(registry=reg_noisy)
        status, resp = ctrl_noisy.handle_screen(
            json.dumps(_build_valid_payload_dict()).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(status, 200)
        self.assertEqual(resp["signalCode"], "screening.noisy_environment_recheck")

    def test_legacy_payload_without_embedding_and_empty_registry_and_corrupt_artifact(self) -> None:
        # 1. Legacy v0.2/v0.3 payload with embedding=None succeeds via 0.0 z-score fallback
        legacy_payload = VoiceFeaturePayload.model_validate(
            _build_valid_payload_dict(with_embedding=False)
        )
        sig = self.analyzer.analyze(legacy_payload)
        self.assertTrue(sig.signalCode.startswith("screening."))
        self.assertTrue(0.0 <= sig.confidence <= 1.0)

        # 2. Empty AnalyzerRegistry handled gracefully without IndexError
        empty_ctrl = self._make_controller(registry=AnalyzerRegistry())
        status, resp = empty_ctrl.handle_screen(
            json.dumps(_build_valid_payload_dict(with_embedding=False)).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(status, 200)
        self.assertEqual(resp["signalCode"], "screening.normal_variation")
        self.assertEqual(resp["confidence"], 0.0)
        self.assertEqual(resp["signals"], [])
        self.assertIs(resp["isMedicalDiagnosis"], False)

        # 3. Malformed / non-finite artifact rejected on load
        base_artifact = json.loads(RESPIRATORY_ARTIFACT_PATH.read_text(encoding="utf-8"))
        with tempfile.TemporaryDirectory() as tmp:
            bad_temp_path = Path(tmp) / "bad_temp.json"
            bad_temp = json.loads(json.dumps(base_artifact))
            bad_temp["temperature"] = 0.0
            bad_temp_path.write_text(json.dumps(bad_temp), encoding="utf-8")
            with self.assertRaises(ValueError):
                RespiratoryScreeningAnalyzer(bad_temp_path)

            bad_shape_path = Path(tmp) / "bad_shape.json"
            bad_shape = json.loads(json.dumps(base_artifact))
            bad_shape["scalerMean62"] = bad_shape["scalerMean62"][:10]
            bad_shape_path.write_text(json.dumps(bad_shape), encoding="utf-8")
            with self.assertRaises(ValueError):
                RespiratoryMlpModel.from_artifact(bad_shape_path)

            bad_nan_path = Path(tmp) / "bad_nan.json"
            bad_nan = json.loads(json.dumps(base_artifact))
            bad_nan["weights"]["b3"][0] = float("nan")
            bad_nan_path.write_text(json.dumps(bad_nan, allow_nan=True), encoding="utf-8")
            with self.assertRaises(ValueError):
                RespiratoryMlpModel.from_artifact(bad_nan_path)


class TestStudyCollectionApiAndSecurity(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self._tmp_dir.name) / "isolated_study.db"
        self.repo = StudyCollectionRepository(db_path=self.db_path)
        self.controller = ScreeningApiController(
            registry=AnalyzerRegistry(),
            study_repository=self.repo,
        )

    def tearDown(self) -> None:
        self.repo.close()
        self._tmp_dir.cleanup()

    def test_study_record_happy_path_idempotency_and_summary(self) -> None:
        key_1 = str(uuid.uuid4())
        rec_1 = _build_study_record_dict(
            idempotency_key=key_1,
            task_id="daily_quest_v1",
            qc_status="ready",
            self_report_tags=["hoarseness", "fatigue"],
            signal_code="screening.hoarseness_vocal_signal",
        )
        raw_1 = json.dumps(rec_1).encode("utf-8")

        status1, body1 = self.controller.handle_submit_study_record(raw_1, TOKEN_A)
        self.assertEqual(status1, 201)
        self.assertEqual(body1["status"], "stored")
        self.assertIs(body1["deduplicated"], False)
        self.assertEqual(body1["idempotencyKey"], key_1)
        self.assertIs(body1["isMedicalDiagnosis"], False)

        # Retry with identical idempotencyKey -> 200 deduplicated
        status2, body2 = self.controller.handle_submit_study_record(raw_1, TOKEN_A)
        self.assertEqual(status2, 200)
        self.assertEqual(body2["status"], "deduplicated")
        self.assertIs(body2["deduplicated"], True)

        # Second distinct record on voice_postcard_v1 & study_pilot mode
        rec_2 = _build_study_record_dict(
            subject_id=SUBJECT_B,
            data_mode="study_pilot",
            task_id="voice_postcard_v1",
            qc_status="recheck",
            self_report_tags=["dyspnea"],
            signal_code="screening.respiratory_rhythm_signal",
        )
        status3, _ = self.controller.handle_submit_study_record(
            json.dumps(rec_2).encode("utf-8"),
            TOKEN_B,
        )
        self.assertEqual(status3, 201)

        # Summary unauthenticated -> 401
        s_unauth, _ = self.controller.handle_study_summary(None)
        self.assertEqual(s_unauth, 401)

        # Summary authenticated -> anonymized aggregate counts only
        s_ok, summary = self.controller.handle_study_summary(TOKEN_A)
        self.assertEqual(s_ok, 200)
        self.assertIs(summary["isMedicalDiagnosis"], False)
        self.assertEqual(summary["totalRecords"], 2)
        self.assertEqual(summary["byTask"], {"daily_quest_v1": 1, "voice_postcard_v1": 1})
        self.assertEqual(summary["byQcStatus"], {"ready": 1, "recheck": 1})
        self.assertEqual(summary["bySelfReportTag"], {"hoarseness": 1, "fatigue": 1, "dyspnea": 1})

        serialized_summary = json.dumps(summary)
        self.assertNotIn(SUBJECT_A, serialized_summary)
        self.assertNotIn(SUBJECT_B, serialized_summary)
        self.assertNotIn("mfccMean", serialized_summary)
        self.assertNotIn("embedding", serialized_summary)

    def test_study_record_rejects_auth_idor_consent_demo_blocked_and_schema_violations(self) -> None:
        base_rec = _build_study_record_dict()

        # Missing / invalid auth -> 401
        s, b = self.controller.handle_submit_study_record(json.dumps(base_rec).encode("utf-8"), None)
        self.assertEqual(s, 401)
        self.assertEqual(b["error"], "MISSING_TOKEN")

        s, b = self.controller.handle_submit_study_record(
            json.dumps(base_rec).encode("utf-8"), "Bearer invalid-short"
        )
        self.assertEqual(s, 401)

        # IDOR outer subject mismatch -> 403
        s, b = self.controller.handle_submit_study_record(
            json.dumps(_build_study_record_dict(subject_id=SUBJECT_B)).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 403)
        self.assertEqual(b["error"], "IDOR_SUBJECT_MISMATCH")

        # Cross-field featurePayload subject mismatch -> 403
        s, b = self.controller.handle_submit_study_record(
            json.dumps(
                _build_study_record_dict(subject_id=SUBJECT_A, feature_subject_id=SUBJECT_B)
            ).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 403)
        self.assertEqual(b["error"], "IDOR_SUBJECT_MISMATCH")

        # Cross-field idempotencyKey mismatch -> 422
        s, b = self.controller.handle_submit_study_record(
            json.dumps(
                _build_study_record_dict(
                    idempotency_key=str(uuid.uuid4()),
                    feature_idempotency_key=str(uuid.uuid4()),
                )
            ).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 422)
        self.assertEqual(b["error"], "IDEMPOTENCY_KEY_MISMATCH")

        # researchOptIn=False -> 403 CONSENT_REQUIRED
        s, b = self.controller.handle_submit_study_record(
            json.dumps(_build_study_record_dict(research_opt_in=False)).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 403)
        self.assertEqual(b["error"], "CONSENT_REQUIRED")

        # dataMode="demo" -> 400
        s, b = self.controller.handle_submit_study_record(
            json.dumps(_build_study_record_dict(data_mode="demo")).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 400)
        self.assertEqual(b["error"], "DEMO_DATA_EXCLUDED_FROM_STUDY")

        # qcStatus="blocked" -> 422
        s, b = self.controller.handle_submit_study_record(
            json.dumps(_build_study_record_dict(qc_status="blocked")).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 422)
        self.assertEqual(b["error"], "QC_BLOCKED_RECORD")

        # Extra / raw audio field -> 422
        with_raw_audio = _build_study_record_dict()
        with_raw_audio["rawAudio"] = "AAAA"
        s, _ = self.controller.handle_submit_study_record(
            json.dumps(with_raw_audio).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 422)

        # isMedicalDiagnosis=True -> 422
        s, _ = self.controller.handle_submit_study_record(
            json.dumps(_build_study_record_dict(is_medical_diagnosis=True)).encode("utf-8"),
            TOKEN_A,
        )
        self.assertEqual(s, 422)

        # > 64KB payload -> 413
        oversized = b"{" + b" " * (MAX_PAYLOAD_BYTES + 10) + b"}"
        s, b = self.controller.handle_submit_study_record(oversized, TOKEN_A)
        self.assertEqual(s, 413)
        self.assertEqual(b["error"], "PAYLOAD_TOO_LARGE")

        # Nothing invalid was persisted
        _, summary = self.controller.handle_study_summary(TOKEN_A)
        self.assertEqual(summary["totalRecords"], 0)

    def test_concurrent_thread_safe_study_writes(self) -> None:
        unique_keys = [str(uuid.uuid4()) for _ in range(12)]
        # Submit each key twice across threads to exercise both INSERT and idempotent dedup
        tasks = unique_keys + unique_keys[:6]

        def worker(key: str) -> tuple[int, dict[str, Any]]:
            rec = _build_study_record_dict(idempotency_key=key)
            return self.controller.handle_submit_study_record(
                json.dumps(rec).encode("utf-8"),
                TOKEN_A,
            )

        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(worker, tasks))

        statuses = [r[0] for r in results]
        self.assertEqual(statuses.count(201), 12)
        self.assertEqual(statuses.count(200), 6)

        _, summary = self.controller.handle_study_summary(TOKEN_A)
        self.assertEqual(summary["totalRecords"], 12)

    def test_log_scrubber_redacts_all_sensitive_and_study_keys(self) -> None:
        sample_log = {
            "schemaVersion": "1.0.0",
            "idempotencyKey": "11111111-2222-4333-8444-555555555555",
            "platform": "web",
            "authorization": "Bearer secret",
            "token": "abc",
            "rawAudio": "base64...",
            "wavBase64": "UklGR...",
            "wavBytes": "123",
            "pcmBytes": "456",
            "audioBytes": "789",
            "audioFile": "voice.wav",
            "selfReportTags": ["hoarseness"],
            "featurePayload": {"features": {"mfccMean": [1.0], "mfccStd": [0.5], "embedding": [0.1]}},
            "screeningSummary": {"signalCode": "screening.normal_variation"},
            "advisoryVi": "vi",
            "advisoryEn": "en",
        }
        scrubbed = PiiAndHealthLogScrubber.scrub(sample_log)
        self.assertEqual(scrubbed["schemaVersion"], "1.0.0")
        self.assertEqual(scrubbed["platform"], "web")
        for sensitive in (
            "authorization",
            "token",
            "rawAudio",
            "wavBase64",
            "wavBytes",
            "pcmBytes",
            "audioBytes",
            "audioFile",
            "selfReportTags",
            "featurePayload",
            "screeningSummary",
            "advisoryVi",
            "advisoryEn",
        ):
            self.assertEqual(scrubbed[sensitive], "[REDACTED]")

    def test_http_server_routes_and_pre_read_content_length_validation(self) -> None:
        server = create_server(host="127.0.0.1", port=0, controller=self.controller)

        class _KeepBytesIO(io.BytesIO):
            def __init__(self, initial: bytes = b"") -> None:
                super().__init__(initial)
                self.final_bytes = b""
                self.final_pos = 0

            def close(self) -> None:
                if not self.closed:
                    self.final_pos = self.tell()
                    self.final_bytes = self.getvalue()
                super().close()

        class _InMemorySocket:
            def __init__(self, raw_request: bytes) -> None:
                self.rfile = _KeepBytesIO(raw_request)
                self.wfile = _KeepBytesIO()

            def makefile(self, mode: str, *_args: object, **_kwargs: object) -> _KeepBytesIO:
                if "r" in mode:
                    return self.rfile
                return self.wfile

            def sendall(self, data: bytes) -> None:
                self.wfile.write(data)

            def setsockopt(self, *_args: object, **_kwargs: object) -> None:
                return None

            def settimeout(self, *_args: object, **_kwargs: object) -> None:
                return None

            def close(self) -> None:
                return None

        def dispatch_http(raw_request: bytes) -> tuple[int, dict[str, Any], bytes]:
            sock = _InMemorySocket(raw_request)
            server.RequestHandlerClass(sock, ("127.0.0.1", 0), server)
            raw_resp = sock.wfile.getvalue()
            head, body_bytes = raw_resp.split(b"\r\n\r\n", 1)
            status_line = head.split(b"\r\n", 1)[0].decode("ascii")
            status_code = int(status_line.split(" ", 2)[1])
            unread_bytes = raw_request[sock.rfile.final_pos :]
            return status_code, json.loads(body_bytes.decode("utf-8")), unread_bytes

        try:
            # 1. Health & query-string route normalization
            s1, b1, _ = dispatch_http(b"GET /v1/health?check=1 HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
            self.assertEqual(s1, 200)
            self.assertEqual(b1["status"], "ok")

            # 2. Study POST + GET summary over HTTP handler
            rec_bytes = json.dumps(_build_study_record_dict()).encode("utf-8")
            post_req = (
                f"POST /v1/study/records?source=test HTTP/1.1\r\n"
                f"Host: localhost\r\n"
                f"Content-Type: application/json\r\n"
                f"Authorization: {TOKEN_A}\r\n"
                f"Content-Length: {len(rec_bytes)}\r\n"
                f"Connection: close\r\n\r\n"
            ).encode("ascii") + rec_bytes
            s2, b2, _ = dispatch_http(post_req)
            self.assertEqual(s2, 201)
            self.assertEqual(b2["status"], "stored")

            get_sum_req = (
                f"GET /v1/study/summary?fmt=json HTTP/1.1\r\n"
                f"Host: localhost\r\n"
                f"Authorization: {TOKEN_A}\r\n"
                f"Connection: close\r\n\r\n"
            ).encode("ascii")
            s3, summary_body, _ = dispatch_http(get_sum_req)
            self.assertEqual(s3, 200)
            self.assertEqual(summary_body["totalRecords"], 1)

            # 3. Pre-read Content-Length validation (body sentinel remains unread)
            sentinel = b"UNREAD_BODY_SENTINEL"
            for raw_req, expected_code, expected_error in (
                (
                    b"POST /v1/study/records HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n" + sentinel,
                    400,
                    "INVALID_CONTENT_LENGTH",
                ),
                (
                    b"POST /v1/study/records HTTP/1.1\r\nHost: localhost\r\nContent-Length: -5\r\nConnection: close\r\n\r\n" + sentinel,
                    400,
                    "INVALID_CONTENT_LENGTH",
                ),
                (
                    b"POST /v1/study/records HTTP/1.1\r\nHost: localhost\r\nContent-Length: abc\r\nConnection: close\r\n\r\n" + sentinel,
                    400,
                    "INVALID_CONTENT_LENGTH",
                ),
                (
                    f"POST /v1/study/records HTTP/1.1\r\nHost: localhost\r\nContent-Length: {MAX_PAYLOAD_BYTES + 1}\r\nConnection: close\r\n\r\n".encode("ascii") + sentinel,
                    413,
                    "PAYLOAD_TOO_LARGE",
                ),
            ):
                with self.subTest(expected_code=expected_code, expected_error=expected_error):
                    status_code, body, unread = dispatch_http(raw_req)
                    self.assertEqual(status_code, expected_code)
                    self.assertEqual(body["error"], expected_error)
                    self.assertEqual(unread, sentinel)
        finally:
            server.server_close()


if __name__ == "__main__":
    unittest.main()
