from __future__ import annotations

import math
import re
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

SEMVER_PATTERN = r"^[0-9]+\.[0-9]+\.[0-9]+$"
_SEMVER_RE = re.compile(SEMVER_PATTERN)
SUBJECT_ID_PATTERN = r"^[a-zA-Z0-9_-]+$"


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


StudySelfReportTag = Literal["hoarseness", "sore_throat", "fatigue", "dyspnea"]


class StudyScreeningSummary(BaseModel):
    """Non-diagnostic screening summary embedded inside StudyCollectionRecord."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    signalCode: str = Field(min_length=1, max_length=128)
    confidence: float = Field(ge=0.0, le=1.0)
    analyzerVersions: dict[str, str]
    isMedicalDiagnosis: Literal[False] = False

    @field_validator("confidence")
    @classmethod
    def _finite_confidence(cls, v: float) -> float:
        return _ensure_finite(v)

    @field_validator("analyzerVersions")
    @classmethod
    def _validate_versions(cls, values: dict[str, str]) -> dict[str, str]:
        for key, version in values.items():
            if not key:
                raise ValueError("Analyzer ID in analyzerVersions must be non-empty.")
            if not _SEMVER_RE.match(version):
                raise ValueError(f"Analyzer version '{version}' must be SemVer X.Y.Z.")
        return values


class StudyCollectionRecord(BaseModel):
    """Strict mirror of `docs/contracts/study_collection_record.schema.json` (v1.0.0)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schemaVersion: Literal["1.0.0"]
    idempotencyKey: UUID
    pseudonymousSubjectId: str = Field(min_length=16, max_length=128, pattern=SUBJECT_ID_PATTERN)
    researchOptIn: bool
    dataMode: Literal["personal", "study_pilot", "demo"]
    taskId: Literal["daily_quest_v1", "voice_postcard_v1"]
    qcStatus: Literal["ready", "recheck", "blocked"]
    selfReportTags: list[StudySelfReportTag] = Field(max_length=4)
    featurePayload: VoiceFeaturePayload
    screeningSummary: StudyScreeningSummary

    @field_validator("selfReportTags")
    @classmethod
    def _unique_tags(cls, tags: list[StudySelfReportTag]) -> list[StudySelfReportTag]:
        if len(set(tags)) != len(tags):
            raise ValueError("selfReportTags must not contain duplicate items.")
        return tags


class StudyCollectionSummaryResponse(BaseModel):
    """Anonymized aggregate study collection summary (zero PII or raw vectors)."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    schemaVersion: Literal["1.0.0"] = "1.0.0"
    totalRecords: int = Field(ge=0)
    byTask: dict[str, int]
    byQcStatus: dict[str, int]
    bySignalCode: dict[str, int]
    bySelfReportTag: dict[str, int]
    isMedicalDiagnosis: Literal[False] = False
