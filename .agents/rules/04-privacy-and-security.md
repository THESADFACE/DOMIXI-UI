---
description: Rule #4 — Bảo mật dữ liệu giọng nói/sức khỏe theo nguyên tắc Strict Edge-First Privacy và test bảo mật trước deploy.
---

# Rule #4: Bảo mật Dữ liệu Người dùng & Kiểm thử Bảo mật Trước Deploy

DOMIXI xử lý **dữ liệu sinh trắc học giọng nói** và **tín hiệu bất thường sức khỏe** — thuộc nhóm dữ liệu cá nhân cực kỳ nhạy cảm. Bảo mật là điều kiện tiên quyết, không phải tính năng phụ.

## 1. Strict Edge-First Privacy (Quyền riêng tư trên Thiết bị biên)
- **Cấm gửi Raw Audio mặc định**:
  - Ghi âm và trích xuất đặc trưng âm học (MFCC, pitch/F0, jitter, shimmer, spectral/embedding vector...) **phải thực hiện trên thiết bị biên (on-device)**.
  - Tuyệt đối **không** upload file âm thanh thô (`.wav`, `.m4a`, `.aac`, `.ogg`, `.pcm` hoặc base64 raw audio) lên Firebase Storage, Firestore hay Python AI Service trừ khi có đề xuất opt-in được phê duyệt rõ ràng và mã hóa đầu-cuối.
- **Vòng đời bộ nhớ âm thanh (Audio Buffer Hygiene)**:
  - Buffer âm thanh thô chỉ được giữ trong bộ nhớ tạm (RAM) hoặc tệp tạm mã hóa và **bắt buộc xóa/giải phóng ngay lập tức** sau khi trích xuất xong feature vector (trong khối `finally`, kể cả khi trích xuất lỗi).
- **Tách biệt định danh (Pseudonymization)**:
  - Payload gửi tới Python AI Service chỉ chứa `pseudonymousSubjectId` (hoặc token phiên ẩn danh) + vector đặc trưng + metadata tối thiểu — **không** đính kèm email, họ tên, số điện thoại hay thiết bị gốc.
- **Ranh giới Y tế (Non-Diagnostic Advisory)**:
  - Mọi kết quả phân tích bất thường/nguy cơ sức khỏe phải gắn trường metadata `isMedicalDiagnosis: false` và hiển thị khuyến cáo sàng lọc tham khảo, không thay thế chẩn đoán bác sĩ.

## 2. Bảo mật Xác thực, Phân quyền & Hạ tầng
- **Authentication & Authorization**:
  - Bắt buộc xác thực qua Firebase Auth trên mọi endpoint/collection dữ liệu người dùng.
  - **Firestore Security Rules**: Khi tạo hoặc sửa `firestore.rules`, bắt buộc sử dụng quy trình chuyên trách (`firestore-rules-author` / `firebase-security-rules-auditor`), áp dụng nguyên tắc mặc định từ chối (`allow read, write: if false`), kiểm tra chặt `request.auth.uid == userId`, `hasOnly()`, kiểu dữ liệu, giới hạn kích thước document và chống sửa đổi các trường chỉ-server (ví dụ kết quả AI hoặc thời gian server).
  - **Python AI Service**: Xác minh Firebase ID Token (JWT) ở mọi route; kiểm tra quyền sở hữu tài nguyên để chống **IDOR / BOLA**; áp dụng rate limiting và giới hạn kích thước payload đầu vào.
- **Mã hóa & Quản lý Secrets**:
  - Truyền tải bắt buộc qua HTTPS/TLS 1.2+. Dữ liệu nhạy cảm lưu local trên thiết bị phải mã hóa (Keychain / Keystore / encrypted storage).
  - **Cấm tuyệt đối** hardcode API key, service account JSON, private key, JWT secret hoặc token trong mã nguồn, file rule hay `.mcp.json` được commit lên Git.
- **An toàn Log & Giám sát (Sentry / Analytics)**:
  - Cấm log raw audio, feature vector đầy đủ, kết quả nguy cơ bệnh lý, mật khẩu, email hay token dưới dạng plain text. Mọi integration (như Sentry) bắt buộc bật `beforeSend` scrubber để loại bỏ PII và payload y tế trước khi gửi.

## 3. Bộ Kiểm thử Bảo mật Bắt buộc Trước Mọi Lần Deploy
Trước khi deploy thật, bắt buộc có test tự động và chạy **PASS 100%** cho các hạng mục sau (được xác minh qua `scripts/pre_deploy_check.sh`):
1. **Firestore & Storage Security Rules Tests** (Firebase Emulator Suite):
   - Test truy cập chưa đăng nhập bị chặn (`PERMISSION_DENIED`).
   - Test **Cross-User / IDOR**: User A không thể đọc, ghi, sửa hoặc xóa dữ liệu đặc trưng giọng nói, lịch sử sức khỏe, hay trạng thái cây streak của User B.
   - Test ghi đè trường nhạy cảm / schema sai kiểu / payload vượt dung lượng bị từ chối.
2. **Privacy & No-Raw-Audio Guard Tests**:
   - Unit/Integration test xác minh payload đồng bộ lên server không chứa trường audio thô hoặc binary âm thanh vượt ngưỡng.
   - Test xác minh audio buffer được dọn sạch sau trích xuất (cả nhánh thành công và nhánh lỗi).
3. **API Security & Input Validation Tests** (Python AI Service):
   - Test thiếu token / token hết hạn / token giả mạo trả về `401/403`.
   - Test injection, NaN/Inf trong feature vector, mảng sai kích thước, payload quá lớn trả về `400/422`.
4. **Secret Scan & SAST**:
   - Quét lộ secret/credential trong toàn bộ repo trước deploy.
   - Chạy kiểm tra SAST (SonarQube MCP hoặc công cụ tương đương) và dependency vulnerability audit (`dart pub outdated`/audit, `pip-audit`) — **0 lỗ hổng Critical/High chưa xử lý**.
