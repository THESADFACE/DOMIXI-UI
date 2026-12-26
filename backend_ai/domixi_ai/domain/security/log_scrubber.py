from __future__ import annotations

from typing import Any


class PiiAndHealthLogScrubber:
    """Rule #4 log/Sentry scrubber removing PII, tokens, biometric vectors, and raw audio."""

    REDACTED_KEYS = frozenset(
        {
            "authorization",
            "token",
            "password",
            "email",
            "phone",
            "rawaudio",
            "wavbase64",
            "wavbytes",
            "pcmbytes",
            "audiobytes",
            "audiofile",
            "features",
            "mfccmean",
            "mfccstd",
            "embedding",
            "advisoryvi",
            "advisoryen",
            "selfreporttags",
            "featurepayload",
            "screeningsummary",
            "signalcode",
        }
    )

    @classmethod
    def scrub(cls, data: dict[str, Any]) -> dict[str, Any]:
        cleaned: dict[str, Any] = {}
        for key, value in data.items():
            if key.lower() in cls.REDACTED_KEYS:
                cleaned[key] = "[REDACTED]"
            elif isinstance(value, dict):
                cleaned[key] = cls.scrub(value)
            elif isinstance(value, list):
                cleaned[key] = [cls.scrub(v) if isinstance(v, dict) else v for v in value]
            else:
                cleaned[key] = value
        return cleaned
