from .opc3_corpus import (
    BENCHMARK_LABELS,
    DEFAULT_OPC3_CORPUS_DIR,
    OPC3Record,
    assign_speaker_splits,
    load_opc3_dataset,
    verify_speaker_split_isolation,
)

__all__ = [
    "BENCHMARK_LABELS",
    "DEFAULT_OPC3_CORPUS_DIR",
    "OPC3Record",
    "assign_speaker_splits",
    "load_opc3_dataset",
    "verify_speaker_split_isolation",
]
