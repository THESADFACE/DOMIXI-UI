/// Tree growth stages for DOMIXI's streak minigame (`REQ-GAME-01`).
enum TreeGrowthStage {
  seed('seed', 0),
  sprout('sprout', 2),
  sapling('sapling', 4),
  mature('mature', 7),
  blooming('blooming', 14);

  const TreeGrowthStage(this.key, this.minStreakDays);
  final String key;
  final int minStreakDays;

  static TreeGrowthStage fromStreak(int streakDays) {
    var current = TreeGrowthStage.seed;
    for (final stage in TreeGrowthStage.values) {
      if (streakDays >= stage.minStreakDays) {
        current = stage;
      }
    }
    return current;
  }
}

final class MinigameProgress {
  const MinigameProgress({
    required this.engineId,
    required this.streakDays,
    required this.stage,
    required this.lastRecordedLocalDate,
  });

  final String engineId;
  final int streakDays;
  final TreeGrowthStage stage;
  final String? lastRecordedLocalDate;
}

/// Mandatory Rule #3 abstract interface for gamification extensibility (OCP).
abstract interface class MinigameEngine {
  String get engineId;
  MinigameProgress get progress;

  MinigameProgress onValidRecordingCompleted({
    required String idempotencyKey,
    required DateTime recordedAtUtc,
    required int clientTimezoneOffsetMinutes,
  });
}

/// Registry enabling plug-and-play minigames without altering voice capture core.
final class MinigameRegistry {
  final Map<String, MinigameEngine> _engines = <String, MinigameEngine>{};

  void register(MinigameEngine engine) {
    _engines[engine.engineId] = engine;
  }

  MinigameEngine? findById(String id) => _engines[id];

  List<MinigameEngine> get all => List<MinigameEngine>.unmodifiable(_engines.values);
}
