# Kế hoạch Triển khai & Đánh giá Mô hình Âm thanh & Thu thập Dữ liệu `OPC_3` (DOMIXI v0.4.0)

> **Tài liệu tham chiếu**: `PROP-20261226-03`, `docs/SPEC.md` (`REQ-VOICE-02`, `REQ-VOICE-03`, `REQ-AI-01`..`04`, `REQ-SEC-01`, `REQ-SEC-03`, `REQ-STUDY-01`), tài liệu kế hoạch 14 ngày `OPC_3`, và `docs/contracts/voice_feature_payload.schema.json` (`v1.0.0`).
> **Nguyên tắc cốt lõi**: Product-first & Scientific Honesty — mọi nhận định sức khỏe chỉ mang tính tín hiệu sàng lọc tham khảo (`isMedicalDiagnosis: false`), không truyền raw audio ra khỏi thiết bị biên (`Strict Edge-First Privacy`).

---

## 1. Kiến trúc Tổng thể & Mục tiêu Khoa học

Hệ thống AI giọng nói DOMIXI `v0.4.0` chia thành 2 tầng tách biệt rõ ràng theo chuẩn Clean Architecture & Edge-First Privacy:
1. **Tầng Biên (Edge Feature Extraction — Python, Flutter/Dart, Web/JS)**:
   - Thực hiện kiểm tra chất lượng đầu vào (**Audio Guard QC**), chuẩn hóa PCM về `16000 Hz`, tính toán **49 đặc trưng âm học thuần nhất** (13 MFCC mean, 13 MFCC std, F0, jitter, shimmer, và 20 chỉ số mô tả nhịp nói – năng lượng – phổ – turbulence `u[0..19]`).
   - Ánh xạ sang vector `embedding` **32 chiều** (16 chỉ số miền chọn lọc + 16 chiều chiếu phi tuyến `tanh(W_proj @ z_49 + b_proj)` được huấn luyện có giám sát trên tập `train` và đóng băng trọng số vào `edge_voice_extractor_v1.json`).
   - Xuất `VoiceFeaturePayload` (`v1.0.0`) và **xóa sạch bộ đệm `RawPcmBuffer` trong khối `finally`**.
2. **Tầng Phân tích Trung tâm (Python AI Service — `RespiratoryScreeningAnalyzer`)**:
   - Tiêu thụ **duy nhất** vector `62` chiều trích từ `VoiceFeaturePayload` (không đụng tới audio thô).
   - Thực thi cổng an toàn nhiễu (`snrDb < 8.0 -> screening.noisy_environment_recheck`), phân loại qua mạng MLP thuần NumPy (`62 -> 48 -> 24 -> 3`) đã hiệu chỉnh nhiệt độ (`temperature scaling` trên `validation`), trả về tín hiệu sàng lọc với `isMedicalDiagnosis: false`.

```
[Raw PCM on Edge] -> [Audio Guard QC] -> [49-dim DSP + 32-dim Projection] -> (wipe RAM)
                                                   |
                                   VoiceFeaturePayload (v1.0.0, <=64KB)
                                                   |
                 +---------------------------------+---------------------------------+
                 v                                                                   v
    [POST /v1/voice/screen]                                            [POST /v1/study/records]
    - SNR < 8 dB -> noisy_environment_recheck                          - Require researchOptIn == true
    - 62-dim MLP + Temperature Scaling                                 - Reject demo & qcStatus == blocked
    - Priority Ranking -> HealthScreeningResponse                      - SQLite study_collection.db (isolated)
```

---

## 2. Ánh xạ Nguồn Dữ liệu `OPC_3` & Quy tắc Cô lập

Mọi bản ghi dữ liệu trong quá trình phát triển, kiểm thử và đánh giá đều gắn trường `provenance` tường minh và tuân thủ tuyệt đối quy tắc không trộn nhãn/không trộn ngôn ngữ:

| Nguồn dữ liệu `OPC_3` | Ngôn ngữ / Nhiệm vụ | Vai trò nhãn mục tiêu | Cổng kiểm soát Audio Guard QC | Quy tắc chia tách & Cô lập |
| :--- | :--- | :--- | :--- | :--- |
| **VIVOS** (`Zenodo 7068130`) | `vi` / Đọc câu | `healthy_control` (chỉ kiểm tra QC, âm học cơ bản & UX tiếng Việt; **cấm** dùng để suy luận bệnh) | Thời lượng `1–300s`, hữu hạn PCM, `RMS >= 0.008`, clipping `< 2%`, `SNR >= 8 dB` | Chia nhóm chặt chẽ theo `speaker_id` (`provenance: external_vivos`) |
| **VietMed** (`LREC 2024`) | `vi` / ASR miền y tế | `asr_domain_reference` (loại trừ khỏi phân loại bệnh lý trừ khi có nhãn lâm sàng xác nhận) | Cùng chuẩn Audio Guard QC | Chia theo `speaker_id` (`provenance: external_vietmed`) |
| **Saarbrücken Voice Database / Laryngitis** (`Zenodo 16874898`) | `de` / Nguyên âm kéo dài & đọc câu | `healthy_control` vs `hoarseness_laryngitis` | Cùng chuẩn Audio Guard QC | Chia theo `speaker_id`; **cấm** dùng làm mốc cá nhân cho người Việt (`provenance: external_svd_laryngitis`) |
| **Adult Asthma Vocal Biomarkers** (`PMC12328801`, 214 dev / 200 ext) & **Najda 2026 / Cummins 2025** | Nguyên âm `/ɑː/` / nhịp nói–ngắt | `healthy_control` vs `asthma_respiratory_rhythm` | Cùng chuẩn Audio Guard QC | Chia theo `participant_id`; tập external tách riêng hoàn toàn (`provenance: external_asthma_pmc12328801`) |
| **DOMIXI Pilot Protocol** (`10 người × 9 ngày × 2 lượt/ngày = 180`) | `vi` / `daily_quest_v1` (câu cố định) tách khỏi `voice_postcard_v1` | Mốc cá nhân theo thời gian (`median`/`MAD`) + `selfReportTags` tùy chọn | Cùng chuẩn Audio Guard QC; mẫu lỗi bị chặn khỏi nghiên cứu & khu vườn | Chia theo `participant_id` (`P001`..`P010`), `provenance: domixi_pilot_study`; không trộn `daily_quest_v1` và `voice_postcard_v1` |
| **Offline `OPC_3` Benchmark Corpus** (tích hợp sẵn, ngoại tuyến 100%) | Tổng hợp vật lý-âm học dải giọng `vi` 16 kHz PCM `.wav` | `healthy_control` (16 spk × 6 = 96), `hoarseness_laryngitis` (16 spk × 6 = 96), `asthma_respiratory_rhythm` (16 spk × 6 = 96), cộng `noisy_unsuitable` (12 mẫu hiệu chuẩn QC) | `288` mẫu `ready` + `12` mẫu `recheck`/`blocked` để kiểm chứng cổng QC | Phân tầng theo `label`, nhóm chặt theo `participant_id` (`P001`..`P048`): Train `30` spk (`180`), Val `9` spk (`54`), Test `9` spk (`54`). `12` mẫu QC loại khỏi mọi tập huấn luyện/đánh giá phân loại |

**Quy tắc bảo vệ ngoại tuyến & thiết bị thu**:
- Toàn bộ bộ nạp (`load_opc3_dataset`) **nghiêm cấm** thực hiện bất kỳ kết nối HTTP/mạng nào: nếu truyền `dataset_dir` có `manifest.csv` sẽ đọc trực tiếp từ đĩa; nếu `dataset_dir=None` sẽ tự sinh xác định bằng `seed=20261226` vào `backend_ai/data_private/opc3_benchmark_corpus/`.
- Âm thanh ống nghe (*stethoscope respiratory sounds*) tuyệt đối không được nạp vào mô hình micro giọng nói.

---

## 3. Định nghĩa Bộ Đặc trưng Biên (49-dim DSP + 32-dim Embedding) & Hợp đồng `VoiceFeaturePayload`

### 3.1 Cổng Kiểm soát Chất lượng Audio Guard (`RawPcmGuard`)
Trước khi trích xuất đặc trưng, PCM thô phải đi qua bộ kiểm tra giống hệt `AudioGuardEvaluator` trên Flutter/Web:
- Thời lượng hợp lệ: `1000 ms <= durationMs <= 300000 ms`
- Toàn bộ mẫu hữu hạn (`isfinite`), không im lặng (`rms >= 0.008`, và bộ trích xuất từ chối nếu `rms < 1e-4`), không bão hòa cắt đỉnh quá ngưỡng (`clippingPercent < 2.0%`), và `snrDb >= 8.0 dB` với công thức ghim cứng:
  - `rms = sqrt(mean(s^2))`
  - `noiseRms = max(1e-5, sqrt(mean(s^2 * I(|s| < 0.02))))`
  - `snrDb = clamp(20 * log10(rms / noiseRms), -30.0, 120.0)`
- Mẫu gắn nhãn `noisy_unsuitable` hoặc không đạt ngưỡng QC (`recheck` / `blocked`) sẽ bị **loại bỏ khỏi tập huấn luyện/kiểm thử phân loại** và chỉ dùng kiểm tra `qcGateMetrics`.

### 3.2 Vector Đặc trưng Thô 49 Chiều (`x_49`)
Thực hiện trên `float64` sau khi nội suy tuyến tính về `16000 Hz`, lọc nhấn trước (`preEmphasis = 0.97`), phân khung Hamming (`N = 512`, `H = 160`, `maxFrames = 1500`):
1. **`mfccMean[0..12]` (13 chiều)** & **`mfccStd[0..12]` (13 chiều)**: FFT Radix-2 Cooley-Tukey `N=512`, dãy lọc Tam giác HTK Mel 26 băng (`80–7600 Hz`), DCT-II trực chuẩn, thống kê trên tập khung tích cực (`frameRms >= max(0.008, 0.20 * p75Rms)`).
2. **`pitchF0Hz` (1 chiều)**: Trung vị F0 trên các khung hữu thanh (`r_peak >= 0.45` & `frameRms >= 0.01`) dùng hàm tự tương quan trừ trung bình (lag `35..246`, tức `65–450 Hz`) kèm nội suy đỉnh parabol.
3. **`jitterPercent` (1 chiều)** & **`shimmerPercent` (1 chiều)**: Biến động chu kỳ `T = 1/F0` và biên độ `frameRms` giữa các khung hữu thanh liên tiếp.
4. **20 Chỉ số Mô tả Âm học – Nhịp thở `u[0..19]`**:
   - Nhóm nhịp nói & ngắt quãng (`asthma_respiratory_rhythm`): `voicedRatio`, `pauseRatio`, `pauseRatePerSec` (khoảng lặng nội câu `>= 80ms`), `meanBurstDurationSec`, `energyModulation3to8Hz`.
   - Nhóm chất giọng & rối loạn thanh quản (`hoarseness_laryngitis`): `hnrDbMean`, `hnrDbStd`, `spectralCentroidKhz`, `spectralRolloff85Khz`, `spectralFluxMean`, `spectralTilt`, `highBandTurbulenceRatio` (`3.0–7.6 kHz`), `zcrMean`, `zcrStd`.
   - Nhóm cộng hưởng hẹp & năng lượng: `wheezeBandModulation` (`350–1100 Hz`), `f0StdHz`, `f0IqrHz`, `logEnergyMean`, `logEnergyStd`, `snrDb`.

### 3.3 Vector `embedding` 32 Chiều & Tương thích `VoiceFeaturePayload` v1.0.0
- Chuẩn hóa z-score cắt ngưỡng `[-8.0, 8.0]`: `z_49 = clip((x_49 - scalerMean49) / max(scalerStd49, 1e-6), -8.0, 8.0)`.
- `embedding[0..15]`: 16 chỉ số miền cốt lõi `z_49[domainIndices16]` (`domainIndices16 = [29..44]`, tương ứng `u[0..15]`).
- `embedding[16..31]`: 16 chiều nén phi tuyến `tanh(W_proj @ z_49 + b_proj)` từ Stage 1 Bottleneck MLP.
- Đóng gói vào `VoiceFeaturePayload` (`schemaVersion: "1.0.0"`, `extractorVersion: "0.4.0"`), giữ tương thích ngược hoàn toàn với payload `v0.2.0`/`v0.3.0` (khi `embedding` vắng mặt ở payload cũ, mô hình nội suy trung bình z-score `0.0` cho 32 khe tương ứng).

---

## 4. Nhãn Mục tiêu, Ánh xạ Tín hiệu & Quy tắc Chia tách Độc lập Người nói

### 4.1 Nhãn Mục tiêu & Ánh xạ `signalCode`
| Nhãn Dataset (`label`) | Ý nghĩa nghiên cứu | `signalCode` đầu ra | Khuyến cáo an toàn (`isMedicalDiagnosis: false`) |
| :--- | :--- | :--- | :--- |
| `healthy_control` | Biến thiên âm học & nhịp nói trong dải tham chiếu ổn định | `screening.normal_variation` | Không khẳng định "khỏe mạnh y khoa"; hiển thị mốc tham khảo |
| `hoarseness_laryngitis` | Dấu hiệu khàn/thô thanh quản (jitter/shimmer, turbulence cao, HNR giảm) | `screening.hoarseness_vocal_signal` | Chỉ nêu dấu hiệu thô/khàn tham khảo; không tự chẩn đoán viêm thanh quản |
| `asthma_respiratory_rhythm` | Thay đổi nhịp nói, tăng khoảng ngắt nội câu và cộng hưởng dải `350–1100 Hz` | `screening.respiratory_rhythm_signal` | Khuyên nghe đối chiếu A/B & khám bác sĩ nếu khó thở/khò khè; **cấm** kết luận hen |
| *(QC Gate)* `snrDb < 8.0` | Âm thanh môi trường quá nhiễu | `screening.noisy_environment_recheck` | Dừng suy luận phân loại ngay lập tức; yêu cầu thu lại nơi yên tĩnh |

### 4.2 Chia tách Độc lập Người nói (`assign_speaker_splits`)
- Cả Stage 1 (`train_edge_extractor.py`) và Stage 2 (`train_and_eval_respiratory.py`) **bắt buộc dùng chung** một hàm `assign_speaker_splits(records, seed=20261226)`.
- Các `participant_id` sạch trong từng lớp được sắp xếp theo thứ tự từ điển, xáo trộn bằng `np.random.default_rng(seed)` cô lập và chia theo tỷ lệ cố định `30` train / `9` validation / `9` test người nói (180 / 54 / 54 bản ghi).
- Kiểm tra ràng buộc cứng: `len(train_spk & val_spk) == 0`, `len(train_spk & test_spk) == 0`, `len(val_spk & test_spk) == 0` (`speakerOverlapCount == 0`).
- Các mẫu `noisy_unsuitable` nhận `split = "qc_calibration"` và bị loại khỏi mọi bước fit scaler, huấn luyện hay tính metric phân loại.

---

## 5. Quy trình Huấn luyện, Hiệu chuẩn & Đánh giá (Stage 1 & Stage 2)

1. **Stage 1 — Edge Extractor Projection (`train_edge_extractor.py`)**:
   - Chỉ fit `scalerMean49` và `scalerStd49` trên tập `train` (không bao giờ chạm `validation` hoặc `test`).
   - Huấn luyện mạng Bottleneck MLP (`49 -> tanh(16) -> 3`) bằng thuật toán Adam + điều chuẩn L2 thuần NumPy trên `train`, dừng sớm (*early stopping*) theo cross-entropy trên `validation`, trích xuất `(W_proj, b_proj)` xuất ra `backend_ai/artifacts/edge_voice_extractor_v1.json`.
   - Đồng bộ nguyên vẹn các hằng số từ `edge_voice_extractor_v1.json` sang `edge_extractor_weights_v1.dart` và `edge_extractor_weights_v1.mjs` với sai số tối đa xuyên nền tảng `<= 1e-4`.
2. **Stage 2 — Respiratory Screening MLP & Calibration (`train_and_eval_respiratory.py`)**:
   - Trích `VoiceFeaturePayload` cho `train`, `validation`, `test` bằng `EdgeVoiceExtractor` từ artifact Stage 1; ghép vector `62` chiều (`mfccMean[13] + mfccStd[13] + [pitchF0Hz, jitterPercent, shimmerPercent, snrDb] + embedding[32]`).
   - Chỉ fit `scalerMean62`, `scalerStd62` trên `train`.
   - Huấn luyện MLP 2 lớp ẩn (`62 -> 48 -> 24 -> 3`, ReLU + Adam + L2 + trọng số cân bằng lớp), dừng sớm theo `validation` macro-F1 / loss.
   - Hiệu chỉnh xác suất bằng **Temperature Scaling** (`T > 0`) tối ưu NLL trên tập `validation` (không chạm `test`).
   - So sánh với baseline hồi quy tuyến tính/logistic thuần NumPy trên `validation` và **đánh giá đúng 1 lần duy nhất** trên tập `test` bị khóa.
   - Chạy kiểm chứng tái lập lần 2 độc lập cùng `seed=20261226` và khẳng định `maxWeightDiff == 0.0`, `maxMetricDiff == 0.0`.
3. **Chỉ số Báo cáo (`eval_report_v1.json`)**:
   - `accuracy`, `macroF1`, `weightedF1`, `macroOvrRocAuc` (tính diện tích hình thang xử lý gộp nhóm điểm trùng *tie-safe*), `perClass` (`precision`, `recall`, `f1`, `support`, `ovrRocAuc`), `confusionMatrix`, `leakageCheck`, `baselineComparison`, `qcGateMetrics`, `reproducibility`, và `isMedicalDiagnosis: false`.

---

## 6. Tích hợp Thu thập Dữ liệu Nghiên cứu DOMIXI (`REQ-STUDY-01`)

1. **Tách biệt Chế độ & Quyền riêng tư (Rule #4)**:
   - Người dùng phải bật đồng ý tường minh (`researchOptIn == true`); nếu tắt, `POST /v1/study/records` trả `403 CONSENT_REQUIRED`.
   - Chế độ Demo (`dataMode == "demo"`) bị từ chối với `400 DEMO_DATA_EXCLUDED_FROM_STUDY`; bản ghi có `qcStatus == "blocked"` bị từ chối với `422 QC_BLOCKED_RECORD`.
   - Kiểm tra sở hữu chủ thể Bearer JWT (`SubjectOwnershipGuard`, `401`/`403`) và tính nhất quán `idempotencyKey` (`422`) giữa bản ghi nghiên cứu và `featurePayload`.
2. **Hợp đồng & Lưu trữ Cô lập**:
   - Dữ liệu tuân thủ `docs/contracts/study_collection_record.schema.json` (`v1.0.0`, `additionalProperties: false`, giới hạn `64 KB`, **0 byte raw audio**).
   - Phân biệt rạch ròi `taskId` (`"daily_quest_v1"` vs `"voice_postcard_v1"`) để không làm nhiễu mốc phân tích bài đọc cố định.
   - Lưu vào SQLite riêng `backend_ai/data_private/study_collection.db` (được `.gitignore`, khóa luồng an toàn khi chạy `ThreadingHTTPServer`), tách biệt hoàn toàn với nhật ký cá nhân và dữ liệu Demo.
   - `GET /v1/study/summary` chỉ trả thống kê đếm tổng hợp ẩn danh (`totalRecords`, `byTask`, `bySignalCode`, `byQcStatus`, `isMedicalDiagnosis: false`), không lộ `pseudonymousSubjectId` hay vector đặc trưng.
