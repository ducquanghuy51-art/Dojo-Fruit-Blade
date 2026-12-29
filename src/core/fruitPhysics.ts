import {
  ActiveFruitBody,
  FRUIT_SPECS,
  FruitKind,
  SplitHalfBody,
  Vec3,
} from './types';

export const GRAVITY = -14.8;
export const LAUNCH_Y = -5.7;
export const DESPAWN_Y = -7.0;

export interface LaunchOptions {
  id: number;
  kind: FruitKind;
  spawnX?: number;
  targetX?: number;
  apexY?: number;
  spawnZ?: number;
  visibleHalfWidth?: number;
  spawnTime?: number;
  sideCannon?: 'left' | 'right';
}

export interface SwipeHitResult {
  hit: boolean;
  t: number;
  distance: number;
  centerRatio: number; // 0 = dead center, 1 = edge
  swipeAngle: number;
  swipeSpeed: number;
  hitPoint: Vec3;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Compute physically accurate initial velocities for a 3D parabolic throw
 * that reaches `apexY` and crosses `targetX` at apex, staying strictly
 * inside the camera's visible horizontal span on both mobile portrait and desktop.
 */
export function createParabolicLaunch(
  opts: LaunchOptions,
  rng: () => number = Math.random,
): ActiveFruitBody {
  const spec = FRUIT_SPECS[opts.kind];
  const halfW = clamp(opts.visibleHalfWidth ?? 5.8, 2.7, 7.2);
  const safeSpan = halfW * 0.78;

  if (opts.sideCannon) {
    const dir = opts.sideCannon === 'left' ? 1 : -1;
    const startX = -dir * (halfW + 0.6);
    const startY = -1.2 + rng() * 2.6;
    const vx = dir * (6.2 + rng() * 3.4);
    const vy = 6.2 + rng() * 3.2;
    const vz = (rng() - 0.5) * 0.4;
    return {
      id: opts.id,
      kind: opts.kind,
      position: { x: startX, y: startY, z: opts.spawnZ ?? (rng() - 0.5) * 0.6 },
      velocity: { x: vx, y: vy, z: vz },
      rotation: {
        x: rng() * Math.PI * 2,
        y: rng() * Math.PI * 2,
        z: rng() * Math.PI * 2,
      },
      angularVelocity: {
        x: (rng() - 0.5) * 5.2,
        y: (rng() - 0.5) * 5.2,
        z: (rng() - 0.5) * 4.5,
      },
      radius: spec.radius,
      sliced: false,
      spawnTime: opts.spawnTime ?? 0,
      age: 0,
      pomegranateHits: 0,
      pomegranateActive: false,
      pomegranateTimer: 0,
      pomegranateHitCooldown: 0,
      penaltyOnMiss: false, // Side cannon frenzy fruits never penalize lives
    };
  }

  const spawnX =
    opts.spawnX !== undefined
      ? clamp(opts.spawnX, -safeSpan, safeSpan)
      : (rng() * 2 - 1) * safeSpan * 0.9;

  const targetX =
    opts.targetX !== undefined
      ? clamp(opts.targetX, -safeSpan * 0.88, safeSpan * 0.88)
      : clamp(spawnX * -0.35 + (rng() * 2 - 1) * safeSpan * 0.65, -safeSpan * 0.85, safeSpan * 0.85);

  const apexY = opts.apexY ?? 1.8 + rng() * 2.55;
  const heightGain = Math.max(4.5, apexY - LAUNCH_Y);

  // vy^2 = 2 * |g| * heightGain
  const vy = Math.sqrt(2 * Math.abs(GRAVITY) * heightGain);
  const timeToApex = vy / Math.abs(GRAVITY);
  const vx = (targetX - spawnX) / Math.max(0.45, timeToApex);
  const vz = (rng() - 0.5) * 0.35;

  return {
    id: opts.id,
    kind: opts.kind,
    position: {
      x: spawnX,
      y: LAUNCH_Y,
      z: opts.spawnZ ?? (rng() - 0.5) * 0.9,
    },
    velocity: { x: vx, y: vy, z: vz },
    rotation: {
      x: rng() * Math.PI * 2,
      y: rng() * Math.PI * 2,
      z: rng() * Math.PI * 2,
    },
    angularVelocity: {
      x: (rng() - 0.5) * 4.4,
      y: (rng() - 0.5) * 4.8,
      z: (rng() - 0.5) * 3.8,
    },
    radius: spec.radius,
    sliced: false,
    spawnTime: opts.spawnTime ?? 0,
    age: 0,
    pomegranateHits: 0,
    pomegranateActive: false,
    pomegranateTimer: 0,
    pomegranateHitCooldown: 0,
    penaltyOnMiss: !spec.isBomb && !spec.isPomegranate && !spec.isBanana,
  };
}

/**
 * Advance a whole fruit/bomb body by `simDt`. Returns true if it exited below the bottom despawn plane.
 */
export function stepFruitBody(body: ActiveFruitBody, simDt: number): boolean {
  if (simDt <= 0) return false;
  body.age += simDt;

  // During active Golden Pomegranate slow-mo hover, gently damp motion so player can land 10-15 slashes
  if (body.pomegranateActive) {
    body.velocity.x *= Math.exp(-3.2 * simDt);
    body.velocity.y *= Math.exp(-3.2 * simDt);
    body.position.x += body.velocity.x * simDt;
    body.position.y += body.velocity.y * simDt;
    body.rotation.x += body.angularVelocity.x * simDt * 1.4;
    body.rotation.y += body.angularVelocity.y * simDt * 1.6;
    body.rotation.z += body.angularVelocity.z * simDt;
    return false;
  }

  body.velocity.y += GRAVITY * simDt;
  body.position.x += body.velocity.x * simDt;
  body.position.y += body.velocity.y * simDt;
  body.position.z += body.velocity.z * simDt;

  // Keep Z within play slice slab
  if (body.position.z > 1.0) {
    body.position.z = 1.0;
    body.velocity.z = -Math.abs(body.velocity.z) * 0.5;
  } else if (body.position.z < -1.0) {
    body.position.z = -1.0;
    body.velocity.z = Math.abs(body.velocity.z) * 0.5;
  }

  body.rotation.x += body.angularVelocity.x * simDt;
  body.rotation.y += body.angularVelocity.y * simDt;
  body.rotation.z += body.angularVelocity.z * simDt;

  return body.position.y < DESPAWN_Y && body.velocity.y < 0;
}

/**
 * Advance a split half with slightly faster gravity and tumbling physics.
 */
export function stepSplitHalf(half: SplitHalfBody, simDt: number): boolean {
  if (simDt <= 0) return false;
  half.age += simDt;
  half.velocity.y += GRAVITY * 1.06 * simDt;
  half.position.x += half.velocity.x * simDt;
  half.position.y += half.velocity.y * simDt;
  half.position.z += half.velocity.z * simDt;

  half.rotation.x += half.angularVelocity.x * simDt;
  half.rotation.y += half.angularVelocity.y * simDt;
  half.rotation.z += half.angularVelocity.z * simDt;

  return half.age >= half.maxAge || half.position.y < DESPAWN_Y - 1.5;
}

/**
 * Segment-to-sphere intersection in the slicing play plane (XY projected + generous Z tolerance)
 * for ultra-responsive 0ms swipe raycasting.
 */
export function testSwipeSegmentHit(
  p0: Vec3,
  p1: Vec3,
  center: Vec3,
  radius: number,
  dtSec: number,
  forgiveness = 1.18,
): SwipeHitResult {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const segLenSq = dx * dx + dy * dy;

  // Minimum motion threshold so stationary taps don't slice passively
  if (segLenSq < 0.0025) {
    return {
      hit: false,
      t: 0,
      distance: Infinity,
      centerRatio: 1,
      swipeAngle: 0,
      swipeSpeed: 0,
      hitPoint: { x: center.x, y: center.y, z: center.z },
    };
  }

  const segLen = Math.sqrt(segLenSq);
  const fx = center.x - p0.x;
  const fy = center.y - p0.y;
  const t = clamp((fx * dx + fy * dy) / segLenSq, 0, 1);

  const closestX = p0.x + dx * t;
  const closestY = p0.y + dy * t;
  const distX = center.x - closestX;
  const distY = center.y - closestY;
  const distance = Math.sqrt(distX * distX + distY * distY);
  const effectiveRadius = radius * forgiveness;
  const hit = distance <= effectiveRadius;
  const swipeAngle = Math.atan2(dy, dx);
  const swipeSpeed = segLen / Math.max(0.004, dtSec);

  return {
    hit,
    t,
    distance,
    centerRatio: clamp(distance / Math.max(0.001, effectiveRadius), 0, 1),
    swipeAngle,
    swipeSpeed,
    hitPoint: { x: closestX, y: closestY, z: center.z },
  };
}

/**
 * Split a whole fruit along the exact swipe angle (`cutAngle`).
 * The two hemispheres separate cleanly along the normal perpendicular to the blade path
 * with centrifugal impulse and opposing spin.
 */
export function createSplitHalves(
  body: ActiveFruitBody,
  swipeAngle: number,
  swipeSpeed: number,
  nextId: () => number,
): [SplitHalfBody, SplitHalfBody] {
  // Perpendicular normal to the cut line
  const nx = -Math.sin(swipeAngle);
  const ny = Math.cos(swipeAngle);
  const tx = Math.cos(swipeAngle);
  const ty = Math.sin(swipeAngle);

  const speedFactor = clamp(swipeSpeed / 22, 0.85, 1.75);
  const sepImpulse = (2.75 + body.radius * 1.4) * speedFactor;
  const tangentCarry = 1.15 * speedFactor;

  const makeHalf = (side: -1 | 1): SplitHalfBody => ({
    id: nextId(),
    kind: body.kind,
    side,
    position: {
      x: body.position.x + nx * side * 0.08,
      y: body.position.y + ny * side * 0.08,
      z: body.position.z + side * 0.06,
    },
    velocity: {
      x: body.velocity.x * 0.72 + nx * side * sepImpulse + tx * tangentCarry * 0.45,
      y: Math.max(body.velocity.y * 0.72, 1.4) + ny * side * sepImpulse + ty * tangentCarry * 0.45,
      z: body.velocity.z * 0.4 + side * (0.95 + 0.35 * speedFactor),
    },
    rotation: {
      x: 0.14 * side,
      y: -0.18 * side,
      z: swipeAngle,
    },
    angularVelocity: {
      x: (2.2 + 1.4 * speedFactor) * side,
      y: (2.8 + 1.2 * speedFactor) * -side,
      z: (3.6 + 2.2 * speedFactor) * -side,
    },
    cutAngle: swipeAngle,
    age: 0,
    maxAge: 2.6,
  });

  return [makeHalf(1), makeHalf(-1)];
}
