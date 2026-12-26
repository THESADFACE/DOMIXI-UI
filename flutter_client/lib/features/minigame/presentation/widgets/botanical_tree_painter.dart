import 'package:flutter/material.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../minigame/domain/interfaces/minigame_engine.dart';

/// CustomPainter rendering the 5-stage botanical tree and optional Tree Guard shield aura.
class BotanicalTreePainter extends CustomPainter {
  const BotanicalTreePainter({
    required this.stage,
    required this.guarded,
  });

  final TreeGrowthStage stage;
  final bool guarded;

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final cy = size.height / 2;

    if (guarded) {
      canvas.drawCircle(
        Offset(cx, cy),
        size.shortestSide * 0.44,
        Paint()
          ..color = DomixiTokens.gardenSage
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.0,
      );
    }

    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(cx, size.height * 0.84),
        width: size.width * 0.56,
        height: 16,
      ),
      Paint()..color = DomixiTokens.bgStudioWine.withValues(alpha: 0.16),
    );

    final sagePaint = Paint()..color = DomixiTokens.gardenSage;
    final trunkPaint = Paint()..color = DomixiTokens.bgStudioWine;

    switch (stage) {
      case TreeGrowthStage.seed:
        canvas.drawOval(
          Rect.fromCenter(center: Offset(cx, size.height * 0.78), width: 24, height: 16),
          Paint()..color = DomixiTokens.brandBurgundy,
        );
      case TreeGrowthStage.sprout:
        canvas.drawLine(
          Offset(cx, size.height * 0.82),
          Offset(cx, size.height * 0.54),
          Paint()
            ..color = DomixiTokens.gardenSage
            ..strokeWidth = 4
            ..strokeCap = StrokeCap.round,
        );
        canvas.drawCircle(Offset(cx - 12, size.height * 0.6), 10, sagePaint);
        canvas.drawCircle(Offset(cx + 12, size.height * 0.56), 10, sagePaint);
      case TreeGrowthStage.sapling:
      case TreeGrowthStage.mature:
      case TreeGrowthStage.blooming:
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromCenter(center: Offset(cx, size.height * 0.68), width: 12, height: 48),
            const Radius.circular(4),
          ),
          trunkPaint,
        );
        final r = stage == TreeGrowthStage.sapling ? 26.0 : 34.0;
        canvas.drawCircle(Offset(cx, size.height * 0.42), r, sagePaint);
        canvas.drawCircle(Offset(cx - r * 0.7, size.height * 0.5), r * 0.68, sagePaint);
        canvas.drawCircle(Offset(cx + r * 0.7, size.height * 0.5), r * 0.68, sagePaint);
        if (stage == TreeGrowthStage.blooming) {
          final bloom = Paint()..color = DomixiTokens.voiceTerracotta;
          canvas.drawCircle(Offset(cx - 14, size.height * 0.36), 6, bloom);
          canvas.drawCircle(Offset(cx + 16, size.height * 0.4), 6, bloom);
          canvas.drawCircle(Offset(cx, size.height * 0.28), 5, Paint()..color = DomixiTokens.voiceSpark);
        }
    }
  }

  @override
  bool shouldRepaint(covariant BotanicalTreePainter oldDelegate) =>
      oldDelegate.stage != stage || oldDelegate.guarded != guarded;
}
