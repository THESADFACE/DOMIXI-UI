/// Immutable payload matching `docs/contracts/voice_feature_payload.schema.json` (v1.0.0).
/// Strictly prohibits any raw audio fields (Rule #4 & Rule #5).
final class AudioMetrics {
  const AudioMetrics({
    required this.durationMs,
    required this.sampleRateHz,
    required this.snrDb,
  });

  final int durationMs;
  final int sampleRateHz;
  final double snrDb;

  Map<String, Object> toJson() => {
        'durationMs': durationMs,
        'sampleRateHz': sampleRateHz,
        'snrDb': snrDb,
      };
}

final class AcousticFeatures {
  const AcousticFeatures({
    required this.mfccMean,
    required this.mfccStd,
    required this.pitchF0Hz,
    required this.jitterPercent,
    required this.shimmerPercent,
    this.embedding,
  });

  final List<double> mfccMean;
  final List<double> mfccStd;
  final double pitchF0Hz;
  final double jitterPercent;
  final double shimmerPercent;
  final List<double>? embedding;

  Map<String, Object> toJson() => {
        'mfccMean': List<double>.unmodifiable(mfccMean),
        'mfccStd': List<double>.unmodifiable(mfccStd),
        'pitchF0Hz': pitchF0Hz,
        'jitterPercent': jitterPercent,
        'shimmerPercent': shimmerPercent,
        if (embedding != null)
          'embedding': List<double>.unmodifiable(embedding!),
      };
}

final class VoiceFeaturePayload {
  const VoiceFeaturePayload({
    required this.idempotencyKey,
    required this.pseudonymousSubjectId,
    required this.recordedAtUtc,
    required this.clientTimezoneOffsetMinutes,
    required this.platform,
    required this.extractorVersion,
    required this.audioMetrics,
    required this.features,
  });

  static const String schemaVersion = '1.0.0';

  final String idempotencyKey;
  final String pseudonymousSubjectId;
  final DateTime recordedAtUtc;
  final int clientTimezoneOffsetMinutes;
  final String platform;
  final String extractorVersion;
  final AudioMetrics audioMetrics;
  final AcousticFeatures features;

  Map<String, Object> toJson() => {
        'schemaVersion': schemaVersion,
        'idempotencyKey': idempotencyKey,
        'pseudonymousSubjectId': pseudonymousSubjectId,
        'recordedAtUtc': recordedAtUtc.toUtc().toIso8601String(),
        'clientTimezoneOffsetMinutes': clientTimezoneOffsetMinutes,
        'platform': platform,
        'extractorVersion': extractorVersion,
        'audioMetrics': audioMetrics.toJson(),
        'features': features.toJson(),
      };
}
