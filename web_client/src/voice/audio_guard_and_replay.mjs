import { Result } from '../core/result.mjs';
import { RawPcmBuffer } from './edge_audio_pipeline.mjs';

/**
 * Pure-JS 16-bit mono RIFF/WAVE encoder & strict validator/decoder.
 * Used strictly on-device for Instant Replay, WAV upload fallback, and local A/B Replay.
 */
export class WavCodec {
  static MAX_WAV_BYTES = 15 * 1024 * 1024;

  static encodePcmToWav(samples, sampleRateHz = 16000) {
    const len = samples.length;
    const buffer = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + len * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, sampleRateHz, true);
    view.setUint32(28, sampleRateHz * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i] || 0));
      view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    }
    return new Uint8Array(buffer);
  }

  static decodeWavBuffer(arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength < 44 || arrayBuffer.byteLength > WavCodec.MAX_WAV_BYTES) {
      return Result.fail('INVALID_WAV_SIZE', 'guard.summaryBlocked');
    }
    const view = new DataView(arrayBuffer);
    const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
    if (riff !== 'RIFF' || wave !== 'WAVE') {
      return Result.fail('INVALID_WAV_HEADER', 'guard.summaryBlocked');
    }
    const audioFormat = view.getUint16(20, true);
    const numChannels = view.getUint16(22, true);
    const sampleRateHz = view.getUint32(24, true);
    const bitsPerSample = view.getUint16(34, true);
    if (audioFormat !== 1 || bitsPerSample !== 16 || numChannels < 1 || numChannels > 2) {
      return Result.fail('UNSUPPORTED_WAV_FORMAT', 'guard.summaryBlocked');
    }

    // Locate 'data' chunk
    let offset = 12;
    let dataOffset = -1;
    let dataSize = 0;
    while (offset + 8 <= view.byteLength) {
      const chunkId = String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3),
      );
      const chunkSize = view.getUint32(offset + 4, true);
      if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, view.byteLength - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
    if (dataOffset < 0 || dataSize < 2) {
      return Result.fail('MISSING_WAV_DATA', 'guard.summaryBlocked');
    }

    const frameCount = Math.floor(dataSize / (2 * numChannels));
    const samples = new Float32Array(frameCount);
    for (let i = 0; i < frameCount; i++) {
      let mono = 0;
      for (let ch = 0; ch < numChannels; ch++) {
        mono += view.getInt16(dataOffset + (i * numChannels + ch) * 2, true) / 0x8000;
      }
      samples[i] = mono / numChannels;
    }
    const supportedRates = [16000, 22050, 44100, 48000];
    const normalizedRate = supportedRates.includes(sampleRateHz) ? sampleRateHz : 16000;
    return Result.success({ samples, sampleRateHz: normalizedRate });
  }
}

/**
 * Audio Guard QC Evaluator (REQ-VOICE-03).
 * Evaluates raw PCM on-device for duration, finite values, silence, clipping, and SNR.
 */
export class AudioGuardEvaluator {
  static computeWaveformPeaks(samples, bars = 48) {
    const peaks = [];
    const blockSize = Math.max(1, Math.floor(samples.length / bars));
    for (let b = 0; b < bars; b++) {
      const start = b * blockSize;
      const end = Math.min(samples.length, start + blockSize);
      let maxVal = 0;
      for (let i = start; i < end; i++) {
        const a = Math.abs(samples[i] || 0);
        if (a > maxVal) maxVal = a;
      }
      peaks.push(Number(Math.min(1, maxVal).toFixed(3)));
    }
    return Object.freeze(peaks);
  }

  evaluate(rawBuffer) {
    const samples = rawBuffer.readSamples();
    const durationMs = rawBuffer.durationMs;
    const durationOk = durationMs >= 1000 && durationMs <= 300000;

    let finiteOk = true;
    let sumSq = 0;
    let noiseSq = 0;
    let clippedCount = 0;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (!Number.isFinite(s)) {
        finiteOk = false;
        break;
      }
      sumSq += s * s;
      const abs = Math.abs(s);
      if (abs >= 0.99) clippedCount++;
      if (abs < 0.02) noiseSq += s * s;
    }

    const rms = finiteOk ? Math.sqrt(sumSq / Math.max(1, samples.length)) : 0;
    const silenceOk = finiteOk && rms >= 0.008;
    const clippingPercent = finiteOk ? Number(((clippedCount / Math.max(1, samples.length)) * 100).toFixed(2)) : 100;
    const clippingOk = clippingPercent < 2.0;
    const noiseRms = Math.max(1e-5, Math.sqrt(noiseSq / Math.max(1, samples.length)));
    const snrDb = finiteOk && rms > 0 ? Number(Math.max(-30, Math.min(120, 20 * Math.log10(rms / noiseRms))).toFixed(2)) : -30;
    const snrOk = snrDb >= 8.0;

    let status = 'ready';
    let summaryKey = 'guard.summaryReady';
    if (!finiteOk || !durationOk || !silenceOk) {
      status = 'blocked';
      summaryKey = 'guard.summaryBlocked';
    } else if (!clippingOk || !snrOk) {
      status = 'recheck';
      summaryKey = 'guard.summaryRecheck';
    }

    return Object.freeze({
      status,
      summaryKey,
      durationMs,
      snrDb,
      clippingPercent,
      rms: Number(rms.toFixed(4)),
      checks: Object.freeze({
        durationOk,
        finiteOk,
        silenceOk,
        clippingOk,
        snrOk,
      }),
      waveformPeaks: finiteOk ? AudioGuardEvaluator.computeWaveformPeaks(samples) : Object.freeze(Array(48).fill(0.05)),
    });
  }
}

/**
 * Abstract Local-Only Audio Replay Store (Rule #4: 0 bytes ever leave device).
 */
export class LocalAudioReplayStore {
  async saveWav(_mode, _sessionId, _wavBytes) {
    throw new Error('Abstract method saveWav() must be implemented');
  }
  async getWav(_mode, _sessionId) {
    throw new Error('Abstract method getWav() must be implemented');
  }
  async deleteWav(_mode, _sessionId) {
    throw new Error('Abstract method deleteWav() must be implemented');
  }
  async clearMode(_mode) {
    throw new Error('Abstract method clearMode() must be implemented');
  }
}

export class InMemoryAudioReplayStore extends LocalAudioReplayStore {
  constructor() {
    super();
    this._map = new Map();
  }

  _key(mode, sessionId) {
    return `${mode}::${sessionId}`;
  }

  async saveWav(mode, sessionId, wavBytes) {
    this._map.set(this._key(mode, sessionId), new Uint8Array(wavBytes));
  }

  async getWav(mode, sessionId) {
    return this._map.get(this._key(mode, sessionId)) ?? null;
  }

  async deleteWav(mode, sessionId) {
    this._map.delete(this._key(mode, sessionId));
  }

  async clearMode(mode) {
    const prefix = `${mode}::`;
    for (const key of Array.from(this._map.keys())) {
      if (key.startsWith(prefix)) this._map.delete(key);
    }
  }
}

export class IndexedDbAudioReplayStore extends LocalAudioReplayStore {
  constructor(dbName = 'domixi_local_replay_v1') {
    super();
    this._dbName = dbName;
    this._fallback = new InMemoryAudioReplayStore();
  }

  _openDb() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(this._dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('audio_blobs')) {
            db.createObjectStore('audio_blobs');
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async saveWav(mode, sessionId, wavBytes) {
    await this._fallback.saveWav(mode, sessionId, wavBytes);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        tx.objectStore('audio_blobs').put(new Uint8Array(wavBytes), `${mode}::${sessionId}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async getWav(mode, sessionId) {
    const mem = await this._fallback.getWav(mode, sessionId);
    if (mem) return mem;
    const db = await this._openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readonly');
        const req = tx.objectStore('audio_blobs').get(`${mode}::${sessionId}`);
        req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result) : null);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }

  async deleteWav(mode, sessionId) {
    await this._fallback.deleteWav(mode, sessionId);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        tx.objectStore('audio_blobs').delete(`${mode}::${sessionId}`);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }

  async clearMode(mode) {
    await this._fallback.clearMode(mode);
    const db = await this._openDb();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction('audio_blobs', 'readwrite');
        const store = tx.objectStore('audio_blobs');
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (cursor) {
            if (String(cursor.key).startsWith(`${mode}::`)) cursor.delete();
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_) {
        resolve();
      }
    });
  }
}

/**
 * Live Browser Microphone Gateway with clean fallback to synthetic/WAV capture.
 */
export class BrowserMicRecorderGateway {
  constructor() {
    this._stream = null;
    this._audioCtx = null;
    this._processor = null;
    this._chunks = [];
    this._sampleRate = 16000;
    this._recording = false;
  }

  get isRecording() {
    return this._recording;
  }

  async start() {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return Result.fail('MIC_UNAVAILABLE', 'recorder.micError');
    }
    try {
      this._stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this._audioCtx = new AudioCtx({ sampleRate: 16000 });
      this._sampleRate = this._audioCtx.sampleRate || 16000;
      const source = this._audioCtx.createMediaStreamSource(this._stream);
      this._processor = this._audioCtx.createScriptProcessor(4096, 1, 1);
      this._chunks = [];
      this._processor.onaudioprocess = (ev) => {
        if (!this._recording) return;
        this._chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      };
      source.connect(this._processor);
      this._processor.connect(this._audioCtx.destination);
      this._recording = true;
      return Result.success(true);
    } catch (_) {
      this._cleanup();
      return Result.fail('MIC_DENIED', 'recorder.micError');
    }
  }

  async stop() {
    this._recording = false;
    const total = this._chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(total);
    let offset = 0;
    for (const chunk of this._chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    const rate = [16000, 22050, 44100, 48000].includes(this._sampleRate) ? this._sampleRate : 16000;
    this._cleanup();
    if (merged.length === 0) {
      return Result.fail('EMPTY_CAPTURE', 'guard.summaryBlocked');
    }
    return Result.success(new RawPcmBuffer(merged, rate));
  }

  _cleanup() {
    try { this._processor?.disconnect(); } catch (_) {}
    try { this._audioCtx?.close(); } catch (_) {}
    try { this._stream?.getTracks?.().forEach((t) => t.stop()); } catch (_) {}
    this._processor = null;
    this._audioCtx = null;
    this._stream = null;
    this._chunks = [];
    this._recording = false;
  }

  static generateSyntheticSample({ fundamentalHz = 185, durationMs = 3200, noiseLevel = 0.005, sampleRateHz = 16000 } = {}) {
    const count = Math.floor((sampleRateHz * durationMs) / 1000);
    const samples = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / sampleRateHz;
      const env = Math.sin(Math.PI * Math.min(1, t / (durationMs / 1000))) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 2.2 * t));
      const tone =
        0.34 * Math.sin(2 * Math.PI * fundamentalHz * t) +
        0.14 * Math.sin(2 * Math.PI * fundamentalHz * 2 * t) +
        0.06 * Math.sin(2 * Math.PI * fundamentalHz * 3 * t);
      const pseudoNoise = noiseLevel * Math.sin(i * 12.9898) * Math.cos(i * 78.233);
      samples[i] = tone * env + pseudoNoise;
    }
    return new RawPcmBuffer(samples, sampleRateHz);
  }
}
