from __future__ import annotations

import json
import os
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path

from ...domain.contracts import StudyCollectionRecord, StudyCollectionSummaryResponse

BACKEND_AI_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_STUDY_DB_PATH = BACKEND_AI_ROOT / "data_private" / "study_collection.db"


class StudyCollectionRepository:
    """Thread-safe SQLite repository for anonymized opt-in study records (REQ-STUDY-01)."""

    def __init__(self, db_path: Path | str | None = None) -> None:
        resolved = (
            os.environ.get("DOMIXI_STUDY_DB_PATH", str(DEFAULT_STUDY_DB_PATH))
            if db_path is None
            else str(db_path)
        )
        self.db_path = resolved
        if self.db_path != ":memory:" and not self.db_path.startswith("file:"):
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)

        self._lock = threading.Lock()
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            if self.db_path != ":memory:":
                self._conn.execute("PRAGMA journal_mode=WAL;")
            with self._conn:
                self._conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS study_records (
                        idempotency_key TEXT PRIMARY KEY,
                        pseudonymous_subject_id TEXT NOT NULL,
                        task_id TEXT NOT NULL,
                        qc_status TEXT NOT NULL,
                        signal_code TEXT NOT NULL,
                        confidence REAL NOT NULL,
                        self_report_tags_json TEXT NOT NULL,
                        record_json TEXT NOT NULL,
                        created_at_utc TEXT NOT NULL
                    )
                    """
                )
                self._conn.execute(
                    """
                    CREATE INDEX IF NOT EXISTS idx_study_subject
                    ON study_records(pseudonymous_subject_id)
                    """
                )

    def save_idempotent(self, record: StudyCollectionRecord) -> tuple[bool, str]:
        """Persist a validated StudyCollectionRecord idempotently by idempotencyKey.

        Returns `(created, idempotency_key)` where `created=False` indicates a duplicate key.
        """
        key = str(record.idempotencyKey)
        now_utc = datetime.now(timezone.utc).isoformat()
        tags_json = json.dumps(list(record.selfReportTags))
        record_json = record.model_dump_json()

        with self._lock:
            cur = self._conn.execute(
                "SELECT 1 FROM study_records WHERE idempotency_key = ?",
                (key,),
            )
            if cur.fetchone() is not None:
                return False, key

            with self._conn:
                self._conn.execute(
                    """
                    INSERT INTO study_records (
                        idempotency_key,
                        pseudonymous_subject_id,
                        task_id,
                        qc_status,
                        signal_code,
                        confidence,
                        self_report_tags_json,
                        record_json,
                        created_at_utc
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        key,
                        record.pseudonymousSubjectId,
                        record.taskId,
                        record.qcStatus,
                        record.screeningSummary.signalCode,
                        float(record.screeningSummary.confidence),
                        tags_json,
                        record_json,
                        now_utc,
                    ),
                )
            return True, key

    def get_summary(self) -> StudyCollectionSummaryResponse:
        """Return strictly anonymized aggregate counts (zero subject IDs or raw vectors)."""
        with self._lock:
            total = int(
                self._conn.execute("SELECT COUNT(*) FROM study_records").fetchone()[0]
            )
            by_task = {
                str(row[0]): int(row[1])
                for row in self._conn.execute(
                    "SELECT task_id, COUNT(*) FROM study_records GROUP BY task_id"
                ).fetchall()
            }
            by_qc = {
                str(row[0]): int(row[1])
                for row in self._conn.execute(
                    "SELECT qc_status, COUNT(*) FROM study_records GROUP BY qc_status"
                ).fetchall()
            }
            by_signal = {
                str(row[0]): int(row[1])
                for row in self._conn.execute(
                    "SELECT signal_code, COUNT(*) FROM study_records GROUP BY signal_code"
                ).fetchall()
            }
            by_tag: dict[str, int] = {}
            for (tags_raw,) in self._conn.execute(
                "SELECT self_report_tags_json FROM study_records"
            ).fetchall():
                for tag in json.loads(tags_raw):
                    by_tag[str(tag)] = by_tag.get(str(tag), 0) + 1

        return StudyCollectionSummaryResponse(
            schemaVersion="1.0.0",
            totalRecords=total,
            byTask=by_task,
            byQcStatus=by_qc,
            bySignalCode=by_signal,
            bySelfReportTag=by_tag,
            isMedicalDiagnosis=False,
        )

    def close(self) -> None:
        with self._lock:
            self._conn.close()
