#!/usr/bin/env python3
"""
DOMIXI — Antigravity PreToolUse Hook cho run_command.
Chặn các lệnh deploy thật nếu chưa vượt qua scripts/pre_deploy_check.sh cho HEAD hiện tại.
Lưu ý: stdout PHẢI là JSON hợp lệ duy nhất theo chuẩn protojson (camelCase).
"""

import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)


def emit(decision: str, reason: str | None = None) -> None:
    obj: dict[str, str] = {"decision": decision}
    if reason:
        obj["reason"] = reason
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.stdout.flush()
    sys.exit(0)


def main() -> None:
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
    except Exception:
        emit("allow")

    tool_call = payload.get("toolCall") or {}
    args = tool_call.get("args") or {}
    cmd = str(args.get("CommandLine") or "")

    # Không chặn dry-run hoặc chính các script kiểm tra/snapshot
    if "--dry-run" in cmd or "pre_deploy_check.sh" in cmd or "create_release_snapshot.sh" in cmd:
        emit("allow")

    deploy_patterns = [
        r"(^|[;&|\s])firebase(-tools)?(@[\w.-]+)?\s+deploy\b",
        r"(^|[;&|\s])gcloud\s+(run|app|functions)\s+deploy\b",
        r"(^|[;&|\s])fastlane\s+.*(release|deploy|upload)\b",
        r"(^|[;&|\s])vercel\b.*--prod\b",
        r"(^|[;&|\s])wrangler\s+deploy\b",
        r"(^|[;&|\s])dart\s+pub\s+publish\b",
    ]

    if not any(re.search(pat, cmd) for pat in deploy_patterns):
        emit("allow")

    stamp_path = os.path.join(REPO_ROOT, ".pre_deploy_verified")
    if not os.path.isfile(stamp_path):
        emit(
            "deny",
            "DOMIXI Pre-Deploy Gate (Rule #1/#2/#4/#5): Đã chặn lệnh deploy vì chưa có xác nhận pre-deploy. "
            "Hãy chạy `./scripts/create_release_snapshot.sh vX.Y.Z` và `./scripts/pre_deploy_check.sh vX.Y.Z` đạt PASS trước khi deploy.",
        )

    try:
        with open(stamp_path, "r", encoding="utf-8") as f:
            stamp = json.load(f)
        verified_commit = str(stamp.get("commit", ""))
        verified_at = datetime.strptime(str(stamp.get("verifiedAtUtc", "")), "%Y-%m-%dT%H:%M:%SZ").replace(
            tzinfo=timezone.utc
        )
    except Exception:
        emit(
            "deny",
            "DOMIXI Pre-Deploy Gate: Tệp .pre_deploy_verified không hợp lệ. Hãy chạy lại `./scripts/pre_deploy_check.sh vX.Y.Z`.",
        )

    try:
        head_commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=REPO_ROOT, text=True).strip()
        dirty = subprocess.check_output(["git", "status", "--porcelain"], cwd=REPO_ROOT, text=True).strip()
    except Exception:
        emit(
            "deny",
            "DOMIXI Pre-Deploy Gate: Không thể kiểm tra trạng thái Git trước khi deploy.",
        )

    if dirty:
        emit(
            "deny",
            "DOMIXI Pre-Deploy Gate (Rule #1): Working tree Git đang có thay đổi chưa commit. "
            "Hãy commit, cập nhật snapshot và chạy lại `./scripts/pre_deploy_check.sh`.",
        )

    if verified_commit != head_commit:
        emit(
            "deny",
            f"DOMIXI Pre-Deploy Gate (Rule #1): Commit hiện tại ({head_commit[:7]}) khác commit đã verify ({verified_commit[:7]}). "
            "Hãy chạy lại `./scripts/pre_deploy_check.sh`.",
        )

    age_seconds = (datetime.now(timezone.utc) - verified_at).total_seconds()
    if age_seconds > 1800 or age_seconds < -60:
        emit(
            "deny",
            "DOMIXI Pre-Deploy Gate: Chứng nhận pre-deploy đã hết hạn (> 30 phút). "
            "Hãy chạy lại `./scripts/pre_deploy_check.sh` trước khi deploy.",
        )

    emit("allow")


if __name__ == "__main__":
    main()
