---
description: Quy trình tích hợp Figma MCP và hệ sinh thái MCP cho DOMIXI.
---

# Quy trình Figma & Hệ sinh thái MCP cho DOMIXI

## 1. Quy trình UI Design-to-Code với Figma MCP
- **Nguồn chuẩn UI**: File thiết kế DOMIXI trên Figma (`[FIGMA_FILE_URL]` — cập nhật trong `docs/SPEC.md`).
- **Thứ tự bắt buộc khi dựng/sửa màn hình từ Figma**:
  1. Đọc design tokens/variables (`get_variable_defs`), ngữ cảnh thiết kế (`get_design_context`) và chụp đối chiếu (`get_screenshot`) qua **Figma MCP**.
  2. Ánh xạ token màu, font, spacing, radius vào `shared/design_system/` (Flutter `ThemeData` / `DesignTokens`) trước khi dựng widget.
  3. Dựng widget Flutter theo layout responsive (Web / iOS / Android) tuân thủ Rule #3 — **tuyệt đối không** giữ nguyên code export tĩnh dùng tọa độ tuyệt đối `.offset(x, y)`.
  4. Kiểm tra đối chiếu hiển thị thực tế trên Flutter Web bằng **Chrome DevTools MCP**.

## 2. Phân vai Hệ sinh thái MCP theo Từng Giai đoạn
| Giai đoạn | MCP / Plugin sử dụng | Mục đích cụ thể cho DOMIXI | Liên kết Rule |
| :--- | :--- | :--- | :--- |
| **Thiết kế UI** | **Figma MCP** *(đã cài)* | Đọc design context, variables, assets, đồng bộ UI Web/iOS/Android | Rule #1, #3 |
| **Lập trình Flutter** | **Dart & Flutter MCP** | Phân tích widget tree, chạy `flutter test`/`dart analyze`, kiểm tra OOP | Rule #3, #5 |
| **Tra cứu SDK/Docs** | **Context7 MCP** | Tra cứu docs chuẩn phiên bản mới nhất của Flutter, Firebase, ONNX/TFLite, FastAPI | Rule #3, #5 |
| **Backend & Security Rules** | **Firebase Plugin** *(đã cài)* | Quản lý Auth/Firestore/Storage, viết & audit `firestore.rules` qua `firestore-rules-author` & `firebase-security-rules-auditor` | Rule #4, #5 |
| **Debug Web & Privacy Check** | **Chrome DevTools MCP** | Debug Flutter Web live, soi Network tab xác minh **0 byte raw audio** bị gửi đi, kiểm tra console/performance | Rule #4, #5 |
| **Quét Bảo mật & Chất lượng** | **SonarQube MCP** | SAST phát hiện lỗ hổng bảo mật, secret leak, code smell vi phạm SOLID trước deploy | Rule #3, #4 |
| **Quản lý Phiên bản & Review** | **GitHub MCP / Plugin** | Tạo/review PR kèm `docs/updates/*.md`, quản lý nhánh `release/*` và SemVer tag | Rule #1, #2 |
| **Giám sát Sau Deploy** | **Sentry MCP** | Theo dõi crash/error luồng dữ liệu thực tế trên Flutter + Python (đã scrub PII/dữ liệu y tế) | Rule #4, #5 |

## 3. Quy tắc An toàn khi Dùng MCP
- Không đưa dữ liệu người dùng thật, bản ghi âm thật, hoặc thông tin sức khỏe thật vào prompt hay tool call bên ngoài.
- Không lưu token xác thực MCP (GitHub PAT, SonarQube token, Sentry token, Figma token) vào bất kỳ file nào được commit trong Git; chỉ commit file mẫu `.mcp.json.example` và hướng dẫn trong `docs/MCP_SETUP.md`.
