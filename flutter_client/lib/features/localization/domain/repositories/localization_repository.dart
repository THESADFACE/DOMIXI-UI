import '../entities/app_language.dart';

/// Persistence contract for user-selected language.
abstract interface class LocalizationRepository {
  Future<AppLanguage> loadSavedLanguage();
  Future<void> saveLanguage(AppLanguage language);
}
