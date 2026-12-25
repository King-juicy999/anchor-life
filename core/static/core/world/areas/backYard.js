// Back of Fac: the FCMB and Zenith banks with their ATMs, the generator, the tiled tables, the
// metal bench, the blue wall and the wall with the black gate.
// Unscaled campus metres. The gate side wall is at +z, the west wall at x = -120.
export const BANKS = [
  { id: 'fcmb', sign: 'FCMB', colour: '#4b2a83', minX: -84, maxX: -74, atms: [-81, -77] },
  { id: 'zenith', sign: 'ZENITH BANK', colour: '#b3202a', minX: -74, maxX: -64, atms: [-72.3, -69.3], vault: 3 }
];
export const BANK_Z = { minZ: 155.7, maxZ: 161.6, height: 4.5 };
export const GENERATOR = { minX: -64, maxX: -60 };
export const BLUE_WALL = { x: -59.6, minZ: 144, maxZ: 161.7, gateZ: 151 }; // its gate is never used
export const BLACK_GATE = { x: -43, minZ: 152, maxZ: 162.2, z: 157, width: 4 };
export const TABLES = [[-76, 142], [-68, 142], [-72, 148]]; // left, right, front
export const BENCH = { x: -118.6, minZ: 119, maxZ: 129 };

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

  // ---- Generator, between Zenith and the blue wall, set into the gate side wall ----
  const middleX = (GENERATOR.minX + GENERATOR.maxX) / 2;
  box(middleX, 1.1, 159.8, GENERATOR.maxX - GENERATOR.minX, 2.2, 3.4, '#d68910');
  for (let i = 0; i < 6; i++) box(middleX - 1.2 + i * 0.3, 1.2, 158.06, 0.14, 1.4, 0.08, '#222222');
  box(middleX + 1, 1.5, 158.06, 1, 0.7, 0.08, '#4a4f57');
  box(middleX - 1.3, 2.8, 160, 0.25, 1.2, 0.25, '#222222');
  block(middleX, 159.8, GENERATOR.maxX - GENERATOR.minX, 3.4, 2.2);

  // ---- The blue wall and the black gate wall ----
  const wall = (x, from, to, color) => {
    box(x, 1.6, (from + to) / 2, 0.8, 3.2, to - from, color);
    block(x, (from + to) / 2, 0.8, to - from, 3.2);
  };
  wall(BLUE_WALL.x, BLUE_WALL.minZ, BLUE_WALL.maxZ, '#2f6fd0');
  for (const side of [-1, 1]) box(BLUE_WALL.x, 1.45, BLUE_WALL.gateZ + side * 1, 0.96, 2.9, 1.9, '#141416');

  const { x: gateX, z: gateZ, width } = BLACK_GATE;
  wall(gateX, BLACK_GATE.minZ, gateZ - width / 2, '#d9d4c7');
  wall(gateX, gateZ + width / 2, BLACK_GATE.maxZ, '#d9d4c7');
  // Two black leaves on hinges. The holder is turned so a leaf's x runs along the wall
  const holder = new THREE.Group();
  holder.position.set(gateX, 0, gateZ);
  holder.rotation.y = Math.PI / 2;
  group.add(holder);
  const [leftPivot, rightPivot] = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.x = side * width / 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width / 2, 2.9, 0.2), kit.material('#141416'));
    leaf.position.set(-side * width / 4, 1.45, 0);
    leaf.castShadow = true;
    pivot.add(leaf);
    holder.add(pivot);
    return pivot;
  });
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

  const trunk = new THREE.CylinderGeometry(0.18, 0.24, 3.4, 8);
  const leaves = new THREE.SphereGeometry(2.3, 12, 10);
  leaves.scale(1, 0.65, 1);
  const addMesh = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, kit.material(color));
    mesh.castShadow = true;
    mesh.position.set(x, y, z);
    group.add(mesh);
  };

  for (const [x, z] of TABLES) {
    tiles(x, 0.62, z, 2, 2);
    box(x, 0.2, z, 1.6, 0.4, 1.6, '#2b2d31');
    block(x, z, 2, 2, 0.62);
    addMesh(trunk, '#8b4513', x, 2.1, z);
    addMesh(leaves, '#228b22', x, 4.4, z);
    // Each bench faces the table and sits two people
    for (const [dx, dz, facing] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) {
      const bx = x + dx * 1.75;
      const bz = z + dz * 1.75;
      tiles(bx, SEAT, bz, dz ? 2 : 0.5, dz ? 0.5 : 2);
      for (const side of [-0.5, 0.5]) seats.push({ x: bx + Math.abs(dz) * side, y: 0, z: bz + Math.abs(dx) * side, facing });
    }
  }

  // ---- Metal bench against the west wall under one cover ----
  const { x, minZ: from, maxZ: to } = BENCH;
  const middle = (from + to) / 2;
  box(x, SEAT - 0.05, middle, 0.6, 0.1, to - from - 0.6, '#8d96a3');
  box(x - 0.45, 0.8, middle, 0.1, 0.5, to - from - 0.6, '#8d96a3');
  for (let z = from + 0.5; z <= to; z += 3) box(x, SEAT / 2 - 0.05, z, 0.12, SEAT - 0.1, 0.5, '#4a4f57');
  for (let z = from + 0.9; z <= to - 0.6; z += 1.2) seats.push({ x, y: 0, z, facing: Math.PI / 2 });
  for (const z of [from, to]) {
    box(x + 1.6, 1.5, z, 0.16, 3, 0.16, '#4a4f57');
    block(x + 1.6, z, 0.2, 0.2, 3);
  }
  box(x + 0.6, 3.05, middle, 2.6, 0.22, to - from + 0.6, '#8d96a3');

  return { group, colliders, seats, atms, doors, landmarks: [{ name: 'Back of Fac', x: -72, z: 134 }] };
}
