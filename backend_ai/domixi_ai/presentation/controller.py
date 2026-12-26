from __future__ import annotations

import json
from typing import Any

from pydantic import ValidationError

from ..data.analyzers.respiratory_screening_analyzer import RespiratoryScreeningAnalyzer
from ..data.analyzers.vocal_stability_analyzer import (
    HoarsenessScreeningAnalyzer,
    VocalStabilityAnalyzer,
)
from ..data.storage.study_collection_repository import StudyCollectionRepository
from ..domain.analyzers.base import AnalyzerRegistry
from ..domain.contracts import (
    HealthScreeningResponse,
    StudyCollectionRecord,
    VoiceFeaturePayload,
)
from ..domain.security.auth_guard import (
    AuthError,
    DevBearerTokenVerifier,
    SubjectOwnershipGuard,
    TokenVerifier,
)

MAX_PAYLOAD_BYTES = 64 * 1024

_SIGNAL_PRIORITY: dict[str, int] = {
    "screening.noisy_environment_recheck": 4,
    "screening.respiratory_rhythm_signal": 3,
    "screening.hoarseness_vocal_signal": 2,
    "screening.mild_vocal_fatigue_signal": 1,
    "screening.normal_variation": 0,
}


class ScreeningApiController:
    """Framework-agnostic OOP controller usable with stdlib HTTP or FastAPI."""

    def __init__(
        self,
        registry: AnalyzerRegistry | None = None,
        token_verifier: TokenVerifier | None = None,
        study_repository: StudyCollectionRepository | None = None,
    ) -> None:
        if registry is None:
            registry = AnalyzerRegistry()
            registry.register(VocalStabilityAnalyzer())
            registry.register(HoarsenessScreeningAnalyzer())
            registry.register(RespiratoryScreeningAnalyzer())
        self.registry = registry
        self.token_verifier = token_verifier or DevBearerTokenVerifier()
        self.study_repository = study_repository or StudyCollectionRepository()

    def handle_health(self) -> tuple[int, dict[str, Any]]:
        return (
            200,
            {
                "status": "ok",
                "service": "domixi-ai-service",
                "schemaVersion": "1.0.0",
                "analyzers": self.registry.list_ids(),
            },
        )

    def handle_screen(
        self,
        raw_body: bytes,
        authorization_header: str | None,
    ) -> tuple[int, dict[str, Any]]:
        if len(raw_body) > MAX_PAYLOAD_BYTES:
            return (
                413,
                {
                    "error": "PAYLOAD_TOO_LARGE",
                    "detail": "Feature payload exceeds 64KB limit (raw audio is forbidden).",
                },
            )

        try:
            principal = self.token_verifier.verify_bearer(authorization_header)
        except AuthError as exc:
            return exc.status_code, {"error": exc.code, "detail": exc.message}

        try:
            parsed = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return 400, {"error": "INVALID_JSON", "detail": "Request body must be valid UTF-8 JSON."}

        try:
            payload = VoiceFeaturePayload.model_validate(parsed)
        except ValidationError as exc:
            return 422, {"error": "SCHEMA_VALIDATION_FAILED", "details": exc.errors()}

        try:
            SubjectOwnershipGuard.assert_owner(principal, payload.pseudonymousSubjectId)
        except AuthError as exc:
            return exc.status_code, {"error": exc.code, "detail": exc.message}

        signals = self.registry.run_all(payload)
        if not signals:
            empty_resp = HealthScreeningResponse(
                idempotencyKey=str(payload.idempotencyKey),
                isMedicalDiagnosis=False,
                signalCode="screening.normal_variation",
                confidence=0.0,
                advisoryVi="Chưa có bộ phân tích nào được kích hoạt.",
                advisoryEn="No screening analyzers are currently registered.",
                analyzerVersions={},
                signals=[],
            )
            return 200, empty_resp.model_dump()

        primary = max(
            signals,
            key=lambda sig: (_SIGNAL_PRIORITY.get(sig.signalCode, 0), sig.confidence),
        )

        response = HealthScreeningResponse(
            idempotencyKey=str(payload.idempotencyKey),
            isMedicalDiagnosis=False,
            signalCode=primary.signalCode,
            confidence=primary.confidence,
            advisoryVi=primary.advisoryVi,
            advisoryEn=primary.advisoryEn,
            analyzerVersions={s.analyzerId: s.analyzerVersion for s in signals},
            signals=signals,
        )
        return 200, response.model_dump()

    def handle_submit_study_record(
        self,
        raw_body: bytes,
        authorization_header: str | None,
    ) -> tuple[int, dict[str, Any]]:
        if len(raw_body) > MAX_PAYLOAD_BYTES:
            return (
                413,
                {
                    "error": "PAYLOAD_TOO_LARGE",
                    "detail": "Study record payload exceeds 64KB limit (raw audio is forbidden).",
                },
            )

        try:
            principal = self.token_verifier.verify_bearer(authorization_header)
        except AuthError as exc:
            return exc.status_code, {"error": exc.code, "detail": exc.message}

        try:
            parsed = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return 400, {"error": "INVALID_JSON", "detail": "Request body must be valid UTF-8 JSON."}

        try:
            record = StudyCollectionRecord.model_validate(parsed)
        except ValidationError as exc:
            return 422, {"error": "SCHEMA_VALIDATION_FAILED", "details": exc.errors()}

        # 1. Ownership check on outer record
        try:
            SubjectOwnershipGuard.assert_owner(principal, record.pseudonymousSubjectId)
        except AuthError as exc:
            return exc.status_code, {"error": exc.code, "detail": exc.message}

        # 2. Cross-field subject ownership match
        if record.pseudonymousSubjectId != record.featurePayload.pseudonymousSubjectId:
            return (
                403,
                {
                    "error": "IDOR_SUBJECT_MISMATCH",
                    "detail": "record.pseudonymousSubjectId must match featurePayload.pseudonymousSubjectId.",
                },
            )

        # 3. Cross-field idempotency key match
        if record.idempotencyKey != record.featurePayload.idempotencyKey:
            return (
                422,
                {
                    "error": "IDEMPOTENCY_KEY_MISMATCH",
                    "detail": "record.idempotencyKey must match featurePayload.idempotencyKey.",
                },
            )

        # 4. Explicit research opt-in consent check
        if record.researchOptIn is not True:
            return (
                403,
                {
                    "error": "CONSENT_REQUIRED",
                    "detail": "Explicit researchOptIn=true is required to store study records.",
                },
            )

        # 5. Demo mode exclusion
        if record.dataMode == "demo":
            return (
                400,
                {
                    "error": "DEMO_DATA_EXCLUDED_FROM_STUDY",
                    "detail": "Demo mode records cannot be persisted to the study database.",
                },
            )

        # 6. QC blocked exclusion
        if record.qcStatus == "blocked":
            return (
                422,
                {
                    "error": "QC_BLOCKED_RECORD",
                    "detail": "Records with qcStatus='blocked' cannot be stored in the study database.",
                },
            )

        # 7. Non-diagnostic safety guard (also enforced by Literal[False])
        if record.screeningSummary.isMedicalDiagnosis is not False:
            return (
                422,
                {
                    "error": "MEDICAL_DIAGNOSIS_FORBIDDEN",
                    "detail": "screeningSummary.isMedicalDiagnosis must be false.",
                },
            )

        created, key = self.study_repository.save_idempotent(record)
        status_code = 201 if created else 200
        return (
            status_code,
            {
                "status": "stored" if created else "deduplicated",
                "deduplicated": not created,
                "idempotencyKey": key,
                "schemaVersion": "1.0.0",
                "isMedicalDiagnosis": False,
            },
        )

    def handle_study_summary(
        self,
        authorization_header: str | None,
    ) -> tuple[int, dict[str, Any]]:
        try:
            self.token_verifier.verify_bearer(authorization_header)
        except AuthError as exc:
            return exc.status_code, {"error": exc.code, "detail": exc.message}

        summary = self.study_repository.get_summary()
        return 200, summary.model_dump()
