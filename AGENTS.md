# DOMIXI — Hướng dẫn Chuẩn cho AI Agents (Single Source of Truth)

**DOMIXI** là ứng dụng đa nền tảng (**Flutter**: Web, iOS, Android + **Firebase**: Auth/Firestore/Storage + **Python AI Service**) thu thập giọng nói và trích xuất đặc trưng trên thiết bị biên (Edge-First Privacy), phân tích sàng lọc bất thường/nguy cơ sức khỏe, đồng bộ đa thiết bị và duy trì thói quen qua minigame trồng cây theo streak.

## 5 Quy tắc Bắt buộc (Non-Negotiable)
Toàn bộ quy tắc chi tiết nằm tại `.agents/rules/` — đọc và tuân thủ tuyệt đối trước khi hành động:

1. **Bám sát ý tưởng & Versioning trước deploy** → `.agents/rules/01-spec-and-versioning.md`
   - Luôn đối chiếu `docs/SPEC.md`, `docs/proposals/` và Figma trước khi code; không tự ý mở rộng phạm vi.
   - Trước mọi lần deploy thật: tạo nhánh `release/vX.Y.Z`, chạy `scripts/create_release_snapshot.sh vX.Y.Z` (snapshot rules/config + SemVer tag), cập nhật `CHANGELOG.md`, và chạy `scripts/pre_deploy_check.sh vX.Y.Z` đạt PASS 100%.
2. **Tài liệu `.md` cho mỗi lần cập nhật** → `.agents/rules/02-update-documentation.md`
   - Mỗi PR/đợt cập nhật bắt buộc có 1 file tiếng Việt trong `docs/updates/YYYY-MM-DD_vX.Y.Z_<slug>.md` (theo `docs/updates/_TEMPLATE.md`), gồm sơ đồ Mermaid và phân tích chi tiết từng class/hàm (input, output, logic, side-effects, edge cases).
3. **Tính nhất quán & OOP dễ mở rộng** → `.agents/rules/03-oop-and-architecture.md`
   - Feature-First Clean Architecture (`presentation / domain / data`) + SOLID + Abstract Interfaces cho các điểm mở rộng (`MinigameEngine`, `EdgeFeatureExtractor`, `VoiceSyncRepository`, `HealthRiskAnalyzer`).
   - Dùng Figma Design Tokens, cấm tuyệt đối hardcode tọa độ `.offset(x, y)` hay mã màu rời rạc.
4. **Bảo mật dữ liệu người dùng & Test bảo mật trước deploy** → `.agents/rules/04-privacy-and-security.md`
   - **Strict Edge-First Privacy**: Mặc định cấm gửi raw audio ra khỏi thiết bị; xóa buffer âm thanh ngay sau khi trích xuất đặc trưng biên; kết quả sức khỏe chỉ mang tính sàng lọc (`isMedicalDiagnosis: false`).
   - Bắt buộc pass Firestore/Storage Security Rules tests (Emulator Suite), Auth/IDOR tests, input validation, secret scan và SAST trước deploy.
5. **Luồng dữ liệu thông suốt** → `.agents/rules/05-data-flow-contracts.md`
   - Schema-First Contracts trong `docs/contracts/` dùng chung giữa Dart & Python; Offline-first Queue + Idempotent Retry để không mất streak; Integration/E2E test cho luồng chính (`Record → Edge Extract → Sync → AI Analyze → Update Streak`).

## Quy trình Figma & Hệ sinh thái MCP
- Chi tiết tại `.agents/rules/06-figma-and-mcp-workflow.md` và `docs/MCP_SETUP.md`.
- Core MCPs: **Figma**, **Firebase**, **Dart & Flutter**, **GitHub**, **Context7**, **Chrome DevTools**, **SonarQube**, **Sentry**.
