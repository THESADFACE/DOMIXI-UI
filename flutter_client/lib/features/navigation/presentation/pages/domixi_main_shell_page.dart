import 'dart:async';
import 'package:flutter/material.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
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
import '../../../voice_pipeline/domain/entities/audio_guard_report.dart';
import '../../../voice_pipeline/domain/entities/voice_feature_payload.dart';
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
    required this.syncRepository,
    required this.healthRiskGateway,
    required this.treeStreakGame,
    required this.journalRepository,
    required this.insightPresenter,
    super.key,
  });

  final LocaleController localeController;
  final AuthController authController;
  final NavigationController navigationController;
  final AppModeAndPrivacyController privacyController;
  final CaptureAndExtractVoiceUseCase captureUseCase;
  final VoiceSyncRepository syncRepository;
  final HealthRiskGateway healthRiskGateway;
  final TreeStreakGame treeStreakGame;
  final LocalVoiceJournalRepository journalRepository;
  final VoiceInsightPresenter insightPresenter;

  @override
  State<DomixiMainShellPage> createState() => _DomixiMainShellPageState();
}

class _DomixiMainShellPageState extends State<DomixiMainShellPage> {
  VoiceFeaturePayload? _latestPayload;
  HealthScreeningAdvisory? _latestAdvisory;
  bool _bufferWiped = false;
  bool _techExpanded = false;
  bool _isOfflineSim = false;
  String _taskId = 'daily_quest_v1';
  final Set<String> _selfReportTags = <String>{};
  late final TextEditingController _treeNameCtrl;

  @override
  void initState() {
    super.initState();
    _treeNameCtrl = TextEditingController(text: widget.treeStreakGame.treeName);
  }

  @override
  void dispose() {
    _treeNameCtrl.dispose();
    super.dispose();
  }

  String _todayLocalDate() {
    final now = DateTime.now();
    return '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
  }

  Future<void> _captureAndSave() async {
    final session = widget.authController.session;
    if (session == null) return;
    final now = DateTime.now().toUtc();
    final key = '00000000-0000-4000-8000-${now.millisecondsSinceEpoch.toString().padLeft(12, '0')}';
    final res = await widget.captureUseCase.execute(
      idempotencyKey: key,
      pseudonymousSubjectId: session.pseudonymousSubjectId,
      platform: 'ios',
      recordedAtUtc: now,
      clientTimezoneOffsetMinutes: DateTime.now().timeZoneOffset.inMinutes,
      isOnline: !_isOfflineSim,
    );
    if (res.isSuccess) {
      final outcome = res.valueOrNull!;
      await widget.journalRepository.saveSession(
        widget.privacyController.modeKey,
        VoiceJournalSession(
          sessionId: 'sess-${now.millisecondsSinceEpoch}',
          idempotencyKey: key,
          localDate: _todayLocalDate(),
          recordedAtUtc: now,
          taskId: _taskId,
          qcStatus: AudioGuardStatus.ready,
          durationMs: outcome.payload.audioMetrics.durationMs,
          snrDb: outcome.payload.audioMetrics.snrDb,
          waveformPeaks: List<double>.filled(48, 0.35),
          selfReportTags: _selfReportTags.toList(growable: false),
          hasLocalAudio: widget.privacyController.consent.localReplay,
          isDemo: widget.privacyController.mode == DomixiAppMode.demo,
          payload: outcome.payload,
        ),
      );
      final advisory = await widget.healthRiskGateway.screen(
        featurePayloadJson: outcome.payload.toJson(),
        bearerToken: session.bearerToken,
      );
      if (mounted) {
        setState(() {
          _latestPayload = outcome.payload;
          _latestAdvisory = advisory;
          _bufferWiped = outcome.bufferWiped;
        });
      }
    }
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
                    ? Padding(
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
                                  const SizedBox(height: DomixiTokens.spacingMd),
                                  Expanded(child: _buildActivePage(isVi)),
                                ],
                              ),
                            ),
                          ],
                        ),
                      )
                    : Column(
                        children: [
                          _buildTopbar(isVi, isLaptop: false),
                          Expanded(
                            child: Padding(
                              padding: const EdgeInsets.all(DomixiTokens.spacingMd),
                              child: _buildActivePage(isVi),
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
      (DomixiRoute.home, DomixiUiIds.navItemHome, isVi ? 'Tổng quan' : 'Overview', Icons.home_outlined),
      (DomixiRoute.recorder, DomixiUiIds.navItemRecorder, isVi ? 'Ghi âm & Audio Guard' : 'Recorder & Guard', Icons.mic_none),
      (DomixiRoute.journal, DomixiUiIds.navItemJournal, isVi ? 'Nhật ký & A/B Replay' : 'Journal & A/B', Icons.library_music_outlined),
      (DomixiRoute.garden, DomixiUiIds.navItemGarden, isVi ? 'Khu vườn & Tree Guard' : 'Garden & Guard', Icons.park_outlined),
      (DomixiRoute.insight, DomixiUiIds.navItemInsight, isVi ? 'Nhận xét (Insight)' : 'Voice Insight', Icons.auto_awesome_outlined),
      (DomixiRoute.profile, DomixiUiIds.navItemProfile, isVi ? 'Hồ sơ & Quyền riêng tư' : 'Profile & Privacy', Icons.shield_outlined),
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
          const Text(
            'domixi.',
            key: ValueKey(DomixiUiIds.brandWordmark),
            style: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, color: DomixiTokens.textOnDark),
          ),
          const Text(
            'VOICE GARDEN · v0.3',
            style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: DomixiTokens.voicePeach, letterSpacing: 1.4),
          ),
          const SizedBox(height: DomixiTokens.spacingLg),
          for (final (route, keyId, label, icon) in items)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: InkWell(
                key: ValueKey(keyId),
                borderRadius: BorderRadius.circular(12),
                onTap: () => widget.navigationController.goTo(route),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: active == route ? DomixiTokens.brandBurgundy : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      Icon(icon, size: 18, color: active == route ? DomixiTokens.textOnDark : DomixiTokens.textOnDarkMuted),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          label,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: active == route ? DomixiTokens.textOnDark : DomixiTokens.textOnDarkMuted,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildBottomNav(bool isVi) {
    final active = widget.navigationController.activeRoute;
    return Container(
      key: const ValueKey(DomixiUiIds.navBottom),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
      decoration: const BoxDecoration(
        color: DomixiTokens.bgCard,
        border: Border(top: BorderSide(color: DomixiTokens.borderSubtle)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _bottomItem(DomixiRoute.home, Icons.home_outlined, isVi ? 'Tổng quan' : 'Home', active),
          _bottomItem(DomixiRoute.garden, Icons.park_outlined, isVi ? 'Khu vườn' : 'Garden', active),
          InkWell(
            onTap: () => widget.navigationController.goTo(DomixiRoute.recorder),
            child: Container(
              width: 48,
              height: 48,
              decoration: const BoxDecoration(color: DomixiTokens.brandBurgundy, shape: BoxShape.circle),
              child: const Icon(Icons.mic, color: DomixiTokens.voiceTerracotta),
            ),
          ),
          _bottomItem(DomixiRoute.journal, Icons.library_music_outlined, isVi ? 'Nhật ký' : 'Journal', active),
          _bottomItem(DomixiRoute.insight, Icons.auto_awesome_outlined, isVi ? 'Nhận xét' : 'Insight', active),
        ],
      ),
    );
  }

  Widget _bottomItem(DomixiRoute route, IconData icon, String label, DomixiRoute active) {
    final selected = route == active;
    return InkWell(
      onTap: () => widget.navigationController.goTo(route),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 20, color: selected ? DomixiTokens.brandBurgundy : DomixiTokens.textMuted),
          Text(label, style: TextStyle(fontSize: 10, fontWeight: selected ? FontWeight.w700 : FontWeight.w500, color: selected ? DomixiTokens.brandBurgundy : DomixiTokens.textMuted)),
        ],
      ),
    );
  }

  Widget _buildTopbar(bool isVi, {required bool isLaptop}) {
    final session = widget.authController.session;
    final isDemo = widget.privacyController.mode == DomixiAppMode.demo;
    return Container(
      key: const ValueKey(DomixiUiIds.blockTopbar),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: DomixiTokens.bgCard,
        borderRadius: isLaptop ? BorderRadius.circular(DomixiTokens.radiusLg) : BorderRadius.zero,
        border: Border.all(color: DomixiTokens.borderSubtle),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                key: const ValueKey(DomixiUiIds.badgeAppMode),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: DomixiTokens.statusWarningBg,
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                ),
                child: Text(
                  isDemo ? (isVi ? 'CHẾ ĐỘ DEMO' : 'DEMO MODE') : (isVi ? 'CÁ NHÂN' : 'PERSONAL'),
                  style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: DomixiTokens.statusWarningText),
                ),
              ),
              if (isLaptop) ...[
                const SizedBox(width: 8),
                Text(
                  session?.pseudonymousSubjectId ?? 'dmx_preview',
                  key: const ValueKey(DomixiUiIds.badgeSubjectId),
                  style: const TextStyle(fontSize: 11, color: DomixiTokens.textMuted),
                ),
              ],
            ],
          ),
          Row(
            children: [
              if (isLaptop)
                Container(
                  key: const ValueKey(DomixiUiIds.badgeSyncStatus),
                  margin: const EdgeInsets.only(right: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(color: DomixiTokens.gardenMist, borderRadius: BorderRadius.circular(DomixiTokens.radiusPill)),
                  child: Text(
                    '● ${widget.syncRepository.pendingCount}',
                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: DomixiTokens.gardenSage),
                  ),
                ),
              DomixiLanguageSlider(controller: widget.localeController),
              if (!isLaptop) ...[
                const SizedBox(width: 6),
                TextButton(
                  key: const ValueKey(DomixiUiIds.btnProfileShortcut),
                  onPressed: () => widget.navigationController.goTo(DomixiRoute.profile),
                  child: Text(isVi ? 'Hồ sơ' : 'Profile'),
                ),
              ] else ...[
                const SizedBox(width: 8),
                OutlinedButton(
                  key: const ValueKey(DomixiUiIds.btnSignOut),
                  onPressed: () => unawaited(widget.authController.signOut()),
                  child: Text(widget.localeController.copy.studioSignOut),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildActivePage(bool isVi) {
    final sessions = widget.journalRepository.listSessions(widget.privacyController.modeKey);
    return switch (widget.navigationController.activeRoute) {
      DomixiRoute.home => _buildHome(isVi, sessions),
      DomixiRoute.recorder => _buildRecorder(isVi),
      DomixiRoute.journal => _buildJournal(isVi, sessions),
      DomixiRoute.garden => _buildGarden(isVi),
      DomixiRoute.insight => _buildInsight(isVi, sessions),
      DomixiRoute.profile => _buildProfile(isVi),
    };
  }

  Widget _buildHome(bool isVi, List<VoiceJournalSession> sessions) {
    final guarded = widget.treeStreakGame.isGuardedDate(_todayLocalDate());
    final userName = widget.authController.session?.displayName ?? '';
    return ListView(
      key: const ValueKey(DomixiUiIds.pageHome),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockDailyQuest),
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(color: DomixiTokens.bgStudioWine, borderRadius: BorderRadius.circular(DomixiTokens.radiusXl)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                userName.isNotEmpty
                    ? (isVi ? 'Chào $userName · Daily Voice Quest' : 'Hello $userName · Daily Voice Quest')
                    : (isVi ? 'Daily Voice Quest · Gửi lời chào cho khu vườn' : 'Daily Voice Quest · Say hello to your garden'),
                style: const TextStyle(color: DomixiTokens.voicePeach, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Text(isVi ? '“Hôm nay tôi thức dậy vào buổi sáng và chuẩn bị bắt đầu một ngày mới.”' : '“Today I woke up in the morning and prepared to start a calm new day.”', style: const TextStyle(color: DomixiTokens.textOnDark, fontSize: 16, fontWeight: FontWeight.w600)),
              const SizedBox(height: 14),
              Wrap(
                spacing: 10,
                children: [
                  ElevatedButton(
                    key: const ValueKey(DomixiUiIds.btnStartQuest),
                    style: ElevatedButton.styleFrom(backgroundColor: DomixiTokens.voiceTerracotta, foregroundColor: DomixiTokens.textPrimary),
                    onPressed: () => widget.navigationController.goTo(DomixiRoute.recorder),
                    child: Text(isVi ? 'Bắt đầu ghi âm (20–30s)' : 'Start Recording (20–30s)'),
                  ),
                  OutlinedButton(
                    key: const ValueKey(DomixiUiIds.btnRestTodayHome),
                    onPressed: () => setState(() => widget.treeStreakGame.activateRestToday(_todayLocalDate())),
                    child: Text(guarded ? (isVi ? 'Đã bảo vệ hôm nay' : 'Guarded Today') : (isVi ? 'Nghỉ hôm nay' : 'Rest Today')),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockHomeGardenPreview),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.gardenMist, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg)),
          child: Row(
            children: [
              SizedBox(width: 90, height: 86, child: CustomPaint(painter: BotanicalTreePainter(stage: widget.treeStreakGame.progress.stage, guarded: guarded))),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  '${widget.treeStreakGame.treeName} · ${widget.treeStreakGame.progress.streakDays} ${widget.localeController.copy.studioStreakLabel} · 🛡 ${widget.treeStreakGame.guardShields}/3',
                  style: const TextStyle(color: DomixiTokens.gardenSage, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockHomeRecent),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text(sessions.isEmpty ? (isVi ? 'Chưa có phiên ghi âm nào.' : 'No sessions yet.') : '${sessions.length} ${isVi ? 'phiên đã lưu cục bộ' : 'local sessions saved'}'),
        ),
      ],
    );
  }

  Widget _buildRecorder(bool isVi) {
    return ListView(
      key: const ValueKey(DomixiUiIds.pageRecorder),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockVoiceRecorder),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(color: DomixiTokens.bgStudioWine, borderRadius: BorderRadius.circular(DomixiTokens.radiusXl)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                key: const ValueKey(DomixiUiIds.ctrlTaskTabs),
                children: [
                  Expanded(child: ChoiceChip(label: Text(isVi ? 'Daily Quest' : 'Daily Quest'), selected: _taskId == 'daily_quest_v1', onSelected: (_) => setState(() => _taskId = 'daily_quest_v1'))),
                  const SizedBox(width: 8),
                  Expanded(child: ChoiceChip(label: Text(isVi ? 'Voice Postcard' : 'Voice Postcard'), selected: _taskId == 'voice_postcard_v1', onSelected: (_) => setState(() => _taskId = 'voice_postcard_v1'))),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                _taskId == 'daily_quest_v1'
                    ? (isVi ? '“Hôm nay tôi thức dậy vào buổi sáng và chuẩn bị bắt đầu một ngày mới.”' : '“Today I woke up in the morning and prepared to start a calm new day.”')
                    : (isVi ? 'Ghi lời nhắn tự do hôm nay.' : 'Record a free-form personal postcard.'),
                key: const ValueKey(DomixiUiIds.blockReadingPrompt),
                style: const TextStyle(color: DomixiTokens.textOnDark, fontSize: 15, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                key: const ValueKey(DomixiUiIds.ctrlRecordToggle),
                style: ElevatedButton.styleFrom(backgroundColor: DomixiTokens.voiceTerracotta, foregroundColor: DomixiTokens.textPrimary),
                onPressed: () => unawaited(_captureAndSave()),
                child: Text(widget.localeController.copy.studioRecordStart),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(key: const ValueKey(DomixiUiIds.ctrlWavUpload), onPressed: () => unawaited(_captureAndSave()), child: const Text('WAV')),
                  OutlinedButton(key: const ValueKey(DomixiUiIds.btnDemoCapture), onPressed: () => unawaited(_captureAndSave()), child: const Text('Demo')),
                ],
              ),
              const SizedBox(height: 10),
              Text(_bufferWiped ? widget.localeController.copy.studioBufferWiped : widget.localeController.copy.studioBufferIdle, key: const ValueKey(DomixiUiIds.badgeBufferHygiene), style: const TextStyle(color: DomixiTokens.gardenMist, fontSize: 12)),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Container(
          key: const ValueKey(DomixiUiIds.blockAudioGuard),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text(isVi ? 'Audio Guard · Kiểm tra chất lượng sẵn sàng' : 'Audio Guard · Quality shield ready'),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockInstantReplay),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text(isVi ? 'Nghe lại cục bộ (0 byte tải lên mạng)' : 'On-device Instant Replay (0 bytes uploaded)'),
        ),
        const SizedBox(height: 12),
        Wrap(
          key: const ValueKey(DomixiUiIds.ctrlSelfReport),
          spacing: 8,
          children: [
            for (final tag in ['hoarseness', 'sore_throat', 'fatigue', 'dyspnea'])
              FilterChip(
                label: Text(tag),
                selected: _selfReportTags.contains(tag),
                onSelected: (v) => setState(() => v ? _selfReportTags.add(tag) : _selfReportTags.remove(tag)),
              ),
          ],
        ),
        if (_selfReportTags.contains('dyspnea'))
          Container(
            key: const ValueKey(DomixiUiIds.alertEmergencySafety),
            margin: const EdgeInsets.only(top: 10),
            padding: const EdgeInsets.all(12),
            color: DomixiTokens.statusWarningBg,
            child: Text(isVi ? 'Cảnh báo: Nếu khó thở nặng, dừng ứng dụng và tìm hỗ trợ y tế khẩn cấp ngay.' : 'Urgent: If breathing is severe, stop the app and seek emergency medical care immediately.'),
          ),
        CheckboxListTile(
          key: const ValueKey(DomixiUiIds.ctrlLocalReplayConsent),
          value: widget.privacyController.consent.localReplay,
          onChanged: (v) => widget.privacyController.updateConsent(localReplay: v ?? false),
          title: Text(isVi ? 'Lưu cục bộ trên thiết bị để nghe lại A/B' : 'Keep audio locally for A/B Replay'),
        ),
        Row(
          children: [
            Expanded(child: ElevatedButton(key: const ValueKey(DomixiUiIds.btnSaveRecording), onPressed: () => unawaited(_captureAndSave()), child: Text(isVi ? 'Lưu & Nuôi cây' : 'Save & Grow'))),
            const SizedBox(width: 8),
            OutlinedButton(key: const ValueKey(DomixiUiIds.btnRerecord), onPressed: () => setState(() => _selfReportTags.clear()), child: Text(isVi ? 'Thu lại' : 'Re-record')),
          ],
        ),
      ],
    );
  }

  Widget _buildJournal(bool isVi, List<VoiceJournalSession> sessions) {
    return ListView(
      key: const ValueKey(DomixiUiIds.pageJournal),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockJournalCalendar),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text(isVi ? 'Lịch 14 ngày gần nhất' : 'Last 14 Days Calendar'),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockAbPlayer),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text(isVi ? 'Trình nghe đối chiếu A/B (Dual-Waveform · Cùng nhiệm vụ)' : 'Dual-Waveform A/B Replay Player (Same Task Only)'),
        ),
        const SizedBox(height: 12),
        Column(
          key: const ValueKey(DomixiUiIds.listJournalSessions),
          children: [
            for (final s in sessions)
              ListTile(
                title: Text('${s.localDate} · ${s.taskId}'),
                subtitle: Text('${(s.durationMs / 1000).toFixed(1)}s · SNR ${s.snrDb} dB'),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildGarden(bool isVi) {
    final guarded = widget.treeStreakGame.isGuardedDate(_todayLocalDate());
    final recap = widget.treeStreakGame.getWeeklyRecap(DateTime.now());
    return ListView(
      key: const ValueKey(DomixiUiIds.pageGarden),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockTreeMinigame),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(color: DomixiTokens.gardenMist, borderRadius: BorderRadius.circular(DomixiTokens.radiusXl)),
          child: Column(
            children: [
              SizedBox(
                key: const ValueKey(DomixiUiIds.visualBotanicalTree),
                width: 180,
                height: 170,
                child: CustomPaint(painter: BotanicalTreePainter(stage: widget.treeStreakGame.progress.stage, guarded: guarded)),
              ),
              Text(
                '${widget.treeStreakGame.progress.streakDays} ${widget.localeController.copy.studioStreakLabel}',
                key: const ValueKey(DomixiUiIds.metricStreakCount),
                style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w700, color: DomixiTokens.gardenSage),
              ),
              TextField(
                key: const ValueKey(DomixiUiIds.inputTreeName),
                controller: _treeNameCtrl,
                onSubmitted: (v) => setState(() => widget.treeStreakGame.renameTree(v)),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockTreeGuard),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('🛡 Tree Guard: ${widget.treeStreakGame.guardShields}/3'),
              const SizedBox(height: 10),
              ElevatedButton(
                key: const ValueKey(DomixiUiIds.btnRestToday),
                style: ElevatedButton.styleFrom(backgroundColor: DomixiTokens.gardenSage, foregroundColor: DomixiTokens.textOnDark),
                onPressed: () => setState(() => widget.treeStreakGame.activateRestToday(_todayLocalDate())),
                child: Text(isVi ? 'Nghỉ hôm nay (Không mất streak)' : 'Rest Today (No Penalty)'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockWeeklyRecap),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Text('${isVi ? '7 ngày qua' : 'Past 7 days'}: ${recap.sessionsCount} sessions · ${recap.guardedDaysCount} guarded'),
        ),
      ],
    );
  }

  Widget _buildInsight(bool isVi, List<VoiceJournalSession> sessions) {
    final cards = widget.insightPresenter.buildCards(sessions: sessions, isVietnamese: isVi, latestAdvisory: _latestAdvisory);
    return ListView(
      key: const ValueKey(DomixiUiIds.pageInsight),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.badgeNonDiagnostic),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(color: DomixiTokens.statusWarningBg, borderRadius: BorderRadius.circular(DomixiTokens.radiusSm)),
          child: Text(widget.localeController.copy.studioScreeningDisclaimer, style: const TextStyle(color: DomixiTokens.statusWarningText, fontSize: 12)),
        ),
        const SizedBox(height: 12),
        Column(
          key: const ValueKey(DomixiUiIds.blockInsightCards),
          children: [
            for (final c in cards)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c.observation, style: const TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      Text(c.context),
                      const SizedBox(height: 6),
                      Text(c.nextAction),
                    ],
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockEdgeFeatures),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              TextButton(
                key: const ValueKey(DomixiUiIds.ctrlTechMetricsToggle),
                onPressed: () => setState(() => _techExpanded = !_techExpanded),
                child: Text(isVi ? 'Thông số âm học kỹ thuật' : 'Technical Acoustic Metrics'),
              ),
              if (_techExpanded && _latestPayload != null)
                Text('F0: ${_latestPayload!.features.pitchF0Hz} Hz · SNR: ${_latestPayload!.audioMetrics.snrDb} dB', key: const ValueKey(DomixiUiIds.listFeatureMetrics)),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockResearchSandbox),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.statusWarningBg, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('MINH HỌA NGHIÊN CỨU · RESEARCH ILLUSTRATION ONLY', style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: DomixiTokens.statusWarningText)),
              const SizedBox(height: 8),
              OutlinedButton(
                key: const ValueKey(DomixiUiIds.btnRunScreening),
                onPressed: _latestPayload == null ? null : () {},
                child: Text(widget.localeController.copy.studioRunScreening),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildProfile(bool isVi) {
    return ListView(
      key: const ValueKey(DomixiUiIds.pageProfile),
      children: [
        Container(
          key: const ValueKey(DomixiUiIds.blockModeSwitcher),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Row(
            children: [
              Expanded(child: ChoiceChip(label: const Text('Demo'), selected: widget.privacyController.mode == DomixiAppMode.demo, onSelected: (_) => widget.privacyController.setMode(DomixiAppMode.demo))),
              const SizedBox(width: 8),
              Expanded(child: ChoiceChip(label: Text(isVi ? 'Cá nhân' : 'Personal'), selected: widget.privacyController.mode == DomixiAppMode.personal, onSelected: (_) => widget.privacyController.setMode(DomixiAppMode.personal))),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockConsentCenter),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Column(
            children: [
              SwitchListTile(value: widget.privacyController.consent.localReplay, onChanged: (v) => widget.privacyController.updateConsent(localReplay: v), title: Text(isVi ? 'Lưu nghe lại cục bộ' : 'Local Replay')),
              SwitchListTile(value: widget.privacyController.consent.edgeSync, onChanged: (v) => widget.privacyController.updateConsent(edgeSync: v), title: Text(isVi ? 'Đồng bộ đặc trưng biên' : 'Edge Feature Sync')),
              SwitchListTile(value: widget.privacyController.consent.researchOptIn, onChanged: (v) => widget.privacyController.updateConsent(researchOptIn: v), title: Text(isVi ? 'Opt-in nghiên cứu' : 'Research Opt-in')),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockSyncQueue),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Row(
            children: [
              OutlinedButton(key: const ValueKey(DomixiUiIds.ctrlOfflineSim), onPressed: () => setState(() => _isOfflineSim = !_isOfflineSim), child: Text(_isOfflineSim ? 'Offline' : 'Online')),
              const SizedBox(width: 8),
              OutlinedButton(key: const ValueKey(DomixiUiIds.btnFlushSync), onPressed: () => unawaited(widget.syncRepository.flushOfflineQueue()), child: const Text('Flush')),
            ],
          ),
        ),
        const SizedBox(height: 12),
        Container(
          key: const ValueKey(DomixiUiIds.blockDataControls),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: DomixiTokens.bgCard, borderRadius: BorderRadius.circular(DomixiTokens.radiusLg), border: Border.all(color: DomixiTokens.borderSubtle)),
          child: Row(
            children: [
              Expanded(child: ElevatedButton(key: const ValueKey(DomixiUiIds.btnExportData), onPressed: () {}, child: Text(isVi ? 'Xuất Nhật ký' : 'Export'))),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton(
                  key: const ValueKey(DomixiUiIds.btnHardDelete),
                  onPressed: () {
                    unawaited(widget.journalRepository.hardDeleteAll(widget.privacyController.modeKey));
                    setState(() => widget.treeStreakGame.reset());
                  },
                  child: Text(isVi ? 'Xóa tận gốc' : 'Hard Delete'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        OutlinedButton(
          onPressed: () => unawaited(widget.authController.signOut()),
          child: Text(widget.localeController.copy.studioSignOut),
        ),
      ],
    );
  }
}
