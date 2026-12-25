/// Immutable non-diagnostic health screening advisory (Rule #4).
final class HealthScreeningAdvisory {
  HealthScreeningAdvisory({
    required this.signalCode,
    required this.confidence,
    required this.analyzerVersions,
    this.isMedicalDiagnosis = false,
  }) {
    if (isMedicalDiagnosis) {
      throw StateError(
        'Rule #4 violation: HealthScreeningAdvisory.isMedicalDiagnosis must always be false.',
      );
    }
  }

  final String signalCode;
  final double confidence;
  final Map<String, String> analyzerVersions;
  final bool isMedicalDiagnosis;
}

abstract interface class HealthRiskGateway {
  Future<HealthScreeningAdvisory> screen({
    required Map<String, Object> featurePayloadJson,
    required String bearerToken,
  });
}
