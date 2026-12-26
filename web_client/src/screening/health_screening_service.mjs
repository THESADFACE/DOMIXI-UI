export class HealthScreeningGateway {
  async screen(_payload, _bearerToken) {
    throw new Error('Abstract method screen() must be implemented');
  }
}

const FORBIDDEN_RAW_KEYS = new Set([
  'rawAudio',
  'wavBase64',
  'wavBytes',
  'pcmBytes',
  'audioBytes',
  'audioFile',
]);

function containsForbiddenRawKey(node) {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) {
    return node.some((item) => containsForbiddenRawKey(item));
  }
  for (const [k, v] of Object.entries(node)) {
    if (FORBIDDEN_RAW_KEYS.has(k)) return true;
    if (containsForbiddenRawKey(v)) return true;
  }
  return false;
}

export class LocalAndApiScreeningGateway extends HealthScreeningGateway {
  constructor(apiBaseUrl = 'http://127.0.0.1:8080') {
    super();
    this._apiBaseUrl = apiBaseUrl;
    this._localStudyQueue = new Map();
  }

  get localStudyQueue() {
    return Array.from(this._localStudyQueue.values());
  }

  async screen(payload, bearerToken) {
    if (typeof fetch === 'function') {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/voice/screen`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) {
            throw new Error('Rule #4 violation: isMedicalDiagnosis must be false');
          }
          return Object.freeze(data);
        }
      } catch (_) {
        // Offline / failure isolation fallback (Rule #5)
      }
    }

    const snr = payload.audioMetrics?.snrDb ?? 20;
    const jitter = payload.features?.jitterPercent ?? 0.5;
    const shimmer = payload.features?.shimmerPercent ?? 1.0;
    let signalCode = 'screening.normal_variation';
    if (snr < 8) {
      signalCode = 'screening.noisy_environment_recheck';
    } else if (jitter > 2.5 || shimmer > 6.0) {
      signalCode = 'screening.mild_vocal_fatigue_signal';
    }
    return Object.freeze({
      isMedicalDiagnosis: false,
      signalCode,
      confidence: 0.74,
      analyzerVersions: { edge_fallback: '0.4.0' },
    });
  }

  async submitStudyRecord(record, bearerToken) {
    if (!record || record.researchOptIn !== true) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'CONSENT_REQUIRED',
        idempotencyKey: record?.idempotencyKey ?? null,
        isMedicalDiagnosis: false,
      });
    }
    if (record.dataMode === 'demo') {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'DEMO_DATA_EXCLUDED_FROM_STUDY',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (record.qcStatus === 'blocked') {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'QC_BLOCKED_RECORD',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (record.screeningSummary?.isMedicalDiagnosis !== false) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'MEDICAL_DIAGNOSIS_FORBIDDEN',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }
    if (containsForbiddenRawKey(record)) {
      return Object.freeze({
        status: 'blockedByPolicy',
        reasonCode: 'RAW_AUDIO_FORBIDDEN',
        idempotencyKey: record.idempotencyKey,
        isMedicalDiagnosis: false,
      });
    }

    if (typeof fetch === 'function') {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/study/records`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify(record),
        });
        if (res.status === 201 || res.status === 200) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) {
            throw new Error('Rule #4 violation: isMedicalDiagnosis must be false');
          }
          const deduplicated = res.status === 200 || data.deduplicated === true;
          return Object.freeze({
            status: deduplicated ? 'deduplicated' : 'saved',
            deduplicated,
            idempotencyKey: data.idempotencyKey ?? record.idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
        if (res.status === 400 || res.status === 403 || res.status === 422) {
          let reasonCode = `POLICY_REJECTED_${res.status}`;
          try {
            const errData = await res.json();
            if (errData?.error) reasonCode = errData.error;
          } catch (_) {}
          return Object.freeze({
            status: 'blockedByPolicy',
            reasonCode,
            idempotencyKey: record.idempotencyKey,
            isMedicalDiagnosis: false,
          });
        }
      } catch (_) {
        // Offline / failure isolation fallback (Rule #5)
      }
    }

    this._localStudyQueue.set(record.idempotencyKey, Object.freeze({ ...record }));
    return Object.freeze({
      status: 'queuedStudyLocal',
      idempotencyKey: record.idempotencyKey,
      isMedicalDiagnosis: false,
    });
  }

  async fetchStudySummary(bearerToken) {
    if (typeof fetch === 'function') {
      try {
        const res = await fetch(`${this._apiBaseUrl}/v1/study/summary`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (data.isMedicalDiagnosis !== false) return null;
          return Object.freeze(data);
        }
      } catch (_) {
        // Non-blocking Rule #5 fallback
      }
    }
    return null;
  }
}
