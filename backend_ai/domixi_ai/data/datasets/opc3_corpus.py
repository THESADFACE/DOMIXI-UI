from __future__ import annotations

import csv
import json
import math
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np

from ..dsp.edge_voice_extractor import RawPcmGuard, write_wav_mono_int16

BENCHMARK_LABELS: tuple[str, ...] = (
    "healthy_control",
    "hoarseness_laryngitis",
    "asthma_respiratory_rhythm",
)

BACKEND_AI_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OPC3_CORPUS_DIR = BACKEND_AI_ROOT / "data_private" / "opc3_benchmark_corpus"


@dataclass(frozen=True, slots=True)
class OPC3Record:
    """Single recording record in an offline OPC_3 / DOMIXI dataset."""

    record_id: str
    participant_id: str
    session_id: str
    task_id: str
    label: str
    split: str
    wav_path: Path
    sample_rate_hz: int
    provenance: str
    self_report_tags: tuple[str, ...]
    is_qc_calibration: bool = False


def _bandpass_noise(
    rng: np.random.Generator,
    n_samples: int,
    sample_rate_hz: int,
    f_low: float,
    f_high: float,
) -> np.ndarray:
    """Generate deterministic high-band aspiration turbulence via pure-NumPy difference filtering."""
    del sample_rate_hz, f_low, f_high
    w = rng.normal(0.0, 1.0, size=n_samples + 2)
    # 2nd-order high-frequency emphasis concentrating energy in ~2.5-7.6 kHz
    hp = w[2:] - 1.35 * w[1:-1] + 0.50 * w[:-2]
    return hp / max(1e-6, float(np.std(hp)))


def _synthesize_utterance(
    rng: np.random.Generator,
    *,
    label: str,
    f0_base: float,
    speech_rate_hz: float,
    formant_shift: float,
    duration_sec: float,
    take_severity: float,
    sample_rate_hz: int = 16000,
) -> np.ndarray:
    """Synthesize a realistic Vietnamese-band vocal-tract & respiratory rhythm waveform."""
    n = int(round(duration_sec * sample_rate_hz))
    t = np.arange(n, dtype=np.float64) / float(sample_rate_hz)

    # Smooth prosodic F0 contour; avoid octave-flip artifacts while modeling realistic F0 variation
    f0_var_hz = 4.5 if label == "healthy_control" else (7.5 if label == "hoarseness_laryngitis" else 14.0)
    f0_contour = (
        f0_base
        + f0_var_hz * 0.6 * np.sin(2.0 * math.pi * 0.45 * t + rng.uniform(0, 6.28))
        + f0_var_hz * 0.4 * np.sin(2.0 * math.pi * 1.15 * t + rng.uniform(0, 6.28))
    )

    # Low-frequency glottal jitter modulation (~35-70 Hz) so period T_i varies cycle-to-cycle
    if label == "hoarseness_laryngitis":
        jitter_amp = 0.035 + 0.045 * take_severity
        jitter_wave = (
            0.6 * np.sin(2.0 * math.pi * rng.uniform(32.0, 58.0) * t + rng.uniform(0, 6.28))
            + 0.4 * np.sin(2.0 * math.pi * rng.uniform(62.0, 95.0) * t + rng.uniform(0, 6.28))
        )
        f0_inst = f0_contour * (1.0 + jitter_amp * jitter_wave)
    elif label == "asthma_respiratory_rhythm":
        jitter_amp = 0.010 + 0.010 * take_severity
        jitter_wave = np.sin(2.0 * math.pi * rng.uniform(28.0, 48.0) * t + rng.uniform(0, 6.28))
        f0_inst = f0_contour * (1.0 + jitter_amp * jitter_wave)
    else:
        jitter_amp = 0.004
        jitter_wave = np.sin(2.0 * math.pi * rng.uniform(25.0, 45.0) * t + rng.uniform(0, 6.28))
        f0_inst = f0_contour * (1.0 + jitter_amp * jitter_wave)

    f0_inst = np.clip(f0_inst, 75.0, 420.0)
    phase = np.cumsum(2.0 * math.pi * f0_inst / float(sample_rate_hz))

    # Formant-weighted harmonic pulse train (strong fundamental h=1 prevents autocorrelation octave flips)
    syllable_freq = speech_rate_hz * (0.60 if label == "asthma_respiratory_rhythm" else 1.0)
    f1_traj = (510.0 + 160.0 * np.sin(2.0 * math.pi * (syllable_freq * 0.45) * t + 0.4)) * formant_shift
    f2_traj = (1520.0 + 440.0 * np.cos(2.0 * math.pi * (syllable_freq * 0.33) * t + 1.1)) * formant_shift

    glottal = np.zeros(n, dtype=np.float64)
    tilt_exp = 1.05 if label == "hoarseness_laryngitis" else 1.45
    for h in range(1, 15):
        h_freq = h * f0_contour
        g1 = 0.65 * np.exp(-0.5 * ((h_freq - f1_traj) / 190.0) ** 2)
        g2 = 0.45 * np.exp(-0.5 * ((h_freq - f2_traj) / 280.0) ** 2)
        base_h = 1.65 if h == 1 else (0.85 if h == 2 else 1.0 / (h ** tilt_exp))
        h_weight = base_h * (0.45 + g1 + g2)
        glottal += h_weight * np.sin(h * phase)

    glottal /= max(1e-6, float(np.max(np.abs(glottal))))

    # Syllabic & respiratory pause envelope
    env = np.ones(n, dtype=np.float64)
    fade = int(0.05 * sample_rate_hz)
    env[:fade] *= np.linspace(0.05, 1.0, fade)
    env[-fade:] *= np.linspace(1.0, 0.05, fade)

    if label == "asthma_respiratory_rhythm":
        syl_mod = 0.70 + 0.30 * np.sin(2.0 * math.pi * (2.1 + 0.5 * take_severity) * t + rng.uniform(0, 6.28))
        env *= np.clip(syl_mod, 0.32, 1.0)
        # 3 to 5 clear mid-utterance breath/recovery pauses (0.17 - 0.28s)
        n_pauses = int(rng.integers(3, 6))
        centers = np.linspace(0.16 * n, 0.84 * n, n_pauses) + rng.uniform(-0.03 * n, 0.03 * n, size=n_pauses)
        for c_idx in centers:
            half_w = int(0.5 * rng.uniform(0.17, 0.28) * sample_rate_hz)
            lo = max(fade, int(c_idx) - half_w)
            hi = min(n - fade, int(c_idx) + half_w)
            if hi > lo:
                ramp = np.hanning(hi - lo)
                env[lo:hi] *= np.clip(1.0 - 0.98 * (ramp ** 0.55), 0.015, 1.0)
    else:
        # Healthy & laryngitis share natural phrasing (0-1 brief pause, smooth 3.8-5.4 Hz syllabic modulation)
        syl_depth = 0.14 if label == "healthy_control" else 0.16
        syl_mod = (1.0 - syl_depth) + syl_depth * np.sin(2.0 * math.pi * speech_rate_hz * t + rng.uniform(0, 6.28))
        env *= np.clip(syl_mod, 0.55, 1.0)
        if rng.random() < 0.35:
            c_idx = int(rng.uniform(0.35 * n, 0.65 * n))
            half_w = int(0.5 * rng.uniform(0.08, 0.12) * sample_rate_hz)
            lo = max(fade, c_idx - half_w)
            hi = min(n - fade, c_idx + half_w)
            if hi > lo:
                env[lo:hi] *= np.clip(1.0 - 0.92 * np.hanning(hi - lo), 0.04, 1.0)

    # Shimmer (amplitude flutter)
    if label == "hoarseness_laryngitis":
        shimmer_mod = 1.0 + (0.09 + 0.09 * take_severity) * np.sin(
            2.0 * math.pi * rng.uniform(18.0, 29.0) * t + 0.35 * np.sin(2.0 * math.pi * 7.0 * t)
        )
        env *= np.clip(shimmer_mod, 0.65, 1.35)
    elif label == "asthma_respiratory_rhythm":
        shimmer_mod = 1.0 + 0.04 * np.sin(2.0 * math.pi * 15.0 * t)
        env *= shimmer_mod

    signal = glottal * env

    # Class-specific acoustic phenomena with realistic inter-class overlap
    if label == "hoarseness_laryngitis":
        turb = _bandpass_noise(rng, n, sample_rate_hz, 2600.0, 7400.0)
        signal += (0.038 + 0.055 * take_severity) * env * turb
    elif label == "asthma_respiratory_rhythm":
        # Narrow-band wheeze-band harmonic prominence (460-960 Hz) during voiced bursts
        wheeze_freq = rng.uniform(460.0, 960.0)
        wheeze = np.sin(2.0 * math.pi * wheeze_freq * t + 0.3 * np.sin(2.0 * math.pi * 3.0 * t))
        wheeze_gate = np.clip(0.35 + 0.65 * np.sin(2.0 * math.pi * 0.85 * t + rng.uniform(0, 6.28)), 0.0, 1.0)
        signal += (0.14 + 0.12 * take_severity) * env * wheeze * wheeze_gate

    target_amp = rng.uniform(0.28, 0.42)
    peak = max(1e-6, float(np.max(np.abs(signal))))
    signal = (signal / peak) * target_amp

    noise_floor = rng.uniform(0.0020, 0.0042)
    signal += rng.normal(0.0, noise_floor, size=n)
    return np.clip(signal, -0.95, 0.95)


def _generate_qc_calibration_sample(
    rng: np.random.Generator,
    mode: str,
    sample_rate_hz: int = 16000,
) -> np.ndarray:
    """Generate deterministic `noisy_unsuitable` QC calibration audio for Audio Guard."""
    if mode == "short_duration":
        n = int(0.60 * sample_rate_hz)  # 600ms < 1000ms -> blocked
        t = np.arange(n, dtype=np.float64) / float(sample_rate_hz)
        return np.clip(0.30 * np.sin(2.0 * math.pi * 170.0 * t), -0.95, 0.95)

    n = int(3.2 * sample_rate_hz)
    t = np.arange(n, dtype=np.float64) / float(sample_rate_hz)
    base = 0.28 * np.sin(2.0 * math.pi * 165.0 * t) + 0.10 * np.sin(2.0 * math.pi * 330.0 * t)

    if mode == "silent":
        return rng.normal(0.0, 0.002, size=n)  # RMS < 0.008 -> blocked
    if mode == "clipped":
        # Drive >15% of samples to >= 0.99 -> recheck (CLIPPING_DETECTED)
        sig = 4.2 * base + rng.normal(0.0, 0.01, size=n)
        return np.clip(sig, -1.0, 1.0)
    # "low_snr": heavy background floor relative to speech burst so snrDb < 8 dB while RMS >= 0.008
    sig = 0.028 * base + 0.017 * np.sin(2.0 * math.pi * 110.0 * t) + rng.normal(0.0, 0.011, size=n)
    return np.clip(sig, -0.95, 0.95)


def assign_speaker_splits(records: list[OPC3Record], seed: int = 20261226) -> list[OPC3Record]:
    """Deterministically assign speaker-independent splits (`30` train / `9` val / `9` test).

    `is_qc_calibration` records are assigned `split="qc_calibration"` and strictly excluded
    from classifier splits. Asserts `speakerOverlapCount == 0`.
    """
    clean_records = [r for r in records if not r.is_qc_calibration and r.label in BENCHMARK_LABELS]
    qc_records = [r for r in records if r.is_qc_calibration or r.label not in BENCHMARK_LABELS]

    rng = np.random.default_rng(int(seed))
    speaker_to_split: dict[str, str] = {}

    for label in BENCHMARK_LABELS:
        speakers = sorted({r.participant_id for r in clean_records if r.label == label})
        n_spk = len(speakers)
        if n_spk == 0:
            continue
        perm = rng.permutation(n_spk)
        shuffled = [speakers[int(i)] for i in perm]

        if n_spk == 16:
            n_train, n_val = 10, 3
        elif n_spk >= 3:
            n_train = max(1, int(round(0.625 * n_spk)))
            n_val = max(1, (n_spk - n_train) // 2)
            if n_train + n_val >= n_spk:
                n_val = max(1, n_spk - n_train - 1)
        else:
            n_train = n_spk
            n_val = 0

        for idx, spk in enumerate(shuffled):
            if idx < n_train:
                speaker_to_split[spk] = "train"
            elif idx < n_train + n_val:
                speaker_to_split[spk] = "validation"
            else:
                speaker_to_split[spk] = "test"

    assigned: list[OPC3Record] = []
    for rec in records:
        if rec.is_qc_calibration or rec.label not in BENCHMARK_LABELS:
            assigned.append(replace(rec, split="qc_calibration"))
        else:
            assigned.append(replace(rec, split=speaker_to_split[rec.participant_id]))

    verify_speaker_split_isolation(assigned)
    return assigned


def verify_speaker_split_isolation(records: list[OPC3Record]) -> dict[str, int]:
    """Assert zero speaker overlap across `(train, validation, test)` and return split counts."""
    train_spk = {r.participant_id for r in records if r.split == "train"}
    val_spk = {r.participant_id for r in records if r.split == "validation"}
    test_spk = {r.participant_id for r in records if r.split == "test"}

    overlap = len(train_spk & val_spk) + len(train_spk & test_spk) + len(val_spk & test_spk)
    if overlap != 0:
        raise AssertionError(f"Speaker leakage detected: speakerOverlapCount={overlap}")

    return {
        "trainSpeakers": len(train_spk),
        "validationSpeakers": len(val_spk),
        "testSpeakers": len(test_spk),
        "speakerOverlapCount": overlap,
    }


def _load_manifest(root: Path, manifest_path: Path) -> list[OPC3Record]:
    records: list[OPC3Record] = []
    with manifest_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            wav_rel = Path(row["wav_path"])
            wav_abs = wav_rel if wav_rel.is_absolute() else (root / wav_rel)
            if not wav_abs.exists():
                raise FileNotFoundError(f"Missing WAV file listed in manifest: {wav_abs}")
            tags_raw = row.get("self_report_tags", "").strip()
            tags = tuple(t for t in tags_raw.split("|") if t)
            is_qc = row.get("is_qc_calibration", "false").strip().lower() == "true"
            records.append(
                OPC3Record(
                    record_id=row["record_id"],
                    participant_id=row["participant_id"],
                    session_id=row["session_id"],
                    task_id=row["task_id"],
                    label=row["label"],
                    split=row.get("split", "unassigned"),
                    wav_path=wav_abs,
                    sample_rate_hz=int(row.get("sample_rate_hz", 16000)),
                    provenance=row.get("provenance", "local_manifest"),
                    self_report_tags=tags,
                    is_qc_calibration=is_qc,
                )
            )
    return records


def _generate_benchmark_corpus(root: Path, seed: int) -> list[OPC3Record]:
    root.mkdir(parents=True, exist_ok=True)
    wav_dir = root / "wav"
    wav_dir.mkdir(parents=True, exist_ok=True)

    rng = np.random.default_rng(int(seed))
    records: list[OPC3Record] = []

    speaker_counter = 1
    for label in BENCHMARK_LABELS:
        for _ in range(16):
            pid = f"P{speaker_counter:03d}"
            speaker_counter += 1

            # Overlapping speaker base traits across all 3 classes
            f0_base = float(rng.uniform(112.0, 232.0))
            speech_rate = float(rng.uniform(3.8, 5.4))
            formant_shift = float(rng.uniform(0.92, 1.09))

            for take_idx in range(1, 7):
                day_num = (take_idx + 1) // 2
                sess_id = f"{pid}_D{day_num:02d}_T{take_idx}"
                rec_id = f"{pid}_{label[:4]}_{take_idx:02d}"
                duration_sec = float(rng.uniform(3.2, 4.4))
                take_severity = float(rng.uniform(0.35, 1.0))

                pcm = _synthesize_utterance(
                    rng,
                    label=label,
                    f0_base=f0_base + float(rng.uniform(-4.0, 4.0)),
                    speech_rate_hz=speech_rate * float(rng.uniform(0.94, 1.06)),
                    formant_shift=formant_shift,
                    duration_sec=duration_sec,
                    take_severity=take_severity,
                    sample_rate_hz=16000,
                )

                qc = RawPcmGuard.evaluate(pcm, 16000)
                if qc.status != "ready":
                    raise RuntimeError(
                        f"Generated clean sample {rec_id} failed Audio Guard: {qc.status}/{qc.reason_code}"
                    )

                wav_rel = Path("wav") / f"{rec_id}.wav"
                write_wav_mono_int16(root / wav_rel, pcm, 16000)

                if label == "hoarseness_laryngitis":
                    tags = ("hoarseness",) if rng.random() < 0.7 else ("hoarseness", "fatigue")
                elif label == "asthma_respiratory_rhythm":
                    tags = ("fatigue",) if rng.random() < 0.6 else ("dyspnea",)
                else:
                    tags = ()

                records.append(
                    OPC3Record(
                        record_id=rec_id,
                        participant_id=pid,
                        session_id=sess_id,
                        task_id="daily_quest_v1",
                        label=label,
                        split="unassigned",
                        wav_path=root / wav_rel,
                        sample_rate_hz=16000,
                        provenance="benchmark_synthetic_pilot",
                        self_report_tags=tags,
                        is_qc_calibration=False,
                    )
                )

    qc_modes = (
        ["low_snr"] * 4
        + ["clipped"] * 4
        + ["silent"] * 2
        + ["short_duration"] * 2
    )
    for idx, mode in enumerate(qc_modes, start=1):
        pid = f"QC{idx:03d}"
        rec_id = f"QC_{mode}_{idx:02d}"
        pcm = _generate_qc_calibration_sample(rng, mode, sample_rate_hz=16000)
        qc = RawPcmGuard.evaluate(pcm, 16000)
        if qc.status == "ready":
            raise RuntimeError(f"QC calibration sample {rec_id} unexpectedly passed Audio Guard")

        wav_rel = Path("wav") / f"{rec_id}.wav"
        write_wav_mono_int16(root / wav_rel, pcm, 16000)
        records.append(
            OPC3Record(
                record_id=rec_id,
                participant_id=pid,
                session_id=f"{pid}_QC",
                task_id="daily_quest_v1",
                label="noisy_unsuitable",
                split="qc_calibration",
                wav_path=root / wav_rel,
                sample_rate_hz=16000,
                provenance="benchmark_synthetic_pilot",
                self_report_tags=(),
                is_qc_calibration=True,
            )
        )

    records = assign_speaker_splits(records, seed=seed)

    manifest_path = root / "manifest.csv"
    with manifest_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "record_id",
                "participant_id",
                "session_id",
                "task_id",
                "label",
                "split",
                "wav_path",
                "sample_rate_hz",
                "provenance",
                "self_report_tags",
                "is_qc_calibration",
            ],
        )
        writer.writeheader()
        for rec in records:
            writer.writerow(
                {
                    "record_id": rec.record_id,
                    "participant_id": rec.participant_id,
                    "session_id": rec.session_id,
                    "task_id": rec.task_id,
                    "label": rec.label,
                    "split": rec.split,
                    "wav_path": str(rec.wav_path.relative_to(root)),
                    "sample_rate_hz": rec.sample_rate_hz,
                    "provenance": rec.provenance,
                    "self_report_tags": "|".join(rec.self_report_tags),
                    "is_qc_calibration": "true" if rec.is_qc_calibration else "false",
                }
            )

    meta_path = root / "corpus_meta.json"
    with meta_path.open("w", encoding="utf-8") as f:
        json.dump(
            {
                "corpusVersion": "opc3_benchmark_v1",
                "generatorSeed": int(seed),
                "totalRecords": len(records),
            },
            f,
            indent=2,
        )
        f.write("\n")

    return records


def load_opc3_dataset(
    dataset_dir: Path | str | None = None,
    seed: int = 20261226,
) -> list[OPC3Record]:
    """Load an offline OPC_3 corpus from `manifest.csv` or deterministically generate the built-in corpus.

    Strictly offline-first: makes zero outbound network/HTTP calls.
    """
    root = DEFAULT_OPC3_CORPUS_DIR if dataset_dir is None else Path(dataset_dir)
    manifest_path = root / "manifest.csv"
    meta_path = root / "corpus_meta.json"

    if manifest_path.exists():
        use_existing = True
        if meta_path.exists():
            with meta_path.open("r", encoding="utf-8") as f:
                meta = json.load(f)
            if meta.get("generatorSeed") != int(seed):
                use_existing = False
        if use_existing:
            records = _load_manifest(root, manifest_path)
            return assign_speaker_splits(records, seed=seed)

    return _generate_benchmark_corpus(root, seed=seed)
