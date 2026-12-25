# Cập nhật: <Tiêu đề ngắn gọn của đợt cập nhật>

> **Mẫu chuẩn cho Rule #2** — Copy file này thành `docs/updates/YYYY-MM-DD_vX.Y.Z_<slug>.md` cho mỗi PR / đợt cập nhật.

## 1. Thông tin chung (Metadata)
| Thuộc tính | Giá trị |
| :--- | :--- |
| **Phiên bản mục tiêu** | `vX.Y.Z` |
| **Ngày cập nhật** | `YYYY-MM-DD` |
| **Nhánh Git / PR** | `feature/<slug>` (hoặc `release/vX.Y.Z`) |
| **Mã yêu cầu tham chiếu** | `REQ-...` / `PROP-...` |
| **Phạm vi ảnh hưởng** | `Flutter (Web/iOS/Android)` / `Edge Audio` / `Firebase` / `Python AI` / `Rules & Infra` |

### Mục tiêu đợt cập nhật
Mô tả ngắn gọn mục đích và giá trị mang lại của lần thay đổi này.

---

## 2. Tóm tắt Thay đổi theo Tệp
| Trạng thái | Đường dẫn tệp | Mô tả thay đổi & lý do |
| :--- | :--- | :--- |
| `Added` / `Modified` / `Deleted` | `path/to/file` | Giải thích ngắn gọn |

---

## 3. Sơ đồ Luồng Dữ liệu / Kiến trúc (Mermaid)
```mermaid
flowchart LR
    A[Đầu vào] --> B[Xử lý chính]
    B --> C[Đầu ra / Lưu trữ]
```

---

## 4. Phân tích Chi tiết Tính năng, Class & Hàm (Phục vụ Code Review)

### 4.1 `<Tên Class / Module>` — `path/to/file`
- **Trách nhiệm (SRP)**: Mô tả vai trò duy nhất của class/module trong Clean Architecture.
- **Kế thừa / Giao diện (OOP)**: Implement interface nào (nếu có).

#### Hàm / Phương thức: `<tenHam(param1, param2)>`
- **Đầu vào (Inputs)**:
  - `param1` (`Type`): Ý nghĩa, ràng buộc hợp lệ (ví dụ: không rỗng, độ dài > 0).
  - `param2` (`Type`): Ý nghĩa, ràng buộc hợp lệ.
- **Đầu ra (Outputs)**:
  - Trả về `ReturnType`: Mô tả cấu trúc dữ liệu trả về.
  - Ngoại lệ / Lỗi (`Failure` / `Exception`): Liệt kê rõ các trường hợp lỗi có thể trả về.
- **Logic xử lý từng bước**:
  1. Bước 1: Validate đầu vào...
  2. Bước 2: Biến đổi / gọi UseCase hoặc Repository...
  3. Bước 3: Trả về kết quả và dọn tài nguyên tạm (nếu có).
- **Side-effects & Trạng thái**:
  - Ghi local queue / Firestore / cập nhật UI state / xóa audio buffer... (ghi rõ `Không có` nếu hàm thuần túy).
- **Edge cases đã xử lý**:
  - Trường hợp mất mạng / dữ liệu rỗng / timeout / quyền bị từ chối / gọi trùng lặp (`idempotencyKey`).

*(Lặp lại mục 4.x cho mọi class, hàm, endpoint hoặc script mới/thay đổi đáng kể.)*

---

## 5. Đánh giá Bảo mật & Quyền riêng tư (Rule #4)
- **Tác động tới Raw Audio / Feature Vector / Dữ liệu sức khỏe**: Mô tả rõ (khẳng định không rò rỉ raw audio).
- **Tác động tới Auth / Firestore Rules / API Security**: Mô tả thay đổi phân quyền hoặc kiểm tra IDOR.
- **Kiểm tra Secret & Logging**: Xác nhận không hardcode secret, không log PII/dữ liệu y tế.

---

## 6. Bằng chứng Kiểm thử & Checklist Review Code
### Kết quả chạy Test
- [ ] Unit tests: `<lệnh chạy & kết quả>`
- [ ] Integration / Data-flow tests (Rule #5): `<lệnh chạy & kết quả>`
- [ ] Security & Firestore Rules tests (Rule #4): `<lệnh chạy & kết quả>`
- [ ] Secret scan & SAST (SonarQube / pre-deploy check): `<kết quả>`

### Checklist cho Người Review
- [ ] Thay đổi bám sát `docs/SPEC.md` / `docs/proposals/` (Rule #1).
- [ ] Đã tài liệu hóa đủ Input/Output/Logic/Edge cases cho mọi hàm quan trọng (Rule #2).
- [ ] Tuân thủ Clean Architecture, SOLID và Figma Design Tokens (Rule #3).
- [ ] Đảm bảo Strict Edge-First Privacy và không có lỗ hổng IDOR/Auth/Secret (Rule #4).
- [ ] Contract dữ liệu (`docs/contracts/`) và cơ chế offline-first nhất quán (Rule #5).
