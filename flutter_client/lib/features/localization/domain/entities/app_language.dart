/// Supported UI languages for DOMIXI (extendable via TranslationStrategy OCP).
enum AppLanguage {
  vi(code: 'vi', shortLabel: 'VI', nativeName: 'Tiếng Việt'),
  en(code: 'en', shortLabel: 'EN', nativeName: 'English');

  const AppLanguage({
    required this.code,
    required this.shortLabel,
    required this.nativeName,
  });

  final String code;
  final String shortLabel;
  final String nativeName;

  static AppLanguage fromCode(String code) {
    return AppLanguage.values.firstWhere(
      (lang) => lang.code == code.toLowerCase(),
      orElse: () => AppLanguage.vi,
    );
  }
}
