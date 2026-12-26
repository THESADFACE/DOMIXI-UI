import 'package:flutter/material.dart';
import '../../../../core/registry/domixi_ui_ids.dart';
import '../../../../core/result/result.dart';
import '../../../../core/theme/design_tokens.dart';
import '../../../localization/presentation/controllers/locale_controller.dart';
import '../../../localization/presentation/widgets/domixi_language_slider.dart';
import '../controllers/auth_controller.dart';
import '../widgets/voice_rings_hero_panel.dart';

/// Responsive multi-platform Auth Screen (Laptop Split-Screen >= 960px, iPhone Compact < 960px).
class DomixiAuthPage extends StatefulWidget {
  const DomixiAuthPage({
    required this.localeController,
    required this.authController,
    this.onPersonalAuthSuccess,
    this.onDemoEntry,
    super.key,
  });

  final LocaleController localeController;
  final AuthController authController;
  final VoidCallback? onPersonalAuthSuccess;
  final VoidCallback? onDemoEntry;

  @override
  State<DomixiAuthPage> createState() => _DomixiAuthPageState();
}

class _DomixiAuthPageState extends State<DomixiAuthPage> {
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.localeController, widget.authController]),
      builder: (context, _) {
        final copy = widget.localeController.copy;
        final isSignUp = widget.authController.mode == AuthMode.signUp;

        return Scaffold(
          key: const ValueKey(DomixiUiIds.screenAuth),
          body: SafeArea(
            child: LayoutBuilder(
              builder: (context, constraints) {
                final isLaptop =
                    constraints.maxWidth >= DomixiTokens.laptopMinWidth;

                if (isLaptop) {
                  return Padding(
                    padding: const EdgeInsets.all(DomixiTokens.spacingLg),
                    child: Row(
                      children: [
                        Expanded(
                          flex: 5,
                          child: VoiceRingsHeroPanel(
                            copy: copy,
                            compact: false,
                          ),
                        ),
                        Expanded(
                          flex: 6,
                          child: Stack(
                            children: [
                              Positioned(
                                top: DomixiTokens.spacingSm,
                                right: DomixiTokens.spacingLg,
                                child: DomixiLanguageSlider(
                                  controller: widget.localeController,
                                ),
                              ),
                              Center(
                                child: SingleChildScrollView(
                                  padding: const EdgeInsets.all(
                                    DomixiTokens.spacingXl,
                                  ),
                                  child: ConstrainedBox(
                                    constraints:
                                        const BoxConstraints(maxWidth: 420),
                                    child: _buildAuthForm(isSignUp),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }

                return SingleChildScrollView(
                  padding: const EdgeInsets.all(DomixiTokens.spacingMd),
                  child: Column(
                    children: [
                      VoiceRingsHeroPanel(
                        copy: copy,
                        compact: true,
                        topRightControl: DomixiLanguageSlider(
                          controller: widget.localeController,
                        ),
                      ),
                      const SizedBox(height: DomixiTokens.spacingLg),
                      _buildAuthForm(isSignUp),
                    ],
                  ),
                );
              },
            ),
          ),
        );
      },
    );
  }

  Widget _buildAuthForm(bool isSignUp) {
    final copy = widget.localeController.copy;
    final auth = widget.authController;

    return Container(
      key: const ValueKey(DomixiUiIds.blockAuthPanel),
      child: Column(
        key: const ValueKey(DomixiUiIds.formAuth),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            copy.authEyebrow,
            key: const ValueKey(DomixiUiIds.authEyebrow),
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              letterSpacing: 1,
              color: DomixiTokens.brandBurgundy,
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingSm),
          Text(
            isSignUp ? copy.authTitleSignUp : copy.authTitleSignIn,
            key: const ValueKey(DomixiUiIds.authTitle),
            style: const TextStyle(
              fontSize: 34,
              fontWeight: FontWeight.w700,
              color: DomixiTokens.textPrimary,
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingXs),
          Text(
            isSignUp ? copy.authSubtitleSignUp : copy.authSubtitleSignIn,
            key: const ValueKey(DomixiUiIds.authSubtitle),
            style: const TextStyle(
              fontSize: 14,
              color: DomixiTokens.textMuted,
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingLg),
          Container(
            key: const ValueKey(DomixiUiIds.ctrlAuthTabs),
            padding: const EdgeInsets.all(DomixiTokens.spacingXs),
            decoration: BoxDecoration(
              color: DomixiTokens.bgSegmentedTrack,
              borderRadius: BorderRadius.circular(DomixiTokens.radiusMd),
            ),
            child: Row(
              children: [
                _buildTabButton(
                  keyId: DomixiUiIds.tabSignIn,
                  label: copy.authTabSignIn,
                  active: !isSignUp,
                  onTap: () => auth.setMode(AuthMode.signIn),
                ),
                _buildTabButton(
                  keyId: DomixiUiIds.tabSignUp,
                  label: copy.authTabSignUp,
                  active: isSignUp,
                  onTap: () => auth.setMode(AuthMode.signUp),
                ),
              ],
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingMd),
          if (isSignUp) ...[
            _buildInputField(
              fieldId: DomixiUiIds.fieldDisplayName,
              inputId: DomixiUiIds.inputDisplayName,
              label: copy.displayNameLabel,
              hint: copy.displayNamePlaceholder,
              controller: _nameCtrl,
            ),
            const SizedBox(height: DomixiTokens.spacingMd),
          ],
          _buildInputField(
            fieldId: DomixiUiIds.fieldEmail,
            inputId: DomixiUiIds.inputEmail,
            label: copy.emailLabel,
            hint: copy.emailPlaceholder,
            controller: _emailCtrl,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: DomixiTokens.spacingMd),
          _buildInputField(
            fieldId: DomixiUiIds.fieldPassword,
            inputId: DomixiUiIds.inputPassword,
            label: copy.passwordLabel,
            hint: copy.passwordPlaceholder,
            controller: _passwordCtrl,
            obscureText: _obscurePassword,
            suffixIcon: IconButton(
              icon: Icon(_obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined),
              onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
            ),
          ),
          if (auth.errorMessageKey != null) ...[
            const SizedBox(height: DomixiTokens.spacingMd),
            Container(
              key: const ValueKey(DomixiUiIds.alertAuthFeedback),
              padding: const EdgeInsets.all(DomixiTokens.spacingSm),
              decoration: BoxDecoration(
                color: DomixiTokens.statusWarningBg,
                borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
              ),
              child: Text(
                copy.messageForKey(auth.errorMessageKey!),
                style: const TextStyle(
                  color: DomixiTokens.statusWarningText,
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ),
          ],
          const SizedBox(height: DomixiTokens.spacingLg),
          SizedBox(
            height: 53,
            child: ElevatedButton(
              key: const ValueKey(DomixiUiIds.btnAuthSubmit),
              style: ElevatedButton.styleFrom(
                backgroundColor: DomixiTokens.brandBurgundy,
                foregroundColor: DomixiTokens.textOnDark,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(DomixiTokens.radiusMd),
                ),
              ),
              onPressed: auth.status == AsyncFlowStatus.loading
                  ? null
                  : () async {
                      final ok = await auth.submit(
                        emailRaw: _emailCtrl.text,
                        passwordRaw: _passwordCtrl.text,
                        displayNameRaw: _nameCtrl.text,
                      );
                      if (ok) {
                        _passwordCtrl.clear();
                        widget.onPersonalAuthSuccess?.call();
                      }
                    },
              child: Text(
                isSignUp ? copy.submitSignUp : copy.submitSignIn,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ),
          const SizedBox(height: DomixiTokens.spacingSm),
          TextButton(
            key: const ValueKey(DomixiUiIds.btnAuthSwitchMode),
            onPressed: auth.toggleMode,
            child: Text(
              isSignUp ? copy.switchToSignIn : copy.switchToSignUp,
              style: const TextStyle(
                color: DomixiTokens.brandBurgundy,
                fontWeight: FontWeight.w700,
                fontSize: 12,
              ),
            ),
          ),
          const Divider(height: 20),
          OutlinedButton(
            key: const ValueKey(DomixiUiIds.btnDemoEntry),
            onPressed: () async {
              auth.setMode(AuthMode.signIn);
              final ok = await auth.submit(
                emailRaw: 'demo@domixi.vn',
                passwordRaw: 'password123',
              );
              if (ok) {
                _passwordCtrl.clear();
                widget.onDemoEntry?.call();
              }
            },
            child: const Text('Demo Mode →'),
          ),
          const SizedBox(height: DomixiTokens.spacingSm),
          Center(
            child: Container(
              key: const ValueKey(DomixiUiIds.badgeEdgePrivacy),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: DomixiTokens.gardenMist,
                borderRadius: BorderRadius.circular(DomixiTokens.radiusPill),
              ),
              child: Text(
                copy.edgePrivacyBadge,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                  color: DomixiTokens.gardenSage,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTabButton({
    required String keyId,
    required String label,
    required bool active,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: InkWell(
        key: ValueKey(keyId),
        borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
        onTap: onTap,
        child: Container(
          height: 41,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: active ? DomixiTokens.bgCard : Colors.transparent,
            borderRadius: BorderRadius.circular(DomixiTokens.radiusSm),
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: active ? FontWeight.w700 : FontWeight.w400,
              color: active
                  ? DomixiTokens.brandBurgundy
                  : DomixiTokens.textMuted,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildInputField({
    required String fieldId,
    required String inputId,
    required String label,
    required String hint,
    required TextEditingController controller,
    bool obscureText = false,
    TextInputType? keyboardType,
    Widget? suffixIcon,
  }) {
    return Column(
      key: ValueKey(fieldId),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w700,
            color: DomixiTokens.textPrimary,
          ),
        ),
        const SizedBox(height: DomixiTokens.spacingSm),
        TextField(
          key: ValueKey(inputId),
          controller: controller,
          obscureText: obscureText,
          keyboardType: keyboardType,
          decoration: InputDecoration(
            hintText: hint,
            suffixIcon: suffixIcon,
          ),
        ),
      ],
    );
  }
}
