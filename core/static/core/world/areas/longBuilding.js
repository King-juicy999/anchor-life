// The long building in the bay behind Back of Fac. It runs east to west; the lounge faces east.
// Unscaled campus metres, heights measured from its own floor.
export const LONG = { front: -75, lounge: -83, counter: -89, back: -125, minZ: 58, maxZ: 76, height: 4.6 };

const THICK = 0.3;
const LOW = 0.8; // 1.2 m in the world, between the waist and the armpit
const WALL = '#2f66b3';
const TRIM = '#f4f6fa';
// Lengths run from the counter towards the back
const LEFT = [['HAIR PLAITING', 8], ['BARBER', 8], ['CLOTHES', 20]];
const RIGHT = [['HAIR PLAITING', 8], ['BOOKSTORE', 6], ['FRUITS', 7], ['SEWING', 15]];

export function buildLongBuilding(THREE, kit, floor) {
  const group = new THREE.Group();
  group.position.y = floor;
  const colliders = [];
  const seats = [];
  const { front, lounge, counter, back, minZ, maxZ, height } = LONG;
  const midZ = (minZ + maxZ) / 2;
  const box = (x, y, z, width, tall, depth, color) =>
    kit.addBox(group, null, { x, y, z, width, height: tall, depth, color, solid: false });
  // A wall from one corner to the other, standing on the floor
  const wall = (x0, x1, z0, z1, tall = height, color = WALL) => {
    const piece = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, width: Math.max(x1 - x0, THICK), depth: Math.max(z1 - z0, THICK) };
    box(piece.x, tall / 2, piece.z, piece.width, tall, piece.depth, color);
    // A white band along the top of every wall
    box(piece.x, tall - 0.06, piece.z, piece.width + 0.04, 0.14, piece.depth + 0.04, TRIM);
    colliders.push({ ...piece, height: tall });
  };
  const sign = (text, x, z, faces) => kit.addSign(group, { text, x, y: 2.85, z, faces, width: 3.8 });

  box((front + back) / 2, 0.02, midZ, front - back, 0.04, maxZ - minZ, '#e6e8ec');
  box((front + back) / 2, height + 0.15, midZ, front - back + 0.4, 0.3, maxZ - minZ + 0.6, '#1e4a8a');

  // The lounge: low walls to sit on, closed in front, a small way in on each side
  wall(front, front, minZ, maxZ, LOW);
  for (const z of [minZ, maxZ]) {
    wall(lounge, lounge + 3, z, z, LOW);
    wall(front - 3, front, z, z, LOW);
    box(front, height / 2, z, 0.3, height, 0.3, TRIM);
  }
  for (let z = minZ + 1; z < maxZ; z += 1.4) seats.push({ x: front, y: floor + LOW - 0.3, z, facing: -Math.PI / 2, lift: LOW - 0.3 });

  // The wall behind the lounge, with an open way into the kitchen on the left as you face it
  wall(lounge, lounge, minZ, maxZ - 3);
  wall(lounge, lounge, maxZ - 1, maxZ);
  box(lounge, (2.4 + height) / 2, maxZ - 2, THICK, height - 2.4, 2, WALL);
  sign('INDOMIE, BREAD AND EGG', lounge + THICK / 2 + 0.02, midZ, '+x');
  for (const z of [minZ, maxZ]) wall(counter, lounge, z, z);

  // Shops back to back, each opening on its own side of the building
  wall(back, counter, midZ, midZ);
  wall(counter, counter, minZ, maxZ);
  wall(back, back, minZ, maxZ);
  for (const [shops, z, way] of [[LEFT, maxZ, 1], [RIGHT, minZ, -1]]) {
    let near = counter;
    for (const [name, length] of shops) {
      const far = near - length;
      const mid = (near + far) / 2;
      wall(far, mid - 1, z, z);
      wall(mid + 1, near, z, z);
      box(mid, (2.4 + height) / 2, z, 2, height - 2.4, THICK, WALL);
      sign(name, mid, z + way * (THICK / 2 + 0.02), way > 0 ? '+z' : '-z');
      if (far > back) wall(far, far, Math.min(z, midZ), Math.max(z, midZ));
      near = far;
    }
  }

  return { group, colliders, seats, zones: [{ level: 0, bounds: { minX: back, maxX: front, minZ, maxZ }, ceilingY: height + floor }] };
}
