# Đề xuất Tính năng / Thay đổi: Giao diện Song ngữ (VI/EN), Nền tảng OOP Đa nền tảng & Registry ID/Class UI

- **Mã đề xuất**: `PROP-20261226-01`
- **Mã yêu cầu liên quan**: `REQ-CORE-01`, `REQ-CORE-02`, `REQ-CORE-04` (mới), `REQ-VOICE-01`, `REQ-VOICE-02`, `REQ-AI-01`, `REQ-AI-02`, `REQ-GAME-01`, `REQ-GAME-02`, `REQ-SEC-01`
- **Trạng thái**: `Approved` (người dùng yêu cầu trực tiếp qua `/goal`)
- **Người đề xuất**: Chủ dự án DOMIXI
- **Ngày tạo**: `2026-12-26`

---

## 1. Bối cảnh & Mục tiêu
Đã có 2 bản thiết kế Figma tiếng Việt (Laptop 1440×900 và iPhone). Cần:
1. Bổ sung giao diện **tiếng Anh** tương ứng và một **nút trượt (sliding switch) VI ⇄ EN** để người dùng đổi ngôn ngữ tức thời.
2. Chuyển toàn bộ thiết kế thành **source code chính** theo hướng **OOP / Clean Architecture** để các tính năng backend tiếp theo (ghi âm, trích xuất đặc trưng, đồng bộ, phân tích AI, minigame) cắm vào mà không phải sửa lõi.
3. Mỗi khối UI được **gán ID rõ ràng** và toàn bộ `id`/`class` được ghi vào một file registry duy nhất để dễ bảo trì.

## 2. Phạm vi Thực hiện
- **Bao gồm (In Scope)**:
  - File Figma song ngữ (Laptop + iPhone, VI + EN) cùng Design Tokens (Variables) và component `DomixiLanguageSlider`.
  - `flutter_client/` (Flutter: Web/iOS/Android), `web_client/` (Web chạy trực tiếp, không cần build tool nặng), `backend_ai/` (Python AI Service OOP).
  - Registry: `docs/contracts/ui_block_registry.json` + `docs/UI_COMPONENT_ID_REGISTRY.md` + script kiểm tra chéo `scripts/verify_ui_registry.py`.
- **Không bao gồm (Out of Scope)**:
  - Triển khai Firebase thật (Auth/Firestore), `firestore.rules` (sẽ làm ở `v0.3.0+` qua `firestore-rules-author`).
  - Model AI y khoa thật: chỉ có bộ phân tích sàng lọc minh họa, luôn `isMedicalDiagnosis: false`.
  - Deploy thật.

## 3. Thiết kế Kỹ thuật & Kiến trúc OOP (Rule #3)
- Feature-First Clean Architecture (`domain / data / presentation`) ở cả Flutter, Web và Python.
- Abstract Interfaces: `EdgeFeatureExtractor`, `VoiceSyncRepository`, `MinigameEngine` + `MinigameRegistry`, `BaseHealthAnalyzer` + `AnalyzerRegistry`, `TranslationStrategy` (đa ngôn ngữ theo Strategy, thêm ngôn ngữ không sửa `if/else`), `AuthRepository`.
- Cấm tọa độ cứng: layout responsive theo breakpoint (`mobile ≤ 599`, `tablet ≤ 959`, `laptop ≥ 960`).
- Figma: `https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2`

## 4. Thay đổi Contract & Luồng Dữ liệu (Rule #5)
- Thêm contract mới `docs/contracts/ui_block_registry.json` (`schemaVersion: 1.0.0`).
- **Không** thay đổi `voice_feature_payload.schema.json` (v1.0.0); mọi lớp (Dart/JS/Python) tuân thủ 100%.

## 5. Đánh giá Bảo mật & Quyền riêng tư (Rule #4)
- Raw PCM chỉ nằm trong RAM, `wipe()` trong khối `finally`; payload đồng bộ bị chặn nếu chứa trường audio thô.
- Backend AI: xác thực Bearer, chống IDOR (`pseudonymousSubjectId` phải khớp token), giới hạn kích thước body, từ chối NaN/Inf, scrubber log.
- Test bảo mật tự động đi kèm (Python `unittest`, Node `node --test`).

## 6. Kế hoạch Kiểm thử & Phát hành (Rule #1)
- Phiên bản dự kiến: `v0.2.0` (chưa deploy).
- Tiêu chí chấp nhận (Acceptance Criteria):
  - [x] Figma có đủ 4 màn Laptop + 4 màn iPhone (VI/EN) và component slider.
  - [x] Nút trượt đổi ngôn ngữ trên Flutter + Web.
  - [x] Registry ID/Class đồng nhất giữa Figma ↔ JSON ↔ Markdown ↔ Dart ↔ Web.
  - [x] Test Python/Node pass 100%.
