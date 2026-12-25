# DOMIXI — Đặc tả Sản phẩm (Product Specification)

> **Trạng thái**: Draft v0.1.0 (Source of Truth cho Rule #1)  
> **Figma Design URL**: https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2 (Song ngữ VI/EN — Laptop & iPhone)  
> **Stack công nghệ**: Flutter (Web, iOS, Android) · C++/ONNX/TFLite (Edge Audio) · Firebase (Auth, Firestore, Storage) · Python AI Service

---

## 1. Tầm nhìn Sản phẩm
**DOMIXI** (*"Một góc nhỏ để lắng nghe mình. Ghi lại giọng nói. Hiểu mình hơn mỗi ngày."*) là ứng dụng đa nền tảng giúp người dùng ghi lại giọng nói hằng ngày, trích xuất đặc trưng âm học ngay trên thiết bị biên để bảo vệ quyền riêng tư, sàng lọc sớm dấu hiệu bất thường/nguy cơ sức khỏe bằng AI, đồng bộ dữ liệu an toàn giữa các thiết bị và duy trì thói quen thông qua hệ thống minigame.

---

## 2. Yêu cầu Cốt lõi (Requirement Registry)

### Nhóm A — Đa nền tảng, UI Figma & Đồng bộ Đa thiết bị
- **`REQ-CORE-01` (Đa nền tảng)**: Hỗ trợ đồng thời Web, iPhone (iOS) và Android từ một codebase Flutter thống nhất theo Clean Architecture.
- **`REQ-CORE-02` (Chuẩn UI Figma)**: Giao diện thiết kế và bảo trì trên Figma; ánh xạ thành Design Tokens (`AppTheme`) và layout responsive (không hardcode tọa độ tuyệt đối).
- **`REQ-CORE-04` (Đa ngôn ngữ Việt – Anh & Định danh khối UI)**: Giao diện hỗ trợ tiếng Việt (`vi`) và tiếng Anh (`en`) với nút trượt chuyển đổi tức thời (`domixi-ctrl-lang-slider`); mỗi khối UI có `id` semantic và `class` chuẩn, được ghi tập trung tại `docs/contracts/ui_block_registry.json` và `docs/UI_COMPONENT_ID_REGISTRY.md`, đồng nhất từ Figma tới source code.
- **`REQ-CORE-03` (Đồng bộ Đa thiết bị)**: Đăng nhập bằng Firebase Auth; đồng bộ trạng thái tài khoản, lịch sử đặc trưng, kết quả sàng lọc và tiến độ minigame qua Cloud Firestore với cơ chế Offline-first Queue.

### Nhóm B — Thu thập Giọng nói Biên & Phân tích Sức khỏe
- **`REQ-VOICE-01` (Thu thập Giọng nói)**: Ghi âm giọng nói ổn định trên Web, iOS và Android kèm hướng dẫn chất lượng âm thanh (kiểm tra nhiễu/độ dài tối thiểu).
- **`REQ-VOICE-02` (Trích xuất Đặc trưng trên Thiết bị Biên)**: Trích xuất đặc trưng âm học (MFCC, pitch/F0, jitter, shimmer, spectral/embedding features) **ngay trên thiết bị biên**; xóa sạch raw audio buffer ngay sau khi trích xuất.
- **`REQ-AI-01` (Phân tích Bất thường & Nguy cơ Bệnh)**: Gửi vector đặc trưng (đã ẩn danh hóa, tuân thủ `docs/contracts/voice_feature_payload.schema.json`) lên Python AI Service để phân tích bất thường và ước lượng nguy cơ sức khỏe.
- **`REQ-AI-02` (Khuyến cáo Y tế An toàn)**: Mọi kết quả phân tích bắt buộc hiển thị rõ đây là **tín hiệu sàng lọc tham khảo**, không thay thế chẩn đoán y khoa (`isMedicalDiagnosis: false`).

### Nhóm C — Hệ thống Minigame & Streak
- **`REQ-GAME-01` (Minigame Trồng cây theo Streak)**: Hoàn thành phiên ghi âm hợp lệ hằng ngày giúp duy trì streak và nuôi cây phát triển qua các giai đoạn (hạt giống → mầm → cây non → trưởng thành → nở hoa).
- **`REQ-GAME-02` (Kiến trúc Minigame Mở rộng)**: Thiết kế qua abstract interface `MinigameEngine` + `MinigameRegistry` để có thể cắm thêm minigame mới trong tương lai mà không phải sửa lõi thu thập giọng nói.

### Nhóm D — Bảo mật, Quyền riêng tư & Độ tin cậy
- **`REQ-SEC-01` (Strict Edge-First Privacy)**: Mặc định không bao giờ tải raw audio lên server; dữ liệu đồng bộ được cô lập hoàn toàn theo từng `userId` qua Firestore Security Rules và xác thực JWT trên Python AI Service.
- **`REQ-SEC-02` (Kiểm thử Bảo mật Trước Deploy)**: Mọi bản phát hành phải vượt qua bài test Firestore Security Rules (Emulator Suite), Auth/IDOR, input validation, quét secret và SAST.

---

## 3. Lộ trình Phiên bản Dự kiến
- `v0.1.0`: Thiết lập bộ Rule Set đa IDE, cấu hình MCP, khung tài liệu, schema contract và Pre-Deploy Hook.
- `v0.2.0`: Khởi tạo khung Flutter + Web + Python AI (OOP) + Design System song ngữ VI/EN từ Figma + Authentication (Đăng nhập / Đăng ký) + Registry ID/Class UI.
- `v0.3.0`: Module ghi âm & `EdgeFeatureExtractor` trên thiết bị biên + `SyncQueue` offline-first.
- `v0.4.0`: Python AI Service phân tích đặc trưng giọng nói + hiển thị kết quả sàng lọc.
- `v0.5.0`: `MinigameEngine` và minigame Trồng cây theo streak đồng bộ đa thiết bị.
