import {
  ActiveBuffs,
  FRUIT_SPECS,
  FruitKind,
  GameMode,
  MODE_CONFIGS,
  RunSummary,
} from './types';

export interface SliceEvaluation {
  pointsAdded: number;
  isCritical: boolean;
  blitzCount: number; // >= 3 when a blitz combo completes or upgrades
  blitzBonus: number;
  triggeredSlowMo: boolean;
  hitstopSec: number;
  bananaActivated?: 'freeze' | 'double' | 'frenzy';
}

interface PointerComboWindow {
  count: number;
  lastHitAt: number;
  xSum: number;
  ySum: number;
}

export interface CompletedBlitz {
  count: number;
  bonusPoints: number;
  avgX: number;
  avgY: number;
  blitzStreak: number;
}

const COMBO_WINDOW_SEC = 0.24;

export class ComboEngine {
  private mode: GameMode = 'classic';
  private score = 0;
  private lives = 3;
  private maxLives = 3;
  private timeRemaining = 90;
  private durationPlayed = 0;
  private fruitsSliced = 0;
  private criticalHits = 0;
  private maxCombo = 0;
  private blitzCount = 0;
  private blitzStreak = 0;
  private pomegranateMaxHits = 0;

  private freezeRemaining = 0;
  private doubleRemaining = 0;
  private frenzyRemaining = 0;
  private pomegranateRemaining = 0;
  private pomegranateHits = 0;
  private hitstopRemaining = 0;

  private pointerWindows = new Map<number, PointerComboWindow>();

  public reset(mode: GameMode): void {
    const cfg = MODE_CONFIGS[mode];
    this.mode = mode;
    this.score = 0;
    this.maxLives = cfg.maxLives ?? 0;
    this.lives = cfg.maxLives ?? 0;
    this.timeRemaining = cfg.durationSec ?? 0;
    this.durationPlayed = 0;
    this.fruitsSliced = 0;
    this.criticalHits = 0;
    this.maxCombo = 0;
    this.blitzCount = 0;
    this.blitzStreak = 0;
    this.pomegranateMaxHits = 0;

    this.freezeRemaining = 0;
    this.doubleRemaining = 0;
    this.frenzyRemaining = 0;
    this.pomegranateRemaining = 0;
    this.pomegranateHits = 0;
    this.hitstopRemaining = 0;
    this.pointerWindows.clear();
  }

  public getScore(): number {
    return this.score;
  }

  public getLives(): number {
    return this.lives;
  }

  public getMaxLives(): number {
    return this.maxLives;
  }

  public getTimeRemaining(): number {
    return this.timeRemaining;
  }

  public getFruitsSliced(): number {
    return this.fruitsSliced;
  }

  public getCriticalHits(): number {
    return this.criticalHits;
  }

  public getMaxCombo(): number {
    return this.maxCombo;
  }

  public getBlitzStreak(): number {
    return this.blitzStreak;
  }

  public getHitstopRemaining(): number {
    return this.hitstopRemaining;
  }

  public getBuffs(): ActiveBuffs {
    return {
      freezeRemaining: this.freezeRemaining,
      doubleRemaining: this.doubleRemaining,
      frenzyRemaining: this.frenzyRemaining,
      pomegranateRemaining: this.pomegranateRemaining,
      pomegranateHits: this.pomegranateHits,
    };
  }

  /**
   * Returns current physics time scale accounting for Golden Pomegranate Slow-Mo (0.2x)
   * and Arcade Freeze Banana (0.42x).
   */
  public getTimeScale(): number {
    if (this.hitstopRemaining > 0) return 0;
    if (this.pomegranateRemaining > 0) return 0.2;
    if (this.freezeRemaining > 0) return 0.42;
    return 1.0;
  }

  /**
   * Tick real-time timers (`realDt`) and flush completed swipe combo windows.
   * Returns completed blitz combos and whether the timed game mode finished.
   */
  public tick(realDt: number): {
    completedBlitzes: CompletedBlitz[];
    pomegranateExploded: { hits: number; bonus: number } | null;
    timeUp: boolean;
  } {
    const completedBlitzes: CompletedBlitz[] = [];
    let pomegranateExploded: { hits: number; bonus: number } | null = null;

    if (realDt <= 0) {
      return { completedBlitzes, pomegranateExploded, timeUp: false };
    }

    this.durationPlayed += realDt;

    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - realDt);
    }

    // Buff timers tick in real time
    if (this.freezeRemaining > 0) {
      this.freezeRemaining = Math.max(0, this.freezeRemaining - realDt);
    }
    if (this.doubleRemaining > 0) {
      this.doubleRemaining = Math.max(0, this.doubleRemaining - realDt);
    }
    if (this.frenzyRemaining > 0) {
      this.frenzyRemaining = Math.max(0, this.frenzyRemaining - realDt);
    }

    // Golden Pomegranate multi-slice countdown
    if (this.pomegranateRemaining > 0) {
      this.pomegranateRemaining = Math.max(0, this.pomegranateRemaining - realDt);
      if (this.pomegranateRemaining === 0) {
        const multiplier = this.doubleRemaining > 0 ? 2 : 1;
        const bonus = (this.pomegranateHits * 3 + 15) * multiplier;
        this.score += bonus;
        this.pomegranateMaxHits = Math.max(this.pomegranateMaxHits, this.pomegranateHits);
        pomegranateExploded = { hits: this.pomegranateHits, bonus };
        this.pomegranateHits = 0;
      }
    }

    // Flush expired pointer combo windows
    for (const [pointerId, win] of this.pointerWindows.entries()) {
      if (this.durationPlayed - win.lastHitAt >= COMBO_WINDOW_SEC) {
        if (win.count >= 3) {
          this.blitzCount += 1;
          this.blitzStreak += 1;
          this.maxCombo = Math.max(this.maxCombo, win.count);
          const multiplier = this.doubleRemaining > 0 ? 2 : 1;
          const streakExtra = Math.min(this.blitzStreak, 5) * 2;
          const bonusPoints = (win.count * 2 + streakExtra) * multiplier;
          this.score += bonusPoints;
          completedBlitzes.push({
            count: win.count,
            bonusPoints,
            avgX: win.xSum / win.count,
            avgY: win.ySum / win.count,
            blitzStreak: this.blitzStreak,
          });
        } else {
          this.blitzStreak = 0;
        }
        this.pointerWindows.delete(pointerId);
      }
    }

    // Timed mode clock (Freeze banana pauses the countdown in Arcade!)
    const cfg = MODE_CONFIGS[this.mode];
    let timeUp = false;
    if (cfg.durationSec !== null && this.freezeRemaining <= 0 && this.pomegranateRemaining <= 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - realDt);
      if (this.timeRemaining === 0) {
        timeUp = true;
      }
    }

    return { completedBlitzes, pomegranateExploded, timeUp };
  }

  /**
   * Register a normal fruit or Arcade banana slice.
   */
  public registerFruitSlice(params: {
    kind: FruitKind;
    pointerId: number;
    centerRatio: number;
    swipeSpeed: number;
    worldX: number;
    worldY: number;
    rng?: () => number;
  }): SliceEvaluation {
    const spec = FRUIT_SPECS[params.kind];
    const rng = params.rng ?? Math.random;
    const multiplier = this.doubleRemaining > 0 ? 2 : 1;

    // Critical Hit: guaranteed on dead-center rapid slice or 9% fortune
    const isCritical =
      !spec.isBanana &&
      ((params.centerRatio < 0.24 && params.swipeSpeed > 18) || rng() < 0.09);

    const basePts = spec.points;
    const critPts = isCritical ? 10 : 0;
    const pointsAdded = (basePts + critPts) * multiplier;

    this.score += pointsAdded;
    this.fruitsSliced += 1;
    if (isCritical) {
      this.criticalHits += 1;
    }

    let bananaActivated: 'freeze' | 'double' | 'frenzy' | undefined;
    if (spec.bananaEffect === 'freeze') {
      this.freezeRemaining = 6.0;
      bananaActivated = 'freeze';
    } else if (spec.bananaEffect === 'double') {
      this.doubleRemaining = 8.0;
      bananaActivated = 'double';
    } else if (spec.bananaEffect === 'frenzy') {
      this.frenzyRemaining = 6.0;
      bananaActivated = 'frenzy';
    }

    // Track per-pointer blitz window
    const existing = this.pointerWindows.get(params.pointerId);
    if (existing && this.durationPlayed - existing.lastHitAt < COMBO_WINDOW_SEC) {
      existing.count += 1;
      existing.lastHitAt = this.durationPlayed;
      existing.xSum += params.worldX;
      existing.ySum += params.worldY;
    } else {
      this.pointerWindows.set(params.pointerId, {
        count: 1,
        lastHitAt: this.durationPlayed,
        xSum: params.worldX,
        ySum: params.worldY,
      });
    }

    const currentWinCount = this.pointerWindows.get(params.pointerId)?.count ?? 1;
    if (currentWinCount > this.maxCombo) {
      this.maxCombo = currentWinCount;
    }

    const hitstopSec = isCritical ? 0.045 : currentWinCount >= 3 ? 0.032 : 0;
    if (hitstopSec > 0) {
      this.hitstopRemaining = Math.max(this.hitstopRemaining, hitstopSec);
    }

    return {
      pointsAdded,
      isCritical,
      blitzCount: currentWinCount >= 3 ? currentWinCount : 0,
      blitzBonus: 0,
      triggeredSlowMo: false,
      hitstopSec,
      bananaActivated,
    };
  }

  /**
   * Register a hit on the Golden Pomegranate (first hit triggers 2.0s Slow-Mo 0.2x).
   */
  public registerPomegranateSlice(): {
    hits: number;
    pointsAdded: number;
    startedSlowMo: boolean;
  } {
    const startedSlowMo = this.pomegranateRemaining <= 0;
    if (startedSlowMo) {
      this.pomegranateRemaining = 2.0;
      this.pomegranateHits = 0;
    }

    this.pomegranateHits += 1;
    this.pomegranateMaxHits = Math.max(this.pomegranateMaxHits, this.pomegranateHits);
    const multiplier = this.doubleRemaining > 0 ? 2 : 1;
    const pointsAdded = (2 + Math.min(this.pomegranateHits, 12)) * multiplier;
    this.score += pointsAdded;
    this.fruitsSliced += 1;

    return {
      hits: this.pomegranateHits,
      pointsAdded,
      startedSlowMo,
    };
  }

  /**
   * Handle slicing a Bomb:
   * - Classic: instant game over (`ended = true`)
   * - Arcade: -10 points, cancels active buffs, resets blitz streak (`ended = false`)
   */
  public registerBombSlice(): { ended: boolean; penalty: number } {
    this.hitstopRemaining = 0.075;
    this.blitzStreak = 0;
    if (this.mode === 'classic') {
      this.lives = 0;
      return { ended: true, penalty: 0 };
    }
    const penalty = Math.min(this.score, 10);
    this.score = Math.max(0, this.score - 10);
    this.doubleRemaining = 0;
    this.frenzyRemaining = 0;
    return { ended: false, penalty };
  }

  /**
   * Handle missing a whole fruit in Classic mode.
   * Returns true if lives hit 0.
   */
  public registerMissedFruit(): boolean {
    if (this.mode !== 'classic') return false;
    this.lives = Math.max(0, this.lives - 1);
    this.blitzStreak = 0;
    return this.lives === 0;
  }

  public buildSummary(
    bestScoreBefore: number,
    endReason: 'bomb' | 'lives' | 'time',
  ): RunSummary {
    const isNewRecord = this.score > bestScoreBefore && this.score > 0;
    const bestScore = Math.max(bestScoreBefore, this.score);
    return {
      mode: this.mode,
      score: this.score,
      bestScore,
      isNewRecord,
      fruitsSliced: this.fruitsSliced,
      maxCombo: this.maxCombo,
      blitzCount: this.blitzCount,
      criticalHits: this.criticalHits,
      pomegranateMaxHits: this.pomegranateMaxHits,
      durationPlayed: Math.round(this.durationPlayed),
      endReason,
      rankTitleVi: getMasteryRankTitle(this.score),
    };
  }
}

export function getMasteryRankTitle(score: number): string {
  if (score >= 450) return 'Vô Song Kiếm Đế';
  if (score >= 280) return 'Kiếm Thánh Võ Đường';
  if (score >= 160) return 'Nhất Đao Tông Sư';
  if (score >= 80) return 'Kiếm Sĩ Tinh Anh';
  if (score >= 30) return 'Môn Sinh Nhập Đạo';
  return 'Tân Thủ Khai Kiếm';
}
