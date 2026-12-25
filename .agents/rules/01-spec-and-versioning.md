---
description: Rule #1 — Bám sát ý tưởng đề xuất và lưu trữ/đánh dấu phiên bản trước khi deploy.
---

# Rule #1: Bám sát Ý tưởng Đề xuất & Versioning Trước Deploy

## 1. Bám sát Nguồn sự thật (Source of Truth)
- Trước khi thiết kế, tạo nhánh hoặc viết code cho bất kỳ tính năng/thay đổi nào, **bắt buộc đọc và đối chiếu**:
  1. `docs/SPEC.md` (đặc tả tổng thể sản phẩm DOMIXI).
  2. File đề xuất liên quan trong `docs/proposals/`.
  3. Thiết kế UI chuẩn trên **Figma** (qua Figma MCP — xem `06-figma-and-mcp-workflow.md`).
- **Chống trôi phạm vi (No Scope Creep)**:
  - Không tự ý thêm màn hình, luồng nghiệp vụ, API hoặc cơ chế lưu trữ chưa có trong `docs/SPEC.md` hoặc `docs/proposals/`.
  - Nếu phát hiện yêu cầu thiếu hoặc cần điều chỉnh ý tưởng gốc, phải dừng lại, tạo/cập nhật proposal từ `docs/proposals/_TEMPLATE.md` và chờ xác nhận trước khi code.
  - Mọi PR/cập nhật phải trích dẫn rõ mã yêu cầu (ví dụ `REQ-VOICE-01`, `REQ-GAME-01`) trong tài liệu cập nhật ở `docs/updates/`.

## 2. Quy trình Lưu phiên bản Trước khi Deploy Thật
Tuyệt đối **không deploy trực tiếp** từ working tree bẩn hoặc khi chưa tạo mốc phiên bản có thể rollback tức thì.

### 2.1 Quy ước nhánh & Semantic Versioning (`vX.Y.Z`)
- `main`: Luôn phản ánh phiên bản ổn định mới nhất đã/sẵn sàng phát hành.
- `feature/<slug>`, `fix/<slug>`: Nhánh phát triển hằng ngày.
- `release/vX.Y.Z`: Nhánh chuẩn bị phát hành trước mọi lần deploy thật (production/staging chính thức).
- Quy tắc SemVer:
  - `MAJOR (X)`: Thay đổi phá vỡ tương thích contract dữ liệu (`docs/contracts/`) hoặc kiến trúc lõi.
  - `MINOR (Y)`: Thêm tính năng mới (ví dụ thêm minigame mới, model phân tích mới) nhưng vẫn tương thích ngược.
  - `PATCH (Z)`: Sửa lỗi, vá bảo mật, tối ưu nội bộ.

### 2.2 Checklist Bắt buộc Trước Mọi Lệnh Deploy
1. Working tree Git sạch (`git status --porcelain` trống), mọi thay đổi đã được commit trên nhánh `release/vX.Y.Z` (hoặc `main`).
2. Chạy `scripts/create_release_snapshot.sh vX.Y.Z` để:
   - Lưu bản sao toàn bộ file cấu hình & bảo mật quan trọng (`firebase.json`, `firestore.rules`, `storage.rules`, `firestore.indexes.json`, `docs/contracts/*`, `pubspec.lock` / `requirements.txt` nếu có) vào `snapshots/vX.Y.Z/`.
   - Ghi nhận commit hash, thời điểm và metadata bản phát hành trong `snapshots/vX.Y.Z/MANIFEST.json`.
   - Tạo annotated Git tag `vX.Y.Z`.
3. Cập nhật mục `[vX.Y.Z]` trong `CHANGELOG.md`.
4. Đảm bảo đã có file giải thích chi tiết trong `docs/updates/YYYY-MM-DD_vX.Y.Z_<slug>.md` (Rule #2).
5. Chạy `scripts/pre_deploy_check.sh vX.Y.Z` và đạt **PASS 100%** (bao gồm toàn bộ test bảo mật ở Rule #4 và test luồng dữ liệu ở Rule #5).
6. Chỉ thực thi lệnh deploy (`firebase deploy`, `gcloud run deploy`, phát hành store) sau khi bước 5 pass hoàn toàn.

## 3. Quy tắc Rollback Nhanh
- Khi sự cố xảy ra sau deploy, ưu tiên rollback về tag `vX.Y.Z` liền trước và khôi phục rules/config từ `snapshots/vX.Y.Z/` trước khi điều tra nguyên nhân.
