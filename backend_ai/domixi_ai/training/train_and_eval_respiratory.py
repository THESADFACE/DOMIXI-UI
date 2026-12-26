from __future__ import annotations

import argparse
import json
import uuid
from pathlib import Path
from typing import Any

import numpy as np

from ..data.datasets.opc3_corpus import (
    BENCHMARK_LABELS,
    OPC3Record,
    assign_speaker_splits,
    load_opc3_dataset,
    verify_speaker_split_isolation,
)
from ..data.dsp.edge_voice_extractor import (
    EdgeVoiceExtractor,
    RawPcmGuard,
    load_wav_mono_float64,
)
from ..data.models.respiratory_mlp import (
    MultinomialLogisticBaseline,
    RespiratoryMlpModel,
    compute_classification_metrics,
    payload_to_vector_62,
)
from ..domain.dsp.base import RawPcmBuffer

BACKEND_AI_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_EDGE_ARTIFACT_PATH = BACKEND_AI_ROOT / "artifacts" / "edge_voice_extractor_v1.json"
DEFAULT_RESPIRATORY_ARTIFACT_PATH = BACKEND_AI_ROOT / "artifacts" / "respiratory_predictor_v1.json"
DEFAULT_EVAL_REPORT_PATH = BACKEND_AI_ROOT / "artifacts" / "eval_report_v1.json"

LABEL_TO_INDEX: dict[str, int] = {label: idx for idx, label in enumerate(BENCHMARK_LABELS)}


def _extract_payload_matrix(
    records: list[OPC3Record],
    extractor: EdgeVoiceExtractor,
) -> tuple[np.ndarray, np.ndarray, float]:
    sorted_recs = sorted(records, key=lambda r: r.record_id)
    vectors: list[np.ndarray] = []
    labels: list[int] = []
    qc_ready_count = 0

    for rec in sorted_recs:
        samples, sr = load_wav_mono_float64(rec.wav_path)
        qc = RawPcmGuard.evaluate(samples, sr)
        if qc.status == "ready":
            qc_ready_count += 1

        buf = RawPcmBuffer(samples, sample_rate_hz=sr)
        payload = extractor.extract_payload(
            buf,
            idempotency_key=uuid.uuid5(uuid.NAMESPACE_DNS, f"domixi-opc3:{rec.record_id}"),
            pseudonymous_subject_id=f"opc3_subject_{rec.participant_id}",
            platform="web",
        )
        if not buf.is_wiped:
            raise RuntimeError("RawPcmBuffer must be wiped immediately after extract_payload().")
        vec_62, _ = payload_to_vector_62(payload)
        vectors.append(vec_62)
        labels.append(LABEL_TO_INDEX[rec.label])

    qc_pass_rate = float(qc_ready_count / max(1, len(sorted_recs)))
    return np.vstack(vectors), np.asarray(labels, dtype=np.int64), qc_pass_rate


def _evaluate_qc_calibration(qc_records: list[OPC3Record]) -> tuple[int, int]:
    sorted_qc = sorted(qc_records, key=lambda r: r.record_id)
    blocked_or_recheck = 0
    for rec in sorted_qc:
        samples, sr = load_wav_mono_float64(rec.wav_path)
        qc = RawPcmGuard.evaluate(samples, sr)
        if qc.status in ("blocked", "recheck"):
            blocked_or_recheck += 1
    return len(sorted_qc), blocked_or_recheck


def _run_single_training_pass(
    *,
    x_train: np.ndarray,
    y_train: np.ndarray,
    x_val: np.ndarray,
    y_val: np.ndarray,
    x_test: np.ndarray,
    y_test: np.ndarray,
    provenance: str,
    seed: int,
) -> tuple[
    RespiratoryMlpModel,
    MultinomialLogisticBaseline,
    dict[str, Any],
    dict[str, Any],
    dict[str, Any],
    dict[str, Any],
    dict[str, Any],
]:
    scaler_mean_62 = np.mean(x_train, axis=0)
    scaler_std_62 = np.maximum(np.std(x_train, axis=0, ddof=0), 1e-6)

    baseline = MultinomialLogisticBaseline.fit(
        x_train,
        y_train,
        x_val,
        y_val,
        scaler_mean_62=scaler_mean_62,
        scaler_std_62=scaler_std_62,
        seed=seed,
    )
    mlp_model, train_info = RespiratoryMlpModel.fit(
        x_train,
        y_train,
        x_val,
        y_val,
        scaler_mean_62=scaler_mean_62,
        scaler_std_62=scaler_std_62,
        seed=seed,
        labels=BENCHMARK_LABELS,
        provenance=provenance,
    )

    val_probs = mlp_model.predict_probs_from_raw(x_val)
    test_probs = mlp_model.predict_probs_from_raw(x_test)
    val_metrics = compute_classification_metrics(y_val, val_probs, BENCHMARK_LABELS)
    test_metrics = compute_classification_metrics(y_test, test_probs, BENCHMARK_LABELS)

    base_val_metrics = compute_classification_metrics(
        y_val, baseline.predict_probs(x_val), BENCHMARK_LABELS
    )
    base_test_metrics = compute_classification_metrics(
        y_test, baseline.predict_probs(x_test), BENCHMARK_LABELS
    )

    return (
        mlp_model,
        baseline,
        train_info,
        val_metrics,
        test_metrics,
        base_val_metrics,
        base_test_metrics,
    )


def _max_weight_diff(a: RespiratoryMlpModel, b: RespiratoryMlpModel) -> float:
    pairs = [
        (a.scaler_mean_62, b.scaler_mean_62),
        (a.scaler_std_62, b.scaler_std_62),
        (a.w1, b.w1),
        (a.b1, b.b1),
        (a.w2, b.w2),
        (a.b2, b.b2),
        (a.w3, b.w3),
        (a.b3, b.b3),
        (np.array([a.temperature]), np.array([b.temperature])),
    ]
    return float(max(float(np.max(np.abs(x - y))) for x, y in pairs))


def _max_metric_diff(m1: dict[str, Any], m2: dict[str, Any]) -> float:
    diffs: list[float] = [
        abs(float(m1["accuracy"]) - float(m2["accuracy"])),
        abs(float(m1["macroF1"]) - float(m2["macroF1"])),
        abs(float(m1["weightedF1"]) - float(m2["weightedF1"])),
    ]
    if m1.get("macroOvrRocAuc") is not None and m2.get("macroOvrRocAuc") is not None:
        diffs.append(abs(float(m1["macroOvrRocAuc"]) - float(m2["macroOvrRocAuc"])))
    for lbl in m1["perClass"]:
        c1 = m1["perClass"][lbl]
        c2 = m2["perClass"][lbl]
        for key in ("precision", "recall", "f1"):
            diffs.append(abs(float(c1[key]) - float(c2[key])))
        if c1.get("ovrRocAuc") is not None and c2.get("ovrRocAuc") is not None:
            diffs.append(abs(float(c1["ovrRocAuc"]) - float(c2["ovrRocAuc"])))
    return float(max(diffs))


def train_and_eval_respiratory(
    *,
    dataset_dir: Path | str | None = None,
    edge_artifact_path: Path | str = DEFAULT_EDGE_ARTIFACT_PATH,
    model_output_path: Path | str = DEFAULT_RESPIRATORY_ARTIFACT_PATH,
    report_output_path: Path | str = DEFAULT_EVAL_REPORT_PATH,
    seed: int = 20261226,
) -> dict[str, Any]:
    """Train Stage 2 calibrated Respiratory MLP, verify determinism, and export model + eval report."""
    records = load_opc3_dataset(dataset_dir=dataset_dir, seed=seed)
    records = assign_speaker_splits(records, seed=seed)
    leakage = verify_speaker_split_isolation(records)
    if leakage["speakerOverlapCount"] != 0:
        raise AssertionError("Speaker leakage detected across splits.")

    train_recs = [r for r in records if r.split == "train"]
    val_recs = [r for r in records if r.split == "validation"]
    test_recs = [r for r in records if r.split == "test"]
    qc_recs = [r for r in records if r.split == "qc_calibration"]

    if not train_recs or not val_recs or not test_recs:
        raise ValueError("Train, validation, and test splits must all be non-empty.")

    extractor = EdgeVoiceExtractor.from_artifact(edge_artifact_path)

    x_train, y_train, train_qc_pass = _extract_payload_matrix(train_recs, extractor)
    x_val, y_val, val_qc_pass = _extract_payload_matrix(val_recs, extractor)
    x_test, y_test, test_qc_pass = _extract_payload_matrix(test_recs, extractor)

    clean_total = len(train_recs) + len(val_recs) + len(test_recs)
    clean_ready = (
        train_qc_pass * len(train_recs)
        + val_qc_pass * len(val_recs)
        + test_qc_pass * len(test_recs)
    )
    qc_pass_rate_on_clean = float(clean_ready / max(1, clean_total))

    noisy_tested, blocked_or_recheck = _evaluate_qc_calibration(qc_recs)

    provenances = sorted({r.provenance for r in train_recs})
    provenance = provenances[0] if len(provenances) == 1 else "mixed_local"

    # Run 1
    (
        mlp_1,
        _base_1,
        train_info_1,
        val_metrics_1,
        test_metrics_1,
        base_val_metrics_1,
        base_test_metrics_1,
    ) = _run_single_training_pass(
        x_train=x_train,
        y_train=y_train,
        x_val=x_val,
        y_val=y_val,
        x_test=x_test,
        y_test=y_test,
        provenance=provenance,
        seed=seed,
    )

    # Clean 2nd-run verification asserting zero weight & metric drift
    (
        mlp_2,
        _base_2,
        _train_info_2,
        val_metrics_2,
        test_metrics_2,
        _base_val_2,
        _base_test_2,
    ) = _run_single_training_pass(
        x_train=x_train,
        y_train=y_train,
        x_val=x_val,
        y_val=y_val,
        x_test=x_test,
        y_test=y_test,
        provenance=provenance,
        seed=seed,
    )

    max_weight_diff = _max_weight_diff(mlp_1, mlp_2)
    max_metric_diff = max(
        _max_metric_diff(val_metrics_1, val_metrics_2),
        _max_metric_diff(test_metrics_1, test_metrics_2),
    )
    if max_weight_diff != 0.0 or max_metric_diff != 0.0:
        raise AssertionError(
            f"Reproducibility check failed: maxWeightDiff={max_weight_diff}, "
            f"maxMetricDiff={max_metric_diff}"
        )

    saved_model_path = mlp_1.save_artifact(model_output_path)

    report: dict[str, Any] = {
        "schemaVersion": "1.0.0",
        "experimentId": "opc3_respiratory_mlp_v1",
        "modelVersion": mlp_1.model_version,
        "edgeExtractorVersion": extractor.extractor_version,
        "seed": int(seed),
        "provenanceSummary": {
            "primaryProvenance": provenance,
            "allProvenances": sorted({r.provenance for r in records}),
            "taskIds": sorted({r.task_id for r in records}),
            "totalCleanSamples": clean_total,
            "totalQcCalibrationSamples": noisy_tested,
        },
        "splits": {
            "train": {
                "samples": len(train_recs),
                "speakers": leakage["trainSpeakers"],
            },
            "validation": {
                "samples": len(val_recs),
                "speakers": leakage["validationSpeakers"],
            },
            "test": {
                "samples": len(test_recs),
                "speakers": leakage["testSpeakers"],
            },
            "qcCalibration": {
                "samples": noisy_tested,
                "excludedFromClassifier": True,
            },
            "leakageCheck": {
                **leakage,
                "passed": leakage["speakerOverlapCount"] == 0,
            },
        },
        "training": train_info_1,
        "calibration": {
            "method": "temperature_scaling",
            "temperature": float(mlp_1.temperature),
            "fittedOnSplit": "validation",
        },
        "validationMetrics": val_metrics_1,
        "testMetrics": test_metrics_1,
        "baselineComparison": {
            "baselineModel": "multinomial_logistic_62x3",
            "validation": base_val_metrics_1,
            "test": base_test_metrics_1,
            "mlpMinusBaselineTestAccuracy": float(
                test_metrics_1["accuracy"] - base_test_metrics_1["accuracy"]
            ),
            "mlpMinusBaselineTestMacroF1": float(
                test_metrics_1["macroF1"] - base_test_metrics_1["macroF1"]
            ),
        },
        "qcGateMetrics": {
            "noisySamplesTested": noisy_tested,
            "blockedOrRecheckCount": blocked_or_recheck,
            "qcPassRateOnClean": qc_pass_rate_on_clean,
        },
        "reproducibility": {
            "verified": True,
            "maxWeightDiff": max_weight_diff,
            "maxMetricDiff": max_metric_diff,
        },
        "isMedicalDiagnosis": False,
    }

    report_path = Path(report_output_path)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    with report_path.open("w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
        f.write("\n")

    return {
        "modelArtifactPath": str(saved_model_path),
        "evalReportPath": str(report_path),
        "report": report,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Train and evaluate Stage 2 DOMIXI Respiratory Screening MLP."
    )
    parser.add_argument("--dataset-dir", type=Path, default=None, help="Optional local OPC_3 dataset dir.")
    parser.add_argument(
        "--edge-artifact",
        type=Path,
        default=DEFAULT_EDGE_ARTIFACT_PATH,
        help="Path to edge_voice_extractor_v1.json.",
    )
    parser.add_argument(
        "--model-output",
        type=Path,
        default=DEFAULT_RESPIRATORY_ARTIFACT_PATH,
        help="Output path for respiratory_predictor_v1.json.",
    )
    parser.add_argument(
        "--report-output",
        type=Path,
        default=DEFAULT_EVAL_REPORT_PATH,
        help="Output path for eval_report_v1.json.",
    )
    parser.add_argument("--seed", type=int, default=20261226, help="Deterministic RNG seed.")
    args = parser.parse_args(argv)

    result = train_and_eval_respiratory(
        dataset_dir=args.dataset_dir,
        edge_artifact_path=args.edge_artifact,
        model_output_path=args.model_output,
        report_output_path=args.report_output,
        seed=args.seed,
    )
    rep = result["report"]
    tm = rep["testMetrics"]
    vm = rep["validationMetrics"]
    print(
        f"[train_and_eval_respiratory] Saved {result['modelArtifactPath']} & {result['evalReportPath']} | "
        f"valAcc={vm['accuracy']:.4f}, valF1={vm['macroF1']:.4f}, "
        f"testAcc={tm['accuracy']:.4f}, testF1={tm['macroF1']:.4f}, "
        f"testAUC={tm['macroOvrRocAuc']:.4f}, temp={rep['calibration']['temperature']:.4f}, "
        f"repro={rep['reproducibility']['verified']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
