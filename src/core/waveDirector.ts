import {
  ARCADE_BANANAS,
  FruitKind,
  GameMode,
  MODE_CONFIGS,
  REGULAR_FRUITS,
} from './types';
import { clamp, LaunchOptions } from './fruitPhysics';

export type WavePattern =
  | 'opening_pair'
  | 'cross_volley'
  | 'combo_cluster'
  | 'fountain_arc'
  | 'pomegranate_event'
  | 'arcade_banana_wave';

export interface ScheduledSpawn {
  delaySec: number;
  options: Omit<LaunchOptions, 'id' | 'visibleHalfWidth' | 'spawnTime'>;
}

export interface WavePlan {
  pattern: WavePattern;
  spawns: ScheduledSpawn[];
  nextWaveDelay: number;
}

export class WaveDirector {
  private mode: GameMode = 'classic';
  private elapsedSec = 0;
  private waveIndex = 0;
  private timeToNextWave = 0.75;
  private pendingSpawns: Array<{ fireAt: number; options: ScheduledSpawn['options'] }> = [];
  private frenzySpawnCooldown = 0;
  private pomegranateCooldown = 18;
  private bananaCooldown = 10;

  public reset(mode: GameMode): void {
    this.mode = mode;
    this.elapsedSec = 0;
    this.waveIndex = 0;
    this.timeToNextWave = 0.55;
    this.pendingSpawns = [];
    this.frenzySpawnCooldown = 0;
    this.pomegranateCooldown = mode === 'arcade' ? 24 : 20;
    this.bananaCooldown = 9;
  }

  public getWaveIndex(): number {
    return this.waveIndex;
  }

  /**
   * Advance director by `simDt` and return all launch blueprints ready to spawn now.
   */
  public update(
    simDt: number,
    options: {
      visibleHalfWidth: number;
      frenzyActive: boolean;
      pomegranateActive: boolean;
      rng?: () => number;
    },
  ): Array<Omit<LaunchOptions, 'id'>> {
    const rng = options.rng ?? Math.random;
    const ready: Array<Omit<LaunchOptions, 'id'>> = [];

    if (simDt <= 0) return ready;

    this.elapsedSec += simDt;
    this.pomegranateCooldown -= simDt;
    this.bananaCooldown -= simDt;

    // Pause normal wave scheduling while player is mid-Golden-Pomegranate frenzy
    if (!options.pomegranateActive) {
      this.timeToNextWave -= simDt;
      if (this.timeToNextWave <= 0) {
        const plan = this.buildNextWave(options.visibleHalfWidth, rng);
        for (const item of plan.spawns) {
          this.pendingSpawns.push({
            fireAt: this.elapsedSec + item.delaySec,
            options: item.options,
          });
        }
        this.timeToNextWave = plan.nextWaveDelay;
        this.waveIndex += 1;
      }
    }

    // Arcade Frenzy Banana: continuous side-cannon Fruit Rain!
    if (options.frenzyActive && !options.pomegranateActive) {
      this.frenzySpawnCooldown -= simDt;
      if (this.frenzySpawnCooldown <= 0) {
        const side: 'left' | 'right' = rng() < 0.5 ? 'left' : 'right';
        ready.push({
          kind: this.pickRegularFruit(rng),
          sideCannon: side,
          visibleHalfWidth: options.visibleHalfWidth,
          spawnTime: this.elapsedSec,
        });
        this.frenzySpawnCooldown = 0.24 + rng() * 0.12;
      }
    }

    // Drain due scheduled spawns
    if (this.pendingSpawns.length > 0) {
      const stillPending: typeof this.pendingSpawns = [];
      for (const entry of this.pendingSpawns) {
        if (entry.fireAt <= this.elapsedSec) {
          ready.push({
            ...entry.options,
            visibleHalfWidth: options.visibleHalfWidth,
            spawnTime: this.elapsedSec,
          });
        } else {
          stillPending.push(entry);
        }
      }
      this.pendingSpawns = stillPending;
    }

    return ready;
  }

  public buildNextWave(visibleHalfWidth: number, rng: () => number = Math.random): WavePlan {
    const modeCfg = MODE_CONFIGS[this.mode];
    const difficulty = clamp(this.elapsedSec / 65, 0, 1); // Smooth ramp over 65s
    const halfSpan = clamp(visibleHalfWidth * 0.72, 2.2, 5.2);

    // Friendly opening waves in the first 8 seconds showcasing iconic sculpted fruits
    if (this.waveIndex === 0) {
      return {
        pattern: 'opening_pair',
        spawns: [
          {
            delaySec: 0,
            options: { kind: 'watermelon', spawnX: -halfSpan * 0.45, targetX: -halfSpan * 0.1, apexY: 2.8 },
          },
          {
            delaySec: 0.22,
            options: { kind: 'pineapple', spawnX: halfSpan * 0.45, targetX: halfSpan * 0.12, apexY: 3.0 },
          },
        ],
        nextWaveDelay: 2.2,
      };
    }

    if (this.waveIndex === 1) {
      return {
        pattern: 'combo_cluster',
        spawns: [
          { delaySec: 0, options: { kind: 'starfruit', spawnX: -halfSpan * 0.5, targetX: -halfSpan * 0.32, apexY: 2.65 } },
          { delaySec: 0.08, options: { kind: 'avocado', spawnX: 0, targetX: 0, apexY: 3.1 } },
          { delaySec: 0.16, options: { kind: 'dragonfruit', spawnX: halfSpan * 0.5, targetX: halfSpan * 0.32, apexY: 2.75 } },
        ],
        nextWaveDelay: 2.35,
      };
    }

    // Golden Pomegranate centerpiece event!
    if (this.pomegranateCooldown <= 0 && rng() < 0.55) {
      this.pomegranateCooldown = 24 + rng() * 14;
      return {
        pattern: 'pomegranate_event',
        spawns: [
          {
            delaySec: 0.15,
            options: {
              kind: 'pomegranate',
              spawnX: (rng() - 0.5) * halfSpan * 0.5,
              targetX: 0,
              apexY: 2.7,
              spawnZ: 0.1,
            },
          },
        ],
        nextWaveDelay: 3.2,
      };
    }

    // Arcade special banana wave
    if (modeCfg.hasBananas && this.bananaCooldown <= 0) {
      this.bananaCooldown = 11 + rng() * 6;
      const bananaKind = ARCADE_BANANAS[Math.floor(rng() * ARCADE_BANANAS.length)];
      const count = 3 + Math.floor(rng() * 2);
      const spawns: ScheduledSpawn[] = [
        {
          delaySec: 0.05,
          options: {
            kind: bananaKind,
            spawnX: (rng() - 0.5) * halfSpan * 0.9,
            targetX: (rng() - 0.5) * halfSpan * 0.4,
            apexY: 3.2,
          },
        },
      ];
      for (let i = 0; i < count; i++) {
        spawns.push({
          delaySec: 0.14 * (i + 1),
          options: {
            kind: this.pickRegularFruit(rng),
            spawnX: (rng() * 2 - 1) * halfSpan,
            targetX: (rng() * 2 - 1) * halfSpan * 0.7,
            apexY: 2.2 + rng() * 1.9,
          },
        });
      }
      return {
        pattern: 'arcade_banana_wave',
        spawns,
        nextWaveDelay: 2.4 - difficulty * 0.55,
      };
    }

    // Select among 3 rhythmic core patterns
    const roll = rng();
    const pattern: WavePattern =
      roll < 0.36 ? 'combo_cluster' : roll < 0.7 ? 'cross_volley' : 'fountain_arc';

    const baseCount = this.mode === 'zen' ? 4 : 3;
    const extraCount = Math.floor(difficulty * 3.2 + rng() * 1.8);
    const fruitCount = clamp(baseCount + extraCount, 3, 7);

    // Bomb count scales safely (0 in Zen, 0-2 in Classic/Arcade)
    let bombCount = 0;
    if (modeCfg.hasBombs && this.elapsedSec > 5) {
      const bombChance = this.mode === 'classic' ? 0.32 + difficulty * 0.34 : 0.24 + difficulty * 0.25;
      if (rng() < bombChance) {
        bombCount = difficulty > 0.58 && rng() < 0.35 ? 2 : 1;
      }
    }

    const spawns: ScheduledSpawn[] = [];

    if (pattern === 'combo_cluster') {
      // Aligned wave ideal for 3-6x single-swipe Blitz combos
      const dir = rng() < 0.5 ? 1 : -1;
      const baseApex = 2.4 + rng() * 1.3;
      for (let i = 0; i < fruitCount; i++) {
        const frac = fruitCount === 1 ? 0 : i / (fruitCount - 1) - 0.5;
        spawns.push({
          delaySec: i * 0.075,
          options: {
            kind: this.pickRegularFruit(rng),
            spawnX: frac * halfSpan * 1.45 * dir,
            targetX: frac * halfSpan * 1.15 * dir,
            apexY: baseApex + Math.sin(i * 0.9) * 0.35,
          },
        });
      }
    } else if (pattern === 'cross_volley') {
      // Opposing left-right criss-cross arcs
      for (let i = 0; i < fruitCount; i++) {
        const fromLeft = i % 2 === 0;
        spawns.push({
          delaySec: i * 0.16,
          options: {
            kind: this.pickRegularFruit(rng),
            spawnX: (fromLeft ? -1 : 1) * (halfSpan * (0.65 + rng() * 0.3)),
            targetX: (fromLeft ? 1 : -1) * (halfSpan * (0.2 + rng() * 0.45)),
            apexY: 2.3 + rng() * 1.8,
          },
        });
      }
    } else {
      // Center fountain fan burst
      for (let i = 0; i < fruitCount; i++) {
        const spread = fruitCount === 1 ? 0 : (i / (fruitCount - 1) - 0.5) * 2;
        spawns.push({
          delaySec: rng() * 0.14,
          options: {
            kind: this.pickRegularFruit(rng),
            spawnX: spread * halfSpan * 0.35,
            targetX: spread * halfSpan * 0.85,
            apexY: 2.7 + (1 - Math.abs(spread)) * 1.3 + rng() * 0.4,
          },
        });
      }
    }

    // Mix warning bombs with fair spatial separation from the cluster center
    for (let b = 0; b < bombCount; b++) {
      const side = b % 2 === 0 ? (rng() < 0.5 ? -1 : 1) : -1;
      spawns.push({
        delaySec: 0.15 + rng() * 0.35,
        options: {
          kind: 'bomb',
          spawnX: side * halfSpan * (0.45 + rng() * 0.4),
          targetX: -side * halfSpan * (0.15 + rng() * 0.35),
          apexY: 2.2 + rng() * 1.6,
          spawnZ: 0.15,
        },
      });
    }

    const nextWaveDelay = clamp(2.55 - difficulty * 0.92 + (rng() - 0.5) * 0.3, 1.35, 2.75);
    return { pattern, spawns, nextWaveDelay };
  }

  private pickRegularFruit(rng: () => number): FruitKind {
    return REGULAR_FRUITS[Math.floor(rng() * REGULAR_FRUITS.length)];
  }
}
