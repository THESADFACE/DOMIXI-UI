import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EnglishTranslationStrategy,
  LocaleController,
  VietnameseTranslationStrategy,
} from '../src/localization/translations.mjs';
import {
  CaptureAndExtractVoiceUseCase,
  EdgeFeatureExtractor,
  OfflineVoiceSyncRepository,
  RawPcmBuffer,
  SyntheticWebRecorderGateway,
  WebDspEdgeFeatureExtractor,
} from '../src/voice/edge_audio_pipeline.mjs';
import {
  AudioGuardEvaluator,
  BrowserMicRecorderGateway,
  InMemoryAudioReplayStore,
  WavCodec,
} from '../src/voice/audio_guard_and_replay.mjs';
import { DemoJournalSeeder, VoiceJournalRepository } from '../src/journal/voice_journal_repository.mjs';
import { MinigameEngine, MinigameRegistry, TreeStreakGame } from '../src/minigame/tree_streak_engine.mjs';
import { VoiceInsightPresenter } from '../src/screening/voice_insight_presenter.mjs';
import { DomixiWebApp } from '../src/presentation/app_view.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

test('VI and EN translation strategies have 100% matching non-empty keys and toggle cleanly', () => {
  const vi = new VietnameseTranslationStrategy();
  const en = new EnglishTranslationStrategy();
  assert.deepEqual(Object.keys(vi.messages).sort(), Object.keys(en.messages).sort());
  for (const key of Object.keys(vi.messages)) {
    assert.ok(vi.t(key).trim().length > 0, `Empty VI key: ${key}`);
    assert.ok(en.t(key).trim().length > 0, `Empty EN key: ${key}`);
  }

  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k), setItem: (k, v) => mem.set(k, v) };
  const ctrl = new LocaleController([vi, en], storage);
  assert.equal(ctrl.language, 'vi');
  assert.equal(ctrl.t('auth.titleSignIn'), 'Chào mừng trở lại');

  ctrl.toggle();
  assert.equal(ctrl.language, 'en');
  assert.equal(ctrl.t('auth.titleSignIn'), 'Welcome back');
  assert.equal(mem.get('domixi_lang'), 'en');
});

test('WavCodec round-trips PCM and rejects invalid headers; AudioGuardEvaluator classifies clean/noisy/silent/clipped', () => {
  const cleanBuf = BrowserMicRecorderGateway.generateSyntheticSample({ durationMs: 2200, noiseLevel: 0.004 });
  const wav = WavCodec.encodePcmToWav(cleanBuf.readSamples(), cleanBuf.sampleRateHz);
  const decoded = WavCodec.decodeWavBuffer(wav.buffer);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.value.sampleRateHz, 16000);
  assert.equal(decoded.value.samples.length, cleanBuf.readSamples().length);

  const badWav = WavCodec.decodeWavBuffer(new Uint8Array([1, 2, 3, 4, 5, 6]).buffer);
  assert.equal(badWav.ok, false);

  const guard = new AudioGuardEvaluator();
  const cleanReport = guard.evaluate(cleanBuf);
  assert.equal(cleanReport.status, 'ready');
  assert.equal(cleanReport.waveformPeaks.length, 48);
  cleanBuf.wipe();

  const silentBuf = new RawPcmBuffer(new Float32Array(16000 * 2), 16000);
  assert.equal(guard.evaluate(silentBuf).status, 'blocked');
  silentBuf.wipe();

  const clippedSamples = new Float32Array(16000 * 2).fill(1.0);
  const clippedBuf = new RawPcmBuffer(clippedSamples, 16000);
  assert.equal(guard.evaluate(clippedBuf).status, 'recheck');
  clippedBuf.wipe();
});

test('CaptureAndExtractVoiceUseCase wipes RawPcmBuffer in both success and failure paths', async () => {
  const syncRepo = new OfflineVoiceSyncRepository();
  const tree = new TreeStreakGame();
  const reg = new MinigameRegistry();
  reg.register(tree);

  const uc = new CaptureAndExtractVoiceUseCase({
    recorder: new SyntheticWebRecorderGateway(),
    extractor: new WebDspEdgeFeatureExtractor(),
    syncRepository: syncRepo,
    minigameRegistry: reg,
  });

  const res = await uc.execute({
    idempotencyKey: '00000000-0000-4000-8000-000000000010',
    pseudonymousSubjectId: 'dmx_1234567890abcdef12345678',
    recordedAtUtc: '2026-12-26T08:00:00.000Z',
    clientTimezoneOffsetMinutes: 420,
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.bufferRef.isWiped, true);
  assert.throws(() => res.value.bufferRef.readSamples());
  assert.equal(res.value.payload.schemaVersion, '1.0.0');
  assert.equal(res.value.payload.features.mfccMean.length, 13);
  assert.equal('rawAudio' in res.value.payload, false);

  let capturedBuffer = null;
  class FailingExtractor extends EdgeFeatureExtractor {
    get extractorVersion() { return '0.0.1'; }
    async extract({ buffer }) {
      capturedBuffer = buffer;
      throw new Error('Simulated DSP failure');
    }
  }
  const failUc = new CaptureAndExtractVoiceUseCase({
    recorder: new SyntheticWebRecorderGateway(),
    extractor: new FailingExtractor(),
    syncRepository: syncRepo,
    minigameRegistry: reg,
  });
  await assert.rejects(() =>
    failUc.execute({
      idempotencyKey: '00000000-0000-4000-8000-000000000011',
      pseudonymousSubjectId: 'dmx_1234567890abcdef12345678',
    }),
  );
  assert.equal(capturedBuffer.isWiped, true);
});

test('OfflineVoiceSyncRepository deduplicates idempotencyKey and blocks raw audio fields', async () => {
  const repo = new OfflineVoiceSyncRepository();
  const payload = { idempotencyKey: '00000000-0000-4000-8000-000000000099', schemaVersion: '1.0.0' };
  const first = await repo.enqueueAndSync(payload, { isOnline: false });
  const dup = await repo.enqueueAndSync(payload, { isOnline: false });
  assert.equal(first.ok, true);
  assert.equal(dup.ok, true);
  assert.equal(repo.entries.length, 1);
  assert.equal(repo.pendingCount, 1);

  const flushed = await repo.flushOfflineQueue();
  assert.equal(flushed, 1);
  assert.equal(repo.pendingCount, 0);

  const tampered = await repo.enqueueAndSync({ ...payload, rawAudio: 'BASE64_DATA' });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.failure.code, 'RAW_AUDIO_FORBIDDEN');
});

test('TreeStreakGame supports Tree Guard shields, Rest Today, renaming, Weekly Recap, and OCP plugins', () => {
  const game = new TreeStreakGame();
  assert.equal(game.guardShields, 2);

  for (let d = 21; d <= 25; d++) {
    game.onValidRecordingCompleted({
      idempotencyKey: `k-${d}`,
      recordedAtUtc: `2026-12-${d}T02:00:00.000Z`,
      clientTimezoneOffsetMinutes: 420,
    });
  }
  assert.equal(game.progress.streakDays, 5);
  assert.equal(game.guardShields, 3); // +1 shield earned at streak 5, capped at 3

  game.activateRestToday('2026-12-26');
  assert.equal(game.isGuardedDate('2026-12-26'), true);
  game.renameTree('Cây Bình An');
  assert.equal(game.treeName, 'Cây Bình An');

  const recap = game.getWeeklyRecap('2026-12-26');
  assert.equal(recap.sessionsCount, 5);
  assert.equal(recap.guardedDaysCount, 1);

  class CustomBreathingGame extends MinigameEngine {
    get engineId() { return 'breathing_v1'; }
    onValidRecordingCompleted() { return { ok: true }; }
  }
  const registry = new MinigameRegistry();
  registry.register(game);
  registry.register(new CustomBreathingGame());
  assert.equal(registry.all.length, 2);
});

test('VoiceJournalRepository isolates Demo vs Personal modes, pairs same taskId for A/B, and supports Cascade Hard-Delete', async () => {
  const store = new InMemoryAudioReplayStore();
  const repo = new VoiceJournalRepository(store);
  const demoTree = new TreeStreakGame();

  await DemoJournalSeeder.seedDemoMode({ journalRepo: repo, treeGame: demoTree });
  assert.equal(repo.listSessions('demo').length, 3);
  assert.equal(repo.listSessions('personal').length, 0);
  assert.equal(repo.getComparableSessions('demo', 'daily_quest_v1').length, 3);

  // Voice Postcard must NOT mix into daily_quest_v1 A/B comparable list
  await repo.saveSession(
    'demo',
    {
      sessionId: 'postcard-1',
      idempotencyKey: 'pc-1',
      recordedAtUtc: new Date().toISOString(),
      localDate: '2026-12-26',
      taskId: 'voice_postcard_v1',
      qcStatus: 'ready',
      durationMs: 2500,
      snrDb: 20,
      waveformPeaks: Array(48).fill(0.2),
      selfReportTags: [],
      isDemo: true,
    },
    new Uint8Array([1, 2, 3, 4]),
  );
  assert.equal(repo.getComparableSessions('demo', 'daily_quest_v1').length, 3);

  await repo.deleteSession('demo', 'postcard-1');
  assert.equal(await repo.getLocalAudioWav('demo', 'postcard-1'), null);

  await repo.hardDeleteAll('demo');
  assert.equal(repo.listSessions('demo').length, 0);
  assert.equal(await repo.getLocalAudioWav('demo', 'demo-sess-01'), null);
});

test('VoiceInsightPresenter produces non-diagnostic 3-part cards and flags dyspnea emergency', () => {
  const presenter = new VoiceInsightPresenter();
  const emptyCards = presenter.buildCards({ sessions: [], lang: 'vi' });
  assert.equal(emptyCards[0].isMedicalDiagnosis, false);
  assert.equal(emptyCards[0].sourceTag, 'insufficient_data');

  const cards = presenter.buildCards({
    sessions: [
      { qcStatus: 'ready', snrDb: 22, selfReportTags: ['dyspnea'] },
      { qcStatus: 'ready', snrDb: 24, selfReportTags: [] },
    ],
    lang: 'en',
  });
  assert.equal(cards.length, 2);
  assert.ok(cards.every((c) => c.isMedicalDiagnosis === false));
  assert.equal(cards[1].hasEmergencyFlag, true);
});

test('Auth UX validates Sign Up top-to-bottom, routes real Auth to Personal mode, and clears password', async () => {
  const app = new DomixiWebApp({ replayStore: new InMemoryAudioReplayStore() });
  app.auth.setMode('signup');

  // Empty fields in Sign Up must flag displayName FIRST
  const emptyRes = await app.auth.submit({ displayName: '', email: '', password: '' });
  assert.equal(emptyRes.ok, false);
  assert.equal(app.auth.invalidField, 'displayName');
  assert.equal(app.auth.errorKey, 'auth.errorEmptyName');

  // Real Sign Up must enter personal mode with 0 fake demo sessions
  const okRes = await app.auth.submit({
    displayName: 'Minh Anh',
    email: 'minhanh@domixi.vn',
    password: 'password123',
  });
  assert.equal(okRes.ok, true);
  assert.equal(app.appMode, 'personal');
  assert.equal(app.journalRepo.listSessions('personal').length, 0);
  const homeHtml = app.renderShellMarkup();
  assert.ok(homeHtml.includes('Chào Minh Anh'), 'Home greeting should include displayName');

  // 1-Click Demo Mode enters demo mode with 3 seeded sessions
  await app.enterDemoMode();
  assert.equal(app.appMode, 'demo');
  assert.equal(app.journalRepo.listSessions('demo').length, 3);
  assert.equal(app.formState.password, '');
});

test('Rendered Web Auth + all 6 pages include 100% of registered IDs and CSS classes', async () => {
  const registry = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'docs', 'contracts', 'ui_block_registry.json'), 'utf8'),
  );
  const app = new DomixiWebApp({ replayStore: new InMemoryAudioReplayStore() });
  const chunks = [app.renderShellMarkup()];

  await app.enterDemoMode();
  for (const route of ['home', 'recorder', 'journal', 'garden', 'insight', 'profile']) {
    app.activeRoute = route;
    chunks.push(app.renderShellMarkup());
  }
  const combined = chunks.join('\n');

  for (const block of registry.blocks) {
    assert.ok(
      combined.includes(`id="${block.id}"`),
      `Missing registered HTML id="${block.id}" in rendered markup`,
    );
    assert.ok(
      combined.includes(block.cssClass),
      `Missing registered CSS class "${block.cssClass}" in rendered markup`,
    );
  }
});
