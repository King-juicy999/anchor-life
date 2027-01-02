// Back of Fac: the FCMB and Zenith banks with their ATMs, the generator, the shops, the tiled
// tables, the metal bench, the blue gate in the main wall, a low dividing wall and the wall with the brown gate.
// Unscaled campus metres. The gate side wall is at +z, the west wall at x = -102.
import { createPlants } from '../plants.js';
import { buildShops } from './shops.js';
import { buildGutter } from './gutter.js';
import { buildLongBuilding } from './longBuilding.js';
import { SUNK, buildSunken } from './sunken.js';
import { pavingMaterial } from '../paving.js';

export const BANKS = [
  { id: 'zenith', sign: 'ZENITH BANK', colour: '#b3202a', minX: -88, maxX: -78, atms: [-86.3, -83.3], vault: 3 },
  { id: 'fcmb', sign: 'FCMB', colour: '#4b2a83', minX: -78, maxX: -68, atms: [-75, -71] }
];
export const BANK_Z = { minZ: 155.7, maxZ: 161.6, height: 4.5 };
export const GENERATOR = { minX: -101.5, maxX: -97 }; // in the corner against the west wall
export const BLUE_GATE = { x: -65.8, z: 161, width: 3.2, angle: -0.029 }; // flat on the main wall, never used
export const DIVIDER = { x: -63.6, minZ: 144, maxZ: 161.7 };
export const BROWN_GATE = { x: -43, minZ: 152, maxZ: 162.2, z: 157, width: 4 };
// Beside the side wall of the shops (z = 125) with a walkway between. Seen from the faculty side:
// two at the back, one on each side, and one in front of them in the centre
export const TABLES = [[-87, 141.4], [-87, 130.4], [-78, 135.9]]; // left, right, front
const TABLE = { size: 4, bench: 4.4, depth: 0.85, gap: 0.5, top: 0.8, seat: 0.4 };
export const BENCH = { x: -100.6, minZ: 128, maxZ: 138 };
// Low enough to see over from the faculty balconies
const WALL = { height: 3, thickness: 1, color: '#bfe3e6' };

const SEAT = 0.3; // same seat height as the sports benches

export function buildBackYard(THREE, kit) {
  const group = new THREE.Group();
  const colliders = [];
  const seats = [];

  const box = (x, y, z, width, height, depth, color) =>
    kit.addBox(group, null, { x, y, z, width, height, depth, color, solid: false });
  const block = (x, z, width, depth, height) => colliders.push({ x, z, width, depth, height });

  // ---- The two banks, built into the gate side wall ----
  const { minZ, maxZ, height } = BANK_Z;
  const depth = maxZ - minZ;
  const midZ = (minZ + maxZ) / 2;
  const atms = [];
  for (const bank of BANKS) {
    const { id, sign, colour, minX, maxX, vault = 0 } = bank;
    const hall = maxX - vault;
    box((minX + hall) / 2, height / 2, midZ, hall - minX, height, depth, '#f4efe2');
    box((minX + maxX) / 2, height + 0.15, midZ, maxX - minX, 0.3, depth + 0.4, colour);
    block((minX + maxX) / 2, midZ, maxX - minX, depth, height);
    kit.addSign(group, { text: sign, x: (minX + hall) / 2, y: 3.7, z: minZ, faces: '-z', width: 5.6, background: colour, color: '#ffffff' });
    if (vault) {
      const x = maxX - vault / 2;
      box(x, height / 2, midZ, vault, height, depth, '#9a9fa6');
      kit.addSign(group, { text: 'VAULT', x, y: 3.2, z: minZ, faces: '-z', width: 2 });
      box(x, 1.2, minZ - 0.06, 1.8, 2.4, 0.12, '#4a4f57');
      box(x, 1.2, minZ - 0.16, 0.7, 0.12, 0.08, '#d9dee5');
      box(x, 1.2, minZ - 0.16, 0.12, 0.7, 0.08, '#d9dee5');
    }
    bank.atms.forEach((x, i) => {
      box(x, 0.95, minZ - 0.25, 1.2, 1.9, 0.5, colour);
      box(x, 1.45, minZ - 0.52, 0.7, 0.45, 0.04, '#7fd0e8');
      box(x, 1.02, minZ - 0.6, 0.7, 0.08, 0.2, '#d9dee5');
      box(x + 0.42, 1.2, minZ - 0.52, 0.16, 0.05, 0.04, '#222222');
      box(x, 0.65, minZ - 0.52, 0.55, 0.08, 0.04, '#222222');
      box(x, 2.3, minZ - 0.4, 1.5, 0.22, 0.9, '#f4efe2');
      block(x, minZ - 0.25, 1.2, 0.5, 1.9);
      atms.push({ id: `atm_${id}_${i}`, bank: id, x, z: minZ - 0.9 });
    });
  }

  // ---- Generator, west of Zenith, set into the gate side wall ----
  const middleX = (GENERATOR.minX + GENERATOR.maxX) / 2;
  box(middleX, 1.1, 159.8, GENERATOR.maxX - GENERATOR.minX, 2.2, 3.4, '#d68910');
  for (let i = 0; i < 6; i++) box(middleX - 1.2 + i * 0.3, 1.2, 158.06, 0.14, 1.4, 0.08, '#222222');
  box(middleX + 1, 1.5, 158.06, 1, 0.7, 0.08, '#4a4f57');
  box(middleX - 1.3, 2.8, 160, 0.25, 1.2, 0.25, '#222222');
  block(middleX, 159.8, GENERATOR.maxX - GENERATOR.minX, 3.4, 2.2);

  // ---- Gates ----
  // Two pillars and two barred leaves on hinges, a leaf's x running along the holder
  const gate = ({ x, z, width }, angle, color, trim, rail) => {
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.rotation.y = angle;
    group.add(holder);
    const add = (parent, px, up, w, h, depth, shade) =>
      kit.addBox(parent, null, { x: px, y: up, z: 0, width: w, height: h, depth, color: shade, solid: false });
    for (const side of [-1, 1]) {
      add(holder, side * (width / 2 + 0.3), 1.7, 0.6, 3.4, 1.3, color);
      add(holder, side * (width / 2 + 0.3), 3.55, 0.8, 0.3, 1.5, trim);
    }
    return [-1, 1].map(side => {
      const pivot = new THREE.Group();
      pivot.position.x = side * width / 2;
      holder.add(pivot);
      const leaf = width / 2;
      const part = (along, up, w, h, depth, shade) => add(pivot, -side * along, up, w, h, depth, shade);
      part(leaf / 2, 1.4, leaf, 2.6, 0.2, color);
      for (const up of [0.22, 1.2, 2.58]) part(leaf / 2, up, leaf, 0.22, 0.3, rail);
      for (const along of [0.07, leaf - 0.07]) part(along, 1.4, 0.14, 2.6, 0.32, rail);
      for (let along = 0.4; along < leaf - 0.2; along += 0.4) {
        part(along, 1.4, 0.07, 2.4, 0.28, rail);
        part(along, 2.92, 0.1, 0.45, 0.1, trim);
      }
      part(leaf - 0.3, 1.4, 0.12, 0.5, 0.45, trim);
      return pivot;
    });
  };

  // The blue gate matches the main gate
  gate(BLUE_GATE, BLUE_GATE.angle, '#1d2a4d', '#2f4170', '#2f4170');
  block(BLUE_GATE.x, BLUE_GATE.z, BLUE_GATE.width + 1.2, 0.6, 3.4);

  kit.addWall(group, colliders, { points: [[DIVIDER.x, DIVIDER.minZ], [DIVIDER.x, DIVIDER.maxZ]], ...WALL });

  const { x: gateX, z: gateZ, width, minZ: from0, maxZ: to0 } = BROWN_GATE;
  kit.addWall(group, colliders, { points: [[gateX, from0], [gateX, gateZ - width / 2 - 0.5]], ...WALL });
  kit.addWall(group, colliders, { points: [[gateX, gateZ + width / 2 + 0.5], [gateX, to0]], ...WALL });
  const [leftPivot, rightPivot] = gate(BROWN_GATE, Math.PI / 2, '#4a2c17', '#d4af37', '#d4af37');
  const doors = [{ id: 'yard_gate', name: 'gate', x: gateX, z: gateZ, width, height: 3, nx: 1, nz: 0, s: 1, leftPivot, rightPivot }];

  // ---- Black tiled tables, each with a shade tree and four benches ----
  // A slab covered in separate black tiles, the grey between them showing as grout
  const tiles = (x, top, z, width, depth) => {
    box(x, top - 0.13, z, width, 0.22, depth, '#6b6f75');
    const across = Math.round(width / 0.5);
    const along = Math.round(depth / 0.5);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < along; j++) {
        box(x - width / 2 + (i + 0.5) * width / across, top - 0.11, z - depth / 2 + (j + 0.5) * depth / along,
          width / across - 0.04, 0.22, depth / along - 0.04, '#141416');
      }
    }
  };

  const plants = createPlants(THREE);

  const { size, bench, depth: deep, gap: legroom, top, seat } = TABLE;
  const lift = seat - SEAT; // the sitting pose is made for a bench SEAT high
  const reach = size / 2 + legroom + deep / 2; // from the tree to the middle of a bench
  for (const [x, z] of TABLES) {
    tiles(x, top, z, size, size);
    box(x, (top - 0.1) / 2, z, size - 0.4, top - 0.1, size - 0.4, '#2b2d31');
    block(x, z, size, size, top);
    plants.tree(group, { x, z, scale: 2, seed: Math.round(x * 13 + z), bare: true });
    // Each bench faces the table and sits four people
    for (const [dx, dz, facing] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) {
      const bx = x + dx * reach;
      const bz = z + dz * reach;
      tiles(bx, seat, bz, dz ? bench : deep, dz ? deep : bench);
      box(bx, (seat - 0.1) / 2, bz, dz ? bench - 0.4 : deep - 0.2, seat - 0.1, dz ? deep - 0.2 : bench - 0.4, '#2b2d31');
      for (const side of [-1.5, -0.5, 0.5, 1.5]) seats.push({ x: bx + Math.abs(dz) * side, y: lift, z: bz + Math.abs(dx) * side, facing, lift });
    }
  }

  // ---- Metal bench against the west wall under one cover ----
  const { x, minZ: from, maxZ: to } = BENCH;
  const middle = (from + to) / 2;
  box(x, SEAT - 0.05, middle, 0.6, 0.1, to - from - 0.6, '#8d96a3');
  box(x - 0.45, 0.8, middle, 0.1, 0.5, to - from - 0.6, '#8d96a3');
  for (let z = from + 0.5; z <= to; z += 3) box(x, SEAT / 2 - 0.05, z, 0.12, SEAT - 0.1, 0.5, '#4a4f57');
  for (let z = from + 0.9; z <= to - 0.6; z += 1.2) seats.push({ x, y: 0, z, facing: Math.PI / 2, back: true });
  for (const z of [from, to]) {
    box(x + 1.6, 1.5, z, 0.16, 3, 0.16, '#4a4f57');
    block(x + 1.6, z, 0.2, 0.2, 3);
  }
  box(x + 0.6, 3.05, middle, 2.6, 0.22, to - from + 0.6, '#8d96a3');

  // Everything on the shops side stands on the lower ground
  for (const thing of group.children) if (thing.position.x < SUNK.maxX + 0.2) thing.position.y += SUNK.y;
  for (const seat of seats) seat.y += SUNK.y;

  const shops = buildShops(THREE, kit);
  shops.group.position.y = SUNK.y;
  group.add(shops.group);
  colliders.push(...shops.colliders);
  for (const zone of shops.zones) zone.ceilingY += SUNK.y;

  const long = buildLongBuilding(THREE, kit, SUNK.y);
  group.add(long.group);
  colliders.push(...long.colliders);
  seats.push(...long.seats);
  // The new stretch of campus wall stands on ground level, so close the drop under it
  box(-102, SUNK.y / 2, 125.85, 1, -SUNK.y, 71.7, '#8b9096');
  box(-121, SUNK.y / 2, 90, 39, -SUNK.y, 1, '#8b9096');

  // Built last, so the lowering above leaves them alone
  const surfaces = [buildGutter(THREE, group, box), buildSunken(THREE, group, box, pavingMaterial(THREE))];

  return { surfaces, group, colliders, seats, atms, doors, zones: [...shops.zones, ...long.zones], landmarks: [{ name: 'Back of Fac', x: -76, z: 134 }] };
}
