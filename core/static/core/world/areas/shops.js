// The Back of Fac shops: one long single floor building, hollow, selling from both sides.
// Unscaled campus metres. The front faces the faculties, the back faces a walkway beside the wall.
export const SHOPS = { minX: -99, maxX: -71.5, minZ: 90, maxZ: 125, height: 3.4 };

// Listed from the bank end: sign and length along the building
const FRONT = [['BREAD', 7], ['GADGETS AND REPAIRS', 14], ['SNACKS AND PASTRIES', 14]];
const BACK = [['PHOTOGRAPHY', 7], ['PHOTOGRAPHY', 7], ['PROVISIONS', 7], ['BOOKSTORE', 7], ['BOOKSTORE', 7]];

const THICK = 0.3;
const DOOR = { pier: 0.5, width: 1.6, gap: 0.4, height: 2.4 };
const COUNTER = 1;
const WALL = '#f4efe2';
const TRIM = '#5a3a32';

export function buildShops(THREE, kit) {
  const group = new THREE.Group();
  const colliders = [];
  const { minX, maxX, minZ, maxZ, height } = SHOPS;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;

  const box = (x, y, z, width, tall, depth, color) =>
    kit.addBox(group, null, { x, y, z, width, height: tall, depth, color, solid: false });
  // A piece standing on the ground that nobody walks through
  const solid = (x, z, width, depth, tall, color) => {
    box(x, tall / 2, z, width, tall, depth, color);
    colliders.push({ x, z, width, depth, height: tall });
  };

  // ---- Floor, roof, end walls and the wall between the two rows ----
  box(midX, 0.03, midZ, maxX - minX, 0.06, maxZ - minZ, '#d9d3c4');
  box(midX + 0.25, height + 0.15, midZ, maxX - minX + 1.5, 0.3, maxZ - minZ + 0.4, '#8d3b32');
  for (const z of [minZ + THICK / 2, maxZ - THICK / 2]) solid(midX, z, maxX - minX, THICK, height, WALL);
  solid(midX, midZ, THICK, maxZ - minZ, height, WALL);

  // ---- Each shop: a doorway, then a counter to buy over, with its name above ----
  const row = (shops, x, way) => {
    let far = maxZ;
    for (const [sign, length] of shops) {
      const near = far - length;
      const along = (from, to, tall, color = WALL, width = THICK) =>
        solid(x, far - (from + to) / 2, width, to - from, tall, color);
      const counterFrom = DOOR.pier + DOOR.width + DOOR.gap;
      const counterTo = length - DOOR.pier;

      along(0, DOOR.pier, height);
      along(DOOR.pier + DOOR.width, counterFrom, height);
      along(counterTo, length, height);
      along(counterFrom, counterTo, COUNTER);
      box(x + way * 0.1, COUNTER + 0.05, far - (counterFrom + counterTo) / 2, THICK + 0.3, 0.1, counterTo - counterFrom, TRIM);
      box(x, (DOOR.height + height) / 2, (near + far) / 2, THICK, height - DOOR.height, length, WALL);
      kit.addSign(group, { text: sign, x: x + way * THICK / 2, y: (DOOR.height + height) / 2, z: (near + far) / 2, faces: way > 0 ? '+x' : '-x', width: 3.8 });

      // Walls between neighbours
      if (near > minZ) solid((x + midX) / 2, near, Math.abs(x - midX), THICK, height, WALL);
      far = near;
    }
  };
  row(FRONT, maxX - THICK / 2, 1);
  row(BACK, minX + THICK / 2, -1);

  return { group, colliders, zones: [{ level: 0, bounds: { minX, maxX, minZ, maxZ }, ceilingY: height }] };
}
