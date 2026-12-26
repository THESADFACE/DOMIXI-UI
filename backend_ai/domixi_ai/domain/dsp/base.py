from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from typing import Literal
from uuid import UUID

import numpy as np

from ..contracts import VoiceFeaturePayload


@dataclass(frozen=True, slots=True)
class EdgeDspConfig:
    """Immutable DSP configuration aligned across Python, Flutter/Dart, and Web/JS."""

    target_sample_rate_hz: int = 16000
    frame_size: int = 512
    hop_size: int = 160
    max_frames: int = 1500
    pre_emphasis: float = 0.97
    mel_bands: int = 26
    mfcc_count: int = 13
    f_low_hz: float = 80.0
    f_high_hz: float = 7600.0
    f0_min_hz: float = 65.0
    f0_max_hz: float = 450.0
    voicing_corr_threshold: float = 0.45

    def to_dict(self) -> dict[str, int | float]:
        return {
            "targetSampleRateHz": self.target_sample_rate_hz,
            "frameSize": self.frame_size,
            "hopSize": self.hop_size,
            "maxFrames": self.max_frames,
            "preEmphasis": self.pre_emphasis,
            "melBands": self.mel_bands,
            "mfccCount": self.mfcc_count,
            "fLowHz": self.f_low_hz,
            "fHighHz": self.f_high_hz,
            "f0MinHz": self.f0_min_hz,
            "f0MaxHz": self.f0_max_hz,
            "voicingCorrThreshold": self.voicing_corr_threshold,
        }

    @classmethod
    def from_dict(cls, data: dict[str, int | float]) -> EdgeDspConfig:
        return cls(
            target_sample_rate_hz=int(data.get("targetSampleRateHz", 16000)),
            frame_size=int(data.get("frameSize", 512)),
            hop_size=int(data.get("hopSize", 160)),
            max_frames=int(data.get("maxFrames", 1500)),
            pre_emphasis=float(data.get("preEmphasis", 0.97)),
            mel_bands=int(data.get("melBands", 26)),
            mfcc_count=int(data.get("mfccCount", 13)),
            f_low_hz=float(data.get("fLowHz", 80.0)),
            f_high_hz=float(data.get("fHighHz", 7600.0)),
            f0_min_hz=float(data.get("f0MinHz", 65.0)),
            f0_max_hz=float(data.get("f0MaxHz", 450.0)),
            voicing_corr_threshold=float(data.get("voicingCorrThreshold", 0.45)),
        )


@dataclass(frozen=True, slots=True)
class AudioQualityCheckResult:
    """Result of on-device Audio Guard QC evaluation (Rule #4 / OPC_3)."""

    status: Literal["ready", "recheck", "blocked"]
    duration_ms: int
    snr_db: float
    rms: float
    clipping_percent: float
    finite_ok: bool
    duration_ok: bool
    silence_ok: bool
    reason_code: str


class RawPcmBuffer:
    """In-memory PCM buffer enforcing Strict Edge-First Privacy (Rule #4).

    Raw audio never leaves this buffer; `wipe()` zeroes every sample in RAM inside `finally`.
    """

    def __init__(self, samples: np.ndarray | list[float], sample_rate_hz: int = 16000) -> None:
        self._samples = np.asarray(samples, dtype=np.float64).copy()
        self.sample_rate_hz = int(sample_rate_hz)
        self._wiped = False

    @property
    def is_wiped(self) -> bool:
        return self._wiped

    @property
    def length(self) -> int:
        return int(self._samples.shape[0])

    @property
    def duration_ms(self) -> int:
        if self.sample_rate_hz <= 0:
            return 0
        return int(round((self._samples.shape[0] / self.sample_rate_hz) * 1000.0))

    def read_samples(self) -> np.ndarray:
        if self._wiped:
            raise RuntimeError("Cannot read RawPcmBuffer after wipe()")
        return self._samples

    def wipe(self) -> None:
        if self._wiped:
            return
        self._samples.fill(0.0)
        self._wiped = True


class BaseEdgeVoiceExtractor(ABC):
    """Abstract interface for edge acoustic feature extractors (Rule #3 DIP/OCP)."""

    @property
    @abstractmethod
    def extractor_version(self) -> str:
        """SemVer version string embedded in VoiceFeaturePayload."""

    @abstractmethod
    def evaluate_quality(self, samples: np.ndarray, sample_rate_hz: int) -> AudioQualityCheckResult:
        """Run Audio Guard quality checks before feature extraction."""

    @abstractmethod
    def extract_raw_49(self, samples: np.ndarray, sample_rate_hz: int) -> np.ndarray:
        """Extract the deterministic 49-dimensional first-principles DSP vector."""

    @abstractmethod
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
        """Extract VoiceFeaturePayload and guarantee `buffer.wipe()` in `finally`."""
