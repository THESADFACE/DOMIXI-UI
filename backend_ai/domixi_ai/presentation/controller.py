from __future__ import annotations

import json
from typing import Any

from pydantic import ValidationError

from ..data.analyzers.vocal_stability_analyzer import (
    HoarsenessScreeningAnalyzer,
    VocalStabilityAnalyzer,
)
from ..domain.analyzers.base import AnalyzerRegistry
from ..domain.contracts import HealthScreeningResponse, VoiceFeaturePayload
from ..domain.security.auth_guard import (
    AuthError,
    DevBearerTokenVerifier,
    SubjectOwnershipGuard,
    TokenVerifier,
)

MAX_PAYLOAD_BYTES = 64 * 1024


class ScreeningApiController:
    """Framework-agnostic OOP controller usable with stdlib HTTP or FastAPI."""

    def __init__(
        self,
        registry: AnalyzerRegistry | None = None,
        token_verifier: TokenVerifier | None = None,
    ) -> None:
        if registry is None:
            registry = AnalyzerRegistry()
            registry.register(VocalStabilityAnalyzer())
            registry.register(HoarsenessScreeningAnalyzer())
        self.registry = registry
        self.token_verifier = token_verifier or DevBearerTokenVerifier()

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
        primary = signals[0]
        for sig in signals:
            if sig.signalCode == "screening.noisy_environment_recheck":
                primary = sig
                break
            if sig.signalCode == "screening.mild_vocal_fatigue_signal":
                primary = sig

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
