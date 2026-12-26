# DOMIXI — Danh mục Chuẩn ID, Class & Ánh xạ Khối UI (UI Component ID Registry v1.1.0)

> **Phiên bản Contract**: `1.0.0` / Registry `1.1.0` (đồng bộ 1-1 với [ui_block_registry.json](file:///Users/dangtruongphat/.gemini/antigravity/worktrees/DOMIXI-UI/domixi_design_implementation/docs/contracts/ui_block_registry.json))  
> **Figma Design File**: [D.O.M.I.X.I. — Bilingual UI & Design System (VI / EN · Laptop & iPhone)](https://www.figma.com/design/Wf9Zmonwx8mpoWtntDRBT2) (`fileKey: Wf9Zmonwx8mpoWtntDRBT2`)  
> **Kiểm tra tự động**: `python3 scripts/verify_ui_registry.py`

---

## 1. Quy ước Đặt tên (Naming Convention)

1. **Semantic Block ID (`id` / Flutter `ValueKey` & `Semantics.identifier` / Figma Layer Name)**:
   - Cấu trúc: `domixi-<zone>-<element>` (chữ thường, phân cách bằng `-`).
   - Nhóm `<zone>`: `screen-*`, `page-*`, `nav-*`, `block-*`, `ctrl-*`, `btn-*`, `tab-*`, `field-*`, `input-*`, `badge-*`, `meter-*`, `list-*`, `metric-*`, `visual-*`, `alert-*`, `modal-*`.
2. **CSS Class (`className` trên Web & `DomixiCssClasses` trên Flutter)**: `dmx-<block>`, `dmx-<block>__<element>`, `dmx-<block>--<modifier>`.
3. **Figma Design Tokens (`DOMIXI Tokens` — `VariableCollectionId:1:2`)**: Web `--dmx-*` & Flutter `DomixiTokens.*`.

---

## 2. Danh mục Màn hình & Component trên Figma (`Wf9Zmonwx8mpoWtntDRBT2`)

| Tên trên Figma | Figma Node ID | Trang Figma | Mô tả |
| :--- | :--- | :--- | :--- |
| `domixi-cmp-lang-slider` | `2:14` (`VI: 2:2`, `EN: 2:8`) | `01 · Components` (`0:1`) | Nút trượt chuyển đổi ngôn ngữ VI ⇄ EN |
| `domixi-cmp-auth-tabs` | `2:35` | `01 · Components` (`0:1`) | Tab Đăng nhập / Đăng ký (VI & EN) |
| `domixi-cmp-primary-btn` | `2:36` | `01 · Components` (`0:1`) | Nút CTA chính burgundy `#853D3D` |
| `domixi-cmp-input-field` | `2:38` | `01 · Components` (`0:1`) | Ô nhập liệu kèm nhãn |
| `domixi-cmp-privacy-badge` | `2:42` | `01 · Components` (`0:1`) | Huy hiệu Edge-First Privacy |
| `domixi-cmp-metric-tile` | `2:45` | `01 · Components` (`0:1`) | Thẻ hiển thị đặc trưng âm học biên |
| `domixi-cmp-voice-orb` / `-compact` | `2:48` / `2:61` | `01 · Components` (`0:1`) | Artwork 8 vòng sóng âm đồng tâm |
| `domixi-cmp-nav-sidebar` | `11:111` | `01 · Components` (`0:1`) | Left Sidebar 6 mục cho Web/Laptop |
| `domixi-cmp-nav-bottom-iphone` | `11:132` | `01 · Components` (`0:1`) | Bottom Tab Bar 5 mục cho iPhone (nút Ghi âm ở giữa) |
| `domixi-cmp-topbar` | `11:149` | `01 · Components` (`0:1`) | Topbar chứa Mode, ID ẩn danh, Sync, Slider VI/EN, Đăng xuất |
| `domixi-cmp-audio-guard-card` | `11:166` | `01 · Components` (`0:1`) | Thẻ Audio Guard QC (Thời lượng, SNR, Clipping, Im lặng) |
| `domixi-cmp-waveform-player` | `11:185` | `01 · Components` (`0:1`) | Trình phát sóng âm nghe lại cục bộ / A-B Replay |
| `domixi-cmp-botanical-tree-guard` | `11:214` | `01 · Components` (`0:1`) | Thẻ Khu vườn thực vật & Khiên Tree Guard + Nghỉ hôm nay |
| `domixi-cmp-insight-card` | `11:227` | `01 · Components` (`0:1`) | Thẻ Insight 3 phần (Quan sát · Bối cảnh · Gợi ý) |
| `domixi-cmp-privacy-row` | `11:235` | `01 · Components` (`0:1`) | Dòng đồng ý quyền riêng tư cục bộ |
| `domixi-screen-laptop-auth-vi` / `-en` | `3:2` / `3:56` | `02 · Laptop UI` (`1:33`) | Màn Đăng nhập/Đăng ký Laptop (1440×900) |
| `domixi-screen-laptop-home` | `12:67` | `02 · Laptop UI` (`1:33`) | Trang Tổng quan & Daily Quest (1440×900) |
| `domixi-screen-laptop-recorder` | `12:142` | `02 · Laptop UI` (`1:33`) | Trang Ghi âm, Audio Guard & Nghe lại (1440×900) |
| `domixi-screen-laptop-journal` | `12:276` | `02 · Laptop UI` (`1:33`) | Trang Nhật ký & Dual-Waveform A/B Replay (1440×900) |
| `domixi-screen-laptop-garden` | `12:427` | `02 · Laptop UI` (`1:33`) | Trang Khu vườn 5 giai đoạn & Tree Guard (1440×900) |
| `domixi-screen-laptop-insight` | `12:493` | `02 · Laptop UI` (`1:33`) | Trang Nhận xét 3 phần & Research Sandbox (1440×900) |
| `domixi-screen-laptop-profile` | `12:560` | `02 · Laptop UI` (`1:33`) | Trang Hồ sơ, Đồng ý 3 tầng, Export & Hard-Delete (1440×900) |
| `domixi-screen-iphone-auth-vi` / `-en` | `6:2` / `6:54` | `03 · iPhone UI` (`1:34`) | Màn Đăng nhập/Đăng ký iPhone (393×852) |
| `domixi-screen-iphone-home` | `12:692` | `03 · iPhone UI` (`1:34`) | Trang Tổng quan iPhone (393×852) |
| `domixi-screen-iphone-recorder` | `12:734` | `03 · iPhone UI` (`1:34`) | Trang Ghi âm & Audio Guard iPhone (393×852) |
| `domixi-screen-iphone-journal` | `12:778` | `03 · iPhone UI` (`1:34`) | Trang Nhật ký & A/B Replay iPhone (393×852) |
| `domixi-screen-iphone-garden` | `12:818` | `03 · iPhone UI` (`1:34`) | Trang Khu vườn & Tree Guard iPhone (393×852) |
| `domixi-screen-iphone-insight` | `12:857` | `03 · iPhone UI` (`1:34`) | Trang Nhận xét iPhone (393×852) |
| `domixi-screen-iphone-profile` | `12:897` | `03 · iPhone UI` (`1:34`) | Trang Hồ sơ & Quyền riêng tư iPhone (393×852) |
| `99 · Archive (v0.2.0)` | `11:2` | `99 · Archive` (`11:2`) | Lưu trữ 4 màn Studio v0.2.0 (`5:116`, `5:242`, `7:62`, `7:173`) |

---

## 3. Bảng Ánh xạ Đầy đủ ID, Class, Flutter Widget & OOP Owner (99 khối)

### 3.1. Khung Ứng dụng, Ngôn ngữ & Thanh Điều hướng

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-app-root` | `dmx-app-shell` | `DomixiApp` (`appRoot`) | `DomixiContainer` | `12:67` |
| `domixi-screen-auth` | `dmx-screen-auth` | `DomixiAuthPage` (`screenAuth`) | `AuthController` | `3:2` |
| `domixi-screen-studio` | `dmx-screen-studio` | `DomixiMainShellPage` (`screenStudio`) | `NavigationController` | `12:67` |
| `domixi-ctrl-lang-slider` | `dmx-lang-slider` | `DomixiLanguageSlider` (`ctrlLangSlider`) | `LocaleController` | `2:14` |
| `domixi-ctrl-lang-thumb` | `dmx-lang-slider__thumb` | `DomixiLanguageSlider` (`ctrlLangThumb`) | `LocaleController` | `2:2` |
| `domixi-ctrl-lang-opt-vi` | `dmx-lang-slider__option` | `DomixiLanguageSlider` (`ctrlLangOptVi`) | `LocaleController` | `2:2` |
| `domixi-ctrl-lang-opt-en` | `dmx-lang-slider__option` | `DomixiLanguageSlider` (`ctrlLangOptEn`) | `LocaleController` | `2:8` |
| `domixi-block-topbar` | `dmx-topbar` | `StudioTopBar` (`blockTopbar`) | `NavigationController` | `11:149` |
| `domixi-badge-subject-id` | `dmx-subject-pill` | `StudioTopBar` (`badgeSubjectId`) | `AuthController` | `11:149` |
| `domixi-badge-sync-status` | `dmx-sync-pill` | `StudioTopBar` (`badgeSyncStatus`) | `VoiceSyncRepository` | `11:149` |
| `domixi-badge-app-mode` | `dmx-mode-pill` | `StudioTopBar` (`badgeAppMode`) | `AppModeController` | `11:149` |
| `domixi-btn-signout` | `dmx-btn-ghost` | `StudioTopBar` (`btnSignOut`) | `AuthController` | `11:149` |
| `domixi-btn-profile-shortcut` | `dmx-btn-profile-shortcut` | `StudioTopBar` (`btnProfileShortcut`) | `NavigationController` | `12:692` |
| `domixi-nav-sidebar` | `dmx-nav-sidebar` | `DomixiNavigationSidebar` (`navSidebar`) | `NavigationController` | `11:111` |
| `domixi-nav-bottom` | `dmx-nav-bottom` | `DomixiBottomNavBar` (`navBottom`) | `NavigationController` | `11:132` |
| `domixi-nav-item-home` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemHome`) | `NavigationController` | `11:111` |
| `domixi-nav-item-recorder` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemRecorder`) | `NavigationController` | `11:111` |
| `domixi-nav-item-journal` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemJournal`) | `NavigationController` | `11:111` |
| `domixi-nav-item-garden` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemGarden`) | `NavigationController` | `11:111` |
| `domixi-nav-item-insight` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemInsight`) | `NavigationController` | `11:111` |
| `domixi-nav-item-profile` | `dmx-nav-item` | `DomixiNavigationSidebar` (`navItemProfile`) | `NavigationController` | `11:111` |

### 3.2. Khối Hero & Xác thực (Auth)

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
| `domixi-btn-demo-entry` | `dmx-btn-demo-entry` | `DomixiAuthPage` (`btnDemoEntry`) | `AuthController` | `3:2` |
| `domixi-badge-edge-privacy` | `dmx-privacy-badge` | `EdgePrivacyBadge` (`badgeEdgePrivacy`) | `EdgeFeatureExtractor` | `2:42` |
| `domixi-alert-auth-feedback` | `dmx-status-banner` | `DomixiStatusBanner` (`alertAuthFeedback`) | `AuthController` | `3:2` |

### 3.3. Trang 1 — Tổng quan (Home)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-home` | `dmx-page-home` | `DomixiHomePage` (`pageHome`) | `NavigationController` | `12:67` |
| `domixi-block-daily-quest` | `dmx-card-quest` | `DailyQuestHeroCard` (`blockDailyQuest`) | `NavigationController` | `12:67` |
| `domixi-btn-start-quest` | `dmx-btn-quest-cta` | `DailyQuestHeroCard` (`btnStartQuest`) | `NavigationController` | `12:67` |
| `domixi-btn-rest-today-home` | `dmx-btn-rest` | `DailyQuestHeroCard` (`btnRestTodayHome`) | `TreeStreakGame` | `12:67` |
| `domixi-block-home-garden-preview` | `dmx-card-garden-mini` | `HomeGardenPreviewCard` (`blockHomeGardenPreview`) | `TreeStreakGame` | `11:214` |
| `domixi-block-home-recent` | `dmx-card-recent` | `RecentSessionsCard` (`blockHomeRecent`) | `VoiceJournalRepository` | `12:67` |

### 3.4. Trang 2 — Ghi âm, Audio Guard & Nghe lại (Recorder)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-recorder` | `dmx-page-recorder` | `DomixiRecorderPage` (`pageRecorder`) | `CaptureAndExtractVoiceUseCase` | `12:142` |
| `domixi-block-voice-recorder` | `dmx-card-recorder` | `VoiceRecorderCard` (`blockVoiceRecorder`) | `CaptureAndExtractVoiceUseCase` | `12:142` |
| `domixi-ctrl-task-tabs` | `dmx-task-tabs` | `TaskModeTabs` (`ctrlTaskTabs`) | `VoiceJournalRepository` | `12:142` |
| `domixi-block-reading-prompt` | `dmx-reading-prompt` | `ReadingPromptCard` (`blockReadingPrompt`) | `VoiceJournalRepository` | `12:142` |
| `domixi-ctrl-record-toggle` | `dmx-btn-record` | `VoiceRecorderCard` (`ctrlRecordToggle`) | `AudioRecorderGateway` | `12:142` |
| `domixi-ctrl-wav-upload` | `dmx-btn-wav-upload` | `VoiceRecorderCard` (`ctrlWavUpload`) | `WavCodec` | `12:142` |
| `domixi-btn-demo-capture` | `dmx-btn-demo-capture` | `VoiceRecorderCard` (`btnDemoCapture`) | `SyntheticAudioRecorderGateway` | `12:142` |
| `domixi-meter-audio-metrics` | `dmx-audio-metrics` | `VoiceRecorderCard` (`meterAudioMetrics`) | `EdgeFeatureExtractor` | `12:142` |
| `domixi-badge-buffer-hygiene` | `dmx-hygiene-pill` | `VoiceRecorderCard` (`badgeBufferHygiene`) | `RawPcmBuffer` | `12:142` |
| `domixi-block-audio-guard` | `dmx-card-audio-guard` | `AudioGuardCard` (`blockAudioGuard`) | `AudioGuardEvaluator` | `11:166` |
| `domixi-block-instant-replay` | `dmx-card-replay` | `InstantReplayCard` (`blockInstantReplay`) | `LocalAudioReplayStore` | `11:185` |
| `domixi-ctrl-self-report` | `dmx-self-report-chips` | `SelfReportSelector` (`ctrlSelfReport`) | `VoiceJournalRepository` | `12:142` |
| `domixi-alert-emergency-safety` | `dmx-emergency-callout` | `EmergencySafetyBanner` (`alertEmergencySafety`) | `VoiceInsightPresenter` | `12:142` |
| `domixi-ctrl-local-replay-consent` | `dmx-consent-check` | `ConsentCheckbox` (`ctrlLocalReplayConsent`) | `PrivacyConsentController` | `12:142` |
| `domixi-btn-save-recording` | `dmx-btn-save-take` | `VoiceRecorderCard` (`btnSaveRecording`) | `CaptureAndExtractVoiceUseCase` | `12:142` |
| `domixi-btn-rerecord` | `dmx-btn-rerecord` | `VoiceRecorderCard` (`btnRerecord`) | `AudioRecorderGateway` | `12:142` |

### 3.5. Trang 3 — Nhật ký Giọng nói & A/B Replay (Journal)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-journal` | `dmx-page-journal` | `DomixiJournalPage` (`pageJournal`) | `VoiceJournalRepository` | `12:276` |
| `domixi-block-journal-calendar` | `dmx-card-calendar` | `JournalCalendarStrip` (`blockJournalCalendar`) | `VoiceJournalRepository` | `12:276` |
| `domixi-list-journal-sessions` | `dmx-journal-list` | `JournalSessionList` (`listJournalSessions`) | `VoiceJournalRepository` | `12:276` |
| `domixi-block-ab-player` | `dmx-card-ab-player` | `DualWaveformABPlayer` (`blockAbPlayer`) | `LocalAudioReplayStore` | `12:276` |

### 3.6. Trang 4 — Khu vườn Giọng nói & Tree Guard (Garden)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-garden` | `dmx-page-garden` | `DomixiGardenPage` (`pageGarden`) | `TreeStreakGame` | `12:427` |
| `domixi-block-tree-minigame` | `dmx-card-garden` | `TreeStreakGardenCard` (`blockTreeMinigame`) | `MinigameEngine` | `11:214` |
| `domixi-visual-botanical-tree` | `dmx-botanical-tree` | `BotanicalTreePainter` (`visualBotanicalTree`) | `TreeStreakGame` | `11:214` |
| `domixi-visual-tree-stage` | `dmx-tree-stage` | `TreeStreakGardenCard` (`visualTreeStage`) | `TreeStreakGame` | `12:427` |
| `domixi-metric-streak-count` | `dmx-streak-counter` | `TreeStreakGardenCard` (`metricStreakCount`) | `TreeStreakGame` | `12:427` |
| `domixi-block-tree-guard` | `dmx-card-tree-guard` | `TreeGuardShieldCard` (`blockTreeGuard`) | `TreeStreakGame` | `11:214` |
| `domixi-btn-rest-today` | `dmx-btn-rest-today` | `TreeGuardShieldCard` (`btnRestToday`) | `TreeStreakGame` | `11:214` |
| `domixi-input-tree-name` | `dmx-tree-name-input` | `DomixiGardenPage` (`inputTreeName`) | `TreeStreakGame` | `12:427` |
| `domixi-block-weekly-recap` | `dmx-card-weekly-recap` | `WeeklyRecapCard` (`blockWeeklyRecap`) | `TreeStreakGame` | `12:427` |

### 3.7. Trang 5 — Nhận xét (Voice Insight & Research Sandbox)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-insight` | `dmx-page-insight` | `DomixiInsightPage` (`pageInsight`) | `VoiceInsightPresenter` | `12:493` |
| `domixi-block-insight-cards` | `dmx-insight-grid` | `ThreePartInsightCard` (`blockInsightCards`) | `VoiceInsightPresenter` | `11:227` |
| `domixi-block-ai-screening` | `dmx-card-screening` | `HealthScreeningAdvisoryCard` (`blockAiScreening`) | `HealthRiskGateway` | `12:493` |
| `domixi-btn-run-screening` | `dmx-btn-secondary` | `HealthScreeningAdvisoryCard` (`btnRunScreening`) | `HealthRiskGateway` | `12:493` |
| `domixi-badge-non-diagnostic` | `dmx-advisory-disclaimer` | `HealthScreeningAdvisoryCard` (`badgeNonDiagnostic`) | `HealthScreeningAdvisory` | `11:227` |
| `domixi-ctrl-tech-metrics-toggle` | `dmx-accordion-toggle` | `CollapsibleAcousticDrawer` (`ctrlTechMetricsToggle`) | `EdgeFeatureExtractor` | `12:493` |
| `domixi-block-edge-features` | `dmx-card-features` | `EdgeFeatureInspectorCard` (`blockEdgeFeatures`) | `EdgeFeatureExtractor` | `12:493` |
| `domixi-list-feature-metrics` | `dmx-feature-grid` | `EdgeFeatureInspectorCard` (`listFeatureMetrics`) | `VoiceFeaturePayload` | `2:45` |
| `domixi-block-research-sandbox` | `dmx-card-research-sandbox` | `ResearchLabSandboxCard` (`blockResearchSandbox`) | `HealthRiskGateway` | `12:493` |

### 3.8. Trang 6 — Hồ sơ & Trung tâm Quyền riêng tư (Profile & Privacy)

| Semantic ID | CSS Class | Flutter Widget / `DomixiUiIds` | OOP Owner | Figma Node ID |
| :--- | :--- | :--- | :--- | :--- |
| `domixi-page-profile` | `dmx-page-profile` | `DomixiProfilePage` (`pageProfile`) | `PrivacyConsentController` | `12:560` |
| `domixi-block-mode-switcher` | `dmx-card-mode-switcher` | `AppModeSwitcherCard` (`blockModeSwitcher`) | `AppModeController` | `12:560` |
| `domixi-block-consent-center` | `dmx-card-consent` | `ConsentCenterCard` (`blockConsentCenter`) | `PrivacyConsentController` | `11:235` |
| `domixi-block-sync-queue` | `dmx-card-sync-queue` | `OfflineSyncQueueCard` (`blockSyncQueue`) | `VoiceSyncRepository` | `12:560` |
| `domixi-ctrl-offline-sim` | `dmx-btn-offline-toggle` | `OfflineSyncQueueCard` (`ctrlOfflineSim`) | `VoiceSyncRepository` | `12:560` |
| `domixi-btn-flush-sync` | `dmx-btn-flush-sync` | `OfflineSyncQueueCard` (`btnFlushSync`) | `VoiceSyncRepository` | `12:560` |
| `domixi-list-sync-items` | `dmx-sync-list` | `OfflineSyncQueueCard` (`listSyncItems`) | `VoiceSyncRepository` | `12:560` |
| `domixi-block-data-controls` | `dmx-card-data-controls` | `DataPortabilityCard` (`blockDataControls`) | `VoiceJournalRepository` | `12:560` |
| `domixi-btn-export-data` | `dmx-btn-export-data` | `DataPortabilityCard` (`btnExportData`) | `VoiceJournalRepository` | `12:560` |
| `domixi-btn-hard-delete` | `dmx-btn-hard-delete` | `DataPortabilityCard` (`btnHardDelete`) | `VoiceJournalRepository` | `12:560` |
| `domixi-modal-hard-delete` | `dmx-modal-delete` | `HardDeleteConfirmModal` (`modalHardDelete`) | `VoiceJournalRepository` | `12:560` |
