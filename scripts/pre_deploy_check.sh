#!/usr/bin/env bash
set -euo pipefail

# DOMIXI — Kiểm tra toàn diện Rule #1 -> #5 trước khi deploy thật
# Usage: ./scripts/pre_deploy_check.sh [vX.Y.Z]

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_ROOT}"

SEMVER_REGEX='^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'
ERRORS=0

pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*" >&2; ERRORS=$((ERRORS + 1)); }
skip() { echo "[SKIP] $*"; }

echo "=== DOMIXI Pre-Deploy Verification (Rules #1 -> #5) ==="

# ------------------------------------------------------------------
# 1. Rule #1 — Working tree sạch, SemVer tag, Snapshot & CHANGELOG
# ------------------------------------------------------------------
if [[ -n "$(git status --porcelain)" ]]; then
  fail "Rule #1: Working tree Git chưa sạch. Hãy commit mọi thay đổi trước khi deploy."
else
  pass "Rule #1: Working tree Git sạch."
fi

VERSION="${1:-}"
if [[ -z "${VERSION}" ]]; then
  VERSION="$(git tag --points-at HEAD | grep -E "${SEMVER_REGEX}" | head -n 1 || true)"
fi

if [[ -z "${VERSION}" || ! "${VERSION}" =~ ${SEMVER_REGEX} ]]; then
  fail "Rule #1: Không tìm thấy SemVer tag hợp lệ (vX.Y.Z) trên HEAD. Chạy ./scripts/create_release_snapshot.sh vX.Y.Z"
else
  HEAD_COMMIT="$(git rev-parse HEAD)"
  if git rev-parse -q --verify "refs/tags/${VERSION}" >/dev/null; then
    TAG_COMMIT="$(git rev-list -n 1 "${VERSION}")"
    if [[ "${TAG_COMMIT}" == "${HEAD_COMMIT}" ]]; then
      pass "Rule #1: Git tag ${VERSION} khớp HEAD (${HEAD_COMMIT:0:7})."
    else
      fail "Rule #1: Git tag ${VERSION} trỏ tới ${TAG_COMMIT:0:7}, không khớp HEAD (${HEAD_COMMIT:0:7})."
    fi
  else
    fail "Rule #1: Git tag ${VERSION} chưa tồn tại."
  fi

  if [[ -f "${REPO_ROOT}/snapshots/${VERSION}/MANIFEST.json" ]]; then
    pass "Rule #1: Tồn tại snapshot snapshots/${VERSION}/MANIFEST.json."
  else
    fail "Rule #1: Thiếu snapshot snapshots/${VERSION}/MANIFEST.json. Chạy ./scripts/create_release_snapshot.sh ${VERSION}"
  fi

  VER_NO_V="${VERSION#v}"
  if [[ -f "${REPO_ROOT}/CHANGELOG.md" ]] && grep -qE "\[(${VERSION}|${VER_NO_V})\]" "${REPO_ROOT}/CHANGELOG.md"; then
    pass "Rule #1: CHANGELOG.md đã ghi nhận phiên bản ${VERSION}."
  else
    fail "Rule #1: CHANGELOG.md chưa có mục [${VER_NO_V}] hoặc [${VERSION}]."
  fi
fi

# ------------------------------------------------------------------
# 2. Rule #2 — Tài liệu .md chi tiết trong docs/updates/
# ------------------------------------------------------------------
if [[ -n "${VERSION}" ]]; then
  UPDATE_DOC="$(find "${REPO_ROOT}/docs/updates" -maxdepth 1 -type f -name "*_${VERSION}_*.md" ! -name "_TEMPLATE.md" 2>/dev/null | head -n 1 || true)"
  if [[ -z "${UPDATE_DOC}" ]]; then
    fail "Rule #2: Thiếu file giải thích cập nhật docs/updates/YYYY-MM-DD_${VERSION}_<slug>.md."
  else
    MISSING_SECTIONS=()
    grep -qi "Đầu vào" "${UPDATE_DOC}" || MISSING_SECTIONS+=("Đầu vào")
    grep -qi "Đầu ra" "${UPDATE_DOC}" || MISSING_SECTIONS+=("Đầu ra")
    grep -qi "Logic" "${UPDATE_DOC}" || MISSING_SECTIONS+=("Logic")
    grep -q '```mermaid' "${UPDATE_DOC}" || MISSING_SECTIONS+=("Sơ đồ Mermaid")

    if [[ ${#MISSING_SECTIONS[@]} -gt 0 ]]; then
      fail "Rule #2: File $(basename "${UPDATE_DOC}") thiếu mục bắt buộc: ${MISSING_SECTIONS[*]}."
    else
      pass "Rule #2: File cập nhật $(basename "${UPDATE_DOC}") đầy đủ Đầu vào/Đầu ra/Logic/Mermaid."
    fi
  fi
fi

# ------------------------------------------------------------------
# 3. Rule #4 — Quét lộ Secret & kiểm tra cấu hình bảo mật
# ------------------------------------------------------------------
if python3 - "${REPO_ROOT}" <<'PY'
import os
import re
import sys

root = sys.argv[1]
skip_dirs = {".git", "node_modules", ".dart_tool", "build", ".venv", "venv", "snapshots"}
skip_files = {".mcp.json.example", "pre_deploy_check.sh"}

patterns = [
    ("Private Key", re.compile(r"-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----")),
    ("GitHub Token", re.compile(r"\b(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,})\b")),
    ("Google API Key", re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b")),
    ("AWS Access Key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Hardcoded Secret", re.compile(r"""(?i)(api_key|secret_key|private_key)\s*[:=]\s*["'][A-Za-z0-9_\-]{20,}["']""")),
]

hits = []
for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = [d for d in dirnames if d not in skip_dirs]
    for fname in filenames:
        if fname in skip_files or fname.endswith((".png", ".jpg", ".jpeg", ".gif", ".pdf", ".ico", ".lock")):
            continue
        fpath = os.path.join(dirpath, fname)
        rel = os.path.relpath(fpath, root)
        try:
            with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read()
        except OSError:
            continue
        for label, rx in patterns:
            if rx.search(content):
                hits.append(f"  - {rel} ({label})")

if hits:
    print("\n".join(hits), file=sys.stderr)
    sys.exit(1)
PY
then
  pass "Rule #4: Quét secret không phát hiện credential hardcode."
else
  fail "Rule #4: Phát hiện nghi vấn lộ secret/credential (xem chi tiết ở trên)."
fi

# Kiểm tra JSON Schema contracts (Rule #5)
if [[ -d "${REPO_ROOT}/docs/contracts" ]]; then
  if python3 - "${REPO_ROOT}/docs/contracts" <<'PY'
import glob, json, os, sys
folder = sys.argv[1]
files = glob.glob(os.path.join(folder, "*.json"))
if not files:
    sys.exit(1)
for fp in files:
    with open(fp, "r", encoding="utf-8") as f:
        data = json.load(f)
    if "properties" not in data or "schemaVersion" not in data.get("properties", {}):
        print(f"Contract thiếu schemaVersion: {fp}", file=sys.stderr)
        sys.exit(1)
PY
  then
    pass "Rule #5: Toàn bộ JSON Schema trong docs/contracts/ hợp lệ và có schemaVersion."
  else
    fail "Rule #5: Contract JSON trong docs/contracts/ bị lỗi cú pháp hoặc thiếu schemaVersion."
  fi
fi

# ------------------------------------------------------------------
# 4. Tự động chạy Test Suites (Flutter / Python AI / Firestore Rules)
# ------------------------------------------------------------------
if [[ -f "${REPO_ROOT}/pubspec.yaml" ]]; then
  if command -v flutter >/dev/null 2>&1; then
    if flutter analyze && flutter test; then
      pass "Rule #3/#5: flutter analyze & flutter test đạt PASS."
    else
      fail "Rule #3/#5: flutter analyze hoặc flutter test FAIL."
    fi
  else
    fail "Rule #3/#5: Dự án có pubspec.yaml nhưng máy chưa cài flutter CLI."
  fi
else
  skip "Flutter tests (chưa khởi tạo pubspec.yaml)."
fi

if [[ -d "${REPO_ROOT}/ai_service" || -f "${REPO_ROOT}/pyproject.toml" ]]; then
  if command -v pytest >/dev/null 2>&1; then
    if pytest; then
      pass "Rule #4/#5: Python AI pytest đạt PASS."
    else
      fail "Rule #4/#5: Python AI pytest FAIL."
    fi
  else
    fail "Rule #4/#5: Dự án có Python AI service nhưng chưa cài pytest."
  fi
else
  skip "Python AI tests (chưa khởi tạo ai_service/ hoặc pyproject.toml)."
fi

if [[ -f "${REPO_ROOT}/firestore.rules" ]]; then
  if [[ -f "${REPO_ROOT}/tests/security/package.json" ]]; then
    if (cd "${REPO_ROOT}/tests/security" && npm test); then
      pass "Rule #4: Firestore Security Rules test suite đạt PASS."
    else
      fail "Rule #4: Firestore Security Rules test suite FAIL."
    fi
  else
    fail "Rule #4: Đã có firestore.rules nhưng thiếu bộ test bảo mật tại tests/security/package.json."
  fi
else
  skip "Firestore Security Rules tests (chưa khởi tạo firestore.rules)."
fi

# ------------------------------------------------------------------
# 5. Tổng kết & Cấp dấu xác nhận cho Pre-Deploy Hook
# ------------------------------------------------------------------
echo "-------------------------------------------------------"
if [[ "${ERRORS}" -gt 0 ]]; then
  echo "PRE-DEPLOY CHECK FAILED: ${ERRORS} hạng mục chưa đạt. Đã chặn deploy." >&2
  rm -f "${REPO_ROOT}/.pre_deploy_verified"
  exit 1
fi

python3 - "${REPO_ROOT}/.pre_deploy_verified" "${VERSION}" "$(git rev-parse HEAD)" <<'PY'
import json, sys
from datetime import datetime, timezone

out_path, version, commit = sys.argv[1], sys.argv[2], sys.argv[3]
payload = {
    "version": version,
    "commit": commit,
    "verifiedAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(payload, f, indent=2)
    f.write("\n")
PY

echo "PRE-DEPLOY CHECK PASSED (100%). Đã cấp dấu xác nhận cho ${VERSION} (hiệu lực 30 phút cho HEAD hiện tại)."
