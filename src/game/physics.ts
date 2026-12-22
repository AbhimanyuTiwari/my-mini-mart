export interface Vec2 {
  x: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function makeAABB(
  id: string,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number
): AABBCollider {
  return {
    id,
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
  };
}

/**
 * Push a circle (pos, radius) outside an axis-aligned bounding box.
 * Returns true if the position was adjusted.
 */
export function resolveCircleAABB(
  pos: Vec2,
  radius: number,
  box: AABBCollider
): boolean {
  const qx = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const qz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  const dx = pos.x - qx;
  const dz = pos.z - qz;
  const distSq = dx * dx + dz * dz;

  if (distSq === 0) {
    // Circle center is strictly inside the box — push out along minimum penetration axis.
    const penLeft = pos.x - box.minX;
    const penRight = box.maxX - pos.x;
    const penTop = pos.z - box.minZ;
    const penBottom = box.maxZ - pos.z;
    const minPen = Math.min(penLeft, penRight, penTop, penBottom);
    if (minPen === penBottom) {
      pos.z = box.maxZ + radius;
    } else if (minPen === penTop) {
      pos.z = box.minZ - radius;
    } else if (minPen === penRight) {
      pos.x = box.maxX + radius;
    } else {
      pos.x = box.minX - radius;
    }
    return true;
  }

  if (distSq < radius * radius) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    pos.x += (dx / dist) * push;
    pos.z += (dz / dist) * push;
    return true;
  }

  return false;
}

/**
 * Push a circle (pos, radius) outside a static circle collider.
 * Returns true if the position was adjusted.
 */
export function resolveCircleCircle(
  pos: Vec2,
  radius: number,
  col: CircleCollider
): boolean {
  const dx = pos.x - col.x;
  const dz = pos.z - col.z;
  const minDist = radius + col.radius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return false;
  }

  const dist = Math.sqrt(distSq);
  if (dist < 1e-5) {
    pos.z = col.z + minDist;
    return true;
  }
  const push = minDist - dist;
  pos.x += (dx / dist) * push;
  pos.z += (dz / dist) * push;
  return true;
}

/**
 * Iteratively resolve collisions against all AABBs, circular props, and world bounds.
 * Multiple passes ensure smooth corner/wall sliding without snagging.
 */
export function resolveWorldCollisions(
  pos: Vec2,
  radius: number,
  aabbs: readonly AABBCollider[],
  circles: readonly CircleCollider[],
  bounds: WorldBounds,
  iterations = 3
): boolean {
  let collided = false;
  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < aabbs.length; i++) {
      if (resolveCircleAABB(pos, radius, aabbs[i])) {
        collided = true;
      }
    }
    for (let i = 0; i < circles.length; i++) {
      if (resolveCircleCircle(pos, radius, circles[i])) {
        collided = true;
      }
    }
    const clampedX = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, pos.x));
    const clampedZ = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, pos.z));
    if (clampedX !== pos.x || clampedZ !== pos.z) {
      pos.x = clampedX;
      pos.z = clampedZ;
      collided = true;
    }
  }
  return collided;
}

/**
 * Exact Euclidean distance from point pos to the nearest point on box (0 if inside).
 */
export function distanceToAABB(pos: Vec2, box: AABBCollider): number {
  const qx = Math.max(box.minX, Math.min(pos.x, box.maxX));
  const qz = Math.max(box.minZ, Math.min(pos.z, box.maxZ));
  const dx = pos.x - qx;
  const dz = pos.z - qz;
  return Math.hypot(dx, dz);
}

/**
 * Push a tap-to-move target point outside solid obstacles so tapping on a stall
 * walks the player cleanly up to its edge instead of stalling inside it.
 */
export function sanitizeTargetPoint(
  target: Vec2,
  radius: number,
  aabbs: readonly AABBCollider[],
  circles: readonly CircleCollider[],
  bounds: WorldBounds
): Vec2 {
  const out: Vec2 = { x: target.x, z: target.z };
  resolveWorldCollisions(out, radius + 0.15, aabbs, circles, bounds, 4);
  return out;
}

/**
 * Softly separate two overlapping dynamic characters.
 */
export function resolveCharacterSeparation(
  a: Vec2,
  b: Vec2,
  minDist: number,
  weightA = 0.5
): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq);
  const overlap = minDist - dist;
  const nx = dist < 1e-5 ? 1 : dx / dist;
  const nz = dist < 1e-5 ? 0 : dz / dist;
  const weightB = 1 - weightA;

  a.x -= nx * overlap * weightA;
  a.z -= nz * overlap * weightA;
  b.x += nx * overlap * weightB;
  b.z += nz * overlap * weightB;
  return true;
}

/**
 * Project screen-space joystick input (dx right, dy down) onto normalized horizontal
 * camera right & forward vectors so dragging ALWAYS matches the visible screen direction.
 */
export function screenInputToWorldXZ(
  dx: number,
  dy: number,
  camRightX: number,
  camRightZ: number,
  camFwdX: number,
  camFwdZ: number
): Vec2 {
  const rLen = Math.hypot(camRightX, camRightZ) || 1;
  const fLen = Math.hypot(camFwdX, camFwdZ) || 1;
  const rx = camRightX / rLen;
  const rz = camRightZ / rLen;
  const fx = camFwdX / fLen;
  const fz = camFwdZ / fLen;
  const screenUp = -dy;
  return {
    x: rx * dx + fx * screenUp,
    z: rz * dx + fz * screenUp,
  };
}

export interface NavGrid {
  minX: number;
  minZ: number;
  cellSize: number;
  cols: number;
  rows: number;
  walkable: Uint8Array;
  radius: number;
  pad: number;
  aabbs: readonly AABBCollider[];
  circles: readonly CircleCollider[];
  bounds: WorldBounds;
}

function isPointClear(
  x: number,
  z: number,
  clearance: number,
  aabbs: readonly AABBCollider[],
  circles: readonly CircleCollider[],
  bounds?: WorldBounds
): boolean {
  if (bounds) {
    if (
      x < bounds.minX + clearance ||
      x > bounds.maxX - clearance ||
      z < bounds.minZ + clearance ||
      z > bounds.maxZ - clearance
    ) {
      return false;
    }
  }
  const pt = { x, z };
  for (let i = 0; i < aabbs.length; i++) {
    if (distanceToAABB(pt, aabbs[i]) < clearance) {
      return false;
    }
  }
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const minD = c.radius + clearance;
    if (dx * dx + dz * dz < minD * minD) {
      return false;
    }
  }
  return true;
}

/**
 * Sample along segment a -> b to check whether a circle of radius (padded by margin)
 * has unobstructed line of sight against all static colliders.
 */
export function hasLineOfSight(
  a: Vec2,
  b: Vec2,
  radius: number,
  aabbs: readonly AABBCollider[],
  circles: readonly CircleCollider[],
  margin = 0.04,
  step = 0.2
): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-4) return true;
  const clearance = radius + margin;
  const steps = Math.max(1, Math.ceil(dist / step));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!isPointClear(a.x + dx * t, a.z + dz * t, clearance, aabbs, circles)) {
      return false;
    }
  }
  return true;
}

/**
 * Build a 2D walkability grid from static AABBs, circular props, and world bounds,
 * padded by entity radius + small clearance margin.
 */
export function buildNavGrid(
  radius: number,
  aabbs: readonly AABBCollider[],
  circles: readonly CircleCollider[],
  bounds: WorldBounds,
  cellSize = 0.3
): NavGrid {
  const pad = radius + 0.04;
  const cols = Math.max(1, Math.ceil((bounds.maxX - bounds.minX) / cellSize));
  const rows = Math.max(1, Math.ceil((bounds.maxZ - bounds.minZ) / cellSize));
  const walkable = new Uint8Array(cols * rows);

  for (let rz = 0; rz < rows; rz++) {
    const wz = bounds.minZ + (rz + 0.5) * cellSize;
    for (let cx = 0; cx < cols; cx++) {
      const wx = bounds.minX + (cx + 0.5) * cellSize;
      walkable[rz * cols + cx] = isPointClear(wx, wz, pad, aabbs, circles, bounds) ? 1 : 0;
    }
  }

  return {
    minX: bounds.minX,
    minZ: bounds.minZ,
    cellSize,
    cols,
    rows,
    walkable,
    radius,
    pad,
    aabbs,
    circles,
    bounds,
  };
}

function findNearestWalkableCell(
  grid: NavGrid,
  cx: number,
  cz: number,
  maxRadius = 6
): [number, number] | null {
  const clampedX = Math.max(0, Math.min(grid.cols - 1, cx));
  const clampedZ = Math.max(0, Math.min(grid.rows - 1, cz));
  if (grid.walkable[clampedZ * grid.cols + clampedX] === 1) {
    return [clampedX, clampedZ];
  }

  let best: [number, number] | null = null;
  let bestDistSq = Infinity;
  for (let r = 1; r <= maxRadius; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const nx = clampedX + dx;
        const nz = clampedZ + dz;
        if (nx < 0 || nx >= grid.cols || nz < 0 || nz >= grid.rows) continue;
        if (grid.walkable[nz * grid.cols + nx] === 1) {
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = [nx, nz];
          }
        }
      }
    }
    if (best !== null) return best;
  }
  return null;
}

const ASTAR_DIRS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/**
 * Find a collision-free smoothed path from start to goal on a NavGrid.
 * Uses direct LOS fast-path, 8-direction A* with no diagonal corner-cutting,
 * and greedy LOS string-pulling smoothing.
 */
export function findNavPath(grid: NavGrid, start: Vec2, goal: Vec2): Vec2[] {
  const goalCopy: Vec2 = { x: goal.x, z: goal.z };

  // Fast path: unobstructed direct line of sight
  if (hasLineOfSight(start, goalCopy, grid.radius, grid.aabbs, grid.circles)) {
    return [goalCopy];
  }

  const startCellRawX = Math.floor((start.x - grid.minX) / grid.cellSize);
  const startCellRawZ = Math.floor((start.z - grid.minZ) / grid.cellSize);
  const goalCellRawX = Math.floor((goal.x - grid.minX) / grid.cellSize);
  const goalCellRawZ = Math.floor((goal.z - grid.minZ) / grid.cellSize);

  const sCell = findNearestWalkableCell(grid, startCellRawX, startCellRawZ);
  const gCell = findNearestWalkableCell(grid, goalCellRawX, goalCellRawZ);
  if (!sCell || !gCell) {
    return [goalCopy];
  }

  const cols = grid.cols;
  const rows = grid.rows;
  const total = cols * rows;
  const startIdx = sCell[1] * cols + sCell[0];
  const goalIdx = gCell[1] * cols + gCell[0];

  const gScore = new Float32Array(total);
  gScore.fill(Infinity);
  const fScore = new Float32Array(total);
  fScore.fill(Infinity);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const openHeap: number[] = [];
  const heapPush = (node: number): void => {
    openHeap.push(node);
    let i = openHeap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (fScore[openHeap[parent]] <= fScore[openHeap[i]]) break;
      const tmp = openHeap[parent];
      openHeap[parent] = openHeap[i];
      openHeap[i] = tmp;
      i = parent;
    }
  };
  const heapPop = (): number => {
    const top = openHeap[0];
    const last = openHeap.pop()!;
    if (openHeap.length > 0) {
      openHeap[0] = last;
      let i = 0;
      const n = openHeap.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && fScore[openHeap[l]] < fScore[openHeap[smallest]]) smallest = l;
        if (r < n && fScore[openHeap[r]] < fScore[openHeap[smallest]]) smallest = r;
        if (smallest === i) break;
        const tmp = openHeap[i];
        openHeap[i] = openHeap[smallest];
        openHeap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(gCell[0] - sCell[0], gCell[1] - sCell[1]);
  heapPush(startIdx);
  inOpen[startIdx] = 1;

  let found = false;
  while (openHeap.length > 0) {
    const current = heapPop();
    if (closed[current] === 1) continue;
    if (current === goalIdx) {
      found = true;
      break;
    }
    closed[current] = 1;
    const cx = current % cols;
    const cz = (current - cx) / cols;

    for (let i = 0; i < ASTAR_DIRS.length; i++) {
      const [dx, dz, stepCost] = ASTAR_DIRS[i];
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
      const nIdx = nz * cols + nx;
      if (closed[nIdx] === 1 || grid.walkable[nIdx] === 0) continue;

      // Prevent diagonal corner-cutting unless both adjacent cardinal cells are walkable
      if (dx !== 0 && dz !== 0) {
        if (grid.walkable[cz * cols + nx] === 0 || grid.walkable[nz * cols + cx] === 0) {
          continue;
        }
      }

      const tentativeG = gScore[current] + stepCost;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.hypot(gCell[0] - nx, gCell[1] - nz);
        if (inOpen[nIdx] === 0) {
          heapPush(nIdx);
          inOpen[nIdx] = 1;
        } else {
          heapPush(nIdx);
        }
      }
    }
  }

  if (!found) {
    return [goalCopy];
  }

  // Reconstruct world-space waypoints from start -> goal
  const raw: Vec2[] = [];
  let cur = goalIdx;
  while (cur !== -1) {
    const cx = cur % cols;
    const cz = (cur - cx) / cols;
    raw.push({
      x: grid.minX + (cx + 0.5) * grid.cellSize,
      z: grid.minZ + (cz + 0.5) * grid.cellSize,
    });
    if (cur === startIdx) break;
    cur = cameFrom[cur];
  }
  raw.reverse();

  // Only replace final cell center with exact goal if goal itself is clear of colliders
  if (isPointClear(goalCopy.x, goalCopy.z, grid.radius, grid.aabbs, grid.circles, grid.bounds)) {
    if (raw.length > 0) {
      raw[raw.length - 1] = goalCopy;
    } else {
      raw.push(goalCopy);
    }
  }

  if (raw.length <= 1) {
    return raw;
  }

  // Greedy line-of-sight string-pull smoothing
  const smoothed: Vec2[] = [];
  let anchor: Vec2 = { x: start.x, z: start.z };
  let idx = 0;
  while (idx < raw.length) {
    let farthest = idx;
    for (let j = raw.length - 1; j > idx; j--) {
      if (hasLineOfSight(anchor, raw[j], grid.radius, grid.aabbs, grid.circles)) {
        farthest = j;
        break;
      }
    }
    smoothed.push(raw[farthest]);
    anchor = raw[farthest];
    idx = farthest + 1;
  }

  return smoothed;
}
