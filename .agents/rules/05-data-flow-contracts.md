---
description: Rule #5 — Đảm bảo luồng dữ liệu chạy thông suốt từ Edge Audio -> Flutter -> Firebase -> Python AI -> Minigame Streak.
---

# Rule #5: Đảm bảo Luồng Dữ liệu Chạy Thông suốt

## 1. Bốn Ranh giới Dữ liệu Cốt lõi của DOMIXI
Mọi thay đổi kiến trúc hoặc tính năng phải bảo toàn tính liên thông qua 4 ranh giới sau:

```mermaid
flowchart LR
    A[Edge Audio Capture] -->|Raw PCM in-memory| B[EdgeFeatureExtractor]
    B -->|FeatureVector JSON| C[Flutter Domain & Local Queue]
    C -->|Offline-first Sync| D[Firebase Auth / Firestore]
    D -->|Verified Feature Payload| E[Python AI Service]
    E -->|Anomaly Screening Result| D
    C -->|Atomic Recording Event| F[MinigameEngine / Tree Streak]
    F -->|Synced State| D
```

## 2. Schema-First Data Contracts (Một Hợp đồng Dùng chung)
- Mọi payload đi qua ranh giới giữa **Flutter (Dart)**, **Firebase (Firestore)** và **Python AI Service** phải được định nghĩa bằng JSON Schema / OpenAPI trong `docs/contracts/` **trước khi code** (xem mẫu `docs/contracts/voice_feature_payload.schema.json`).
- Mọi contract phải có trường `schemaVersion` (ví dụ `"1.0.0"`) để kiểm soát tương thích ngược khi nâng cấp model trích xuất đặc trưng hoặc AI backend.
- Thay đổi trường trong contract **bắt buộc** đồng bộ cùng lúc ở:
  1. File schema trong `docs/contracts/`.
  2. DTO / Mapper phía Flutter (`data/models/`).
  3. Pydantic Schema phía Python AI Service.
  4. Firestore Security Rules (nếu lưu trên Firestore).
  5. File `.md` cập nhật trong `docs/updates/`.

## 3. Offline-First, Đồng bộ Đa thiết bị & Không Mất Streak
- **Local Queue & Idempotent Retry**:
  - Khi thiết bị mất mạng hoặc Python AI Service tạm bận, feature vector đã trích xuất (đã mã hóa) và sự kiện hoàn thành ghi âm phải được lưu vào hàng đợi cục bộ (`SyncQueue`) kèm `idempotencyKey` (UUID v4) và `recordedAtUtc` + `clientTimezoneOffset`.
  - Khi có mạng trở lại, `SyncQueue` tự động đồng bộ lại theo cơ chế exponential backoff mà **không tạo bản ghi trùng** và **không làm đứt streak trồng cây** của người dùng.
- **Đồng bộ Đa thiết bị (Web / iOS / Android)**:
  - Trạng thái streak và tiến độ minigame phải giải quyết xung đột nhất quán theo quy tắc server-authoritative timestamp / merge an toàn (không để thiết bị mở muộn ghi đè làm mất streak của thiết bị vừa ghi âm).
- **Trạng thái rõ ràng trên UI**:
  - Mọi luồng bất đồng bộ bắt buộc quản lý đủ 5 trạng thái: `Idle`, `Processing/Loading`, `QueuedOffline`, `Success`, `Error (có hướng dẫn thử lại)`. Không được để UI treo vô hạn hoặc thất bại im lặng.

## 4. Kiểm thử Luồng Dữ liệu Bắt buộc
- **Contract Tests**: Xác minh payload serialize từ Dart khớp 100% JSON Schema trong `docs/contracts/` và deserialize hợp lệ bởi Pydantic phía Python.
- **Integration / E2E Critical Path Tests** (bắt buộc PASS trước deploy):
  1. **Happy Path**: Ghi âm mẫu tổng hợp → Trích xuất đặc trưng biên (xóa raw buffer) → Lưu/đồng bộ Firestore → Gọi Python AI trả kết quả sàng lọc → Cập nhật streak & trạng thái cây minigame.
  2. **Offline Recovery Path**: Ghi âm khi offline → Vào hàng đợi cục bộ → Có mạng trở lại → Sync thành công đúng 1 lần (idempotent) → Streak cập nhật chính xác trên thiết bị thứ hai.
  3. **Failure Isolation Path**: Python AI Service trả lỗi/timeout → Người dùng vẫn giữ được tiến độ ghi âm & streak, kết quả phân tích được đánh dấu chờ phân tích lại thay vì crash app.
