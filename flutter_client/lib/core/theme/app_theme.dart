import 'package:flutter/material.dart';
import 'design_tokens.dart';

/// Unified Material 3 Theme built strictly from [DomixiTokens].
abstract final class DomixiAppTheme {
  static ThemeData buildLightTheme() {
    return ThemeData(
      useMaterial3: true,
      fontFamily: DomixiTokens.fontFamily,
      scaffoldBackgroundColor: DomixiTokens.bgCanvas,
      colorScheme: const ColorScheme.light(
        primary: DomixiTokens.brandBurgundy,
        onPrimary: DomixiTokens.textOnDark,
        secondary: DomixiTokens.gardenSage,
        onSecondary: DomixiTokens.textOnDark,
        surface: DomixiTokens.bgCard,
        onSurface: DomixiTokens.textPrimary,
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
