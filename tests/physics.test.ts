import { describe, expect, it } from 'vitest';
import { AudioService } from '../src/core/audio';
import {
  distanceToAABB,
  makeAABB,
  resolveCharacterSeparation,
  resolveCircleAABB,
  resolveWorldCollisions,
  sanitizeTargetPoint,
} from '../src/game/physics';
import {
  getWorldColliders,
  STATION_LAYOUTS,
  WORLD_BOUNDS,
} from '../src/game/worldBuilder';

describe('Physics & Collision', () => {
  const playerRadius = 0.44;

  it('blocks player from entering an AABB from all four sides and allows wall sliding', () => {
    const box = makeAABB('stall', 0, 0, 1.3, 1.0);

    // Push from +Z (front)
    const front = { x: 0.2, z: 0.9 };
    expect(resolveCircleAABB(front, playerRadius, box)).toBe(true);
    expect(front.z).toBeCloseTo(1.0 + playerRadius, 5);
    expect(front.x).toBeCloseTo(0.2, 5); // tangent X preserved (smooth wall slide)

    // Push from -Z (back)
    const back = { x: -0.3, z: -0.9 };
    expect(resolveCircleAABB(back, playerRadius, box)).toBe(true);
    expect(back.z).toBeCloseTo(-1.0 - playerRadius, 5);
    expect(back.x).toBeCloseTo(-0.3, 5);

    // Push from +X (right)
    const right = { x: 1.2, z: 0.1 };
    expect(resolveCircleAABB(right, playerRadius, box)).toBe(true);
    expect(right.x).toBeCloseTo(1.3 + playerRadius, 5);
    expect(right.z).toBeCloseTo(0.1, 5);

    // Push from -X (left)
    const left = { x: -1.2, z: -0.1 };
    expect(resolveCircleAABB(left, playerRadius, box)).toBe(true);
    expect(left.x).toBeCloseTo(-1.3 - playerRadius, 5);
    expect(left.z).toBeCloseTo(-0.1, 5);
  });

  it('pushes a position strictly inside an AABB out along the shortest axis', () => {
    const box = makeAABB('stall', 0, 0, 2.0, 1.0);
    const pos = { x: 0.1, z: 0.7 };
    expect(resolveCircleAABB(pos, playerRadius, box)).toBe(true);
    expect(pos.z).toBeCloseTo(1.0 + playerRadius, 5);
  });

  it('prevents entering circular props and clamps to world bounds', () => {
    const { aabbs, circles } = getWorldColliders(['tomato']);
    const fountain = circles.find((c) => c.id === 'fountain')!;

    // Try walking straight into the fountain
    const pos = { x: fountain.x + 0.2, z: fountain.z + 0.2 };
    resolveWorldCollisions(pos, playerRadius, aabbs, circles, WORLD_BOUNDS);
    expect(Math.hypot(pos.x - fountain.x, pos.z - fountain.z)).toBeGreaterThanOrEqual(
      fountain.radius + playerRadius - 1e-4
    );

    // Try walking outside world bounds
    const oob = { x: -50, z: 50 };
    resolveWorldCollisions(oob, playerRadius, aabbs, circles, WORLD_BOUNDS);
    expect(oob.x).toBeGreaterThanOrEqual(WORLD_BOUNDS.minX + playerRadius - 1e-4);
    expect(oob.z).toBeLessThanOrEqual(WORLD_BOUNDS.maxZ - playerRadius + 1e-4);
  });

  it('sanitizes tap targets placed inside stalls to sit cleanly outside', () => {
    const { aabbs, circles } = getWorldColliders(['tomato']);
    const tomatoLayout = STATION_LAYOUTS.find((l) => l.productId === 'tomato')!;
    const tomatoBox = aabbs.find((a) => a.id === 'producer_tomato')!;

    const tapInside = { x: tomatoLayout.producerPos.x, z: tomatoLayout.producerPos.z };
    const safe = sanitizeTargetPoint(tapInside, playerRadius, aabbs, circles, WORLD_BOUNDS);
    expect(distanceToAABB(safe, tomatoBox)).toBeGreaterThanOrEqual(playerRadius);
  });

  it('separates overlapping characters softly', () => {
    const a = { x: 0, z: 0 };
    const b = { x: 0.2, z: 0 };
    expect(resolveCharacterSeparation(a, b, 0.78, 0.5)).toBe(true);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(0.78, 5);
  });

  it('only includes colliders for unlocked stations and pushes player out when unlocking', () => {
    const initial = getWorldColliders(['tomato']);
    expect(initial.aabbs.some((a) => a.id === 'producer_tomato')).toBe(true);
    expect(initial.aabbs.some((a) => a.id === 'shelf_tomato')).toBe(true);
    expect(initial.aabbs.some((a) => a.id === 'checkout')).toBe(true);
    expect(initial.aabbs.some((a) => a.id === 'delivery_van')).toBe(true);
    expect(initial.aabbs.some((a) => a.id === 'header_wall')).toBe(true);
    expect(initial.circles.some((c) => c.id === 'fountain')).toBe(true);
    expect(initial.aabbs.some((a) => a.id === 'producer_corn')).toBe(false);
    expect(initial.aabbs.some((a) => a.id === 'shelf_corn')).toBe(false);

    // Player stands on corn unlock pad and unlocks corn
    const cornLayout = STATION_LAYOUTS.find((l) => l.productId === 'corn')!;
    const player = { x: cornLayout.unlockPadPos.x, z: cornLayout.unlockPadPos.z };
    const afterUnlock = getWorldColliders(['tomato', 'corn']);
    const cornBox = afterUnlock.aabbs.find((a) => a.id === 'producer_corn')!;
    expect(cornBox).toBeDefined();

    resolveWorldCollisions(player, playerRadius + 0.02, afterUnlock.aabbs, afterUnlock.circles, WORLD_BOUNDS);
    expect(distanceToAABB(player, cornBox)).toBeGreaterThanOrEqual(playerRadius);
  });
});

describe('AudioService lifecycle pause/resume', () => {
  it('stays paused and stops music loop on pause()', () => {
    const svc = new AudioService();
    expect(svc.isPaused()).toBe(false);
    expect(svc.isMusicLoopRunning()).toBe(false);

    svc.pause();
    expect(svc.isPaused()).toBe(true);
    expect(svc.isMusicLoopRunning()).toBe(false);

    // Enabling music or fever while paused must NOT start a timer
    svc.setMusicEnabled(true);
    svc.setFeverMode(true);
    svc.unlock();
    expect(svc.isMusicLoopRunning()).toBe(false);

    // Resuming clears paused flag
    svc.resume();
    expect(svc.isPaused()).toBe(false);
  });
});
