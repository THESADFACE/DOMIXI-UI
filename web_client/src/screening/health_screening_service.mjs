export class HealthScreeningGateway {
  async screen(_payload, _bearerToken) {
    throw new Error('Abstract method screen() must be implemented');
  }
}

export class LocalAndApiScreeningGateway extends HealthScreeningGateway {
  constructor(apiBaseUrl = 'http://127.0.0.1:8080') {
    super();
    this._apiBaseUrl = apiBaseUrl;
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
    let signalCode = 'screening.normal_variation';
    if (snr < 8) {
      signalCode = 'screening.noisy_environment_recheck';
    } else if (jitter > 2.5) {
      signalCode = 'screening.mild_vocal_fatigue_signal';
    }
    return Object.freeze({
      isMedicalDiagnosis: false,
      signalCode,
      confidence: 0.74,
      analyzerVersions: { edge_fallback: '0.2.0' },
    });
  }
}
