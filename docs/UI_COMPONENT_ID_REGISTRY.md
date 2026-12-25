# DOMIXI — Danh mục Chuẩn ID, Class & Ánh xạ Khối UI (UI Component ID Registry)

> **Phiên bản Contract**: `1.0.0` (đồng bộ 1-1 với [ui_block_registry.json](file:///Users/dangtruongphat/Library/CloudStorage/GoogleDrive-dangtruongphat2801@gmail.com/Other%20computers/My%20Computer/Projects%20Management/OPC/DOMIXI-UI/docs/contracts/ui_block_registry.json))  
> **Figma Design File**: [D.O.M.I.X.I. — Bilingual UI & Design System (VI / EN · Laptop & iPhone)](https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2) (`fileKey: Wf9Zmonwx8mpoWtntDRBT2`)  
> **Kiểm tra tự động**: `python3 scripts/verify_ui_registry.py`

---

## 1. Quy ước Đặt tên (Naming Convention)

1. **Semantic Block ID (`id` / Flutter `ValueKey` & `Semantics.identifier` / Figma Layer Name)**:
   - Cấu trúc: `domixi-<zone>-<element>` (chữ thường, phân cách bằng dấu `-`).
   - Nhóm tiền tố `<zone>`:
     - `screen-*`: Màn hình gốc (`domixi-screen-auth`, `domixi-screen-studio`).
     - `block-*`: Khối chức năng chính có thể tách component độc lập (`domixi-block-voice-recorder`, `domixi-block-tree-minigame`).
     - `ctrl-*`: Điều khiển tương tác đặc thù (`domixi-ctrl-lang-slider`, `domixi-ctrl-auth-tabs`, `domixi-ctrl-record-toggle`).
     - `btn-*` / `tab-*` / `field-*` / `input-*` / `badge-*` / `meter-*` / `list-*` / `metric-*` / `alert-*`: Phần tử con rõ nghĩa phục vụ tự động hóa test E2E, accessibility và maintain code.
2. **CSS Class (`className` trên Web & hằng `DomixiCssClasses` trên Flutter)**:
   - Cấu trúc BEM gọn: `dmx-<block>`, `dmx-<block>__<element>`, `dmx-<block>--<modifier>`.
3. **Figma Design Tokens (Collection `DOMIXI Tokens` — `VariableCollectionId:1:2`)**:
   - Web CSS variables: `--dmx-color-*`, `--dmx-spacing-*`, `--dmx-radius-*`.
   - Flutter: `DomixiTokens.*` trong `flutter_client/lib/core/theme/design_tokens.dart`.

---

## 2. Danh mục Màn hình & Component trên Figma

| Tên trên Figma | Figma Node ID | Trang Figma | Mô tả |
| :--- | :--- | :--- | :--- |
| `domixi-cmp-lang-slider` | `2:14` (`VI: 2:2`, `EN: 2:8`) | `01 · Components` (`0:1`) | Nút trượt chuyển đổi ngôn ngữ VI ⇄ EN |
| `domixi-cmp-auth-tabs` | `2:35` (`2:15`, `2:20`, `2:25`, `2:30`) | `01 · Components` (`0:1`) | Tab Đăng nhập / Đăng ký (VI & EN) |
| `domixi-cmp-primary-btn` | `2:36` | `01 · Components` (`0:1`) | Nút CTA chính màu burgundy `#853D3D` |
| `domixi-cmp-input-field` | `2:38` | `01 · Components` (`0:1`) | Ô nhập liệu kèm nhãn |
| `domixi-cmp-privacy-badge` | `2:42` | `01 · Components` (`0:1`) | Huy hiệu Edge-First Privacy |
| `domixi-cmp-metric-tile` | `2:45` | `01 · Components` (`0:1`) | Thẻ hiển thị 1 đặc trưng âm học biên |
| `domixi-cmp-voice-orb` / `-compact` | `2:48` / `2:61` | `01 · Components` (`0:1`) | Artwork 8 vòng sóng âm đồng tâm |
| `domixi-screen-laptop-auth-vi` | `3:2` | `02 · Laptop UI` (`1:33`) | Màn Đăng nhập/Đăng ký Laptop — Tiếng Việt (1440×900) |
| `domixi-screen-laptop-auth-en` | `3:56` | `02 · Laptop UI` (`1:33`) | Màn Đăng nhập/Đăng ký Laptop — English (1440×900) |
| `domixi-screen-laptop-studio-vi` | `5:116` | `02 · Laptop UI` (`1:33`) | Màn Studio Ghi âm / Đặc trưng / AI / Cây — Tiếng Việt |
| `domixi-screen-laptop-studio-en` | `5:242` | `02 · Laptop UI` (`1:33`) | Màn Studio Ghi âm / Đặc trưng / AI / Cây — English |
| `domixi-screen-iphone-auth-vi` | `6:2` | `03 · iPhone UI` (`1:34`) | Màn Đăng nhập/Đăng ký iPhone — Tiếng Việt (393×852) |
| `domixi-screen-iphone-auth-en` | `6:54` | `03 · iPhone UI` (`1:34`) | Màn Đăng nhập/Đăng ký iPhone — English (393×852) |
| `domixi-screen-iphone-studio-vi` | `7:62` | `03 · iPhone UI` (`1:34`) | Màn Studio iPhone — Tiếng Việt |
| `domixi-screen-iphone-studio-en` | `7:173` | `03 · iPhone UI` (`1:34`) | Màn Studio iPhone — English |

---

## 3. Bảng Ánh xạ Đầy đủ ID, Class, Flutter Widget & OOP Owner

### 3.1. Khung Ứng dụng & Điều khiển Ngôn ngữ (Shell & Localization)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-app-root` | `dmx-app-shell` | `DomixiApp` (`appRoot`) | `DomixiContainer` | `3:2` |
| `domixi-screen-auth` | `dmx-screen-auth` | `DomixiAuthPage` (`screenAuth`) | `AuthController` | `3:2` |
| `domixi-screen-studio` | `dmx-screen-studio` | `DomixiStudioPage` (`screenStudio`) | `DomixiStudioController` | `5:116` |
| `domixi-ctrl-lang-slider` | `dmx-lang-slider` | `DomixiLanguageSlider` (`ctrlLangSlider`) | `LocaleController` | `2:14` |
| `domixi-ctrl-lang-thumb` | `dmx-lang-slider__thumb` | `DomixiLanguageSlider` (`ctrlLangThumb`) | `LocaleController` | `2:2` |
| `domixi-ctrl-lang-opt-vi` | `dmx-lang-slider__option` | `DomixiLanguageSlider` (`ctrlLangOptVi`) | `LocaleController` | `2:2` |
| `domixi-ctrl-lang-opt-en` | `dmx-lang-slider__option` | `DomixiLanguageSlider` (`ctrlLangOptEn`) | `LocaleController` | `2:8` |

### 3.2. Khối Hero Thương hiệu & Biểu mẫu Xác thực (Brand Hero & Auth)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-block-hero-panel` | `dmx-hero-panel` | `VoiceRingsHeroPanel` (`blockHeroPanel`) | `VoiceRingsHeroPanel` | `3:2` |
| `domixi-brand-wordmark` | `dmx-hero-panel__wordmark` | `VoiceRingsHeroPanel` (`brandWordmark`) | `VoiceRingsHeroPanel` | `3:2` |
| `domixi-brand-sanctuary-tag` | `dmx-hero-panel__tag` | `VoiceRingsHeroPanel` (`brandSanctuaryTag`) | `VoiceRingsHeroPanel` | `3:2` |
| `domixi-block-voice-rings` | `dmx-voice-rings` | `ConcentricVoiceRingsPainter` (`blockVoiceRings`) | `VoiceRingsHeroPanel` | `2:48` |
| `domixi-hero-headline` | `dmx-hero-panel__headline` | `VoiceRingsHeroPanel` (`heroHeadline`) | `VoiceRingsHeroPanel` | `3:2` |
| `domixi-hero-subtitle` | `dmx-hero-panel__subtitle` | `VoiceRingsHeroPanel` (`heroSubtitle`) | `VoiceRingsHeroPanel` | `3:2` |
| `domixi-block-auth-panel` | `dmx-auth-panel` | `DomixiAuthPage` (`blockAuthPanel`) | `AuthController` | `3:2` |
| `domixi-auth-eyebrow` | `dmx-auth-panel__eyebrow` | `DomixiAuthPage` (`authEyebrow`) | `AuthController` | `3:2` |
| `domixi-auth-title` | `dmx-auth-panel__title` | `DomixiAuthPage` (`authTitle`) | `AuthController` | `3:2` |
| `domixi-auth-subtitle` | `dmx-auth-panel__subtitle` | `DomixiAuthPage` (`authSubtitle`) | `AuthController` | `3:2` |
| `domixi-ctrl-auth-tabs` | `dmx-segmented-tabs` | `DomixiAuthModeTabs` (`ctrlAuthTabs`) | `AuthController` | `2:35` |
| `domixi-tab-signin` | `dmx-segmented-tabs__tab` | `DomixiAuthModeTabs` (`tabSignIn`) | `AuthController` | `2:15` |
| `domixi-tab-signup` | `dmx-segmented-tabs__tab` | `DomixiAuthModeTabs` (`tabSignUp`) | `AuthController` | `2:20` |
| `domixi-form-auth` | `dmx-auth-form` | `DomixiAuthPage` (`formAuth`) | `AuthController` | `3:2` |
| `domixi-field-display-name` | `dmx-input-group` | `DomixiLabeledInput` (`fieldDisplayName`) | `AuthController` | `2:38` |
| `domixi-input-display-name` | `dmx-input` | `DomixiLabeledInput` (`inputDisplayName`) | `AuthController` | `2:38` |
| `domixi-field-email` | `dmx-input-group` | `DomixiLabeledInput` (`fieldEmail`) | `AuthController` | `2:38` |
| `domixi-input-email` | `dmx-input` | `DomixiLabeledInput` (`inputEmail`) | `AuthController` | `2:38` |
| `domixi-field-password` | `dmx-input-group` | `DomixiLabeledInput` (`fieldPassword`) | `AuthController` | `2:38` |
| `domixi-input-password` | `dmx-input` | `DomixiLabeledInput` (`inputPassword`) | `AuthController` | `2:38` |
| `domixi-btn-auth-submit` | `dmx-btn-primary` | `DomixiPrimaryButton` (`btnAuthSubmit`) | `AuthController` | `2:36` |
| `domixi-btn-auth-switch-mode` | `dmx-btn-link` | `DomixiAuthPage` (`btnAuthSwitchMode`) | `AuthController` | `3:2` |
| `domixi-badge-edge-privacy` | `dmx-privacy-badge` | `EdgePrivacyBadge` (`badgeEdgePrivacy`) | `EdgeFeatureExtractor` | `2:42` |
| `domixi-alert-auth-feedback` | `dmx-status-banner` | `DomixiStatusBanner` (`alertAuthFeedback`) | `AuthController` | `3:2` |

### 3.3. Khối Studio Hậu Đăng nhập (Sẵn sàng Cắm Feature Backend OOP)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-block-topbar` | `dmx-topbar` | `StudioTopBar` (`blockTopbar`) | `DomixiStudioController` | `5:116` |
| `domixi-badge-subject-id` | `dmx-subject-pill` | `StudioTopBar` (`badgeSubjectId`) | `AuthController` | `5:116` |
| `domixi-badge-sync-status` | `dmx-sync-pill` | `StudioTopBar` (`badgeSyncStatus`) | `VoiceSyncRepository` | `5:116` |
| `domixi-btn-signout` | `dmx-btn-ghost` | `StudioTopBar` (`btnSignOut`) | `AuthController` | `5:116` |
| `domixi-block-voice-recorder` | `dmx-card-recorder` | `VoiceRecorderCard` (`blockVoiceRecorder`) | `CaptureAndExtractVoiceUseCase` | `5:116` |
| `domixi-ctrl-record-toggle` | `dmx-btn-record` | `VoiceRecorderCard` (`ctrlRecordToggle`) | `AudioRecorderGateway` | `5:116` |
| `domixi-meter-audio-metrics` | `dmx-audio-metrics` | `VoiceRecorderCard` (`meterAudioMetrics`) | `EdgeFeatureExtractor` | `5:116` |
| `domixi-badge-buffer-hygiene` | `dmx-hygiene-pill` | `VoiceRecorderCard` (`badgeBufferHygiene`) | `RawPcmBuffer` | `5:116` |
| `domixi-block-edge-features` | `dmx-card-features` | `EdgeFeatureInspectorCard` (`blockEdgeFeatures`) | `EdgeFeatureExtractor` | `5:116` |
| `domixi-list-feature-metrics` | `dmx-feature-grid` | `EdgeFeatureInspectorCard` (`listFeatureMetrics`) | `VoiceFeaturePayload` | `2:45` |
| `domixi-block-ai-screening` | `dmx-card-screening` | `HealthScreeningAdvisoryCard` (`blockAiScreening`) | `HealthRiskGateway` | `5:116` |
| `domixi-btn-run-screening` | `dmx-btn-secondary` | `HealthScreeningAdvisoryCard` (`btnRunScreening`) | `HealthRiskGateway` | `5:116` |
| `domixi-badge-non-diagnostic` | `dmx-advisory-disclaimer` | `HealthScreeningAdvisoryCard` (`badgeNonDiagnostic`) | `HealthScreeningAdvisory` | `5:116` |
| `domixi-block-tree-minigame` | `dmx-card-garden` | `TreeStreakGardenCard` (`blockTreeMinigame`) | `MinigameEngine` | `5:116` |
| `domixi-visual-tree-stage` | `dmx-tree-stage` | `TreeStreakGardenCard` (`visualTreeStage`) | `TreeStreakGame` | `5:116` |
| `domixi-metric-streak-count` | `dmx-streak-counter` | `TreeStreakGardenCard` (`metricStreakCount`) | `TreeStreakGame` | `5:116` |
| `domixi-block-sync-queue` | `dmx-card-sync-queue` | `OfflineSyncQueueCard` (`blockSyncQueue`) | `VoiceSyncRepository` | `5:116` |
| `domixi-list-sync-items` | `dmx-sync-list` | `OfflineSyncQueueCard` (`listSyncItems`) | `VoiceSyncRepository` | `5:116` |

---

## 4. Quy trình Thêm Khối UI Mới (Maintenance Rule)

1. Khai báo khối mới trong `docs/contracts/ui_block_registry.json` (gồm `id`, `constName`, `cssClass`, `flutterWidget`, `oopOwner`, `figmaNodeId`).
2. Cập nhật bảng tương ứng tại `docs/UI_COMPONENT_ID_REGISTRY.md`.
3. Thêm hằng tương ứng vào `flutter_client/lib/core/registry/domixi_ui_ids.dart` và `web_client/src/core/ui_ids.mjs` + style trong `web_client/styles/app.css`.
4. Chạy `python3 scripts/verify_ui_registry.py` — bắt buộc đạt `[PASS] 100% parity` trước khi tạo PR.
