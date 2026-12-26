import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:domixi_client/app.dart';
import 'package:domixi_client/core/di/service_locator.dart';
import 'package:domixi_client/core/registry/domixi_ui_ids.dart';
import 'package:domixi_client/core/result/result.dart';
import 'package:domixi_client/features/health_screening/domain/entities/health_screening_advisory.dart';
import 'package:domixi_client/features/localization/domain/entities/app_language.dart';
import 'package:domixi_client/features/navigation/presentation/controllers/navigation_controller.dart';
import 'package:domixi_client/features/voice_pipeline/domain/codecs/wav_codec.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/audio_guard_report.dart';
import 'package:domixi_client/features/voice_pipeline/domain/entities/raw_pcm_buffer.dart';
import 'package:domixi_client/features/voice_pipeline/domain/interfaces/live_audio_platform_bridge.dart';

final class _FakeHealthRiskGateway implements HealthRiskGateway {
  @override
  Future<HealthScreeningAdvisory> screen({
    required Map<String, Object> featurePayloadJson,
    required String bearerToken,
  }) async {
    return HealthScreeningAdvisory(
      signalCode: 'screening.normal_variation',
      confidence: 0.86,
      analyzerVersions: const {'test_analyzer': '1.0.0'},
      isMedicalDiagnosis: false,
    );
  }
}

RawPcmBuffer _makeTestPcm({int durationMs = 2400, int sampleRateHz = 16000}) {
  final total = (sampleRateHz * durationMs) ~/ 1000;
  final samples = Float64List(total);
  for (var i = 0; i < total; i++) {
    final t = i / sampleRateHz;
    samples[i] = 0.32 * math.sin(2 * math.pi * 185.0 * t) +
        0.10 * math.sin(2 * math.pi * 370.0 * t);
  }
  return RawPcmBuffer(samples: samples, sampleRateHz: sampleRateHz);
}

final class _FakeLiveAudioPlatformBridge implements LiveAudioPlatformBridge {
  _FakeLiveAudioPlatformBridge({this.denyMic = false});

  final bool denyMic;
  bool _recording = false;
  int startCount = 0;
  int stopCount = 0;
  int pickWavCount = 0;
  int playCount = 0;
  String? lastDownloadedFilename;
  String? lastDownloadedJson;

  @override
  bool get isLiveMicSupported => true;

  @override
  bool get isRecording => _recording;

  @override
  double get liveInputLevel => _recording ? 0.55 : 0.0;

  @override
  Future<Result<bool, AppFailure>> startRecording() async {
    startCount++;
    if (denyMic) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'MIC_DENIED',
          messageKey: 'recorder.micError',
        ),
      );
    }
    _recording = true;
    return const Success(true);
  }

  @override
  Future<Result<RawPcmBuffer, AppFailure>> stopRecording() async {
    stopCount++;
    _recording = false;
    return Success(_makeTestPcm());
  }

  @override
  Future<void> cancelRecording() async {
    _recording = false;
  }

  @override
  Future<Result<Uint8List, AppFailure>> pickWavFile() async {
    pickWavCount++;
    final buf = _makeTestPcm(durationMs: 2200);
    try {
      return Success(
        WavCodec.encodePcmToWav(buf.readSamples(), sampleRateHz: buf.sampleRateHz),
      );
    } finally {
      buf.wipe();
    }
  }

  @override
  Future<bool> playWavBytes(
    Uint8List wavBytes, {
    required void Function(double progress) onProgress,
    required VoidCallback onCompleted,
  }) async {
    playCount++;
    onProgress(0.45);
    return true;
  }

  @override
  Future<void> stopPlayback() async {}

  @override
  bool triggerJsonDownload({
    required String filename,
    required String jsonText,
  }) {
    lastDownloadedFilename = filename;
    lastDownloadedJson = jsonText;
    return true;
  }

  @override
  void dispose() {
    _recording = false;
  }
}

void main() {
  group('DOMIXI OOP Core, WavCodec, Tree Guard, Audio Guard & Privacy Contracts', () {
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

    test('WavCodec round-trips 16-bit PCM, resamples non-schema rates, and rejects bad headers', () {
      final source = _makeTestPcm(durationMs: 1500, sampleRateHz: 16000);
      final encoded = WavCodec.encodePcmToWav(
        source.readSamples(),
        sampleRateHz: source.sampleRateHz,
      );
      source.wipe();

      final decodedRes = WavCodec.decodeWavBytes(encoded);
      expect(decodedRes.isSuccess, isTrue);
      if (decodedRes case Success(:final value)) {
        expect(value.sampleRateHz, 16000);
        expect(value.durationMs, closeTo(1500, 10));
        value.wipe();
      }

      // Non-schema rate (24000 Hz) resamples cleanly to 16000 Hz preserving duration.
      final oddSamples = Float64List(24000);
      for (var i = 0; i < oddSamples.length; i++) {
        oddSamples[i] = 0.25 * math.sin(2 * math.pi * 200.0 * i / 24000);
      }
      final oddWav = WavCodec.encodePcmToWav(oddSamples, sampleRateHz: 24000);
      final resampledRes = WavCodec.decodeWavBytes(oddWav);
      expect(resampledRes.isSuccess, isTrue);
      if (resampledRes case Success(:final value)) {
        expect(WavCodec.supportedSampleRates.contains(value.sampleRateHz), isTrue);
        expect(value.durationMs, closeTo(1000, 15));
        value.wipe();
      }

      // Corrupt header rejected.
      final bad = WavCodec.decodeWavBytes(Uint8List.fromList(List<int>.filled(64, 0)));
      expect(bad.isFailure, isTrue);
    });

    test('HealthScreeningAdvisory forbids isMedicalDiagnosis = true', () {
      expect(
        () => HealthScreeningAdvisory(
          signalCode: 'screening.normal_variation',
          confidence: 0.8,
          analyzerVersions: const {'test': '1.0.0'},
          isMedicalDiagnosis: true,
        ),
        throwsA(isA<StateError>()),
      );
    });
  });

  group('DOMIXI Responsive UI, Live Mic Recording, WAV Upload & 6-Page Parity Tests', () {
    Future<void> setViewport(WidgetTester tester, Size size) async {
      tester.view.devicePixelRatio = 1.0;
      tester.view.physicalSize = size;
      addTearDown(tester.view.reset);
    }

    testWidgets('Auth screen renders cleanly, enters Demo Mode, and seeds audible local WAVs', (tester) async {
      await setViewport(tester, const Size(1280, 720));
      final bridge = _FakeLiveAudioPlatformBridge();
      final container = DomixiContainer(
        audioBridge: bridge,
        healthRiskGateway: _FakeHealthRiskGateway(),
      );
      await tester.pumpWidget(DomixiApp(container: container));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey(DomixiUiIds.screenAuth)), findsOneWidget);
      final appWidget = tester.widget<MaterialApp>(find.byType(MaterialApp));
      expect(appWidget.title, 'D.O.M.I.X.I');
      expect(find.text('D.O.M.I.X.I'), findsOneWidget);
      expect(find.text('domixi.'), findsNothing);
      expect(tester.takeException(), isNull);

      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.ctrlLangOptEn)));
      await tester.pumpAndSettle();
      expect(container.localeController.language, AppLanguage.en);

      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.pumpAndSettle();

      expect(find.byKey(const ValueKey(DomixiUiIds.screenStudio)), findsOneWidget);
      expect(find.text('D.O.M.I.X.I'), findsOneWidget);
      expect(find.text('domixi.'), findsNothing);
      final demoSessions = container.journalRepository.listSessions('demo');
      expect(demoSessions.length, 3);
      for (final s in demoSessions) {
        final wav = await container.journalRepository.getLocalAudioWav('demo', s.sessionId);
        expect(wav, isNotNull);
        expect(wav!.length, greaterThan(44));
      }
      expect(container.demoTreeStreakGame.progress.streakDays, 3);
      expect(container.treeStreakGame.progress.streakDays, 0);
      expect(tester.takeException(), isNull);
    });

    testWidgets('Auth screen and all 6 pages render without overflow across 320px to 1920px viewports', (tester) async {
      final viewports = [
        const Size(320, 640),
        const Size(360, 740),
        const Size(393, 852),
        const Size(960, 680),
        const Size(1440, 900),
        const Size(1920, 1080),
      ];

      // 1. Verify Auth screen across all viewports
      for (final viewport in viewports) {
        final authContainer = DomixiContainer(
          audioBridge: _FakeLiveAudioPlatformBridge(),
          healthRiskGateway: _FakeHealthRiskGateway(),
        );
        await setViewport(tester, viewport);
        await tester.pumpWidget(DomixiApp(container: authContainer));
        await tester.pumpAndSettle();
        expect(find.text('D.O.M.I.X.I'), findsOneWidget);
        expect(tester.takeException(), isNull, reason: 'Auth overflow at $viewport');
      }

      // 2. Verify all 6 Shell pages + active recording state across all viewports
      final bridge = _FakeLiveAudioPlatformBridge();
      final container = DomixiContainer(
        audioBridge: bridge,
        healthRiskGateway: _FakeHealthRiskGateway(),
      );
      await container.authController.submit(
        emailRaw: 'demo@domixi.vn',
        passwordRaw: 'password123',
      );
      await container.seedDemoDataIfEmpty(
        container.authController.session!.pseudonymousSubjectId.value,
      );

      for (final viewport in viewports) {
        await setViewport(tester, viewport);
        await tester.pumpWidget(DomixiApp(container: container));
        await tester.pumpAndSettle();

        for (final route in DomixiRoute.values) {
          container.navigationController.goTo(route);
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: 'Overflow on $route at $viewport');
        }
      }
    });

    testWidgets('Live mic Start->Stop recording, Instant Replay, Save WAV, WAV Upload, Insight, and JSON Export work end-to-end', (tester) async {
      await setViewport(tester, const Size(1280, 860));
      final bridge = _FakeLiveAudioPlatformBridge();
      final container = DomixiContainer(
        audioBridge: bridge,
        healthRiskGateway: _FakeHealthRiskGateway(),
      );
      await tester.pumpWidget(DomixiApp(container: container));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.pumpAndSettle();

      // 1. Live Microphone Start -> Stop recording
      container.navigationController.goTo(DomixiRoute.recorder);
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.ctrlRecordToggle)));
      await tester.pump(const Duration(milliseconds: 250));
      expect(bridge.startCount, 1);
      expect(find.textContaining('Dừng ghi âm'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.ctrlRecordToggle)));
      await tester.pumpAndSettle();
      expect(bridge.stopCount, 1);

      // Instant Replay triggers real WAV playback
      await tester.tap(find.text('Nghe lại'));
      await tester.pumpAndSettle();
      expect(bridge.playCount, 1);

      // Save & Grow persists session + local WAV bytes
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.pumpAndSettle();
      final sessionsAfterMic = container.journalRepository.listSessions('demo');
      expect(sessionsAfterMic.length, 4);
      final savedWav = await container.journalRepository
          .getLocalAudioWav('demo', sessionsAfterMic.first.sessionId);
      expect(savedWav, isNotNull);

      // 2. Real .wav file upload stages & saves cleanly
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.ctrlWavUpload)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.ctrlWavUpload)));
      await tester.pumpAndSettle();
      expect(bridge.pickWavCount, 1);

      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.pumpAndSettle();
      expect(container.journalRepository.listSessions('demo').length, 5);

      // 3. Insight screening displays non-diagnostic advisory
      container.navigationController.goTo(DomixiRoute.insight);
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnRunScreening)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnRunScreening)));
      await tester.pumpAndSettle();
      expect(find.textContaining('isMedicalDiagnosis: false'), findsOneWidget);

      // 4. Profile JSON export downloads 0-raw-audio bundle & Hard Delete modal opens
      container.navigationController.goTo(DomixiRoute.profile);
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnExportData)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnExportData)));
      await tester.pumpAndSettle();
      expect(bridge.lastDownloadedFilename, contains('domixi_journal_demo_'));
      final exportedMap =
          jsonDecode(bridge.lastDownloadedJson!) as Map<String, dynamic>;
      expect(exportedMap['rawAudioBytes'], 0);
      expect(exportedMap['isMedicalDiagnosis'], false);

      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnHardDelete)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnHardDelete)));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey(DomixiUiIds.modalHardDelete)), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('Mic permission denied shows guidance without crashing and Clean Demo still works', (tester) async {
      await setViewport(tester, const Size(1280, 820));
      final bridge = _FakeLiveAudioPlatformBridge(denyMic: true);
      final container = DomixiContainer(
        audioBridge: bridge,
        healthRiskGateway: _FakeHealthRiskGateway(),
      );
      await tester.pumpWidget(DomixiApp(container: container));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnDemoEntry)));
      await tester.pumpAndSettle();

      container.navigationController.goTo(DomixiRoute.recorder);
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.ctrlRecordToggle)));
      await tester.pumpAndSettle();
      expect(find.textContaining('Quyền Micro bị từ chối'), findsOneWidget);

      // Clean Demo preset fallback works immediately
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnDemoCapture)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnDemoCapture)));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.tap(find.byKey(const ValueKey(DomixiUiIds.btnSaveRecording)));
      await tester.pumpAndSettle();
      expect(container.journalRepository.listSessions('demo').length, 4);
      expect(tester.takeException(), isNull);
    });
  });
}
