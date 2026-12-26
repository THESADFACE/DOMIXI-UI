from __future__ import annotations

import json
import math
import wave
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal
from uuid import UUID

import numpy as np

from ...domain.contracts import AcousticFeatures, AudioMetrics, VoiceFeaturePayload
from ...domain.dsp.base import (
    AudioQualityCheckResult,
    BaseEdgeVoiceExtractor,
    EdgeDspConfig,
    RawPcmBuffer,
)

AudioGuardResult = AudioQualityCheckResult

DESCRIPTOR_NAMES_20: tuple[str, ...] = (
    "voicedRatio",
    "pauseRatio",
    "pauseRatePerSec",
    "meanBurstDurationSec",
    "hnrDbMean",
    "hnrDbStd",
    "spectralCentroidKhz",
    "spectralRolloff85Khz",
    "spectralFluxMean",
    "spectralTilt",
    "highBandTurbulenceRatio",
    "wheezeBandModulation",
    "f0StdHz",
    "f0IqrHz",
    "zcrMean",
    "zcrStd",
    "energyModulation3to8Hz",
    "logEnergyMean",
    "logEnergyStd",
    "snrDb",
)

RAW_FEATURE_NAMES_49: tuple[str, ...] = (
    tuple(f"mfccMean_{i}" for i in range(13))
    + tuple(f"mfccStd_{i}" for i in range(13))
    + ("pitchF0Hz", "jitterPercent", "shimmerPercent")
    + DESCRIPTOR_NAMES_20
)

DOMAIN_INDICES_16: tuple[int, ...] = tuple(range(29, 45))

DOMAIN_EMBEDDING_NAMES_16: tuple[str, ...] = (
    "dom_voiced_ratio",
    "dom_pause_ratio",
    "dom_pause_rate_per_sec",
    "dom_mean_burst_duration_sec",
    "dom_hnr_db_mean",
    "dom_hnr_db_std",
    "dom_spectral_centroid_khz",
    "dom_spectral_rolloff_85_khz",
    "dom_spectral_flux_mean",
    "dom_spectral_tilt",
    "dom_high_band_turbulence_ratio",
    "dom_wheeze_band_modulation",
    "dom_f0_std_hz",
    "dom_f0_iqr_hz",
    "dom_zcr_mean",
    "dom_zcr_std",
)

EMBEDDING_NAMES_32: tuple[str, ...] = DOMAIN_EMBEDDING_NAMES_16 + tuple(
    f"proj_{i:02d}" for i in range(16)
)


def _clamp(val: float, lo: float, hi: float) -> float:
    return hi if val > hi else (lo if val < lo else val)


def _linear_percentile(sorted_vals: np.ndarray, q: float) -> float:
    """Linear-interpolated percentile matching `idx = q * (N - 1)` across Python/Dart/JS."""
    n = int(sorted_vals.shape[0])
    if n == 0:
        return 0.0
    if n == 1:
        return float(sorted_vals[0])
    idx = q * (n - 1)
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    frac = idx - lo
    return float(sorted_vals[lo] * (1.0 - frac) + sorted_vals[hi] * frac)


def compute_snr_db(samples: np.ndarray) -> tuple[float, float]:
    """Compute `(rms, snr_db)` pinned identically to `AudioGuardEvaluator`."""
    n = int(samples.shape[0])
    if n == 0:
        return 0.0, -30.0
    sq = samples * samples
    rms = math.sqrt(float(np.sum(sq)) / n)
    if rms <= 0.0:
        return 0.0, -30.0
    noise_sq = float(np.sum(sq[np.abs(samples) < 0.02]))
    noise_rms = max(1e-5, math.sqrt(noise_sq / n))
    snr_db = _clamp(20.0 * math.log10(rms / noise_rms), -30.0, 120.0)
    return rms, snr_db


def load_wav_mono_float64(wav_path: Path | str) -> tuple[np.ndarray, int]:
    """Load an uncompressed PCM `.wav` file into mono float64 samples in `[-1.0, 1.0]`."""
    path = Path(wav_path)
    with wave.open(str(path), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sample_rate_hz = wf.getframerate()
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)

    if sampwidth == 2:
        data = np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768.0
    elif sampwidth == 1:
        data = (np.frombuffer(raw, dtype=np.uint8).astype(np.float64) - 128.0) / 128.0
    elif sampwidth == 4:
        data = np.frombuffer(raw, dtype="<i4").astype(np.float64) / 2147483648.0
    else:
        raise ValueError(f"Unsupported WAV sample width: {sampwidth} bytes")

    if channels > 1:
        data = data.reshape(-1, channels).mean(axis=1)
    return data, int(sample_rate_hz)


def write_wav_mono_int16(wav_path: Path | str, samples: np.ndarray, sample_rate_hz: int = 16000) -> None:
    """Write mono float64 samples in `[-1.0, 1.0]` to an uncompressed 16-bit PCM `.wav`."""
    path = Path(wav_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(np.asarray(samples, dtype=np.float64), -1.0, 1.0)
    pcm = np.round(clipped * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(int(sample_rate_hz))
        wf.writeframes(pcm.tobytes())


class RawPcmGuard:
    """On-device Audio Guard QC evaluator mirroring Flutter/Web `AudioGuardEvaluator`."""

    @staticmethod
    def evaluate(samples: np.ndarray, sample_rate_hz: int) -> AudioQualityCheckResult:
        arr = np.asarray(samples, dtype=np.float64)
        n = int(arr.shape[0])
        duration_ms = int(round((n / sample_rate_hz) * 1000.0)) if sample_rate_hz > 0 else 0
        duration_ok = 1000 <= duration_ms <= 300000
        finite_ok = n > 0 and bool(np.all(np.isfinite(arr)))

        if finite_ok:
            rms, snr_db = compute_snr_db(arr)
            clipped = int(np.sum(np.abs(arr) >= 0.99))
            clipping_percent = (clipped / max(1, n)) * 100.0
        else:
            rms = 0.0
            snr_db = -30.0
            clipping_percent = 100.0

        silence_ok = finite_ok and rms >= 0.008

        if not finite_ok:
            status: Literal["ready", "recheck", "blocked"] = "blocked"
            reason = "NON_FINITE_PCM"
        elif not duration_ok:
            status = "blocked"
            reason = "INVALID_DURATION"
        elif not silence_ok:
            status = "blocked"
            reason = "SILENT_AUDIO"
        elif clipping_percent >= 2.0:
            status = "recheck"
            reason = "CLIPPING_DETECTED"
        elif snr_db < 8.0:
            status = "recheck"
            reason = "LOW_SNR_NOISY"
        else:
            status = "ready"
            reason = "OK"

        return AudioQualityCheckResult(
            status=status,
            duration_ms=duration_ms,
            snr_db=snr_db,
            rms=rms,
            clipping_percent=clipping_percent,
            finite_ok=finite_ok,
            duration_ok=duration_ok,
            silence_ok=silence_ok,
            reason_code=reason,
        )


class EdgeVoiceExtractor(BaseEdgeVoiceExtractor):
    """First-principles pure-Python/NumPy edge voice feature extractor (v0.4.0)."""

    def __init__(
        self,
        *,
        config: EdgeDspConfig | None = None,
        scaler_mean_49: np.ndarray | None = None,
        scaler_std_49: np.ndarray | None = None,
        domain_indices_16: tuple[int, ...] | list[int] | None = None,
        projection_weights_16x49: np.ndarray | None = None,
        projection_bias_16: np.ndarray | None = None,
        provenance: str = "untrained_identity",
        seed: int = 20261226,
    ) -> None:
        self.config = config or EdgeDspConfig()
        self.provenance = provenance
        self.seed = int(seed)

        self.scaler_mean_49 = (
            np.zeros(49, dtype=np.float64)
            if scaler_mean_49 is None
            else np.asarray(scaler_mean_49, dtype=np.float64)
        )
        self.scaler_std_49 = (
            np.ones(49, dtype=np.float64)
            if scaler_std_49 is None
            else np.asarray(scaler_std_49, dtype=np.float64)
        )
        self.domain_indices_16 = tuple(
            int(i) for i in (DOMAIN_INDICES_16 if domain_indices_16 is None else domain_indices_16)
        )
        self.projection_weights_16x49 = (
            np.zeros((16, 49), dtype=np.float64)
            if projection_weights_16x49 is None
            else np.asarray(projection_weights_16x49, dtype=np.float64)
        )
        self.projection_bias_16 = (
            np.zeros(16, dtype=np.float64)
            if projection_bias_16 is None
            else np.asarray(projection_bias_16, dtype=np.float64)
        )
        self._validate_params()
        self._init_dsp_tables()

    @property
    def extractor_version(self) -> str:
        return "0.4.0"

    def _validate_params(self) -> None:
        if self.scaler_mean_49.shape != (49,) or not np.all(np.isfinite(self.scaler_mean_49)):
            raise ValueError("scaler_mean_49 must be a finite (49,) array.")
        if self.scaler_std_49.shape != (49,) or not np.all(np.isfinite(self.scaler_std_49)):
            raise ValueError("scaler_std_49 must be a finite (49,) array.")
        if np.any(self.scaler_std_49 <= 0.0):
            raise ValueError("scaler_std_49 entries must be strictly positive.")
        if len(self.domain_indices_16) != 16 or any(not (0 <= idx < 49) for idx in self.domain_indices_16):
            raise ValueError("domain_indices_16 must contain 16 valid indices in [0, 48].")
        if self.projection_weights_16x49.shape != (16, 49) or not np.all(
            np.isfinite(self.projection_weights_16x49)
        ):
            raise ValueError("projection_weights_16x49 must be a finite (16, 49) matrix.")
        if self.projection_bias_16.shape != (16,) or not np.all(np.isfinite(self.projection_bias_16)):
            raise ValueError("projection_bias_16 must be a finite (16,) vector.")

    def _init_dsp_tables(self) -> None:
        cfg = self.config
        n = cfg.frame_size
        if n <= 0 or (n & (n - 1)) != 0:
            raise ValueError(f"frame_size must be a positive power of 2, got {n}")
        self._n_fft = n
        self._n_bins = n // 2 + 1
        self._log2_n = int(round(math.log2(n)))

        idx = np.arange(n, dtype=np.float64)
        self._hamming = 0.54 - 0.46 * np.cos((2.0 * math.pi * idx) / (n - 1))

        # Bit-reversal permutation table for iterative radix-2 Cooley-Tukey FFT
        rev = np.zeros(n, dtype=np.int64)
        for i in range(n):
            b = 0
            x = i
            for _ in range(self._log2_n):
                b = (b << 1) | (x & 1)
                x >>= 1
            rev[i] = b
        self._bit_rev = rev

        # Precompute twiddle factors per radix-2 stage
        twiddles: list[tuple[int, int, np.ndarray, np.ndarray]] = []
        for s in range(1, self._log2_n + 1):
            m = 1 << s
            half = m >> 1
            angles = -2.0 * math.pi * np.arange(half, dtype=np.float64) / m
            twiddles.append((m, half, np.cos(angles), np.sin(angles)))
        self._twiddles = twiddles

        # Frequency bins f_k = k * 16000 / 512 for k = 0..256
        self._freqs = np.arange(self._n_bins, dtype=np.float64) * (
            cfg.target_sample_rate_hz / float(n)
        )

        # 26-band continuous HTK Mel filterbank
        mel_low = 2595.0 * math.log10(1.0 + cfg.f_low_hz / 700.0)
        mel_high = 2595.0 * math.log10(1.0 + cfg.f_high_hz / 700.0)
        mel_points = np.linspace(mel_low, mel_high, cfg.mel_bands + 2, dtype=np.float64)
        fc = 700.0 * (10.0 ** (mel_points / 2595.0) - 1.0)

        fb = np.zeros((cfg.mel_bands, self._n_bins), dtype=np.float64)
        for m in range(cfg.mel_bands):
            left = (self._freqs - fc[m]) / (fc[m + 1] - fc[m])
            right = (fc[m + 2] - self._freqs) / (fc[m + 2] - fc[m + 1])
            fb[m] = np.maximum(0.0, np.minimum(left, right))
        self._mel_fb = fb

        # Orthonormal DCT-II matrix (mfcc_count x mel_bands)
        c_idx = np.arange(cfg.mfcc_count, dtype=np.float64)[:, None]
        m_idx = np.arange(cfg.mel_bands, dtype=np.float64)[None, :]
        scales = np.where(c_idx == 0.0, math.sqrt(1.0 / cfg.mel_bands), math.sqrt(2.0 / cfg.mel_bands))
        self._dct_matrix = scales * np.cos(math.pi * c_idx * (m_idx + 0.5) / float(cfg.mel_bands))

        # Band masks for spectral descriptors
        self._mask_2000_6000 = (self._freqs >= 2000.0) & (self._freqs <= 6000.0)
        self._mask_80_1000 = (self._freqs >= 80.0) & (self._freqs <= 1000.0)
        self._mask_3000_7600 = (self._freqs >= 3000.0) & (self._freqs <= 7600.0)
        self._mask_350_1100 = (self._freqs >= 350.0) & (self._freqs <= 1100.0)

    def _radix2_power_spectrum(self, windowed_frames: np.ndarray) -> np.ndarray:
        """Iterative radix-2 Cooley-Tukey FFT on real `(F, N)` frames -> `(F, N//2 + 1)`."""
        f_count, n = windowed_frames.shape
        xr = windowed_frames[:, self._bit_rev].copy()
        xi = np.zeros((f_count, n), dtype=np.float64)

        for m, half, wr, wi in self._twiddles:
            blocks = n // m
            xr_v = xr.reshape(f_count, blocks, m)
            xi_v = xi.reshape(f_count, blocks, m)

            ur = xr_v[:, :, :half].copy()
            ui = xi_v[:, :, :half].copy()
            vr = xr_v[:, :, half:]
            vi = xi_v[:, :, half:]

            tr = wr[None, None, :] * vr - wi[None, None, :] * vi
            ti = wr[None, None, :] * vi + wi[None, None, :] * vr

            xr_v[:, :, :half] = ur + tr
            xi_v[:, :, :half] = ui + ti
            xr_v[:, :, half:] = ur - tr
            xi_v[:, :, half:] = ui - ti

        xr_one = xr[:, : self._n_bins]
        xi_one = xi[:, : self._n_bins]
        return (xr_one * xr_one + xi_one * xi_one) / float(n)

    def _resample_linear_16k(self, samples: np.ndarray, sample_rate_hz: int) -> np.ndarray:
        target_sr = self.config.target_sample_rate_hz
        if sample_rate_hz == target_sr:
            return samples
        n_in = int(samples.shape[0])
        m_out = max(1, int(round((n_in * target_sr) / float(sample_rate_hz))))
        if m_out == 1:
            return np.array([float(samples[0])], dtype=np.float64)
        pos = np.arange(m_out, dtype=np.float64) * ((n_in - 1) / float(m_out - 1))
        i0 = np.floor(pos).astype(np.int64)
        i1 = np.minimum(n_in - 1, i0 + 1)
        frac = pos - i0
        return samples[i0] * (1.0 - frac) + samples[i1] * frac

    def evaluate_quality(self, samples: np.ndarray, sample_rate_hz: int) -> AudioQualityCheckResult:
        return RawPcmGuard.evaluate(samples, sample_rate_hz)

    def extract_raw_49(self, samples: np.ndarray, sample_rate_hz: int) -> np.ndarray:
        x = np.asarray(samples, dtype=np.float64)
        n_in = int(x.shape[0])
        if n_in == 0 or not bool(np.all(np.isfinite(x))):
            raise ValueError("NON_FINITE_PCM: Audio samples must be non-empty and finite.")
        if sample_rate_hz <= 0:
            raise ValueError("INVALID_SAMPLE_RATE: sample_rate_hz must be positive.")

        duration_ms = int(round((n_in / float(sample_rate_hz)) * 1000.0))
        if duration_ms < 1000 or duration_ms > 300000:
            raise ValueError(f"INVALID_DURATION: durationMs={duration_ms} outside [1000, 300000].")

        rms_in, snr_db = compute_snr_db(x)
        if rms_in < 1e-4:
            raise ValueError("SILENT_AUDIO: Input RMS below 1e-4.")

        cfg = self.config
        y = self._resample_linear_16k(x, sample_rate_hz)

        # Pre-emphasis on resampled signal
        y_pe = np.empty_like(y)
        y_pe[0] = y[0]
        if y.shape[0] > 1:
            y_pe[1:] = y[1:] - cfg.pre_emphasis * y[:-1]

        # Zero-pad if shorter than N
        n_fft = cfg.frame_size
        if y.shape[0] < n_fft:
            pad = n_fft - int(y.shape[0])
            y = np.pad(y, (0, pad))
            y_pe = np.pad(y_pe, (0, pad))

        hop = cfg.hop_size
        f_total = 1 + (int(y.shape[0]) - n_fft) // hop
        if f_total <= cfg.max_frames:
            starts = np.arange(f_total, dtype=np.int64) * hop
        else:
            k_idx = np.arange(cfg.max_frames, dtype=np.float64)
            starts = np.floor(k_idx * (f_total - 1) / float(cfg.max_frames - 1)).astype(np.int64) * hop

        f_count = int(starts.shape[0])
        dur_s = float(y.shape[0]) / float(cfg.target_sample_rate_hz)
        dt = dur_s / float(f_count)

        offsets = np.arange(n_fft, dtype=np.int64)[None, :]
        idx_mat = starts[:, None] + offsets
        raw_frames = y[idx_mat]
        pe_frames = y_pe[idx_mat]

        # Power spectrum, Mel log-energies, and MFCCs
        windowed = pe_frames * self._hamming[None, :]
        power = self._radix2_power_spectrum(windowed)  # (F, 257)
        mel_energies = power @ self._mel_fb.T  # (F, 26)
        log_mel = np.log(np.maximum(1e-10, mel_energies))
        mfcc = log_mel @ self._dct_matrix.T  # (F, 13)

        # Active frame mask
        frame_rms = np.sqrt(np.mean(raw_frames * raw_frames, axis=1))
        sorted_rms = np.sort(frame_rms)
        p75_rms = _linear_percentile(sorted_rms, 0.75)
        theta_e = max(0.008, 0.20 * p75_rms)
        active = frame_rms >= theta_e
        act_idx = np.flatnonzero(active)
        if act_idx.shape[0] < 3:
            act_idx = np.arange(f_count, dtype=np.int64)

        mfcc_act = mfcc[act_idx]
        mfcc_mean = np.mean(mfcc_act, axis=0)
        mfcc_std = np.std(mfcc_act, axis=0, ddof=0)

        # Time-domain autocorrelation F0, HNR, Jitter & Shimmer
        tau_min = int(math.floor(cfg.target_sample_rate_hz / cfg.f0_max_hz))  # 35
        tau_max = int(math.floor(cfg.target_sample_rate_hz / cfg.f0_min_hz))  # 246
        x0 = raw_frames - np.mean(raw_frames, axis=1, keepdims=True)
        n_lags = tau_max - tau_min + 1
        r_mat = np.empty((f_count, n_lags), dtype=np.float64)
        for j, tau in enumerate(range(tau_min, tau_max + 1)):
            a = x0[:, : n_fft - tau]
            b = x0[:, tau:]
            num = np.sum(a * b, axis=1)
            den = np.sqrt(np.sum(a * a, axis=1) * np.sum(b * b, axis=1)) + 1e-12
            r_mat[:, j] = num / den

        best_j = np.argmax(r_mat, axis=1)
        r_peaks = r_mat[np.arange(f_count), best_j]
        tau_bests = tau_min + best_j

        f0_voiced_list: list[float] = []
        hnr_voiced_list: list[float] = []
        amp_voiced_list: list[float] = []

        for f in range(f_count):
            r_peak = float(r_peaks[f])
            if r_peak >= cfg.voicing_corr_threshold and float(frame_rms[f]) >= 0.01:
                tau_best = int(tau_bests[f])
                j_best = int(best_j[f])
                if tau_min < tau_best < tau_max:
                    r_m1 = float(r_mat[f, j_best - 1])
                    r_p1 = float(r_mat[f, j_best + 1])
                    denom = 2.0 * (r_m1 - 2.0 * r_peak + r_p1)
                    delta = _clamp((r_m1 - r_p1) / denom, -0.5, 0.5) if abs(denom) > 1e-9 else 0.0
                    tau_ref = tau_best + delta
                else:
                    tau_ref = float(tau_best)

                f0_f = float(cfg.target_sample_rate_hz) / tau_ref
                r_c = _clamp(r_peak, 1e-4, 0.9999)
                hnr_f = 10.0 * math.log10(r_c / (1.0 - r_c))

                f0_voiced_list.append(f0_f)
                hnr_voiced_list.append(hnr_f)
                amp_voiced_list.append(float(frame_rms[f]))

        n_voiced = len(f0_voiced_list)
        if n_voiced > 0:
            f0_voiced = np.asarray(f0_voiced_list, dtype=np.float64)
            hnr_voiced = np.asarray(hnr_voiced_list, dtype=np.float64)
            amp_voiced = np.asarray(amp_voiced_list, dtype=np.float64)
            pitch_f0_hz = _clamp(float(np.median(f0_voiced)), 40.0, 1000.0)
            hnr_db_mean = float(np.mean(hnr_voiced))
            hnr_db_std = float(np.std(hnr_voiced, ddof=0)) if n_voiced >= 2 else 0.0
            f0_std_hz = float(np.std(f0_voiced, ddof=0)) if n_voiced >= 2 else 0.0
            if n_voiced >= 2:
                f0_sorted = np.sort(f0_voiced)
                f0_iqr_hz = _linear_percentile(f0_sorted, 0.75) - _linear_percentile(f0_sorted, 0.25)
                periods = 1.0 / f0_voiced
                jitter_percent = _clamp(
                    100.0 * float(np.mean(np.abs(np.diff(periods)))) / max(1e-6, float(np.mean(periods))),
                    0.0,
                    100.0,
                )
                shimmer_percent = _clamp(
                    100.0 * float(np.mean(np.abs(np.diff(amp_voiced)))) / max(1e-6, float(np.mean(amp_voiced))),
                    0.0,
                    100.0,
                )
            else:
                f0_iqr_hz = 0.0
                jitter_percent = 0.0
                shimmer_percent = 0.0
        else:
            pitch_f0_hz = 150.0
            hnr_db_mean = 0.0
            hnr_db_std = 0.0
            f0_std_hz = 0.0
            f0_iqr_hz = 0.0
            jitter_percent = 0.0
            shimmer_percent = 0.0

        # 20 descriptors u[0..19]
        voiced_ratio = float(n_voiced) / float(f_count)

        first_act = int(act_idx[0])
        last_act = int(act_idx[-1])
        if last_act <= first_act:
            pause_ratio = 0.0
            pause_rate_per_sec = 0.0
        else:
            interior_pause = frame_rms[first_act : last_act + 1] < theta_e
            pause_ratio = float(np.mean(interior_pause))
            pause_runs = 0
            in_run = False
            run_len = 0
            run_start = 0
            span_len = int(interior_pause.shape[0])
            for idx_p, is_p in enumerate(interior_pause):
                if bool(is_p):
                    if not in_run:
                        in_run = True
                        run_start = idx_p
                        run_len = 1
                    else:
                        run_len += 1
                else:
                    if in_run:
                        if run_start > 0 and (run_len * dt) >= 0.08:
                            pause_runs += 1
                        in_run = False
                        run_len = 0
            if in_run and run_start > 0 and (run_start + run_len) < span_len and (run_len * dt) >= 0.08:
                pause_runs += 1
            pause_rate_per_sec = float(pause_runs) / max(1.0, dur_s)

        burst_durations: list[float] = []
        burst_len = 0
        for is_act in active:
            if bool(is_act):
                burst_len += 1
            elif burst_len > 0:
                burst_durations.append(burst_len * dt)
                burst_len = 0
        if burst_len > 0:
            burst_durations.append(burst_len * dt)
        mean_burst_duration_sec = float(sum(burst_durations) / len(burst_durations)) if burst_durations else 0.0

        # Spectral descriptors across active frames
        e_spec = np.sum(power, axis=1) + 1e-12
        p_act = power[act_idx]
        e_act = e_spec[act_idx]

        spectral_centroid_khz = float(np.mean((p_act @ self._freqs) / e_act / 1000.0))

        cum_p = np.cumsum(p_act, axis=1)
        thresholds = 0.85 * e_act[:, None]
        rolloff_bins = np.argmax(cum_p >= thresholds, axis=1)
        has_hit = np.any(cum_p >= thresholds, axis=1)
        rolloff_freqs = np.where(has_hit, self._freqs[rolloff_bins], self._freqs[-1])
        spectral_rolloff_85_khz = float(np.mean(rolloff_freqs / 1000.0))

        if f_count >= 2:
            norm_spec = power / e_spec[:, None]
            act_flux_idx = act_idx[act_idx >= 1]
            if act_flux_idx.shape[0] > 0:
                diffs = norm_spec[act_flux_idx] - norm_spec[act_flux_idx - 1]
                flux_vals = np.sqrt(np.sum(diffs * diffs, axis=1))
                spectral_flux_mean = float(np.mean(flux_vals))
            else:
                spectral_flux_mean = 0.0
        else:
            spectral_flux_mean = 0.0

        e_high = np.sum(p_act[:, self._mask_2000_6000], axis=1) + 1e-12
        e_low = np.sum(p_act[:, self._mask_80_1000], axis=1) + 1e-12
        spectral_tilt = float(np.mean(np.log10(e_high / e_low)))

        high_band_turbulence_ratio = float(
            np.mean(np.sum(p_act[:, self._mask_3000_7600], axis=1) / e_act)
        )

        p_wheeze = p_act[:, self._mask_350_1100]
        wheeze_band_modulation = float(
            np.mean(np.max(p_wheeze, axis=1) / (np.mean(p_wheeze, axis=1) + 1e-12))
        )

        # ZCR on active frames
        act_raw = raw_frames[act_idx]
        s_prev = act_raw[:, :-1]
        s_curr = act_raw[:, 1:]
        zc_counts = np.sum(((s_prev >= 0.0) & (s_curr < 0.0)) | ((s_prev < 0.0) & (s_curr >= 0.0)), axis=1)
        zcr_act = zc_counts.astype(np.float64) / float(n_fft - 1)
        zcr_mean = float(np.mean(zcr_act))
        zcr_std = float(np.std(zcr_act, ddof=0)) if zcr_act.shape[0] >= 2 else 0.0

        # 3-8 Hz energy modulation via direct first-principles DFT on detrended frame RMS
        max_k = f_count // 2
        if max_k >= 1:
            e_detrend = frame_rms - np.mean(frame_rms)
            k_arr = np.arange(1, max_k + 1, dtype=np.float64)[:, None]
            f_arr = np.arange(f_count, dtype=np.float64)[None, :]
            angles = (-2.0 * math.pi * k_arr * f_arr) / float(f_count)
            re_env = np.cos(angles) @ e_detrend
            im_env = np.sin(angles) @ e_detrend
            p_env = re_env * re_env + im_env * im_env
            f_mod = k_arr[:, 0] / (float(f_count) * dt)
            mod_mask = (f_mod >= 3.0) & (f_mod <= 8.0)
            energy_mod_3to8 = float(np.sum(p_env[mod_mask]) / (float(np.sum(p_env)) + 1e-12))
        else:
            energy_mod_3to8 = 0.0

        log_energy = np.log(np.maximum(1e-6, frame_rms))
        log_energy_mean = float(np.mean(log_energy))
        log_energy_std = float(np.std(log_energy, ddof=0))

        u20 = np.array(
            [
                voiced_ratio,
                pause_ratio,
                pause_rate_per_sec,
                mean_burst_duration_sec,
                hnr_db_mean,
                hnr_db_std,
                spectral_centroid_khz,
                spectral_rolloff_85_khz,
                spectral_flux_mean,
                spectral_tilt,
                high_band_turbulence_ratio,
                wheeze_band_modulation,
                f0_std_hz,
                f0_iqr_hz,
                zcr_mean,
                zcr_std,
                energy_mod_3to8,
                log_energy_mean,
                log_energy_std,
                snr_db,
            ],
            dtype=np.float64,
        )

        x_49 = np.concatenate(
            [
                mfcc_mean,
                mfcc_std,
                np.array([pitch_f0_hz, jitter_percent, shimmer_percent], dtype=np.float64),
                u20,
            ]
        )
        if x_49.shape != (49,) or not bool(np.all(np.isfinite(x_49))):
            raise ValueError("Extracted 49-dim feature vector contains non-finite values.")
        return x_49

    def standardize_49(self, raw_49: np.ndarray) -> np.ndarray:
        z = (np.asarray(raw_49, dtype=np.float64) - self.scaler_mean_49) / np.maximum(
            self.scaler_std_49, 1e-6
        )
        return np.clip(z, -8.0, 8.0)

    def compute_embedding_32(self, raw_49: np.ndarray) -> np.ndarray:
        z_49 = self.standardize_49(raw_49)
        dom_16 = z_49[list(self.domain_indices_16)]
        proj_16 = np.tanh(self.projection_weights_16x49 @ z_49 + self.projection_bias_16)
        emb = np.concatenate([dom_16, proj_16])
        if emb.shape != (32,) or not bool(np.all(np.isfinite(emb))):
            raise ValueError("Computed 32-dim embedding contains non-finite values.")
        return emb

    def extract_payload(
        self,
        buffer: RawPcmBuffer,
        *,
        idempotency_key: str | UUID,
        pseudonymous_subject_id: str,
        platform: Literal["web", "ios", "android"] = "web",
        recorded_at_utc: datetime | None = None,
        client_timezone_offset_minutes: int = 0,
    ) -> VoiceFeaturePayload:
        try:
            samples = buffer.read_samples()
            sample_rate_hz = buffer.sample_rate_hz
            duration_ms = buffer.duration_ms
            if sample_rate_hz not in (16000, 22050, 44100, 48000):
                raise ValueError(f"UNSUPPORTED_SAMPLE_RATE: {sample_rate_hz}")

            raw_49 = self.extract_raw_49(samples, sample_rate_hz)
            emb_32 = self.compute_embedding_32(raw_49)
            snr_db = float(raw_49[48])
            ts = recorded_at_utc or datetime.now(timezone.utc)

            return VoiceFeaturePayload(
                schemaVersion="1.0.0",
                idempotencyKey=UUID(str(idempotency_key)),
                pseudonymousSubjectId=pseudonymous_subject_id,
                recordedAtUtc=ts,
                clientTimezoneOffsetMinutes=int(client_timezone_offset_minutes),
                platform=platform,
                extractorVersion=self.extractor_version,
                audioMetrics=AudioMetrics(
                    durationMs=duration_ms,
                    sampleRateHz=sample_rate_hz,
                    snrDb=snr_db,
                ),
                features=AcousticFeatures(
                    mfccMean=[float(v) for v in raw_49[0:13]],
                    mfccStd=[float(v) for v in raw_49[13:26]],
                    pitchF0Hz=float(raw_49[26]),
                    jitterPercent=float(raw_49[27]),
                    shimmerPercent=float(raw_49[28]),
                    embedding=[float(v) for v in emb_32],
                ),
            )
        finally:
            buffer.wipe()

    def to_artifact_dict(self) -> dict[str, Any]:
        return {
            "schemaVersion": "1.0.0",
            "artifactType": "edge_voice_extractor",
            "extractorVersion": self.extractor_version,
            "seed": self.seed,
            "provenance": self.provenance,
            "dspConfig": self.config.to_dict(),
            "rawFeatureNames49": list(RAW_FEATURE_NAMES_49),
            "scalerMean49": [float(v) for v in self.scaler_mean_49],
            "scalerStd49": [float(v) for v in self.scaler_std_49],
            "domainIndices16": list(self.domain_indices_16),
            "projectionWeights16x49": [[float(x) for x in row] for row in self.projection_weights_16x49],
            "projectionBias16": [float(v) for v in self.projection_bias_16],
            "embeddingNames32": list(EMBEDDING_NAMES_32),
        }

    def save_artifact(self, path: Path | str) -> Path:
        out_path = Path(path)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        payload = self.to_artifact_dict()
        with out_path.open("w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2)
            f.write("\n")
        return out_path

    @classmethod
    def from_artifact(cls, path: Path | str) -> EdgeVoiceExtractor:
        in_path = Path(path)
        with in_path.open("r", encoding="utf-8") as f:
            data = json.load(f)
        if data.get("schemaVersion") != "1.0.0":
            raise ValueError(f"Unsupported extractor artifact schemaVersion: {data.get('schemaVersion')}")
        if data.get("artifactType") != "edge_voice_extractor":
            raise ValueError(f"Invalid artifactType: {data.get('artifactType')}")

        return cls(
            config=EdgeDspConfig.from_dict(data.get("dspConfig", {})),
            scaler_mean_49=np.asarray(data["scalerMean49"], dtype=np.float64),
            scaler_std_49=np.asarray(data["scalerStd49"], dtype=np.float64),
            domain_indices_16=data["domainIndices16"],
            projection_weights_16x49=np.asarray(data["projectionWeights16x49"], dtype=np.float64),
            projection_bias_16=np.asarray(data["projectionBias16"], dtype=np.float64),
            provenance=str(data.get("provenance", "unknown")),
            seed=int(data.get("seed", 20261226)),
        )
