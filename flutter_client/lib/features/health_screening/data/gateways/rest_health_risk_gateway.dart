import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../domain/entities/health_screening_advisory.dart';

/// HTTP gateway sending ONLY anonymized feature JSON (0 bytes raw audio)
/// with Bearer JWT authentication to Python AI Service.
final class RestHealthRiskGateway implements HealthRiskGateway {
  RestHealthRiskGateway({
    required this.baseUrl,
    http.Client? httpClient,
  }) : _client = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _client;

  @override
  Future<HealthScreeningAdvisory> screen({
    required Map<String, Object> featurePayloadJson,
    required String bearerToken,
  }) async {
    try {
      final response = await _client
          .post(
            Uri.parse('$baseUrl/v1/voice/screen'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $bearerToken',
            },
            body: jsonEncode(featurePayloadJson),
          )
          .timeout(const Duration(seconds: 3));

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body) as Map<String, dynamic>;
        if (decoded['isMedicalDiagnosis'] == true) {
          throw StateError(
            'Rule #4 violation: API returned isMedicalDiagnosis=true',
          );
        }
        final versions =
            (decoded['analyzerVersions'] as Map<String, dynamic>? ?? {})
                .map((k, v) => MapEntry(k, v.toString()));
        final rawSignals = decoded['signals'] as List<dynamic>?;
        final parsedSignals = rawSignals
            ?.whereType<Map<String, dynamic>>()
            .map((item) => Map<String, Object?>.unmodifiable(item))
            .toList(growable: false);
        return HealthScreeningAdvisory(
          signalCode: decoded['signalCode']?.toString() ??
              'screening.normal_variation',
          confidence: (decoded['confidence'] as num?)?.toDouble() ?? 0.5,
          analyzerVersions: versions,
          isMedicalDiagnosis: false,
          advisoryVi: decoded['advisoryVi']?.toString(),
          advisoryEn: decoded['advisoryEn']?.toString(),
          signals: parsedSignals,
        );
      }
    } catch (_) {
      // Failure isolation (Rule #5): fallback advisory without crashing client or losing streak.
    }

    final audioMetrics =
        featurePayloadJson['audioMetrics'] as Map<String, dynamic>?;
    final features = featurePayloadJson['features'] as Map<String, dynamic>?;
    final snrDb = (audioMetrics?['snrDb'] as num?)?.toDouble() ?? 20.0;
    final jitterPercent =
        (features?['jitterPercent'] as num?)?.toDouble() ?? 0.5;
    final shimmerPercent =
        (features?['shimmerPercent'] as num?)?.toDouble() ?? 1.0;

    var signalCode = 'screening.normal_variation';
    if (snrDb < 8.0) {
      signalCode = 'screening.noisy_environment_recheck';
    } else if (jitterPercent > 2.5 || shimmerPercent > 6.0) {
      signalCode = 'screening.mild_vocal_fatigue_signal';
    }

    return HealthScreeningAdvisory(
      signalCode: signalCode,
      confidence: 0.72,
      analyzerVersions: const {'local_fallback': '0.4.0'},
      isMedicalDiagnosis: false,
    );
  }
}

/// HTTP gateway for opt-in pseudonymized study collection (`POST /v1/study/records`,
/// `GET /v1/study/summary`) with strict Rule #4 policy guard and Rule #5 non-blocking isolation.
final class RestStudyCollectionGateway implements StudyCollectionGateway {
  RestStudyCollectionGateway({
    required this.baseUrl,
    http.Client? httpClient,
  }) : _client = httpClient ?? http.Client();

  static const Set<String> _forbiddenRawKeys = <String>{
    'rawAudio',
    'wavBase64',
    'wavBytes',
    'pcmBytes',
    'audioBytes',
    'audioFile',
  };

  final String baseUrl;
  final http.Client _client;

  bool _containsForbiddenKey(Object? node) {
    if (node is Map) {
      for (final entry in node.entries) {
        if (_forbiddenRawKeys.contains(entry.key.toString())) return true;
        if (_containsForbiddenKey(entry.value)) return true;
      }
    } else if (node is List) {
      for (final item in node) {
        if (_containsForbiddenKey(item)) return true;
      }
    }
    return false;
  }

  @override
  Future<StudyCollectionSubmissionResult> submitRecord({
    required Map<String, Object?> studyRecordJson,
    required String bearerToken,
  }) async {
    final idempotencyKey = studyRecordJson['idempotencyKey']?.toString();
    if (studyRecordJson['researchOptIn'] != true) {
      return StudyCollectionSubmissionResult(
        status: StudyCollectionSubmissionStatus.blockedByPolicy,
        idempotencyKey: idempotencyKey,
        reasonCode: 'CONSENT_REQUIRED',
      );
    }
    if (studyRecordJson['dataMode'] == 'demo') {
      return StudyCollectionSubmissionResult(
        status: StudyCollectionSubmissionStatus.blockedByPolicy,
        idempotencyKey: idempotencyKey,
        reasonCode: 'DEMO_DATA_EXCLUDED_FROM_STUDY',
      );
    }
    if (studyRecordJson['qcStatus'] == 'blocked') {
      return StudyCollectionSubmissionResult(
        status: StudyCollectionSubmissionStatus.blockedByPolicy,
        idempotencyKey: idempotencyKey,
        reasonCode: 'QC_BLOCKED_RECORD',
      );
    }
    final summary = studyRecordJson['screeningSummary'];
    if (summary is! Map || summary['isMedicalDiagnosis'] != false) {
      return StudyCollectionSubmissionResult(
        status: StudyCollectionSubmissionStatus.blockedByPolicy,
        idempotencyKey: idempotencyKey,
        reasonCode: 'MEDICAL_DIAGNOSIS_FORBIDDEN',
      );
    }
    if (_containsForbiddenKey(studyRecordJson)) {
      return StudyCollectionSubmissionResult(
        status: StudyCollectionSubmissionStatus.blockedByPolicy,
        idempotencyKey: idempotencyKey,
        reasonCode: 'RAW_AUDIO_FORBIDDEN',
      );
    }

    try {
      final response = await _client
          .post(
            Uri.parse('$baseUrl/v1/study/records'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $bearerToken',
            },
            body: jsonEncode(studyRecordJson),
          )
          .timeout(const Duration(seconds: 3));

      if (response.statusCode == 201 || response.statusCode == 200) {
        final decoded = jsonDecode(response.body) as Map<String, dynamic>;
        final deduplicated =
            response.statusCode == 200 || decoded['deduplicated'] == true;
        return StudyCollectionSubmissionResult(
          status: deduplicated
              ? StudyCollectionSubmissionStatus.deduplicated
              : StudyCollectionSubmissionStatus.saved,
          idempotencyKey: decoded['idempotencyKey']?.toString() ?? idempotencyKey,
        );
      }

      if (response.statusCode == 400 ||
          response.statusCode == 403 ||
          response.statusCode == 422) {
        String reason = 'POLICY_REJECTED_${response.statusCode}';
        try {
          final decoded = jsonDecode(response.body) as Map<String, dynamic>;
          reason = decoded['error']?.toString() ?? reason;
        } catch (_) {}
        return StudyCollectionSubmissionResult(
          status: StudyCollectionSubmissionStatus.blockedByPolicy,
          idempotencyKey: idempotencyKey,
          reasonCode: reason,
        );
      }
    } catch (_) {
      // Failure isolation (Rule #5): never crash journal save or streak on network/server failure.
    }

    return StudyCollectionSubmissionResult(
      status: StudyCollectionSubmissionStatus.skippedOfflineOrError,
      idempotencyKey: idempotencyKey,
      reasonCode: 'OFFLINE_OR_UNAVAILABLE',
    );
  }

  @override
  Future<StudyCollectionSummary?> fetchSummary({
    required String bearerToken,
  }) async {
    try {
      final response = await _client
          .get(
            Uri.parse('$baseUrl/v1/study/summary'),
            headers: {
              'Authorization': 'Bearer $bearerToken',
            },
          )
          .timeout(const Duration(seconds: 3));

      if (response.statusCode == 200) {
        final decoded = jsonDecode(response.body) as Map<String, dynamic>;
        if (decoded['isMedicalDiagnosis'] == true) {
          return null;
        }
        Map<String, int> intMap(String key) {
          final raw = decoded[key] as Map<String, dynamic>? ?? const {};
          return raw.map((k, v) => MapEntry(k, (v as num).toInt()));
        }

        return StudyCollectionSummary(
          totalRecords: (decoded['totalRecords'] as num?)?.toInt() ?? 0,
          byTask: intMap('byTask'),
          byQcStatus: intMap('byQcStatus'),
          bySignalCode: intMap('bySignalCode'),
          bySelfReportTag: intMap('bySelfReportTag'),
          isMedicalDiagnosis: false,
        );
      }
    } catch (_) {
      // Non-blocking Rule #5 isolation
    }
    return null;
  }
}
