---
description: Rule #3 — Tính nhất quán, lập trình hướng đối tượng (OOP), Clean Architecture và mở rộng tính năng.
---

# Rule #3: Tính Nhất quán & Kiến trúc OOP Dễ Mở rộng

## 1. Kiến trúc Tổng thể: Feature-First Clean Architecture
Cả **Flutter Client** (Web, iOS, Android) và **Python AI Service** phải tuân thủ kiến trúc phân tầng rõ ràng theo từng tính năng (Feature-First):

```text
features/<feature_name>/
├── domain/          # Entities, Value Objects, Abstract Repositories/Interfaces, UseCases (thuần OOP, không phụ thuộc SDK/UI)
├── data/            # Models/DTOs, DataSources (Local/Edge/Firebase/API), Repository Implementations
└── presentation/    # Pages, Reusable Widgets, Controllers/ViewModels/State
```

- **Quy tắc phụ thuộc (Dependency Rule)**:
  - `presentation` → chỉ gọi `domain` (UseCases/Entities), **không** gọi trực tiếp Firebase SDK, HTTP client hay C++/FFI.
  - `data` → hiện thực (implement) các abstract interface từ `domain`.
  - `domain` → hoàn toàn độc lập với Flutter UI, Firebase, FastAPI hay thư viện hạ tầng để dễ viết Unit Test và thay đổi công nghệ về sau.

## 2. Nguyên tắc OOP & SOLID Bắt buộc
- **Single Responsibility (SRP)**: Mỗi class chỉ đảm nhiệm 1 trách nhiệm duy nhất (ví dụ tách riêng `AudioRecorder`, `EdgeFeatureExtractor`, `FeatureEncryptor`, `SyncQueueManager`).
- **Open/Closed (OCP) & Strategy/Plugin Pattern**: Mọi khu vực dự kiến mở rộng phải thiết kế qua **Abstract Class / Interface**, tuyệt đối không dùng chuỗi `if/else` hoặc `switch` khổng lồ:
  - `MinigameEngine` *(điểm mở rộng Gamification)*: Hiện tại có `TreeStreakGame implements MinigameEngine`; sau này thêm minigame mới chỉ cần tạo class mới và đăng ký vào `MinigameRegistry` mà không sửa lõi ghi âm.
  - `EdgeFeatureExtractor` *(điểm mở rộng xử lý biên)*: Cho phép hoán đổi/nâng cấp engine trích xuất đặc trưng (C++/FFI, ONNX Runtime, TFLite, WebAssembly cho Web) qua chung một giao diện.
  - `VoiceSyncRepository` *(điểm mở rộng đồng bộ)*: Tách biệt logic đồng bộ đa thiết bị khỏi SDK cụ thể (Firestore).
  - `HealthRiskAnalyzer` *(điểm mở rộng AI Python)*: Mỗi mô hình sàng lọc bất thường giọng nói hiện thực chung base class `BaseHealthAnalyzer(ABC)` trong Python để thêm bệnh lý/model mới không phá vỡ pipeline.
- **Dependency Inversion (DIP)**: Inject phụ thuộc qua constructor (hoặc DI container thống nhất), không khởi tạo `new` / singleton cứng bên trong UseCase hoặc ViewModel.
- **Encapsulation & Immutability**: Entity và State phải bất biến (immutable), kiểm tra tính hợp lệ (invariant) ngay trong Value Object (ví dụ `StreakCount`, `VoiceFeatureVector`, `UserId`).

## 3. Tính Nhất quán Mã nguồn & UI Đa nền tảng
- **Quy ước đặt tên**:
  - Dart/Flutter: `snake_case.dart` cho file, `UpperCamelCase` cho class/enum/typedef, `lowerCamelCase` cho biến/hàm.
  - Python AI: `snake_case.py` cho module/hàm/biến, `UpperCamelCase` cho class, bắt buộc type hints đầy đủ (`mypy`/Pydantic strict).
- **UI Consistency & Figma Design Tokens**:
  - Toàn bộ màu sắc, typography, spacing, border radius, shadow phải lấy từ lớp `AppTheme` / `DesignTokens` đồng bộ từ Figma.
  - **CẤM tuyệt đối** copy code export thô từ Figma dùng tọa độ cứng kiểu `.offset(x: ..., y: ...)` hoặc kích thước cố định `1440x900` (như file mẫu cũ `signUp.swift`).
  - Mọi màn hình phải dùng layout responsive/adaptive (`LayoutBuilder`, `Flex`, `Expanded`, breakpoints cho Web / iPhone / Android) và tái sử dụng component dùng chung trong `shared/design_system/`.
- **Xử lý lỗi thống nhất**: Dùng kiểu kết quả rõ ràng (`Result<T, AppFailure>` hoặc sealed `Failure` hierarchy), không nuốt exception (`catch (_) {}`) và không trả về `null` mơ hồ.
