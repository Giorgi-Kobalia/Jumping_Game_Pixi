const STORAGE_KEY = "jumping_game_high_score";

export type ScoreIncrementResult = {
  isNewRecord: boolean;
  justBrokeRecord: boolean;
};

export class ScoreManager {
  private _current = 0;
  private _highScore: number;
  private _initialHighScoreForRun: number;
  private _isNewRecord = false;
  private _announcedNewRecord = false;

  constructor() {
    this._highScore = this.loadHighScore();
    this._initialHighScoreForRun = this._highScore;
  }

  private loadHighScore(): number {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = Number.parseInt(raw ?? "0", 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  private saveHighScore(value: number) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // Ignore storage errors (e.g., private browsing or restricted iframe)
    }
  }

  get current() {
    return this._current;
  }

  get highScore() {
    return this._highScore;
  }

  get isNewRecord() {
    return this._isNewRecord;
  }

  increment(): ScoreIncrementResult {
    this._current++;
    let justBrokeRecord = false;

    if (this._current > this._highScore) {
      this._highScore = this._current;
      this._isNewRecord = true;
      this.saveHighScore(this._highScore);

      if (!this._announcedNewRecord && this._initialHighScoreForRun > 0) {
        this._announcedNewRecord = true;
        justBrokeRecord = true;
      }
    }

    return {
      isNewRecord: this._isNewRecord,
      justBrokeRecord,
    };
  }

  reset() {
    this._current = 0;
    this._initialHighScoreForRun = this._highScore;
    this._isNewRecord = false;
    this._announcedNewRecord = false;
  }
}
