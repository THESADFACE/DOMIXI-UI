import 'package:flutter/material.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../domain/entities/app_language.dart';
import '../controllers/locale_controller.dart';

/// Tactile sliding pill switch for instant VI <-> EN language switching.
/// Supports tap, horizontal drag gesture, and screen-reader semantics.
class DomixiLanguageSlider extends StatelessWidget {
  const DomixiLanguageSlider({
    required this.controller,
    super.key,
  });

  final LocaleController controller;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final isEn = controller.language == AppLanguage.en;
        return Semantics(
          identifier: DomixiUiIds.ctrlLangSlider,
          label: controller.copy.langSwitchAriaLabel,
          toggled: isEn,
          button: true,
          child: GestureDetector(
            key: const ValueKey(DomixiUiIds.ctrlLangSlider),
            onHorizontalDragEnd: (details) {
              final velocity = details.primaryVelocity ?? 0;
              if (velocity > 80) {
                controller.setLanguage(AppLanguage.en);
              } else if (velocity < -80) {
                controller.setLanguage(AppLanguage.vi);
              }
            },
            child: Container(
              width: 116,
              height: 38,
              padding: const EdgeInsets.all(DomixiTokens.spacingXs),
              decoration: BoxDecoration(
                color: DomixiTokens.bgSegmentedTrack,
                borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
                border: Border.all(color: DomixiTokens.borderSubtle),
              ),
              child: Stack(
                children: [
                  AnimatedAlign(
                    key: const ValueKey(DomixiUiIds.ctrlLangThumb),
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeOutCubic,
                    alignment:
                        isEn ? Alignment.centerRight : Alignment.centerLeft,
                    child: Container(
                      width: 52,
                      height: 30,
                      decoration: BoxDecoration(
                        color: DomixiTokens.brandBurgundy,
                        borderRadius:
                            BorderRadius.circular(DomixiTokens.radiusPill),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x33302126),
                            blurRadius: 4,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Material(
                    type: MaterialType.transparency,
                    child: Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            key: const ValueKey(DomixiUiIds.ctrlLangOptVi),
                            borderRadius:
                                BorderRadius.circular(DomixiTokens.radiusPill),
                            onTap: () => controller.setLanguage(AppLanguage.vi),
                            child: Center(
                              child: Text(
                                AppLanguage.vi.shortLabel,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: isEn
                                      ? DomixiTokens.textMuted
                                      : DomixiTokens.textOnDark,
                                ),
                              ),
                            ),
                          ),
                        ),
                        Expanded(
                          child: InkWell(
                            key: const ValueKey(DomixiUiIds.ctrlLangOptEn),
                            borderRadius:
                                BorderRadius.circular(DomixiTokens.radiusPill),
                            onTap: () => controller.setLanguage(AppLanguage.en),
                            child: Center(
                              child: Text(
                                AppLanguage.en.shortLabel,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: isEn
                                      ? DomixiTokens.textOnDark
                                      : DomixiTokens.textMuted,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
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
