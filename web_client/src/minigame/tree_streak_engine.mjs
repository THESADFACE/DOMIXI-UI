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
  static MAX_SHIELDS = 3;
  static INITIAL_SHIELDS = 2;

  constructor(initialStreak = 0, treeName = 'Cây Nhỏ') {
    super();
    this._processed = new Set();
    this._recordedDates = new Set();
    this._restedDates = new Set();
    this._treeName = treeName;
    this._guardShields = TreeStreakGame.INITIAL_SHIELDS;
    this._progress = Object.freeze({
      engineId: 'tree_streak_v1',
      streakDays: initialStreak,
      stageKey: TreeStreakGame.resolveStage(initialStreak),
      lastRecordedLocalDate: null,
      treeName: this._treeName,
      guardShields: this._guardShields,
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

  get treeName() {
    return this._treeName;
  }

  get guardShields() {
    return this._guardShields;
  }

  get recordedDates() {
    return Array.from(this._recordedDates).sort();
  }

  get restedDates() {
    return Array.from(this._restedDates).sort();
  }

  isGuardedDate(localDate) {
    return this._restedDates.has(localDate);
  }

  renameTree(nextName) {
    const clean = String(nextName || '').trim().slice(0, 32);
    if (!clean) return this._progress;
    this._treeName = clean;
    this._syncProgress();
    return this._progress;
  }

  activateRestToday(localDate) {
    if (!localDate || this._restedDates.has(localDate)) return this._progress;
    this._restedDates.add(localDate);
    this._syncProgress();
    return this._progress;
  }

  onValidRecordingCompleted({ idempotencyKey, recordedAtUtc, clientTimezoneOffsetMinutes }) {
    if (this._processed.has(idempotencyKey)) return this._progress;
    this._processed.add(idempotencyKey);

    const utcMs = Date.parse(recordedAtUtc);
    const localDateObj = new Date(utcMs + clientTimezoneOffsetMinutes * 60000);
    const localDate = localDateObj.toISOString().slice(0, 10);

    this._recordedDates.add(localDate);
    if (this._progress.lastRecordedLocalDate === localDate) {
      return this._progress;
    }
    const nextStreak = this._progress.streakDays + 1;
    if (nextStreak > 0 && nextStreak % 5 === 0) {
      this._guardShields = Math.min(TreeStreakGame.MAX_SHIELDS, this._guardShields + 1);
    }
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: nextStreak,
      stageKey: TreeStreakGame.resolveStage(nextStreak),
      lastRecordedLocalDate: localDate,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
    return this._progress;
  }

  getWeeklyRecap(todayLocalDate) {
    const baseMs = Date.parse(`${todayLocalDate}T00:00:00.000Z`);
    let sessionsCount = 0;
    let guardedDaysCount = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(baseMs - i * 86400000).toISOString().slice(0, 10);
      if (this._recordedDates.has(d)) sessionsCount++;
      if (this._restedDates.has(d)) guardedDaysCount++;
    }
    return Object.freeze({
      sessionsCount,
      guardedDaysCount,
      streakDays: this._progress.streakDays,
      stageKey: this._progress.stageKey,
    });
  }

  reset() {
    this._processed.clear();
    this._recordedDates.clear();
    this._restedDates.clear();
    this._guardShields = TreeStreakGame.INITIAL_SHIELDS;
    this._progress = Object.freeze({
      engineId: this.engineId,
      streakDays: 0,
      stageKey: 'seed',
      lastRecordedLocalDate: null,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
    return this._progress;
  }

  _syncProgress() {
    this._progress = Object.freeze({
      ...this._progress,
      treeName: this._treeName,
      guardShields: this._guardShields,
    });
  }
}

export class MinigameRegistry {
  constructor() {
    this._engines = new Map();
  }

  register(engine) {
    this._engines.set(engine.engineId, engine);
  }

  get all() {
    return Array.from(this._engines.values());
  }
}
