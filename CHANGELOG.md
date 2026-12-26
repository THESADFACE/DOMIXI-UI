# Changelog

Tất cả các thay đổi quan trọng của dự án **DOMIXI** đều được ghi nhận tại đây theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) và [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.4.0] - 2026-12-26
### Added
- **Đồng nhất Đặc trưng Biên `OPC_3` (`v0.4.0`, `R2`)**: Triển khai thuật toán DSP gốc từ nguyên lý (Resample `16 kHz`, Pre-emphasis, Radix-2 Cooley-Tukey FFT `512`, 26-band HTK Mel, 13 MFCC, Autocorrelation F0/HNR/Jitter/Shimmer, 20 acoustic/rhythm descriptors và 32-dim `embedding`) đồng nhất tuyệt đối giữa Python (`EdgeVoiceExtractor`), Flutter (`DspEdgeFeatureExtractor` + `EdgeExtractorWeightsV1`), và Web (`WebDspEdgeFeatureExtractor` + `EDGE_EXTRACTOR_WEIGHTS_V1`) với sai số chéo nền tảng `abs_diff <= 1e-4`.
- **Mô hình Sàng lọc Hô hấp & Khàn giọng `OPC_3` (`R1`, `R3`)**: Bổ sung bộ thu thập/tạo corpus offline `OPC_3`, huấn luyện và đánh giá tái lập bộ dự đoán `respiratory_predictor_v1.json` (`eval_report_v1.json`) với bộ phân tích `RespiratoryScreeningAnalyzer` (`respiratory_screening_v1`) và chuẩn ưu tiên tín hiệu trên `ScreeningApiController`.
- **Tích hợp Nghiên cứu Opt-In & Bảo mật (`R4`)**: Thêm schema `docs/contracts/study_collection_record.schema.json`, kho lưu trữ SQLite an toàn luồng `StudyCollectionRepository` và endpoint `POST /v1/study/records` + `GET /v1/study/summary`; tích hợp `StudyCollectionGateway` / `RestStudyCollectionGateway` (Flutter) và `submitStudyRecord` / `fetchStudySummary` (Web) chỉ gửi bản ghi ẩn danh khi `researchOptIn == true && mode != demo && qcStatus != blocked`, với cô lập lỗi non-blocking (Rule #5).
- **Cập nhật Thẻ Insight 3 Phần & Song ngữ (`R4`)**: Ánh xạ đầy đủ `screening.noisy_environment_recheck`, `screening.respiratory_rhythm_signal`, `screening.hoarseness_vocal_signal`, `screening.mild_vocal_fatigue_signal` trên cả Dart và JS với cam kết `isMedicalDiagnosis: false`.
- **Tài liệu & Đề xuất**: Bổ sung `docs/ai/OPC3_IMPLEMENTATION_AND_EVALUATION_PLAN.md`, `docs/proposals/PROP-20261226-03_opc3-voice-ai-and-study-collection.md`, và `docs/updates/2026-12-26_v0.4.0_opc3-voice-ai-and-study-collection.md` (Rule #2).

## [0.3.0] - 2026-12-26
### Added
- Hoàn thiện thiết kế **6 trang đầy đủ cho cả Laptop (1440×900) và iPhone (393×852)** trên Figma (`Wf9Zmonwx8mpoWtntDRBT2`) cùng 8 component tái sử dụng mới (Sidebar, Bottom Tab Bar 5 mục, Topbar, Audio Guard Card, Waveform Player, Botanical Tree Guard, 3-Part Insight Card, Privacy Row) và trang lưu trữ `99 · Archive (v0.2.0)`.
- **Thanh điều hướng thích ứng (`REQ-NAV-01`)** cho cả `web_client/` và `flutter_client/`: Left Sidebar 6 mục + Topbar trên Laptop (`≥ 960px`); Bottom Tab Bar 5 mục (nút Ghi âm nổi bật ở giữa) + nút Hồ sơ trên Topbar cho iPhone (`< 960px`).
- **Audio Guard, WavCodec & Nghe lại Cục bộ (`REQ-VOICE-03`)**: ghi âm Micro thật + tải file `.wav` fallback + mẫu Demo 1-Click, kiểm tra chất lượng Audio Guard (thời lượng, hữu hạn, im lặng, clipping, SNR), Nghe lại tức thời kèm sóng âm, Nhật ký 14 ngày & **Dual-Waveform A/B Replay** lưu cục bộ (IndexedDB/Memory, **0 byte raw audio** gửi ra mạng).
- **Voice Garden & Tree Guard (`REQ-GAME-03`)**: cây thực vật 5 giai đoạn vẽ bằng SVG/`CustomPainter`, đổi tên cây, nút **Nghỉ hôm nay** không phạt streak, **Khiên Tree Guard** (khởi đầu 2, +1 mỗi 5 ngày streak, tối đa 3) và thẻ Tổng kết 7 ngày thực tế.
- **Voice Insight 3 Phần & Research Lab Sandbox (`REQ-AI-03`)**: thẻ ngôn ngữ tự nhiên (*Quan sát – Bối cảnh – Gợi ý*), cảnh báo an toàn khẩn cấp khi chọn `dyspnea`, ngăn kéo thông số kỹ thuật thu gọn mặc định và khu vực Research Lab Sandbox gắn nhãn `MINH HỌA NGHIÊN CỨU`.
- **Trung tâm Quyền riêng tư (`REQ-SEC-03`)**: tách biệt Chế độ Demo (3 mẫu WAV tổng hợp nghe được) & Chế độ Cá nhân/Nghiên cứu (trống trung thực), Đồng ý 3 tầng, mô phỏng Offline Sync + Flush, **Xuất dữ liệu 1-Click** và **Xóa tận gốc 1-Click (Cascade Hard-Delete)**.
- Nâng cấp Semantic UI Block Registry lên `v1.1.0` (**101 khối UI**, bảo toàn 100% 49 ID `v0.2.0`), thêm `docs/proposals/PROP-20261226-02_full-6page-navigation-garden-guard-and-replay.md` và `docs/updates/2026-12-26_v0.3.0_full-6page-ui-navigation-tree-guard-and-replay.md`.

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
