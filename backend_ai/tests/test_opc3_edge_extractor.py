from __future__ import annotations

import json
import math
import tempfile
import unittest
import uuid
import wave
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

from domixi_ai.data.datasets.opc3_corpus import (
    BENCHMARK_LABELS,
    assign_speaker_splits,
    load_opc3_dataset,
    verify_speaker_split_isolation,
)
from domixi_ai.data.dsp.edge_voice_extractor import (
    EdgeVoiceExtractor,
    RawPcmGuard,
    load_wav_mono_float64,
    write_wav_mono_int16,
)
from domixi_ai.domain.contracts import VoiceFeaturePayload
from domixi_ai.domain.dsp.base import BaseEdgeVoiceExtractor, RawPcmBuffer

REPO_ROOT = Path(__file__).resolve().parents[2]
PLAN_PATH = REPO_ROOT / "docs" / "ai" / "OPC3_IMPLEMENTATION_AND_EVALUATION_PLAN.md"
VOICE_SCHEMA_PATH = REPO_ROOT / "docs" / "contracts" / "voice_feature_payload.schema.json"
STUDY_SCHEMA_PATH = REPO_ROOT / "docs" / "contracts" / "study_collection_record.schema.json"
EXTRACTOR_ARTIFACT_PATH = REPO_ROOT / "backend_ai" / "artifacts" / "edge_voice_extractor_v1.json"

FORBIDDEN_RAW_AUDIO_KEYS = frozenset(
    {
        "rawaudio",
        "wavbase64",
        "wavbytes",
        "pcmbytes",
        "audiobytes",
        "audiofile",
        "samples",
        "pcm",
        "wav",
    }
)


def _synthesize_voiced_pcm(
    sample_rate_hz: int,
    duration_sec: float = 2.0,
    f0_hz: float = 165.0,
    amplitude: float = 0.35,
) -> np.ndarray:
    """Deterministic harmonic voiced signal for black-box extraction checks."""
    n = int(round(duration_sec * sample_rate_hz))
    t = np.arange(n, dtype=np.float64) / float(sample_rate_hz)
    # Periodic multi-harmonic tone with mild syllabic envelope
    carrier = (
        0.65 * np.sin(2.0 * math.pi * f0_hz * t)
        + 0.25 * np.sin(2.0 * math.pi * (2.0 * f0_hz) * t)
        + 0.10 * np.sin(2.0 * math.pi * (3.0 * f0_hz) * t)
    )
    envelope = 0.85 + 0.15 * np.sin(2.0 * math.pi * 4.0 * t)
    return np.clip(amplitude * carrier * envelope, -0.95, 0.95)


def _collect_keys_recursive(obj: object) -> set[str]:
    keys: set[str] = set()
    if isinstance(obj, dict):
        for k, v in obj.items():
            keys.add(str(k).lower())
            keys.update(_collect_keys_recursive(v))
    elif isinstance(obj, list):
        for item in obj:
            keys.update(_collect_keys_recursive(item))
    return keys


class TestOPC3PlanAndContracts(unittest.TestCase):
    def test_opc3_plan_exists_and_references_datasets_and_splits(self) -> None:
        self.assertTrue(PLAN_PATH.is_file(), f"Missing plan file: {PLAN_PATH}")
        text = PLAN_PATH.read_text(encoding="utf-8")

        required_terms = [
            "VIVOS",
            "VietMed",
            "Saarbrücken",
            "PMC12328801",
            "DOMIXI Pilot Protocol",
            "daily_quest_v1",
            "voice_postcard_v1",
            "healthy_control",
            "hoarseness_laryngitis",
            "asthma_respiratory_rhythm",
            "noisy_unsuitable",
            "assign_speaker_splits",
            "speakerOverlapCount == 0",
            "isMedicalDiagnosis: false",
        ]
        for term in required_terms:
            with self.subTest(term=term):
                self.assertIn(term, text)

    def test_study_collection_record_schema_contract(self) -> None:
        self.assertTrue(STUDY_SCHEMA_PATH.is_file(), f"Missing schema: {STUDY_SCHEMA_PATH}")
        schema = json.loads(STUDY_SCHEMA_PATH.read_text(encoding="utf-8"))

        self.assertEqual(schema.get("type"), "object")
        self.assertIs(schema.get("additionalProperties"), False)

        props = schema.get("properties", {})
        self.assertIn("schemaVersion", props)
        self.assertEqual(props["schemaVersion"].get("const"), "1.0.0")

        expected_fields = {
            "schemaVersion",
            "idempotencyKey",
            "pseudonymousSubjectId",
            "researchOptIn",
            "dataMode",
            "taskId",
            "qcStatus",
            "selfReportTags",
            "featurePayload",
            "screeningSummary",
        }
        self.assertTrue(expected_fields.issubset(set(props.keys())))
        self.assertTrue(expected_fields.issubset(set(schema.get("required", []))))

        summary_schema = props["screeningSummary"]
        self.assertIs(summary_schema.get("additionalProperties"), False)
        self.assertIs(
            summary_schema["properties"]["isMedicalDiagnosis"].get("const"),
            False,
        )

    def test_voice_feature_payload_schema_contract(self) -> None:
        self.assertTrue(VOICE_SCHEMA_PATH.is_file(), f"Missing schema: {VOICE_SCHEMA_PATH}")
        schema = json.loads(VOICE_SCHEMA_PATH.read_text(encoding="utf-8"))

        self.assertEqual(schema.get("type"), "object")
        self.assertIs(schema.get("additionalProperties"), False)
        props = schema.get("properties", {})
        self.assertEqual(props["schemaVersion"].get("const"), "1.0.0")

        feat_props = props["features"]["properties"]
        self.assertEqual(feat_props["mfccMean"].get("minItems"), 13)
        self.assertEqual(feat_props["mfccStd"].get("minItems"), 13)
        self.assertEqual(feat_props["embedding"].get("minItems"), 32)
        self.assertEqual(feat_props["pitchF0Hz"].get("minimum"), 40)
        self.assertEqual(feat_props["pitchF0Hz"].get("maximum"), 1000)


class TestOPC3OfflineCorpusAndSplitIsolation(unittest.TestCase):
    def test_load_opc3_dataset_offline_into_temp_dir_and_split_isolation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            corpus_dir = Path(tmp) / "opc3_corpus"
            records = load_opc3_dataset(dataset_dir=corpus_dir, seed=20261226)

            self.assertEqual(len(records), 300)
            self.assertTrue((corpus_dir / "manifest.csv").is_file())
            self.assertTrue((corpus_dir / "corpus_meta.json").is_file())

            # Every WAV path resolves locally inside temp dir and is valid 16kHz mono PCM
            for rec in records[:10]:
                self.assertTrue(rec.wav_path.is_file())
                self.assertTrue(rec.wav_path.resolve().is_relative_to(corpus_dir.resolve()))
                with wave.open(str(rec.wav_path), "rb") as wf:
                    self.assertEqual(wf.getnchannels(), 1)
                    self.assertEqual(wf.getframerate(), 16000)

            clean_records = [r for r in records if not r.is_qc_calibration]
            qc_records = [r for r in records if r.is_qc_calibration]

            self.assertEqual(len(clean_records), 288)
            self.assertEqual(len(qc_records), 12)

            for label in BENCHMARK_LABELS:
                label_recs = [r for r in clean_records if r.label == label]
                self.assertEqual(len(label_recs), 96)
                self.assertEqual(len({r.participant_id for r in label_recs}), 16)

            # Verify split counts & strict speaker independence
            split_summary = verify_speaker_split_isolation(records)
            self.assertEqual(split_summary["speakerOverlapCount"], 0)
            self.assertEqual(split_summary["trainSpeakers"], 30)
            self.assertEqual(split_summary["validationSpeakers"], 9)
            self.assertEqual(split_summary["testSpeakers"], 9)

            train_recs = [r for r in records if r.split == "train"]
            val_recs = [r for r in records if r.split == "validation"]
            test_recs = [r for r in records if r.split == "test"]
            qc_split_recs = [r for r in records if r.split == "qc_calibration"]

            self.assertEqual(len(train_recs), 180)
            self.assertEqual(len(val_recs), 54)
            self.assertEqual(len(test_recs), 54)
            self.assertEqual(len(qc_split_recs), 12)

            # Confirm qc_calibration records are completely excluded from classifier splits
            for rec in qc_records:
                self.assertEqual(rec.split, "qc_calibration")
                self.assertEqual(rec.label, "noisy_unsuitable")
                self.assertNotIn(rec.split, ("train", "validation", "test"))

            # Reloading from existing manifest yields identical assignments
            reloaded = load_opc3_dataset(dataset_dir=corpus_dir, seed=20261226)
            self.assertEqual(
                [(r.record_id, r.participant_id, r.label, r.split) for r in records],
                [(r.record_id, r.participant_id, r.label, r.split) for r in reloaded],
            )

    def test_assign_and_verify_speaker_split_isolation_catches_leakage(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            corpus_dir = Path(tmp) / "opc3_leak_check"
            records = assign_speaker_splits(
                load_opc3_dataset(dataset_dir=corpus_dir, seed=20261226),
                seed=20261226,
            )
            train_rec = next(r for r in records if r.split == "train")
            val_idx = next(i for i, r in enumerate(records) if r.split == "validation")

            leaked = list(records)
            leaked[val_idx] = replace(leaked[val_idx], participant_id=train_rec.participant_id)

            with self.assertRaises(AssertionError):
                verify_speaker_split_isolation(leaked)


class TestEdgeVoiceExtractorArtifactAndPrivacy(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.schema = json.loads(VOICE_SCHEMA_PATH.read_text(encoding="utf-8"))
        cls.extractor = EdgeVoiceExtractor.from_artifact(EXTRACTOR_ARTIFACT_PATH)
        cls.fixed_ts = datetime(2026, 12, 26, 12, 0, 0, tzinfo=timezone.utc)
        cls.subject_id = "subj_opc3_anon_0001"

    def _assert_payload_matches_schema_constraints(
        self, payload: VoiceFeaturePayload, expected_sr: int
    ) -> None:
        data = payload.model_dump(mode="json")

        # Exact schema top-level keys (additionalProperties: false)
        expected_top = set(self.schema["required"])
        self.assertEqual(set(data.keys()), expected_top)
        self.assertEqual(data["schemaVersion"], "1.0.0")
        self.assertEqual(data["extractorVersion"], "0.4.0")
        self.assertEqual(data["pseudonymousSubjectId"], self.subject_id)

        # AudioMetrics constraints
        metrics = data["audioMetrics"]
        self.assertEqual(set(metrics.keys()), set(self.schema["properties"]["audioMetrics"]["required"]))
        self.assertGreaterEqual(metrics["durationMs"], 1000)
        self.assertLessEqual(metrics["durationMs"], 300000)
        self.assertEqual(metrics["sampleRateHz"], expected_sr)
        self.assertGreaterEqual(metrics["snrDb"], -30.0)
        self.assertLessEqual(metrics["snrDb"], 120.0)
        self.assertTrue(math.isfinite(metrics["snrDb"]))

        # AcousticFeatures constraints
        feats = data["features"]
        self.assertEqual(
            set(feats.keys()),
            {"mfccMean", "mfccStd", "pitchF0Hz", "jitterPercent", "shimmerPercent", "embedding"},
        )
        self.assertEqual(len(feats["mfccMean"]), 13)
        self.assertEqual(len(feats["mfccStd"]), 13)
        self.assertEqual(len(feats["embedding"]), 32)
        self.assertTrue(all(math.isfinite(v) for v in feats["mfccMean"]))
        self.assertTrue(all(math.isfinite(v) for v in feats["mfccStd"]))
        self.assertTrue(all(math.isfinite(v) for v in feats["embedding"]))

        self.assertGreaterEqual(feats["pitchF0Hz"], 40.0)
        self.assertLessEqual(feats["pitchF0Hz"], 1000.0)
        self.assertGreaterEqual(feats["jitterPercent"], 0.0)
        self.assertLessEqual(feats["jitterPercent"], 100.0)
        self.assertGreaterEqual(feats["shimmerPercent"], 0.0)
        self.assertLessEqual(feats["shimmerPercent"], 100.0)

        # Strict Edge-First Privacy: zero raw audio keys and well within 64 KB limit
        all_keys = _collect_keys_recursive(data)
        self.assertTrue(all_keys.isdisjoint(FORBIDDEN_RAW_AUDIO_KEYS))
        encoded = json.dumps(data).encode("utf-8")
        self.assertLessEqual(len(encoded), 64 * 1024)

    def test_artifact_loads_cleanly_with_valid_metadata(self) -> None:
        self.assertIsInstance(self.extractor, BaseEdgeVoiceExtractor)
        self.assertEqual(self.extractor.extractor_version, "0.4.0")

        raw_artifact = json.loads(EXTRACTOR_ARTIFACT_PATH.read_text(encoding="utf-8"))
        self.assertEqual(raw_artifact["schemaVersion"], "1.0.0")
        self.assertEqual(raw_artifact["artifactType"], "edge_voice_extractor")
        self.assertEqual(len(raw_artifact["scalerMean49"]), 49)
        self.assertEqual(len(raw_artifact["scalerStd49"]), 49)
        self.assertEqual(len(raw_artifact["domainIndices16"]), 16)
        self.assertEqual(len(raw_artifact["projectionWeights16x49"]), 16)
        self.assertEqual(len(raw_artifact["projectionBias16"]), 16)
        self.assertEqual(len(raw_artifact["embeddingNames32"]), 32)

    def test_extracts_valid_payload_for_16khz_and_44100hz_wav_inputs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            for sr, platform in ((16000, "android"), (44100, "ios")):
                with self.subTest(sample_rate_hz=sr, platform=platform):
                    wav_path = Path(tmp) / f"voice_{sr}.wav"
                    synth = _synthesize_voiced_pcm(sample_rate_hz=sr, duration_sec=2.2, f0_hz=165.0)
                    write_wav_mono_int16(wav_path, synth, sample_rate_hz=sr)

                    samples, loaded_sr = load_wav_mono_float64(wav_path)
                    self.assertEqual(loaded_sr, sr)

                    buf = RawPcmBuffer(samples, sample_rate_hz=loaded_sr)
                    key = uuid.uuid4()
                    payload = self.extractor.extract_payload(
                        buf,
                        idempotency_key=key,
                        pseudonymous_subject_id=self.subject_id,
                        platform=platform,
                        recorded_at_utc=self.fixed_ts,
                        client_timezone_offset_minutes=420,
                    )

                    self._assert_payload_matches_schema_constraints(payload, expected_sr=sr)
                    # Reasonable F0 estimate around 165 Hz across both 16kHz and 44.1kHz
                    self.assertAlmostEqual(payload.features.pitchF0Hz, 165.0, delta=15.0)

                    # Buffer wiped in finally on valid extraction
                    self.assertTrue(buf.is_wiped)
                    with self.assertRaises(RuntimeError):
                        buf.read_samples()

    def test_rejects_invalid_silent_and_corrupt_audio_and_wipes_buffer(self) -> None:
        cases = [
            ("empty_buffer", np.array([], dtype=np.float64), 16000),
            ("too_short_500ms", _synthesize_voiced_pcm(16000, duration_sec=0.5), 16000),
            ("too_long_301s", np.full(16000 * 301, 0.05, dtype=np.float64), 16000),
            ("silent_zeros", np.zeros(16000 * 2, dtype=np.float64), 16000),
            ("nan_corrupt", np.concatenate([_synthesize_voiced_pcm(16000, 1.5), np.array([math.nan])]), 16000),
            ("inf_corrupt", np.concatenate([_synthesize_voiced_pcm(16000, 1.5), np.array([math.inf])]), 16000),
            ("unsupported_sample_rate_8khz", _synthesize_voiced_pcm(8000, duration_sec=2.0), 8000),
        ]

        for name, samples, sr in cases:
            with self.subTest(case=name):
                buf = RawPcmBuffer(samples, sample_rate_hz=sr)
                # Inspect internal array reference before extraction to verify zeroing in RAM
                internal_arr = buf.read_samples()
                with self.assertRaises(ValueError):
                    self.extractor.extract_payload(
                        buf,
                        idempotency_key=uuid.uuid4(),
                        pseudonymous_subject_id=self.subject_id,
                        platform="web",
                        recorded_at_utc=self.fixed_ts,
                    )

                # Strict Edge-First Privacy: wipe() runs in finally even when extraction fails
                self.assertTrue(buf.is_wiped)
                if internal_arr.size > 0:
                    self.assertTrue(np.all(internal_arr == 0.0))
                with self.assertRaises(RuntimeError):
                    buf.read_samples()

    def test_audio_guard_quality_gate_categories(self) -> None:
        clean = _synthesize_voiced_pcm(16000, duration_sec=2.0, amplitude=0.35)
        self.assertEqual(self.extractor.evaluate_quality(clean, 16000).status, "ready")

        silent = np.zeros(16000 * 2, dtype=np.float64)
        self.assertEqual(RawPcmGuard.evaluate(silent, 16000).status, "blocked")

        clipped = np.clip(4.0 * _synthesize_voiced_pcm(16000, duration_sec=2.0, amplitude=0.5), -1.0, 1.0)
        clipped_qc = RawPcmGuard.evaluate(clipped, 16000)
        self.assertEqual(clipped_qc.status, "recheck")
        self.assertEqual(clipped_qc.reason_code, "CLIPPING_DETECTED")

        # High constant noise floor relative to signal -> snrDb < 8.0 dB -> recheck
        rng = np.random.default_rng(20261226)
        low_snr = np.clip(
            0.015 * np.sin(2.0 * math.pi * 165.0 * np.arange(32000) / 16000.0)
            + rng.normal(0.0, 0.012, size=32000),
            -0.95,
            0.95,
        )
        low_snr_qc = RawPcmGuard.evaluate(low_snr, 16000)
        self.assertEqual(low_snr_qc.status, "recheck")
        self.assertEqual(low_snr_qc.reason_code, "LOW_SNR_NOISY")

        nan_pcm = np.array([0.1, math.nan] * 8000, dtype=np.float64)
        self.assertEqual(RawPcmGuard.evaluate(nan_pcm, 16000).status, "blocked")

    def test_extraction_is_deterministic_across_repeated_runs(self) -> None:
        pcm = _synthesize_voiced_pcm(44100, duration_sec=2.5, f0_hz=190.0, amplitude=0.32)
        key = uuid.UUID("11111111-2222-4333-8444-555555555555")

        extractor_a = EdgeVoiceExtractor.from_artifact(EXTRACTOR_ARTIFACT_PATH)
        extractor_b = EdgeVoiceExtractor.from_artifact(EXTRACTOR_ARTIFACT_PATH)

        raw_a = extractor_a.extract_raw_49(pcm, 44100)
        raw_b = extractor_b.extract_raw_49(pcm, 44100)
        self.assertTrue(np.array_equal(raw_a, raw_b))

        payload_a = extractor_a.extract_payload(
            RawPcmBuffer(pcm, sample_rate_hz=44100),
            idempotency_key=key,
            pseudonymous_subject_id=self.subject_id,
            platform="web",
            recorded_at_utc=self.fixed_ts,
            client_timezone_offset_minutes=420,
        )
        payload_b = extractor_b.extract_payload(
            RawPcmBuffer(pcm, sample_rate_hz=44100),
            idempotency_key=key,
            pseudonymous_subject_id=self.subject_id,
            platform="web",
            recorded_at_utc=self.fixed_ts,
            client_timezone_offset_minutes=420,
        )
        self.assertEqual(payload_a.model_dump(mode="json"), payload_b.model_dump(mode="json"))


if __name__ == "__main__":
    unittest.main()
