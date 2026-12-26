(function () {
  'use strict';

  const MAX_WAV_BYTES = 15 * 1024 * 1024;
  const SUPPORTED_RATES = [16000, 22050, 44100, 48000];

  let _stream = null;
  let _audioCtx = null;
  let _source = null;
  let _processor = null;
  let _zeroGain = null;
  let _chunks = [];
  let _sampleRate = 16000;
  let _recording = false;
  let _liveLevel = 0;

  let _audioEl = null;
  let _activeObjectUrl = null;
  let _progressTimer = null;

  function _wipeAndCleanupMic() {
    _recording = false;
    _liveLevel = 0;
    try {
      for (let i = 0; i < _chunks.length; i++) {
        if (_chunks[i] && typeof _chunks[i].fill === 'function') {
          _chunks[i].fill(0);
        }
      }
    } catch (_) {}
    _chunks = [];
    try {
      if (_processor) {
        _processor.onaudioprocess = null;
        _processor.disconnect();
      }
    } catch (_) {}
    try {
      if (_source) _source.disconnect();
    } catch (_) {}
    try {
      if (_zeroGain) _zeroGain.disconnect();
    } catch (_) {}
    try {
      if (_audioCtx && _audioCtx.state !== 'closed') {
        _audioCtx.close();
      }
    } catch (_) {}
    try {
      if (_stream && typeof _stream.getTracks === 'function') {
        _stream.getTracks().forEach((t) => t.stop());
      }
    } catch (_) {}
    _processor = null;
    _source = null;
    _zeroGain = null;
    _audioCtx = null;
    _stream = null;
  }

  function _resampleLinear(input, fromRate, toRate) {
    if (!input || input.length === 0 || fromRate === toRate) return input;
    const outLen = Math.round((input.length * toRate) / fromRate);
    const out = new Float32Array(outLen);
    const ratio = fromRate / toRate;
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx0 = Math.floor(pos);
      const idx1 = Math.min(idx0 + 1, input.length - 1);
      const frac = pos - idx0;
      out[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
    }
    return out;
  }

  function _encodePcmToWav(samples, sampleRateHz) {
    const len = samples.length;
    const buffer = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buffer);
    const writeStr = (offset, s) => {
      for (let i = 0; i < s.length; i++) {
        view.setUint8(offset + i, s.charCodeAt(i));
      }
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + len * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRateHz, true);
    view.setUint32(28, sampleRateHz * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const s = samples[i];
      const clamped = Number.isFinite(s) ? Math.max(-1, Math.min(1, s)) : 0;
      view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    }
    return new Uint8Array(buffer);
  }

  function isSupported() {
    return Boolean(
      typeof navigator !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function',
    );
  }

  async function startMic() {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (typeof window !== 'undefined' && window.isSecureContext === false && !isLocalhost) {
      return 'MIC_INSECURE_CONTEXT';
    }
    if (!isSupported()) {
      return 'MIC_UNAVAILABLE';
    }

    _wipeAndCleanupMic();

    try {
      try {
        _stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (constraintErr) {
        if (
          constraintErr &&
          (constraintErr.name === 'NotAllowedError' ||
            constraintErr.name === 'PermissionDeniedError' ||
            constraintErr.name === 'NotFoundError')
        ) {
          throw constraintErr;
        }
        _stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        _wipeAndCleanupMic();
        return 'MIC_UNAVAILABLE';
      }

      try {
        _audioCtx = new AudioCtx({ sampleRate: 16000 });
      } catch (_) {
        _audioCtx = new AudioCtx();
      }

      if (_audioCtx.state === 'suspended') {
        await _audioCtx.resume();
      }

      _sampleRate = _audioCtx.sampleRate || 16000;
      _source = _audioCtx.createMediaStreamSource(_stream);
      _processor = _audioCtx.createScriptProcessor(4096, 1, 1);
      // Route through a silent GainNode (gain = 0) to prevent speaker echo feedback.
      _zeroGain = _audioCtx.createGain();
      _zeroGain.gain.value = 0;

      _chunks = [];
      _recording = true;
      _liveLevel = 0;

      _processor.onaudioprocess = (ev) => {
        if (!_recording) return;
        const input = ev.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          const v = input[i];
          copy[i] = v;
          sumSq += v * v;
        }
        _chunks.push(copy);
        const rms = Math.sqrt(sumSq / Math.max(1, input.length));
        _liveLevel = Math.max(0, Math.min(1, rms * 5.0));
      };

      _source.connect(_processor);
      _processor.connect(_zeroGain);
      _zeroGain.connect(_audioCtx.destination);
      return 'OK';
    } catch (err) {
      _wipeAndCleanupMic();
      const name = err && err.name ? String(err.name) : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return 'MIC_DENIED';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return 'MIC_NOT_FOUND';
      }
      return 'MIC_ERROR';
    }
  }

  function getLiveLevel() {
    return _recording ? _liveLevel : 0;
  }

  async function stopMic() {
    let merged = null;
    let resampled = null;
    try {
      _recording = false;
      const total = _chunks.reduce((acc, c) => acc + c.length, 0);
      if (total === 0) return null;

      merged = new Float32Array(total);
      let offset = 0;
      for (let i = 0; i < _chunks.length; i++) {
        merged.set(_chunks[i], offset);
        offset += _chunks[i].length;
      }

      const targetRate = SUPPORTED_RATES.includes(_sampleRate) ? _sampleRate : 16000;
      resampled = targetRate === _sampleRate ? merged : _resampleLinear(merged, _sampleRate, targetRate);
      return _encodePcmToWav(resampled, targetRate);
    } finally {
      // Rule #4: Zero all raw PCM buffers in RAM immediately.
      try {
        if (merged) merged.fill(0);
        if (resampled && resampled !== merged) resampled.fill(0);
      } catch (_) {}
      _wipeAndCleanupMic();
    }
  }

  function cancelMic() {
    _wipeAndCleanupMic();
  }

  function pickWavFile() {
    return new Promise((resolve) => {
      if (typeof document === 'undefined') {
        resolve(null);
        return;
      }
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.wav,audio/wav,audio/x-wav';
      input.style.display = 'none';

      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('focus', onWindowFocus);
        try {
          input.remove();
        } catch (_) {}
        resolve(result);
      };

      const onWindowFocus = () => {
        setTimeout(() => {
          if (!settled && (!input.files || input.files.length === 0)) {
            finish(null);
          }
        }, 400);
      };

      input.addEventListener('cancel', () => finish(null));
      input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file || file.size > MAX_WAV_BYTES) {
          finish(null);
          return;
        }
        try {
          const arrBuf = await file.arrayBuffer();
          finish(new Uint8Array(arrBuf));
        } catch (_) {
          finish(null);
        }
      });

      document.body.appendChild(input);
      window.addEventListener('focus', onWindowFocus, { once: true });
      // Invoke synchronously inside the user gesture so Safari/Chrome never block the picker.
      input.click();
    });
  }

  function stopPlayback() {
    if (_progressTimer !== null) {
      clearInterval(_progressTimer);
      _progressTimer = null;
    }
    try {
      if (_audioEl) {
        _audioEl.pause();
        _audioEl.src = '';
        _audioEl = null;
      }
    } catch (_) {}
    try {
      if (_activeObjectUrl && typeof URL !== 'undefined') {
        URL.revokeObjectURL(_activeObjectUrl);
        _activeObjectUrl = null;
      }
    } catch (_) {}
  }

  async function playWavBytes(bytes, onProgress, onEnded) {
    stopPlayback();
    if (!bytes || typeof Blob === 'undefined' || typeof Audio === 'undefined') {
      return false;
    }
    try {
      const copy = new Uint8Array(bytes);
      const blob = new Blob([copy], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      _activeObjectUrl = url;
      const audio = new Audio(url);
      _audioEl = audio;

      const emitProgress = () => {
        if (audio && audio.duration > 0 && Number.isFinite(audio.duration)) {
          const p = Math.max(0, Math.min(1, audio.currentTime / audio.duration));
          if (typeof onProgress === 'function') onProgress(p);
        }
      };

      const finish = () => {
        stopPlayback();
        if (typeof onEnded === 'function') onEnded();
      };

      audio.addEventListener('timeupdate', emitProgress);
      audio.addEventListener('ended', finish);
      audio.addEventListener('error', finish);

      _progressTimer = setInterval(emitProgress, 80);
      await audio.play();
      return true;
    } catch (_) {
      stopPlayback();
      return false;
    }
  }

  function downloadJson(filename, jsonText) {
    if (typeof document === 'undefined' || typeof Blob === 'undefined') {
      return false;
    }
    try {
      const blob = new Blob([String(jsonText || '')], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = String(filename || 'domixi_export.json');
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch (_) {}
      }, 500);
      return true;
    } catch (_) {
      return false;
    }
  }

  window.DomixiWebAudio = {
    isSupported,
    startMic,
    getLiveLevel,
    stopMic,
    cancelMic,
    pickWavFile,
    playWavBytes,
    stopPlayback,
    downloadJson,
  };
})();
