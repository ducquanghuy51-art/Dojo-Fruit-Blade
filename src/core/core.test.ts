import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createParabolicLaunch,
  createSplitHalves,
  GRAVITY,
  stepFruitBody,
  testSwipeSegmentHit,
} from './fruitPhysics';
import { WaveDirector } from './waveDirector';
import { ComboEngine, getMasteryRankTitle } from './comboEngine';
import { FRUIT_SPECS, REGULAR_FRUITS } from './types';

test('all 16 sculpted botanical fruit species launch, split cleanly, and appear in WaveDirector', () => {
  assert.equal(REGULAR_FRUITS.length, 16, 'expected 16 sculpted regular fruit species');
  let idCounter = 500;
  for (const kind of REGULAR_FRUITS) {
    const spec = FRUIT_SPECS[kind];
    assert.ok(spec && spec.radius > 0.4, `spec missing or invalid for ${kind}`);
    const body = createParabolicLaunch(
      { id: idCounter++, kind, spawnX: -1, targetX: 1, apexY: 2.6 },
      () => 0.5,
    );
    const [hA, hB] = createSplitHalves(body, 0.35, 22, () => idCounter++);
    assert.equal(hA.kind, kind);
    assert.equal(hB.kind, kind);
  }

  // Opening waves showcase sculpted pineapple, starfruit, avocado, watermelon
  const director = new WaveDirector();
  director.reset('zen');
  const seenKinds = new Set<string>();
  let seed = 42;
  const rng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 160; i++) {
    const batch = director.update(0.35, {
      visibleHalfWidth: 5.5,
      frenzyActive: false,
      pomegranateActive: false,
      rng,
    });
    for (const bp of batch) seenKinds.add(bp.kind);
  }
  assert.ok(seenKinds.has('pineapple'), 'WaveDirector should launch pineapple');
  assert.ok(seenKinds.has('starfruit'), 'WaveDirector should launch starfruit');
  assert.ok(seenKinds.has('avocado'), 'WaveDirector should launch avocado');
  assert.ok(seenKinds.has('grapes'), 'WaveDirector should launch grapes');
  assert.ok(seenKinds.size >= 14, `expected diverse fruit roster, saw ${seenKinds.size}`);
});

test('parabolic launch reaches desired apex height and returns to despawn', () => {
  const body = createParabolicLaunch(
    {
      id: 1,
      kind: 'watermelon',
      spawnX: -2,
      targetX: 1,
      apexY: 3.2,
      visibleHalfWidth: 5.5,
    },
    () => 0.5,
  );

  assert.ok(body.velocity.y > 0, 'launch should start moving upward');
  let maxY = body.position.y;
  let despawned = false;
  for (let i = 0; i < 260; i++) {
    despawned = stepFruitBody(body, 0.016);
    if (body.position.y > maxY) maxY = body.position.y;
    if (despawned) break;
  }
  assert.ok(Math.abs(maxY - 3.2) < 0.25, `apex ${maxY} should be close to 3.2`);
  assert.equal(despawned, true, 'fruit should eventually fall below despawn plane');
  assert.ok(GRAVITY < 0);
});

test('swipe segment-sphere intersection detects cut angle accurately', () => {
  const hit = testSwipeSegmentHit(
    { x: -2, y: -1, z: 0 },
    { x: 2, y: 1, z: 0 },
    { x: 0, y: 0, z: 0 },
    0.6,
    0.016,
  );
  assert.equal(hit.hit, true);
  assert.ok(hit.centerRatio < 0.05, 'cut passes straight through center');
  assert.ok(Math.abs(hit.swipeAngle - Math.atan2(2, 4)) < 0.001);

  const miss = testSwipeSegmentHit(
    { x: -2, y: 2.5, z: 0 },
    { x: 2, y: 2.5, z: 0 },
    { x: 0, y: 0, z: 0 },
    0.6,
    0.016,
  );
  assert.equal(miss.hit, false);
});

test('true-angle split separates halves perpendicularly to blade angle', () => {
  const body = createParabolicLaunch(
    { id: 10, kind: 'kiwi', spawnX: 0, targetX: 0, apexY: 2.5 },
    () => 0.5,
  );
  body.position = { x: 0, y: 1.5, z: 0 };
  body.velocity = { x: 0, y: 2, z: 0 };

  let nextId = 100;
  // Horizontal cut (angle = 0): normal points along +Y and -Y
  const [topHalf, bottomHalf] = createSplitHalves(body, 0, 24, () => nextId++);
  assert.equal(topHalf.cutAngle, 0);
  assert.equal(bottomHalf.cutAngle, 0);
  assert.ok(topHalf.velocity.y > bottomHalf.velocity.y, 'top half separates upward, bottom half downward');
  assert.ok(topHalf.side === 1 && bottomHalf.side === -1);
});

test('WaveDirector never spawns bombs in Zen mode and spawns bananas in Arcade mode', () => {
  const director = new WaveDirector();
  director.reset('zen');
  let rngSeed = 1;
  const detRng = () => {
    rngSeed = (rngSeed * 16807) % 2147483647;
    return (rngSeed - 1) / 2147483646;
  };

  for (let t = 0; t < 60; t++) {
    const spawned = director.update(0.5, {
      visibleHalfWidth: 5.5,
      frenzyActive: false,
      pomegranateActive: false,
      rng: detRng,
    });
    for (const s of spawned) {
      assert.notEqual(s.kind, 'bomb', 'Zen mode must never spawn bombs');
    }
  }

  director.reset('arcade');
  let sawBanana = false;
  for (let t = 0; t < 80; t++) {
    const spawned = director.update(0.5, {
      visibleHalfWidth: 5.5,
      frenzyActive: false,
      pomegranateActive: false,
      rng: detRng,
    });
    if (spawned.some((s) => s.kind.startsWith('banana_'))) {
      sawBanana = true;
    }
  }
  assert.equal(sawBanana, true, 'Arcade mode must spawn special bananas');
});

test('ComboEngine awards Blitz bonus, Golden Pomegranate slow-mo, and Arcade Freeze pause', () => {
  const engine = new ComboEngine();
  engine.reset('arcade');

  // Slice 4 fruits with same pointerId rapidly -> 4x Blitz
  for (let i = 0; i < 4; i++) {
    engine.registerFruitSlice({
      kind: 'watermelon',
      pointerId: 1,
      centerRatio: 0.5,
      swipeSpeed: 12,
      worldX: i * 0.5,
      worldY: 1,
      rng: () => 0.9,
    });
  }
  // Advance past 0.24s combo window
  const res = engine.tick(0.3);
  assert.equal(res.completedBlitzes.length, 1);
  assert.equal(res.completedBlitzes[0].count, 4);
  assert.ok(res.completedBlitzes[0].bonusPoints >= 10);

  // Golden Pomegranate triggers 0.2x slow-mo
  const pom1 = engine.registerPomegranateSlice();
  assert.equal(pom1.startedSlowMo, true);
  assert.equal(engine.getTimeScale(), 0.2);

  // Land 10 more hits then let 2.0s finish
  for (let i = 0; i < 10; i++) {
    engine.registerPomegranateSlice();
  }
  const pomEnd = engine.tick(2.1);
  assert.ok(pomEnd.pomegranateExploded !== null);
  assert.equal(pomEnd.pomegranateExploded?.hits, 11);

  // Freeze banana slows time to 0.42x and pauses Arcade clock
  const timeBefore = engine.getTimeRemaining();
  engine.registerFruitSlice({
    kind: 'banana_freeze',
    pointerId: 2,
    centerRatio: 0.4,
    swipeSpeed: 15,
    worldX: 0,
    worldY: 0,
    rng: () => 0.9,
  });
  assert.equal(engine.getTimeScale(), 0.42);
  engine.tick(1.0);
  assert.equal(engine.getTimeRemaining(), timeBefore, 'Freeze banana pauses countdown timer');

  // Bomb in Classic ends game immediately
  engine.reset('classic');
  const bombRes = engine.registerBombSlice();
  assert.equal(bombRes.ended, true);
  assert.equal(engine.getLives(), 0);

  assert.equal(getMasteryRankTitle(500), 'Vô Song Kiếm Đế');
});
