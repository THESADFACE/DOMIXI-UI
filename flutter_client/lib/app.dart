import 'package:flutter/material.dart';
import 'core/di/service_locator.dart';
import 'core/registry/domixi_ui_ids.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/pages/domixi_auth_page.dart';
import 'features/minigame/presentation/pages/domixi_studio_page.dart';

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
              ? DomixiStudioPage(
                  localeController: container.localeController,
                  authController: container.authController,
                  captureUseCase: container.captureUseCase,
                  syncRepository: container.syncRepository,
                  healthRiskGateway: container.healthRiskGateway,
                  minigameEngine: container.treeStreakGame,
                )
              : DomixiAuthPage(
                  localeController: container.localeController,
                  authController: container.authController,
                ),
        );
      },
    );
  }
}
