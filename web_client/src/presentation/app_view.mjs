import { DOMIXI_CSS_CLASSES, DOMIXI_UI_IDS } from '../core/ui_ids.mjs';
import { LocaleController } from '../localization/translations.mjs';
import { AuthController } from '../auth/auth_domain.mjs';
import {
  CaptureAndExtractVoiceUseCase,
  OfflineVoiceSyncRepository,
  RawPcmBuffer,
  SyntheticWebRecorderGateway,
  WebDspEdgeFeatureExtractor,
} from '../voice/edge_audio_pipeline.mjs';
import {
  AudioGuardEvaluator,
  BrowserMicRecorderGateway,
  IndexedDbAudioReplayStore,
  WavCodec,
} from '../voice/audio_guard_and_replay.mjs';
import { DemoJournalSeeder, VoiceJournalRepository } from '../journal/voice_journal_repository.mjs';
import { MinigameRegistry, TreeStreakGame } from '../minigame/tree_streak_engine.mjs';
import { LocalAndApiScreeningGateway } from '../screening/health_screening_service.mjs';
import { VoiceInsightPresenter } from '../screening/voice_insight_presenter.mjs';
import { DomixiLanguageSliderComponent } from './language_slider.mjs';
import { DomixiPageViews } from './page_views.mjs';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderVoiceRingsSvg(compact = false) {
  const size = compact ? 240 : 540;
  const cx = size * 0.52;
  const cy = size * 0.46;
  const scale = size / 676;
  const rings = [270, 328, 386, 444, 502, 560, 618, 676]
    .map(
      (d) =>
        `<circle cx="${cx}" cy="${cy}" r="${(d * scale) / 2}" fill="none" stroke="#5C4045" stroke-width="0.9" />`,
    )
    .join('');
  return `
    <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
      ${rings}
      <circle cx="${cx}" cy="${cy}" r="${106 * scale}" fill="#EB9C82" />
      <circle cx="${cx + 24 * scale}" cy="${cy - 19 * scale}" r="${60 * scale}" fill="#F2B59E" />
      <circle cx="${cx - 143 * scale}" cy="${cy - 63 * scale}" r="${4 * scale}" fill="#FFE3C7" />
      <circle cx="${cx + 95 * scale}" cy="${cy - 116 * scale}" r="${3 * scale}" fill="#FFE3C7" />
    </svg>
  `;
}

function getTodayLocalDate() {
  const now = new Date();
  const offsetMin = -now.getTimezoneOffset();
  return new Date(now.getTime() + offsetMin * 60000).toISOString().slice(0, 10);
}

export class DomixiWebApp {
  constructor({ rootEl = null, storage = null, replayStore = null } = {}) {
    this.rootEl = rootEl;
    this.locale = new LocaleController(undefined, storage);
    this.auth = new AuthController();
    this.syncRepo = new OfflineVoiceSyncRepository();
    this.replayStore = replayStore || new IndexedDbAudioReplayStore();
    this.journalRepo = new VoiceJournalRepository(this.replayStore);
    this.audioGuard = new AudioGuardEvaluator();
    this.extractor = new WebDspEdgeFeatureExtractor();
    this.micGateway = new BrowserMicRecorderGateway();
    this.insightPresenter = new VoiceInsightPresenter();

    this.treeGames = {
      demo: new TreeStreakGame(0, 'Cây Nhỏ'),
      personal: new TreeStreakGame(0, 'Cây Nhỏ'),
    };
    this.minigameRegistry = new MinigameRegistry();
    this.minigameRegistry.register(this.treeGames.demo);

    this.captureUseCase = new CaptureAndExtractVoiceUseCase({
      recorder: new SyntheticWebRecorderGateway(),
      extractor: this.extractor,
      syncRepository: this.syncRepo,
      minigameRegistry: this.minigameRegistry,
    });
    this.screeningGateway = new LocalAndApiScreeningGateway();
    this.langSlider = new DomixiLanguageSliderComponent(this.locale);

    // Navigation & UI state
    this.viewportMode = 'laptop'; // 'laptop' | 'iphone'
    this.activeRoute = 'home'; // 'home' | 'recorder' | 'journal' | 'garden' | 'insight' | 'profile'
    this.appMode = 'personal'; // 'demo' | 'personal'
    this.showPassword = false;
    this.taskId = 'daily_quest_v1';
    this.pendingTake = null; // { samples, sampleRateHz, wavBytes, guard }
    this.selfReportTags = [];
    this.consent = { localReplay: true, edgeSync: true, researchOptIn: false };
    this.isOfflineSim = false;
    this.techExpanded = false;
    this.showHardDeleteModal = false;
    this.recorderFeedback = '';
    this.exportNotice = '';
    this.selectedAId = null;
    this.selectedBId = null;
    this.latestPayload = null;
    this.latestAdvisory = null;
    this.latestStudyResult = null;
    this.studySummary = null;
    this.bufferWiped = false;
    this.formState = { displayName: '', email: '', password: '' };

    // Audio playback state
    this._audioEl = null;
    this._activeObjectUrl = null;
    this.playingId = null;
    this.playbackProgress = 0;

    this.locale.subscribe(() => this.render());
  }

  get activeTreeGame() {
    return this.treeGames[this.appMode];
  }

  async ensureDemoSeeded() {
    if (this.appMode === 'demo' && this.journalRepo.listSessions('demo').length === 0) {
      await DemoJournalSeeder.seedDemoMode({
        journalRepo: this.journalRepo,
        treeGame: this.treeGames.demo,
        subjectId: this.auth.session?.pseudonymousSubjectId || 'dmx_demo_0000000000000001',
      });
      const seeded = this.journalRepo.listSessions('demo');
      if (seeded[0]) {
        this.latestPayload = seeded[0].payload;
        this.bufferWiped = true;
      }
    }
  }

  async enterDemoMode() {
    this.appMode = 'demo';
    this.formState.password = '';
    this.showPassword = false;
    this.auth.setMode('signin');
    await this.auth.submit({ email: 'demo@domixi.vn', password: 'password123' });
    await this.ensureDemoSeeded();
    this.activeRoute = 'home';
    this.render();
  }

  _stopAudioPlayback() {
    try {
      if (this._audioEl) {
        this._audioEl.pause();
        this._audioEl = null;
      }
      if (this._activeObjectUrl && typeof URL !== 'undefined') {
        URL.revokeObjectURL(this._activeObjectUrl);
        this._activeObjectUrl = null;
      }
    } catch (_) {}
    this.playingId = null;
    this.playbackProgress = 0;
  }

  async _playWavBytes(id, wavBytes) {
    if (this.playingId === id) {
      this._stopAudioPlayback();
      this.render();
      return;
    }
    this._stopAudioPlayback();
    if (!wavBytes || typeof Blob === 'undefined' || typeof Audio === 'undefined') {
      this.playingId = id;
      this.playbackProgress = 0.5;
      this.render();
      return;
    }
    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    this._activeObjectUrl = url;
    const audio = new Audio(url);
    this._audioEl = audio;
    this.playingId = id;
    this.playbackProgress = 0.05;
    audio.addEventListener('timeupdate', () => {
      if (audio.duration > 0) {
        this.playbackProgress = audio.currentTime / audio.duration;
        this.render();
      }
    });
    audio.addEventListener('ended', () => {
      this._stopAudioPlayback();
      this.render();
    });
    try {
      await audio.play();
    } catch (_) {
      // Browser autoplay restriction fallback
    }
    this.render();
  }

  _stageRawBuffer(rawBuffer) {
    try {
      const guard = this.audioGuard.evaluate(rawBuffer);
      const samplesCopy = new Float32Array(rawBuffer.readSamples());
      const wavBytes = guard.checks.finiteOk
        ? WavCodec.encodePcmToWav(samplesCopy, rawBuffer.sampleRateHz)
        : null;
      this.pendingTake = {
        samples: samplesCopy,
        sampleRateHz: rawBuffer.sampleRateHz,
        wavBytes,
        guard,
      };
      this.recorderFeedback = '';
    } finally {
      rawBuffer.wipe();
    }
    this.bufferWiped = true;
  }

  async savePendingTake() {
    if (!this.pendingTake || this.pendingTake.guard.status === 'blocked') return;
    const session = this.auth.session;
    if (!session) return;

    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
    const nowIso = new Date().toISOString();
    const offsetMin = -new Date().getTimezoneOffset();
    const localDate = getTodayLocalDate();

    const rawBuf = new RawPcmBuffer(this.pendingTake.samples, this.pendingTake.sampleRateHz);
    try {
      const extRes = await this.extractor.extract({
        buffer: rawBuf,
        idempotencyKey,
        pseudonymousSubjectId: session.pseudonymousSubjectId,
        platform: 'web',
        recordedAtUtc: nowIso,
        clientTimezoneOffsetMinutes: offsetMin,
      });
      if (!extRes.ok) {
        this.recorderFeedback = this.locale.t('guard.summaryBlocked');
        return;
      }

      this.latestPayload = extRes.value;
      if (this.consent.edgeSync) {
        await this.syncRepo.enqueueAndSync(extRes.value, { isOnline: !this.isOfflineSim });
      }
      this.activeTreeGame.onValidRecordingCompleted({
        idempotencyKey,
        recordedAtUtc: nowIso,
        clientTimezoneOffsetMinutes: offsetMin,
      });

      const savedWav = this.consent.localReplay ? this.pendingTake.wavBytes : null;
      const savedTags = [...this.selfReportTags];
      const qcStatus = this.pendingTake.guard.status;
      await this.journalRepo.saveSession(
        this.appMode,
        {
          sessionId: `sess-${Date.now()}`,
          idempotencyKey,
          recordedAtUtc: nowIso,
          localDate,
          taskId: this.taskId,
          qcStatus,
          durationMs: this.pendingTake.guard.durationMs,
          snrDb: this.pendingTake.guard.snrDb,
          waveformPeaks: this.pendingTake.guard.waveformPeaks,
          selfReportTags: savedTags,
          payload: extRes.value,
          isDemo: this.appMode === 'demo',
        },
        savedWav,
      );

      this.latestAdvisory = await this.screeningGateway.screen(extRes.value, session.bearerToken);
      if (this.consent.researchOptIn === true && this.appMode !== 'demo' && qcStatus !== 'blocked') {
        try {
          const studyRecord = {
            schemaVersion: '1.0.0',
            idempotencyKey,
            pseudonymousSubjectId: session.pseudonymousSubjectId,
            researchOptIn: true,
            dataMode: 'personal',
            taskId: this.taskId,
            qcStatus,
            selfReportTags: savedTags,
            featurePayload: extRes.value,
            screeningSummary: {
              signalCode: this.latestAdvisory.signalCode,
              confidence: this.latestAdvisory.confidence ?? 0.5,
              analyzerVersions: this.latestAdvisory.analyzerVersions || {},
              isMedicalDiagnosis: false,
            },
          };
          this.latestStudyResult = await this.screeningGateway.submitStudyRecord(
            studyRecord,
            session.bearerToken,
          );
          const summary = await this.screeningGateway.fetchStudySummary(session.bearerToken);
          if (summary) this.studySummary = summary;
        } catch (_) {
          this.latestStudyResult = Object.freeze({
            status: 'queuedStudyLocal',
            idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
      }
      this.pendingTake = null;
      this.selfReportTags = [];
      this.recorderFeedback = this.locale.t('recorder.savedToast');
    } finally {
      rawBuf.wipe();
      this.bufferWiped = rawBuf.isWiped;
    }
  }

  renderAuthMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const isSignUp = this.auth.mode === 'signup';
    const isIphone = this.viewportMode === 'iphone';
    const errText = this.auth.errorKey ? t(this.auth.errorKey) : '';

    return `
      <main id="${DOMIXI_UI_IDS.screenAuth}" class="${DOMIXI_CSS_CLASSES.screenAuth} ${isIphone ? 'is-compact' : ''}">
        <section id="${DOMIXI_UI_IDS.blockHeroPanel}" class="${DOMIXI_CSS_CLASSES.heroPanel}">
          <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}">
            ${renderVoiceRingsSvg(isIphone)}
          </div>
          <div class="dmx-hero-panel__top">
            <h1 id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}">${t('brand.name')}</h1>
            ${isIphone ? this.langSlider.renderMarkup() : `<span id="${DOMIXI_UI_IDS.brandSanctuaryTag}" class="${DOMIXI_CSS_CLASSES.heroTag}">${t('hero.sanctuaryTag')}</span>`}
          </div>
          <div class="dmx-hero-panel__bottom">
            ${isIphone ? `<div id="${DOMIXI_UI_IDS.brandSanctuaryTag}" class="${DOMIXI_CSS_CLASSES.heroTag}" style="margin-bottom:8px;">${t('hero.sanctuaryTag')}</div>` : ''}
            <h2 id="${DOMIXI_UI_IDS.heroHeadline}" class="${DOMIXI_CSS_CLASSES.heroHeadline}">${t('hero.headline')}</h2>
            <p id="${DOMIXI_UI_IDS.heroSubtitle}" class="${DOMIXI_CSS_CLASSES.heroSubtitle}">${t('hero.subtitle')}</p>
          </div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockAuthPanel}" class="${DOMIXI_CSS_CLASSES.authPanel}">
          ${!isIphone ? `<div class="dmx-auth-panel__lang-corner">${this.langSlider.renderMarkup()}</div>` : ''}
          <form id="${DOMIXI_UI_IDS.formAuth}" class="${DOMIXI_CSS_CLASSES.authForm}" novalidate>
            <div id="${DOMIXI_UI_IDS.authEyebrow}" class="${DOMIXI_CSS_CLASSES.authEyebrow}">${t('auth.eyebrow')}</div>
            <h2 id="${DOMIXI_UI_IDS.authTitle}" class="${DOMIXI_CSS_CLASSES.authTitle}">${t(isSignUp ? 'auth.titleSignUp' : 'auth.titleSignIn')}</h2>
            <p id="${DOMIXI_UI_IDS.authSubtitle}" class="${DOMIXI_CSS_CLASSES.authSubtitle}">${t(isSignUp ? 'auth.subtitleSignUp' : 'auth.subtitleSignIn')}</p>

            <div id="${DOMIXI_UI_IDS.ctrlAuthTabs}" class="${DOMIXI_CSS_CLASSES.segmentedTabs}" role="tablist">
              <button type="button" id="${DOMIXI_UI_IDS.tabSignIn}" class="${DOMIXI_CSS_CLASSES.segmentedTabsTab} ${!isSignUp ? 'is-active' : ''}" data-auth-mode="signin">${t('auth.tabSignIn')}</button>
              <button type="button" id="${DOMIXI_UI_IDS.tabSignUp}" class="${DOMIXI_CSS_CLASSES.segmentedTabsTab} ${isSignUp ? 'is-active' : ''}" data-auth-mode="signup">${t('auth.tabSignUp')}</button>
            </div>

            <div id="${DOMIXI_UI_IDS.fieldDisplayName}" class="${DOMIXI_CSS_CLASSES.inputGroup}" style="${isSignUp ? '' : 'display:none;'}">
              <label for="${DOMIXI_UI_IDS.inputDisplayName}">${t('auth.displayNameLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputDisplayName}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'displayName' ? 'is-invalid' : ''}" type="text" autocomplete="name" aria-invalid="${this.auth.invalidField === 'displayName' ? 'true' : 'false'}" placeholder="${t('auth.displayNamePlaceholder')}" value="${escapeHtml(this.formState.displayName)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldEmail}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputEmail}">${t('auth.emailLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputEmail}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'email' ? 'is-invalid' : ''}" type="email" inputmode="email" autocomplete="email" aria-invalid="${this.auth.invalidField === 'email' ? 'true' : 'false'}" placeholder="${t('auth.emailPlaceholder')}" value="${escapeHtml(this.formState.email)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldPassword}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <div class="dmx-input-group__head">
                <label for="${DOMIXI_UI_IDS.inputPassword}">${t('auth.passwordLabel')}</label>
                <span class="dmx-field-hint">${t('auth.passwordHint')}</span>
              </div>
              <div class="dmx-input-password-wrap">
                <input id="${DOMIXI_UI_IDS.inputPassword}" class="${DOMIXI_CSS_CLASSES.input} ${this.auth.invalidField === 'password' ? 'is-invalid' : ''}" type="${this.showPassword ? 'text' : 'password'}" autocomplete="${isSignUp ? 'new-password' : 'current-password'}" aria-invalid="${this.auth.invalidField === 'password' ? 'true' : 'false'}" placeholder="${t('auth.passwordPlaceholder')}" value="${escapeHtml(this.formState.password)}" />
                <button type="button" class="dmx-btn-pass-toggle" data-toggle-password aria-label="${t(this.showPassword ? 'auth.hidePassword' : 'auth.showPassword')}">
                  ${t(this.showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                </button>
              </div>
            </div>

            <div id="${DOMIXI_UI_IDS.alertAuthFeedback}" class="${DOMIXI_CSS_CLASSES.statusBanner}" role="alert">${errText}</div>

            <button type="submit" id="${DOMIXI_UI_IDS.btnAuthSubmit}" class="${DOMIXI_CSS_CLASSES.btnPrimary}">${t(isSignUp ? 'auth.submitSignUp' : 'auth.submitSignIn')}</button>

            <button type="button" id="${DOMIXI_UI_IDS.btnAuthSwitchMode}" class="${DOMIXI_CSS_CLASSES.btnLink}">
              ${t(isSignUp ? 'auth.switchToSignIn' : 'auth.switchToSignUp')}
            </button>

            <div class="dmx-auth-divider"><span>${t('auth.orDivider')}</span></div>

            <button type="button" id="${DOMIXI_UI_IDS.btnDemoEntry}" class="${DOMIXI_CSS_CLASSES.btnDemoEntry}">
              ${t('auth.demoEntry')}
            </button>
            <div class="dmx-auth-demo-hint">${t('auth.demoHint')}</div>

            <div id="${DOMIXI_UI_IDS.badgeEdgePrivacy}" class="${DOMIXI_CSS_CLASSES.privacyBadge}">
              ● ${t('privacy.edgeBadge')}
            </div>
          </form>
        </section>
      </main>
    `;
  }

  renderActivePageMarkup() {
    const t = (k) => this.locale.t(k);
    const todayLocalDate = getTodayLocalDate();
    const sessions = this.journalRepo.listSessions(this.appMode);
    const comparable = this.journalRepo.getComparableSessions(this.appMode, 'daily_quest_v1');

    if (this.activeRoute === 'recorder') {
      return DomixiPageViews.renderRecorderPage({
        t,
        taskId: this.taskId,
        isMicRecording: this.micGateway.isRecording,
        pendingTake: this.pendingTake,
        latestPayload: this.latestPayload,
        bufferWiped: this.bufferWiped,
        localReplayConsent: this.consent.localReplay,
        selfReportTags: this.selfReportTags,
        recorderFeedback: this.recorderFeedback,
        playingId: this.playingId,
        playbackProgress: this.playbackProgress,
        renderVoiceRingsSvg,
      });
    }
    if (this.activeRoute === 'journal') {
      return DomixiPageViews.renderJournalPage({
        t,
        sessions,
        comparableSessions: comparable,
        selectedAId: this.selectedAId,
        selectedBId: this.selectedBId,
        treeGame: this.activeTreeGame,
        todayLocalDate,
        playingId: this.playingId,
        playbackProgress: this.playbackProgress,
      });
    }
    if (this.activeRoute === 'garden') {
      return DomixiPageViews.renderGardenPage({
        t,
        treeGame: this.activeTreeGame,
        todayLocalDate,
      });
    }
    if (this.activeRoute === 'insight') {
      const cards = this.insightPresenter.buildCards({
        sessions,
        latestAdvisory: this.latestAdvisory,
        lang: this.locale.language,
      });
      return DomixiPageViews.renderInsightPage({
        t,
        insightCards: cards,
        latestPayload: this.latestPayload || sessions[0]?.payload || null,
        latestAdvisory: this.latestAdvisory,
        techExpanded: this.techExpanded,
        consent: this.consent,
        latestStudyResult: this.latestStudyResult,
        studySummary: this.studySummary,
      });
    }
    if (this.activeRoute === 'profile') {
      return DomixiPageViews.renderProfilePage({
        t,
        appMode: this.appMode,
        consent: this.consent,
        isOfflineSim: this.isOfflineSim,
        syncRepo: this.syncRepo,
        exportNotice: this.exportNotice,
        showHardDeleteModal: this.showHardDeleteModal,
      });
    }
    return DomixiPageViews.renderHomePage({
      t,
      displayName: this.auth.session?.displayName || '',
      sessions,
      treeGame: this.activeTreeGame,
      todayLocalDate,
      renderVoiceRingsSvg,
    });
  }

  renderStudioMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const session = this.auth.session;
    const isIphone = this.viewportMode === 'iphone';

    const sidebarItems = [
      ['home', DOMIXI_UI_IDS.navItemHome, 'nav.home', '⌂'],
      ['recorder', DOMIXI_UI_IDS.navItemRecorder, 'nav.recorder', '●'],
      ['journal', DOMIXI_UI_IDS.navItemJournal, 'nav.journal', '◷'],
      ['garden', DOMIXI_UI_IDS.navItemGarden, 'nav.garden', '✿'],
      ['insight', DOMIXI_UI_IDS.navItemInsight, 'nav.insight', '✦'],
      ['profile', DOMIXI_UI_IDS.navItemProfile, 'nav.profile', '◎'],
    ];

    const bottomItems = [
      ['home', 'nav.homeShort', '⌂', false],
      ['garden', 'nav.gardenShort', '✿', false],
      ['recorder', 'nav.recorderShort', '●', true],
      ['journal', 'nav.journalShort', '◷', false],
      ['insight', 'nav.insightShort', '✦', false],
    ];

    return `
      <main id="${DOMIXI_UI_IDS.screenStudio}" class="${DOMIXI_CSS_CLASSES.screenStudio} ${isIphone ? 'is-compact' : ''}">
        <aside id="${DOMIXI_UI_IDS.navSidebar}" class="${DOMIXI_CSS_CLASSES.navSidebar}" aria-label="Primary Navigation">
          <div class="dmx-nav-sidebar__brand">
            <span id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}" style="font-size:22px;letter-spacing:0.08em;">${t('brand.name')}</span>
            <span class="dmx-nav-sidebar__sub">VOICE GARDEN · v0.3</span>
          </div>
          <nav class="dmx-nav-sidebar__list">
            ${sidebarItems
              .map(
                ([route, id, labelKey, icon]) => `
                  <button type="button" id="${id}" class="${DOMIXI_CSS_CLASSES.navItem} ${this.activeRoute === route ? 'is-active' : ''}" data-nav-route="${route}">
                    <span class="dmx-nav-item__icon">${icon}</span>
                    <span>${t(labelKey)}</span>
                  </button>
                `,
              )
              .join('')}
          </nav>
        </aside>

        <div class="dmx-shell-main">
          <header id="${DOMIXI_UI_IDS.blockTopbar}" class="${DOMIXI_CSS_CLASSES.topbar}">
            <div class="dmx-topbar__group">
              ${isIphone ? `<span class="dmx-topbar__mobile-brand">${t('brand.name')}</span>` : ''}
              <span id="${DOMIXI_UI_IDS.badgeAppMode}" class="${DOMIXI_CSS_CLASSES.modePill} ${this.appMode === 'demo' ? 'is-demo' : 'is-personal'}">
                ${t(this.appMode === 'demo' ? 'mode.demoBadge' : 'mode.personalBadge')}
              </span>
              <span id="${DOMIXI_UI_IDS.badgeSubjectId}" class="${DOMIXI_CSS_CLASSES.subjectPill}">
                ${t('studio.subjectPrefix')} · ${escapeHtml(session?.pseudonymousSubjectId?.slice(0, 14) || 'dmx_preview')}…
              </span>
            </div>
            <div class="dmx-topbar__group">
              <span id="${DOMIXI_UI_IDS.badgeSyncStatus}" class="${DOMIXI_CSS_CLASSES.syncPill}">
                ● ${t(this.syncRepo.pendingCount === 0 ? 'studio.syncSynced' : 'studio.syncQueued')} · ${this.syncRepo.pendingCount}
              </span>
              ${this.langSlider.renderMarkup()}
              <button type="button" id="${DOMIXI_UI_IDS.btnProfileShortcut}" class="${DOMIXI_CSS_CLASSES.btnProfileShortcut}" data-nav-route="profile">
                ${t('nav.profileShort')}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnSignOut}" class="${DOMIXI_CSS_CLASSES.btnGhost}">${t('studio.signOut')}</button>
            </div>
          </header>

          <div class="dmx-page-body">
            ${this.renderActivePageMarkup()}
          </div>
        </div>

        <nav id="${DOMIXI_UI_IDS.navBottom}" class="${DOMIXI_CSS_CLASSES.navBottom}" aria-label="Mobile Navigation">
          ${bottomItems
            .map(
              ([route, labelKey, icon, isCenter]) => `
                <button type="button" class="dmx-nav-bottom__tab ${this.activeRoute === route ? 'is-active' : ''} ${isCenter ? 'is-center-record' : ''}" data-nav-route="${route}">
                  <span class="dmx-nav-bottom__icon">${icon}</span>
                  <span>${t(labelKey)}</span>
                </button>
              `,
            )
            .join('')}
        </nav>
      </main>
    `;
  }

  renderShellMarkup() {
    const body = this.auth.session ? this.renderStudioMarkup() : this.renderAuthMarkup();
    return `
      <div id="${DOMIXI_UI_IDS.appRoot}" class="${DOMIXI_CSS_CLASSES.appShell}">
        <div class="dmx-preview-bar">
          <span>D.O.M.I.X.I Responsive Preview:</span>
          <button type="button" data-viewport="laptop" class="${this.viewportMode === 'laptop' ? 'is-active' : ''}">Laptop (1440px)</button>
          <button type="button" data-viewport="iphone" class="${this.viewportMode === 'iphone' ? 'is-active' : ''}">iPhone (393px)</button>
        </div>
        <div class="dmx-viewport-stage ${this.viewportMode === 'iphone' ? 'is-iphone' : ''}">
          ${body}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.rootEl) return;
    this.rootEl.innerHTML = this.renderShellMarkup();
    this._bindEvents();
  }

  _bindEvents() {
    this.langSlider.bindEvents(this.rootEl);

    this.rootEl.querySelectorAll('[data-viewport]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.viewportMode = btn.getAttribute('data-viewport');
        this.render();
      });
    });

    if (!this.auth.session) {
      this.rootEl.querySelectorAll('[data-auth-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.auth.setMode(btn.getAttribute('data-auth-mode'));
          this.render();
        });
      });

      const nameEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputDisplayName}`);
      const emailEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputEmail}`);
      const passEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputPassword}`);
      const clearLiveError = (field, el) => {
        if (this.auth.invalidField === field) {
          this.auth.clearError(field);
          el?.classList.remove('is-invalid');
          el?.setAttribute('aria-invalid', 'false');
          const alertEl = this.rootEl.querySelector(`#${DOMIXI_UI_IDS.alertAuthFeedback}`);
          if (alertEl) alertEl.textContent = '';
        }
      };
      nameEl?.addEventListener('input', (e) => {
        this.formState.displayName = e.target.value;
        clearLiveError('displayName', nameEl);
      });
      emailEl?.addEventListener('input', (e) => {
        this.formState.email = e.target.value;
        clearLiveError('email', emailEl);
      });
      passEl?.addEventListener('input', (e) => {
        this.formState.password = e.target.value;
        clearLiveError('password', passEl);
      });

      this.rootEl.querySelector('[data-toggle-password]')?.addEventListener('click', () => {
        this.showPassword = !this.showPassword;
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnAuthSwitchMode}`)?.addEventListener('click', () => {
        this.auth.toggleMode();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnDemoEntry}`)?.addEventListener('click', async () => {
        await this.enterDemoMode();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.formAuth}`)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.auth.submit(this.formState);
        if (this.auth.session) {
          this.appMode = 'personal';
          this.activeRoute = 'home';
          this.formState.password = '';
          this.showPassword = false;
          this.pendingTake = null;
          this.latestPayload = null;
          this.latestAdvisory = null;
        }
        this.render();
      });
      return;
    }

    // Navigation
    this.rootEl.querySelectorAll('[data-nav-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._stopAudioPlayback();
        this.activeRoute = btn.getAttribute('data-nav-route');
        this.render();
      });
    });

    const handleSignOut = async () => {
      this._stopAudioPlayback();
      await this.auth.signOut();
      this.formState.password = '';
      this.showPassword = false;
      this.activeRoute = 'home';
      this.render();
    };
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSignOut}`)?.addEventListener('click', handleSignOut);
    this.rootEl.querySelector('[data-profile-signout]')?.addEventListener('click', handleSignOut);

    // Home actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnStartQuest}`)?.addEventListener('click', () => {
      this.activeRoute = 'recorder';
      this.taskId = 'daily_quest_v1';
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRestTodayHome}`)?.addEventListener('click', () => {
      this.activeTreeGame.activateRestToday(getTodayLocalDate());
      this.render();
    });

    // Recorder actions
    this.rootEl.querySelectorAll('[data-task-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.taskId = btn.getAttribute('data-task-id');
        this.render();
      });
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlRecordToggle}`)?.addEventListener('click', async () => {
      if (this.micGateway.isRecording) {
        const stopRes = await this.micGateway.stop();
        if (stopRes.ok) {
          this._stageRawBuffer(stopRes.value);
        } else {
          this.recorderFeedback = this.locale.t(stopRes.failure.messageKey);
        }
      } else {
        const startRes = await this.micGateway.start();
        if (!startRes.ok) {
          this.recorderFeedback = this.locale.t(startRes.failure.messageKey);
        }
      }
      this.render();
    });

    this.rootEl.querySelector('[data-wav-input]')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const arrBuf = await file.arrayBuffer();
      const decoded = WavCodec.decodeWavBuffer(arrBuf);
      if (!decoded.ok) {
        this.recorderFeedback = this.locale.t(decoded.failure.messageKey);
      } else {
        this._stageRawBuffer(new RawPcmBuffer(decoded.value.samples, decoded.value.sampleRateHz));
      }
      this.render();
    });

    this.rootEl.querySelectorAll('[data-demo-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-demo-preset');
        const buf = BrowserMicRecorderGateway.generateSyntheticSample(
          preset === 'noisy'
            ? { fundamentalHz: 158, durationMs: 2600, noiseLevel: 0.14 }
            : { fundamentalHz: 190, durationMs: 3100, noiseLevel: 0.004 },
        );
        this._stageRawBuffer(buf);
        this.render();
      });
    });

    this.rootEl.querySelector('[data-play-preview]')?.addEventListener('click', async () => {
      if (this.pendingTake?.wavBytes) {
        await this._playWavBytes('__preview__', this.pendingTake.wavBytes);
      }
    });

    this.rootEl.querySelectorAll('[data-symptom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-symptom');
        if (this.selfReportTags.includes(code)) {
          this.selfReportTags = this.selfReportTags.filter((c) => c !== code);
        } else {
          this.selfReportTags = [...this.selfReportTags, code];
        }
        this.render();
      });
    });

    this.rootEl.querySelector('[data-local-replay-consent]')?.addEventListener('change', (e) => {
      this.consent.localReplay = Boolean(e.target.checked);
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSaveRecording}`)?.addEventListener('click', async () => {
      this._stopAudioPlayback();
      await this.savePendingTake();
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRerecord}`)?.addEventListener('click', () => {
      this._stopAudioPlayback();
      this.pendingTake = null;
      this.recorderFeedback = '';
      this.render();
    });

    // Journal & A/B Replay actions
    this.rootEl.querySelectorAll('[data-ab-select]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        if (sel.getAttribute('data-ab-select') === 'A') this.selectedAId = e.target.value;
        else this.selectedBId = e.target.value;
        this.render();
      });
    });

    this.rootEl.querySelector('[data-ab-toggle]')?.addEventListener('click', async () => {
      const comparable = this.journalRepo.getComparableSessions(this.appMode, 'daily_quest_v1');
      if (comparable.length < 2) return;
      const aId = this.selectedAId || comparable[0].sessionId;
      const bId = this.selectedBId || comparable[1].sessionId;
      const nextId = this.playingId === aId ? bId : aId;
      const wav = await this.journalRepo.getLocalAudioWav(this.appMode, nextId);
      if (wav) await this._playWavBytes(nextId, wav);
    });

    this.rootEl.querySelectorAll('[data-play-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.getAttribute('data-play-session');
        const wav = await this.journalRepo.getLocalAudioWav(this.appMode, sid);
        if (wav) await this._playWavBytes(sid, wav);
      });
    });

    this.rootEl.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this._stopAudioPlayback();
        await this.journalRepo.deleteSession(this.appMode, btn.getAttribute('data-delete-session'));
        this.render();
      });
    });

    // Garden & Tree Guard actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRestToday}`)?.addEventListener('click', () => {
      this.activeTreeGame.activateRestToday(getTodayLocalDate());
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.inputTreeName}`)?.addEventListener('change', (e) => {
      this.activeTreeGame.renameTree(e.target.value);
      this.render();
    });

    // Insight actions
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlTechMetricsToggle}`)?.addEventListener('click', () => {
      this.techExpanded = !this.techExpanded;
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRunScreening}`)?.addEventListener('click', async () => {
      const targetPayload = this.latestPayload || this.journalRepo.listSessions(this.appMode)[0]?.payload;
      if (!targetPayload) return;
      this.latestAdvisory = await this.screeningGateway.screen(targetPayload, this.auth.session.bearerToken);
      this.render();
    });

    // Profile & Privacy actions
    this.rootEl.querySelectorAll('[data-app-mode]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this._stopAudioPlayback();
        this.appMode = btn.getAttribute('data-app-mode');
        this.pendingTake = null;
        if (this.appMode === 'demo') await this.ensureDemoSeeded();
        this.render();
      });
    });

    this.rootEl.querySelectorAll('[data-consent-key]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const key = cb.getAttribute('data-consent-key');
        this.consent[key] = Boolean(e.target.checked);
      });
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlOfflineSim}`)?.addEventListener('click', () => {
      this.isOfflineSim = !this.isOfflineSim;
      this.render();
    });
    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnFlushSync}`)?.addEventListener('click', async () => {
      this.isOfflineSim = false;
      await this.syncRepo.flushOfflineQueue();
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnExportData}`)?.addEventListener('click', () => {
      const bundle = this.journalRepo.exportBundle(
        this.appMode,
        this.auth.session.pseudonymousSubjectId,
        this.activeTreeGame.progress,
      );
      if (typeof Blob !== 'undefined' && typeof document !== 'undefined') {
        try {
          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `domixi_journal_${this.appMode}_${getTodayLocalDate()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        } catch (_) {}
      }
      this.exportNotice = this.locale.t('profile.exportedNotice');
      this.render();
    });

    this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnHardDelete}`)?.addEventListener('click', () => {
      this.showHardDeleteModal = true;
      this.render();
    });
    this.rootEl.querySelector('[data-cancel-delete]')?.addEventListener('click', () => {
      this.showHardDeleteModal = false;
      this.render();
    });
    this.rootEl.querySelector('[data-confirm-delete]')?.addEventListener('click', async () => {
      this._stopAudioPlayback();
      await this.journalRepo.hardDeleteAll(this.appMode);
      this.activeTreeGame.reset();
      this.pendingTake = null;
      this.latestPayload = null;
      this.latestAdvisory = null;
      this.latestStudyResult = null;
      this.studySummary = null;
      this.showHardDeleteModal = false;
      this.render();
    });
  }
}

export function mountDomixiWebApp() {
  if (typeof document === 'undefined') return null;
  const root = document.getElementById('app');
  if (!root) return null;
  const app = new DomixiWebApp({
    rootEl: root,
    storage: typeof window !== 'undefined' ? window.localStorage : null,
  });
  app.render();
  return app;
}
