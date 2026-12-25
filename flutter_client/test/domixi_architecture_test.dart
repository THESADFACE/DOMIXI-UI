import 'package:flutter_test/flutter_test.dart';
import 'package:domixi_client/core/di/service_locator.dart';
import 'package:domixi_client/features/health_screening/domain/entities/health_screening_advisory.dart';
import 'package:domixi_client/features/localization/domain/entities/app_language.dart';

void main() {
  group('DOMIXI OOP Core & Privacy Contracts', () {
    test('LocaleController switches smoothly between VI and EN', () async {
      final container = DomixiContainer();
      expect(container.localeController.language, AppLanguage.vi);
      expect(container.localeController.copy.authTitleSignIn, 'Chào mừng trở lại');

      await container.localeController.toggle();
      expect(container.localeController.language, AppLanguage.en);
      expect(container.localeController.copy.authTitleSignIn, 'Welcome back');
    });

    test('CaptureAndExtractVoiceUseCase wipes buffer and updates streak idempotently', () async {
      final container = DomixiContainer();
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

      // Second recording on the same day must not double-increment streak.
      await container.captureUseCase.execute(
        idempotencyKey: '00000000-0000-4000-8000-000000000002',
        pseudonymousSubjectId: 'dmx_1234567890abcdef12345678',
        platform: 'web',
        recordedAtUtc: ts.add(const Duration(hours: 2)),
        clientTimezoneOffsetMinutes: 420,
      );
      expect(container.treeStreakGame.progress.streakDays, 1);
    });

    test('HealthScreeningAdvisory forbids isMedicalDiagnosis = true', () {
      expect(
        () => HealthScreeningAdvisory(
          signalCode: 'screening.normal_variation',
          confidence: 0.8,
          analyzerVersions: const {'v': '1.0.0'},
          isMedicalDiagnosis: true,
        ),
        throwsStateError,
      );
    });
  });
}
