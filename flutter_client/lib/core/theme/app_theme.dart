import 'package:flutter/material.dart';
import 'design_tokens.dart';

/// Unified Material 3 Theme built strictly from [DomixiTokens].
abstract final class DomixiAppTheme {
  static ThemeData buildLightTheme() {
    return ThemeData(
      useMaterial3: true,
      splashFactory: InkRipple.splashFactory,
      fontFamily: DomixiTokens.fontFamily,
      fontFamilyFallback: const [
        '-apple-system',
        'BlinkMacSystemFont',
        'Segoe UI',
        'Roboto',
        'sans-serif',
      ],
      scaffoldBackgroundColor: DomixiTokens.bgCanvas,
      colorScheme: const ColorScheme.light(
        primary: DomixiTokens.brandBurgundy,
        onPrimary: DomixiTokens.textOnDark,
        secondary: DomixiTokens.gardenSage,
        onSecondary: DomixiTokens.textOnDark,
        surface: DomixiTokens.bgCard,
        onSurface: DomixiTokens.textPrimary,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: DomixiTokens.brandBurgundy,
          foregroundColor: DomixiTokens.textOnDark,
          disabledBackgroundColor: DomixiTokens.bgSegmentedTrack,
          disabledForegroundColor: DomixiTokens.textPlaceholder,
          elevation: 0,
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(DomixiTokens.radiusMd),
          ),
          textStyle: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: DomixiTokens.brandBurgundy,
          side: const BorderSide(color: DomixiTokens.borderSubtle),
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(DomixiTokens.radiusMd),
          ),
          textStyle: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
      cardTheme: CardThemeData(
        color: DomixiTokens.bgCard,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(DomixiTokens.radiusLg),
          side: const BorderSide(color: DomixiTokens.borderSubtle),
        ),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? DomixiTokens.textOnDark
              : DomixiTokens.textMuted,
        ),
        trackColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? DomixiTokens.brandBurgundy
              : DomixiTokens.bgSegmentedTrack,
        ),
      ),
      checkboxTheme: CheckboxThemeData(
        fillColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? DomixiTokens.gardenSage
              : Colors.transparent,
        ),
        checkColor: WidgetStateProperty.all(DomixiTokens.textOnDark),
        side: const BorderSide(color: DomixiTokens.gardenSage, width: 1.5),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: DomixiTokens.bgCard,
        hintStyle: const TextStyle(
          color: DomixiTokens.textPlaceholder,
          fontSize: 14,
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: DomixiTokens.spacingMd,
          vertical: DomixiTokens.spacingMd,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
          borderSide: const BorderSide(color: DomixiTokens.borderSubtle),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
          borderSide: const BorderSide(color: DomixiTokens.borderSubtle),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
          borderSide: const BorderSide(
            color: DomixiTokens.brandBurgundy,
            width: 1.5,
          ),
        ),
      ),
    );
  }
}
