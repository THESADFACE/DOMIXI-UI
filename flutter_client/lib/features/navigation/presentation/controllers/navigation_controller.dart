import 'package:flutter/foundation.dart';

enum DomixiRoute { home, recorder, journal, garden, insight, profile }

final class NavigationController extends ChangeNotifier {
  DomixiRoute _activeRoute = DomixiRoute.home;

  DomixiRoute get activeRoute => _activeRoute;

  void goTo(DomixiRoute next) {
    if (_activeRoute == next) return;
    _activeRoute = next;
    notifyListeners();
  }
}
