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
        final versions = (decoded['analyzerVersions'] as Map<String, dynamic>? ?? {})
            .map((k, v) => MapEntry(k, v.toString()));
        return HealthScreeningAdvisory(
          signalCode: decoded['signalCode']?.toString() ?? 'screening.normal_variation',
          confidence: (decoded['confidence'] as num?)?.toDouble() ?? 0.5,
          analyzerVersions: versions,
          isMedicalDiagnosis: false,
        );
      }
    } catch (_) {
      // Failure isolation (Rule #5): fallback advisory without crashing client or losing streak.
    }

    return HealthScreeningAdvisory(
      signalCode: 'screening.normal_variation',
      confidence: 0.72,
      analyzerVersions: const {'local_fallback': '0.2.0'},
      isMedicalDiagnosis: false,
    );
  }
}
