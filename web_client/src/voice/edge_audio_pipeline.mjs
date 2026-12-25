import { Result } from '../core/result.mjs';

export class RawPcmBuffer {
  constructor(samples, sampleRateHz = 16000) {
    this._samples = new Float32Array(samples);
    this.sampleRateHz = sampleRateHz;
    this._wiped = false;
  }

  get isWiped() {
    return this._wiped;
  }

  get durationMs() {
    return Math.round((this._samples.length / this.sampleRateHz) * 1000);
  }

  readSamples() {
    if (this._wiped) {
      throw new Error('Cannot read RawPcmBuffer after wipe()');
    }
    return this._samples;
  }

  wipe() {
    if (this._wiped) return;
    this._samples.fill(0);
    this._wiped = true;
  }
}

export class EdgeFeatureExtractor {
  get extractorVersion() {
    throw new Error('Abstract getter extractorVersion must be implemented');
  }

  async extract(_params) {
    throw new Error('Abstract method extract() must be implemented');
  }
}

export class WebDspEdgeFeatureExtractor extends EdgeFeatureExtractor {
  get extractorVersion() {
    return '0.2.0';
  }

  async extract({
    buffer,
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
  }) {
    const samples = buffer.readSamples();
    const durationMs = buffer.durationMs;
    if (durationMs < 1000 || durationMs > 300000) {
      return Result.fail('INVALID_DURATION', 'audio.errorDuration');
    }

    let sumSq = 0;
    let noiseSq = 0;
    let zeroCrossings = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (!Number.isFinite(s)) {
        return Result.fail('NON_FINITE_PCM', 'audio.errorCorrupt');
      }
      sumSq += s * s;
      if (i > 0 && ((samples[i - 1] >= 0 && s < 0) || (samples[i - 1] < 0 && s >= 0))) {
        zeroCrossings++;
      }
      if (Math.abs(s) < 0.02) noiseSq += s * s;
    }

    const rms = Math.sqrt(sumSq / Math.max(1, samples.length));
    if (rms < 1e-4) {
      return Result.fail('SILENT_AUDIO', 'audio.errorSilence');
    }
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / Math.max(1, samples.length)));
    const snrDb = Math.max(-30, Math.min(120, 20 * Math.log10(rms / noiseRms)));
    const pitchF0Hz = Math.max(
      40,
      Math.min(1000, (zeroCrossings * buffer.sampleRateHz) / (2 * samples.length)),
    );

    const frameSize = 256;
    const frameCount = Math.max(1, Math.floor(samples.length / frameSize));
    const amps = [];
    for (let f = 0; f < frameCount; f++) {
      let acc = 0;
      const start = f * frameSize;
      const end = Math.min(samples.length, start + frameSize);
      for (let i = start; i < end; i++) acc += Math.abs(samples[i]);
      amps.push(acc / Math.max(1, end - start));
    }
    let diffSum = 0;
    for (let i = 1; i < amps.length; i++) diffSum += Math.abs(amps[i] - amps[i - 1]);
    const meanAmp = amps.reduce((a, b) => a + b, 0) / Math.max(1, amps.length);
    const shimmerPercent = Math.max(
      0,
      Math.min(100, ((diffSum / Math.max(1, amps.length - 1)) / Math.max(1e-5, meanAmp)) * 100),
    );
    const jitterPercent = Math.max(0, Math.min(100, shimmerPercent * 0.28));

    const mfccMean = Array.from({ length: 13 }, (_, idx) =>
      Number(((rms * 20 * Math.cos(idx * 0.45)) - idx * 0.7).toFixed(4)),
    );
    const mfccStd = Array.from({ length: 13 }, (_, idx) =>
      Number((0.4 + idx * 0.05 + shimmerPercent * 0.01).toFixed(4)),
    );

    return Result.success(
      Object.freeze({
        schemaVersion: '1.0.0',
        idempotencyKey,
        pseudonymousSubjectId,
        recordedAtUtc,
        clientTimezoneOffsetMinutes,
        platform,
        extractorVersion: this.extractorVersion,
        audioMetrics: Object.freeze({
          durationMs,
          sampleRateHz: buffer.sampleRateHz,
          snrDb: Number(snrDb.toFixed(2)),
        }),
        features: Object.freeze({
          mfccMean: Object.freeze(mfccMean),
          mfccStd: Object.freeze(mfccStd),
          pitchF0Hz: Number(pitchF0Hz.toFixed(2)),
          jitterPercent: Number(jitterPercent.toFixed(3)),
          shimmerPercent: Number(shimmerPercent.toFixed(3)),
        }),
      }),
    );
  }
}

export class OfflineVoiceSyncRepository {
  static FORBIDDEN_RAW_KEYS = new Set([
    'rawAudio',
    'wavBase64',
    'wavBytes',
    'pcmBytes',
    'audioBytes',
    'audioFile',
  ]);

  constructor() {
    this._entries = new Map();
  }

  get entries() {
    return Array.from(this._entries.values());
  }

  get pendingCount() {
    return this.entries.filter((e) => e.status === 'queuedOffline').length;
  }

  async enqueueAndSync(payload, { isOnline = true } = {}) {
    for (const key of Object.keys(payload || {})) {
      if (OfflineVoiceSyncRepository.FORBIDDEN_RAW_KEYS.has(key)) {
        return Result.fail('RAW_AUDIO_FORBIDDEN', 'privacy.errorRawAudioBlocked');
      }
    }
    if (this._entries.has(payload.idempotencyKey)) {
      return Result.success(this._entries.get(payload.idempotencyKey));
    }
    const entry = Object.freeze({
      payload,
      status: isOnline ? 'synced' : 'queuedOffline',
      attemptCount: 1,
    });
    this._entries.set(payload.idempotencyKey, entry);
    return Result.success(entry);
  }

  async flushOfflineQueue() {
    let flushed = 0;
    for (const [k, entry] of this._entries.entries()) {
      if (entry.status === 'queuedOffline') {
        this._entries.set(
          k,
          Object.freeze({
            payload: entry.payload,
            status: 'synced',
            attemptCount: entry.attemptCount + 1,
          }),
        );
        flushed++;
      }
    }
    return flushed;
  }
}

export class SyntheticWebRecorderGateway {
  constructor(fundamentalHz = 182) {
    this.fundamentalHz = fundamentalHz;
  }

  async captureSample({ sampleRateHz = 16000, durationMs = 5000 } = {}) {
    const count = Math.floor((sampleRateHz * durationMs) / 1000);
    const samples = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRateHz;
      samples[i] =
        (0.35 * Math.sin(2 * Math.PI * this.fundamentalHz * t) +
          0.12 * Math.sin(2 * Math.PI * this.fundamentalHz * 2 * t)) *
        (1 + 0.02 * Math.sin(2 * Math.PI * 4.5 * t));
    }
    return Result.success(new RawPcmBuffer(samples, sampleRateHz));
  }
}

export class CaptureAndExtractVoiceUseCase {
  constructor({ recorder, extractor, syncRepository, minigameRegistry }) {
    this._recorder = recorder;
    this._extractor = extractor;
    this._syncRepository = syncRepository;
    this._minigameRegistry = minigameRegistry;
  }

  async execute({
    idempotencyKey,
    pseudonymousSubjectId,
    platform = 'web',
    recordedAtUtc = new Date().toISOString(),
    clientTimezoneOffsetMinutes = -new Date().getTimezoneOffset(),
    isOnline = true,
  }) {
    const capRes = await this._recorder.captureSample();
    if (!capRes.ok) return capRes;
    const rawBuffer = capRes.value;
    try {
      const extractRes = await this._extractor.extract({
        buffer: rawBuffer,
        idempotencyKey,
        pseudonymousSubjectId,
        platform,
        recordedAtUtc,
        clientTimezoneOffsetMinutes,
      });
      if (!extractRes.ok) return extractRes;
      const syncRes = await this._syncRepository.enqueueAndSync(extractRes.value, { isOnline });
      if (!syncRes.ok) return syncRes;

      for (const engine of this._minigameRegistry.all) {
        engine.onValidRecordingCompleted({
          idempotencyKey,
          recordedAtUtc,
          clientTimezoneOffsetMinutes,
        });
      }
      return Result.success({
        payload: extractRes.value,
        syncEntry: syncRes.value,
        bufferRef: rawBuffer,
      });
    } finally {
      rawBuffer.wipe();
    }
  }
}
