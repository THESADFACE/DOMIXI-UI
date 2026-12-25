# Hướng dẫn Thiết lập Hệ sinh thái MCP cho DOMIXI

Tài liệu này mô tả toàn bộ các **MCP Server / Plugin** phục vụ quy trình thiết kế, lập trình OOP, kiểm thử bảo mật, giám sát luồng dữ liệu và phát hành cho **DOMIXI** (Flutter + Firebase + Python AI Service).

---

## 1. Danh sách MCP & Vai trò

| # | MCP / Plugin | Trạng thái trên Antigravity | Antigravity Marketplace ID | Vai trò chính |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Figma** | Đã cài sẵn | *(installed)* | Đọc design context, variables/tokens, đồng bộ UI Web/iOS/Android |
| 2 | **Firebase** | Đã cài sẵn | *(installed)* | Quản lý Auth/Firestore/Storage, viết & audit `firestore.rules` |
| 3 | **Dart & Flutter** | Cần thêm | `antigravity-plugins-official/plugin/flutter` | Phân tích Dart/widget tree, chạy `flutter test`, giữ chuẩn OOP |
| 4 | **GitHub** | Cần thêm | `antigravity-plugins-official/plugin/github` | Quản lý PR, nhánh `release/*`, SemVer tag `vX.Y.Z`, review kèm file `.md` |
| 5 | **Context7** | Cần thêm | `antigravity-plugins-partners/plugin/context7` | Tra cứu docs mới nhất (Flutter, Firebase, ONNX/TFLite, FastAPI) |
| 6 | **Chrome DevTools** | Cần thêm | `antigravity-plugins-official/plugin/chrome-devtools-plugin` | Debug live Flutter Web, kiểm tra Network xác minh **không rò rỉ raw audio** |
| 7 | **SonarQube** | Cần thêm | `antigravity-plugins-partners/plugin/sonarqube` | SAST quét lỗ hổng bảo mật, secret leak, code smell SOLID trước deploy |
| 8 | **Sentry** | Cần thêm | `antigravity-plugins-partners/plugin/sentry` | Giám sát lỗi runtime & luồng dữ liệu Flutter/Python (bật scrub PII) |

---

## 2. Cài đặt trên Antigravity
1. Mở **Plugins** (sidebar trái) → **Marketplace** (hoặc nhấn trực tiếp nút **Add** trên các thẻ plugin gợi ý).
2. Cài đặt các plugin ở cột **Antigravity Marketplace ID** phía trên.
3. Với các plugin yêu cầu OAuth/Token (**GitHub**, **SonarQube**, **Sentry**, **Figma**), vào **Plugins → Installed → MCP Servers** để nhấn **Authenticate**.
4. Nếu sử dụng **Firebase CLI** trên máy cục bộ, đăng nhập bằng `npx -y firebase-tools@latest login` (hoặc đặt `FIREBASE_TOKEN` cho CI/headless).

---

## 3. Cài đặt trên Cursor / Claude Code (Đa IDE)
File mẫu đã được chuẩn bị sẵn tại `.mcp.json.example`:

1. Sao chép file mẫu sang tệp cục bộ (đã được `.gitignore` loại trừ khỏi Git):
   - **Claude Code**: `cp .mcp.json.example .mcp.json`
   - **Cursor**: `mkdir -p .cursor && cp .mcp.json.example .cursor/mcp.json`
2. Thiết lập biến môi trường cục bộ trong shell (`.zshrc` hoặc `.env.local`, **không commit lên Git**):
   - `GITHUB_PERSONAL_ACCESS_TOKEN`
   - `SONARQUBE_TOKEN`, `SONARQUBE_URL`, `SONARQUBE_ORG`
3. Đảm bảo máy cục bộ đã cài **Node.js (>= 18)** và **Flutter / Dart SDK (>= 3.8)** để chạy `dart mcp-server` và `npx`.

---

## 4. Lưu ý Bảo mật cho MCP (Rule #4)
- **Không commit `.mcp.json`, `.cursor/mcp.json`, `.env*`, hay `serviceAccountKey.json`**.
- **Sentry**: Bắt buộc cấu hình `beforeSend` loại bỏ email, UID thật (chỉ giữ hash ẩn danh), feature vector giọng nói và kết quả phân tích nguy cơ sức khỏe trước khi gửi event.
- **Chrome DevTools**: Khi kiểm thử Flutter Web, luôn mở tab Network kiểm tra request tới Firebase/Python AI chỉ chứa JSON đặc trưng biên (`schemaVersion`, `features`), tuyệt đối không có payload audio thô.
