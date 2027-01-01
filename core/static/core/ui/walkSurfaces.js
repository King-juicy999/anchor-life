// Walkable surfaces: floors, landings, stair ramps and sunken ground. The ground is height 0 everywhere else.
// A surface is { minX, maxX, minZ, maxZ, y } for a flat floor, or a ramp with
// { axis: 'x', x0, y0, x1, y1 } where the height changes in a straight line from x0 to x1.

export function surfaceHeightAt(s, x, z) {
  if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) return null;
  // A ramp rises along x or z; x0 and x1 are its start and end on that axis
  if (s.axis) {
    const t = ((s.axis === 'z' ? z : x) - s.x0) / (s.x1 - s.x0);
    return s.y0 + (s.y1 - s.y0) * Math.min(1, Math.max(0, t));
  }
  return s.y;
}

// The floor under a point for a player currently at height y. Surfaces that are higher than the
// player can step up to (such as a floor above their head) are ignored.
export function groundHeightAt(surfaces, x, z, y, stepUp) {
  let best = null;
  for (const s of surfaces || []) {
    const h = surfaceHeightAt(s, x, z);
    if (h !== null && h <= y + stepUp && (best === null || h > best)) best = h;
  }
  return best ?? 0;
}

// Which floor the player is on, with a dead zone so stairs do not flicker between floors
// The switch happens a little above the half way landing, so the landing counts as the ground floor.
export function levelForHeight(previousLevel, y, upstairsY) {
  // Storeys are about upstairsY apart, so the same dead zone repeats on each one
  for (const level of [2, 1]) {
    if (y > upstairsY * (level - 0.4)) return level;
    if (y > upstairsY * (level - 0.44)) return Math.max(previousLevel, level - 1);
  }
  return 0;
}

// Colliders can belong to one floor. No level (or 'all') means they apply on every floor.
export function collidersForLevel(colliders, level) {
  return colliders.filter(c => c.level === undefined || c.level === 'all' || c.level === level);
}
