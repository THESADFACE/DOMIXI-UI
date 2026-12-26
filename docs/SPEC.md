# DOMIXI — Đặc tả Sản phẩm (Product Specification)

> **Trạng thái**: Active v0.3.0 (Source of Truth cho Rule #1)  
> **Figma Design URL**: https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2 (Song ngữ VI/EN — 6 trang Laptop & iPhone)  
> **Stack công nghệ**: Flutter (Web, iOS, Android) · Web OOP Client · C++/ONNX/TFLite (Edge Audio) · Firebase (Auth, Firestore, Storage) · Python AI Service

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
- **`REQ-NAV-01` (Kiến trúc 6 Trang & Thanh Điều hướng Thích ứng)**: Sau đăng nhập, ứng dụng cung cấp đầy đủ 6 trang (`Tổng quan`, `Ghi âm`, `Nhật ký`, `Khu vườn`, `Nhận xét`, `Hồ sơ`). Trên Web/Laptop (`≥ 960px`) dùng Left Sidebar 6 mục + Topbar; trên iPhone (`< 960px`) dùng Bottom Tab Bar 5 mục (nút Ghi âm nổi bật ở giữa) + nút tắt Hồ sơ trên Topbar.

### Nhóm B — Thu thập Giọng nói Biên & Phân tích Sức khỏe
- **`REQ-VOICE-01` (Thu thập Giọng nói)**: Ghi âm giọng nói ổn định trên Web, iOS và Android kèm hướng dẫn chất lượng âm thanh (kiểm tra nhiễu/độ dài tối thiểu).
- **`REQ-VOICE-02` (Trích xuất Đặc trưng trên Thiết bị Biên)**: Trích xuất đặc trưng âm học (MFCC, pitch/F0, jitter, shimmer, spectral/embedding features) **ngay trên thiết bị biên**; xóa sạch raw audio buffer ngay sau khi trích xuất.
- **`REQ-VOICE-03` (Audio Guard & Nghe lại Cục bộ / A-B Replay)**: Tách biệt Daily Voice Quest và Voice Postcard; cung cấp Audio Guard kiểm tra thời lượng, im lặng, clipping và SNR trước khi lưu; hỗ trợ nghe lại tức thời và nghe đối chiếu A/B hai bản ghi cùng nhiệm vụ từ kho lưu cục bộ trên thiết bị (opt-in, **0 byte raw audio** gửi ra mạng).
- **`REQ-AI-01` (Phân tích Bất thường & Nguy cơ Bệnh)**: Gửi vector đặc trưng (đã ẩn danh hóa, tuân thủ `docs/contracts/voice_feature_payload.schema.json`) lên Python AI Service để phân tích bất thường và ước lượng nguy cơ sức khỏe.
- **`REQ-AI-02` (Khuyến cáo Y tế An toàn)**: Mọi kết quả phân tích bắt buộc hiển thị rõ đây là **tín hiệu sàng lọc tham khảo**, không thay thế chẩn đoán y khoa (`isMedicalDiagnosis: false`).
- **`REQ-AI-03` (Insight 3 Phần Trung thực & Research Sandbox)**: Hiển thị nhận xét dạng ngôn ngữ tự nhiên gồm 3 phần (*Quan sát – Bối cảnh – Gợi ý*) có nhãn nguồn rõ ràng, ẩn thông số kỹ thuật trong ngăn kéo thu gọn, cảnh báo khẩn cấp nếu tự báo cáo khó thở nặng, và gắn nhãn `MINH HỌA NGHIÊN CỨU` cho khu vực thử nghiệm mô hình.
- **`REQ-AI-04` (Trích xuất Đặc trưng Biên Thuần nhất & Sàng lọc Hô hấp/Khàn giọng `OPC_3`)**: Triển khai thuật toán DSP thuần nhất từ nguyên lý gốc trên cả 3 nền tảng (Python, Flutter/Dart, Web/JS) tạo 49 đặc trưng âm học + `embedding` 32 chiều (sai lệch số học `<= 1e-4`), kết hợp mô hình phân loại hô hấp/khàn giọng được huấn luyện và hiệu chỉnh nhiệt độ theo chia tách độc lập người nói (*speaker-independent split*) trên ngữ liệu `OPC_3`, giữ nguyên `VoiceFeaturePayload` v1.0.0 và `isMedicalDiagnosis: false`.

### Nhóm C — Hệ thống Minigame & Streak
- **`REQ-GAME-01` (Minigame Trồng cây theo Streak)**: Hoàn thành phiên ghi âm hợp lệ hằng ngày giúp duy trì streak và nuôi cây phát triển qua các giai đoạn (hạt giống → mầm → cây non → trưởng thành → nở hoa).
- **`REQ-GAME-02` (Kiến trúc Minigame Mở rộng)**: Thiết kế qua abstract interface `MinigameEngine` + `MinigameRegistry` để có thể cắm thêm minigame mới trong tương lai mà không phải sửa lõi thu thập giọng nói.
- **`REQ-GAME-03` (Tree Guard & Nghỉ Hôm Nay)**: Cho phép đổi tên cây, tối đa 1 bước phát triển/ngày, nút **"Nghỉ hôm nay"** không phạt streak kèm cơ chế **Khiên bảo vệ cây (Tree Guard Shields)** (khởi đầu 2, +1 mỗi 5 ngày streak, tối đa 3) và thẻ Tổng kết tuần dựa trên dữ liệu thực tế.

### Nhóm D — Bảo mật, Quyền riêng tư & Độ tin cậy
- **`REQ-SEC-01` (Strict Edge-First Privacy)**: Mặc định không bao giờ tải raw audio lên server; dữ liệu đồng bộ được cô lập hoàn toàn theo từng `userId` qua Firestore Security Rules và xác thực JWT trên Python AI Service.
- **`REQ-SEC-02` (Kiểm thử Bảo mật Trước Deploy)**: Mọi bản phát hành phải vượt qua bài test Firestore Security Rules (Emulator Suite), Auth/IDOR, input validation, quét secret và SAST.
- **`REQ-SEC-03` (Trung tâm Quyền riêng tư & Quản lý Dữ liệu)**: Tách biệt hoàn toàn dữ liệu Chế độ Demo và Chế độ Cá nhân/Nghiên cứu; đồng ý 3 tầng (nghe lại cục bộ, đồng bộ đặc trưng, opt-in nghiên cứu mặc định tắt); hỗ trợ Xuất dữ liệu 1-click và Xóa tận gốc 1-click (Cascade Hard-Delete).
- **`REQ-STUDY-01` (Thu thập Dữ liệu Nghiên cứu Opt-in Ẩn danh `OPC_3`)**: Hỗ trợ đồng bộ bản ghi nghiên cứu tuân thủ `docs/contracts/study_collection_record.schema.json` qua `POST /v1/study/records` và thống kê tổng hợp ẩn danh qua `GET /v1/study/summary` với yêu cầu bắt buộc `researchOptIn: true`, từ chối dữ liệu `demo` và bản ghi QC `blocked`, tách riêng nhiệm vụ `daily_quest_v1` và `voice_postcard_v1`, lưu trữ cô lập theo `pseudonymousSubjectId` trong CSDL SQLite nội bộ (`data_private/study_collection.db`) không chứa 1 byte raw audio.

---

## 3. Lộ trình Phiên bản Dự kiến
- `v0.1.0`: Thiết lập bộ Rule Set đa IDE, cấu hình MCP, khung tài liệu, schema contract và Pre-Deploy Hook.
- `v0.2.0`: Khởi tạo khung Flutter + Web + Python AI (OOP) + Design System song ngữ VI/EN từ Figma + Authentication (Đăng nhập / Đăng ký) + Registry ID/Class UI.
- `v0.3.0`: Hoàn thiện thiết kế 6 trang đầy đủ cho Laptop & iPhone trên Figma + Thanh điều hướng thích ứng + Recorder/Audio Guard + Nghe lại cục bộ & Nhật ký A/B Replay + Voice Garden & Tree Guard + 3-Part Insight + Privacy Center (`PROP-20261226-02`).
- `v0.4.0`: Tích hợp hệ thống Trích xuất Đặc trưng Biên thuần nhất (`EdgeVoiceExtractor` 49+32 chiều đồng bộ Python/Dart/JS), mô hình sàng lọc hô hấp/khàn giọng `OPC_3` (`RespiratoryScreeningAnalyzer`), ngữ liệu benchmark ngoại tuyến và thu thập dữ liệu nghiên cứu opt-in (`PROP-20261226-03`).
- `v0.5.0`: Tích hợp Firebase Auth/Firestore + `firestore.rules` + đóng gói phát hành đa nền tảng Web/iOS/Android hoàn chỉnh và mở rộng hệ sinh thái Minigame.
