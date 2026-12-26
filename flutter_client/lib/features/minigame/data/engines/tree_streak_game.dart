import '../../domain/interfaces/minigame_engine.dart';

/// Concrete Tree Streak & Tree Guard Minigame implementing [MinigameEngine].
/// Guarantees max 1 streak increment per local calendar day, idempotency per recording,
/// non-punitive Rest Today protection, and Shield earning (+1 every 5 streak days, max 3).
final class TreeStreakGame implements MinigameEngine {
  TreeStreakGame({int initialStreak = 0, String treeName = 'Cây Nhỏ'})
      : _treeName = treeName,
        _progress = MinigameProgress(
          engineId: 'tree_streak_v1',
          streakDays: initialStreak,
          stage: TreeGrowthStage.fromStreak(initialStreak),
          lastRecordedLocalDate: null,
          treeName: treeName,
          guardShields: initialShields,
        );

  static const int initialShields = 2;
  static const int maxShields = 3;

  final Set<String> _processedKeys = <String>{};
  final Set<String> _recordedDates = <String>{};
  final Set<String> _restedDates = <String>{};
  String _treeName;
  int _guardShields = initialShields;
  MinigameProgress _progress;

  @override
  String get engineId => 'tree_streak_v1';

  @override
  MinigameProgress get progress => _progress;

  String get treeName => _treeName;
  int get guardShields => _guardShields;
  bool isGuardedDate(String localDate) => _restedDates.contains(localDate);

  MinigameProgress renameTree(String nextName) {
    final clean = nextName.trim();
    if (clean.isEmpty) return _progress;
    _treeName = clean.length > 32 ? clean.substring(0, 32) : clean;
    _progress = MinigameProgress(
      engineId: engineId,
      streakDays: _progress.streakDays,
      stage: _progress.stage,
      lastRecordedLocalDate: _progress.lastRecordedLocalDate,
      treeName: _treeName,
      guardShields: _guardShields,
    );
    return _progress;
  }

  MinigameProgress activateRestToday(String localDate) {
    if (localDate.isNotEmpty) {
      _restedDates.add(localDate);
    }
    return _progress;
  }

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

    _recordedDates.add(localDate);
    if (_progress.lastRecordedLocalDate == localDate) {
      return _progress;
    }

    final nextStreak = _progress.streakDays + 1;
    if (nextStreak > 0 && nextStreak % 5 == 0 && _guardShields < maxShields) {
      _guardShields++;
    }
    _progress = MinigameProgress(
      engineId: engineId,
      streakDays: nextStreak,
      stage: TreeGrowthStage.fromStreak(nextStreak),
      lastRecordedLocalDate: localDate,
      treeName: _treeName,
      guardShields: _guardShields,
    );
    return _progress;
  }

  WeeklyRecapSummary getWeeklyRecap(DateTime todayLocal) {
    var sessions = 0;
    var guarded = 0;
    for (var i = 0; i < 7; i++) {
      final d = todayLocal.subtract(Duration(days: i));
      final key =
          '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
      if (_recordedDates.contains(key)) sessions++;
      if (_restedDates.contains(key)) guarded++;
    }
    return WeeklyRecapSummary(
      sessionsCount: sessions,
      guardedDaysCount: guarded,
      streakDays: _progress.streakDays,
      stage: _progress.stage,
    );
  }

  void reset() {
    _processedKeys.clear();
    _recordedDates.clear();
    _restedDates.clear();
    _guardShields = initialShields;
    _progress = MinigameProgress(
      engineId: engineId,
      streakDays: 0,
      stage: TreeGrowthStage.seed,
      lastRecordedLocalDate: null,
      treeName: _treeName,
      guardShields: _guardShields,
    );
  }
}
