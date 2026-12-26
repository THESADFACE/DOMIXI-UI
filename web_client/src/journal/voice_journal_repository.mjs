import { AudioGuardEvaluator, BrowserMicRecorderGateway, WavCodec } from '../voice/audio_guard_and_replay.mjs';
import { WebDspEdgeFeatureExtractor } from '../voice/edge_audio_pipeline.mjs';

/**
 * Isolated Personal / Demo Voice Journal Repository (REQ-VOICE-03, REQ-SEC-03).
 * Never mixes Demo Mode sessions with Personal/Study Mode sessions.
 */
export class VoiceJournalRepository {
  constructor(replayStore) {
    this._replayStore = replayStore;
    this._buckets = {
      demo: [],
      personal: [],
    };
  }

  listSessions(mode) {
    return [...(this._buckets[mode] || [])].sort((a, b) =>
      String(b.recordedAtUtc).localeCompare(String(a.recordedAtUtc)),
    );
  }

  getById(mode, sessionId) {
    return (this._buckets[mode] || []).find((s) => s.sessionId === sessionId) ?? null;
  }

  async saveSession(mode, session, wavBytes = null) {
    const list = this._buckets[mode] || [];
    const existingIdx = list.findIndex((s) => s.idempotencyKey === session.idempotencyKey);
    const frozen = Object.freeze({
      ...session,
      hasLocalAudio: Boolean(wavBytes),
    });
    if (existingIdx >= 0) {
      list[existingIdx] = frozen;
    } else {
      list.unshift(frozen);
    }
    this._buckets[mode] = list;
    if (wavBytes && this._replayStore) {
      await this._replayStore.saveWav(mode, frozen.sessionId, wavBytes);
    }
    return frozen;
  }

  async deleteSession(mode, sessionId) {
    this._buckets[mode] = (this._buckets[mode] || []).filter((s) => s.sessionId !== sessionId);
    if (this._replayStore) {
      await this._replayStore.deleteWav(mode, sessionId);
    }
  }

  async getLocalAudioWav(mode, sessionId) {
    if (!this._replayStore) return null;
    return this._replayStore.getWav(mode, sessionId);
  }

  /**
   * Strictly enforces same taskId when pairing A/B recordings (e.g. daily_quest_v1 only).
   */
  getComparableSessions(mode, taskId = 'daily_quest_v1') {
    return this.listSessions(mode).filter((s) => s.taskId === taskId && s.hasLocalAudio);
  }

  exportBundle(mode, subjectId, gardenSummary) {
    return Object.freeze({
      exportedAtUtc: new Date().toISOString(),
      mode,
      pseudonymousSubjectId: subjectId,
      isMedicalDiagnosis: false,
      scientificDisclaimer:
        'DOMIXI personal voice journal export for self-reflection or clinician reference. Acoustic signals are screening/informational only and do NOT constitute a medical diagnosis.',
      gardenSummary,
      sessions: this.listSessions(mode).map((s) => ({
        sessionId: s.sessionId,
        localDate: s.localDate,
        recordedAtUtc: s.recordedAtUtc,
        taskId: s.taskId,
        qcStatus: s.qcStatus,
        durationMs: s.durationMs,
        snrDb: s.snrDb,
        selfReportTags: s.selfReportTags,
        isDemo: s.isDemo,
        features: s.payload?.features ?? null,
      })),
    });
  }

  async hardDeleteAll(mode) {
    this._buckets[mode] = [];
    if (this._replayStore) {
      await this._replayStore.clearMode(mode);
    }
  }
}

/**
 * Seeds 3 realistic, playable synthetic WAV sessions into Demo Mode ONLY,
 * leaving Personal/Study Mode honestly empty.
 */
export class DemoJournalSeeder {
  static async seedDemoMode({ journalRepo, treeGame, subjectId = 'dmx_demo_0000000000000001' }) {
    if (journalRepo.listSessions('demo').length > 0) return;

    const evaluator = new AudioGuardEvaluator();
    const extractor = new WebDspEdgeFeatureExtractor();
    const now = new Date();
    const offsetMin = -now.getTimezoneOffset();

    const presets = [
      {
        daysAgo: 3,
        id: 'demo-sess-01',
        key: '00000000-0000-4000-8000-00000000d001',
        fundamentalHz: 186,
        durationMs: 2800,
        noiseLevel: 0.004,
        selfReportTags: [],
      },
      {
        daysAgo: 1,
        id: 'demo-sess-02',
        key: '00000000-0000-4000-8000-00000000d002',
        fundamentalHz: 162,
        durationMs: 3100,
        noiseLevel: 0.012,
        selfReportTags: ['fatigue'],
      },
      {
        daysAgo: 0,
        id: 'demo-sess-03',
        key: '00000000-0000-4000-8000-00000000d003',
        fundamentalHz: 192,
        durationMs: 3000,
        noiseLevel: 0.005,
        selfReportTags: [],
      },
    ];

    for (const preset of presets) {
      const dt = new Date(now.getTime() - preset.daysAgo * 86400000);
      const localDate = new Date(dt.getTime() + offsetMin * 60000).toISOString().slice(0, 10);
      const rawBuf = BrowserMicRecorderGateway.generateSyntheticSample({
        fundamentalHz: preset.fundamentalHz,
        durationMs: preset.durationMs,
        noiseLevel: preset.noiseLevel,
      });
      try {
        const guard = evaluator.evaluate(rawBuf);
        const wavBytes = WavCodec.encodePcmToWav(rawBuf.readSamples(), rawBuf.sampleRateHz);
        const extRes = await extractor.extract({
          buffer: rawBuf,
          idempotencyKey: preset.key,
          pseudonymousSubjectId: subjectId,
          platform: 'web',
          recordedAtUtc: dt.toISOString(),
          clientTimezoneOffsetMinutes: offsetMin,
        });
        if (extRes.ok) {
          await journalRepo.saveSession(
            'demo',
            {
              sessionId: preset.id,
              idempotencyKey: preset.key,
              recordedAtUtc: dt.toISOString(),
              localDate,
              taskId: 'daily_quest_v1',
              qcStatus: guard.status,
              durationMs: guard.durationMs,
              snrDb: guard.snrDb,
              waveformPeaks: guard.waveformPeaks,
              selfReportTags: preset.selfReportTags,
              payload: extRes.value,
              isDemo: true,
            },
            wavBytes,
          );
          treeGame?.onValidRecordingCompleted({
            idempotencyKey: preset.key,
            recordedAtUtc: dt.toISOString(),
            clientTimezoneOffsetMinutes: offsetMin,
          });
        }
      } finally {
        rawBuf.wipe();
      }
    }

    // Mark Day -2 as a Tree Guard rested day so calendar shows all 3 states cleanly
    const restDt = new Date(now.getTime() - 2 * 86400000 + offsetMin * 60000).toISOString().slice(0, 10);
    treeGame?.activateRestToday(restDt);
  }
}
