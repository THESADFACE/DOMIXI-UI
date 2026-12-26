import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  RawPcmBuffer,
  WebDspEdgeFeatureExtractor,
} from '../src/voice/edge_audio_pipeline.mjs';
import { EDGE_EXTRACTOR_WEIGHTS_V1 } from '../src/voice/edge_extractor_weights_v1.mjs';
import { LocalAndApiScreeningGateway } from '../src/screening/health_screening_service.mjs';
import { VoiceInsightPresenter } from '../src/screening/voice_insight_presenter.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const ARTIFACT_PATH = path.join(REPO_ROOT, 'backend_ai', 'artifacts', 'edge_voice_extractor_v1.json');

function synthesizeVoicedPcm(sampleRateHz, durationSec = 2.2, f0Hz = 165.0) {
  const n = Math.round(sampleRateHz * durationSec);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRateHz;
    const carrier =
      0.65 * Math.sin(2 * Math.PI * f0Hz * t) +
      0.25 * Math.sin(2 * Math.PI * (2 * f0Hz) * t) +
      0.10 * Math.sin(2 * Math.PI * (3 * f0Hz) * t);
    const env = 0.85 + 0.15 * Math.sin(2 * Math.PI * 4.0 * t);
    samples[i] = Math.max(-0.95, Math.min(0.95, 0.35 * carrier * env));
  }
  return samples;
}

test('EDGE_EXTRACTOR_WEIGHTS_V1 matches backend_ai/artifacts/edge_voice_extractor_v1.json', () => {
  const artifact = JSON.parse(fs.readFileSync(ARTIFACT_PATH, 'utf8'));
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.schemaVersion, artifact.schemaVersion);
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.extractorVersion, artifact.extractorVersion);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.dspConfig, artifact.dspConfig);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.domainIndices16, artifact.domainIndices16);
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.scalerMean49.length, 49);
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.scalerStd49.length, 49);
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.projectionWeights16x49.length, 16);
  assert.equal(EDGE_EXTRACTOR_WEIGHTS_V1.projectionBias16.length, 16);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.scalerMean49, artifact.scalerMean49);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.scalerStd49, artifact.scalerStd49);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.projectionWeights16x49, artifact.projectionWeights16x49);
  assert.deepEqual(EDGE_EXTRACTOR_WEIGHTS_V1.projectionBias16, artifact.projectionBias16);
});

test('WebDspEdgeFeatureExtractor extracts finite VoiceFeaturePayload at 16kHz and 44.1kHz', async () => {
  const extractor = new WebDspEdgeFeatureExtractor();
  assert.equal(extractor.extractorVersion, '0.4.0');

  for (const sampleRateHz of [16000, 44100]) {
    const pcm = synthesizeVoicedPcm(sampleRateHz, 2.2, 165.0);
    const buffer = new RawPcmBuffer(pcm, sampleRateHz);

    const res = await extractor.extract({
      buffer,
      idempotencyKey: '11111111-2222-4333-8444-555555555555',
      pseudonymousSubjectId: 'subj_web_opc3_0001',
      platform: 'web',
      recordedAtUtc: '2026-12-26T12:00:00.000Z',
      clientTimezoneOffsetMinutes: 420,
    });

    assert.equal(res.ok, true);
    assert.equal(buffer.isWiped, true);
    assert.throws(() => buffer.readSamples(), /wipe/);

    const payload = res.value;
    assert.equal(payload.schemaVersion, '1.0.0');
    assert.equal(payload.extractorVersion, '0.4.0');
    assert.equal(payload.audioMetrics.sampleRateHz, sampleRateHz);
    assert.ok(payload.audioMetrics.durationMs >= 1000 && payload.audioMetrics.durationMs <= 300000);
    assert.ok(Number.isFinite(payload.audioMetrics.snrDb));

    assert.equal(payload.features.mfccMean.length, 13);
    assert.equal(payload.features.mfccStd.length, 13);
    assert.equal(payload.features.embedding.length, 32);
    assert.ok(payload.features.mfccMean.every(Number.isFinite));
    assert.ok(payload.features.mfccStd.every(Number.isFinite));
    assert.ok(payload.features.embedding.every(Number.isFinite));
    assert.ok(payload.features.pitchF0Hz >= 40 && payload.features.pitchF0Hz <= 1000);
    assert.ok(payload.features.jitterPercent >= 0 && payload.features.jitterPercent <= 100);
    assert.ok(payload.features.shimmerPercent >= 0 && payload.features.shimmerPercent <= 100);
    assert.ok(Math.abs(payload.features.pitchF0Hz - 165.0) <= 15.0);
  }
});

test('RawPcmBuffer.wipe() executes in finally on failing extractions', async () => {
  const extractor = new WebDspEdgeFeatureExtractor();

  const failingCases = [
    { name: 'SILENT_AUDIO', samples: new Float32Array(32000), sr: 16000, expectedCode: 'SILENT_AUDIO' },
    {
      name: 'NON_FINITE_PCM',
      samples: (() => {
        const s = synthesizeVoicedPcm(16000, 1.5);
        s[100] = Number.NaN;
        return s;
      })(),
      sr: 16000,
      expectedCode: 'NON_FINITE_PCM',
    },
    { name: 'INVALID_DURATION', samples: synthesizeVoicedPcm(16000, 0.4), sr: 16000, expectedCode: 'INVALID_DURATION' },
  ];

  for (const tc of failingCases) {
    const buffer = new RawPcmBuffer(tc.samples, tc.sr);
    const backingView = buffer.readSamples();
    const res = await extractor.extract({
      buffer,
      idempotencyKey: '11111111-2222-4333-8444-555555555556',
      pseudonymousSubjectId: 'subj_web_opc3_0001',
    });

    assert.equal(res.ok, false, tc.name);
    assert.equal(res.failure.code, tc.expectedCode, tc.name);
    assert.equal(buffer.isWiped, true, tc.name);
    assert.ok(backingView.every((v) => v === 0), `${tc.name} samples must be zeroed`);
    assert.throws(() => buffer.readSamples(), /wipe/);
  }
});

test('Cross-stack Python <-> JS parity and E2E screening + study collection via ScreeningApiController', async () => {
  const extractor = new WebDspEdgeFeatureExtractor();
  const pcm = synthesizeVoicedPcm(16000, 2.2, 165.0);
  const buffer = new RawPcmBuffer(pcm, 16000);
  // Capture exact Float32Array values before wipe() so Python runs on identical quantized samples
  const exactSamples = Array.from(buffer.readSamples());
  const idempotencyKey = '22222222-3333-4444-8555-666666666666';
  const subjectId = 'subj_cross_stack_0001';

  const jsExtractRes = await extractor.extract({
    buffer,
    idempotencyKey,
    pseudonymousSubjectId: subjectId,
    platform: 'web',
    recordedAtUtc: '2026-12-26T12:00:00.000Z',
    clientTimezoneOffsetMinutes: 420,
  });
  assert.equal(jsExtractRes.ok, true);
  assert.equal(buffer.isWiped, true);
  const jsPayload = jsExtractRes.value;

  const studyRecord = {
    schemaVersion: '1.0.0',
    idempotencyKey,
    pseudonymousSubjectId: subjectId,
    researchOptIn: true,
    dataMode: 'study_pilot',
    taskId: 'daily_quest_v1',
    qcStatus: 'ready',
    selfReportTags: ['fatigue'],
    featurePayload: jsPayload,
    screeningSummary: {
      signalCode: 'screening.normal_variation',
      confidence: 0.9,
      analyzerVersions: { respiratory_screening_v1: '0.4.0' },
      isMedicalDiagnosis: false,
    },
  };

  const pythonScript = `
import json, sys, tempfile
from pathlib import Path
import numpy as np
from domixi_ai.data.dsp.edge_voice_extractor import EdgeVoiceExtractor
from domixi_ai.data.storage.study_collection_repository import StudyCollectionRepository
from domixi_ai.domain.dsp.base import RawPcmBuffer
from domixi_ai.presentation.controller import ScreeningApiController

inp = json.loads(sys.stdin.read())
py_ext = EdgeVoiceExtractor.from_artifact(Path("backend_ai/artifacts/edge_voice_extractor_v1.json"))
py_buf = RawPcmBuffer(np.asarray(inp["samples"], dtype=np.float64), sample_rate_hz=16000)
py_payload = py_ext.extract_payload(
    py_buf,
    idempotency_key=inp["jsPayload"]["idempotencyKey"],
    pseudonymous_subject_id=inp["jsPayload"]["pseudonymousSubjectId"],
    platform="web",
)

with tempfile.TemporaryDirectory() as tmp:
    repo = StudyCollectionRepository(db_path=Path(tmp) / "e2e.db")
    try:
        ctrl = ScreeningApiController(study_repository=repo)
        token = f"Bearer dev-token:{inp['jsPayload']['pseudonymousSubjectId']}"
        s_code, s_body = ctrl.handle_screen(json.dumps(inp["jsPayload"]).encode("utf-8"), token)
        inp["studyRecord"]["screeningSummary"]["signalCode"] = s_body["signalCode"]
        inp["studyRecord"]["screeningSummary"]["confidence"] = s_body["confidence"]
        inp["studyRecord"]["screeningSummary"]["analyzerVersions"] = s_body["analyzerVersions"]
        st1, b1 = ctrl.handle_submit_study_record(json.dumps(inp["studyRecord"]).encode("utf-8"), token)
        st2, b2 = ctrl.handle_submit_study_record(json.dumps(inp["studyRecord"]).encode("utf-8"), token)
        st_sum, b_sum = ctrl.handle_study_summary(token)
        print(json.dumps({
            "pyPayload": py_payload.model_dump(mode="json"),
            "screenStatus": s_code,
            "screenBody": s_body,
            "submit1": [st1, b1],
            "submit2": [st2, b2],
            "summary": [st_sum, b_sum],
        }))
    finally:
        repo.close()
`;

  const outRaw = execFileSync('python3', ['-c', pythonScript], {
    cwd: REPO_ROOT,
    env: { ...process.env, PYTHONPATH: path.join(REPO_ROOT, 'backend_ai') },
    input: JSON.stringify({ samples: exactSamples, jsPayload, studyRecord }),
    encoding: 'utf8',
  });
  const pyOut = JSON.parse(outRaw);

  // Numeric cross-stack parity within 1e-4
  const pyFeat = pyOut.pyPayload.features;
  const jsFeat = jsPayload.features;
  for (let i = 0; i < 13; i++) {
    assert.ok(Math.abs(pyFeat.mfccMean[i] - jsFeat.mfccMean[i]) <= 1e-4, `mfccMean[${i}]`);
    assert.ok(Math.abs(pyFeat.mfccStd[i] - jsFeat.mfccStd[i]) <= 1e-4, `mfccStd[${i}]`);
  }
  assert.ok(Math.abs(pyFeat.pitchF0Hz - jsFeat.pitchF0Hz) <= 1e-4, 'pitchF0Hz');
  assert.ok(Math.abs(pyFeat.jitterPercent - jsFeat.jitterPercent) <= 1e-4, 'jitterPercent');
  assert.ok(Math.abs(pyFeat.shimmerPercent - jsFeat.shimmerPercent) <= 1e-4, 'shimmerPercent');
  assert.ok(
    Math.abs(pyOut.pyPayload.audioMetrics.snrDb - jsPayload.audioMetrics.snrDb) <= 1e-4,
    'snrDb',
  );
  for (let i = 0; i < 32; i++) {
    assert.ok(Math.abs(pyFeat.embedding[i] - jsFeat.embedding[i]) <= 1e-4, `embedding[${i}]`);
  }

  // E2E Screening + Study Collection verification
  assert.equal(pyOut.screenStatus, 200);
  assert.equal(pyOut.screenBody.isMedicalDiagnosis, false);
  assert.ok(pyOut.screenBody.signalCode.startsWith('screening.'));
  assert.equal(pyOut.submit1[0], 201);
  assert.equal(pyOut.submit1[1].status, 'stored');
  assert.equal(pyOut.submit1[1].deduplicated, false);
  assert.equal(pyOut.submit2[0], 200);
  assert.equal(pyOut.submit2[1].status, 'deduplicated');
  assert.equal(pyOut.submit2[1].deduplicated, true);
  assert.equal(pyOut.summary[0], 200);
  assert.equal(pyOut.summary[1].totalRecords, 1);
  assert.equal(pyOut.summary[1].isMedicalDiagnosis, false);
});

test('LocalAndApiScreeningGateway.submitStudyRecord enforces policy guards and offline fallback', async () => {
  const gateway = new LocalAndApiScreeningGateway('http://127.0.0.1:9999');
  const validRecord = {
    schemaVersion: '1.0.0',
    idempotencyKey: '33333333-4444-4555-8666-777777777777',
    pseudonymousSubjectId: 'subj_gateway_test_0001',
    researchOptIn: true,
    dataMode: 'personal',
    taskId: 'daily_quest_v1',
    qcStatus: 'ready',
    selfReportTags: [],
    featurePayload: {
      schemaVersion: '1.0.0',
      idempotencyKey: '33333333-4444-4555-8666-777777777777',
      pseudonymousSubjectId: 'subj_gateway_test_0001',
      recordedAtUtc: '2026-12-26T12:00:00.000Z',
      clientTimezoneOffsetMinutes: 420,
      platform: 'web',
      extractorVersion: '0.4.0',
      audioMetrics: { durationMs: 2500, sampleRateHz: 16000, snrDb: 24.0 },
      features: {
        mfccMean: new Array(13).fill(0),
        mfccStd: new Array(13).fill(1),
        pitchF0Hz: 165,
        jitterPercent: 0.5,
        shimmerPercent: 1.5,
      },
    },
    screeningSummary: {
      signalCode: 'screening.normal_variation',
      confidence: 0.88,
      analyzerVersions: { respiratory_screening_v1: '0.4.0' },
      isMedicalDiagnosis: false,
    },
  };

  // Policy blocks
  const noConsent = await gateway.submitStudyRecord({ ...validRecord, researchOptIn: false }, 'tok');
  assert.equal(noConsent.status, 'blockedByPolicy');
  assert.equal(noConsent.reasonCode, 'CONSENT_REQUIRED');

  const demoMode = await gateway.submitStudyRecord({ ...validRecord, dataMode: 'demo' }, 'tok');
  assert.equal(demoMode.status, 'blockedByPolicy');
  assert.equal(demoMode.reasonCode, 'DEMO_DATA_EXCLUDED_FROM_STUDY');

  const qcBlocked = await gateway.submitStudyRecord({ ...validRecord, qcStatus: 'blocked' }, 'tok');
  assert.equal(qcBlocked.status, 'blockedByPolicy');
  assert.equal(qcBlocked.reasonCode, 'QC_BLOCKED_RECORD');

  const diagTrue = await gateway.submitStudyRecord(
    {
      ...validRecord,
      screeningSummary: { ...validRecord.screeningSummary, isMedicalDiagnosis: true },
    },
    'tok',
  );
  assert.equal(diagTrue.status, 'blockedByPolicy');
  assert.equal(diagTrue.reasonCode, 'MEDICAL_DIAGNOSIS_FORBIDDEN');

  const withRawAudio = await gateway.submitStudyRecord({ ...validRecord, rawAudio: 'bad' }, 'tok');
  assert.equal(withRawAudio.status, 'blockedByPolicy');
  assert.equal(withRawAudio.reasonCode, 'RAW_AUDIO_FORBIDDEN');

  // Offline / fetch failure fallback -> non-blocking queuedStudyLocal
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => {
      throw new Error('offline');
    };
    const queued = await gateway.submitStudyRecord(validRecord, 'tok');
    assert.equal(queued.status, 'queuedStudyLocal');
    assert.equal(queued.isMedicalDiagnosis, false);
    assert.equal(gateway.localStudyQueue.length, 1);

    // Mock 201 and 200 responses
    globalThis.fetch = async () => ({
      status: 201,
      ok: true,
      async json() {
        return {
          status: 'stored',
          deduplicated: false,
          idempotencyKey: validRecord.idempotencyKey,
          isMedicalDiagnosis: false,
        };
      },
    });
    const saved = await gateway.submitStudyRecord(validRecord, 'tok');
    assert.equal(saved.status, 'saved');
    assert.equal(saved.deduplicated, false);

    globalThis.fetch = async () => ({
      status: 200,
      ok: true,
      async json() {
        return {
          status: 'deduplicated',
          deduplicated: true,
          idempotencyKey: validRecord.idempotencyKey,
          isMedicalDiagnosis: false,
        };
      },
    });
    const dedup = await gateway.submitStudyRecord(validRecord, 'tok');
    assert.equal(dedup.status, 'deduplicated');
    assert.equal(dedup.deduplicated, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('VoiceInsightPresenter builds 3-part non-diagnostic cards for all screening signal codes', () => {
  const presenter = new VoiceInsightPresenter();
  const baseSessions = [
    { id: 's2', qcStatus: 'ready', snrDb: 22.0, selfReportTags: [] },
    { id: 's1', qcStatus: 'ready', snrDb: 23.0, selfReportTags: [] },
  ];

  const cases = [
    { signalCode: 'screening.respiratory_rhythm_signal', expectedTag: 'verified_analysis', id: 'insight-verified-respiratory' },
    { signalCode: 'screening.hoarseness_vocal_signal', expectedTag: 'verified_analysis', id: 'insight-verified-hoarseness' },
    { signalCode: 'screening.mild_vocal_fatigue_signal', expectedTag: 'verified_analysis', id: 'insight-verified' },
    { signalCode: 'screening.noisy_environment_recheck', expectedTag: 'insufficient_data', id: 'insight-noisy' },
  ];

  for (const tc of cases) {
    for (const lang of ['vi', 'en']) {
      const cards = presenter.buildCards({
        sessions: baseSessions,
        latestAdvisory: { signalCode: tc.signalCode, confidence: 0.85, isMedicalDiagnosis: false },
        lang,
      });
      assert.ok(cards.length >= 1);
      const primary = cards[0];
      assert.equal(primary.id, tc.id);
      assert.equal(primary.sourceTag, tc.expectedTag);
      assert.equal(primary.isMedicalDiagnosis, false);
      assert.ok(primary.observation.length > 0);
      assert.ok(primary.context.length > 0);
      assert.ok(primary.nextAction.length > 0);
    }
  }
});
