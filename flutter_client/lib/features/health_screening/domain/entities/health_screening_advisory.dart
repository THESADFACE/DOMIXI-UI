/// Immutable non-diagnostic health screening advisory (Rule #4).
final class HealthScreeningAdvisory {
  HealthScreeningAdvisory({
    required this.signalCode,
    required this.confidence,
    required this.analyzerVersions,
    this.isMedicalDiagnosis = false,
    this.advisoryVi,
    this.advisoryEn,
    this.signals,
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
  final String? advisoryVi;
  final String? advisoryEn;
  final List<Map<String, Object?>>? signals;
}

abstract interface class HealthRiskGateway {
  Future<HealthScreeningAdvisory> screen({
    required Map<String, Object> featurePayloadJson,
    required String bearerToken,
  });
}

enum StudyCollectionSubmissionStatus {
  saved,
  deduplicated,
  skippedOfflineOrError,
  blockedByPolicy,
}

/// Non-blocking result returned by [StudyCollectionGateway.submitRecord] (Rule #5).
final class StudyCollectionSubmissionResult {
  StudyCollectionSubmissionResult({
    required this.status,
    this.idempotencyKey,
    this.reasonCode,
    this.isMedicalDiagnosis = false,
  }) {
    if (isMedicalDiagnosis) {
      throw StateError(
        'Rule #4 violation: StudyCollectionSubmissionResult.isMedicalDiagnosis must always be false.',
      );
    }
  }

  final StudyCollectionSubmissionStatus status;
  final String? idempotencyKey;
  final String? reasonCode;
  final bool isMedicalDiagnosis;
}

/// Anonymized aggregate study summary returned by `GET /v1/study/summary`.
final class StudyCollectionSummary {
  StudyCollectionSummary({
    required this.totalRecords,
    Map<String, int> byTask = const {},
    Map<String, int> byQcStatus = const {},
    Map<String, int> bySignalCode = const {},
    Map<String, int> bySelfReportTag = const {},
    this.isMedicalDiagnosis = false,
  })  : byTask = Map<String, int>.unmodifiable(byTask),
        byQcStatus = Map<String, int>.unmodifiable(byQcStatus),
        bySignalCode = Map<String, int>.unmodifiable(bySignalCode),
        bySelfReportTag = Map<String, int>.unmodifiable(bySelfReportTag) {
    if (isMedicalDiagnosis) {
      throw StateError(
        'Rule #4 violation: StudyCollectionSummary.isMedicalDiagnosis must always be false.',
      );
    }
  }

  final int totalRecords;
  final Map<String, int> byTask;
  final Map<String, int> byQcStatus;
  final Map<String, int> bySignalCode;
  final Map<String, int> bySelfReportTag;
  final bool isMedicalDiagnosis;
}

/// Opt-in pseudonymized study collection gateway (`POST /v1/study/records`, `GET /v1/study/summary`).
abstract interface class StudyCollectionGateway {
  Future<StudyCollectionSubmissionResult> submitRecord({
    required Map<String, Object?> studyRecordJson,
    required String bearerToken,
  });

  Future<StudyCollectionSummary?> fetchSummary({
    required String bearerToken,
  });
}
