import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../localization/domain/strategies/translation_strategy.dart';

/// Responsive concentric voice rings painter (ZERO hardcoded 1440x900 offsets).
class ConcentricVoiceRingsPainter extends CustomPainter {
  const ConcentricVoiceRingsPainter({this.pulseScale = 1.0});

  final double pulseScale;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.52, size.height * 0.46);
    final baseRadius = math.min(size.width, size.height) * 0.16;

    final ringPaint = Paint()
      ..color = DomixiTokens.borderWineRing
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.8;

    for (var i = 0; i < 8; i++) {
      final radius = baseRadius * (1.28 + i * 0.27) * pulseScale;
      canvas.drawCircle(center, radius, ringPaint);
    }

    canvas.drawCircle(
      center,
      baseRadius * pulseScale,
      Paint()..color = DomixiTokens.voiceTerracotta,
    );
    canvas.drawCircle(
      center + Offset(baseRadius * 0.22, -baseRadius * 0.18),
      baseRadius * 0.57 * pulseScale,
      Paint()..color = DomixiTokens.voicePeach,
    );

    final sparkPaint = Paint()..color = DomixiTokens.voiceSpark;
    canvas.drawCircle(
      center + Offset(-baseRadius * 1.35, -baseRadius * 0.6),
      4,
      sparkPaint,
    );
    canvas.drawCircle(
      center + Offset(baseRadius * 0.9, -baseRadius * 1.1),
      3,
      sparkPaint,
    );
  }

  @override
  bool shouldRepaint(covariant ConcentricVoiceRingsPainter oldDelegate) =>
      oldDelegate.pulseScale != pulseScale;
}

class VoiceRingsHeroPanel extends StatelessWidget {
  const VoiceRingsHeroPanel({
    required this.copy,
    required this.compact,
    this.topRightControl,
    super.key,
  });

  final TranslationStrategy copy;
  final bool compact;
  final Widget? topRightControl;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const ValueKey(DomixiUiIds.blockHeroPanel),
      padding: EdgeInsets.all(
        compact ? DomixiTokens.spacingLg : DomixiTokens.spacing2xl,
      ),
      decoration: BoxDecoration(
        color: DomixiTokens.bgStudioWine,
        borderRadius: BorderRadius.circular(DomixiTokens.radiusXl),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          const Positioned.fill(
            child: CustomPaint(
              key: ValueKey(DomixiUiIds.blockVoiceRings),
              painter: ConcentricVoiceRingsPainter(),
            ),
          ),
          LayoutBuilder(
            builder: (context, constraints) {
              final content = Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            copy.brandName,
                            key: const ValueKey(DomixiUiIds.brandWordmark),
                            maxLines: 1,
                            style: TextStyle(
                              fontSize: compact ? 22 : 34,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.8,
                              color: DomixiTokens.textOnDark,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      if (topRightControl != null)
                        topRightControl!
                      else
                        Flexible(
                          child: Text(
                            copy.heroSanctuaryTag,
                            key: const ValueKey(DomixiUiIds.brandSanctuaryTag),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.right,
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.5,
                              color: DomixiTokens.voicePeach,
                            ),
                          ),
                        ),
                    ],
                  ),
                  if (compact) const SizedBox(height: 64),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (compact)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Text(
                            copy.heroSanctuaryTag,
                            key: const ValueKey(DomixiUiIds.brandSanctuaryTag),
                            style: const TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.5,
                              color: DomixiTokens.voicePeach,
                            ),
                          ),
                        )
                      else
                        const Divider(
                          color: DomixiTokens.borderWineRing,
                          height: 24,
                        ),
                      Text(
                        copy.heroHeadline,
                        key: const ValueKey(DomixiUiIds.heroHeadline),
                        style: TextStyle(
                          fontSize: compact ? 26 : 40,
                          height: 1.18,
                          fontWeight: FontWeight.w700,
                          color: DomixiTokens.textOnDark,
                        ),
                      ),
                      const SizedBox(height: DomixiTokens.spacingSm),
                      Text(
                        copy.heroSubtitle,
                        key: const ValueKey(DomixiUiIds.heroSubtitle),
                        style: TextStyle(
                          fontSize: compact ? 13 : 15,
                          color: DomixiTokens.textOnDarkMuted,
                        ),
                      ),
                    ],
                  ),
                ],
              );

              if (!constraints.hasBoundedHeight) {
                return content;
              }
              return SingleChildScrollView(
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: constraints.maxHeight),
                  child: content,
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
