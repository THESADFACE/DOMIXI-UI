# Đề xuất Tính năng / Thay đổi: Giao diện Đầy đủ 6 Trang (iPhone & Web), Thanh Điều hướng Thích ứng, Audio Guard, Tree Guard & Ghi âm/Nghe lại Cục bộ

- **Mã đề xuất**: `PROP-20261226-02`
- **Mã yêu cầu liên quan**: `REQ-CORE-01`, `REQ-CORE-02`, `REQ-CORE-04`, `REQ-NAV-01` (mới), `REQ-VOICE-01`, `REQ-VOICE-02`, `REQ-VOICE-03` (mới), `REQ-AI-01`, `REQ-AI-02`, `REQ-AI-03` (mới), `REQ-GAME-01`, `REQ-GAME-02`, `REQ-GAME-03` (mới), `REQ-SEC-01`, `REQ-SEC-03` (mới)
- **Trạng thái**: `Approved` (người dùng xác nhận toàn bộ nhánh thiết kế qua `/grill-me`)
- **Người đề xuất**: Chủ dự án DOMIXI
- **Ngày tạo**: `2026-12-26`

---

## 1. Bối cảnh & Mục tiêu
Phiên bản `v0.2.0` đã hoàn thiện màn hình Đăng nhập/Đăng ký và 1 màn hình Studio đơn cho Laptop & iPhone trên Figma và mã nguồn OOP. Để hoàn thiện toàn bộ trải nghiệm sản phẩm theo định hướng **Voice Garden & Personal Voice Journal**, `v0.3.0` mở rộng đầy đủ 6 trang hậu đăng nhập cùng thanh điều hướng thích ứng cho cả Web/Laptop và iPhone, tích hợp Audio Guard, Tree Guard (Khiên bảo vệ cây & Nghỉ hôm nay), Ghi âm thật/tải WAV + Nghe lại (Instant Replay & Nhật ký A/B Replay) và Trung tâm Quyền riêng tư.

## 2. Phạm vi Thực hiện
- **Bao gồm (In Scope)**:
  1. **Figma (`Wf9Zmonwx8mpoWtntDRBT2`)**: Lưu trữ khung Studio v0.2.0 sang `99 · Archive (v0.2.0)`, bổ sung bộ component điều hướng/guard/waveform/botanical tree/insight/privacy trên `01 · Components`, dựng đủ 6 màn hình Laptop (`1440×900`) trên `02 · Laptop UI` và 6 màn hình iPhone (`393×852`) trên `03 · iPhone UI` dùng `DOMIXI Tokens`.
  2. **Thanh Điều hướng Thích ứng (`REQ-NAV-01`)**:
     - Web/Laptop (`≥ 960px`): Sidebar trái 6 mục (`Tổng quan`, `Ghi âm`, `Nhật ký`, `Khu vườn`, `Nhận xét`, `Hồ sơ`) + Topbar (Chế độ Demo/Cá nhân, ID ẩn danh, Trạng thái đồng bộ, Nút trượt VI ⇄ EN, Đăng xuất).
     - iPhone (`< 960px`): Topbar gọn (Thương hiệu, nút Hồ sơ, chế độ, VI ⇄ EN) + Bottom Tab Bar 5 mục (`Tổng quan`, `Khu vườn`, nút `Ghi âm` nổi bật ở giữa, `Nhật ký`, `Nhận xét`).
  3. **Ghi âm, Audio Guard & Nghe lại Cục bộ (`REQ-VOICE-03`)**:
     - Daily Voice Quest (`daily_quest_v1`) tách biệt hoàn toàn với Voice Postcard (`voice_postcard_v1`).
     - Ghi âm Micro thật (`MediaRecorder`/`AudioContext`) + tải file `.wav` fallback + 1-click mẫu Demo.
     - Audio Guard kiểm tra thời lượng (`1–300s`), hữu hạn PCM, im lặng (RMS), cắt đỉnh (clipping `≥ 0.99`), độ nhiễu (SNR) → trạng thái `Sẵn sàng / Cần thu lại / Chặn`.
     - Nghe lại tức thời kèm sóng âm + Nhật ký nghe đối chiếu A/B (cùng `taskId`) lưu cục bộ trên thiết bị (IndexedDB trên Web / interface cục bộ trên Flutter) khi người dùng bật đồng ý; **0 byte âm thanh thô** gửi lên server.
     - Thẻ tự báo cáo triệu chứng tùy chọn (khàn giọng, đau họng, mệt giọng, khó thở — cảnh báo y tế khẩn cấp tức thời nếu chọn khó thở).
  4. **Khu vườn Giọng nói & Tree Guard (`REQ-GAME-03`)**:
     - Cây thực vật 5 giai đoạn (`Hạt giống → Mầm → Cây non → Trưởng thành → Nở hoa`) vẽ bằng SVG (Web) / `CustomPainter` (Flutter), cho phép đặt tên cây, tối đa 1 bước phát triển/ngày.
     - Cơ chế **Tree Guard**: Nút **"Nghỉ hôm nay"** không phạt streak + bộ đếm **Khiên bảo vệ** (khởi đầu 2, +1 mỗi 5 ngày streak, tối đa 3) hiển thị hào quang bảo vệ trên ngày nghỉ/khiên + Tổng kết tuần thực tế (không chấm điểm sức khỏe).
  5. **Voice Insight & Research Sandbox (`REQ-AI-03`)**:
     - Thẻ 3 phần ngôn ngữ tự nhiên (*Quan sát – Bối cảnh – Gợi ý*) gắn nhãn nguồn rõ ràng (`Phân tích đã kiểm chứng` / `Tự báo cáo` / `Chưa đủ dữ liệu`), khuyến cáo phi chẩn đoán (`isMedicalDiagnosis: false`), ngăn kéo thông số kỹ thuật (F0, Jitter, Shimmer, MFCC, SNR) thu gọn mặc định và khu vực Research Lab Sandbox gắn nhãn `MINH HỌA NGHIÊN CỨU`.
  6. **Hồ sơ & Trung tâm Quyền riêng tư (`REQ-SEC-03`)**:
     - Chuyển đổi tách biệt **Chế độ Demo** (có sẵn 3 bản ghi WAV tổng hợp phát được để thử nghe A/B ngay) và **Chế độ Cá nhân/Nghiên cứu** (khởi đầu trống trung thực).
     - Đồng ý 3 tầng (Lưu nghe lại cục bộ, Đồng bộ đặc trưng biên, Opt-in nghiên cứu mặc định TẮT), bộ mô phỏng Offline Sync Queue + nút Đồng bộ, **Xuất dữ liệu 1-click** (JSON + bản tóm tắt có thể in kèm khuyến cáo khoa học) và **Xóa tận gốc 1-click** (Cascade Hard-Delete có hộp thoại xác nhận).
  7. **Registry v1.1.0 & Parity 100%**: Giữ nguyên 49 ID v0.2.0 và mở rộng đầy đủ ID/Class cho toàn bộ 6 trang trên `ui_block_registry.json`, `UI_COMPONENT_ID_REGISTRY.md`, `flutter_client/`, `web_client/`, và kiểm chứng qua `scripts/verify_ui_registry.py`.
- **Không bao gồm (Out of Scope)**:
  - Triển khai Firebase thật / `firestore.rules` và deploy production (giữ chưa commit theo yêu cầu).

## 3. Đánh giá Bảo mật & Quyền riêng tư (Rule #4)
- **Strict Edge-First Privacy**: Bộ đệm `RawPcmBuffer` luôn bị xóa (`wipe()`) trong khối `finally` ngay sau trích xuất đặc trưng biên. File âm thanh phục vụ nghe lại chỉ tồn tại cục bộ trên thiết bị (IndexedDB/Memory) khi có đồng ý rõ ràng của người dùng và bị xóa sạch ngay khi dùng 1-Click Hard-Delete hoặc xóa từng bản ghi.
- **0 Byte Raw Audio truyền ra mạng**: `OfflineVoiceSyncRepository` chặn tuyệt đối mọi khóa âm thanh thô; chỉ gửi `VoiceFeaturePayload` v1.0.0.
- **Ranh giới Y tế**: Khóa cứng `isMedicalDiagnosis: false`; không dùng màu xanh lá (Garden Sage) cho trạng thái "an toàn y khoa".
