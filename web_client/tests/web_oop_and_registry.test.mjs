import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { LocaleController, VietnameseTranslationStrategy, EnglishTranslationStrategy } from '../src/localization/translations.mjs';
import {
  CaptureAndExtractVoiceUseCase,
  EdgeFeatureExtractor,
  OfflineVoiceSyncRepository,
  RawPcmBuffer,
  SyntheticWebRecorderGateway,
  WebDspEdgeFeatureExtractor,
} from '../src/voice/edge_audio_pipeline.mjs';
import { MinigameEngine, MinigameRegistry, TreeStreakGame } from '../src/minigame/tree_streak_engine.mjs';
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

  // Forced failure path must ALSO wipe the raw audio buffer in finally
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

test('TreeStreakGame increments once per local day and MinigameRegistry supports OCP plugins', () => {
  const game = new TreeStreakGame();
  game.onValidRecordingCompleted({
    idempotencyKey: 'k1',
    recordedAtUtc: '2026-12-26T02:00:00.000Z',
    clientTimezoneOffsetMinutes: 420,
  });
  game.onValidRecordingCompleted({
    idempotencyKey: 'k2',
    recordedAtUtc: '2026-12-26T10:00:00.000Z',
    clientTimezoneOffsetMinutes: 420,
  });
  assert.equal(game.progress.streakDays, 1);

  game.onValidRecordingCompleted({
    idempotencyKey: 'k3',
    recordedAtUtc: '2026-12-27T02:00:00.000Z',
    clientTimezoneOffsetMinutes: 420,
  });
  assert.equal(game.progress.streakDays, 2);
  assert.equal(game.progress.stageKey, 'sprout');

  class CustomBreathingGame extends MinigameEngine {
    get engineId() { return 'breathing_v1'; }
    onValidRecordingCompleted() { return { ok: true }; }
  }
  const registry = new MinigameRegistry();
  registry.register(game);
  registry.register(new CustomBreathingGame());
  assert.equal(registry.all.length, 2);
});

test('Rendered Web Auth & Studio markup includes 100% of registered IDs and CSS classes', async () => {
  const registry = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'docs', 'contracts', 'ui_block_registry.json'), 'utf8'),
  );
  const app = new DomixiWebApp();
  const authHtml = app.renderShellMarkup();
  await app.auth.submit({ email: 'demo@domixi.vn', password: 'password123' });
  const studioHtml = app.renderShellMarkup();
  const combined = `${authHtml}\n${studioHtml}`;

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
