import 'package:flutter/material.dart';
import 'core/di/service_locator.dart';
import 'core/registry/domixi_ui_ids.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/pages/domixi_auth_page.dart';
import 'features/navigation/presentation/pages/domixi_main_shell_page.dart';
import 'features/privacy/domain/privacy_consent_state.dart';

class DomixiApp extends StatelessWidget {
  const DomixiApp({required this.container, super.key});

  final DomixiContainer container;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        container.localeController,
        container.authController,
      ]),
      builder: (context, _) {
        return MaterialApp(
          key: const ValueKey(DomixiUiIds.appRoot),
          title: 'DOMIXI',
          debugShowCheckedModeBanner: false,
          theme: DomixiAppTheme.buildLightTheme(),
          home: container.authController.isAuthenticated
              ? DomixiMainShellPage(
                  localeController: container.localeController,
                  authController: container.authController,
                  navigationController: container.navigationController,
                  privacyController: container.privacyController,
                  captureUseCase: container.captureUseCase,
                  syncRepository: container.syncRepository,
                  healthRiskGateway: container.healthRiskGateway,
                  treeStreakGame: container.treeStreakGame,
                  journalRepository: container.journalRepository,
                  insightPresenter: container.insightPresenter,
                )
              : DomixiAuthPage(
                  localeController: container.localeController,
                  authController: container.authController,
                  onPersonalAuthSuccess: () =>
                      container.privacyController.setMode(DomixiAppMode.personal),
                  onDemoEntry: () =>
                      container.privacyController.setMode(DomixiAppMode.demo),
                ),
        );
      },
    );
  }
}
