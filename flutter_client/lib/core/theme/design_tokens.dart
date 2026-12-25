import 'package:flutter/material.dart';

/// Design tokens synchronized 1-to-1 with Figma collection `DOMIXI Tokens`
/// (`VariableCollectionId:1:2` in file `Wf9Zmonwx8mpoWtntDRBT2`).
abstract final class DomixiTokens {
  // Colors — Surface & Brand
  static const Color bgCanvas = Color(0xFFF7F5F2);
  static const Color bgCard = Color(0xFFFFFCFA);
  static const Color bgSegmentedTrack = Color(0xFFEDE6DE);
  static const Color bgStudioWine = Color(0xFF302126);
  static const Color brandBurgundy = Color(0xFF853D3D);

  // Colors — Voice Orb
  static const Color voiceTerracotta = Color(0xFFEB9C82);
  static const Color voicePeach = Color(0xFFF2B59E);
  static const Color voiceSpark = Color(0xFFFFE3C7);

  // Colors — Voice Garden (semantic for streak minigame only, never medical safety)
  static const Color gardenSage = Color(0xFF426F5B);
  static const Color gardenMist = Color(0xFFE3EDE5);

  // Colors — Text
  static const Color textPrimary = Color(0xFF302126);
  static const Color textMuted = Color(0xFF756661);
  static const Color textPlaceholder = Color(0xFF8C8078);
  static const Color textOnDark = Color(0xFFFFF7F2);
  static const Color textOnDarkMuted = Color(0xFFE8CCC2);

  // Colors — Borders & Status
  static const Color borderSubtle = Color(0xFFE8DDD6);
  static const Color borderWineRing = Color(0xFF5C4045);
  static const Color statusWarningBg = Color(0xFFFDF6E7);
  static const Color statusWarningText = Color(0xFF8A5A19);

  // Spacing
  static const double spacingXs = 4;
  static const double spacingSm = 8;
  static const double spacingMd = 16;
  static const double spacingLg = 24;
  static const double spacingXl = 32;
  static const double spacing2xl = 48;

  // Corner Radii
  static const double radiusSm = 9;
  static const double radiusMd = 11;
  static const double radiusLg = 18;
  static const double radiusXl = 28;
  static const double radiusPill = 999;

  // Responsive Breakpoints (Rule #3: no fixed 1440x900 coordinates)
  static const double mobileMaxWidth = 599;
  static const double tabletMaxWidth = 959;
  static const double laptopMinWidth = 960;

  static const String fontFamily = 'Inter';
}
