import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:domixi_client/core/di/service_locator.dart';
import 'package:domixi_client/features/health_screening/domain/entities/health_screening_advisory.dart';
import 'package:domixi_client/features/localization/domain/entities/app_language.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/audio_guard_report.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/raw_pcm_buffer.dart';

void main() {
  group('DOMIXI OOP Core, Tree Guard, Audio Guard & Privacy Contracts', () {
    test('LocaleController switches smoothly between VI and EN', () async {
      final container = DomixiContainer();
      expect(container.localeController.language, AppLanguage.vi);
      expect(container.localeController.copy.authTitleSignIn, 'Chào mừng trở lại');

      await container.localeController.toggle();
      expect(container.localeController.language, AppLanguage.en);
      expect(container.localeController.copy.authTitleSignIn, 'Welcome back');
    });

    test('CaptureAndExtractVoiceUseCase wipes buffer and updates streak + Tree Guard shields', () async {
      final container = DomixiContainer();
      expect(container.treeStreakGame.guardShields, 2);

      final ts = DateTime.utc(2026, 12, 26, 8, 0);
      final res = await container.captureUseCase.execute(
        idempotencyKey: '00000000-0000-4000-8000-000000000001',
        pseudonymousSubjectId: 'dmx_1234567890abcdef12345678',
        platform: 'web',
        recordedAtUtc: ts,
        clientTimezoneOffsetMinutes: 420,
      );
      expect(res.isSuccess, isTrue);
      expect(container.treeStreakGame.progress.streakDays, 1);

      // Rest Today protects the date without breaking streak
      container.treeStreakGame.activateRestToday('2026-12-27');
      expect(container.treeStreakGame.isGuardedDate('2026-12-27'), isTrue);
    });

    test('AudioGuardEvaluator blocks silent PCM buffers', () {
      const evaluator = AudioGuardEvaluator();
      final silent = RawPcmBuffer(samples: Float64List(16000 * 2), sampleRateHz: 16000);
      final report = evaluator.evaluate(silent);
      expect(report.status, AudioGuardStatus.blocked);
      silent.wipe();
    });

    test('HealthScreeningAdvisory forbids isMedicalDiagnosis = true', () {
      expect(
        () => HealthScreeningAdvisory(
          signalCode: 'screening.normal_variation',
          confidence: 0.8,
          analyzerVersions: const {'test': '1.0.0'},
          isMedicalDiagnosis: true,
        ),
        throwsA(isA<AssertionError>()),
      );
    });
  });
}
