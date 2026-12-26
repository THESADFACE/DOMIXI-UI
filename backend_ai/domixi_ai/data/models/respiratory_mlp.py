from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from ...domain.contracts import VoiceFeaturePayload

DEFAULT_LABELS: tuple[str, ...] = (
    "healthy_control",
    "hoarseness_laryngitis",
    "asthma_respiratory_rhythm",
)

DEFAULT_SIGNAL_CODE_MAP: dict[str, str] = {
    "healthy_control": "screening.normal_variation",
    "hoarseness_laryngitis": "screening.hoarseness_vocal_signal",
    "asthma_respiratory_rhythm": "screening.respiratory_rhythm_signal",
}

DEFAULT_MIN_SNR_DB: float = 8.0

FEATURE_NAMES_62: tuple[str, ...] = (
    tuple(f"mfccMean_{i}" for i in range(13))
    + tuple(f"mfccStd_{i}" for i in range(13))
    + ("pitchF0Hz", "jitterPercent", "shimmerPercent", "snrDb")
    + tuple(f"embedding_{i:02d}" for i in range(32))
)


def softmax_with_temperature(logits: np.ndarray, temperature: float = 1.0) -> np.ndarray:
    """Numerically stable softmax(logits / temperature) supporting 1D or 2D arrays."""
    if not math.isfinite(temperature) or temperature <= 0.0:
        raise ValueError(f"temperature must be finite and > 0, got {temperature}")
    arr = np.asarray(logits, dtype=np.float64)
    scaled = arr / float(temperature)
    if scaled.ndim == 1:
        shifted = scaled - np.max(scaled)
        exps = np.exp(shifted)
        return exps / np.sum(exps)
    if scaled.ndim == 2:
        shifted = scaled - np.max(scaled, axis=1, keepdims=True)
        exps = np.exp(shifted)
        return exps / np.sum(exps, axis=1, keepdims=True)
    raise ValueError(f"Expected 1D or 2D logits, got shape {arr.shape}")


def _weighted_cross_entropy(
    probs: np.ndarray,
    y_idx: np.ndarray,
    class_weights: np.ndarray | None = None,
) -> float:
    n = int(y_idx.shape[0])
    p_true = np.clip(probs[np.arange(n), y_idx], 1e-12, 1.0)
    losses = -np.log(p_true)
    if class_weights is not None:
        w = class_weights[y_idx]
        return float(np.sum(w * losses) / max(1e-12, float(np.sum(w))))
    return float(np.mean(losses))


def _compute_balanced_class_weights(y_idx: np.ndarray, num_classes: int) -> np.ndarray:
    counts = np.bincount(y_idx, minlength=num_classes).astype(np.float64)
    counts = np.maximum(counts, 1.0)
    inv = float(y_idx.shape[0]) / (float(num_classes) * counts)
    return inv / float(np.mean(inv))


def compute_ovr_roc_auc(y_true_binary: np.ndarray, scores: np.ndarray) -> float | None:
    """Tie-safe One-vs-Rest ROC-AUC from first principles via grouped trapezoidal integration.

    Returns None when a split has 0 positives or 0 negatives.
    """
    y_bin = np.asarray(y_true_binary, dtype=np.int64)
    sc = np.asarray(scores, dtype=np.float64)
    if y_bin.shape != sc.shape or y_bin.ndim != 1:
        raise ValueError("y_true_binary and scores must be 1D arrays of equal length.")

    n_pos = int(np.sum(y_bin == 1))
    n_neg = int(np.sum(y_bin == 0))
    if n_pos == 0 or n_neg == 0:
        return None

    # Sort descending by score; ties are grouped identically regardless of order
    order = np.argsort(-sc, kind="mergesort")
    sorted_scores = sc[order]
    sorted_labels = y_bin[order]

    tp = 0
    fp = 0
    fpr_prev = 0.0
    tpr_prev = 0.0
    auc = 0.0

    n = int(sorted_scores.shape[0])
    i = 0
    while i < n:
        score_val = float(sorted_scores[i])
        j = i + 1
        while j < n and float(sorted_scores[j]) == score_val:
            j += 1
        group_labels = sorted_labels[i:j]
        group_pos = int(np.sum(group_labels == 1))
        group_neg = int((j - i) - group_pos)
        tp += group_pos
        fp += group_neg
        tpr = float(tp) / float(n_pos)
        fpr = float(fp) / float(n_neg)
        auc += 0.5 * (fpr - fpr_prev) * (tpr + tpr_prev)
        fpr_prev = fpr
        tpr_prev = tpr
        i = j

    return float(max(0.0, min(1.0, auc)))


def compute_classification_metrics(
    y_true: np.ndarray,
    probs: np.ndarray,
    labels: tuple[str, ...] | list[str] = DEFAULT_LABELS,
) -> dict[str, Any]:
    """Compute confusion matrix, per-class precision/recall/F1/OvR-AUC, accuracy, macro/weighted F1."""
    y_arr = np.asarray(y_true, dtype=np.int64)
    p_arr = np.asarray(probs, dtype=np.float64)
    k = len(labels)
    if p_arr.shape != (y_arr.shape[0], k):
        raise ValueError(f"Expected probs shape ({y_arr.shape[0]}, {k}), got {p_arr.shape}")

    y_pred = np.argmax(p_arr, axis=1)
    n = int(y_arr.shape[0])
    accuracy = float(np.mean(y_pred == y_arr)) if n > 0 else 0.0

    cm = np.zeros((k, k), dtype=np.int64)
    for yt, yp in zip(y_arr, y_pred):
        cm[int(yt), int(yp)] += 1

    per_class: dict[str, dict[str, Any]] = {}
    f1_list: list[float] = []
    supports: list[int] = []
    aucs: list[float] = []

    for c_idx, label in enumerate(labels):
        tp = int(cm[c_idx, c_idx])
        fp = int(np.sum(cm[:, c_idx]) - tp)
        fn = int(np.sum(cm[c_idx, :]) - tp)
        support = int(np.sum(cm[c_idx, :]))

        precision = float(tp / (tp + fp)) if (tp + fp) > 0 else 0.0
        recall = float(tp / (tp + fn)) if (tp + fn) > 0 else 0.0
        f1 = (
            float((2.0 * precision * recall) / (precision + recall))
            if (precision + recall) > 0.0
            else 0.0
        )
        ovr_auc = compute_ovr_roc_auc((y_arr == c_idx).astype(np.int64), p_arr[:, c_idx])

        per_class[str(label)] = {
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "support": support,
            "ovrRocAuc": ovr_auc,
        }
        f1_list.append(f1)
        supports.append(support)
        if ovr_auc is not None:
            aucs.append(ovr_auc)

    macro_f1 = float(sum(f1_list) / max(1, len(f1_list)))
    total_support = sum(supports)
    weighted_f1 = (
        float(sum(f * s for f, s in zip(f1_list, supports)) / total_support)
        if total_support > 0
        else 0.0
    )
    macro_ovr_auc: float | None = float(sum(aucs) / len(aucs)) if aucs else None

    return {
        "accuracy": accuracy,
        "macroF1": macro_f1,
        "weightedF1": weighted_f1,
        "macroOvrRocAuc": macro_ovr_auc,
        "perClass": per_class,
        "confusionMatrix": {
            "labels": [str(lbl) for lbl in labels],
            "matrix": [[int(v) for v in row] for row in cm],
        },
    }


def fit_temperature_scalar(
    val_logits: np.ndarray,
    y_val: np.ndarray,
    *,
    min_temp: float = 0.1,
    max_temp: float = 10.0,
) -> float:
    """Fit scalar temperature T > 0 on validation logits by minimizing NLL via golden-section search.

    Because CE(softmax(beta * z), y) is convex in inverse temperature beta = 1 / T,
    a 1D search over beta in [1/max_temp, 1/min_temp] finds the exact global minimum deterministically.
    """
    logits = np.asarray(val_logits, dtype=np.float64)
    y_arr = np.asarray(y_val, dtype=np.int64)

    def nll_for_beta(beta: float) -> float:
        temp = 1.0 / beta
        probs = softmax_with_temperature(logits, temp)
        return _weighted_cross_entropy(probs, y_arr)

    lo = 1.0 / float(max_temp)
    hi = 1.0 / float(min_temp)

    # Coarse grid first to bracket cleanly, then golden-section refinement
    grid_betas = np.linspace(lo, hi, 60, dtype=np.float64)
    losses = [nll_for_beta(float(b)) for b in grid_betas]
    best_i = int(np.argmin(losses))
    left = float(grid_betas[max(0, best_i - 1)])
    right = float(grid_betas[min(len(grid_betas) - 1, best_i + 1)])

    phi = (math.sqrt(5.0) - 1.0) / 2.0
    c = right - phi * (right - left)
    d = left + phi * (right - left)
    fc = nll_for_beta(c)
    fd = nll_for_beta(d)

    for _ in range(50):
        if fc < fd:
            right = d
            d = c
            fd = fc
            c = right - phi * (right - left)
            fc = nll_for_beta(c)
        else:
            left = c
            c = d
            fc = fd
            d = left + phi * (right - left)
            fd = nll_for_beta(d)

    best_beta = 0.5 * (left + right)
    return float(1.0 / best_beta)


def payload_to_vector_62(payload: VoiceFeaturePayload) -> tuple[np.ndarray, int]:
    """Build the 62-dim raw feature vector from VoiceFeaturePayload.

    Returns `(vec_62, valid_embedding_count)` where `valid_embedding_count` is in `[0, 32]`.
    """
    mfcc_mean = np.asarray(payload.features.mfccMean[:13], dtype=np.float64)
    mfcc_std = np.asarray(payload.features.mfccStd[:13], dtype=np.float64)
    if mfcc_mean.shape != (13,) or mfcc_std.shape != (13,):
        raise ValueError("VoiceFeaturePayload must have at least 13 mfccMean and 13 mfccStd values.")

    scalars = np.array(
        [
            float(payload.features.pitchF0Hz),
            float(payload.features.jitterPercent),
            float(payload.features.shimmerPercent),
            float(payload.audioMetrics.snrDb),
        ],
        dtype=np.float64,
    )

    emb_raw = payload.features.embedding
    emb_32 = np.zeros(32, dtype=np.float64)
    valid_emb_len = 0
    if emb_raw is not None:
        emb_slice = np.asarray(emb_raw[:32], dtype=np.float64)
        valid_emb_len = int(emb_slice.shape[0])
        if valid_emb_len > 0:
            emb_32[:valid_emb_len] = emb_slice

    vec_62 = np.concatenate([mfcc_mean, mfcc_std, scalars, emb_32])
    if vec_62.shape != (62,) or not bool(np.all(np.isfinite(vec_62))):
        raise ValueError("Constructed 62-dim feature vector contains non-finite values.")
    return vec_62, valid_emb_len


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
    lr: float,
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


class MultinomialLogisticBaseline:
    """Pure-NumPy regularized Multinomial Logistic Regression baseline (`62 -> 3`)."""

    def __init__(
        self,
        *,
        scaler_mean_62: np.ndarray,
        scaler_std_62: np.ndarray,
        weights_3x62: np.ndarray,
        bias_3: np.ndarray,
    ) -> None:
        self.scaler_mean_62 = np.asarray(scaler_mean_62, dtype=np.float64)
        self.scaler_std_62 = np.asarray(scaler_std_62, dtype=np.float64)
        self.weights_3x62 = np.asarray(weights_3x62, dtype=np.float64)
        self.bias_3 = np.asarray(bias_3, dtype=np.float64)

    def predict_probs(self, x_62: np.ndarray) -> np.ndarray:
        z = np.clip(
            (np.asarray(x_62, dtype=np.float64) - self.scaler_mean_62)
            / np.maximum(self.scaler_std_62, 1e-6),
            -8.0,
            8.0,
        )
        logits = z @ self.weights_3x62.T + self.bias_3[None, :]
        return softmax_with_temperature(logits, 1.0)

    @classmethod
    def fit(
        cls,
        x_train: np.ndarray,
        y_train: np.ndarray,
        x_val: np.ndarray,
        y_val: np.ndarray,
        *,
        scaler_mean_62: np.ndarray,
        scaler_std_62: np.ndarray,
        seed: int = 20261226,
        max_epochs: int = 350,
        patience: int = 40,
        l2_reg: float = 5e-3,
        lr: float = 8e-3,
        batch_size: int = 32,
        num_classes: int = 3,
    ) -> MultinomialLogisticBaseline:
        rng = np.random.default_rng(int(seed))
        z_train = np.clip((x_train - scaler_mean_62) / np.maximum(scaler_std_62, 1e-6), -8.0, 8.0)
        z_val = np.clip((x_val - scaler_mean_62) / np.maximum(scaler_std_62, 1e-6), -8.0, 8.0)

        d_in = int(z_train.shape[1])
        w = np.zeros((num_classes, d_in), dtype=np.float64)
        b = np.zeros(num_classes, dtype=np.float64)

        w_state = _AdamState(np.zeros_like(w), np.zeros_like(w))
        b_state = _AdamState(np.zeros_like(b), np.zeros_like(b))
        class_w = _compute_balanced_class_weights(y_train, num_classes)

        n_train = int(z_train.shape[0])
        best_val_loss = float("inf")
        best_w = w.copy()
        best_b = b.copy()
        no_improve = 0

        for _ in range(max_epochs):
            perm = rng.permutation(n_train)
            for start in range(0, n_train, batch_size):
                idx = perm[start : start + batch_size]
                xb = z_train[idx]
                yb = y_train[idx]

                logits = xb @ w.T + b[None, :]
                probs = softmax_with_temperature(logits, 1.0)

                sample_w = class_w[yb]
                w_sum = max(1e-12, float(np.sum(sample_w)))
                d_logits = probs.copy()
                d_logits[np.arange(idx.shape[0]), yb] -= 1.0
                d_logits *= (sample_w / w_sum)[:, None]

                grad_w = d_logits.T @ xb + l2_reg * w
                grad_b = np.sum(d_logits, axis=0)
                _adam_step(w, grad_w, w_state, lr=lr)
                _adam_step(b, grad_b, b_state, lr=lr)

            val_probs = softmax_with_temperature(z_val @ w.T + b[None, :], 1.0)
            val_loss = _weighted_cross_entropy(val_probs, y_val)
            if val_loss < best_val_loss - 1e-6:
                best_val_loss = val_loss
                best_w = w.copy()
                best_b = b.copy()
                no_improve = 0
            else:
                no_improve += 1
                if no_improve >= patience:
                    break

        return cls(
            scaler_mean_62=scaler_mean_62,
            scaler_std_62=scaler_std_62,
            weights_3x62=best_w,
            bias_3=best_b,
        )


class RespiratoryMlpModel:
    """Pure-NumPy calibrated 2-layer MLP (`62 -> 48 -> 24 -> 3`) for respiratory & vocal screening."""

    def __init__(
        self,
        *,
        scaler_mean_62: np.ndarray,
        scaler_std_62: np.ndarray,
        w1: np.ndarray,
        b1: np.ndarray,
        w2: np.ndarray,
        b2: np.ndarray,
        w3: np.ndarray,
        b3: np.ndarray,
        temperature: float = 1.0,
        labels: tuple[str, ...] | list[str] = DEFAULT_LABELS,
        signal_code_map: dict[str, str] | None = None,
        min_snr_db_for_inference: float = DEFAULT_MIN_SNR_DB,
        model_version: str = "0.4.0",
        provenance: str = "benchmark_synthetic_pilot",
        seed: int = 20261226,
    ) -> None:
        self.scaler_mean_62 = np.asarray(scaler_mean_62, dtype=np.float64)
        self.scaler_std_62 = np.asarray(scaler_std_62, dtype=np.float64)
        self.w1 = np.asarray(w1, dtype=np.float64)
        self.b1 = np.asarray(b1, dtype=np.float64)
        self.w2 = np.asarray(w2, dtype=np.float64)
        self.b2 = np.asarray(b2, dtype=np.float64)
        self.w3 = np.asarray(w3, dtype=np.float64)
        self.b3 = np.asarray(b3, dtype=np.float64)
        self.temperature = float(temperature)
        self.labels = tuple(str(lbl) for lbl in labels)
        self.signal_code_map = dict(
            DEFAULT_SIGNAL_CODE_MAP if signal_code_map is None else signal_code_map
        )
        self.min_snr_db_for_inference = float(min_snr_db_for_inference)
        self.model_version = str(model_version)
        self.provenance = str(provenance)
        self.seed = int(seed)
        self._validate()

    def _validate(self) -> None:
        if self.scaler_mean_62.shape != (62,) or not np.all(np.isfinite(self.scaler_mean_62)):
            raise ValueError("scalerMean62 must be a finite (62,) vector.")
        if self.scaler_std_62.shape != (62,) or not np.all(np.isfinite(self.scaler_std_62)):
            raise ValueError("scalerStd62 must be a finite (62,) vector.")
        if np.any(self.scaler_std_62 <= 0.0):
            raise ValueError("scalerStd62 entries must be strictly positive.")

        expected_shapes = [
            ("w1", self.w1, (48, 62)),
            ("b1", self.b1, (48,)),
            ("w2", self.w2, (24, 48)),
            ("b2", self.b2, (24,)),
            ("w3", self.w3, (3, 24)),
            ("b3", self.b3, (3,)),
        ]
        for name, arr, shape in expected_shapes:
            if arr.shape != shape or not bool(np.all(np.isfinite(arr))):
                raise ValueError(f"Weight {name} must be finite with shape {shape}, got {arr.shape}.")

        if not math.isfinite(self.temperature) or self.temperature <= 0.0:
            raise ValueError(f"temperature must be finite and > 0, got {self.temperature}")
        if not math.isfinite(self.min_snr_db_for_inference):
            raise ValueError("minSnrDbForInference must be finite.")
        if len(self.labels) != 3:
            raise ValueError(f"Expected 3 labels, got {len(self.labels)}")
        for lbl in self.labels:
            if lbl not in self.signal_code_map:
                raise ValueError(f"signalCodeMap missing entry for label '{lbl}'.")

    def standardize_62(self, x_62: np.ndarray, valid_emb_len: int = 32) -> np.ndarray:
        vec = np.asarray(x_62, dtype=np.float64)
        z = np.clip((vec - self.scaler_mean_62) / np.maximum(self.scaler_std_62, 1e-6), -8.0, 8.0)
        if valid_emb_len < 32:
            z = z.copy()
            z[30 + max(0, valid_emb_len) : 62] = 0.0
        return z

    def payload_to_standardized_62(self, payload: VoiceFeaturePayload) -> np.ndarray:
        vec_62, valid_emb_len = payload_to_vector_62(payload)
        return self.standardize_62(vec_62, valid_emb_len=valid_emb_len)

    def forward_logits_from_z(self, z_batch: np.ndarray) -> np.ndarray:
        z = np.asarray(z_batch, dtype=np.float64)
        is_1d = z.ndim == 1
        if is_1d:
            z = z[None, :]
        h1 = np.tanh(z @ self.w1.T + self.b1[None, :])
        h2 = np.tanh(h1 @ self.w2.T + self.b2[None, :])
        logits = h2 @ self.w3.T + self.b3[None, :]
        return logits[0] if is_1d else logits

    def predict_probs_from_raw(self, x_62: np.ndarray) -> np.ndarray:
        z = self.standardize_62(x_62, valid_emb_len=32)
        logits = self.forward_logits_from_z(z)
        return softmax_with_temperature(logits, self.temperature)

    def predict_payload(self, payload: VoiceFeaturePayload) -> tuple[str, str, float, dict[str, float]]:
        """Run calibrated inference on a VoiceFeaturePayload.

        Returns `(predicted_label, signal_code, confidence, class_probabilities)`.
        """
        z = self.payload_to_standardized_62(payload)
        logits = self.forward_logits_from_z(z)
        probs = softmax_with_temperature(logits, self.temperature)
        best_idx = int(np.argmax(probs))
        label = self.labels[best_idx]
        signal_code = self.signal_code_map[label]
        confidence = float(probs[best_idx])
        prob_map = {lbl: float(probs[i]) for i, lbl in enumerate(self.labels)}
        return label, signal_code, confidence, prob_map

    @classmethod
    def fit(
        cls,
        x_train: np.ndarray,
        y_train: np.ndarray,
        x_val: np.ndarray,
        y_val: np.ndarray,
        *,
        scaler_mean_62: np.ndarray,
        scaler_std_62: np.ndarray,
        seed: int = 20261226,
        max_epochs: int = 400,
        patience: int = 45,
        l2_reg: float = 2e-3,
        lr: float = 3e-3,
        batch_size: int = 32,
        labels: tuple[str, ...] = DEFAULT_LABELS,
        provenance: str = "benchmark_synthetic_pilot",
    ) -> tuple[RespiratoryMlpModel, dict[str, Any]]:
        rng = np.random.default_rng(int(seed))
        z_train = np.clip((x_train - scaler_mean_62) / np.maximum(scaler_std_62, 1e-6), -8.0, 8.0)
        z_val = np.clip((x_val - scaler_mean_62) / np.maximum(scaler_std_62, 1e-6), -8.0, 8.0)

        d0, d1, d2, d3 = 62, 48, 24, len(labels)
        lim1 = math.sqrt(6.0 / (d0 + d1))
        lim2 = math.sqrt(6.0 / (d1 + d2))
        lim3 = math.sqrt(6.0 / (d2 + d3))

        w1 = rng.uniform(-lim1, lim1, size=(d1, d0))
        b1 = np.zeros(d1, dtype=np.float64)
        w2 = rng.uniform(-lim2, lim2, size=(d2, d1))
        b2 = np.zeros(d2, dtype=np.float64)
        w3 = rng.uniform(-lim3, lim3, size=(d3, d2))
        b3 = np.zeros(d3, dtype=np.float64)

        states = {
            "w1": _AdamState(np.zeros_like(w1), np.zeros_like(w1)),
            "b1": _AdamState(np.zeros_like(b1), np.zeros_like(b1)),
            "w2": _AdamState(np.zeros_like(w2), np.zeros_like(w2)),
            "b2": _AdamState(np.zeros_like(b2), np.zeros_like(b2)),
            "w3": _AdamState(np.zeros_like(w3), np.zeros_like(w3)),
            "b3": _AdamState(np.zeros_like(b3), np.zeros_like(b3)),
        }

        class_w = _compute_balanced_class_weights(y_train, d3)
        n_train = int(z_train.shape[0])

        best_val_loss = float("inf")
        best_epoch = 0
        best_weights = (w1.copy(), b1.copy(), w2.copy(), b2.copy(), w3.copy(), b3.copy())
        no_improve = 0

        for epoch in range(1, max_epochs + 1):
            perm = rng.permutation(n_train)
            for start in range(0, n_train, batch_size):
                idx = perm[start : start + batch_size]
                xb = z_train[idx]
                yb = y_train[idx]

                h1 = np.tanh(xb @ w1.T + b1[None, :])
                h2 = np.tanh(h1 @ w2.T + b2[None, :])
                logits = h2 @ w3.T + b3[None, :]
                probs = softmax_with_temperature(logits, 1.0)

                sample_w = class_w[yb]
                w_sum = max(1e-12, float(np.sum(sample_w)))
                d_logits = probs.copy()
                d_logits[np.arange(idx.shape[0]), yb] -= 1.0
                d_logits *= (sample_w / w_sum)[:, None]

                grad_w3 = d_logits.T @ h2 + l2_reg * w3
                grad_b3 = np.sum(d_logits, axis=0)

                d_h2 = d_logits @ w3
                d_pre2 = d_h2 * (1.0 - h2 * h2)
                grad_w2 = d_pre2.T @ h1 + l2_reg * w2
                grad_b2 = np.sum(d_pre2, axis=0)

                d_h1 = d_pre2 @ w2
                d_pre1 = d_h1 * (1.0 - h1 * h1)
                grad_w1 = d_pre1.T @ xb + l2_reg * w1
                grad_b1 = np.sum(d_pre1, axis=0)

                _adam_step(w3, grad_w3, states["w3"], lr=lr)
                _adam_step(b3, grad_b3, states["b3"], lr=lr)
                _adam_step(w2, grad_w2, states["w2"], lr=lr)
                _adam_step(b2, grad_b2, states["b2"], lr=lr)
                _adam_step(w1, grad_w1, states["w1"], lr=lr)
                _adam_step(b1, grad_b1, states["b1"], lr=lr)

            # Validation early-stopping check
            vh1 = np.tanh(z_val @ w1.T + b1[None, :])
            vh2 = np.tanh(vh1 @ w2.T + b2[None, :])
            v_logits = vh2 @ w3.T + b3[None, :]
            v_probs = softmax_with_temperature(v_logits, 1.0)
            v_loss = _weighted_cross_entropy(v_probs, y_val)

            if v_loss < best_val_loss - 1e-6:
                best_val_loss = v_loss
                best_epoch = epoch
                best_weights = (w1.copy(), b1.copy(), w2.copy(), b2.copy(), w3.copy(), b3.copy())
                no_improve = 0
            else:
                no_improve += 1
                if no_improve >= patience:
                    break

        bw1, bb1, bw2, bb2, bw3, bb3 = best_weights
        # Fit scalar temperature on validation logits of best checkpoint
        bh1 = np.tanh(z_val @ bw1.T + bb1[None, :])
        bh2 = np.tanh(bh1 @ bw2.T + bb2[None, :])
        best_val_logits = bh2 @ bw3.T + bb3[None, :]
        temperature = fit_temperature_scalar(best_val_logits, y_val)

        model = cls(
            scaler_mean_62=scaler_mean_62,
            scaler_std_62=scaler_std_62,
            w1=bw1,
            b1=bb1,
            w2=bw2,
            b2=bb2,
            w3=bw3,
            b3=bb3,
            temperature=temperature,
            labels=labels,
            provenance=provenance,
            seed=seed,
        )
        train_info = {
            "bestEpoch": int(best_epoch),
            "bestValidationLossBeforeTemp": float(best_val_loss),
            "fittedTemperature": float(temperature),
        }
        return model, train_info

    def to_artifact_dict(self) -> dict[str, Any]:
        return {
            "schemaVersion": "1.0.0",
            "artifactType": "respiratory_predictor",
            "modelVersion": self.model_version,
            "seed": self.seed,
            "provenance": self.provenance,
            "labels": list(self.labels),
            "signalCodeMap": dict(self.signal_code_map),
            "minSnrDbForInference": float(self.min_snr_db_for_inference),
            "featureNames62": list(FEATURE_NAMES_62),
            "scalerMean62": [float(v) for v in self.scaler_mean_62],
            "scalerStd62": [float(v) for v in self.scaler_std_62],
            "architecture": {
                "inputDim": 62,
                "hiddenDims": [48, 24],
                "outputDim": 3,
                "activation": "tanh",
            },
            "weights": {
                "w1": [[float(x) for x in row] for row in self.w1],
                "b1": [float(x) for x in self.b1],
                "w2": [[float(x) for x in row] for row in self.w2],
                "b2": [float(x) for x in self.b2],
                "w3": [[float(x) for x in row] for row in self.w3],
                "b3": [float(x) for x in self.b3],
            },
            "temperature": float(self.temperature),
            "isMedicalDiagnosis": False,
        }

    def save_artifact(self, path: Path | str) -> Path:
        out_path = Path(path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("w", encoding="utf-8") as f:
            json.dump(self.to_artifact_dict(), f, indent=2)
            f.write("\n")
        return out_path

    @classmethod
    def from_artifact(cls, path: Path | str) -> RespiratoryMlpModel:
        in_path = Path(path)
        with in_path.open("r", encoding="utf-8") as f:
            data = json.load(f)

        if data.get("schemaVersion") != "1.0.0":
            raise ValueError(f"Unsupported respiratory artifact schemaVersion: {data.get('schemaVersion')}")
        if data.get("artifactType") != "respiratory_predictor":
            raise ValueError(f"Invalid artifactType: {data.get('artifactType')}")

        weights = data["weights"]
        return cls(
            scaler_mean_62=np.asarray(data["scalerMean62"], dtype=np.float64),
            scaler_std_62=np.asarray(data["scalerStd62"], dtype=np.float64),
            w1=np.asarray(weights["w1"], dtype=np.float64),
            b1=np.asarray(weights["b1"], dtype=np.float64),
            w2=np.asarray(weights["w2"], dtype=np.float64),
            b2=np.asarray(weights["b2"], dtype=np.float64),
            w3=np.asarray(weights["w3"], dtype=np.float64),
            b3=np.asarray(weights["b3"], dtype=np.float64),
            temperature=float(data["temperature"]),
            labels=data["labels"],
            signal_code_map=data["signalCodeMap"],
            min_snr_db_for_inference=float(data.get("minSnrDbForInference", DEFAULT_MIN_SNR_DB)),
            model_version=str(data.get("modelVersion", "0.4.0")),
            provenance=str(data.get("provenance", "unknown")),
            seed=int(data.get("seed", 20261226)),
        )
