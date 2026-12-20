// Moves a position in small steps so a fast move can never skip over a thin wall, and slides
// along a wall when only one direction is blocked. Returns true if the position changed at all.
export function moveWithCollision(THREE, position, dx, dz, obstacles, isBlocked) {
  const distance = Math.hypot(dx, dz);
  if (distance === 0) return false;
  const steps = Math.max(1, Math.ceil(distance / 0.2));
  const sx = dx / steps;
  const sz = dz / steps;
  let moved = false;
  for (let i = 0; i < steps; i++) {
    const next = new THREE.Vector3(position.x + sx, position.y, position.z + sz);
    if (!isBlocked(next, obstacles)) {
      position.copy(next);
      moved = true;
      continue;
    }
    const alongX = new THREE.Vector3(position.x + sx, position.y, position.z);
    const alongZ = new THREE.Vector3(position.x, position.y, position.z + sz);
    if (sx !== 0 && !isBlocked(alongX, obstacles)) {
      position.copy(alongX);
      moved = true;
    } else if (sz !== 0 && !isBlocked(alongZ, obstacles)) {
      position.copy(alongZ);
      moved = true;
    } else {
      break;
    }
  }
  return moved;
}
