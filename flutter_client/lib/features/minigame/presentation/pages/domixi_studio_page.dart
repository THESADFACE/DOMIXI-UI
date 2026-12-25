import 'package:flutter/material.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../health_screening/domain/entities/health_screening_advisory.dart';
import '../../../localization/presentation/controllers/locale_controller.dart';
import '../../../localization/presentation/widgets/domixi_language_slider.dart';
import '../../../voice_pipeline/domain/entities/voice_feature_payload.dart';
import '../../../voice_pipeline/domain/interfaces/voice_pipeline_interfaces.dart';
import '../../../voice_pipeline/domain/usecases/capture_and_extract_voice_usecase.dart';
import '../../domain/interfaces/minigame_engine.dart';

/// Post-Auth Studio workspace exposing modular OOP slots for voice capture,
/// on-device feature inspection, non-diagnostic AI screening, tree streak minigame,
/// and offline sync queue.
class DomixiStudioPage extends StatefulWidget {
  const DomixiStudioPage({
    required this.localeController,
    required this.authController,
    required this.captureUseCase,
    required this.syncRepository,
    required this.healthRiskGateway,
    required this.minigameEngine,
    super.key,
  });

  final LocaleController localeController;
  final AuthController authController;
  final CaptureAndExtractVoiceUseCase captureUseCase;
  final VoiceSyncRepository syncRepository;
  final HealthRiskGateway healthRiskGateway;
  final MinigameEngine minigameEngine;

  @override
  State<DomixiStudioPage> createState() => _DomixiStudioPageState();
}

class _DomixiStudioPageState extends State<DomixiStudioPage> {
  VoiceFeaturePayload? _latestPayload;
  HealthScreeningAdvisory? _latestAdvisory;
  bool _bufferWiped = false;
  bool _busy = false;

  Future<void> _captureAndExtract() async {
    final session = widget.authController.session;
    if (session == null || _busy) return;
    setState(() => _busy = true);
    final now = DateTime.now().toUtc();
    final key = 'idem-${now.millisecondsSinceEpoch}-${session.uid}';
    final result = await widget.captureUseCase.execute(
      idempotencyKey: key,
      pseudonymousSubjectId: session.pseudonymousSubjectId.value,
      platform: 'web',
      recordedAtUtc: now,
      clientTimezoneOffsetMinutes: DateTime.now().timeZoneOffset.inMinutes,
    );
    result.fold(
      onSuccess: (outcome) {
        _latestPayload = outcome.payload;
        _bufferWiped = outcome.bufferWiped;
      },
      onFailure: (_) {},
    );
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _runScreening() async {
    final session = widget.authController.session;
    final payload = _latestPayload;
    if (session == null || payload == null) return;
    final advisory = await widget.healthRiskGateway.screen(
      featurePayloadJson: payload.toJson(),
      bearerToken: session.bearerToken,
    );
    if (mounted) setState(() => _latestAdvisory = advisory);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.localeController,
      builder: (context, _) {
        final copy = widget.localeController.copy;
        final session = widget.authController.session;
        final progress = widget.minigameEngine.progress;

        return Scaffold(
          key: const ValueKey(DomixiUiIds.screenStudio),
          body: SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(DomixiTokens.spacingLg),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    key: const ValueKey(DomixiUiIds.blockTopbar),
                    padding: const EdgeInsets.symmetric(
                      horizontal: DomixiTokens.spacingLg,
                      vertical: DomixiTokens.spacingSm,
                    ),
                    decoration: BoxDecoration(
                      color: DomixiTokens.bgCard,
                      borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
                      border: Border.all(color: DomixiTokens.borderSubtle),
                    ),
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: DomixiTokens.spacingMd,
                      runSpacing: DomixiTokens.spacingSm,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              copy.brandName,
                              style: const TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.w700,
                                color: DomixiTokens.brandBurgundy,
                              ),
                            ),
                            const SizedBox(width: DomixiTokens.spacingMd),
                            Chip(
                              key: const ValueKey(DomixiUiIds.badgeSubjectId),
                              label: Text(
                                '${copy.studioSubjectPrefix} · ${session?.pseudonymousSubjectId.value.substring(0, 12) ?? ''}',
                              ),
                            ),
                          ],
                        ),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Chip(
                              key: const ValueKey(DomixiUiIds.badgeSyncStatus),
                              backgroundColor: DomixiTokens.gardenMist,
                              label: Text(
                                '${widget.syncRepository.pendingCount == 0 ? copy.studioSyncSynced : copy.studioSyncQueued} (${widget.syncRepository.pendingCount})',
                                style: const TextStyle(
                                  color: DomixiTokens.gardenSage,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(width: DomixiTokens.spacingSm),
                            DomixiLanguageSlider(
                              controller: widget.localeController,
                            ),
                            const SizedBox(width: DomixiTokens.spacingSm),
                            OutlinedButton(
                              key: const ValueKey(DomixiUiIds.btnSignOut),
                              onPressed: widget.authController.signOut,
                              child: Text(copy.studioSignOut),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: DomixiTokens.spacingMd),
                  Container(
                    key: const ValueKey(DomixiUiIds.blockVoiceRecorder),
                    padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                    decoration: BoxDecoration(
                      color: DomixiTokens.bgStudioWine,
                      borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          copy.studioRecorderTitle,
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: DomixiTokens.textOnDark,
                          ),
                        ),
                        const SizedBox(height: DomixiTokens.spacingSm),
                        Text(
                          copy.studioRecorderHint,
                          style: const TextStyle(
                            color: DomixiTokens.textOnDarkMuted,
                          ),
                        ),
                        const SizedBox(height: DomixiTokens.spacingMd),
                        Row(
                          key: const ValueKey(DomixiUiIds.meterAudioMetrics),
                          children: [
                            Expanded(
                              child: Text(
                                '${copy.studioMetricDuration}: ${_latestPayload?.audioMetrics.durationMs ?? 0} ms',
                                style: const TextStyle(color: DomixiTokens.textOnDark),
                              ),
                            ),
                            Expanded(
                              child: Text(
                                '${copy.studioMetricSnr}: ${_latestPayload?.audioMetrics.snrDb ?? 0} dB',
                                style: const TextStyle(color: DomixiTokens.textOnDark),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: DomixiTokens.spacingMd),
                        ElevatedButton(
                          key: const ValueKey(DomixiUiIds.ctrlRecordToggle),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: DomixiTokens.voiceTerracotta,
                            foregroundColor: DomixiTokens.textPrimary,
                          ),
                          onPressed: _busy ? null : _captureAndExtract,
                          child: Text(
                            _busy ? copy.studioRecordStop : copy.studioRecordStart,
                          ),
                        ),
                        const SizedBox(height: DomixiTokens.spacingSm),
                        Center(
                          child: Chip(
                            key: const ValueKey(DomixiUiIds.badgeBufferHygiene),
                            backgroundColor: DomixiTokens.gardenMist,
                            label: Text(
                              _bufferWiped
                                  ? copy.studioBufferWiped
                                  : copy.studioBufferIdle,
                              style: const TextStyle(color: DomixiTokens.gardenSage),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: DomixiTokens.spacingMd),
                  Card(
                    key: const ValueKey(DomixiUiIds.blockEdgeFeatures),
                    child: Padding(
                      padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            copy.studioFeaturesTitle,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: DomixiTokens.spacingSm),
                          Wrap(
                            key: const ValueKey(DomixiUiIds.listFeatureMetrics),
                            spacing: DomixiTokens.spacingMd,
                            runSpacing: DomixiTokens.spacingSm,
                            children: [
                              Text('${copy.studioFeatPitch}: ${_latestPayload?.features.pitchF0Hz ?? '--'} Hz'),
                              Text('${copy.studioFeatJitter}: ${_latestPayload?.features.jitterPercent ?? '--'} %'),
                              Text('${copy.studioFeatShimmer}: ${_latestPayload?.features.shimmerPercent ?? '--'} %'),
                              Text('${copy.studioFeatMfcc}: ${_latestPayload?.features.mfccMean.length ?? 13}'),
                              Text('${copy.studioFeatSnr}: ${_latestPayload?.audioMetrics.snrDb ?? '--'} dB'),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: DomixiTokens.spacingMd),
                  Card(
                    key: const ValueKey(DomixiUiIds.blockAiScreening),
                    child: Padding(
                      padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            copy.studioScreeningTitle,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: DomixiTokens.spacingSm),
                          Text(
                            _latestAdvisory != null
                                ? copy.messageForKey(_latestAdvisory!.signalCode)
                                : copy.studioScreeningPlaceholder,
                          ),
                          const SizedBox(height: DomixiTokens.spacingSm),
                          Container(
                            key: const ValueKey(DomixiUiIds.badgeNonDiagnostic),
                            padding: const EdgeInsets.all(DomixiTokens.spacingSm),
                            decoration: BoxDecoration(
                              color: DomixiTokens.statusWarningBg,
                              borderRadius:
                                  BorderRadius.circular(DomixiTokens.radiusSm),
                            ),
                            child: Text(
                              copy.studioScreeningDisclaimer,
                              style: const TextStyle(
                                color: DomixiTokens.statusWarningText,
                                fontSize: 12,
                              ),
                            ),
                          ),
                          const SizedBox(height: DomixiTokens.spacingMd),
                          OutlinedButton(
                            key: const ValueKey(DomixiUiIds.btnRunScreening),
                            onPressed:
                                _latestPayload == null ? null : _runScreening,
                            child: Text(copy.studioRunScreening),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: DomixiTokens.spacingMd),
                  Container(
                    key: const ValueKey(DomixiUiIds.blockTreeMinigame),
                    padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                    decoration: BoxDecoration(
                      color: DomixiTokens.gardenMist,
                      borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          copy.studioGardenTitle,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            color: DomixiTokens.gardenSage,
                          ),
                        ),
                        const SizedBox(height: DomixiTokens.spacingSm),
                        Wrap(
                          key: const ValueKey(DomixiUiIds.visualTreeStage),
                          spacing: DomixiTokens.spacingSm,
                          children: TreeGrowthStage.values
                              .map(
                                (s) => Chip(
                                  label: Text(copy.stageName(s.key)),
                                  backgroundColor:
                                      s.index <= progress.stage.index
                                          ? DomixiTokens.gardenSage
                                          : DomixiTokens.bgCard,
                                ),
                              )
                              .toList(),
                        ),
                        const SizedBox(height: DomixiTokens.spacingSm),
                        Text(
                          '${progress.streakDays} ${copy.studioStreakLabel}',
                          key: const ValueKey(DomixiUiIds.metricStreakCount),
                          style: const TextStyle(
                            fontSize: 28,
                            fontWeight: FontWeight.w700,
                            color: DomixiTokens.gardenSage,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: DomixiTokens.spacingMd),
                  Card(
                    key: const ValueKey(DomixiUiIds.blockSyncQueue),
                    child: Padding(
                      padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            copy.studioSyncQueueTitle,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: DomixiTokens.spacingSm),
                          Column(
                            key: const ValueKey(DomixiUiIds.listSyncItems),
                            children: widget.syncRepository.entries
                                .map(
                                  (e) => ListTile(
                                    dense: true,
                                    title: Text(e.payload.idempotencyKey),
                                    trailing: Text(
                                      e.status == SyncEntryStatus.synced
                                          ? copy.studioSyncStatusSynced
                                          : copy.studioSyncStatusQueued,
                                    ),
                                  ),
                                )
                                .toList(),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
