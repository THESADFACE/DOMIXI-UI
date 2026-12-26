from __future__ import annotations

import argparse
import math
from dataclasses import dataclass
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
    DOMAIN_INDICES_16,
    EdgeVoiceExtractor,
    load_wav_mono_float64,
)
from ..domain.dsp.base import EdgeDspConfig, RawPcmBuffer

BACKEND_AI_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_EDGE_ARTIFACT_PATH = BACKEND_AI_ROOT / "artifacts" / "edge_voice_extractor_v1.json"

LABEL_TO_INDEX: dict[str, int] = {label: idx for idx, label in enumerate(BENCHMARK_LABELS)}


def _softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits, axis=1, keepdims=True)
    exps = np.exp(shifted)
    return exps / np.sum(exps, axis=1, keepdims=True)


def _cross_entropy(probs: np.ndarray, y_idx: np.ndarray) -> float:
    n = int(y_idx.shape[0])
    p_true = np.clip(probs[np.arange(n), y_idx], 1e-12, 1.0)
    return float(-np.mean(np.log(p_true)))


def _extract_raw_matrix(
    records: list[OPC3Record],
    extractor: EdgeVoiceExtractor,
) -> tuple[np.ndarray, np.ndarray]:
    sorted_recs = sorted(records, key=lambda r: r.record_id)
    features: list[np.ndarray] = []
    labels: list[int] = []

    for rec in sorted_recs:
        samples, sr = load_wav_mono_float64(rec.wav_path)
        buf = RawPcmBuffer(samples, sample_rate_hz=sr)
        try:
            raw_49 = extractor.extract_raw_49(buf.read_samples(), buf.sample_rate_hz)
        finally:
            buf.wipe()
        features.append(raw_49)
        labels.append(LABEL_TO_INDEX[rec.label])

    return np.vstack(features), np.asarray(labels, dtype=np.int64)


@dataclass
class _AdamState:
    m: np.ndarray
    v: np.ndarray
    t: int = 0


def _adam_step(
    param: np.ndarray,
    grad: np.ndarray,
    state: _AdamState,
    *,
    lr: float = 4e-3,
    beta1: float = 0.9,
    beta2: float = 0.999,
    eps: float = 1e-8,
) -> None:
    state.t += 1
    state.m = beta1 * state.m + (1.0 - beta1) * grad
    state.v = beta2 * state.v + (1.0 - beta2) * (grad * grad)
    m_hat = state.m / (1.0 - (beta1 ** state.t))
    v_hat = state.v / (1.0 - (beta2 ** state.t))
    param -= lr * m_hat / (np.sqrt(v_hat) + eps)


def train_edge_extractor(
    *,
    dataset_dir: Path | str | None = None,
    output_path: Path | str = DEFAULT_EDGE_ARTIFACT_PATH,
    seed: int = 20261226,
    max_epochs: int = 300,
    patience: int = 35,
    l2_reg: float = 1e-3,
    lr: float = 4e-3,
    batch_size: int = 32,
) -> dict[str, Any]:
    """Train Stage 1 supervised bottleneck MLP (`49 -> tanh(16) -> 3`) and export artifact JSON."""
    rng = np.random.default_rng(int(seed))
    records = load_opc3_dataset(dataset_dir=dataset_dir, seed=seed)
    records = assign_speaker_splits(records, seed=seed)
    leakage = verify_speaker_split_isolation(records)

    train_recs = [r for r in records if r.split == "train"]
    val_recs = [r for r in records if r.split == "validation"]
    if not train_recs or not val_recs:
        raise ValueError("Train and validation splits must both be non-empty.")

    # Raw 49-dim DSP extraction (test split is NEVER touched here)
    base_extractor = EdgeVoiceExtractor(config=EdgeDspConfig(), seed=seed)
    x_train_raw, y_train = _extract_raw_matrix(train_recs, base_extractor)
    x_val_raw, y_val = _extract_raw_matrix(val_recs, base_extractor)

    # Fit scaler strictly on train split ONLY
    scaler_mean = np.mean(x_train_raw, axis=0)
    scaler_std = np.maximum(np.std(x_train_raw, axis=0, ddof=0), 1e-6)

    z_train = np.clip((x_train_raw - scaler_mean) / scaler_std, -8.0, 8.0)
    z_val = np.clip((x_val_raw - scaler_mean) / scaler_std, -8.0, 8.0)

    # Pure-NumPy bottleneck MLP: 49 -> tanh(16) -> 3
    d_in, d_hid, d_out = 49, 16, len(BENCHMARK_LABELS)
    lim1 = math.sqrt(6.0 / (d_in + d_hid))
    lim2 = math.sqrt(6.0 / (d_hid + d_out))
    w1 = rng.uniform(-lim1, lim1, size=(d_hid, d_in))
    b1 = np.zeros(d_hid, dtype=np.float64)
    w2 = rng.uniform(-lim2, lim2, size=(d_out, d_hid))
    b2 = np.zeros(d_out, dtype=np.float64)

    states = {
        "w1": _AdamState(np.zeros_like(w1), np.zeros_like(w1)),
        "b1": _AdamState(np.zeros_like(b1), np.zeros_like(b1)),
        "w2": _AdamState(np.zeros_like(w2), np.zeros_like(w2)),
        "b2": _AdamState(np.zeros_like(b2), np.zeros_like(b2)),
    }

    n_train = int(z_train.shape[0])
    best_val_loss = float("inf")
    best_epoch = 0
    best_w1 = w1.copy()
    best_b1 = b1.copy()
    best_w2 = w2.copy()
    best_b2 = b2.copy()
    epochs_no_improve = 0

    for epoch in range(1, max_epochs + 1):
        perm = rng.permutation(n_train)
        for start in range(0, n_train, batch_size):
            idx = perm[start : start + batch_size]
            xb = z_train[idx]
            yb = y_train[idx]
            bs = float(idx.shape[0])

            # Forward
            h = np.tanh(xb @ w1.T + b1[None, :])  # (B, 16)
            logits = h @ w2.T + b2[None, :]  # (B, 3)
            probs = _softmax(logits)

            # Backward
            d_logits = probs.copy()
            d_logits[np.arange(idx.shape[0]), yb] -= 1.0
            d_logits /= bs

            grad_w2 = d_logits.T @ h + l2_reg * w2
            grad_b2 = np.sum(d_logits, axis=0)

            d_h = d_logits @ w2
            d_pre = d_h * (1.0 - h * h)
            grad_w1 = d_pre.T @ xb + l2_reg * w1
            grad_b1 = np.sum(d_pre, axis=0)

            _adam_step(w2, grad_w2, states["w2"], lr=lr)
            _adam_step(b2, grad_b2, states["b2"], lr=lr)
            _adam_step(w1, grad_w1, states["w1"], lr=lr)
            _adam_step(b1, grad_b1, states["b1"], lr=lr)

        # Validation evaluation for early stopping
        h_val = np.tanh(z_val @ w1.T + b1[None, :])
        val_logits = h_val @ w2.T + b2[None, :]
        val_probs = _softmax(val_logits)
        val_ce = _cross_entropy(val_probs, y_val)

        if val_ce < best_val_loss - 1e-6:
            best_val_loss = val_ce
            best_epoch = epoch
            best_w1 = w1.copy()
            best_b1 = b1.copy()
            best_w2 = w2.copy()
            best_b2 = b2.copy()
            epochs_no_improve = 0
        else:
            epochs_no_improve += 1
            if epochs_no_improve >= patience:
                break

    # Final validation accuracy of the bottleneck probe
    h_val_best = np.tanh(z_val @ best_w1.T + best_b1[None, :])
    val_preds = np.argmax(h_val_best @ best_w2.T + best_b2[None, :], axis=1)
    val_acc = float(np.mean(val_preds == y_val))

    provenance_values = sorted({r.provenance for r in train_recs})
    provenance = provenance_values[0] if len(provenance_values) == 1 else "mixed_local"

    trained_extractor = EdgeVoiceExtractor(
        config=EdgeDspConfig(),
        scaler_mean_49=scaler_mean,
        scaler_std_49=scaler_std,
        domain_indices_16=DOMAIN_INDICES_16,
        projection_weights_16x49=best_w1,
        projection_bias_16=best_b1,
        provenance=provenance,
        seed=seed,
    )
    saved_path = trained_extractor.save_artifact(output_path)

    return {
        "artifactPath": str(saved_path),
        "seed": int(seed),
        "trainSamples": len(train_recs),
        "validationSamples": len(val_recs),
        "bestEpoch": int(best_epoch),
        "bestValidationLoss": float(best_val_loss),
        "validationProbeAccuracy": float(val_acc),
        "leakageCheck": leakage,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Train Stage 1 DOMIXI Edge Voice Feature Extractor.")
    parser.add_argument("--dataset-dir", type=Path, default=None, help="Optional local OPC_3 dataset directory.")
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_EDGE_ARTIFACT_PATH,
        help="Output path for edge_voice_extractor_v1.json.",
    )
    parser.add_argument("--seed", type=int, default=20261226, help="Deterministic RNG seed.")
    args = parser.parse_args(argv)

    summary = train_edge_extractor(
        dataset_dir=args.dataset_dir,
        output_path=args.output,
        seed=args.seed,
    )
    print(
        f"[train_edge_extractor] Saved {summary['artifactPath']} | "
        f"train={summary['trainSamples']}, val={summary['validationSamples']}, "
        f"bestEpoch={summary['bestEpoch']}, valLoss={summary['bestValidationLoss']:.4f}, "
        f"valAcc={summary['validationProbeAccuracy']:.4f}, "
        f"speakerOverlap={summary['leakageCheck']['speakerOverlapCount']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
