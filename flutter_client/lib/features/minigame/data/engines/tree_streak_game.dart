import '../../domain/interfaces/minigame_engine.dart';

/// Concrete Tree Streak Minigame implementing [MinigameEngine].
/// Guarantees max 1 streak increment per local calendar day and idempotency per recording.
final class TreeStreakGame implements MinigameEngine {
  TreeStreakGame({int initialStreak = 0})
      : _progress = MinigameProgress(
          engineId: 'tree_streak_v1',
          streakDays: initialStreak,
          stage: TreeGrowthStage.fromStreak(initialStreak),
          lastRecordedLocalDate: null,
        );

  final Set<String> _processedKeys = <String>{};
  MinigameProgress _progress;

  @override
  String get engineId => 'tree_streak_v1';

  @override
  MinigameProgress get progress => _progress;

  @override
  MinigameProgress onValidRecordingCompleted({
    required String idempotencyKey,
    required DateTime recordedAtUtc,
    required int clientTimezoneOffsetMinutes,
  }) {
    if (_processedKeys.contains(idempotencyKey)) {
      return _progress;
    }
    _processedKeys.add(idempotencyKey);

    final localTime =
        recordedAtUtc.toUtc().add(Duration(minutes: clientTimezoneOffsetMinutes));
    final localDate =
        '${localTime.year.toString().padLeft(4, '0')}-${localTime.month.toString().padLeft(2, '0')}-${localTime.day.toString().padLeft(2, '0')}';

    if (_progress.lastRecordedLocalDate == localDate) {
      return _progress;
    }

    final nextStreak = _progress.streakDays + 1;
    _progress = MinigameProgress(
      engineId: engineId,
      streakDays: nextStreak,
      stage: TreeGrowthStage.fromStreak(nextStreak),
      lastRecordedLocalDate: localDate,
    );
    return _progress;
  }
}
