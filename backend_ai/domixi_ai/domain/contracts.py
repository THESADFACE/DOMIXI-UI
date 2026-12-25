from __future__ import annotations

import math
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_finite(value: float) -> float:
    if not math.isfinite(value):
        raise ValueError("Value must be finite (NaN/Inf rejected).")
    return value


class AudioMetrics(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    durationMs: int = Field(ge=1000, le=300000)
    sampleRateHz: Literal[16000, 22050, 44100, 48000]
    snrDb: float = Field(ge=-30.0, le=120.0)

    @field_validator("snrDb")
    @classmethod
    def _finite_snr(cls, v: float) -> float:
        return _ensure_finite(v)


class AcousticFeatures(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    mfccMean: list[float] = Field(min_length=13, max_length=40)
    mfccStd: list[float] = Field(min_length=13, max_length=40)
    pitchF0Hz: float = Field(ge=40.0, le=1000.0)
    jitterPercent: float = Field(ge=0.0, le=100.0)
    shimmerPercent: float = Field(ge=0.0, le=100.0)
    embedding: list[float] | None = Field(default=None, min_length=32, max_length=512)

    @field_validator("pitchF0Hz", "jitterPercent", "shimmerPercent")
    @classmethod
    def _finite_scalar(cls, v: float) -> float:
        return _ensure_finite(v)

    @field_validator("mfccMean", "mfccStd")
    @classmethod
    def _finite_list(cls, values: list[float]) -> list[float]:
        for item in values:
            _ensure_finite(item)
        return values

    @field_validator("embedding")
    @classmethod
    def _finite_embedding(cls, values: list[float] | None) -> list[float] | None:
        if values is not None:
            for item in values:
                _ensure_finite(item)
        return values


class VoiceFeaturePayload(BaseModel):
    """Strict mirror of `docs/contracts/voice_feature_payload.schema.json` (v1.0.0)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schemaVersion: Literal["1.0.0"]
    idempotencyKey: UUID
    pseudonymousSubjectId: str = Field(min_length=16, max_length=128, pattern=r"^[a-zA-Z0-9_-]+$")
    recordedAtUtc: datetime
    clientTimezoneOffsetMinutes: int = Field(ge=-720, le=840)
    platform: Literal["web", "ios", "android"]
    extractorVersion: str = Field(pattern=r"^[0-9]+\.[0-9]+\.[0-9]+$")
    audioMetrics: AudioMetrics
    features: AcousticFeatures


class AnalyzerSignal(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    analyzerId: str
    analyzerVersion: str
    signalCode: str
    confidence: float = Field(ge=0.0, le=1.0)
    advisoryVi: str
    advisoryEn: str


class HealthScreeningResponse(BaseModel):
    """Non-diagnostic screening response (Rule #4: `isMedicalDiagnosis` locked to False)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schemaVersion: Literal["1.0.0"] = "1.0.0"
    idempotencyKey: str
    isMedicalDiagnosis: Literal[False] = False
    signalCode: str
    confidence: float = Field(ge=0.0, le=1.0)
    advisoryVi: str
    advisoryEn: str
    analyzerVersions: dict[str, str]
    signals: list[AnalyzerSignal]
