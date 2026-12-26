# Đề xuất Tính năng / Thay đổi: Hệ thống Trích xuất Đặc trưng Biên Thuần nhất, Mô hình Sàng lọc Giọng nói OPC_3 & Thu thập Dữ liệu Nghiên cứu Opt-in

- **Mã đề xuất**: `PROP-20261226-03`
- **Mã yêu cầu liên quan**: `REQ-VOICE-02`, `REQ-VOICE-03`, `REQ-AI-01`, `REQ-AI-02`, `REQ-AI-03`, `REQ-AI-04` (mới), `REQ-SEC-01`, `REQ-SEC-03`, `REQ-STUDY-01` (mới)
- **Trạng thái**: `Approved`
- **Người đề xuất**: Nhóm phát triển & nghiên cứu DOMIXI (`OPC_3`)
- **Ngày tạo**: `2026-12-26`

---

## 1. Bối cảnh & Mục tiêu
Theo kế hoạch `OPC_3` (*D.O.M.I.X.I. – Kế hoạch 14 ngày*) và định hướng `docs/SPEC.md`, hệ thống hiện tại (`v0.3.0`) mới dừng ở bộ trích xuất đặc trưng xấp xỉ (`0.2.0`) và các bộ phân tích rule-based cơ bản (`VocalStabilityAnalyzer`, `HoarsenessScreeningAnalyzer`). Để nâng cao chất lượng sàng lọc âm học từ nguyên lý gốc mà vẫn giữ **Strict Edge-First Privacy** và **tính trung thực khoa học**, đề xuất này thiết kế toàn diện phiên bản `v0.4.0`:
1. Triển khai bộ trích xuất đặc trưng âm học thuần nhất từ nguyên lý gốc (`float64`) đồng bộ 100% giữa Python (`backend_ai`), Dart (`flutter_client`) và ES Module JavaScript (`web_client`): 49 đặc trưng DSP + 32 chiều `embedding` (sai lệch số học giữa các nền tảng `<= 1e-4`), không sử dụng thư viện DSP/ML đóng gói sẵn cho lõi thuật toán.
2. Xây dựng bộ nạp ngữ liệu `OPC_3` ngoại tuyến hoàn toàn (`opc3_corpus.py`), hỗ trợ đọc manifest cục bộ hoặc sinh ngữ liệu benchmark vật lý-âm học (`48` người nói × `6` lượt thu sạch + `12` mẫu hiệu chuẩn QC nhiễu) kèm quy tắc chia tách độc lập người nói (`speakerOverlapCount == 0`).
3. Huấn luyện từ nguyên lý gốc (NumPy thuần) mô hình chiếu biên 16 chiều (`edge_voice_extractor_v1.json`) và mô hình MLP sàng lọc hô hấp/khàn giọng hiệu chỉnh nhiệt độ (`respiratory_predictor_v1.json`) kèm báo cáo đánh giá đầy đủ (`eval_report_v1.json`).
4. Cung cấp API và kho lưu trữ SQLite cô lập (`POST /v1/study/records`, `GET /v1/study/summary`) phục vụ thu thập dữ liệu nghiên cứu opt-in ẩn danh theo hợp đồng `study_collection_record.schema.json`.

## 2. Phạm vi Thực hiện
- **Bao gồm (In Scope)**:
  - Cập nhật `docs/SPEC.md` (`REQ-AI-04`, `REQ-STUDY-01`, lộ trình `v0.4.0`).
  - Tài liệu kế hoạch triển khai & đánh giá chi tiết tại `docs/ai/OPC3_IMPLEMENTATION_AND_EVALUATION_PLAN.md`.
  - Hợp đồng JSON Schema mới `docs/contracts/study_collection_record.schema.json` (`v1.0.0`).
  - Lõi DSP thuần nhất & module ngữ liệu `OPC_3` (`domain/dsp`, `data/dsp`, `data/datasets`, `training/train_edge_extractor.py`).
  - Mô hình sàng lọc hô hấp (`RespiratoryScreeningAnalyzer`), độ ưu tiên tín hiệu ở `ScreeningApiController`, kho SQLite đa luồng (`StudyCollectionRepository`) và bảo mật HTTP/Log Scrubber.
  - Đồng bộ trọng số `edge_voice_extractor_v1.json` sang Flutter (`edge_extractor_weights_v1.dart`) & Web (`edge_extractor_weights_v1.mjs`), cập nhật `VoiceInsightPresenter` và luồng opt-in thu thập nghiên cứu mà không làm thay đổi cấu trúc 101 ID trong `ui_block_registry.json`.
- **Không bao gồm (Out of Scope)**:
  - Gọi API hoặc tải dataset từ Internet lúc runtime hay trong test (cấm tuyệt đối outbound HTTP).
  - Tuyên bố chẩn đoán lâm sàng từ dữ liệu tổng hợp/pilot (`isMedicalDiagnosis` luôn khóa `false`).
  - Trộn dữ liệu `daily_quest_v1` với `voice_postcard_v1`, trộn dữ liệu tiếng Đức (`SVD`) làm mốc cá nhân tiếng Việt, hoặc dùng âm thanh ống nghe làm giọng nói micro.

## 3. Thiết kế Kỹ thuật & Kiến trúc OOP (Rule #3)
- **Domain Interfaces (`backend_ai/domixi_ai/domain/dsp/base.py`)**:
  - `EdgeDspConfig`, `AudioQualityCheckResult`, `RawPcmBuffer` (cơ chế `wipe()` xóa sạch RAM trong `finally`), và lớp trừu tượng `BaseEdgeVoiceExtractor(ABC)`.
- **Data Implementations (`backend_ai/domixi_ai/data/`)**:
  - `dsp/edge_voice_extractor.py`: `RawPcmGuard`, `EdgeVoiceExtractor` (cài đặt tuyến tính resampling 16 kHz, pre-emphasis, Hamming, radix-2 Cooley-Tukey FFT, 26-band HTK Mel, orthonormal DCT-II, autocorrelation F0 với nội suy parabol, HNR, jitter, shimmer, 20 chỉ số `u[0..19]`, chuẩn hóa 49 chiều và `embedding` 32 chiều).
  - `datasets/opc3_corpus.py`: `OPC3Record`, `load_opc3_dataset`, `assign_speaker_splits`.
  - `models/respiratory_mlp.py` & `analyzers/respiratory_screening_analyzer.py`: Kế thừa `BaseHealthAnalyzer`, tích hợp vào `AnalyzerRegistry` theo nguyên lý Open/Closed.
  - `storage/study_collection_repository.py`: Kho lưu trữ SQLite an toàn đa luồng (`threading.Lock` + WAL).
- **Presentation & UI Alignment**:
  - Sử dụng lại các khối UI hiện có (`domixi-block-research-sandbox`, `domixi-block-ai-screening`, `domixi-block-edge-features`, `domixi-block-consent-center`) trên Figma (`Wf9Zmonwx8mpoWtntDRBT2`), giữ nguyên 100% tương thích `ui_block_registry.json`.

## 4. Thay đổi Contract & Luồng Dữ liệu (Rule #5)
- **Giữ nguyên hoàn toàn `docs/contracts/voice_feature_payload.schema.json` (`v1.0.0`)**: Trường `features.embedding` (32 float) và `extractorVersion: "0.4.0"` tương thích ngược 100% với payload `v0.2.0`/`v0.3.0`.
- **Thêm mới `docs/contracts/study_collection_record.schema.json` (`v1.0.0`)**: Có `"schemaVersion": { "type": "string", "const": "1.0.0" }` và `"additionalProperties": false`, bảo đảm không chứa 1 byte raw audio và gắn `idempotencyKey` (UUID v4) chống trùng lặp khi Offline Queue retry.
- **Tạo artifact mô hình**: `edge_voice_extractor_v1.json`, `respiratory_predictor_v1.json`, `eval_report_v1.json`.

## 5. Đánh giá Bảo mật & Quyền riêng tư (Rule #4)
- **Strict Edge-First Privacy**: `RawPcmBuffer.wipe()` thực thi bắt buộc trong khối `finally` ở cả Python, Dart và JS. API giới hạn `MAX_PAYLOAD_BYTES = 64 * 1024` kiểm tra trước khi đọc stream.
- **Auth / IDOR / Consent Isolation**:
  - Bearer JWT verification + `SubjectOwnershipGuard` kiểm tra `principal.subject_id == pseudonymousSubjectId` (`401`/`403`).
  - `POST /v1/study/records` từ chối nếu `researchOptIn != True` (`403 CONSENT_REQUIRED`), `dataMode == "demo"` (`400 DEMO_DATA_EXCLUDED_FROM_STUDY`), hoặc `qcStatus == "blocked"` (`422 QC_BLOCKED_RECORD`).
  - `PiiAndHealthLogScrubber` ẩn toàn bộ vector sinh trắc, advisory text, self-report tags và khóa audio thô.
  - DB nghiên cứu lưu tại `backend_ai/data_private/study_collection.db` (đã `.gitignore`), tách biệt hoàn toàn khỏi dữ liệu Demo và nhật ký cá nhân.
- **Ranh giới Y tế**: `isMedicalDiagnosis` khóa cứng `Literal[False]` ở Pydantic và kiểm chứng runtime trên Flutter/Web.

## 6. Kế hoạch Kiểm thử & Phát hành (Rule #1)
- Phiên bản dự kiến: `v0.4.0`
- Tiêu chí chấp nhận (Acceptance Criteria):
  - [ ] `PYTHONPATH=backend_ai python3 -m domixi_ai.training.train_edge_extractor` và `train_and_eval_respiratory` tạo artifact tái lập (`maxWeightDiff == 0.0`, `speakerOverlapCount == 0`).
  - [ ] Toàn bộ unit/integration test Python (`unittest`), Web (`node --test`), Flutter (`flutter test`) và `scripts/verify_ui_registry.py` đạt PASS 100%.
  - [ ] Sai lệch số học trích xuất đặc trưng Python ↔ Dart ↔ JS trên cùng PCM mẫu `<= 1e-4`.
  - [ ] Mọi contract JSON trong `docs/contracts/*.json` có `properties.schemaVersion` và không vi phạm secret scan.
