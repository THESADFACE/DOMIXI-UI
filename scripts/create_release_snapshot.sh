#!/usr/bin/env bash
set -euo pipefail

# DOMIXI — Rule #1: Tạo snapshot cấu hình/rules & SemVer Git tag trước khi deploy
# Usage: ./scripts/create_release_snapshot.sh vX.Y.Z

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_ROOT}"

VERSION="${1:-}"
SEMVER_REGEX='^v[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'

if [[ -z "${VERSION}" || ! "${VERSION}" =~ ${SEMVER_REGEX} ]]; then
  echo "ERROR: Phải truyền phiên bản SemVer hợp lệ (ví dụ: v0.1.0)." >&2
  echo "Usage: ./scripts/create_release_snapshot.sh vX.Y.Z" >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree Git chưa sạch. Hãy commit mọi thay đổi trước khi tạo release snapshot." >&2
  git status -sb >&2
  exit 1
fi

HEAD_COMMIT="$(git rev-parse HEAD)"
CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"

# Kiểm tra xung đột Git tag
if git rev-parse -q --verify "refs/tags/${VERSION}" >/dev/null; then
  TAG_COMMIT="$(git rev-list -n 1 "${VERSION}")"
  if [[ "${TAG_COMMIT}" != "${HEAD_COMMIT}" ]]; then
    echo "ERROR: Tag ${VERSION} đã tồn tại và trỏ tới commit khác (${TAG_COMMIT}), không phải HEAD (${HEAD_COMMIT})." >&2
    exit 1
  fi
fi

SNAPSHOT_DIR="${REPO_ROOT}/snapshots/${VERSION}"
mkdir -p "${SNAPSHOT_DIR}"

# Danh sách các tệp/thư mục cấu hình & bảo mật quan trọng cần sao lưu để rollback nhanh
TARGETS=(
  "firebase.json"
  ".firebaserc"
  "firestore.rules"
  "storage.rules"
  "firestore.indexes.json"
  "apphosting.yaml"
  "pubspec.yaml"
  "pubspec.lock"
  "requirements.txt"
  "pyproject.toml"
  "docs/SPEC.md"
  "docs/contracts"
)

COPIED_LIST=()
for item in "${TARGETS[@]}"; do
  if [[ -e "${REPO_ROOT}/${item}" ]]; then
    DEST_PARENT="${SNAPSHOT_DIR}/$(dirname "${item}")"
    mkdir -p "${DEST_PARENT}"
    cp -R "${REPO_ROOT}/${item}" "${DEST_PARENT}/"
    COPIED_LIST+=("${item}")
  fi
done

# Ghi MANIFEST.json bằng python3 để đảm bảo JSON chuẩn
python3 - "${SNAPSHOT_DIR}/MANIFEST.json" "${VERSION}" "${HEAD_COMMIT}" "${CURRENT_BRANCH}" "${COPIED_LIST[@]}" <<'PY'
import json
import sys
from datetime import datetime, timezone

manifest_path = sys.argv[1]
version = sys.argv[2]
commit = sys.argv[3]
branch = sys.argv[4]
files = sys.argv[5:]

manifest = {
    "version": version,
    "commit": commit,
    "branch": branch,
    "createdAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "snapshottedPaths": files,
}

with open(manifest_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write("\n")
PY

echo "OK: Đã tạo snapshot tại snapshots/${VERSION}/ (${#COPIED_LIST[@]} mục)."

# Nếu snapshots/ có thay đổi mới, nhắc commit trước khi gắn tag cuối cùng
if [[ -n "$(git status --porcelain -- "snapshots/${VERSION}")" ]]; then
  echo "INFO: Snapshot mới vừa được tạo tại snapshots/${VERSION}/."
  echo "      Hãy commit thư mục snapshots/${VERSION}/ rồi chạy lại script này để gắn tag ${VERSION} đúng trên commit release."
  exit 0
fi

if ! git rev-parse -q --verify "refs/tags/${VERSION}" >/dev/null; then
  git tag -a "${VERSION}" -m "Release ${VERSION} (pre-deploy snapshot verified)"
  echo "OK: Đã tạo annotated Git tag ${VERSION} tại commit ${HEAD_COMMIT}."
else
  echo "OK: Annotated tag ${VERSION} đã trỏ đúng vào HEAD (${HEAD_COMMIT})."
fi
