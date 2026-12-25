from __future__ import annotations

from abc import ABC, abstractmethod

from ..contracts import AnalyzerSignal, VoiceFeaturePayload


class BaseHealthAnalyzer(ABC):
    """Mandatory Rule #3 OCP base class for all vocal screening analyzers."""

    @property
    @abstractmethod
    def analyzer_id(self) -> str:
        """Unique stable identifier for this analyzer."""

    @property
    @abstractmethod
    def version(self) -> str:
        """SemVer version string pinned in screening responses."""

    @abstractmethod
    def analyze(self, payload: VoiceFeaturePayload) -> AnalyzerSignal:
        """Evaluate anonymized acoustic features and emit a non-diagnostic signal."""


class AnalyzerRegistry:
    """Open/Closed registry allowing new acoustic models to be plugged in dynamically."""

    def __init__(self) -> None:
        self._analyzers: dict[str, BaseHealthAnalyzer] = {}

    def register(self, analyzer: BaseHealthAnalyzer) -> None:
        self._analyzers[analyzer.analyzer_id] = analyzer

    def list_ids(self) -> list[str]:
        return list(self._analyzers.keys())

    def run_all(self, payload: VoiceFeaturePayload) -> list[AnalyzerSignal]:
        return [analyzer.analyze(payload) for analyzer in self._analyzers.values()]
