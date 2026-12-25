import { DOMIXI_CSS_CLASSES, DOMIXI_UI_IDS } from '../core/ui_ids.mjs';
import { LocaleController } from '../localization/translations.mjs';
import { AuthController } from '../auth/auth_domain.mjs';
import {
  CaptureAndExtractVoiceUseCase,
  OfflineVoiceSyncRepository,
  SyntheticWebRecorderGateway,
  WebDspEdgeFeatureExtractor,
} from '../voice/edge_audio_pipeline.mjs';
import { MinigameRegistry, TREE_STAGES, TreeStreakGame } from '../minigame/tree_streak_engine.mjs';
import { LocalAndApiScreeningGateway } from '../screening/health_screening_service.mjs';
import { DomixiLanguageSliderComponent } from './language_slider.mjs';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderVoiceRingsSvg(compact = false) {
  const size = compact ? 300 : 540;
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

export class DomixiWebApp {
  constructor({ rootEl = null, storage = null } = {}) {
    this.rootEl = rootEl;
    this.locale = new LocaleController(undefined, storage);
    this.auth = new AuthController();
    this.syncRepo = new OfflineVoiceSyncRepository();
    this.treeGame = new TreeStreakGame(0);
    this.minigameRegistry = new MinigameRegistry();
    this.minigameRegistry.register(this.treeGame);
    this.captureUseCase = new CaptureAndExtractVoiceUseCase({
      recorder: new SyntheticWebRecorderGateway(),
      extractor: new WebDspEdgeFeatureExtractor(),
      syncRepository: this.syncRepo,
      minigameRegistry: this.minigameRegistry,
    });
    this.screeningGateway = new LocalAndApiScreeningGateway();
    this.langSlider = new DomixiLanguageSliderComponent(this.locale);

    this.viewportMode = 'laptop'; // 'laptop' | 'iphone'
    this.latestPayload = null;
    this.latestAdvisory = null;
    this.bufferWiped = false;
    this.formState = { displayName: '', email: '', password: '' };

    this.locale.subscribe(() => this.render());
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
              <input id="${DOMIXI_UI_IDS.inputDisplayName}" class="${DOMIXI_CSS_CLASSES.input}" type="text" placeholder="${t('auth.displayNamePlaceholder')}" value="${escapeHtml(this.formState.displayName)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldEmail}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputEmail}">${t('auth.emailLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputEmail}" class="${DOMIXI_CSS_CLASSES.input}" type="email" placeholder="${t('auth.emailPlaceholder')}" value="${escapeHtml(this.formState.email)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.fieldPassword}" class="${DOMIXI_CSS_CLASSES.inputGroup}">
              <label for="${DOMIXI_UI_IDS.inputPassword}">${t('auth.passwordLabel')}</label>
              <input id="${DOMIXI_UI_IDS.inputPassword}" class="${DOMIXI_CSS_CLASSES.input}" type="password" placeholder="${t('auth.passwordPlaceholder')}" value="${escapeHtml(this.formState.password)}" />
            </div>

            <div id="${DOMIXI_UI_IDS.alertAuthFeedback}" class="${DOMIXI_CSS_CLASSES.statusBanner}" role="alert">${errText}</div>

            <button type="submit" id="${DOMIXI_UI_IDS.btnAuthSubmit}" class="${DOMIXI_CSS_CLASSES.btnPrimary}">${t(isSignUp ? 'auth.submitSignUp' : 'auth.submitSignIn')}</button>

            <button type="button" id="${DOMIXI_UI_IDS.btnAuthSwitchMode}" class="${DOMIXI_CSS_CLASSES.btnLink}">
              ${t(isSignUp ? 'auth.switchToSignIn' : 'auth.switchToSignUp')}
            </button>

            <div id="${DOMIXI_UI_IDS.badgeEdgePrivacy}" class="${DOMIXI_CSS_CLASSES.privacyBadge}">
              ● ${t('privacy.edgeBadge')}
            </div>
          </form>
        </section>
      </main>
    `;
  }

  renderStudioMarkup() {
    const t = (k) => escapeHtml(this.locale.t(k));
    const session = this.auth.session;
    const p = this.latestPayload;
    const progress = this.treeGame.progress;
    const reachedIdx = TREE_STAGES.findIndex((s) => s.key === progress.stageKey);

    const stagesHtml = TREE_STAGES.map(
      (s, i) => `
        <div class="dmx-tree-stage__step ${i <= reachedIdx ? 'is-reached' : ''}">
          <span class="dmx-tree-stage__dot"></span>
          <span>${t(`garden.${s.key}`)}</span>
        </div>
      `,
    ).join('');

    const syncRows = this.syncRepo.entries
      .map(
        (e) => `
          <div class="dmx-sync-row">
            <code>${escapeHtml(e.payload.idempotencyKey.slice(0, 18))}…</code>
            <span>${t(e.status === 'synced' ? 'studio.syncStatusSynced' : 'studio.syncStatusQueued')}</span>
          </div>
        `,
      )
      .join('');

    return `
      <main id="${DOMIXI_UI_IDS.screenStudio}" class="${DOMIXI_CSS_CLASSES.screenStudio}">
        <header id="${DOMIXI_UI_IDS.blockTopbar}" class="${DOMIXI_CSS_CLASSES.topbar}">
          <div class="dmx-topbar__group">
            <span id="${DOMIXI_UI_IDS.brandWordmark}" class="${DOMIXI_CSS_CLASSES.heroWordmark}" style="font-size:24px;color:var(--dmx-color-brand-burgundy);">${t('brand.name')}</span>
            <span id="${DOMIXI_UI_IDS.badgeSubjectId}" class="${DOMIXI_CSS_CLASSES.subjectPill}">
              ${t('studio.subjectPrefix')} · ${escapeHtml(session?.pseudonymousSubjectId?.slice(0, 14) || 'dmx_preview')}…
            </span>
          </div>
          <div class="dmx-topbar__group">
            <span id="${DOMIXI_UI_IDS.badgeSyncStatus}" class="${DOMIXI_CSS_CLASSES.syncPill}">
              ● ${t(this.syncRepo.pendingCount === 0 ? 'studio.syncSynced' : 'studio.syncQueued')} · ${this.syncRepo.pendingCount}
            </span>
            ${this.langSlider.renderMarkup()}
            <button type="button" id="${DOMIXI_UI_IDS.btnSignOut}" class="${DOMIXI_CSS_CLASSES.btnGhost}">${t('studio.signOut')}</button>
          </div>
        </header>

        <div class="dmx-studio-grid">
          <section id="${DOMIXI_UI_IDS.blockVoiceRecorder}" class="${DOMIXI_CSS_CLASSES.cardRecorder}">
            <h2 style="margin:0;font-size:20px;">${t('studio.recorderTitle')}</h2>
            <p style="margin:0;font-size:13px;color:var(--dmx-color-text-on-dark-muted);">${t('studio.recorderHint')}</p>
            <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}" style="position:relative;height:220px;">
              ${renderVoiceRingsSvg(true)}
            </div>
            <div id="${DOMIXI_UI_IDS.meterAudioMetrics}" class="${DOMIXI_CSS_CLASSES.audioMetrics}">
              <div class="dmx-audio-metrics__cell">
                <div style="font-size:10px;opacity:0.8;">${t('studio.metricDuration')}</div>
                <div style="font-size:18px;font-weight:700;">${p ? `${(p.audioMetrics.durationMs / 1000).toFixed(1)}s` : '0.0s'}</div>
              </div>
              <div class="dmx-audio-metrics__cell">
                <div style="font-size:10px;opacity:0.8;">${t('studio.metricSnr')}</div>
                <div style="font-size:18px;font-weight:700;">${p ? `${p.audioMetrics.snrDb} dB` : '-- dB'}</div>
              </div>
            </div>
            <button type="button" id="${DOMIXI_UI_IDS.ctrlRecordToggle}" class="${DOMIXI_CSS_CLASSES.btnRecord}">${t('studio.recordStart')}</button>
            <div id="${DOMIXI_UI_IDS.badgeBufferHygiene}" class="${DOMIXI_CSS_CLASSES.hygienePill}">
              ● ${t(this.bufferWiped ? 'studio.bufferWiped' : 'studio.bufferIdle')}
            </div>
          </section>

          <div class="dmx-studio-right">
            <section id="${DOMIXI_UI_IDS.blockEdgeFeatures}" class="${DOMIXI_CSS_CLASSES.cardFeatures}">
              <h3 style="margin:0;font-size:16px;">${t('studio.featuresTitle')}</h3>
              <div id="${DOMIXI_UI_IDS.listFeatureMetrics}" class="${DOMIXI_CSS_CLASSES.featureGrid}">
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featPitch')}</div><strong>${p ? `${p.features.pitchF0Hz} Hz` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featJitter')}</div><strong>${p ? `${p.features.jitterPercent} %` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featShimmer')}</div><strong>${p ? `${p.features.shimmerPercent} %` : '--'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featMfcc')}</div><strong>${p ? `${p.features.mfccMean.length}-dim` : '13-dim'}</strong></div>
                <div class="dmx-feature-tile"><div style="font-size:11px;color:var(--dmx-color-text-muted);">${t('studio.featSnr')}</div><strong>${p ? `${p.audioMetrics.snrDb} dB` : '--'}</strong></div>
              </div>
            </section>

            <div class="dmx-studio-mid-row">
              <section id="${DOMIXI_UI_IDS.blockAiScreening}" class="${DOMIXI_CSS_CLASSES.cardScreening}">
                <h3 style="margin:0 0 8px 0;font-size:16px;">${t('studio.screeningTitle')}</h3>
                <div style="font-size:15px;font-weight:700;">
                  ${this.latestAdvisory ? t(this.latestAdvisory.signalCode) : t('studio.screeningPlaceholder')}
                </div>
                <div id="${DOMIXI_UI_IDS.badgeNonDiagnostic}" class="${DOMIXI_CSS_CLASSES.advisoryDisclaimer}">
                  ${t('studio.screeningDisclaimer')}
                </div>
                <button type="button" id="${DOMIXI_UI_IDS.btnRunScreening}" class="${DOMIXI_CSS_CLASSES.btnSecondary}">${t('studio.runScreening')}</button>
              </section>

              <section id="${DOMIXI_UI_IDS.blockTreeMinigame}" class="${DOMIXI_CSS_CLASSES.cardGarden}">
                <h3 style="margin:0;font-size:16px;">${t('studio.gardenTitle')}</h3>
                <div id="${DOMIXI_UI_IDS.visualTreeStage}" class="${DOMIXI_CSS_CLASSES.treeStage}">
                  ${stagesHtml}
                </div>
                <div id="${DOMIXI_UI_IDS.metricStreakCount}" class="${DOMIXI_CSS_CLASSES.streakCounter}">
                  ${progress.streakDays} <span style="font-size:14px;font-weight:600;">${t('studio.streakLabel')}</span>
                </div>
              </section>
            </div>

            <section id="${DOMIXI_UI_IDS.blockSyncQueue}" class="${DOMIXI_CSS_CLASSES.cardSyncQueue}">
              <h3 style="margin:0;font-size:16px;">${t('studio.syncQueueTitle')}</h3>
              <div id="${DOMIXI_UI_IDS.listSyncItems}" class="${DOMIXI_CSS_CLASSES.syncList}">
                ${syncRows || '<div class="dmx-sync-row"><span>schemaVersion: 1.0.0 · rawAudio: 0 bytes</span><span>Ready</span></div>'}
              </div>
            </section>
          </div>
        </div>
      </main>
    `;
  }

  renderShellMarkup() {
    const body = this.auth.session ? this.renderStudioMarkup() : this.renderAuthMarkup();
    return `
      <div id="${DOMIXI_UI_IDS.appRoot}" class="${DOMIXI_CSS_CLASSES.appShell}">
        <div class="dmx-preview-bar">
          <span>DOMIXI Responsive Preview:</span>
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
      nameEl?.addEventListener('input', (e) => { this.formState.displayName = e.target.value; });
      emailEl?.addEventListener('input', (e) => { this.formState.email = e.target.value; });
      passEl?.addEventListener('input', (e) => { this.formState.password = e.target.value; });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnAuthSwitchMode}`)?.addEventListener('click', () => {
        this.auth.toggleMode();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.formAuth}`)?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.auth.submit(this.formState);
        this.render();
      });
    } else {
      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnSignOut}`)?.addEventListener('click', async () => {
        await this.auth.signOut();
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.ctrlRecordToggle}`)?.addEventListener('click', async () => {
        const key = (typeof crypto !== 'undefined' && crypto.randomUUID)
          ? crypto.randomUUID()
          : `00000000-0000-4000-8000-${String(Date.now()).slice(-12)}`;
        const res = await this.captureUseCase.execute({
          idempotencyKey: key,
          pseudonymousSubjectId: this.auth.session.pseudonymousSubjectId,
          platform: 'web',
        });
        if (res.ok) {
          this.latestPayload = res.value.payload;
          this.bufferWiped = res.value.bufferRef.isWiped;
          this.latestAdvisory = await this.screeningGateway.screen(
            this.latestPayload,
            this.auth.session.bearerToken,
          );
        }
        this.render();
      });

      this.rootEl.querySelector(`#${DOMIXI_UI_IDS.btnRunScreening}`)?.addEventListener('click', async () => {
        if (!this.latestPayload) return;
        this.latestAdvisory = await this.screeningGateway.screen(
          this.latestPayload,
          this.auth.session.bearerToken,
        );
        this.render();
      });
    }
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
