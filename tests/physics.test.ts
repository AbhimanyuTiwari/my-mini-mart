import { describe, expect, it } from 'vitest';
import { AudioService } from '../src/core/audio';
import { createEmptyStoreProgress } from '../src/core/economy';
import {
  buildNavGrid,
  distanceToAABB,
  findNavPath,
  hasLineOfSight,
  makeAABB,
  resolveCharacterSeparation,
  resolveCircleAABB,
  resolveWorldCollisions,
  sanitizeTargetPoint,
  screenInputToWorldXZ,
  Vec2,
} from '../src/game/physics';
import {
  CASH_PILE_POS,
  CHECKOUT_MAT_POS,
  CHECKOUT_QUEUE_START,
  DELIVERY_MAT_POS,
  getWorldColliders,
  STATION_LAYOUTS,
  STORE_ENTRANCE_POS,
  TRASH_BIN_POS,
  TRASH_MAT_POS,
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

  it('keeps all 6 stations, trash bin, and interaction mats completely overlap-free', () => {
    const allIds = STATION_LAYOUTS.map((l) => l.productId);
    const { aabbs, circles } = getWorldColliders(allIds);
    expect(aabbs.some((a) => a.id === 'trash_bin')).toBe(true);

    // No two AABB colliders overlap
    for (let i = 0; i < aabbs.length; i++) {
      for (let j = i + 1; j < aabbs.length; j++) {
        const a = aabbs[i];
        const b = aabbs[j];
        const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
        const overlapZ = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
        expect(overlapX > 0 && overlapZ > 0, `Collider overlap: ${a.id} vs ${b.id}`).toBe(false);
      }
    }

    // All interaction mats sit outside every static AABB and circle collider
    const mats: [string, { x: number; z: number }][] = [
      ['checkout_mat', CHECKOUT_MAT_POS],
      ['cash_pile', CASH_PILE_POS],
      ['trash_mat', TRASH_MAT_POS],
      ['delivery_mat', DELIVERY_MAT_POS],
    ];
    for (const l of STATION_LAYOUTS) {
      mats.push([`producer_mat_${l.productId}`, l.producerMatPos]);
      mats.push([`shelf_mat_${l.productId}`, l.shelfMatPos]);
    }
    for (const [label, pt] of mats) {
      for (const box of aabbs) {
        expect(distanceToAABB(pt, box), `${label} inside ${box.id}`).toBeGreaterThan(0.15);
      }
      for (const c of circles) {
        expect(Math.hypot(pt.x - c.x, pt.z - c.z), `${label} inside ${c.id}`).toBeGreaterThan(c.radius + 0.15);
      }
    }
  });

  it('projects screen joystick input accurately along camera basis vectors', () => {
    // Camera facing -Z, right is +X
    const fwd = screenInputToWorldXZ(0, -1, 1, 0, 0, -1);
    expect(fwd.x).toBeCloseTo(0, 5);
    expect(fwd.z).toBeCloseTo(-1, 5);

    const right = screenInputToWorldXZ(1, 0, 1, 0, 0, -1);
    expect(right.x).toBeCloseTo(1, 5);
    expect(right.z).toBeCloseTo(0, 5);

    // Rotated 90deg camera: forward is -X, right is -Z
    const rotRight = screenInputToWorldXZ(1, 0, 0, -1, -1, 0);
    expect(rotRight.x).toBeCloseTo(0, 5);
    expect(rotRight.z).toBeCloseTo(-1, 5);

    const rotUp = screenInputToWorldXZ(0, -1, 0, -1, -1, 0);
    expect(rotUp.x).toBeCloseTo(-1, 5);
    expect(rotUp.z).toBeCloseTo(0, 5);
  });

  it('initializes unlockPaid cleanly for progressive unlock persistence', () => {
    const progress = createEmptyStoreProgress();
    for (const l of STATION_LAYOUTS) {
      expect(progress.unlockPaid[l.productId]).toBe(0);
    }
  });

  it('keeps all 6 producers, shelves, unlock pads, and the corner trash bin inside the store walls', () => {
    const { aabbs } = getWorldColliders(STATION_LAYOUTS.map((l) => l.productId));
    const innerMinX = -7.2;
    const innerMaxX = 8.4;
    const innerMinZ = -9.15;
    const innerMaxZ = 7.0;

    for (const l of STATION_LAYOUTS) {
      for (const id of [`producer_${l.productId}`, `shelf_${l.productId}`]) {
        const box = aabbs.find((a) => a.id === id)!;
        expect(box.minX, `${id} left of wall`).toBeGreaterThanOrEqual(innerMinX);
        expect(box.maxX, `${id} right of wall`).toBeLessThanOrEqual(innerMaxX);
        expect(box.minZ, `${id} behind back wall`).toBeGreaterThanOrEqual(innerMinZ);
        expect(box.maxZ, `${id} past front wall`).toBeLessThanOrEqual(innerMaxZ);
      }
      expect(l.unlockPadPos.x).toBeGreaterThan(innerMinX);
      expect(l.unlockPadPos.x).toBeLessThan(innerMaxX);
      expect(l.unlockPadPos.z).toBeGreaterThan(innerMinZ);
      expect(l.unlockPadPos.z).toBeLessThan(innerMaxZ);
    }

    const bin = aabbs.find((a) => a.id === 'trash_bin')!;
    expect(bin.minX).toBeGreaterThanOrEqual(innerMinX);
    expect(bin.maxX).toBeLessThanOrEqual(innerMaxX);
    expect(bin.minZ).toBeGreaterThanOrEqual(innerMinZ);
    expect(bin.maxZ).toBeLessThanOrEqual(innerMaxZ);
    expect(TRASH_BIN_POS.x).toBeGreaterThan(7.0);
    expect(TRASH_BIN_POS.z).toBeGreaterThan(6.0);
  });

  it('finds collision-free A* NavGrid paths across all 6 unlocked stations', () => {
    const npcRadius = 0.38;
    const allIds = STATION_LAYOUTS.map((l) => l.productId);
    const { aabbs, circles } = getWorldColliders(allIds);
    const grid = buildNavGrid(npcRadius, aabbs, circles, WORLD_BOUNDS);

    const checkRoute = (label: string, start: Vec2, goal: Vec2) => {
      const path = findNavPath(grid, start, goal);
      expect(path.length, `${label} returned empty path`).toBeGreaterThan(0);

      const last = path[path.length - 1];
      expect(Math.hypot(last.x - goal.x, last.z - goal.z), `${label} did not reach goal`).toBeLessThan(0.45);

      // Every segment along the smoothed path must have LOS clear of static colliders
      let prev = start;
      for (const wp of path) {
        expect(
          hasLineOfSight(prev, wp, npcRadius, aabbs, circles, 0.01, 0.15),
          `${label} segment (${prev.x.toFixed(2)},${prev.z.toFixed(2)})->(${wp.x.toFixed(2)},${wp.z.toFixed(2)}) clips a collider`
        ).toBe(true);
        prev = wp;
      }
    };

    for (const l of STATION_LAYOUTS) {
      checkRoute(`entrance->${l.productId}`, STORE_ENTRANCE_POS, l.shelfMatPos);
      checkRoute(`${l.productId}->checkout_queue`, l.shelfMatPos, CHECKOUT_QUEUE_START);
      checkRoute(`producer_${l.productId}->shelf_${l.productId}`, l.producerMatPos, l.shelfMatPos);
    }
    checkRoute('checkout_queue->entrance', CHECKOUT_QUEUE_START, STORE_ENTRANCE_POS);
  });

  it('simulates a Corn customer navigating around the Tomato shelf and checkout without stalling', () => {
    const npcRadius = 0.38;
    const { aabbs, circles } = getWorldColliders(STATION_LAYOUTS.map((l) => l.productId));
    const grid = buildNavGrid(npcRadius, aabbs, circles, WORLD_BOUNDS);

    const browseSlots: [number, number][] = [
      [-0.85, 1.22],
      [0.0, 1.28],
      [0.85, 1.22],
      [-1.55, 0.35],
      [0.45, 1.34],
    ];

    const walkLeg = (label: string, start: Vec2, goal: Vec2): Vec2 => {
      const pos: Vec2 = { x: start.x, z: start.z };
      let path = findNavPath(grid, pos, goal);
      let stuckTimer = 0;
      const speed = 3.3;
      const dt = 1 / 60;
      let arrived = false;

      for (let frame = 0; frame < 60 * 12; frame++) {
        if (Math.hypot(goal.x - pos.x, goal.z - pos.z) < 0.45) {
          arrived = true;
          break;
        }
        if (path.length === 0 || stuckTimer > 0.45) {
          path = findNavPath(grid, pos, goal);
          stuckTimer = 0;
        }
        while (path.length > 1 && Math.hypot(path[0].x - pos.x, path[0].z - pos.z) < 0.42) {
          path.shift();
        }
        const wp = path[0] ?? goal;
        const dx = wp.x - pos.x;
        const dz = wp.z - pos.z;
        const dist = Math.hypot(dx, dz);
        const step = Math.min(dist, speed * dt);
        const prevX = pos.x;
        const prevZ = pos.z;
        if (dist > 1e-4) {
          pos.x += (dx / dist) * step;
          pos.z += (dz / dist) * step;
        }
        resolveWorldCollisions(pos, npcRadius, aabbs, circles, WORLD_BOUNDS);
        const actualSpeed = Math.hypot(pos.x - prevX, pos.z - prevZ) / dt;
        stuckTimer = actualSpeed < speed * 0.25 ? stuckTimer + dt : 0;
      }

      expect(arrived, `${label} stalled at (${pos.x.toFixed(2)}, ${pos.z.toFixed(2)})`).toBe(true);
      return pos;
    };

    // Test every browse slot on the corn, jam, and pizza shelves: entrance -> shelf -> queue -> entrance
    for (const targetPid of ['corn', 'jam', 'pizza'] as const) {
      const targetLayout = STATION_LAYOUTS.find((l) => l.productId === targetPid)!;
      for (let i = 0; i < browseSlots.length; i++) {
        const [ox, oz] = browseSlots[i];
        const safeSlot = sanitizeTargetPoint(
          { x: targetLayout.shelfPos.x + ox, z: targetLayout.shelfPos.z + oz },
          npcRadius,
          aabbs,
          circles,
          WORLD_BOUNDS
        );
        const atShelf = walkLeg(`${targetPid}_slot_${i}_inbound`, STORE_ENTRANCE_POS, safeSlot);
        const atQueue = walkLeg(`${targetPid}_slot_${i}_to_queue`, atShelf, CHECKOUT_QUEUE_START);
        walkLeg(`${targetPid}_slot_${i}_exit`, atQueue, STORE_ENTRANCE_POS);
      }
    }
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
