# Changelog

Tất cả các thay đổi quan trọng của dự án **DOMIXI** đều được ghi nhận tại đây theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) và [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-26
### Added
- Thiết kế **Figma song ngữ Việt – Anh** hoàn chỉnh cho cả **Laptop (1440×900)** và **iPhone (393×852)** tại `https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2` kèm bộ `DOMIXI Tokens` (30 variables) và component nút trượt chuyển đổi ngôn ngữ `domixi-cmp-lang-slider` (`VI ⇄ EN`).
- Hệ thống **Semantic UI Block ID & Class Registry** (`docs/contracts/ui_block_registry.json`, `docs/UI_COMPONENT_ID_REGISTRY.md`) và script kiểm tra đồng nhất chéo `scripts/verify_ui_registry.py` (49 khối UI).
- Source code **Flutter đa nền tảng OOP Clean Architecture** (`flutter_client/`) và **Web OOP Runtime chạy ngay** (`web_client/` + `scripts/build_web_bundle.mjs`) với đầy đủ các interface mở rộng: `TranslationStrategy`, `AuthRepository`, `EdgeFeatureExtractor`, `VoiceSyncRepository`, `MinigameEngine` / `MinigameRegistry` (`TreeStreakGame`), `HealthRiskGateway`.
- **Python OOP AI Service** (`backend_ai/`) tuân thủ 100% `voice_feature_payload.schema.json`, có `BaseHealthAnalyzer(ABC)` + `AnalyzerRegistry`, `DevBearerTokenVerifier`, `SubjectOwnershipGuard` (chống IDOR 403), `PiiAndHealthLogScrubber` và khóa cứng `isMedicalDiagnosis: False`.
- Tài liệu đề xuất `docs/proposals/PROP-20261226-01_bilingual-ui-oop-foundation-and-id-registry.md` và tài liệu review cập nhật `docs/updates/2026-12-26_v0.2.0_bilingual-ui-oop-foundation-and-id-registry.md`.

### Changed
- Lưu trữ bản xuất SwiftUI tĩnh cũ từ `App/` sang `design/figma_legacy_exports/` và loại bỏ `main.cpp` mẫu để dọn sạch mã nguồn chính (Rule #3).
- Cập nhật `docs/SPEC.md` bổ sung `REQ-CORE-04` và đường dẫn Figma chính thức.

## [0.1.0] - 2026-12-26
### Added
- Bộ Rule Set chuẩn hóa đa IDE tại `.agents/rules/` (6 quy tắc lõi bao phủ Rule #1 → #5 và quy trình Figma/MCP) cùng các entrypoint `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.cursor/rules/domixi-core.mdc`.
- Khung tài liệu dự án: `docs/SPEC.md`, `docs/proposals/_TEMPLATE.md`, `docs/updates/_TEMPLATE.md`, `docs/MCP_SETUP.md`, `.mcp.json.example`, và JSON Schema contract đầu tiên `docs/contracts/voice_feature_payload.schema.json`.
- Hệ thống cưỡng chế trước deploy: Antigravity `PreToolUse` hook (`.agents/hooks.json`), `scripts/pre_deploy_gate.sh`, `scripts/pre_deploy_check.sh`, và `scripts/create_release_snapshot.sh`.
- Tài liệu cập nhật đầu tiên `docs/updates/2026-12-26_v0.1.0_project-rules-and-mcp-setup.md`.

### Security
- Bổ sung quy tắc loại trừ `.env*`, `.mcp.json`, `.cursor/mcp.json`, `serviceAccountKey*.json` và khóa private vào `.gitignore`.
- Chuẩn hóa nguyên tắc **Strict Edge-First Privacy** và kiểm tra tự động trước deploy.
