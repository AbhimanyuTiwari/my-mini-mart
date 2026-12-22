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
