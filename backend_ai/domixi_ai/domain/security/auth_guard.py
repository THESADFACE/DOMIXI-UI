from __future__ import annotations

import re
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class AuthenticatedPrincipal:
    subject_id: str


class AuthError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


class TokenVerifier(ABC):
    """Strategy interface for verifying Firebase JWTs in prod or dev tokens in local test."""

    @abstractmethod
    def verify_bearer(self, authorization_header: str | None) -> AuthenticatedPrincipal:
        """Validate Authorization header and return the bound pseudonymous subject."""


class DevBearerTokenVerifier(TokenVerifier):
    _TOKEN_RE = re.compile(r"^Bearer\s+dev-token:([a-zA-Z0-9_-]{16,128})$")

    def verify_bearer(self, authorization_header: str | None) -> AuthenticatedPrincipal:
        if not authorization_header:
            raise AuthError(401, "MISSING_TOKEN", "Authorization Bearer token is required.")
        match = self._TOKEN_RE.match(authorization_header.strip())
        if not match:
            raise AuthError(401, "INVALID_TOKEN", "Bearer token is invalid or expired.")
        return AuthenticatedPrincipal(subject_id=match.group(1))


class SubjectOwnershipGuard:
    """Anti-IDOR / BOLA guard ensuring caller can only submit for their own subject ID."""

    @staticmethod
    def assert_owner(principal: AuthenticatedPrincipal, payload_subject_id: str) -> None:
        if principal.subject_id != payload_subject_id:
            raise AuthError(
                403,
                "IDOR_SUBJECT_MISMATCH",
                "Authenticated subject does not own the requested pseudonymousSubjectId.",
            )
