---
description: Rule #2 — Tạo file .md giải thích chi tiết mọi cập nhật, tính năng và hàm phục vụ review code.
---

# Rule #2: Tài liệu `.md` Chi tiết cho Mỗi Lần Cập nhật (Code Review)

## 1. Nguyên tắc Bắt buộc
- **Mỗi PR hoặc mỗi đợt cập nhật tính năng/sửa lỗi/cấu trúc** bắt buộc đi kèm **1 file Markdown** trong thư mục `docs/updates/`.
- Quy ước đặt tên:
  ```text
  docs/updates/YYYY-MM-DD_vX.Y.Z_<slug-ngan-gon>.md
  ```
  Ví dụ: `docs/updates/2026-12-26_v0.2.0_edge-voice-extractor.md`.
- Ngôn ngữ: **Tiếng Việt** rõ ràng, giữ nguyên thuật ngữ kỹ thuật chuyên ngành tiếng Anh (tên class, hàm, kiểu dữ liệu, giao thức).
- Sử dụng mẫu chuẩn tại `docs/updates/_TEMPLATE.md` — không được bỏ trống các mục cốt lõi.

## 2. Nội dung Bắt buộc trong Mỗi File Cập nhật
1. **Thông tin chung (Metadata)**:
   - Phiên bản dự kiến (`vX.Y.Z`), ngày cập nhật, nhánh Git, mã yêu cầu tham chiếu từ `docs/SPEC.md` / `docs/proposals/`.
   - Mục tiêu ngắn gọn và phạm vi thay đổi (Web / iOS / Android / Edge Audio / Firebase / Python AI).
2. **Tóm tắt Thay đổi theo Tệp**:
   - Liệt kê các file tạo mới, chỉnh sửa, xóa cùng lý do thay đổi.
3. **Sơ đồ Luồng dữ liệu / Kiến trúc (Mermaid)**:
   - Bắt buộc có ít nhất 1 sơ đồ `flowchart` hoặc `sequenceDiagram` bằng Mermaid minh họa đường đi dữ liệu hoặc tương tác giữa các lớp bị ảnh hưởng.
4. **Phân tích Chi tiết Tính năng, Class & Hàm**:
   - Với **mỗi class, method, hàm hoặc endpoint** mới / bị sửa đổi đáng kể, bắt buộc trình bày đầy đủ:
     - **Vị trí**: Đường dẫn file & tên class/hàm.
     - **Đầu vào (Inputs)**: Tên tham số, kiểu dữ liệu, ràng buộc hợp lệ (validation/preconditions).
     - **Đầu ra (Outputs)**: Kiểu trả về, cấu trúc payload, mã lỗi/exception có thể phát sinh.
     - **Logic xử lý**: Diễn giải từng bước theo thứ tự thực thi (không viết chung chung kiểu "xử lý dữ liệu").
     - **Side-effects & Trạng thái**: Ghi local cache, gọi Firestore, cập nhật streak, xóa audio buffer...
     - **Edge cases**: Xử lý mất mạng, dữ liệu rỗng/lỗi định dạng, quyền bị từ chối, đồng bộ trùng lặp.
5. **Tác động Bảo mật & Quyền riêng tư**:
   - Đánh giá rõ thay đổi có chạm tới dữ liệu giọng nói, đặc trưng sinh trắc học, dữ liệu sức khỏe, Auth hay Firestore Rules không, và liệt kê test bảo mật đã chạy.
6. **Bằng chứng Kiểm thử & Checklist Review Code**:
   - Lệnh test đã chạy, kết quả pass/fail, và checklist để người review đối chiếu nhanh.

## 3. Tiêu chí Hoàn tất (Definition of Done)
- Không coi một task là hoàn thành nếu file `.md` cập nhật chưa được viết hoặc chỉ mô tả sơ sài thiếu Input/Output/Logic của hàm.
- Khi có sửa đổi sau code review, phải cập nhật lại file `.md` tương ứng để tài liệu luôn khớp 100% với code thực tế.
