import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/result/result.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../auth/presentation/widgets/voice_rings_hero_panel.dart';
import '../../../health_screening/domain/entities/health_screening_advisory.dart';
import '../../../health_screening/domain/presenters/voice_insight_presenter.dart';
import '../../../journal/domain/entities/voice_journal_session.dart';
import '../../../localization/domain/entities/app_language.dart';
import '../../../localization/presentation/controllers/locale_controller.dart';
import '../../../localization/presentation/widgets/domixi_language_slider.dart';
import '../../../minigame/data/engines/tree_streak_game.dart';
import '../../../minigame/domain/interfaces/minigame_engine.dart';
import '../../../minigame/presentation/widgets/botanical_tree_painter.dart';
import '../../../privacy/domain/privacy_consent_state.dart';
import '../../../voice_pipeline/domain/codecs/wav_codec.dart';
import '../../../voice_pipeline/domain/entities/audio_guard_report.dart';
import '../../../voice_pipeline/domain/entities/raw_pcm_buffer.dart';
import '../../../voice_pipeline/domain/entities/voice_feature_payload.dart';
import '../../../voice_pipeline/domain/interfaces/live_audio_platform_bridge.dart';
import '../../../voice_pipeline/domain/interfaces/voice_pipeline_interfaces.dart';
import '../../../voice_pipeline/domain/usecases/capture_and_extract_voice_usecase.dart';
import '../controllers/navigation_controller.dart';

/// Adaptive 6-page Navigation Shell (REQ-NAV-01):
/// - Laptop (>= 960px): Left Sidebar (6 destinations) + Topbar
/// - iPhone/Mobile (< 960px): Compact Topbar (with Profile shortcut) + 5-tab Bottom Bar (center Record FAB)
class DomixiMainShellPage extends StatefulWidget {
  const DomixiMainShellPage({
    required this.localeController,
    required this.authController,
    required this.navigationController,
    required this.privacyController,
    required this.captureUseCase,
    required this.recorderGateway,
    required this.audioBridge,
    required this.featureExtractor,
    required this.audioGuardEvaluator,
    required this.syncRepository,
    required this.healthRiskGateway,
    this.studyCollectionGateway,
    required this.treeStreakGame,
    required this.demoTreeStreakGame,
    required this.journalRepository,
    required this.insightPresenter,
    required this.onEnsureDemoSeeded,
    super.key,
  });

  final LocaleController localeController;
  final AuthController authController;
  final NavigationController navigationController;
  final AppModeAndPrivacyController privacyController;
  final CaptureAndExtractVoiceUseCase captureUseCase;
  final AudioRecorderGateway recorderGateway;
  final LiveAudioPlatformBridge audioBridge;
  final EdgeFeatureExtractor featureExtractor;
  final AudioGuardEvaluator audioGuardEvaluator;
  final VoiceSyncRepository syncRepository;
  final HealthRiskGateway healthRiskGateway;
  final StudyCollectionGateway? studyCollectionGateway;
  final TreeStreakGame treeStreakGame;
  final TreeStreakGame demoTreeStreakGame;
  final LocalVoiceJournalRepository journalRepository;
  final VoiceInsightPresenter insightPresenter;
  final Future<void> Function() onEnsureDemoSeeded;

  @override
  State<DomixiMainShellPage> createState() => _DomixiMainShellPageState();
}

class _DomixiMainShellPageState extends State<DomixiMainShellPage> {
  VoiceFeaturePayload? _latestPayload;
  HealthScreeningAdvisory? _latestAdvisory;
  StudyCollectionSubmissionResult? _latestStudyResult;
  StudyCollectionSummary? _studySummary;
  AudioGuardReport? _pendingReport;
  VoiceFeaturePayload? _pendingPayload;
  Uint8List? _pendingWavBytes;
  bool _bufferWiped = false;
  bool _isMicRecording = false;
  int _recordingElapsedMs = 0;
  double _liveInputLevel = 0.0;
  bool _techExpanded = false;
  bool _isOfflineSim = false;
  bool _isScreening = false;
  String _taskId = 'daily_quest_v1';
  String _recorderFeedback = '';
  bool _recorderFeedbackIsError = false;
  String _exportNotice = '';
  String? _selectedAId;
  String? _selectedBId;
  String? _playingId;
  double _playbackProgress = 0.0;
  Timer? _playbackTimer;
  Timer? _recordingTimer;

  final Set<String> _selfReportTags = <String>{};
  late final TextEditingController _treeNameCtrl;

  TreeStreakGame get _activeTreeGame =>
      widget.privacyController.mode == DomixiAppMode.demo
          ? widget.demoTreeStreakGame
          : widget.treeStreakGame;

  @override
  void initState() {
    super.initState();
    _treeNameCtrl = TextEditingController(text: _activeTreeGame.treeName);
    if (widget.privacyController.mode == DomixiAppMode.demo) {
      unawaited(_ensureDemoReady());
    }
  }

  Future<void> _ensureDemoReady() async {
    await widget.onEnsureDemoSeeded();
    if (!mounted) return;
    final sessions = widget.journalRepository.listSessions('demo');
    setState(() {
      if (_latestPayload == null && sessions.isNotEmpty) {
        _latestPayload = sessions.first.payload;
        _bufferWiped = true;
      }
      _treeNameCtrl.text = _activeTreeGame.treeName;
    });
  }

  @override
  void dispose() {
    _recordingTimer?.cancel();
    _playbackTimer?.cancel();
    unawaited(widget.audioBridge.cancelRecording());
    unawaited(widget.audioBridge.stopPlayback());
    _treeNameCtrl.dispose();
    super.dispose();
  }

  void _cancelMicIfActive() {
    _recordingTimer?.cancel();
    _recordingTimer = null;
    if (_isMicRecording || widget.audioBridge.isRecording) {
      _isMicRecording = false;
      _recordingElapsedMs = 0;
      _liveInputLevel = 0.0;
      unawaited(widget.audioBridge.cancelRecording());
    }
  }

  void _stopPreviewPlayback() {
    _playbackTimer?.cancel();
    _playbackTimer = null;
    _playingId = null;
    _playbackProgress = 0.0;
    unawaited(widget.audioBridge.stopPlayback());
  }

  Future<void> _toggleAudioPlayback(String id) async {
    if (_playingId == id) {
      setState(_stopPreviewPlayback);
      return;
    }
    _stopPreviewPlayback();

    final Uint8List? wavBytes = id == '__preview__'
        ? _pendingWavBytes
        : await widget.journalRepository
            .getLocalAudioWav(widget.privacyController.modeKey, id);

    if (!mounted) return;
    setState(() {
      _playingId = id;
      _playbackProgress = 0.05;
    });

    if (wavBytes != null && wavBytes.isNotEmpty) {
      final started = await widget.audioBridge.playWavBytes(
        wavBytes,
        onProgress: (progress) {
          if (!mounted || _playingId != id) return;
          setState(() => _playbackProgress = progress.clamp(0.0, 1.0));
        },
        onCompleted: () {
          if (!mounted || _playingId != id) return;
          setState(_stopPreviewPlayback);
        },
      );
      if (started) return;
    }

    // Visual fallback when running in headless VM tests or platform without audio device.
    _playbackTimer = Timer.periodic(const Duration(milliseconds: 120), (timer) {
      if (!mounted || _playingId != id) {
        timer.cancel();
        return;
      }
      setState(() {
        _playbackProgress += 0.06;
        if (_playbackProgress >= 1.0) {
          _stopPreviewPlayback();
        }
      });
    });
  }

  String _todayLocalDate() {
    final now = DateTime.now();
    return '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
  }

  String _platformName() {
    if (kIsWeb) return 'web';
    return switch (defaultTargetPlatform) {
      TargetPlatform.iOS => 'ios',
      TargetPlatform.android => 'android',
      _ => 'web',
    };
  }

  String _formatElapsed(int ms) {
    final totalSec = ms ~/ 1000;
    final mins = (totalSec ~/ 60).toString().padLeft(2, '0');
    final secs = (totalSec % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  String _symptomLabel(String code, bool isVi) => switch (code) {
        'hoarseness' => isVi ? 'Khàn tiếng' : 'Hoarseness',
        'sore_throat' => isVi ? 'Đau / rát họng' : 'Sore throat',
        'fatigue' => isVi ? 'Mệt mỏi' : 'Fatigue',
        'dyspnea' => isVi ? 'Khó thở / khò khè' : 'Shortness of breath',
        _ => code,
      };

  String _guardStatusLabel(AudioGuardStatus? status, bool isVi) => switch (status) {
        AudioGuardStatus.ready => isVi ? 'Sẵn sàng lưu' : 'Ready to save',
        AudioGuardStatus.recheck => isVi ? 'Cần kiểm tra lại' : 'Recheck advised',
        AudioGuardStatus.blocked => isVi ? 'Không đạt chuẩn' : 'Blocked',
        null => isVi ? 'Chờ bản thu' : 'Waiting',
      };

  Future<bool> _stageRawBuffer(RawPcmBuffer rawBuffer) async {
    final session = widget.authController.session;
    if (session == null) {
      rawBuffer.wipe();
      return false;
    }

    final now = DateTime.now().toUtc();
    final key =
        '00000000-0000-4000-8000-${now.millisecondsSinceEpoch.toString().padLeft(12, '0')}';

    try {
      final report = widget.audioGuardEvaluator.evaluate(rawBuffer);
      final Uint8List? wavBytes = report.durationMs > 0
          ? WavCodec.encodePcmToWav(
              rawBuffer.readSamples(),
              sampleRateHz: rawBuffer.sampleRateHz,
            )
          : null;
      final extractRes = await widget.featureExtractor.extract(
        buffer: rawBuffer,
        idempotencyKey: key,
        pseudonymousSubjectId: session.pseudonymousSubjectId.value,
        platform: _platformName(),
        recordedAtUtc: now,
        clientTimezoneOffsetMinutes: DateTime.now().timeZoneOffset.inMinutes,
      );

      VoiceFeaturePayload? stagedPayload;
      if (extractRes case Success(:final value)) {
        stagedPayload = value;
      }

      final isVi = widget.localeController.language == AppLanguage.vi;
      if (mounted) {
        setState(() {
          _pendingReport = report;
          _pendingPayload = stagedPayload;
          _pendingWavBytes = wavBytes;
          _bufferWiped = true;
          if (report.status == AudioGuardStatus.blocked) {
            _recorderFeedbackIsError = true;
            _recorderFeedback = isVi
                ? 'Bản thu chưa đạt chuẩn Audio Guard (quá ngắn < 1s hoặc quá nhỏ). Hãy thu lại.'
                : 'Take blocked by Audio Guard (too short < 1s or too quiet). Please re-record.';
          } else {
            _recorderFeedbackIsError = false;
            _recorderFeedback = '';
          }
        });
      }
      return report.status != AudioGuardStatus.blocked && stagedPayload != null;
    } finally {
      // Strict Edge-First Privacy (Rule #4): always wipe raw PCM buffer immediately.
      rawBuffer.wipe();
      _bufferWiped = true;
    }
  }

  Future<void> _toggleMicRecording(bool isVi) async {
    if (_isMicRecording) {
      _recordingTimer?.cancel();
      _recordingTimer = null;
      setState(() {
        _isMicRecording = false;
        _liveInputLevel = 0.0;
      });
      final stopRes = await widget.audioBridge.stopRecording();
      switch (stopRes) {
        case Success(:final value):
          await _stageRawBuffer(value);
        case FailureResult():
          if (mounted) {
            setState(() {
              _recorderFeedbackIsError = true;
              _recorderFeedback = isVi
                  ? 'Không thu được dữ liệu âm thanh từ Micro. Hãy thử ghi âm ít nhất 2 giây.'
                  : 'No audio captured from microphone. Please record for at least 2 seconds.';
            });
          }
      }
      return;
    }

    _stopPreviewPlayback();
    final startRes = await widget.audioBridge.startRecording();
    if (!mounted) return;
    switch (startRes) {
      case Success():
        setState(() {
          _isMicRecording = true;
          _recordingElapsedMs = 0;
          _liveInputLevel = 0.0;
          _recorderFeedback = '';
          _recorderFeedbackIsError = false;
        });
        _recordingTimer = Timer.periodic(
          const Duration(milliseconds: 100),
          (timer) {
            if (!mounted || !_isMicRecording) {
              timer.cancel();
              return;
            }
            final nextMs = _recordingElapsedMs + 100;
            if (nextMs >= 300000) {
              unawaited(_toggleMicRecording(isVi));
              return;
            }
            setState(() {
              _recordingElapsedMs = nextMs;
              _liveInputLevel = widget.audioBridge.liveInputLevel;
            });
          },
        );
      case FailureResult(:final failure):
        final message = switch (failure.code) {
          'MIC_DENIED' => isVi
              ? 'Quyền Micro bị từ chối. Hãy nhấn biểu tượng ổ khóa trên thanh địa chỉ trình duyệt để cho phép Micro, hoặc dùng Tải tệp .wav / Mẫu Demo bên dưới.'
              : 'Microphone permission denied. Allow mic access in your browser address bar, or use Upload .wav / Demo Sample below.',
          'MIC_INSECURE_CONTEXT' => isVi
              ? 'Trình duyệt chỉ cho phép mở Micro qua HTTPS hoặc http://127.0.0.1 / localhost. Hãy đổi địa chỉ hoặc dùng Tải tệp .wav / Mẫu Demo.'
              : 'Browsers require HTTPS or http://127.0.0.1 / localhost for microphone access. Switch URL or use Upload .wav / Demo Sample.',
          'MIC_NOT_FOUND' => isVi
              ? 'Không tìm thấy thiết bị Micro. Hãy kiểm tra kết nối Micro hoặc dùng Tải tệp .wav / Mẫu Demo.'
              : 'No microphone device detected. Connect a microphone or use Upload .wav / Demo Sample.',
          _ => isVi
              ? 'Trình duyệt/nền tảng hiện chưa hỗ trợ thu Micro trực tiếp. Bạn vẫn có thể dùng Tải tệp .wav hoặc Mẫu Demo bên dưới.'
              : 'Live microphone capture is unavailable on this runtime. Use Upload .wav or Demo Sample below.',
        };
        setState(() {
          _recorderFeedbackIsError = true;
          _recorderFeedback = message;
        });
    }
  }

  Future<void> _handleWavUpload(bool isVi) async {
    // Keep pickWavFile() on the immediate user-gesture turn when idle so Safari/Chrome
    // never block the file picker dialog.
    if (_isMicRecording) {
      _cancelMicIfActive();
    }
    if (_playingId != null) {
      setState(_stopPreviewPlayback);
    }

    final pickRes = await widget.audioBridge.pickWavFile();
    if (!mounted) return;
    switch (pickRes) {
      case Success(:final value):
        final decoded = WavCodec.decodeWavBytes(value);
        switch (decoded) {
          case Success(:final value):
            await _stageRawBuffer(value);
          case FailureResult():
            if (mounted) {
              setState(() {
                _recorderFeedbackIsError = true;
                _recorderFeedback = isVi
                    ? 'Tệp .wav không hợp lệ (chỉ hỗ trợ PCM 16-bit mono/stereo ≤ 15 MB).'
                    : 'Invalid .wav file (only 16-bit PCM mono/stereo ≤ 15 MB is supported).';
              });
            }
        }
      case FailureResult(:final failure):
        if (failure.code == 'CANCELLED') return;
        setState(() {
          _recorderFeedbackIsError = true;
          _recorderFeedback = isVi
              ? 'Nền tảng hiện không hỗ trợ chọn tệp .wav trực tiếp. Hãy dùng Mẫu Demo bên dưới.'
              : 'Local .wav file picker is unavailable on this runtime. Use Demo Sample below.';
        });
    }
  }

  Future<bool> _stageSyntheticPreset({required bool noisy}) async {
    if (_isMicRecording) {
      _cancelMicIfActive();
    }
    _stopPreviewPlayback();

    RawPcmBuffer? rawBuffer;
    if (noisy) {
      const sampleRate = 16000;
      const total = sampleRate * 26 ~/ 10;
      final samples = Float64List(total);
      for (var i = 0; i < total; i++) {
        final t = i / sampleRate;
        final signal = 0.28 * math.sin(2 * math.pi * 158.0 * t);
        final noise =
            0.24 * math.sin(2 * math.pi * 1973.0 * t) * math.cos(i * 0.37);
        samples[i] = (signal + noise).clamp(-1.0, 1.0);
      }
      rawBuffer = RawPcmBuffer(samples: samples, sampleRateHz: sampleRate);
    } else {
      final captureRes = await widget.recorderGateway.captureSample(
        sampleRateHz: 16000,
        durationMs: 3100,
      );
      if (captureRes case Success(:final value)) {
        rawBuffer = value;
      } else {
        return false;
      }
    }

    return _stageRawBuffer(rawBuffer);
  }

  Future<void> _saveStagedTake() async {
    final session = widget.authController.session;
    if (session == null || _pendingReport == null || _pendingPayload == null) {
      return;
    }
    final isVi = widget.localeController.language == AppLanguage.vi;
    final report = _pendingReport!;
    final payload = _pendingPayload!;
    if (report.status == AudioGuardStatus.blocked) {
      if (mounted) {
        setState(() {
          _recorderFeedbackIsError = true;
          _recorderFeedback = isVi
              ? 'Bản thu chưa đạt chuẩn Audio Guard. Hãy thu lại ở nơi yên tĩnh.'
              : 'Take blocked by Audio Guard. Please re-record in a quieter spot.';
        });
      }
      return;
    }

    _stopPreviewPlayback();
    final now = DateTime.now().toUtc();
    final modeKey = widget.privacyController.modeKey;

    if (widget.privacyController.consent.edgeSync) {
      await widget.syncRepository.enqueueAndSync(
        payload,
        isOnline: !_isOfflineSim,
      );
    }

    _activeTreeGame.onValidRecordingCompleted(
      idempotencyKey: payload.idempotencyKey,
      recordedAtUtc: now,
      clientTimezoneOffsetMinutes: DateTime.now().timeZoneOffset.inMinutes,
    );

    final savedWav =
        widget.privacyController.consent.localReplay ? _pendingWavBytes : null;
    final savedTags = _selfReportTags.toList(growable: false);

    await widget.journalRepository.saveSession(
      modeKey,
      VoiceJournalSession(
        sessionId: 'sess-${now.millisecondsSinceEpoch}',
        idempotencyKey: payload.idempotencyKey,
        localDate: _todayLocalDate(),
        recordedAtUtc: now,
        taskId: _taskId,
        qcStatus: report.status,
        durationMs: report.durationMs,
        snrDb: report.snrDb,
        waveformPeaks: report.waveformPeaks,
        selfReportTags: savedTags,
        hasLocalAudio: savedWav != null,
        isDemo: widget.privacyController.mode == DomixiAppMode.demo,
        payload: payload,
      ),
      wavBytes: savedWav,
    );

    final advisory = await widget.healthRiskGateway.screen(
      featurePayloadJson: payload.toJson(),
      bearerToken: session.bearerToken,
    );

    StudyCollectionSubmissionResult? studyResult;
    StudyCollectionSummary? studySummary = _studySummary;
    final consent = widget.privacyController.consent;
    final isDemo = widget.privacyController.mode == DomixiAppMode.demo;
    if (consent.researchOptIn &&
        !isDemo &&
        report.status != AudioGuardStatus.blocked &&
        widget.studyCollectionGateway != null) {
      try {
        final studyRecord = <String, Object?>{
          'schemaVersion': '1.0.0',
          'idempotencyKey': payload.idempotencyKey,
          'pseudonymousSubjectId': payload.pseudonymousSubjectId,
          'researchOptIn': true,
          'dataMode': 'personal',
          'taskId': _taskId,
          'qcStatus': report.status.name,
          'selfReportTags': savedTags,
          'featurePayload': payload.toJson(),
          'screeningSummary': <String, Object?>{
            'signalCode': advisory.signalCode,
            'confidence': advisory.confidence,
            'analyzerVersions': advisory.analyzerVersions,
            'isMedicalDiagnosis': false,
          },
        };
        studyResult = await widget.studyCollectionGateway!.submitRecord(
          studyRecordJson: studyRecord,
          bearerToken: session.bearerToken,
        );
        final fetchedSummary = await widget.studyCollectionGateway!.fetchSummary(
          bearerToken: session.bearerToken,
        );
        if (fetchedSummary != null) {
          studySummary = fetchedSummary;
        }
      } catch (_) {
        studyResult = StudyCollectionSubmissionResult(
          status: StudyCollectionSubmissionStatus.skippedOfflineOrError,
          idempotencyKey: payload.idempotencyKey,
        );
      }
    }

    if (mounted) {
      setState(() {
        _latestPayload = payload;
        _latestAdvisory = advisory;
        if (studyResult != null) {
          _latestStudyResult = studyResult;
        }
        _studySummary = studySummary;
        _pendingReport = null;
        _pendingPayload = null;
        _pendingWavBytes = null;
        _selfReportTags.clear();
        _bufferWiped = true;
        _recorderFeedbackIsError = false;
        _recorderFeedback = isVi
            ? 'Đã lưu nhật ký giọng nói & cập nhật khu vườn (0 byte âm thanh thô gửi ra mạng).'
            : 'Voice session saved & garden updated (0 bytes raw audio uploaded).';
      });
    }
  }

  Future<void> _runScreening(List<VoiceJournalSession> sessions) async {
    final session = widget.authController.session;
    final payload = _latestPayload ??
        sessions.where((s) => s.payload != null).map((s) => s.payload).firstOrNull;
    if (session == null || payload == null) return;

    setState(() => _isScreening = true);
    final advisory = await widget.healthRiskGateway.screen(
      featurePayloadJson: payload.toJson(),
      bearerToken: session.bearerToken,
    );
    if (mounted) {
      setState(() {
        _latestPayload = payload;
        _latestAdvisory = advisory;
        _isScreening = false;
      });
    }
  }

  Future<void> _exportData(bool isVi) async {
    final session = widget.authController.session;
    final modeKey = widget.privacyController.modeKey;
    final sessions = widget.journalRepository.listSessions(modeKey);
    final bundle = <String, Object?>{
      'schemaVersion': '1.0.0',
      'exportedAtUtc': DateTime.now().toUtc().toIso8601String(),
      'mode': modeKey,
      'pseudonymousSubjectId':
          session?.pseudonymousSubjectId.value ?? 'dmx_preview',
      'rawAudioBytes': 0,
      'isMedicalDiagnosis': false,
      'tree': {
        'name': _activeTreeGame.treeName,
        'streakDays': _activeTreeGame.progress.streakDays,
        'stage': _activeTreeGame.progress.stage.key,
        'guardShields': _activeTreeGame.guardShields,
      },
      'sessionsCount': sessions.length,
      'sessions': sessions
          .map(
            (s) => {
              'sessionId': s.sessionId,
              'localDate': s.localDate,
              'taskId': s.taskId,
              'qcStatus': s.qcStatus.name,
              'durationMs': s.durationMs,
              'snrDb': s.snrDb,
              'selfReportTags': s.selfReportTags,
            },
          )
          .toList(growable: false),
    };
    final prettyJson = const JsonEncoder.withIndent('  ').convert(bundle);
    final downloaded = widget.audioBridge.triggerJsonDownload(
      filename: 'domixi_journal_${modeKey}_${_todayLocalDate()}.json',
      jsonText: prettyJson,
    );
    if (mounted) {
      setState(() {
        _exportNotice = downloaded
            ? (isVi
                ? 'Đã tải tệp JSON (${sessions.length} phiên · 0 byte raw audio) và sao chép vào clipboard.'
                : 'Downloaded JSON bundle (${sessions.length} sessions · 0 bytes raw audio) and copied to clipboard.')
            : (isVi
                ? 'Đã tạo gói xuất JSON (${sessions.length} phiên · 0 byte raw audio) và sao chép vào clipboard.'
                : 'Export JSON bundle ready (${sessions.length} sessions · 0 bytes raw audio) and copied to clipboard.');
      });
    }
    unawaited(
      Clipboard.setData(ClipboardData(text: prettyJson)).catchError((_) {}),
    );
  }

  Future<void> _confirmHardDelete(bool isVi) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        key: const ValueKey(DomixiUiIds.modalHardDelete),
        backgroundColor: DomixiTokens.bgCard,
        title: Text(
          isVi ? 'Xóa tận gốc dữ liệu?' : 'Permanently delete all data?',
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        content: Text(
          isVi
              ? 'Toàn bộ phiên ghi âm cục bộ, nhật ký và tiến độ cây trong chế độ hiện tại sẽ bị xóa vĩnh viễn và không thể khôi phục.'
              : 'All local recordings, journal entries, and tree progress in the active mode will be permanently deleted.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: Text(isVi ? 'Hủy' : 'Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFC62828),
              foregroundColor: DomixiTokens.textOnDark,
            ),
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            child: Text(isVi ? 'Xác nhận xóa tận gốc' : 'Confirm Hard Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    _cancelMicIfActive();
    _stopPreviewPlayback();
    await widget.journalRepository.hardDeleteAll(widget.privacyController.modeKey);
    if (!mounted) return;
    setState(() {
      _activeTreeGame.reset();
      _treeNameCtrl.text = _activeTreeGame.treeName;
      _pendingReport = null;
      _pendingPayload = null;
      _pendingWavBytes = null;
      _latestPayload = null;
      _latestAdvisory = null;
      _latestStudyResult = null;
      _studySummary = null;
      _exportNotice = isVi
          ? 'Đã xóa sạch toàn bộ dữ liệu trong chế độ hiện tại.'
          : 'All data in the active mode has been permanently erased.';
    });
  }

  void _navigateTo(DomixiRoute route) {
    _cancelMicIfActive();
    _stopPreviewPlayback();
    widget.navigationController.goTo(route);
  }

  Future<void> _handleSignOut() async {
    _cancelMicIfActive();
    _stopPreviewPlayback();
    widget.navigationController.goTo(DomixiRoute.home);
    await widget.authController.signOut();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        widget.localeController,
        widget.authController,
        widget.navigationController,
        widget.privacyController,
      ]),
      builder: (context, _) {
        final isVi = widget.localeController.language == AppLanguage.vi;
        return LayoutBuilder(
          builder: (context, constraints) {
            final isLaptop = constraints.maxWidth >= DomixiTokens.laptopMinWidth;
            return Scaffold(
              key: const ValueKey(DomixiUiIds.screenStudio),
              backgroundColor: DomixiTokens.bgCanvas,
              bottomNavigationBar: isLaptop ? null : _buildBottomNav(isVi),
              body: SafeArea(
                child: isLaptop
                    ? Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 1440),
                          child: Padding(
                            padding: const EdgeInsets.all(DomixiTokens.spacingMd),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                _buildSidebar(isVi),
                                const SizedBox(width: DomixiTokens.spacingMd),
                                Expanded(
                                  child: Column(
                                    children: [
                                      _buildTopbar(isVi, isLaptop: true),
                                      const SizedBox(
                                        height: DomixiTokens.spacingMd,
                                      ),
                                      Expanded(
                                        child: _buildActivePage(
                                          isVi,
                                          isLaptop: true,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      )
                    : Column(
                        children: [
                          _buildTopbar(isVi, isLaptop: false),
                          Expanded(
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(
                                DomixiTokens.spacingMd,
                                DomixiTokens.spacingMd,
                                DomixiTokens.spacingMd,
                                0,
                              ),
                              child: _buildActivePage(isVi, isLaptop: false),
                            ),
                          ),
                        ],
                      ),
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildSidebar(bool isVi) {
    final active = widget.navigationController.activeRoute;
    final items = <(DomixiRoute, String, String, IconData)>[
      (
        DomixiRoute.home,
        DomixiUiIds.navItemHome,
        isVi ? 'Tổng quan' : 'Overview',
        Icons.home_outlined,
      ),
      (
        DomixiRoute.recorder,
        DomixiUiIds.navItemRecorder,
        isVi ? 'Ghi âm & Audio Guard' : 'Recorder & Guard',
        Icons.mic_none,
      ),
      (
        DomixiRoute.journal,
        DomixiUiIds.navItemJournal,
        isVi ? 'Nhật ký & A/B Replay' : 'Journal & A/B',
        Icons.library_music_outlined,
      ),
      (
        DomixiRoute.garden,
        DomixiUiIds.navItemGarden,
        isVi ? 'Khu vườn & Tree Guard' : 'Garden & Guard',
        Icons.park_outlined,
      ),
      (
        DomixiRoute.insight,
        DomixiUiIds.navItemInsight,
        isVi ? 'Nhận xét (Insight)' : 'Voice Insight',
        Icons.auto_awesome_outlined,
      ),
      (
        DomixiRoute.profile,
        DomixiUiIds.navItemProfile,
        isVi ? 'Hồ sơ & Quyền riêng tư' : 'Profile & Privacy',
        Icons.shield_outlined,
      ),
    ];

    return Container(
      key: const ValueKey(DomixiUiIds.navSidebar),
      width: 248,
      padding: const EdgeInsets.all(DomixiTokens.spacingMd),
      decoration: BoxDecoration(
        color: DomixiTokens.bgStudioWine,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                widget.localeController.copy.brandName,
                key: const ValueKey(DomixiUiIds.brandWordmark),
                maxLines: 1,
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.8,
                  color: DomixiTokens.textOnDark,
                ),
              ),
            ),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 6),
            child: Text(
              'VOICE GARDEN · v0.3',
              style: TextStyle(
                fontSize: 10,
                fontWeight: FontWeight.w700,
                color: DomixiTokens.voicePeach,
                letterSpacing: 1.4,
              ),
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingLg),
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                children: [
                  for (final (route, keyId, label, icon) in items)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Material(
                        color: active == route
                            ? DomixiTokens.brandBurgundy
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        child: InkWell(
                          key: ValueKey(keyId),
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => _navigateTo(route),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  icon,
                                  size: 18,
                                  color: active == route
                                      ? DomixiTokens.textOnDark
                                      : DomixiTokens.textOnDarkMuted,
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    label,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                      color: active == route
                                          ? DomixiTokens.textOnDark
                                          : DomixiTokens.textOnDarkMuted,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomNav(bool isVi) {
    final active = widget.navigationController.activeRoute;
    return Material(
      key: const ValueKey(DomixiUiIds.navBottom),
      color: DomixiTokens.bgCard,
      child: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: DomixiTokens.borderSubtle)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
            child: Row(
              children: [
                Expanded(
                  child: _bottomItem(
                    DomixiRoute.home,
                    Icons.home_outlined,
                    isVi ? 'Tổng quan' : 'Home',
                    active,
                  ),
                ),
                Expanded(
                  child: _bottomItem(
                    DomixiRoute.garden,
                    Icons.park_outlined,
                    isVi ? 'Khu vườn' : 'Garden',
                    active,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  child: Material(
                    color: DomixiTokens.brandBurgundy,
                    shape: const CircleBorder(),
                    elevation: 2,
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () => _navigateTo(DomixiRoute.recorder),
                      child: const SizedBox(
                        width: 48,
                        height: 48,
                        child: Icon(
                          Icons.mic,
                          color: DomixiTokens.voiceTerracotta,
                        ),
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: _bottomItem(
                    DomixiRoute.journal,
                    Icons.library_music_outlined,
                    isVi ? 'Nhật ký' : 'Journal',
                    active,
                  ),
                ),
                Expanded(
                  child: _bottomItem(
                    DomixiRoute.insight,
                    Icons.auto_awesome_outlined,
                    isVi ? 'Nhận xét' : 'Insight',
                    active,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _bottomItem(
    DomixiRoute route,
    IconData icon,
    String label,
    DomixiRoute active,
  ) {
    final selected = route == active;
    final color =
        selected ? DomixiTokens.brandBurgundy : DomixiTokens.textMuted;
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: () => _navigateTo(route),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 20, color: color),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTopbar(bool isVi, {required bool isLaptop}) {
    final session = widget.authController.session;
    final isDemo = widget.privacyController.mode == DomixiAppMode.demo;
    final subjectRaw = session?.pseudonymousSubjectId.value ?? 'dmx_preview';
    final subjectShort =
        subjectRaw.length > 14 ? '${subjectRaw.substring(0, 14)}…' : subjectRaw;
    final pending = widget.syncRepository.pendingCount;
    final syncLabel = pending == 0
        ? widget.localeController.copy.studioSyncSynced
        : widget.localeController.copy.studioSyncQueued;

    return Container(
      key: const ValueKey(DomixiUiIds.blockTopbar),
      padding: EdgeInsets.symmetric(
        horizontal: isLaptop ? 16 : 10,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius:
            isLaptop ? BorderRadius.circular(DomixiTokens.radiusLg) : BorderRadius.zero,
        border: isLaptop
            ? Border.all(color: DomixiTokens.borderSubtle)
            : const Border(
                bottom: BorderSide(color: DomixiTokens.borderSubtle),
              ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                if (!isLaptop) ...[
                  Flexible(
                    flex: 3,
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: Text(
                        widget.localeController.copy.brandName,
                        maxLines: 1,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.8,
                          color: DomixiTokens.brandBurgundy,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 5),
                ],
                Flexible(
                  flex: isLaptop ? 1 : 2,
                  child: Container(
                    key: const ValueKey(DomixiUiIds.badgeAppMode),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: isDemo
                          ? DomixiTokens.statusWarningBg
                          : DomixiTokens.bgSegmentedTrack,
                      borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                    ),
                    child: Text(
                      isDemo
                          ? (isLaptop
                              ? (isVi ? 'CHẾ ĐỘ DEMO' : 'DEMO MODE')
                              : 'DEMO')
                          : (isVi ? 'CÁ NHÂN' : 'PERSONAL'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                        color: isDemo
                            ? DomixiTokens.statusWarningText
                            : DomixiTokens.textPrimary,
                      ),
                    ),
                  ),
                ),
                if (isLaptop) ...[
                  const SizedBox(width: 8),
                  Flexible(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: DomixiTokens.bgCanvas,
                        borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                      ),
                      child: Text(
                        '${widget.localeController.copy.studioSubjectPrefix} · $subjectShort',
                        key: const ValueKey(DomixiUiIds.badgeSubjectId),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: DomixiTokens.textMuted,
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          if (isLaptop) ...[
            Container(
              key: const ValueKey(DomixiUiIds.badgeSyncStatus),
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: DomixiTokens.gardenMist,
                borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
              ),
              child: Text(
                '● $syncLabel · $pending',
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: DomixiTokens.gardenSage,
                ),
              ),
            ),
            const SizedBox(width: 8),
          ],
          DomixiLanguageSlider(controller: widget.localeController),
          if (!isLaptop) ...[
            const SizedBox(width: 4),
            TextButton(
              key: const ValueKey(DomixiUiIds.btnProfileShortcut),
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                minimumSize: const Size(0, 34),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                backgroundColor: DomixiTokens.bgSegmentedTrack,
                foregroundColor: DomixiTokens.textPrimary,
                shape: const StadiumBorder(),
              ),
              onPressed: () => _navigateTo(DomixiRoute.profile),
              child: Text(
                isVi ? 'Hồ sơ' : 'Profile',
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
              ),
            ),
          ] else ...[
            const SizedBox(width: 8),
            OutlinedButton(
              key: const ValueKey(DomixiUiIds.btnSignOut),
              style: OutlinedButton.styleFrom(
                foregroundColor: DomixiTokens.textMuted,
                side: const BorderSide(color: DomixiTokens.borderSubtle),
                shape: const StadiumBorder(),
                minimumSize: const Size(0, 36),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              ),
              onPressed: () => unawaited(_handleSignOut()),
              child: Text(
                widget.localeController.copy.studioSignOut,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildActivePage(bool isVi, {required bool isLaptop}) {
    final sessions =
        widget.journalRepository.listSessions(widget.privacyController.modeKey);
    return switch (widget.navigationController.activeRoute) {
      DomixiRoute.home => _buildHome(isVi, sessions, isLaptop: isLaptop),
      DomixiRoute.recorder => _buildRecorder(isVi, isLaptop: isLaptop),
      DomixiRoute.journal => _buildJournal(isVi, sessions, isLaptop: isLaptop),
      DomixiRoute.garden => _buildGarden(isVi, isLaptop: isLaptop),
      DomixiRoute.insight => _buildInsight(isVi, sessions, isLaptop: isLaptop),
      DomixiRoute.profile => _buildProfile(isVi, isLaptop: isLaptop),
    };
  }

  Widget _pageHeader(String title, String subtitle) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textPrimary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: const TextStyle(
              fontSize: 13,
              color: DomixiTokens.textMuted,
            ),
          ),
        ],
      ),
    );
  }

  Widget _qcPill(AudioGuardStatus? status, bool isVi) {
    final (bg, fg) = switch (status) {
      AudioGuardStatus.ready => (DomixiTokens.gardenMist, DomixiTokens.gardenSage),
      AudioGuardStatus.recheck => (
          DomixiTokens.statusWarningBg,
          DomixiTokens.statusWarningText,
        ),
      AudioGuardStatus.blocked => (const Color(0xFFFBE9E7), const Color(0xFFA63429)),
      null => (DomixiTokens.bgSegmentedTrack, DomixiTokens.textMuted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
      ),
      child: Text(
        _guardStatusLabel(status, isVi),
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }

  // -------------------- PAGE 1: HOME --------------------
  Widget _buildHome(
    bool isVi,
    List<VoiceJournalSession> sessions, {
    required bool isLaptop,
  }) {
    final tree = _activeTreeGame;
    final guarded = tree.isGuardedDate(_todayLocalDate());
    final userName = widget.authController.session?.displayName ?? '';
    final greeting = userName.isNotEmpty
        ? (isVi
            ? 'Chào $userName · Daily Voice Quest'
            : 'Hello $userName · Daily Voice Quest')
        : (isVi ? 'Chào bạn · Daily Voice Quest' : 'Welcome · Daily Voice Quest');

    final questCard = Container(
      key: const ValueKey(DomixiUiIds.blockDailyQuest),
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        color: DomixiTokens.bgStudioWine,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          const Positioned(
            right: -36,
            top: -28,
            child: IgnorePointer(
              child: Opacity(
                opacity: 0.35,
                child: SizedBox(
                  width: 210,
                  height: 210,
                  child: CustomPaint(painter: ConcentricVoiceRingsPainter()),
                ),
              ),
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi
                    ? 'Nhiệm vụ hôm nay · Gửi lời chào cho khu vườn'
                    : 'Today’s Quest · Say hello to your garden',
                style: const TextStyle(
                  color: DomixiTokens.voicePeach,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                isVi
                    ? '“Hôm nay tôi thức dậy vào buổi sáng và chuẩn bị bắt đầu một ngày mới.”'
                    : '“Today I woke up in the morning and prepared to start a calm new day.”',
                style: const TextStyle(
                  color: DomixiTokens.textOnDark,
                  fontSize: 17,
                  height: 1.4,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                children: [
                  ElevatedButton(
                    key: const ValueKey(DomixiUiIds.btnStartQuest),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: DomixiTokens.voiceTerracotta,
                      foregroundColor: DomixiTokens.textPrimary,
                      shape: const StadiumBorder(),
                    ),
                    onPressed: () {
                      setState(() => _taskId = 'daily_quest_v1');
                      _navigateTo(DomixiRoute.recorder);
                    },
                    child: Text(
                      isVi ? '● Bắt đầu ghi âm (20–30s)' : '● Start Recording (20–30s)',
                    ),
                  ),
                  OutlinedButton(
                    key: const ValueKey(DomixiUiIds.btnRestTodayHome),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: DomixiTokens.textOnDark,
                      side: const BorderSide(color: DomixiTokens.voicePeach),
                      shape: const StadiumBorder(),
                    ),
                    onPressed: () =>
                        setState(() => tree.activateRestToday(_todayLocalDate())),
                    child: Text(
                      guarded
                          ? (isVi ? '🛡 Đã bảo vệ hôm nay' : '🛡 Guarded Today')
                          : (isVi
                              ? '🛡 Nghỉ hôm nay (Không mất streak)'
                              : '🛡 Rest Today (No Penalty)'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );

    final gardenMini = Container(
      key: const ValueKey(DomixiUiIds.blockHomeGardenPreview),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: DomixiTokens.gardenMist,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  tree.treeName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.gardenSage,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: DomixiTokens.bgCard,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                ),
                child: Text(
                  '🛡 ${tree.guardShields}/3',
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.gardenSage,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Center(
            child: SizedBox(
              width: 126,
              height: 116,
              child: CustomPaint(
                painter: BotanicalTreePainter(
                  stage: tree.progress.stage,
                  guarded: guarded,
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  '${tree.progress.streakDays} ${widget.localeController.copy.studioStreakLabel}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.gardenSage,
                  ),
                ),
              ),
              const SizedBox(width: 6),
              Text(
                widget.localeController.copy.stageName(tree.progress.stage.key),
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: DomixiTokens.gardenSage,
                ),
              ),
            ],
          ),
        ],
      ),
    );

    final recent = sessions.take(3).toList(growable: false);

    return ListView(
      key: const ValueKey(DomixiUiIds.pageHome),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          greeting,
          isVi
              ? 'Ghi một đoạn giọng ngắn 20–30 giây để nuôi cây và tạo nhật ký giọng nói cá nhân.'
              : 'Record a short 20–30 second voice check-in to grow your tree and personal journal.',
        ),
        if (isLaptop)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 3, child: questCard),
              const SizedBox(width: 16),
              Expanded(flex: 2, child: gardenMini),
            ],
          )
        else ...[
          questCard,
          const SizedBox(height: 14),
          gardenMini,
        ],
        const SizedBox(height: 16),
        Container(
          key: const ValueKey(DomixiUiIds.blockHomeRecent),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi ? 'Phiên ghi âm gần đây' : 'Recent Voice Sessions',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: DomixiTokens.textPrimary,
                ),
              ),
              const SizedBox(height: 10),
              if (recent.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: DomixiTokens.bgCanvas,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    isVi
                        ? 'Chưa có phiên ghi âm nào. Hãy bắt đầu Daily Voice Quest đầu tiên!'
                        : 'No voice sessions yet. Start your first Daily Voice Quest!',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 13,
                      color: DomixiTokens.textMuted,
                    ),
                  ),
                )
              else
                for (final s in recent)
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 10,
                    ),
                    decoration: BoxDecoration(
                      color: DomixiTokens.bgCanvas,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              s.localDate,
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 12,
                              ),
                            ),
                            Text(
                              s.taskId == 'voice_postcard_v1'
                                  ? 'Voice Postcard'
                                  : (isVi
                                      ? 'Daily Voice Quest (Chuẩn so sánh)'
                                      : 'Daily Voice Quest'),
                              style: const TextStyle(
                                fontSize: 12,
                                color: DomixiTokens.textMuted,
                              ),
                            ),
                            if (s.isDemo)
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: DomixiTokens.statusWarningBg,
                                  borderRadius: BorderRadius.circular(
                                    DomixiTokens.radiusPill,
                                  ),
                                ),
                                child: const Text(
                                  'DEMO',
                                  style: TextStyle(
                                    fontSize: 9,
                                    fontWeight: FontWeight.w700,
                                    color: DomixiTokens.statusWarningText,
                                  ),
                                ),
                              ),
                          ],
                        ),
                        Wrap(
                          spacing: 8,
                          runSpacing: 4,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              '${(s.durationMs / 1000).toStringAsFixed(1)}s · SNR ${s.snrDb} dB',
                              style: const TextStyle(
                                fontSize: 12,
                                color: DomixiTokens.textMuted,
                              ),
                            ),
                            _qcPill(s.qcStatus, isVi),
                          ],
                        ),
                      ],
                    ),
                  ),
            ],
          ),
        ),
      ],
    );
  }

  // -------------------- PAGE 2: RECORDER & AUDIO GUARD --------------------
  Widget _buildRecorder(bool isVi, {required bool isLaptop}) {
    final guard = _pendingReport;
    final hasPending = guard != null && _pendingPayload != null;
    final canSave =
        hasPending && guard.status != AudioGuardStatus.blocked && !_isMicRecording;
    final isPlayingPreview = _playingId == '__preview__';
    final durationText = _isMicRecording
        ? '${(_recordingElapsedMs / 1000).toStringAsFixed(1)}s'
        : guard != null
            ? '${(guard.durationMs / 1000).toStringAsFixed(1)}s'
            : _latestPayload != null
                ? '${(_latestPayload!.audioMetrics.durationMs / 1000).toStringAsFixed(1)}s'
                : '0.0s';
    final snrText = _isMicRecording
        ? 'LIVE'
        : guard != null
            ? '${guard.snrDb} dB'
            : _latestPayload != null
                ? '${_latestPayload!.audioMetrics.snrDb} dB'
                : '-- dB';

    final recorderCard = Container(
      key: const ValueKey(DomixiUiIds.blockVoiceRecorder),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: DomixiTokens.bgStudioWine,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            key: const ValueKey(DomixiUiIds.ctrlTaskTabs),
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                _darkSegmentTab(
                  label: isVi ? 'Daily Voice Quest' : 'Daily Voice Quest',
                  active: _taskId == 'daily_quest_v1',
                  onTap: () => setState(() => _taskId = 'daily_quest_v1'),
                ),
                const SizedBox(width: 6),
                _darkSegmentTab(
                  label: isVi ? 'Voice Postcard' : 'Voice Postcard',
                  active: _taskId == 'voice_postcard_v1',
                  onTap: () => setState(() => _taskId = 'voice_postcard_v1'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Container(
            key: const ValueKey(DomixiUiIds.blockReadingPrompt),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.07),
              border: Border.all(color: DomixiTokens.borderWineRing),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              _taskId == 'daily_quest_v1'
                  ? (isVi
                      ? '“Hôm nay tôi thức dậy vào buổi sáng và chuẩn bị bắt đầu một ngày mới.”'
                      : '“Today I woke up in the morning and prepared to start a calm new day.”')
                  : (isVi
                      ? 'Ghi lại lời nhắn tự do cho chính mình hôm nay (20–30 giây).'
                      : 'Record a free-form personal voice postcard for yourself today.'),
              style: const TextStyle(
                color: DomixiTokens.textOnDark,
                fontSize: 15,
                height: 1.45,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: SizedBox(
              height: 140,
              child: CustomPaint(
                painter: ConcentricVoiceRingsPainter(
                  pulseScale: _isMicRecording ? (1.0 + _liveInputLevel * 0.28) : 1.0,
                ),
              ),
            ),
          ),
          if (_isMicRecording) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFC62828).withValues(alpha: 0.22),
                border: Border.all(color: const Color(0xFFEF9A9A)),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    isVi
                        ? '● Đang ghi âm bằng Micro · ${_formatElapsed(_recordingElapsedMs)}'
                        : '● Recording via Microphone · ${_formatElapsed(_recordingElapsedMs)}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: DomixiTokens.textOnDark,
                    ),
                  ),
                  const SizedBox(height: 6),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: _liveInputLevel.clamp(0.06, 1.0),
                      minHeight: 6,
                      backgroundColor: Colors.white.withValues(alpha: 0.16),
                      valueColor: const AlwaysStoppedAnimation<Color>(
                        DomixiTokens.voiceTerracotta,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(
            key: const ValueKey(DomixiUiIds.meterAudioMetrics),
            children: [
              Expanded(
                child: _darkMetricTile(
                  widget.localeController.copy.studioMetricDuration,
                  durationText,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _darkMetricTile(
                  widget.localeController.copy.studioMetricSnr,
                  snrText,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          ElevatedButton(
            key: const ValueKey(DomixiUiIds.ctrlRecordToggle),
            style: ElevatedButton.styleFrom(
              backgroundColor: _isMicRecording
                  ? const Color(0xFFC62828)
                  : DomixiTokens.voiceTerracotta,
              foregroundColor: _isMicRecording
                  ? DomixiTokens.textOnDark
                  : DomixiTokens.textPrimary,
              shape: const StadiumBorder(),
              minimumSize: const Size(0, 50),
            ),
            onPressed: () => unawaited(_toggleMicRecording(isVi)),
            child: Text(
              _isMicRecording
                  ? (isVi
                      ? '■ Dừng ghi âm · ${_formatElapsed(_recordingElapsedMs)}'
                      : '■ Stop Recording · ${_formatElapsed(_recordingElapsedMs)}')
                  : (isVi ? '● Ghi âm bằng Micro' : '● Record with Microphone'),
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              OutlinedButton(
                key: const ValueKey(DomixiUiIds.ctrlWavUpload),
                style: OutlinedButton.styleFrom(
                  foregroundColor: DomixiTokens.textOnDark,
                  side: const BorderSide(color: DomixiTokens.voicePeach),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => unawaited(_handleWavUpload(isVi)),
                child: Text(
                  isVi ? 'Tải tệp .wav (≤ 15MB)' : 'Upload .wav (≤ 15MB)',
                ),
              ),
              OutlinedButton(
                key: const ValueKey(DomixiUiIds.btnDemoCapture),
                style: OutlinedButton.styleFrom(
                  foregroundColor: DomixiTokens.textOnDark,
                  side: const BorderSide(color: DomixiTokens.voicePeach),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => unawaited(_stageSyntheticPreset(noisy: false)),
                child: Text(isVi ? 'Mẫu Demo (Sạch)' : 'Clean Demo Sample'),
              ),
              OutlinedButton(
                key: const ValueKey('domixi-btn-demo-noisy'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: DomixiTokens.textOnDark,
                  side: const BorderSide(color: DomixiTokens.voicePeach),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => unawaited(_stageSyntheticPreset(noisy: true)),
                child: Text(isVi ? 'Mẫu Demo (Nhiễu)' : 'Noisy Demo Sample'),
              ),
            ],
          ),
          if (_recorderFeedback.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: _recorderFeedbackIsError
                    ? DomixiTokens.statusWarningBg
                    : DomixiTokens.gardenMist,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                _recorderFeedback,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: _recorderFeedbackIsError
                      ? DomixiTokens.statusWarningText
                      : DomixiTokens.gardenSage,
                ),
              ),
            ),
          ],
          const SizedBox(height: 12),
          Center(
            child: Container(
              key: const ValueKey(DomixiUiIds.badgeBufferHygiene),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              decoration: BoxDecoration(
                color: DomixiTokens.gardenMist,
                borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
              ),
              child: Text(
                '● ${_bufferWiped ? widget.localeController.copy.studioBufferWiped : widget.localeController.copy.studioBufferIdle}',
                style: const TextStyle(
                  color: DomixiTokens.gardenSage,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
    );

    final rightColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockAudioGuard),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      isVi ? 'Audio Guard · Kiểm tra chất lượng' : 'Audio Guard · Quality Shield',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  _qcPill(guard?.status, isVi),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _guardCell(
                      isVi ? 'Thời lượng' : 'Duration',
                      guard != null
                          ? '${(guard.durationMs / 1000).toStringAsFixed(1)}s'
                          : '--',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _guardCell(
                      'SNR',
                      guard != null ? '${guard.snrDb} dB' : '--',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _guardCell(
                      'Clipping',
                      guard != null ? '${guard.clippingPercent}%' : '--',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _guardCell(
                      isVi ? 'Tín hiệu' : 'Signal',
                      guard != null
                          ? (guard.silenceOk ? 'OK' : (isVi ? 'Quá nhỏ' : 'Low'))
                          : '--',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                guard == null
                    ? (isVi
                        ? 'Nhấn ghi âm hoặc thử mẫu để kiểm tra nhiễu, độ dài và mức cắt âm trên thiết bị biên.'
                        : 'Capture or load a sample to evaluate SNR, duration, silence, and clipping on-device.')
                    : guard.status == AudioGuardStatus.ready
                        ? (isVi
                            ? 'Chất lượng âm thanh đạt chuẩn. Bạn có thể lưu & nuôi cây ngay.'
                            : 'Audio quality passed. Ready to save and grow your tree.')
                        : (isVi
                            ? 'Phát hiện môi trường nhiễu hoặc cắt âm. Khuyến nghị thu lại ở nơi yên tĩnh hơn.'
                            : 'Background noise or clipping detected. Re-recording in a quieter spot is advised.'),
                style: const TextStyle(
                  fontSize: 12,
                  color: DomixiTokens.textMuted,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockInstantReplay),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      isVi
                          ? 'Nghe lại cục bộ (0 byte tải lên mạng)'
                          : 'On-Device Instant Replay (0 bytes uploaded)',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (hasPending)
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 32),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 4,
                        ),
                        shape: const StadiumBorder(),
                      ),
                      onPressed: () => unawaited(_toggleAudioPlayback('__preview__')),
                      child: Text(
                        isPlayingPreview
                            ? (isVi ? 'Tạm dừng' : 'Pause')
                            : (isVi ? 'Nghe lại' : 'Play'),
                        style: const TextStyle(fontSize: 11),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              if (hasPending)
                Container(
                  height: 64,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: DomixiTokens.bgCanvas,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: CustomPaint(
                      painter: _WaveformBarPainter(
                        peaks: guard.waveformPeaks,
                        progress: isPlayingPreview ? _playbackProgress : 0.0,
                        activeColor: DomixiTokens.brandBurgundy,
                      ),
                    ),
                  ),
                )
              else
                Text(
                  isVi
                      ? 'Sóng âm bản thu sẽ hiển thị tại đây để bạn tự kiểm tra trước khi lưu.'
                      : 'Your captured waveform appears here so you can review before saving.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: DomixiTokens.textMuted,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi
                    ? 'Tự ghi nhận ngữ cảnh hôm nay (tùy chọn)'
                    : 'Optional self-reported context',
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                key: const ValueKey(DomixiUiIds.ctrlSelfReport),
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final tag in ['hoarseness', 'sore_throat', 'fatigue', 'dyspnea'])
                    FilterChip(
                      label: Text(_symptomLabel(tag, isVi)),
                      selected: _selfReportTags.contains(tag),
                      selectedColor: DomixiTokens.brandBurgundy,
                      checkmarkColor: DomixiTokens.textOnDark,
                      backgroundColor: DomixiTokens.bgSegmentedTrack,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: _selfReportTags.contains(tag)
                            ? DomixiTokens.textOnDark
                            : DomixiTokens.textPrimary,
                      ),
                      onSelected: (v) => setState(
                        () => v
                            ? _selfReportTags.add(tag)
                            : _selfReportTags.remove(tag),
                      ),
                    ),
                ],
              ),
              if (_selfReportTags.contains('dyspnea'))
                Container(
                  key: const ValueKey(DomixiUiIds.alertEmergencySafety),
                  margin: const EdgeInsets.only(top: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFBE9E7),
                    border: Border.all(color: const Color(0xFFC62828), width: 1.5),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    isVi
                        ? '⚠ Cảnh báo an toàn: Nếu bạn đang khó thở nặng hoặc đau ngực, hãy dừng ứng dụng và tìm hỗ trợ y tế khẩn cấp ngay.'
                        : '⚠ Safety Alert: If breathing is severe or painful, stop the app and seek emergency medical care immediately.',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF8E1B1B),
                    ),
                  ),
                ),
              const SizedBox(height: 6),
              Material(
                type: MaterialType.transparency,
                child: CheckboxListTile(
                  key: const ValueKey(DomixiUiIds.ctrlLocalReplayConsent),
                  contentPadding: EdgeInsets.zero,
                  controlAffinity: ListTileControlAffinity.leading,
                  activeColor: DomixiTokens.gardenSage,
                  value: widget.privacyController.consent.localReplay,
                  onChanged: (v) => widget.privacyController
                      .updateConsent(localReplay: v ?? false),
                  title: Text(
                    isVi
                        ? 'Lưu cục bộ trên thiết bị để nghe lại A/B (không gửi lên máy chủ)'
                        : 'Keep audio locally for A/B Replay (never uploaded)',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: DomixiTokens.gardenSage,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              if (!hasPending && !_isMicRecording)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    isVi
                        ? 'Ghi âm bằng Micro, tải tệp .wav hoặc chọn Mẫu Demo để kích hoạt nút Lưu.'
                        : 'Record via mic, upload a .wav, or pick a Demo sample to enable saving.',
                    style: const TextStyle(
                      fontSize: 11,
                      color: DomixiTokens.textMuted,
                    ),
                  ),
                ),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      key: const ValueKey(DomixiUiIds.btnSaveRecording),
                      onPressed: canSave ? () => unawaited(_saveStagedTake()) : null,
                      child: Text(isVi ? 'Lưu & Nuôi cây' : 'Save & Grow'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  OutlinedButton(
                    key: const ValueKey(DomixiUiIds.btnRerecord),
                    onPressed: hasPending || _selfReportTags.isNotEmpty
                        ? () => setState(() {
                              _stopPreviewPlayback();
                              _pendingReport = null;
                              _pendingPayload = null;
                              _pendingWavBytes = null;
                              _selfReportTags.clear();
                              _recorderFeedback = '';
                              _recorderFeedbackIsError = false;
                            })
                        : null,
                    child: Text(isVi ? 'Thu lại' : 'Re-record'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );

    return ListView(
      key: const ValueKey(DomixiUiIds.pageRecorder),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          isVi ? 'Ghi âm & Audio Guard' : 'Recorder & Audio Guard',
          isVi
              ? 'Trích xuất đặc trưng âm học ngay trên thiết bị biên và xóa sạch bộ đệm âm thanh thô.'
              : 'Extract acoustic features on-device and immediately wipe raw audio buffers.',
        ),
        if (isLaptop)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 11, child: recorderCard),
              const SizedBox(width: 16),
              Expanded(flex: 10, child: rightColumn),
            ],
          )
        else ...[
          recorderCard,
          const SizedBox(height: 14),
          rightColumn,
        ],
      ],
    );
  }

  Widget _darkSegmentTab({
    required String label,
    required bool active,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: Material(
        color: active ? DomixiTokens.brandBurgundy : Colors.transparent,
        borderRadius: BorderRadius.circular(9),
        child: InkWell(
          borderRadius: BorderRadius.circular(9),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 8),
            child: Text(
              label,
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: active
                    ? DomixiTokens.textOnDark
                    : DomixiTokens.textOnDarkMuted,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _darkMetricTile(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: DomixiTokens.borderWineRing,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textOnDarkMuted,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textOnDark,
            ),
          ),
        ],
      ),
    );
  }

  Widget _guardCell(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCanvas,
        borderRadius: BorderRadius.circular(9),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10, color: DomixiTokens.textMuted),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  // -------------------- PAGE 3: JOURNAL & A/B REPLAY --------------------
  Widget _buildJournal(
    bool isVi,
    List<VoiceJournalSession> sessions, {
    required bool isLaptop,
  }) {
    final modeKey = widget.privacyController.modeKey;
    final tree = _activeTreeGame;
    final recordedDates = sessions.map((s) => s.localDate).toSet();
    final today = DateTime.now();
    final calDates = List<String>.generate(14, (i) {
      final d = today.subtract(Duration(days: 13 - i));
      return '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    });

    final comparable =
        widget.journalRepository.getComparableSessions(modeKey, taskId: 'daily_quest_v1');
    final VoiceJournalSession? sessionA = comparable.isEmpty
        ? null
        : comparable.firstWhere(
            (s) => s.sessionId == _selectedAId,
            orElse: () => comparable.first,
          );
    final VoiceJournalSession? sessionB = comparable.length < 2
        ? null
        : comparable.firstWhere(
            (s) => s.sessionId == _selectedBId && s.sessionId != sessionA?.sessionId,
            orElse: () => comparable.firstWhere(
              (s) => s.sessionId != sessionA?.sessionId,
              orElse: () => comparable[1],
            ),
          );

    return ListView(
      key: const ValueKey(DomixiUiIds.pageJournal),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          isVi ? 'Nhật ký Giọng nói & A/B Replay' : 'Voice Journal & A/B Replay',
          isVi
              ? 'Theo dõi lịch sử 14 ngày gần nhất và nghe đối chiếu hai bản thu cùng nhiệm vụ.'
              : 'Review your last 14 days and compare two comparable voice check-ins side by side.',
        ),
        Container(
          key: const ValueKey(DomixiUiIds.blockJournalCalendar),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 6,
                children: [
                  Text(
                    isVi ? 'Lịch 14 ngày gần nhất' : 'Last 14 Days Calendar',
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text(
                    isVi
                        ? '● Đã thu   🛡 Đã bảo vệ   ○ Chưa thu'
                        : '● Recorded   🛡 Guarded   ○ Empty',
                    style: const TextStyle(
                      fontSize: 11,
                      color: DomixiTokens.textMuted,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: calDates.length,
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: isLaptop ? 14 : 7,
                  mainAxisSpacing: 6,
                  crossAxisSpacing: 6,
                  childAspectRatio: 0.9,
                ),
                itemBuilder: (context, idx) {
                  final dateStr = calDates[idx];
                  final day = dateStr.substring(8, 10);
                  final isRec = recordedDates.contains(dateStr);
                  final isGuarded = tree.isGuardedDate(dateStr);
                  final bg = isRec
                      ? DomixiTokens.brandBurgundy
                      : isGuarded
                          ? DomixiTokens.gardenMist
                          : DomixiTokens.bgCanvas;
                  final fg = isRec
                      ? DomixiTokens.textOnDark
                      : isGuarded
                          ? DomixiTokens.gardenSage
                          : DomixiTokens.textMuted;
                  return Container(
                    decoration: BoxDecoration(
                      color: bg,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          day,
                          style: TextStyle(
                            fontSize: 11,
                            height: 1.15,
                            fontWeight: FontWeight.w700,
                            color: fg,
                          ),
                        ),
                        Text(
                          isRec ? '●' : (isGuarded ? '🛡' : '○'),
                          style: TextStyle(
                            fontSize: 10,
                            height: 1.15,
                            color: fg,
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockAbPlayer),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi
                    ? 'Trình nghe đối chiếu A/B (Dual-Waveform · Cùng nhiệm vụ)'
                    : 'Dual-Waveform A/B Replay Player (Same Task Only)',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 12),
              if (sessionA != null && sessionB != null) ...[
                _abDropdownRow(
                  isVi: isVi,
                  isLaptop: isLaptop,
                  comparable: comparable,
                  sessionA: sessionA,
                  sessionB: sessionB,
                ),
                const SizedBox(height: 12),
                if (isLaptop)
                  Row(
                    children: [
                      Expanded(
                        child: _abTrackCard(
                          label: 'A · ${sessionA.localDate}',
                          session: sessionA,
                          color: DomixiTokens.brandBurgundy,
                          isVi: isVi,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _abTrackCard(
                          label: 'B · ${sessionB.localDate}',
                          session: sessionB,
                          color: DomixiTokens.gardenSage,
                          isVi: isVi,
                        ),
                      ),
                    ],
                  )
                else ...[
                  _abTrackCard(
                    label: 'A · ${sessionA.localDate}',
                    session: sessionA,
                    color: DomixiTokens.brandBurgundy,
                    isVi: isVi,
                  ),
                  const SizedBox(height: 10),
                  _abTrackCard(
                    label: 'B · ${sessionB.localDate}',
                    session: sessionB,
                    color: DomixiTokens.gardenSage,
                    isVi: isVi,
                  ),
                ],
                const SizedBox(height: 10),
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    Text(
                      'Δ Duration: ${((sessionB.durationMs - sessionA.durationMs) / 1000).toStringAsFixed(1)}s · Δ SNR: ${(sessionB.snrDb - sessionA.snrDb).toStringAsFixed(1)} dB',
                      style: const TextStyle(
                        fontSize: 12,
                        color: DomixiTokens.textMuted,
                      ),
                    ),
                    OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 34),
                        shape: const StadiumBorder(),
                      ),
                      onPressed: () {
                        final nextId = _playingId == sessionA.sessionId
                            ? sessionB.sessionId
                            : sessionA.sessionId;
                        unawaited(_toggleAudioPlayback(nextId));
                      },
                      child: Text(
                        isVi ? 'Chuyển nhanh A ↔ B' : 'Switch A ↔ B',
                        style: const TextStyle(fontSize: 11),
                      ),
                    ),
                  ],
                ),
              ] else
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: DomixiTokens.bgCanvas,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    isVi
                        ? 'Cần ít nhất 2 bản ghi Daily Voice Quest cục bộ để mở đối chiếu A/B.'
                        : 'Record at least 2 local Daily Voice Quest sessions to unlock A/B Replay.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 13,
                      color: DomixiTokens.textMuted,
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            key: const ValueKey(DomixiUiIds.listJournalSessions),
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi ? 'Danh sách bản ghi cục bộ' : 'Local Voice Sessions',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              if (sessions.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: DomixiTokens.bgCanvas,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    isVi ? 'Chưa có phiên ghi âm nào.' : 'No sessions saved yet.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 13,
                      color: DomixiTokens.textMuted,
                    ),
                  ),
                )
              else
                for (final s in sessions)
                  Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: DomixiTokens.bgCanvas,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Wrap(
                                spacing: 6,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  Text(
                                    s.localDate,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 13,
                                    ),
                                  ),
                                  _qcPill(s.qcStatus, isVi),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${(s.durationMs / 1000).toStringAsFixed(1)}s · SNR ${s.snrDb} dB${s.selfReportTags.isNotEmpty ? ' · ${s.selfReportTags.map((tag) => _symptomLabel(tag, isVi)).join(', ')}' : ''}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: DomixiTokens.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (s.hasLocalAudio)
                          IconButton(
                            tooltip: isVi ? 'Nghe lại' : 'Play',
                            icon: Icon(
                              _playingId == s.sessionId
                                  ? Icons.pause_circle_filled
                                  : Icons.play_circle_outline,
                              color: DomixiTokens.brandBurgundy,
                            ),
                            onPressed: () =>
                                unawaited(_toggleAudioPlayback(s.sessionId)),
                          ),
                        IconButton(
                          tooltip: isVi ? 'Xóa' : 'Delete',
                          icon: const Icon(
                            Icons.delete_outline,
                            color: DomixiTokens.statusWarningText,
                          ),
                          onPressed: () async {
                            _stopPreviewPlayback();
                            await widget.journalRepository
                                .deleteSession(modeKey, s.sessionId);
                            if (mounted) setState(() {});
                          },
                        ),
                      ],
                    ),
                  ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _abDropdownRow({
    required bool isVi,
    required bool isLaptop,
    required List<VoiceJournalSession> comparable,
    required VoiceJournalSession sessionA,
    required VoiceJournalSession sessionB,
  }) {
    Widget picker(String label, String value, ValueChanged<String?> onChanged) {
      return DropdownButtonFormField<String>(
        key: ValueKey('ab_${label}_${value}_${comparable.length}'),
        initialValue: value,
        isExpanded: true,
        decoration: InputDecoration(
          labelText: label,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 12,
            vertical: 10,
          ),
        ),
        items: comparable
            .map(
              (s) => DropdownMenuItem<String>(
                value: s.sessionId,
                child: Text(
                  '${s.localDate} · ${(s.durationMs / 1000).toStringAsFixed(1)}s · ${s.snrDb} dB',
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12),
                ),
              ),
            )
            .toList(growable: false),
        onChanged: onChanged,
      );
    }

    final aPicker = picker(
      isVi ? 'Chọn bản A' : 'Select Take A',
      sessionA.sessionId,
      (v) => setState(() => _selectedAId = v),
    );
    final bPicker = picker(
      isVi ? 'Chọn bản B' : 'Select Take B',
      sessionB.sessionId,
      (v) => setState(() => _selectedBId = v),
    );

    if (isLaptop) {
      return Row(
        children: [
          Expanded(child: aPicker),
          const SizedBox(width: 12),
          Expanded(child: bPicker),
        ],
      );
    }
    return Column(
      children: [
        aPicker,
        const SizedBox(height: 10),
        bPicker,
      ],
    );
  }

  Widget _abTrackCard({
    required String label,
    required VoiceJournalSession session,
    required Color color,
    required bool isVi,
  }) {
    final isPlaying = _playingId == session.sessionId;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCanvas,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                label,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 30),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  shape: const StadiumBorder(),
                ),
                onPressed: () =>
                    unawaited(_toggleAudioPlayback(session.sessionId)),
                child: Text(
                  isPlaying
                      ? (isVi ? 'Tạm dừng' : 'Pause')
                      : (isVi ? 'Phát' : 'Play'),
                  style: const TextStyle(fontSize: 11),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 48,
            width: double.infinity,
            child: CustomPaint(
              painter: _WaveformBarPainter(
                peaks: session.waveformPeaks,
                progress: isPlaying ? _playbackProgress : 0.0,
                activeColor: color,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // -------------------- PAGE 4: GARDEN & TREE GUARD --------------------
  Widget _buildGarden(bool isVi, {required bool isLaptop}) {
    final tree = _activeTreeGame;
    final guarded = tree.isGuardedDate(_todayLocalDate());
    final recap = tree.getWeeklyRecap(DateTime.now());
    const stages = TreeGrowthStage.values;
    final reachedIdx = stages.indexOf(tree.progress.stage);

    final treeCard = Container(
      key: const ValueKey(DomixiUiIds.blockTreeMinigame),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: DomixiTokens.gardenMist,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      child: Column(
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  tree.treeName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.gardenSage,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: DomixiTokens.bgCard,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                ),
                child: Text(
                  '🛡 ${tree.guardShields}/3',
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.gardenSage,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          SizedBox(
            key: const ValueKey(DomixiUiIds.visualBotanicalTree),
            width: 184,
            height: 168,
            child: CustomPaint(
              painter: BotanicalTreePainter(
                stage: tree.progress.stage,
                guarded: guarded,
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            key: const ValueKey(DomixiUiIds.visualTreeStage),
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (var i = 0; i < stages.length; i++)
                Expanded(
                  child: Column(
                    children: [
                      Container(
                        width: 24,
                        height: 24,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: i <= reachedIdx
                              ? DomixiTokens.gardenSage
                              : Colors.transparent,
                          border: Border.all(
                            color: DomixiTokens.gardenSage,
                            width: 2,
                          ),
                        ),
                        child: i <= reachedIdx
                            ? const Icon(
                                Icons.check,
                                size: 13,
                                color: DomixiTokens.textOnDark,
                              )
                            : null,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        widget.localeController.copy.stageName(stages[i].key),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          color: DomixiTokens.gardenSage,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            '${tree.progress.streakDays} ${widget.localeController.copy.studioStreakLabel}',
            key: const ValueKey(DomixiUiIds.metricStreakCount),
            style: const TextStyle(
              fontSize: 32,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.gardenSage,
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: TextField(
                  key: const ValueKey(DomixiUiIds.inputTreeName),
                  controller: _treeNameCtrl,
                  maxLength: 32,
                  decoration: InputDecoration(
                    counterText: '',
                    labelText: isVi ? 'Đặt tên cho cây' : 'Rename your tree',
                    hintText: isVi ? 'Ví dụ: Cây Nhỏ' : 'e.g., Little Sprout',
                  ),
                  onSubmitted: (v) => setState(() => tree.renameTree(v)),
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: DomixiTokens.gardenSage,
                  foregroundColor: DomixiTokens.textOnDark,
                ),
                onPressed: () =>
                    setState(() => tree.renameTree(_treeNameCtrl.text)),
                child: Text(isVi ? 'Lưu' : 'Save'),
              ),
            ],
          ),
        ],
      ),
    );

    final sideColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockTreeGuard),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      isVi ? 'Khiên bảo vệ cây (Tree Guard)' : 'Tree Guard Shields',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    '🛡 ${tree.guardShields} / 3',
                    style: const TextStyle(
                      fontWeight: FontWeight.w700,
                      color: DomixiTokens.gardenSage,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                isVi
                    ? 'Khởi đầu 2 khiên, nhận thêm +1 mỗi 5 ngày streak (tối đa 3). Nghỉ hôm nay bảo vệ streak mà không bị phạt.'
                    : 'Start with 2 shields, earn +1 every 5 streak days (max 3). Rest Today protects your streak without penalty.',
                style: const TextStyle(
                  fontSize: 12,
                  color: DomixiTokens.textMuted,
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                key: const ValueKey(DomixiUiIds.btnRestToday),
                style: ElevatedButton.styleFrom(
                  backgroundColor: DomixiTokens.gardenSage,
                  foregroundColor: DomixiTokens.textOnDark,
                  shape: const StadiumBorder(),
                ),
                onPressed: () =>
                    setState(() => tree.activateRestToday(_todayLocalDate())),
                child: Text(
                  guarded
                      ? (isVi ? '🛡 Đã bảo vệ hôm nay' : '🛡 Guarded Today')
                      : (isVi
                          ? 'Nghỉ hôm nay (Không mất streak)'
                          : 'Rest Today (No Penalty)'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockWeeklyRecap),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                isVi ? 'Tổng kết 7 ngày qua' : 'Weekly Recap (Past 7 Days)',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _recapTile(
                      isVi ? 'Phiên đã thu' : 'Recorded sessions',
                      '${recap.sessionsCount}',
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _recapTile(
                      isVi ? 'Ngày được bảo vệ' : 'Guarded rest days',
                      '${recap.guardedDaysCount}',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );

    return ListView(
      key: const ValueKey(DomixiUiIds.pageGarden),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          isVi ? 'Khu vườn Giọng nói & Tree Guard' : 'Voice Garden & Tree Guard',
          isVi
              ? 'Mỗi ngày ghi âm hợp lệ nuôi cây tiến thêm tối đa 1 bước — dịu dàng, không phạt streak.'
              : 'Each valid daily check-in grows your tree up to 1 step per day with gentle streak protection.',
        ),
        if (isLaptop)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(flex: 11, child: treeCard),
              const SizedBox(width: 16),
              Expanded(flex: 10, child: sideColumn),
            ],
          )
        else ...[
          treeCard,
          const SizedBox(height: 14),
          sideColumn,
        ],
      ],
    );
  }

  Widget _recapTile(String label, String value) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCanvas,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 11, color: DomixiTokens.textMuted),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  // -------------------- PAGE 5: INSIGHT & RESEARCH SANDBOX --------------------
  Widget _buildInsight(
    bool isVi,
    List<VoiceJournalSession> sessions, {
    required bool isLaptop,
  }) {
    final cards = widget.insightPresenter.buildCards(
      sessions: sessions,
      isVietnamese: isVi,
      latestAdvisory: _latestAdvisory,
    );
    final effectivePayload = _latestPayload ??
        sessions.where((s) => s.payload != null).map((s) => s.payload).firstOrNull;

    String sourceTagText(InsightSourceTag tag) => switch (tag) {
          InsightSourceTag.verifiedAnalysis =>
            isVi ? 'PHÂN TÍCH ĐÃ XÁC THỰC' : 'VERIFIED ANALYSIS',
          InsightSourceTag.selfReported =>
            isVi ? 'NGƯỜI DÙNG TỰ GHI NHẬN' : 'SELF-REPORTED',
          InsightSourceTag.insufficientData =>
            isVi ? 'CHƯA ĐỦ DỮ LIỆU' : 'INSUFFICIENT DATA',
        };

    return ListView(
      key: const ValueKey(DomixiUiIds.pageInsight),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          isVi ? 'Nhận xét Giọng nói (Insight)' : 'Voice Insight & Screening',
          isVi
              ? 'Nhận xét 3 phần trung thực (Quan sát – Bối cảnh – Gợi ý), luôn tách bạch với chẩn đoán y khoa.'
              : 'Honest 3-part insights (Observation – Context – Next step), strictly non-diagnostic.',
        ),
        Container(
          key: const ValueKey(DomixiUiIds.badgeNonDiagnostic),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: DomixiTokens.statusWarningBg,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
          ),
          child: Text(
            '⚠ ${widget.localeController.copy.studioScreeningDisclaimer}',
            style: const TextStyle(
              color: DomixiTokens.statusWarningText,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        const SizedBox(height: 14),
        Column(
          key: const ValueKey(DomixiUiIds.blockInsightCards),
          children: [
            for (final c in cards)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: c.hasEmergencyFlag
                      ? const Color(0xFFFBE9E7)
                      : DomixiTokens.bgCard,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
                  border: Border.all(
                    color: c.hasEmergencyFlag
                        ? const Color(0xFFC62828)
                        : DomixiTokens.borderSubtle,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: DomixiTokens.bgSegmentedTrack,
                        borderRadius: BorderRadius.circular(
                          DomixiTokens.radiusPill,
                        ),
                      ),
                      child: Text(
                        sourceTagText(c.sourceTag),
                        style: const TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: DomixiTokens.brandBurgundy,
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    _insightPart(
                      isVi ? 'Quan sát' : 'Observation',
                      c.observation,
                    ),
                    const SizedBox(height: 8),
                    _insightPart(isVi ? 'Bối cảnh' : 'Context', c.context),
                    const SizedBox(height: 8),
                    _insightPart(isVi ? 'Gợi ý' : 'Next step', c.nextAction),
                  ],
                ),
              ),
          ],
        ),
        Container(
          key: const ValueKey(DomixiUiIds.blockEdgeFeatures),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.bgCard,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.borderSubtle),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InkWell(
                key: const ValueKey(DomixiUiIds.ctrlTechMetricsToggle),
                onTap: () => setState(() => _techExpanded = !_techExpanded),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    children: [
                      Icon(
                        _techExpanded ? Icons.expand_more : Icons.chevron_right,
                        size: 20,
                        color: DomixiTokens.textPrimary,
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          isVi
                              ? 'Thông số âm học kỹ thuật (Thiết bị biên)'
                              : 'Technical Acoustic Metrics (On-Device)',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (_techExpanded) ...[
                const SizedBox(height: 10),
                Wrap(
                  key: const ValueKey(DomixiUiIds.listFeatureMetrics),
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _featureChip(
                      widget.localeController.copy.studioFeatPitch,
                      effectivePayload != null
                          ? '${effectivePayload.features.pitchF0Hz} Hz'
                          : '--',
                    ),
                    _featureChip(
                      widget.localeController.copy.studioFeatJitter,
                      effectivePayload != null
                          ? '${effectivePayload.features.jitterPercent} %'
                          : '--',
                    ),
                    _featureChip(
                      widget.localeController.copy.studioFeatShimmer,
                      effectivePayload != null
                          ? '${effectivePayload.features.shimmerPercent} %'
                          : '--',
                    ),
                    _featureChip(
                      widget.localeController.copy.studioFeatMfcc,
                      effectivePayload != null
                          ? '${effectivePayload.features.mfccMean.length}-dim'
                          : '13-dim',
                    ),
                    _featureChip(
                      widget.localeController.copy.studioFeatSnr,
                      effectivePayload != null
                          ? '${effectivePayload.audioMetrics.snrDb} dB'
                          : '--',
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockResearchSandbox),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: DomixiTokens.statusWarningBg,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
            border: Border.all(color: DomixiTokens.statusWarningText),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: DomixiTokens.statusWarningText,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                ),
                child: const Text(
                  'MINH HỌA NGHIÊN CỨU · RESEARCH ILLUSTRATION ONLY',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: DomixiTokens.textOnDark,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              Container(
                key: const ValueKey(DomixiUiIds.blockAiScreening),
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: DomixiTokens.bgCard,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusMd),
                  border: Border.all(color: DomixiTokens.borderSubtle),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      _latestAdvisory != null
                          ? widget.localeController.copy
                              .messageForKey(_latestAdvisory!.signalCode)
                          : widget.localeController.copy.studioScreeningPlaceholder,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: DomixiTokens.textPrimary,
                      ),
                    ),
                    if (_latestAdvisory != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        'Confidence: ${(_latestAdvisory!.confidence * 100).round()}% · isMedicalDiagnosis: false',
                        style: const TextStyle(
                          fontSize: 11,
                          color: DomixiTokens.textMuted,
                        ),
                      ),
                    ],
                    if (widget.privacyController.consent.researchOptIn ||
                        _latestStudyResult != null ||
                        _studySummary != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        _latestStudyResult != null
                            ? widget.localeController.copy.messageForKey(
                                'study.${_latestStudyResult!.status.name}',
                              )
                            : (isVi
                                ? 'Opt-in Nghiên cứu: Đang bật (chỉ gửi vector biên ẩn danh, loại trừ Demo)'
                                : 'Study Opt-In: Enabled (anonymized edge vectors only, Demo excluded)'),
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: DomixiTokens.gardenSage,
                        ),
                      ),
                      if (_studySummary != null)
                        Text(
                          isVi
                              ? 'Tổng bản ghi nghiên cứu đã lưu: ${_studySummary!.totalRecords} (isMedicalDiagnosis: false)'
                              : 'Stored study records summary: ${_studySummary!.totalRecords} (isMedicalDiagnosis: false)',
                          style: const TextStyle(
                            fontSize: 11,
                            color: DomixiTokens.textMuted,
                          ),
                        ),
                    ],
                    const SizedBox(height: 12),
                    OutlinedButton(
                      key: const ValueKey(DomixiUiIds.btnRunScreening),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: DomixiTokens.brandBurgundy,
                        side: const BorderSide(
                          color: DomixiTokens.brandBurgundy,
                          width: 1.5,
                        ),
                      ),
                      onPressed: effectivePayload == null || _isScreening
                          ? null
                          : () => unawaited(_runScreening(sessions)),
                      child: Text(
                        _isScreening
                            ? (isVi ? 'Đang sàng lọc…' : 'Screening…')
                            : widget.localeController.copy.studioRunScreening,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _insightPart(String title, String body) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: DomixiTokens.brandBurgundy,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          body,
          style: const TextStyle(
            fontSize: 13,
            height: 1.45,
            color: DomixiTokens.textPrimary,
          ),
        ),
      ],
    );
  }

  Widget _featureChip(String label, String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCanvas,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            label,
            style: const TextStyle(fontSize: 11, color: DomixiTokens.textMuted),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  // -------------------- PAGE 6: PROFILE & PRIVACY CENTER --------------------
  Widget _buildProfile(bool isVi, {required bool isLaptop}) {
    final isDemo = widget.privacyController.mode == DomixiAppMode.demo;
    final syncEntries = widget.syncRepository.entries;

    final modeCard = Container(
      key: const ValueKey(DomixiUiIds.blockModeSwitcher),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isVi ? 'Chế độ dữ liệu (Tách biệt hoàn toàn)' : 'Data Mode (Strictly Isolated)',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Text(
            isVi
                ? 'Dữ liệu Demo và dữ liệu Cá nhân được lưu ở hai ngăn riêng biệt.'
                : 'Demo and Personal data are stored in completely separate buckets.',
            style: const TextStyle(fontSize: 12, color: DomixiTokens.textMuted),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: isDemo
                        ? DomixiTokens.brandBurgundy
                        : DomixiTokens.bgCanvas,
                    foregroundColor: isDemo
                        ? DomixiTokens.textOnDark
                        : DomixiTokens.textPrimary,
                  ),
                  onPressed: () async {
                    _cancelMicIfActive();
                    _stopPreviewPlayback();
                    widget.privacyController.setMode(DomixiAppMode.demo);
                    await _ensureDemoReady();
                  },
                  child: const Text('Demo'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: !isDemo
                        ? DomixiTokens.brandBurgundy
                        : DomixiTokens.bgCanvas,
                    foregroundColor: !isDemo
                        ? DomixiTokens.textOnDark
                        : DomixiTokens.textPrimary,
                  ),
                  onPressed: () {
                    _cancelMicIfActive();
                    _stopPreviewPlayback();
                    widget.privacyController.setMode(DomixiAppMode.personal);
                    setState(() {
                      _pendingReport = null;
                      _pendingPayload = null;
                      _pendingWavBytes = null;
                      _treeNameCtrl.text = _activeTreeGame.treeName;
                    });
                  },
                  child: Text(isVi ? 'Cá nhân' : 'Personal'),
                ),
              ),
            ],
          ),
        ],
      ),
    );

    final consentCard = Container(
      key: const ValueKey(DomixiUiIds.blockConsentCenter),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isVi ? 'Đồng ý quyền riêng tư 3 tầng' : '3-Tier Privacy Consent',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          Material(
            type: MaterialType.transparency,
            child: Column(
              children: [
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: widget.privacyController.consent.localReplay,
                  onChanged: (v) =>
                      widget.privacyController.updateConsent(localReplay: v),
                  title: Text(isVi ? 'Lưu nghe lại cục bộ' : 'Local Replay'),
                  subtitle: Text(
                    isVi ? 'Chỉ lưu trên thiết bị, 0 byte tải lên' : 'On-device only, 0 bytes uploaded',
                    style: const TextStyle(fontSize: 11),
                  ),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: widget.privacyController.consent.edgeSync,
                  onChanged: (v) =>
                      widget.privacyController.updateConsent(edgeSync: v),
                  title: Text(isVi ? 'Đồng bộ đặc trưng biên' : 'Edge Feature Sync'),
                  subtitle: Text(
                    isVi ? 'Chỉ đồng bộ vector ẩn danh' : 'Anonymized feature vectors only',
                    style: const TextStyle(fontSize: 11),
                  ),
                ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  value: widget.privacyController.consent.researchOptIn,
                  onChanged: (v) =>
                      widget.privacyController.updateConsent(researchOptIn: v),
                  title: Text(isVi ? 'Opt-in nghiên cứu' : 'Research Opt-in'),
                  subtitle: Text(
                    isVi ? 'Mặc định tắt' : 'Off by default',
                    style: const TextStyle(fontSize: 11),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    final syncCard = Container(
      key: const ValueKey(DomixiUiIds.blockSyncQueue),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.localeController.copy.studioSyncQueueTitle,
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          if (isLaptop)
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    key: const ValueKey(DomixiUiIds.ctrlOfflineSim),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 10,
                      ),
                    ),
                    onPressed: () =>
                        setState(() => _isOfflineSim = !_isOfflineSim),
                    child: Text(
                      _isOfflineSim
                          ? (isVi ? 'Đang mô phỏng Offline' : 'Offline Simulated')
                          : (isVi ? 'Mô phỏng Offline' : 'Simulate Offline'),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton(
                    key: const ValueKey(DomixiUiIds.btnFlushSync),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 10,
                      ),
                    ),
                    onPressed: () async {
                      await widget.syncRepository.flushOfflineQueue();
                      if (mounted) {
                        setState(() => _isOfflineSim = false);
                      }
                    },
                    child: Text(
                      isVi ? 'Đồng bộ ngay' : 'Flush Sync',
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
              ],
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                OutlinedButton(
                  key: const ValueKey(DomixiUiIds.ctrlOfflineSim),
                  onPressed: () =>
                      setState(() => _isOfflineSim = !_isOfflineSim),
                  child: Text(
                    _isOfflineSim
                        ? (isVi ? 'Đang mô phỏng Offline' : 'Offline Simulated')
                        : (isVi ? 'Mô phỏng Offline' : 'Simulate Offline'),
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton(
                  key: const ValueKey(DomixiUiIds.btnFlushSync),
                  onPressed: () async {
                    await widget.syncRepository.flushOfflineQueue();
                    if (mounted) {
                      setState(() => _isOfflineSim = false);
                    }
                  },
                  child: Text(isVi ? 'Đồng bộ ngay' : 'Flush Sync'),
                ),
              ],
            ),
          const SizedBox(height: 10),
          Column(
            key: const ValueKey(DomixiUiIds.listSyncItems),
            children: [
              if (syncEntries.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: DomixiTokens.bgCanvas,
                    borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
                  ),
                  child: const Text(
                    'schemaVersion: 1.0.0 · rawAudio: 0 bytes · Ready',
                    style: TextStyle(fontSize: 12, color: DomixiTokens.textMuted),
                  ),
                )
              else
                for (final e in syncEntries)
                  Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: DomixiTokens.bgCanvas,
                      borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            '${e.payload.idempotencyKey.substring(0, math.min(18, e.payload.idempotencyKey.length))}…',
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 12),
                          ),
                        ),
                        Text(
                          e.status == SyncEntryStatus.synced
                              ? widget.localeController.copy.studioSyncStatusSynced
                              : widget.localeController.copy.studioSyncStatusQueued,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: DomixiTokens.gardenSage,
                          ),
                        ),
                      ],
                    ),
                  ),
            ],
          ),
        ],
      ),
    );

    final dataCard = Container(
      key: const ValueKey(DomixiUiIds.blockDataControls),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            isVi ? 'Quản lý Dữ liệu Cá nhân' : 'Personal Data Controls',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: ElevatedButton(
                  key: const ValueKey(DomixiUiIds.btnExportData),
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 12,
                    ),
                  ),
                  onPressed: () => unawaited(_exportData(isVi)),
                  child: Text(
                    isVi ? 'Xuất Nhật ký' : 'Export JSON',
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  key: const ValueKey(DomixiUiIds.btnHardDelete),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFF8E1B1B),
                    backgroundColor: const Color(0xFFFBE9E7),
                    side: const BorderSide(color: Color(0xFFC62828)),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 12,
                    ),
                  ),
                  onPressed: () => unawaited(_confirmHardDelete(isVi)),
                  child: Text(
                    isVi ? 'Xóa tận gốc' : 'Hard Delete',
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => unawaited(_handleSignOut()),
            child: Text(widget.localeController.copy.studioSignOut),
          ),
          if (_exportNotice.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              _exportNotice,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: DomixiTokens.gardenSage,
              ),
            ),
          ],
        ],
      ),
    );

    return ListView(
      key: const ValueKey(DomixiUiIds.pageProfile),
      padding: const EdgeInsets.only(bottom: 24),
      children: [
        _pageHeader(
          isVi ? 'Hồ sơ & Trung tâm Quyền riêng tư' : 'Profile & Privacy Center',
          isVi
              ? 'Toàn quyền kiểm soát chế độ Demo/Cá nhân, đồng ý 3 tầng, xuất và xóa tận gốc dữ liệu.'
              : 'Full control over Demo/Personal isolation, 3-tier consent, JSON export, and cascade hard-delete.',
        ),
        if (isLaptop) ...[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: modeCard),
              const SizedBox(width: 14),
              Expanded(child: consentCard),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: syncCard),
              const SizedBox(width: 14),
              Expanded(child: dataCard),
            ],
          ),
        ] else ...[
          modeCard,
          const SizedBox(height: 12),
          consentCard,
          const SizedBox(height: 12),
          syncCard,
          const SizedBox(height: 12),
          dataCard,
        ],
      ],
    );
  }
}

class _WaveformBarPainter extends CustomPainter {
  const _WaveformBarPainter({
    required this.peaks,
    required this.progress,
    required this.activeColor,
  });

  final List<double> peaks;
  final double progress;
  final Color activeColor;

  @override
  void paint(Canvas canvas, Size size) {
    if (peaks.isEmpty || size.width <= 0 || size.height <= 0) return;
    final count = peaks.length;
    final step = size.width / count;
    final barWidth = math.max(2.0, step * 0.56);
    final midY = size.height / 2;

    final playedPaint = Paint()
      ..color = activeColor
      ..style = PaintingStyle.fill;
    final unplayedPaint = Paint()
      ..color = activeColor.withValues(alpha: 0.28)
      ..style = PaintingStyle.fill;

    for (var i = 0; i < count; i++) {
      final amp = peaks[i].clamp(0.08, 1.0);
      final h = math.max(4.0, amp * size.height * 0.88);
      final x = i * step + (step - barWidth) / 2;
      final rect = RRect.fromRectAndRadius(
        Rect.fromLTWH(x, midY - h / 2, barWidth, h),
        const Radius.circular(2),
      );
      final isPlayed = (i / count) <= progress && progress > 0;
      canvas.drawRRect(rect, isPlayed ? playedPaint : unplayedPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _WaveformBarPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.peaks != peaks ||
      oldDelegate.activeColor != activeColor;
}
