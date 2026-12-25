import '../entities/app_language.dart';

/// Strategy interface for bilingual / multilingual copy (Open/Closed Principle).
/// Adding a new language only requires implementing this interface and registering it.
abstract interface class TranslationStrategy {
  AppLanguage get language;

  String get brandName;
  String get heroSanctuaryTag;
  String get heroHeadline;
  String get heroSubtitle;

  String get langSwitchAriaLabel;
  String get authEyebrow;
  String get authTitleSignIn;
  String get authTitleSignUp;
  String get authSubtitleSignIn;
  String get authSubtitleSignUp;
  String get authTabSignIn;
  String get authTabSignUp;
  String get displayNameLabel;
  String get displayNamePlaceholder;
  String get emailLabel;
  String get emailPlaceholder;
  String get passwordLabel;
  String get passwordPlaceholder;
  String get submitSignIn;
  String get submitSignUp;
  String get switchToSignUp;
  String get switchToSignIn;
  String get edgePrivacyBadge;

  String get studioSubjectPrefix;
  String get studioSyncSynced;
  String get studioSyncQueued;
  String get studioSignOut;
  String get studioRecorderTitle;
  String get studioRecorderHint;
  String get studioRecordStart;
  String get studioRecordStop;
  String get studioMetricDuration;
  String get studioMetricSnr;
  String get studioBufferWiped;
  String get studioBufferIdle;
  String get studioFeaturesTitle;
  String get studioFeatPitch;
  String get studioFeatJitter;
  String get studioFeatShimmer;
  String get studioFeatMfcc;
  String get studioFeatSnr;
  String get studioScreeningTitle;
  String get studioScreeningResultLabel;
  String get studioScreeningPlaceholder;
  String get studioScreeningDisclaimer;
  String get studioRunScreening;
  String get studioGardenTitle;
  String get studioStreakLabel;
  String get studioSyncQueueTitle;
  String get studioSyncStatusSynced;
  String get studioSyncStatusQueued;

  String stageName(String stageKey);
  String messageForKey(String key);
}
