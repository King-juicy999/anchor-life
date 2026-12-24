// Back of Fac: the Zenith Bank with its ATMs and generator, the tiled tables and the metal bench.
// Unscaled campus metres. The gate side wall is at +z, the west wall at x = -120.
export const BANK = { minX: -104, maxX: -94, minZ: 154.5, maxZ: 160.4, height: 4.5 };
export const ATMS = [-102.3, -99.3];
export const TABLES = [[-89, 122], [-81, 122], [-85, 129]]; // left, right, front
export const BENCH = { x: -118.6, minZ: 119, maxZ: 129 };

const SEAT = 0.3; // same seat height as the sports benches

export function buildBackYard(THREE, kit) {
  const group = new THREE.Group();
  const colliders = [];
  const seats = [];

  const box = (x, y, z, width, height, depth, color) =>
    kit.addBox(group, null, { x, y, z, width, height, depth, color, solid: false });
  const block = (x, z, width, depth, height) => colliders.push({ x, z, width, depth, height });

  // ---- Bank and vault, built into the gate side wall ----
  const { minX, maxX, minZ, maxZ, height } = BANK;
  const depth = maxZ - minZ;
  const midZ = (minZ + maxZ) / 2;
  box((minX + maxX - 3) / 2, height / 2, midZ, maxX - minX - 3, height, depth, '#f4efe2');
  box(maxX - 1.5, height / 2, midZ, 3, height, depth, '#9a9fa6');
  box((minX + maxX) / 2, height + 0.15, midZ, maxX - minX + 0.4, 0.3, depth + 0.4, '#b3202a');
  block((minX + maxX) / 2, midZ, maxX - minX, depth, height);
  kit.addSign(group, { text: 'ZENITH BANK', x: -100.5, y: 3.7, z: minZ, faces: '-z', width: 5.6, background: '#b3202a', color: '#ffffff' });
  kit.addSign(group, { text: 'VAULT', x: maxX - 1.5, y: 3.2, z: minZ, faces: '-z', width: 2 });
  box(maxX - 1.5, 1.2, minZ - 0.06, 1.8, 2.4, 0.12, '#4a4f57');
  box(maxX - 1.5, 1.2, minZ - 0.16, 0.7, 0.12, 0.08, '#d9dee5');
  box(maxX - 1.5, 1.2, minZ - 0.16, 0.12, 0.7, 0.08, '#d9dee5');

  const atms = ATMS.map((x, i) => {
    box(x, 0.95, minZ - 0.25, 1.2, 1.9, 0.5, '#b3202a');
    box(x, 1.45, minZ - 0.52, 0.7, 0.45, 0.04, '#7fd0e8');
    box(x, 1.02, minZ - 0.6, 0.7, 0.08, 0.2, '#d9dee5');
    box(x + 0.42, 1.2, minZ - 0.52, 0.16, 0.05, 0.04, '#222222');
    box(x, 0.65, minZ - 0.52, 0.55, 0.08, 0.04, '#222222');
    box(x, 2.3, minZ - 0.4, 1.5, 0.22, 0.9, '#f4efe2');
    block(x, minZ - 0.25, 1.2, 0.5, 1.9);
    return { id: `atm_${i}`, x, z: minZ - 0.9 };
  });

  // ---- Generator, set into the same wall right beside the bank ----
  box(minX - 2, 1.1, 158.6, 4, 2.2, 3.2, '#d68910');
  for (let i = 0; i < 6; i++) box(minX - 3.2 + i * 0.3, 1.2, 156.96, 0.14, 1.4, 0.08, '#222222');
  box(minX - 1, 1.5, 156.96, 1, 0.7, 0.08, '#4a4f57');
  box(minX - 3.3, 2.8, 158.8, 0.25, 1.2, 0.25, '#222222');
  box(minX, 2.3, 158.6, 0.9, 0.22, 0.22, '#222222');
  block(minX - 2, 158.6, 4, 3.2, 2.2);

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

  return { group, colliders, seats, atms, landmarks: [{ name: 'Back of Fac', x: -85, z: 140 }] };
}
