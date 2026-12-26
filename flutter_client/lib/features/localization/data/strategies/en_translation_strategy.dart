import '../../domain/entities/app_language.dart';
import '../../domain/strategies/translation_strategy.dart';

final class EnTranslationStrategy implements TranslationStrategy {
  const EnTranslationStrategy();

  @override
  AppLanguage get language => AppLanguage.en;
  @override
  String get brandName => 'D.O.M.I.X.I';
  @override
  String get heroSanctuaryTag => 'PERSONAL SANCTUARY';
  @override
  String get heroHeadline => 'A quiet corner\nto listen within.';
  @override
  String get heroSubtitle =>
      'Capture your voice. Understand yourself each day.';

  @override
  String get langSwitchAriaLabel => 'Switch language between Vietnamese and English';
  @override
  String get authEyebrow => '•  D.O.M.I.X.I ACCOUNT';
  @override
  String get authTitleSignIn => 'Welcome back';
  @override
  String get authTitleSignUp => 'Begin your journey';
  @override
  String get authSubtitleSignIn =>
      'Sign in to open your personal voice journal.';
  @override
  String get authSubtitleSignUp =>
      'Create an account to capture and track your voice daily.';
  @override
  String get authTabSignIn => 'Sign In';
  @override
  String get authTabSignUp => 'Sign Up';
  @override
  String get displayNameLabel => 'Display Name';
  @override
  String get displayNamePlaceholder => 'e.g., Alex Nguyen';
  @override
  String get emailLabel => 'Email';
  @override
  String get emailPlaceholder => 'you@example.com';
  @override
  String get passwordLabel => 'Password';
  @override
  String get passwordPlaceholder => 'Enter your password';
  @override
  String get submitSignIn => 'Sign In →';
  @override
  String get submitSignUp => 'Create Account →';
  @override
  String get switchToSignUp => 'New to D.O.M.I.X.I? Sign Up';
  @override
  String get switchToSignIn => 'Already have an account? Sign In';
  @override
  String get edgePrivacyBadge =>
      'EDGE-FIRST PRIVACY · NO RAW AUDIO UPLOADED';

  @override
  String get studioSubjectPrefix => 'Anonymous ID';
  @override
  String get studioSyncSynced => 'Synced';
  @override
  String get studioSyncQueued => 'Queued';
  @override
  String get studioSignOut => 'Sign out';
  @override
  String get studioRecorderTitle => 'Voice recorder';
  @override
  String get studioRecorderHint =>
      'Read a short sentence for 5–10 seconds. Features are extracted on your own device.';
  @override
  String get studioRecordStart => 'Start recording';
  @override
  String get studioRecordStop => 'Stop & extract on-device';
  @override
  String get studioMetricDuration => 'DURATION';
  @override
  String get studioMetricSnr => 'SNR';
  @override
  String get studioBufferWiped => 'Raw audio buffer wiped';
  @override
  String get studioBufferIdle => 'Ready for on-device capture';
  @override
  String get studioFeaturesTitle => 'On-device extracted features';
  @override
  String get studioFeatPitch => 'Pitch F0';
  @override
  String get studioFeatJitter => 'Jitter';
  @override
  String get studioFeatShimmer => 'Shimmer';
  @override
  String get studioFeatMfcc => 'MFCC';
  @override
  String get studioFeatSnr => 'SNR';
  @override
  String get studioScreeningTitle => 'AI screening (advisory)';
  @override
  String get studioScreeningResultLabel => 'RESULT';
  @override
  String get studioScreeningPlaceholder =>
      'Capture a voice sample to receive a non-diagnostic screening signal.';
  @override
  String get studioScreeningDisclaimer =>
      'Screening signal only, not a medical diagnosis.';
  @override
  String get studioRunScreening => 'Run screening';
  @override
  String get studioGardenTitle => 'Voice garden';
  @override
  String get studioStreakLabel => 'day streak';
  @override
  String get studioSyncQueueTitle => 'Offline sync queue';
  @override
  String get studioSyncStatusSynced => 'Synced';
  @override
  String get studioSyncStatusQueued => 'Queued offline';

  @override
  String stageName(String stageKey) => switch (stageKey) {
        'seed' => 'Seed',
        'sprout' => 'Sprout',
        'sapling' => 'Sapling',
        'mature' => 'Mature',
        'blooming' => 'Bloom',
        _ => stageKey,
      };

  @override
  String messageForKey(String key) => switch (key) {
        'auth.errorInvalidEmail' => 'Please enter a valid email address.',
        'auth.errorWeakPassword' => 'Password must be at least 8 characters.',
        'auth.errorEmptyName' => 'Please enter a display name.',
        'screening.normal_variation' => 'Normal voice variation',
        'screening.mild_vocal_fatigue_signal' =>
          'Mild vocal fatigue signal (advisory only)',
        'screening.hoarseness_vocal_signal' =>
          'Elevated vocal roughness / hoarseness pattern (advisory only)',
        'screening.respiratory_rhythm_signal' =>
          'Speaking-rhythm pause or respiratory resonance variation (advisory only)',
        'screening.noisy_environment_recheck' =>
          'Noisy environment — please re-record in a quieter spot',
        'study.saved' => 'Anonymized opt-in study record saved',
        'study.deduplicated' =>
          'Study record already synced (idempotent deduplication)',
        'study.skippedOfflineOrError' =>
          'Study endpoint offline — personal journal & tree streak saved safely',
        'study.blockedByPolicy' =>
          'Skipped study submission per privacy policy (Demo / QC blocked / Opt-out)',
        _ => key,
      };
}
