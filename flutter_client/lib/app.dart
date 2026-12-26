import 'dart:async';
import 'package:flutter/material.dart';
import 'core/di/service_locator.dart';
import 'core/registry/domixi_ui_ids.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/presentation/pages/domixi_auth_page.dart';
import 'features/navigation/presentation/controllers/navigation_controller.dart';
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
          title: 'D.O.M.I.X.I',
          debugShowCheckedModeBanner: false,
          theme: DomixiAppTheme.buildLightTheme(),
          home: container.authController.isAuthenticated
              ? DomixiMainShellPage(
                  localeController: container.localeController,
                  authController: container.authController,
                  navigationController: container.navigationController,
                  privacyController: container.privacyController,
                  captureUseCase: container.captureUseCase,
                  recorderGateway: container.recorderGateway,
                  audioBridge: container.audioBridge,
                  featureExtractor: container.featureExtractor,
                  audioGuardEvaluator: container.audioGuardEvaluator,
                  syncRepository: container.syncRepository,
                  healthRiskGateway: container.healthRiskGateway,
                  studyCollectionGateway: container.studyCollectionGateway,
                  treeStreakGame: container.treeStreakGame,
                  demoTreeStreakGame: container.demoTreeStreakGame,
                  journalRepository: container.journalRepository,
                  insightPresenter: container.insightPresenter,
                  onEnsureDemoSeeded: () {
                    final subjectId = container
                            .authController.session?.pseudonymousSubjectId.value ??
                        'dmx_demo_0000000000000001';
                    return container.seedDemoDataIfEmpty(subjectId);
                  },
                )
              : DomixiAuthPage(
                  localeController: container.localeController,
                  authController: container.authController,
                  onPersonalAuthSuccess: () {
                    container.privacyController.setMode(DomixiAppMode.personal);
                    container.navigationController.goTo(DomixiRoute.home);
                  },
                  onDemoEntry: () {
                    container.privacyController.setMode(DomixiAppMode.demo);
                    container.navigationController.goTo(DomixiRoute.home);
                    final subjectId = container
                            .authController.session?.pseudonymousSubjectId.value ??
                        'dmx_demo_0000000000000001';
                    unawaited(container.seedDemoDataIfEmpty(subjectId));
                  },
                ),
        );
      },
    );
  }
}
