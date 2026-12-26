import 'package:flutter/foundation.dart';

enum DomixiAppMode { demo, personal }

final class PrivacyConsentState {
  const PrivacyConsentState({
    this.localReplay = true,
    this.edgeSync = true,
    this.researchOptIn = false,
  });

  final bool localReplay;
  final bool edgeSync;
  final bool researchOptIn;

  PrivacyConsentState copyWith({
    bool? localReplay,
    bool? edgeSync,
    bool? researchOptIn,
  }) {
    return PrivacyConsentState(
      localReplay: localReplay ?? this.localReplay,
      edgeSync: edgeSync ?? this.edgeSync,
      researchOptIn: researchOptIn ?? this.researchOptIn,
    );
  }
}

final class AppModeAndPrivacyController extends ChangeNotifier {
  DomixiAppMode _mode = DomixiAppMode.personal;
  PrivacyConsentState _consent = const PrivacyConsentState();

  DomixiAppMode get mode => _mode;
  String get modeKey => _mode == DomixiAppMode.demo ? 'demo' : 'personal';
  PrivacyConsentState get consent => _consent;

  void setMode(DomixiAppMode nextMode) {
    if (_mode == nextMode) return;
    _mode = nextMode;
    notifyListeners();
  }

  void updateConsent({
    bool? localReplay,
    bool? edgeSync,
    bool? researchOptIn,
  }) {
    _consent = _consent.copyWith(
      localReplay: localReplay,
      edgeSync: edgeSync,
      researchOptIn: researchOptIn,
    );
    notifyListeners();
  }
}
