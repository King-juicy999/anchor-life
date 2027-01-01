// The shops side of Back of Fac sits below the rest of the campus, from the gutter to the west wall.
// Unscaled campus metres.
export const SUNK = { minX: -102, maxX: -64.3, minZ: 71, maxZ: 161.7, y: -0.4 };

// One block step along the gutter, half way down
const STEP = { minX: SUNK.maxX - 0.7, maxX: SUNK.maxX, minZ: SUNK.minZ, maxZ: 144, y: -0.1 };
const EDGE = '#8b9096';

// The hole the flat campus ground needs here. A shape's y runs the opposite way to the world's z.
export function cutGround(THREE, size) {
  const rect = (path, x0, y0, x1, y1) => path.moveTo(x0, y0).lineTo(x1, y0).lineTo(x1, y1).lineTo(x0, y1).lineTo(x0, y0);
  const half = size / 2;
  const ground = rect(new THREE.Shape(), -half, -half, half, half);
  ground.holes.push(rect(new THREE.Path(), SUNK.minX, -SUNK.maxZ, SUNK.maxX, -SUNK.minZ));
  return new THREE.ShapeGeometry(ground);
}

export function buildSunken(THREE, group, box, paving) {
  const { minX, maxX, minZ, maxZ, y } = SUNK;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), paving);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(midX, y, midZ);
  floor.receiveShadow = true;
  group.add(floor);

  // The sides of the drop
  for (const z of [minZ - 0.05, maxZ + 0.05]) box(midX, y / 2, z, width, -y, 0.1, EDGE);
  for (const x of [minX - 0.05, maxX + 0.05]) box(x, y / 2 - 0.01, midZ, 0.1, -y, depth, EDGE);

  const tall = STEP.y - y;
  box((STEP.minX + STEP.maxX) / 2, y + tall / 2, (STEP.minZ + STEP.maxZ) / 2,
    STEP.maxX - STEP.minX, tall, STEP.maxZ - STEP.minZ, '#b9b6ae');

  return [{ minX, maxX, minZ, maxZ, y }, STEP];
}
