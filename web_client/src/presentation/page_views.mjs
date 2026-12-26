import { DOMIXI_CSS_CLASSES, DOMIXI_UI_IDS } from '../core/ui_ids.mjs';
import { TREE_STAGES } from '../minigame/tree_streak_engine.mjs';
import { renderBotanicalTreeSvg } from './botanical_tree_svg.mjs';
import { renderWaveformSvg } from './waveform_svg.mjs';

function escHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class DomixiPageViews {
  static renderHomePage({ t, displayName = '', sessions, treeGame, todayLocalDate, renderVoiceRingsSvg }) {
    const progress = treeGame.progress;
    const guardedToday = treeGame.isGuardedDate(todayLocalDate);
    const recent = sessions.slice(0, 3);
    const greetingTitle = displayName
      ? `${t('home.greetingPrefix')} ${displayName} · Daily Voice Quest`
      : t('home.title');

    const recentHtml = recent.length
      ? recent
          .map(
            (s) => `
              <div class="dmx-recent-row">
                <div>
                  <strong>${escHtml(s.localDate)}</strong> ·
                  <span>${escHtml(s.taskId === 'voice_postcard_v1' ? t('recorder.taskPostcard') : t('recorder.taskQuest'))}</span>
                  ${s.isDemo ? '<span class="dmx-demo-chip">DEMO</span>' : ''}
                </div>
                <div class="dmx-recent-row__meta">
                  <span>${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</span>
                  <span class="dmx-qc-pill dmx-qc-pill--${escHtml(s.qcStatus)}">${escHtml(t(`guard.${s.qcStatus}`))}</span>
                </div>
              </div>
            `,
          )
          .join('')
      : `<div class="dmx-empty-state">${escHtml(t('home.recentEmpty'))}</div>`;

    return `
      <div id="${DOMIXI_UI_IDS.pageHome}" class="${DOMIXI_CSS_CLASSES.pageHome}">
        <div class="dmx-page-header">
          <h2>${escHtml(greetingTitle)}</h2>
          <p>${escHtml(t('home.subtitle'))}</p>
        </div>

        <div class="dmx-home-grid">
          <section id="${DOMIXI_UI_IDS.blockDailyQuest}" class="${DOMIXI_CSS_CLASSES.cardQuest}">
            <div class="dmx-card-quest__rings">${renderVoiceRingsSvg(true)}</div>
            <div class="dmx-card-quest__body">
              <div class="dmx-card-quest__eyebrow">${escHtml(t('home.questTitle'))}</div>
              <p class="dmx-card-quest__prompt">${escHtml(t('recorder.questPrompt'))}</p>
              <div class="dmx-card-quest__actions">
                <button type="button" id="${DOMIXI_UI_IDS.btnStartQuest}" class="${DOMIXI_CSS_CLASSES.btnQuestCta}">
                  ${escHtml(t('home.startQuestCta'))}
                </button>
                <button type="button" id="${DOMIXI_UI_IDS.btnRestTodayHome}" class="${DOMIXI_CSS_CLASSES.btnRest}">
                  ${escHtml(guardedToday ? t('garden.restedBadge') : t('garden.restToday'))}
                </button>
              </div>
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockHomeGardenPreview}" class="${DOMIXI_CSS_CLASSES.cardGardenMini}">
            <div class="dmx-card-garden-mini__head">
              <strong>${escHtml(treeGame.treeName)}</strong>
              <span class="dmx-shield-pill">🛡 ${treeGame.guardShields}/3</span>
            </div>
            <div class="dmx-card-garden-mini__art">
              ${renderBotanicalTreeSvg({ stageKey: progress.stageKey, guarded: guardedToday, size: 132 })}
            </div>
            <div class="dmx-card-garden-mini__foot">
              <strong>${progress.streakDays} ${escHtml(t('studio.streakLabel'))}</strong>
              <span>${escHtml(t(`garden.${progress.stageKey}`))}</span>
            </div>
          </section>
        </div>

        <section id="${DOMIXI_UI_IDS.blockHomeRecent}" class="${DOMIXI_CSS_CLASSES.cardRecent}">
          <h3>${escHtml(t('home.recentTitle'))}</h3>
          <div class="dmx-recent-list">${recentHtml}</div>
        </section>
      </div>
    `;
  }

  static renderRecorderPage({
    t,
    taskId,
    isMicRecording,
    pendingTake,
    latestPayload,
    bufferWiped,
    localReplayConsent,
    selfReportTags,
    recorderFeedback,
    playingId,
    playbackProgress,
    renderVoiceRingsSvg,
  }) {
    const guard = pendingTake?.guard ?? null;
    const guardStatus = guard ? guard.status : 'idle';
    const guardSummary = guard ? t(guard.summaryKey) : t('guard.summaryIdle');
    const hasDyspnea = selfReportTags.includes('dyspnea');
    const isPlayingPreview = playingId === '__preview__';
    const canSave = Boolean(pendingTake && guard && guard.status !== 'blocked');

    const symptoms = [
      ['hoarseness', 'symptom.hoarseness'],
      ['sore_throat', 'symptom.soreThroat'],
      ['fatigue', 'symptom.fatigue'],
      ['dyspnea', 'symptom.dyspnea'],
    ];

    return `
      <div id="${DOMIXI_UI_IDS.pageRecorder}" class="${DOMIXI_CSS_CLASSES.pageRecorder}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('recorder.pageTitle'))}</h2>
          <p>${escHtml(t('recorder.pageSubtitle'))}</p>
        </div>

        <div class="dmx-recorder-grid">
          <section id="${DOMIXI_UI_IDS.blockVoiceRecorder}" class="${DOMIXI_CSS_CLASSES.cardRecorder}">
            <div id="${DOMIXI_UI_IDS.ctrlTaskTabs}" class="${DOMIXI_CSS_CLASSES.taskTabs}" role="tablist">
              <button type="button" class="dmx-task-tabs__btn ${taskId === 'daily_quest_v1' ? 'is-active' : ''}" data-task-id="daily_quest_v1">
                ${escHtml(t('recorder.taskQuest'))}
              </button>
              <button type="button" class="dmx-task-tabs__btn ${taskId === 'voice_postcard_v1' ? 'is-active' : ''}" data-task-id="voice_postcard_v1">
                ${escHtml(t('recorder.taskPostcard'))}
              </button>
            </div>

            <div id="${DOMIXI_UI_IDS.blockReadingPrompt}" class="${DOMIXI_CSS_CLASSES.readingPrompt}">
              ${escHtml(taskId === 'voice_postcard_v1' ? t('recorder.postcardPrompt') : t('recorder.questPrompt'))}
            </div>

            <div id="${DOMIXI_UI_IDS.blockVoiceRings}" class="${DOMIXI_CSS_CLASSES.voiceRings}" style="position:relative;height:180px;">
              ${renderVoiceRingsSvg(true)}
            </div>

            <div id="${DOMIXI_UI_IDS.meterAudioMetrics}" class="${DOMIXI_CSS_CLASSES.audioMetrics}">
              <div class="dmx-audio-metrics__cell">
                <div class="dmx-mini-label">${escHtml(t('studio.metricDuration'))}</div>
                <div class="dmx-mini-val">${guard ? `${(guard.durationMs / 1000).toFixed(1)}s` : latestPayload ? `${(latestPayload.audioMetrics.durationMs / 1000).toFixed(1)}s` : '0.0s'}</div>
              </div>
              <div class="dmx-audio-metrics__cell">
                <div class="dmx-mini-label">${escHtml(t('studio.metricSnr'))}</div>
                <div class="dmx-mini-val">${guard ? `${guard.snrDb} dB` : latestPayload ? `${latestPayload.audioMetrics.snrDb} dB` : '-- dB'}</div>
              </div>
            </div>

            <div class="dmx-recorder-controls">
              <button type="button" id="${DOMIXI_UI_IDS.ctrlRecordToggle}" class="${DOMIXI_CSS_CLASSES.btnRecord}">
                ${escHtml(isMicRecording ? t('recorder.micStop') : t('recorder.micStart'))}
              </button>
              <div class="dmx-recorder-secondary-row">
                <label id="${DOMIXI_UI_IDS.ctrlWavUpload}" class="${DOMIXI_CSS_CLASSES.btnWavUpload}">
                  ${escHtml(t('recorder.uploadWav'))}
                  <input type="file" accept=".wav,audio/wav" data-wav-input hidden />
                </label>
                <button type="button" id="${DOMIXI_UI_IDS.btnDemoCapture}" class="${DOMIXI_CSS_CLASSES.btnDemoCapture}" data-demo-preset="clean">
                  ${escHtml(t('recorder.demoSample'))}
                </button>
                <button type="button" class="${DOMIXI_CSS_CLASSES.btnDemoCapture}" data-demo-preset="noisy">
                  ${escHtml(t('recorder.demoNoisy'))}
                </button>
              </div>
            </div>

            ${recorderFeedback ? `<div class="dmx-recorder-feedback">${escHtml(recorderFeedback)}</div>` : ''}

            <div id="${DOMIXI_UI_IDS.badgeBufferHygiene}" class="${DOMIXI_CSS_CLASSES.hygienePill}">
              ● ${escHtml(bufferWiped ? t('studio.bufferWiped') : t('studio.bufferIdle'))}
            </div>
          </section>

          <div class="dmx-recorder-right">
            <section id="${DOMIXI_UI_IDS.blockAudioGuard}" class="${DOMIXI_CSS_CLASSES.cardAudioGuard}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('guard.title'))}</h3>
                <span class="dmx-qc-pill dmx-qc-pill--${escHtml(guardStatus)}">${escHtml(t(`guard.${guardStatus}`))}</span>
              </div>
              <div class="dmx-guard-grid">
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.duration'))}</span>
                  <strong>${guard ? `${(guard.durationMs / 1000).toFixed(1)}s` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.snr'))}</span>
                  <strong>${guard ? `${guard.snrDb} dB` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.clipping'))}</span>
                  <strong>${guard ? `${guard.clippingPercent}%` : '--'}</strong>
                </div>
                <div class="dmx-guard-cell">
                  <span>${escHtml(t('guard.silence'))}</span>
                  <strong>${guard ? escHtml(guard.checks.silenceOk ? t('guard.ok') : t('guard.fail')) : '--'}</strong>
                </div>
              </div>
              <p class="dmx-card-note">${escHtml(guardSummary)}</p>
            </section>

            <section id="${DOMIXI_UI_IDS.blockInstantReplay}" class="${DOMIXI_CSS_CLASSES.cardReplay}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('recorder.replayTitle'))}</h3>
                ${
                  pendingTake
                    ? `<button type="button" class="dmx-btn-mini" data-play-preview>${escHtml(isPlayingPreview ? t('recorder.pause') : t('recorder.play'))}</button>`
                    : ''
                }
              </div>
              ${
                pendingTake
                  ? `<div class="dmx-waveform-box">${renderWaveformSvg({ peaks: guard.waveformPeaks, progress: isPlayingPreview ? playbackProgress : 0, accent: 'burgundy' })}</div>`
                  : `<p class="dmx-card-note">${escHtml(t('recorder.replayEmpty'))}</p>`
              }
            </section>

            <section class="dmx-card-surface">
              <h3>${escHtml(t('recorder.selfReportTitle'))}</h3>
              <div id="${DOMIXI_UI_IDS.ctrlSelfReport}" class="${DOMIXI_CSS_CLASSES.selfReportChips}">
                ${symptoms
                  .map(
                    ([code, key]) => `
                      <button type="button" class="dmx-chip ${selfReportTags.includes(code) ? 'is-selected' : ''}" data-symptom="${code}">
                        ${escHtml(t(key))}
                      </button>
                    `,
                  )
                  .join('')}
              </div>

              <div id="${DOMIXI_UI_IDS.alertEmergencySafety}" class="${DOMIXI_CSS_CLASSES.emergencyCallout} ${hasDyspnea ? '' : 'is-hidden'}" role="alert">
                ⚠ ${escHtml(t('safety.emergencyDyspnea'))}
              </div>

              <label id="${DOMIXI_UI_IDS.ctrlLocalReplayConsent}" class="${DOMIXI_CSS_CLASSES.consentCheck}">
                <input type="checkbox" data-local-replay-consent ${localReplayConsent ? 'checked' : ''} />
                <span>${escHtml(t('recorder.localReplayConsent'))}</span>
              </label>

              <div class="dmx-save-actions">
                <button type="button" id="${DOMIXI_UI_IDS.btnSaveRecording}" class="${DOMIXI_CSS_CLASSES.btnSaveTake}" ${canSave ? '' : 'disabled'}>
                  ${escHtml(t('recorder.saveAndGrow'))}
                </button>
                <button type="button" id="${DOMIXI_UI_IDS.btnRerecord}" class="${DOMIXI_CSS_CLASSES.btnRerecord}" ${pendingTake ? '' : 'disabled'}>
                  ${escHtml(t('recorder.rerecord'))}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  static renderJournalPage({ t, sessions, comparableSessions, selectedAId, selectedBId, treeGame, todayLocalDate, playingId, playbackProgress }) {
    const baseMs = Date.parse(`${todayLocalDate}T00:00:00.000Z`);
    const recordedSet = new Set(sessions.map((s) => s.localDate));
    const calCells = [];
    for (let i = 13; i >= 0; i--) {
      const dateStr = new Date(baseMs - i * 86400000).toISOString().slice(0, 10);
      const dayNum = dateStr.slice(8, 10);
      const isRec = recordedSet.has(dateStr);
      const isGuard = treeGame.isGuardedDate(dateStr);
      const cls = isRec ? 'is-recorded' : isGuard ? 'is-guarded' : 'is-empty';
      calCells.push(`
        <div class="dmx-cal-cell ${cls}" title="${dateStr}">
          <span class="dmx-cal-cell__day">${dayNum}</span>
          <span class="dmx-cal-cell__dot">${isRec ? '●' : isGuard ? '🛡' : '○'}</span>
        </div>
      `);
    }

    const sessionA = comparableSessions.find((s) => s.sessionId === selectedAId) || comparableSessions[0] || null;
    const sessionB =
      comparableSessions.find((s) => s.sessionId === selectedBId && s.sessionId !== sessionA?.sessionId) ||
      comparableSessions[1] ||
      null;

    const abContent =
      sessionA && sessionB
        ? `
          <div class="dmx-ab-selectors">
            <label>
              <span>${escHtml(t('journal.selectA'))}</span>
              <select data-ab-select="A">
                ${comparableSessions
                  .map(
                    (s) =>
                      `<option value="${escHtml(s.sessionId)}" ${s.sessionId === sessionA.sessionId ? 'selected' : ''}>${escHtml(s.localDate)} · ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</option>`,
                  )
                  .join('')}
              </select>
            </label>
            <label>
              <span>${escHtml(t('journal.selectB'))}</span>
              <select data-ab-select="B">
                ${comparableSessions
                  .map(
                    (s) =>
                      `<option value="${escHtml(s.sessionId)}" ${s.sessionId === sessionB.sessionId ? 'selected' : ''}>${escHtml(s.localDate)} · ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB</option>`,
                  )
                  .join('')}
              </select>
            </label>
          </div>
          <div class="dmx-ab-tracks">
            <div class="dmx-ab-track">
              <div class="dmx-ab-track__head">
                <strong>A · ${escHtml(sessionA.localDate)}</strong>
                <button type="button" class="dmx-btn-mini" data-play-session="${escHtml(sessionA.sessionId)}">
                  ${escHtml(playingId === sessionA.sessionId ? t('recorder.pause') : t('journal.playA'))}
                </button>
              </div>
              ${renderWaveformSvg({ peaks: sessionA.waveformPeaks, progress: playingId === sessionA.sessionId ? playbackProgress : 0, accent: 'burgundy' })}
            </div>
            <div class="dmx-ab-track">
              <div class="dmx-ab-track__head">
                <strong>B · ${escHtml(sessionB.localDate)}</strong>
                <button type="button" class="dmx-btn-mini" data-play-session="${escHtml(sessionB.sessionId)}">
                  ${escHtml(playingId === sessionB.sessionId ? t('recorder.pause') : t('journal.playB'))}
                </button>
              </div>
              ${renderWaveformSvg({ peaks: sessionB.waveformPeaks, progress: playingId === sessionB.sessionId ? playbackProgress : 0, accent: 'sage' })}
            </div>
          </div>
          <div class="dmx-ab-footer">
            <span>Δ Duration: ${((sessionB.durationMs - sessionA.durationMs) / 1000).toFixed(1)}s · Δ SNR: ${(sessionB.snrDb - sessionA.snrDb).toFixed(1)} dB</span>
            <button type="button" class="dmx-btn-mini" data-ab-toggle>${escHtml(t('journal.toggleAB'))}</button>
          </div>
        `
        : `<div class="dmx-empty-state">${escHtml(t('journal.abNeedTwo'))}</div>`;

    const listHtml = sessions.length
      ? sessions
          .map((s) => {
            const isPlaying = playingId === s.sessionId;
            return `
              <article class="dmx-journal-item">
                <div class="dmx-journal-item__info">
                  <div>
                    <strong>${escHtml(s.localDate)}</strong>
                    <span class="dmx-task-badge">${escHtml(s.taskId === 'voice_postcard_v1' ? t('recorder.taskPostcard') : t('recorder.taskQuest'))}</span>
                    ${s.isDemo ? '<span class="dmx-demo-chip">DEMO</span>' : ''}
                    <span class="dmx-qc-pill dmx-qc-pill--${escHtml(s.qcStatus)}">${escHtml(t(`guard.${s.qcStatus}`))}</span>
                  </div>
                  <div class="dmx-journal-item__meta">
                    ${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB
                    ${(s.selfReportTags || []).length ? ` · ${s.selfReportTags.map((tag) => escHtml(t(`symptom.${tag === 'sore_throat' ? 'soreThroat' : tag}`))).join(', ')}` : ''}
                  </div>
                </div>
                <div class="dmx-journal-item__actions">
                  ${
                    s.hasLocalAudio
                      ? `<button type="button" class="dmx-btn-mini" data-play-session="${escHtml(s.sessionId)}">${escHtml(isPlaying ? t('recorder.pause') : t('recorder.play'))}</button>`
                      : `<span class="dmx-mini-muted">${escHtml(t('journal.noLocalAudio'))}</span>`
                  }
                  <button type="button" class="dmx-btn-danger-ghost" data-delete-session="${escHtml(s.sessionId)}">${escHtml(t('journal.deleteItem'))}</button>
                </div>
              </article>
            `;
          })
          .join('')
      : `<div class="dmx-empty-state"><strong>${escHtml(t('journal.emptyTitle'))}</strong><p>${escHtml(t('journal.emptyDesc'))}</p></div>`;

    return `
      <div id="${DOMIXI_UI_IDS.pageJournal}" class="${DOMIXI_CSS_CLASSES.pageJournal}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('journal.title'))}</h2>
          <p>${escHtml(t('journal.subtitle'))}</p>
        </div>

        <section id="${DOMIXI_UI_IDS.blockJournalCalendar}" class="${DOMIXI_CSS_CLASSES.cardCalendar}">
          <div class="dmx-card-head">
            <h3>${escHtml(t('journal.calendarTitle'))}</h3>
            <div class="dmx-cal-legend">
              <span>● ${escHtml(t('journal.legendRecorded'))}</span>
              <span>🛡 ${escHtml(t('journal.legendGuarded'))}</span>
              <span>○ ${escHtml(t('journal.legendEmpty'))}</span>
            </div>
          </div>
          <div class="dmx-cal-strip">${calCells.join('')}</div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockAbPlayer}" class="${DOMIXI_CSS_CLASSES.cardAbPlayer}">
          <h3>${escHtml(t('journal.abTitle'))}</h3>
          ${abContent}
        </section>

        <section class="dmx-card-surface">
          <h3>${escHtml(t('home.recentTitle'))}</h3>
          <div id="${DOMIXI_UI_IDS.listJournalSessions}" class="${DOMIXI_CSS_CLASSES.journalList}">
            ${listHtml}
          </div>
        </section>
      </div>
    `;
  }

  static renderGardenPage({ t, treeGame, todayLocalDate }) {
    const progress = treeGame.progress;
    const guardedToday = treeGame.isGuardedDate(todayLocalDate);
    const reachedIdx = TREE_STAGES.findIndex((s) => s.key === progress.stageKey);
    const recap = treeGame.getWeeklyRecap(todayLocalDate);

    const stagesHtml = TREE_STAGES.map(
      (s, i) => `
        <div class="dmx-tree-stage__step ${i <= reachedIdx ? 'is-reached' : ''}">
          <span class="dmx-tree-stage__dot"></span>
          <span>${escHtml(t(`garden.${s.key}`))}</span>
        </div>
      `,
    ).join('');

    return `
      <div id="${DOMIXI_UI_IDS.pageGarden}" class="${DOMIXI_CSS_CLASSES.pageGarden}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('garden.pageTitle'))}</h2>
          <p>${escHtml(t('garden.pageSubtitle'))}</p>
        </div>

        <div class="dmx-garden-grid">
          <section id="${DOMIXI_UI_IDS.blockTreeMinigame}" class="${DOMIXI_CSS_CLASSES.cardGarden}">
            <div class="dmx-card-head">
              <h3>${escHtml(treeGame.treeName)}</h3>
              <span class="dmx-shield-pill">🛡 ${treeGame.guardShields}/3</span>
            </div>

            <div id="${DOMIXI_UI_IDS.visualBotanicalTree}" class="${DOMIXI_CSS_CLASSES.botanicalTree}">
              ${renderBotanicalTreeSvg({ stageKey: progress.stageKey, guarded: guardedToday, size: 196 })}
            </div>

            <div id="${DOMIXI_UI_IDS.visualTreeStage}" class="${DOMIXI_CSS_CLASSES.treeStage}">
              ${stagesHtml}
            </div>

            <div id="${DOMIXI_UI_IDS.metricStreakCount}" class="${DOMIXI_CSS_CLASSES.streakCounter}">
              ${progress.streakDays} <span style="font-size:15px;font-weight:600;">${escHtml(t('studio.streakLabel'))}</span>
            </div>

            <label class="dmx-tree-rename-row">
              <span>${escHtml(t('garden.renameLabel'))}</span>
              <input id="${DOMIXI_UI_IDS.inputTreeName}" class="${DOMIXI_CSS_CLASSES.treeNameInput}" type="text" maxlength="32" value="${escHtml(treeGame.treeName)}" placeholder="${escHtml(t('garden.renamePlaceholder'))}" />
            </label>
          </section>

          <div class="dmx-garden-side">
            <section id="${DOMIXI_UI_IDS.blockTreeGuard}" class="${DOMIXI_CSS_CLASSES.cardTreeGuard}">
              <div class="dmx-card-head">
                <h3>${escHtml(t('garden.guardTitle'))}</h3>
                <span class="dmx-shield-pill">🛡 ${treeGame.guardShields} / 3</span>
              </div>
              <p class="dmx-card-note">${escHtml(t('garden.guardRule'))}</p>
              <button type="button" id="${DOMIXI_UI_IDS.btnRestToday}" class="${DOMIXI_CSS_CLASSES.btnRestToday}">
                ${escHtml(guardedToday ? t('garden.restedBadge') : t('garden.restToday'))}
              </button>
            </section>

            <section id="${DOMIXI_UI_IDS.blockWeeklyRecap}" class="${DOMIXI_CSS_CLASSES.cardWeeklyRecap}">
              <h3>${escHtml(t('garden.weeklyRecapTitle'))}</h3>
              <div class="dmx-recap-metrics">
                <div class="dmx-recap-cell">
                  <span>${escHtml(t('garden.weeklySessions'))}</span>
                  <strong>${recap.sessionsCount}</strong>
                </div>
                <div class="dmx-recap-cell">
                  <span>${escHtml(t('garden.weeklyGuarded'))}</span>
                  <strong>${recap.guardedDaysCount}</strong>
                </div>
              </div>
              <p class="dmx-card-note">${escHtml(t('garden.weeklyNote'))}</p>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  static renderInsightPage({
    t,
    insightCards,
    latestPayload,
    latestAdvisory,
    techExpanded,
    consent = null,
    latestStudyResult = null,
    studySummary = null,
  }) {
    const cardsHtml = insightCards
      .map(
        (c) => `
          <article class="dmx-insight-card">
            <span class="dmx-source-pill dmx-source-pill--${escHtml(c.sourceTag)}">${escHtml(t(c.sourceKey))}</span>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.observation'))}</strong>
              <p>${escHtml(c.observation)}</p>
            </div>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.context'))}</strong>
              <p>${escHtml(c.context)}</p>
            </div>
            <div class="dmx-insight-section">
              <strong>${escHtml(t('insight.nextAction'))}</strong>
              <p>${escHtml(c.nextAction)}</p>
            </div>
          </article>
        `,
      )
      .join('');

    const p = latestPayload;
    return `
      <div id="${DOMIXI_UI_IDS.pageInsight}" class="${DOMIXI_CSS_CLASSES.pageInsight}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('insight.title'))}</h2>
          <p>${escHtml(t('insight.subtitle'))}</p>
        </div>

        <div id="${DOMIXI_UI_IDS.badgeNonDiagnostic}" class="${DOMIXI_CSS_CLASSES.advisoryDisclaimer}">
          ⚠ ${escHtml(t('studio.screeningDisclaimer'))}
        </div>

        <section id="${DOMIXI_UI_IDS.blockInsightCards}" class="${DOMIXI_CSS_CLASSES.insightGrid}">
          ${cardsHtml}
        </section>

        <section id="${DOMIXI_UI_IDS.blockEdgeFeatures}" class="${DOMIXI_CSS_CLASSES.cardFeatures}">
          <button type="button" id="${DOMIXI_UI_IDS.ctrlTechMetricsToggle}" class="${DOMIXI_CSS_CLASSES.accordionToggle}" aria-expanded="${techExpanded ? 'true' : 'false'}">
            <span>${techExpanded ? '▾' : '▸'} ${escHtml(t('insight.techToggle'))}</span>
          </button>
          <div id="${DOMIXI_UI_IDS.listFeatureMetrics}" class="${DOMIXI_CSS_CLASSES.featureGrid} ${techExpanded ? '' : 'is-collapsed'}">
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featPitch'))}</div><strong>${p ? `${p.features.pitchF0Hz} Hz` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featJitter'))}</div><strong>${p ? `${p.features.jitterPercent} %` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featShimmer'))}</div><strong>${p ? `${p.features.shimmerPercent} %` : '--'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featMfcc'))}</div><strong>${p ? `${p.features.mfccMean.length}-dim` : '13-dim'}</strong></div>
            <div class="dmx-feature-tile"><div class="dmx-mini-muted">${escHtml(t('studio.featSnr'))}</div><strong>${p ? `${p.audioMetrics.snrDb} dB` : '--'}</strong></div>
          </div>
        </section>

        <section id="${DOMIXI_UI_IDS.blockResearchSandbox}" class="${DOMIXI_CSS_CLASSES.cardResearchSandbox}">
          <div class="dmx-research-badge">${escHtml(t('insight.researchBadge'))}</div>
          <h3>${escHtml(t('insight.researchTitle'))}</h3>
          <p class="dmx-card-note">${escHtml(t('insight.researchDesc'))}</p>
          <div id="${DOMIXI_UI_IDS.blockAiScreening}" class="${DOMIXI_CSS_CLASSES.cardScreening}">
            <div style="font-weight:700;margin-bottom:8px;">
              ${latestAdvisory ? escHtml(t(latestAdvisory.signalCode)) : escHtml(t('studio.screeningPlaceholder'))}
            </div>
            ${
              latestAdvisory
                ? `<div class="dmx-mini-muted" style="margin-bottom:8px;">Confidence: ${Math.round((latestAdvisory.confidence ?? 0) * 100)}% · isMedicalDiagnosis: false</div>`
                : ''
            }
            ${
              consent?.researchOptIn || latestStudyResult || studySummary
                ? `<div class="dmx-mini-muted" style="margin-bottom:10px;color:var(--dmx-color-garden-sage);font-weight:600;">
                    ${escHtml(latestStudyResult ? t(`study.${latestStudyResult.status}`) : t('study.optInActive'))}
                    ${studySummary ? ` · ${escHtml(t('study.summaryCount'))}: ${Number(studySummary.totalRecords ?? 0)} (isMedicalDiagnosis: false)` : ''}
                  </div>`
                : ''
            }
            <button type="button" id="${DOMIXI_UI_IDS.btnRunScreening}" class="${DOMIXI_CSS_CLASSES.btnSecondary}">
              ${escHtml(t('studio.runScreening'))}
            </button>
          </div>
        </section>
      </div>
    `;
  }

  static renderProfilePage({ t, appMode, consent, isOfflineSim, syncRepo, exportNotice, showHardDeleteModal }) {
    const syncRows = syncRepo.entries
      .map(
        (e) => `
          <div class="dmx-sync-row">
            <code>${escHtml(e.payload.idempotencyKey.slice(0, 18))}…</code>
            <span>${escHtml(t(e.status === 'synced' ? 'studio.syncStatusSynced' : 'studio.syncStatusQueued'))}</span>
          </div>
        `,
      )
      .join('');

    return `
      <div id="${DOMIXI_UI_IDS.pageProfile}" class="${DOMIXI_CSS_CLASSES.pageProfile}">
        <div class="dmx-page-header">
          <h2>${escHtml(t('profile.title'))}</h2>
          <p>${escHtml(t('profile.subtitle'))}</p>
        </div>

        <div class="dmx-profile-grid">
          <section id="${DOMIXI_UI_IDS.blockModeSwitcher}" class="${DOMIXI_CSS_CLASSES.cardModeSwitcher}">
            <h3>${escHtml(t('mode.title'))}</h3>
            <p class="dmx-card-note">${escHtml(t('mode.desc'))}</p>
            <div class="dmx-mode-btns">
              <button type="button" class="dmx-mode-btn ${appMode === 'demo' ? 'is-active' : ''}" data-app-mode="demo">
                ${escHtml(t('mode.demoBtn'))}
              </button>
              <button type="button" class="dmx-mode-btn ${appMode === 'personal' ? 'is-active' : ''}" data-app-mode="personal">
                ${escHtml(t('mode.personalBtn'))}
              </button>
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockConsentCenter}" class="${DOMIXI_CSS_CLASSES.cardConsent}">
            <h3>${escHtml(t('privacy.consentTitle'))}</h3>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="localReplay" ${consent.localReplay ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentLocalReplay'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentLocalReplayDesc'))}</div>
              </div>
            </label>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="edgeSync" ${consent.edgeSync ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentEdgeSync'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentEdgeSyncDesc'))}</div>
              </div>
            </label>
            <label class="dmx-consent-row">
              <input type="checkbox" data-consent-key="researchOptIn" ${consent.researchOptIn ? 'checked' : ''} />
              <div>
                <strong>${escHtml(t('privacy.consentResearch'))}</strong>
                <div class="dmx-mini-muted">${escHtml(t('privacy.consentResearchDesc'))}</div>
              </div>
            </label>
          </section>

          <section id="${DOMIXI_UI_IDS.blockSyncQueue}" class="${DOMIXI_CSS_CLASSES.cardSyncQueue}">
            <h3>${escHtml(t('studio.syncQueueTitle'))}</h3>
            <div class="dmx-sync-actions">
              <button type="button" id="${DOMIXI_UI_IDS.ctrlOfflineSim}" class="${DOMIXI_CSS_CLASSES.btnOfflineToggle}">
                ${escHtml(isOfflineSim ? t('profile.simOnline') : t('profile.simOffline'))}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnFlushSync}" class="${DOMIXI_CSS_CLASSES.btnFlushSync}">
                ${escHtml(t('profile.flushSync'))}
              </button>
            </div>
            <div id="${DOMIXI_UI_IDS.listSyncItems}" class="${DOMIXI_CSS_CLASSES.syncList}">
              ${syncRows || '<div class="dmx-sync-row"><span>schemaVersion: 1.0.0 · rawAudio: 0 bytes</span><span>Ready</span></div>'}
            </div>
          </section>

          <section id="${DOMIXI_UI_IDS.blockDataControls}" class="${DOMIXI_CSS_CLASSES.cardDataControls}">
            <h3>${escHtml(t('profile.dataTitle'))}</h3>
            <div class="dmx-data-btns">
              <button type="button" id="${DOMIXI_UI_IDS.btnExportData}" class="${DOMIXI_CSS_CLASSES.btnExportData}">
                ${escHtml(t('profile.exportBtn'))}
              </button>
              <button type="button" id="${DOMIXI_UI_IDS.btnHardDelete}" class="${DOMIXI_CSS_CLASSES.btnHardDelete}">
                ${escHtml(t('profile.deleteBtn'))}
              </button>
            </div>
            <button type="button" class="dmx-profile-signout" data-profile-signout>
              ${escHtml(t('studio.signOut'))}
            </button>
            ${exportNotice ? `<p class="dmx-card-note" style="margin-top:10px;color:var(--dmx-color-garden-sage);font-weight:600;">${escHtml(exportNotice)}</p>` : ''}
          </section>
        </div>

        <div id="${DOMIXI_UI_IDS.modalHardDelete}" class="${DOMIXI_CSS_CLASSES.modalDelete} ${showHardDeleteModal ? 'is-open' : ''}" role="dialog" aria-modal="true">
          <div class="dmx-modal-delete__card">
            <h3>${escHtml(t('profile.deleteModalTitle'))}</h3>
            <p>${escHtml(t('profile.deleteModalDesc'))}</p>
            <div class="dmx-modal-delete__actions">
              <button type="button" class="dmx-btn-ghost" data-cancel-delete>${escHtml(t('profile.deleteModalCancel'))}</button>
              <button type="button" class="dmx-btn-hard-delete" data-confirm-delete>${escHtml(t('profile.deleteModalConfirm'))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}
