# D.O.M.I.X.I. — Bilingual Multi-Platform Voice Journal & Edge-First Screening

**DOMIXI** (*"Một góc nhỏ để lắng nghe mình." / "A quiet corner to listen within."*) là ứng dụng theo dõi giọng nói tiếng Việt & tiếng Anh đa nền tảng (**Flutter**: Web, iOS, Android + **Web OOP Runtime** + **Python AI Service**) theo kiến trúc **Feature-First Clean Architecture**, **Strict Edge-First Privacy** và **Hệ thống định danh khối UI Semantic ID/Class thống nhất từ Figma tới Source Code**.

- **Figma Design File (VI & EN · Laptop & iPhone)**: https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2
- **Single Source of Truth Rules**: `AGENTS.md` & `.agents/rules/01..06`
- **Semantic UI Block ID & Class Registry**: `docs/UI_COMPONENT_ID_REGISTRY.md` & `docs/contracts/ui_block_registry.json`

---

## Cấu trúc Thư mục Chính

```text
DOMIXI-UI/
├── flutter_client/          # Ứng dụng Flutter đa nền tảng (Web / iOS / Android) chuẩn OOP Clean Architecture
├── web_client/              # Ứng dụng Web OOP chạy trực tiếp trên trình duyệt (zero-build, VI <-> EN slider)
├── backend_ai/              # Python OOP AI Service (BaseHealthAnalyzer + AnalyzerRegistry + Anti-IDOR + Pydantic v2)
├── design/
│   └── figma_legacy_exports/# Lưu trữ bản xuất SwiftUI tĩnh cũ (đã loại khỏi source code chính)
├── docs/
│   ├── SPEC.md
│   ├── UI_COMPONENT_ID_REGISTRY.md
│   ├── contracts/           # voice_feature_payload.schema.json & ui_block_registry.json
│   ├── proposals/           # PROP-20261226-01_...
│   └── updates/             # Tài liệu review code tiếng Việt bắt buộc (Rule #2)
└── scripts/
    ├── build_web_bundle.mjs # Build web_client/dist/app.js
    ├── verify_ui_registry.py# Kiểm tra đồng nhất 100% ID & Class giữa JSON/MD/Flutter/Web
    ├── create_release_snapshot.sh
    ├── pre_deploy_check.sh
    └── pre_deploy_gate.sh
```

---

## Chạy & Kiểm thử Nhanh

### 1. Chạy Web OOP Client ngay trên trình duyệt (VI ⇄ EN + Laptop/iPhone Preview)
```bash
node scripts/build_web_bundle.mjs
# Mở trực tiếp web_client/index.html hoặc chạy server cục bộ:
python3 -m http.server 8765 --directory web_client
```

### 2. Chạy Toàn bộ Bộ Kiểm thử Tự động
```bash
# Python AI OOP, Contract & Security tests (Anti-IDOR, No-Raw-Audio, NaN/Inf, Log Scrubber)
python3 -m unittest discover -s backend_ai/tests -p "test_*.py" -v

# Web OOP Pipeline, Bilingual Slider & DOM ID/Class tests
node --test web_client/tests/web_oop_and_registry.test.mjs

# Cross-stack UI Block ID & Class Registry parity verifier
python3 scripts/verify_ui_registry.py
```

### 3. Chạy Flutter Client (khi máy đã cài Flutter SDK >= 3.22 / Dart >= 3.4)
```bash
cd flutter_client
flutter pub get
flutter test
flutter run -d chrome
```
