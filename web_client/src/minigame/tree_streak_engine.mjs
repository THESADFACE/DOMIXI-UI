export const TREE_STAGES = Object.freeze([
  { key: 'seed', minStreak: 0 },
  { key: 'sprout', minStreak: 2 },
  { key: 'sapling', minStreak: 4 },
  { key: 'mature', minStreak: 7 },
  { key: 'blooming', minStreak: 14 },
]);

export class MinigameEngine {
  get engineId() {
    throw new Error('Abstract getter engineId must be implemented');
  }

  onValidRecordingCompleted(_event) {
    throw new Error('Abstract method onValidRecordingCompleted() must be implemented');
  }
}

export class TreeStreakGame extends MinigameEngine {
  constructor(initialStreak = 0) {
    super();
    this._processed = new Set();
    this._progress = Object.freeze({
      engineId: 'tree_streak_v1',
      streakDays: initialStreak,
      stageKey: TreeStreakGame.resolveStage(initialStreak),
      lastRecordedLocalDate: null,
    });
  }

  static resolveStage(streakDays) {
    let stage = 'seed';
    for (const s of TREE_STAGES) {
      if (streakDays >= s.minStreak) stage = s.key;
    }
    return stage;
  }

  get engineId() {
    return 'tree_streak_v1';
  }

  get progress() {
    return this._progress;
  }

  onValidRecordingCompleted({ idempotencyKey, recordedAtUtc, clientTimezoneOffsetMinutes }) {
    if (this._processed.has(idempotencyKey)) return this._progress;
    this._processed.add(idempotencyKey);

    const utcMs = Date.parse(recordedAtUtc);
    const localDateObj = new Date(utcMs + clientTimezoneOffsetMinutes * 60000);
    const localDate = localDateObj.toISOString().slice(0, 10);

    if (this._progress.lastRecordedLocalDate === localDate) {
      return this._progress;
    }
    const nextStreak = this._progress.streakDays + 1;
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: nextStreak,
      stageKey: TreeStreakGame.resolveStage(nextStreak),
      lastRecordedLocalDate: localDate,
    });
    return this._progress;
  }
}

export class MinigameRegistry {
  constructor() {
    this._engines = new Map();
  }

  register(engine) {
    this._engines.set(engine.engineId, engine);
  }

  get(engineId) {
    return this._engines.get(engineId) ?? null;
  }

  get all() {
    return Array.from(this._engines.values());
  }
}
