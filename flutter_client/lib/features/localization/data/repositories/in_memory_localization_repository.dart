import '../../domain/entities/app_language.dart';
import '../../domain/repositories/localization_repository.dart';

final class InMemoryLocalizationRepository implements LocalizationRepository {
  AppLanguage _saved = AppLanguage.vi;

  @override
  Future<AppLanguage> loadSavedLanguage() async => _saved;

  @override
  Future<void> saveLanguage(AppLanguage language) async {
    _saved = language;
  }
}
