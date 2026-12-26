from __future__ import annotations

from pathlib import Path
from typing import Any

BACKEND_AI_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_EDGE_ARTIFACT_PATH = BACKEND_AI_ROOT / "artifacts" / "edge_voice_extractor_v1.json"


def __getattr__(name: str) -> Any:
    if name == "train_edge_extractor":
        from .train_edge_extractor import train_edge_extractor

        return train_edge_extractor
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


__all__ = ["DEFAULT_EDGE_ARTIFACT_PATH", "train_edge_extractor"]
