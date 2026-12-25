# DOMIXI — Antigravity Workspace Rules

Đọc và tuân thủ toàn bộ quy định gốc tại `AGENTS.md` và thư mục `.agents/rules/`:
- `.agents/rules/01-spec-and-versioning.md` — Bám sát `docs/SPEC.md` & tạo snapshot/SemVer tag trước deploy.
- `.agents/rules/02-update-documentation.md` — Tạo file `docs/updates/YYYY-MM-DD_vX.Y.Z_<slug>.md` chi tiết cho mọi cập nhật.
- `.agents/rules/03-oop-and-architecture.md` — Clean Architecture, OOP/SOLID, Abstract Interfaces & Figma Design Tokens.
- `.agents/rules/04-privacy-and-security.md` — Strict Edge-First Privacy (cấm gửi raw audio mặc định) & bộ test bảo mật trước deploy.
- `.agents/rules/05-data-flow-contracts.md` — Schema-First Contracts (`docs/contracts/`), Offline-first Queue & Integration/E2E tests.
- `.agents/rules/06-figma-and-mcp-workflow.md` — Quy trình phối hợp Figma MCP và hệ sinh thái MCP.

## Lưu ý đặc thù cho Antigravity
- Khi viết hoặc sửa `firestore.rules`, **bắt buộc** ủy quyền cho subagent `firestore-rules-author` và kiểm toán bằng skill `firebase-security-rules-auditor`.
- Khi dựng màn hình từ Figma, tải skill `figma-design-to-code` trước khi gọi `get_design_context`, và ánh xạ sang Flutter Design Tokens thay vì giữ layout tọa độ cứng.
- Hook kiểm soát deploy tự động đang bật tại `.agents/hooks.json` (`scripts/pre_deploy_gate.sh`): mọi lệnh deploy sẽ bị chặn nếu chưa chạy và vượt qua `scripts/pre_deploy_check.sh`.
