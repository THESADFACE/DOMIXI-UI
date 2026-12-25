import 'package:flutter/foundation.dart';
import '../../domain/entities/app_language.dart';
import '../../domain/repositories/localization_repository.dart';
import '../../domain/strategies/translation_strategy.dart';

/// Registry mapping [AppLanguage] to its [TranslationStrategy] (OCP).
final class TranslationRegistry {
  TranslationRegistry(List<TranslationStrategy> strategies)
      : _strategies = {for (final s in strategies) s.language: s};

  final Map<AppLanguage, TranslationStrategy> _strategies;

  TranslationStrategy resolve(AppLanguage language) {
    final strategy = _strategies[language];
    if (strategy == null) {
      throw StateError('No TranslationStrategy registered for ${language.code}');
    }
    return strategy;
  }
}

/// Reactive controller managing language switching & persistence.
final class LocaleController extends ChangeNotifier {
  LocaleController({
    required LocalizationRepository repository,
    required TranslationRegistry registry,
    AppLanguage initialLanguage = AppLanguage.vi,
  })  : _repository = repository,
        _registry = registry,
        _language = initialLanguage;

  final LocalizationRepository _repository;
  final TranslationRegistry _registry;
  AppLanguage _language;

  AppLanguage get language => _language;
  TranslationStrategy get copy => _registry.resolve(_language);

  Future<void> hydrate() async {
    _language = await _repository.loadSavedLanguage();
    notifyListeners();
  }

  Future<void> setLanguage(AppLanguage next) async {
    if (_language == next) return;
    _language = next;
    await _repository.saveLanguage(next);
    notifyListeners();
  }

  Future<void> toggle() {
    return setLanguage(
      _language == AppLanguage.vi ? AppLanguage.en : AppLanguage.vi,
    );
  }
}
