import 'package:flutter/material.dart';
import 'app.dart';
import 'core/di/service_locator.dart';

void main() {
  final container = DomixiContainer();
  runApp(DomixiApp(container: container));
}
