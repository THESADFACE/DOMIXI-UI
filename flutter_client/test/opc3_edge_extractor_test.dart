import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:domixi_client/core/result/result.dart';
import 'package:domixi_client/features/health_screening/data/gateways/rest_health_risk_gateway.dart';
import 'package:domixi_client/features/health_screening/domain/entities/health_screening_advisory.dart';
import 'package:domixi_client/features/health_screening/domain/presenters/voice_insight_presenter.dart';
import 'package:domixi_client/features/journal/domain/entities/voice_journal_session.dart';
import 'package:domixi_client/features/voice_pipeline/data/extractors/dsp_edge_feature_extractor.dart';
import 'package:domixi_client/features/voice_pipeline/data/extractors/edge_extractor_weights_v1.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/audio_guard_report.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/raw_pcm_buffer.dart';

Float64List _synthesizeVoicedPcm(
  int sampleRateHz, {
  double durationSec = 2.2,
  double f0Hz = 165.0,
}) {
  final n = (sampleRateHz * durationSec).round();
  final out = Float64List(n);
  for (var i = 0; i < n; i++) {
    final t = i / sampleRateHz;
    final carrier = 0.65 * math.sin(2 * math.pi * f0Hz * t) +
        0.25 * math.sin(2 * math.pi * (2 * f0Hz) * t) +
        0.10 * math.sin(2 * math.pi * (3 * f0Hz) * t);
    final env = 0.85 + 0.15 * math.sin(2 * math.pi * 4.0 * t);
    out[i] = (0.35 * carrier * env).clamp(-0.95, 0.95);
  }
  return out;
}

File _resolveEdgeArtifactFile() {
  for (final candidate in const [
    '../backend_ai/artifacts/edge_voice_extractor_v1.json',
    'backend_ai/artifacts/edge_voice_extractor_v1.json',
  ]) {
    final f = File(candidate);
    if (f.existsSync()) return f;
  }
  throw StateError('Could not locate backend_ai/artifacts/edge_voice_extractor_v1.json');
}

void main() {
  group('EdgeExtractorWeightsV1 & DspEdgeFeatureExtractor', () {
    test('weights match backend_ai/artifacts/edge_voice_extractor_v1.json dimensions and values', () {
      final artifact = jsonDecode(_resolveEdgeArtifactFile().readAsStringSync())
          as Map<String, dynamic>;

      expect(EdgeExtractorWeightsV1.schemaVersion, artifact['schemaVersion']);
      expect(EdgeExtractorWeightsV1.extractorVersion, artifact['extractorVersion']);
      expect(EdgeExtractorWeightsV1.scalerMean49.length, 49);
      expect(EdgeExtractorWeightsV1.scalerStd49.length, 49);
      expect(EdgeExtractorWeightsV1.domainIndices16.length, 16);
      expect(EdgeExtractorWeightsV1.projectionWeights16x49.length, 16);
      for (final row in EdgeExtractorWeightsV1.projectionWeights16x49) {
        expect(row.length, 49);
      }
      expect(EdgeExtractorWeightsV1.projectionBias16.length, 16);

      final artMean = (artifact['scalerMean49'] as List).cast<num>();
      final artStd = (artifact['scalerStd49'] as List).cast<num>();
      final artBias = (artifact['projectionBias16'] as List).cast<num>();
      for (var i = 0; i < 49; i++) {
        expect((EdgeExtractorWeightsV1.scalerMean49[i] - artMean[i]).abs(), lessThanOrEqualTo(1e-12));
        expect((EdgeExtractorWeightsV1.scalerStd49[i] - artStd[i]).abs(), lessThanOrEqualTo(1e-12));
      }
      for (var r = 0; r < 16; r++) {
        expect((EdgeExtractorWeightsV1.projectionBias16[r] - artBias[r]).abs(), lessThanOrEqualTo(1e-12));
      }
    });

    test('const DspEdgeFeatureExtractor extracts finite VoiceFeaturePayload for 16kHz and 44.1kHz and wipes buffer', () async {
      const extractor = DspEdgeFeatureExtractor();
      expect(extractor.extractorVersion, '0.4.0');

      for (final sr in const [16000, 44100]) {
        final pcm = _synthesizeVoicedPcm(sr, durationSec: 2.2, f0Hz: 165.0);
        final buffer = RawPcmBuffer(samples: pcm, sampleRateHz: sr);

        final res = await extractor.extract(
          buffer: buffer,
          idempotencyKey: '11111111-2222-4333-8444-555555555555',
          pseudonymousSubjectId: 'subj_flutter_opc3_0001',
          platform: 'android',
          recordedAtUtc: DateTime.utc(2026, 12, 26, 12, 0, 0),
          clientTimezoneOffsetMinutes: 420,
        );

        expect(buffer.isWiped, isTrue);
        expect(() => buffer.readSamples(), throwsStateError);
        expect(res.isSuccess, isTrue);

        res.fold(
          onSuccess: (payload) {
            expect(payload.extractorVersion, '0.4.0');
            expect(payload.audioMetrics.sampleRateHz, sr);
            expect(payload.audioMetrics.durationMs, inInclusiveRange(1000, 300000));
            expect(payload.audioMetrics.snrDb.isFinite, isTrue);

            expect(payload.features.mfccMean.length, 13);
            expect(payload.features.mfccStd.length, 13);
            expect(payload.features.embedding?.length, 32);
            expect(payload.features.mfccMean.every((v) => v.isFinite), isTrue);
            expect(payload.features.mfccStd.every((v) => v.isFinite), isTrue);
            expect(payload.features.embedding!.every((v) => v.isFinite), isTrue);
            expect(payload.features.pitchF0Hz, inInclusiveRange(40.0, 1000.0));
            expect((payload.features.pitchF0Hz - 165.0).abs(), lessThanOrEqualTo(15.0));
            expect(payload.features.jitterPercent, inInclusiveRange(0.0, 100.0));
            expect(payload.features.shimmerPercent, inInclusiveRange(0.0, 100.0));
          },
          onFailure: (f) => fail('Expected success for $sr Hz, got ${f.code}'),
        );
      }
    });

    test('rejects silent, NaN, and short audio while wiping RawPcmBuffer', () async {
      const extractor = DspEdgeFeatureExtractor();

      final silentBuf = RawPcmBuffer(samples: Float64List(32000), sampleRateHz: 16000);
      final silentRes = await extractor.extract(
        buffer: silentBuf,
        idempotencyKey: 'k-silent',
        pseudonymousSubjectId: 'subj_flutter_opc3_0001',
        platform: 'ios',
        recordedAtUtc: DateTime.utc(2026, 12, 26),
        clientTimezoneOffsetMinutes: 0,
      );
      expect(silentBuf.isWiped, isTrue);
      expect(silentRes.isFailure, isTrue);
      silentRes.fold(
        onSuccess: (_) => fail('Expected SILENT_AUDIO failure'),
        onFailure: (f) => expect(f.code, 'SILENT_AUDIO'),
      );

      final nanSamples = _synthesizeVoicedPcm(16000, durationSec: 1.5);
      nanSamples[42] = double.nan;
      final nanBuf = RawPcmBuffer(samples: nanSamples, sampleRateHz: 16000);
      final nanRes = await extractor.extract(
        buffer: nanBuf,
        idempotencyKey: 'k-nan',
        pseudonymousSubjectId: 'subj_flutter_opc3_0001',
        platform: 'ios',
        recordedAtUtc: DateTime.utc(2026, 12, 26),
        clientTimezoneOffsetMinutes: 0,
      );
      expect(nanBuf.isWiped, isTrue);
      expect(nanRes.isFailure, isTrue);
      nanRes.fold(
        onSuccess: (_) => fail('Expected NON_FINITE_PCM failure'),
        onFailure: (f) => expect(f.code, 'NON_FINITE_PCM'),
      );

      final shortBuf = RawPcmBuffer(
        samples: _synthesizeVoicedPcm(16000, durationSec: 0.4),
        sampleRateHz: 16000,
      );
      final shortRes = await extractor.extract(
        buffer: shortBuf,
        idempotencyKey: 'k-short',
        pseudonymousSubjectId: 'subj_flutter_opc3_0001',
        platform: 'ios',
        recordedAtUtc: DateTime.utc(2026, 12, 26),
        clientTimezoneOffsetMinutes: 0,
      );
      expect(shortBuf.isWiped, isTrue);
      expect(shortRes.isFailure, isTrue);
      shortRes.fold(
        onSuccess: (_) => fail('Expected INVALID_DURATION failure'),
        onFailure: (f) => expect(f.code, 'INVALID_DURATION'),
      );
    });
  });

  group('RestHealthRiskGateway, RestStudyCollectionGateway & VoiceInsightPresenter', () {
    Map<String, Object> buildPayloadJson({
      double snrDb = 24.0,
      double jitter = 0.8,
      double shimmer = 1.5,
    }) {
      return {
        'schemaVersion': '1.0.0',
        'idempotencyKey': '11111111-2222-4333-8444-555555555555',
        'pseudonymousSubjectId': 'subj_flutter_opc3_0001',
        'recordedAtUtc': '2026-12-26T12:00:00.000Z',
        'clientTimezoneOffsetMinutes': 420,
        'platform': 'android',
        'extractorVersion': '0.4.0',
        'audioMetrics': {
          'durationMs': 2200,
          'sampleRateHz': 16000,
          'snrDb': snrDb,
        },
        'features': {
          'mfccMean': List<double>.filled(13, 0.0),
          'mfccStd': List<double>.filled(13, 1.0),
          'pitchF0Hz': 165.0,
          'jitterPercent': jitter,
          'shimmerPercent': shimmer,
        },
      };
    }

    Map<String, Object?> buildStudyRecord({
      bool researchOptIn = true,
      String dataMode = 'personal',
      String qcStatus = 'ready',
      bool isMedicalDiagnosis = false,
      bool includeRawAudio = false,
    }) {
      return {
        'schemaVersion': '1.0.0',
        'idempotencyKey': '22222222-3333-4444-8555-666666666666',
        'pseudonymousSubjectId': 'subj_flutter_opc3_0001',
        'researchOptIn': researchOptIn,
        'dataMode': dataMode,
        'taskId': 'daily_quest_v1',
        'qcStatus': qcStatus,
        'selfReportTags': const <String>[],
        'featurePayload': buildPayloadJson(),
        'screeningSummary': {
          'signalCode': 'screening.normal_variation',
          'confidence': 0.88,
          'analyzerVersions': {'respiratory_screening_v1': '0.4.0'},
          'isMedicalDiagnosis': isMedicalDiagnosis,
        },
        if (includeRawAudio) 'rawAudio': 'FORBIDDEN',
      };
    }

    test('RestHealthRiskGateway offline fallback matches JS parity', () async {
      final offlineClient = MockClient((_) async => throw Exception('offline'));
      final gateway = RestHealthRiskGateway(
        baseUrl: 'http://127.0.0.1:8080',
        httpClient: offlineClient,
      );

      final noisy = await gateway.screen(
        featurePayloadJson: buildPayloadJson(snrDb: 6.0, jitter: 5.0, shimmer: 9.0),
        bearerToken: 'tok',
      );
      expect(noisy.signalCode, 'screening.noisy_environment_recheck');
      expect(noisy.isMedicalDiagnosis, isFalse);

      final fatigue = await gateway.screen(
        featurePayloadJson: buildPayloadJson(snrDb: 22.0, jitter: 3.1, shimmer: 2.0),
        bearerToken: 'tok',
      );
      expect(fatigue.signalCode, 'screening.mild_vocal_fatigue_signal');
      expect(fatigue.isMedicalDiagnosis, isFalse);

      final normal = await gateway.screen(
        featurePayloadJson: buildPayloadJson(snrDb: 22.0, jitter: 0.7, shimmer: 1.5),
        bearerToken: 'tok',
      );
      expect(normal.signalCode, 'screening.normal_variation');
      expect(normal.isMedicalDiagnosis, isFalse);
    });

    test('RestStudyCollectionGateway enforces policy guards and non-blocking offline fallback', () async {
      final offlineGateway = RestStudyCollectionGateway(
        baseUrl: 'http://127.0.0.1:8080',
        httpClient: MockClient((_) async => throw Exception('offline')),
      );

      final noOptIn = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(researchOptIn: false),
        bearerToken: 'tok',
      );
      expect(noOptIn.status, StudyCollectionSubmissionStatus.blockedByPolicy);
      expect(noOptIn.reasonCode, 'CONSENT_REQUIRED');

      final demoBlocked = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(dataMode: 'demo'),
        bearerToken: 'tok',
      );
      expect(demoBlocked.status, StudyCollectionSubmissionStatus.blockedByPolicy);
      expect(demoBlocked.reasonCode, 'DEMO_DATA_EXCLUDED_FROM_STUDY');

      final qcBlocked = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(qcStatus: 'blocked'),
        bearerToken: 'tok',
      );
      expect(qcBlocked.status, StudyCollectionSubmissionStatus.blockedByPolicy);
      expect(qcBlocked.reasonCode, 'QC_BLOCKED_RECORD');

      final diagBlocked = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(isMedicalDiagnosis: true),
        bearerToken: 'tok',
      );
      expect(diagBlocked.status, StudyCollectionSubmissionStatus.blockedByPolicy);
      expect(diagBlocked.reasonCode, 'MEDICAL_DIAGNOSIS_FORBIDDEN');

      final rawBlocked = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(includeRawAudio: true),
        bearerToken: 'tok',
      );
      expect(rawBlocked.status, StudyCollectionSubmissionStatus.blockedByPolicy);
      expect(rawBlocked.reasonCode, 'RAW_AUDIO_FORBIDDEN');

      final offlineResult = await offlineGateway.submitRecord(
        studyRecordJson: buildStudyRecord(),
        bearerToken: 'tok',
      );
      expect(offlineResult.status, StudyCollectionSubmissionStatus.skippedOfflineOrError);
      expect(offlineResult.isMedicalDiagnosis, isFalse);

      final savedGateway = RestStudyCollectionGateway(
        baseUrl: 'http://127.0.0.1:8080',
        httpClient: MockClient((_) async {
          return http.Response(
            jsonEncode({
              'status': 'stored',
              'deduplicated': false,
              'idempotencyKey': '22222222-3333-4444-8555-666666666666',
              'isMedicalDiagnosis': false,
            }),
            201,
          );
        }),
      );
      final savedRes = await savedGateway.submitRecord(
        studyRecordJson: buildStudyRecord(),
        bearerToken: 'tok',
      );
      expect(savedRes.status, StudyCollectionSubmissionStatus.saved);
      expect(savedRes.isMedicalDiagnosis, isFalse);
    });

    test('VoiceInsightPresenter maps screening signal codes with isMedicalDiagnosis == false', () {
      const presenter = VoiceInsightPresenter();
      final sessions = [
        VoiceJournalSession(
          sessionId: 's2',
          idempotencyKey: 'k2',
          localDate: '2026-12-26',
          recordedAtUtc: DateTime.utc(2026, 12, 26),
          taskId: 'daily_quest_v1',
          qcStatus: AudioGuardStatus.ready,
          durationMs: 2200,
          snrDb: 22.0,
          waveformPeaks: const [0.2, 0.3],
          selfReportTags: const [],
          hasLocalAudio: true,
          isDemo: false,
        ),
        VoiceJournalSession(
          sessionId: 's1',
          idempotencyKey: 'k1',
          localDate: '2026-12-25',
          recordedAtUtc: DateTime.utc(2026, 12, 25),
          taskId: 'daily_quest_v1',
          qcStatus: AudioGuardStatus.ready,
          durationMs: 2200,
          snrDb: 23.0,
          waveformPeaks: const [0.2, 0.3],
          selfReportTags: const [],
          hasLocalAudio: true,
          isDemo: false,
        ),
      ];

      final cases = <String, InsightSourceTag>{
        'screening.respiratory_rhythm_signal': InsightSourceTag.verifiedAnalysis,
        'screening.hoarseness_vocal_signal': InsightSourceTag.verifiedAnalysis,
        'screening.mild_vocal_fatigue_signal': InsightSourceTag.verifiedAnalysis,
        'screening.noisy_environment_recheck': InsightSourceTag.insufficientData,
      };

      for (final entry in cases.entries) {
        for (final isVi in const [true, false]) {
          final cards = presenter.buildCards(
            sessions: sessions,
            isVietnamese: isVi,
            latestAdvisory: HealthScreeningAdvisory(
              signalCode: entry.key,
              confidence: 0.85,
              analyzerVersions: const {'respiratory_screening_v1': '0.4.0'},
              isMedicalDiagnosis: false,
            ),
          );
          expect(cards, isNotEmpty);
          expect(cards.first.sourceTag, entry.value);
          expect(cards.first.isMedicalDiagnosis, isFalse);
          expect(cards.first.observation.trim(), isNotEmpty);
          expect(cards.first.context.trim(), isNotEmpty);
          expect(cards.first.nextAction.trim(), isNotEmpty);
        }
      }
    });
  });
}
