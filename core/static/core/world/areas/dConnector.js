// D Block 1, the connector between Blocks D and E: a cyber cafe by the front window on the right,
// and the stairs close behind it on the back wall. Unscaled campus metres, sized against a 1.76 m student.
import { printer as copier } from './printShop.js';
import { addRail } from './lawHalls.js';

export const D_ONE = { minX: -15, maxX: -6, minZ: 39, maxZ: 51 };

const { minX, maxX, minZ, maxZ } = D_ONE;
const WALL = 0.3;
const STAIR = { steps: 12, going: 0.36, width: 1.7, landing: 2 };
const DOOR = { z: 46.6, width: 2.4, height: 3.4 };     // 2.1 m leaves under the top light
const WINDOW = { z: 42.3, width: 3, sill: 1, top: 2.4 };
const BENCH = { from: 40.1, to: 44.6, depth: 0.7 };
const SEAT = 0.47;                      // matches the sitting pose of the character
const TABLE = 0.76;                     // top of the work tables
const COPIER = 1.3;                     // office copiers stand a little over a metre

export function buildDConnector(THREE, kit, data) {
  const { floorHeight } = data;
  const style = data.buildings.find(b => b.id === 46);
  const group = new THREE.Group();
  const colliders = [];
  const seats = [];
  const surfaces = [];

  // y is the underside, so things can be stacked by their heights
  const box = (x, y, z, width, height, depth, color) =>
    kit.addBox(group, null, { x, y: y + height / 2, z, width, height, depth, color, solid: false });
  const block = (x, z, width, depth, height, level = 0) => colliders.push({ x, z, width, depth, height, level });
  const wall = (x, z, width, depth, color = style.wall) => {
    box(x, 0, z, width, floorHeight, depth, color);
    block(x, z, width, depth, floorHeight);
  };
  // Side and back walls run up past the first floor
  const tallWall = (x, z, width, depth) => {
    box(x, 0, z, width, floorHeight * 2, depth, style.wall);
    block(x, z, width, depth, floorHeight * 2, 'all');
  };

  // ---- Upper floors, the same outside as before, standing on the two open floors ----
  const upper = new THREE.Group();
  upper.position.y = floorHeight * 2;
  group.add(upper);
  kit.addBuilding(upper, [], {
    points: [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ], [minX, minZ]],
    holes: [], floors: style.floors - 2, floorHeight, wall: style.wall, roof: style.roof
  });

  // ---- Floor, ceiling and walls ----
  const depth = maxX - minX;
  const width = maxZ - minZ;
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;
  box(midX, 0, midZ, depth, 0.06, width, '#d9d3c4').userData.mirror = true;
  box(midX, floorHeight * 2 - 0.1, midZ, depth, 0.1, width, '#f7f5ee');
  tallWall(midX, minZ + WALL / 2, depth, WALL);
  tallWall(midX, maxZ - WALL / 2, depth, WALL);
  tallWall(minX + WALL / 2, midZ, WALL, width);

  // Front: one window on the right, then the door. The rest is solid wall
  const front = maxX - WALL / 2;
  const glass = new THREE.MeshBasicMaterial({ color: '#9cc4e4', transparent: true, opacity: 0.22, depthWrite: false });
  const from = WINDOW.z - WINDOW.width / 2;
  const to = WINDOW.z + WINDOW.width / 2;
  const tall = WINDOW.top - WINDOW.sill;
  box(front, 0, WINDOW.z, WALL, WINDOW.sill, WINDOW.width, style.wall);
  box(front, WINDOW.top, WINDOW.z, WALL, floorHeight - WINDOW.top, WINDOW.width, style.wall);
  for (const y of [WINDOW.sill, WINDOW.top - 0.06]) box(front, y, WINDOW.z, 0.12, 0.06, WINDOW.width, '#f6f5f0');
  for (const at of [from + 0.03, WINDOW.z, to - 0.03]) box(front, WINDOW.sill, at, 0.12, tall, 0.06, '#f6f5f0');
  const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, tall, WINDOW.width), glass);
  pane.position.set(front, WINDOW.sill + tall / 2, WINDOW.z);
  pane.userData.sunshaft = { into: [-1, 0], reach: 6 };
  group.add(pane);
  block(front, WINDOW.z, WALL, WINDOW.width, floorHeight);
  wall(front, (minZ + from) / 2, WALL, from - minZ);

  const doorEdges = [DOOR.z - DOOR.width / 2, DOOR.z + DOOR.width / 2];
  for (const [start, end] of [[to, doorEdges[0]], [doorEdges[1], maxZ]]) wall(front, (start + end) / 2, WALL, end - start);
  box(front, DOOR.height, DOOR.z, WALL, floorHeight - DOOR.height, DOOR.width, style.wall);
  const door = kit.addDoor(group, {
    id: 'd1_door', x: front, z: DOOR.z, nx: 1, nz: 0, angle: Math.PI / 2,
    width: DOOR.width, height: DOOR.height, level: 0, glass: true, noCanopy: true
  });
  kit.addSign(group, { text: 'D BLOCK 1  PRINTING', x: maxX + 0.1, y: floorHeight + 0.2, z: DOOR.z, faces: '+x', width: 5.6 });

  // ---- Stairs against the back wall, up to the half landing and back to the first floor ----
  const stone = '#c9c0a8';
  const half = floorHeight / 2;
  const rise = half / STAIR.steps;
  const head = minZ + WALL + STAIR.landing;                         // where the half landing ends
  const foot = head + STAIR.steps * STAIR.going;
  const inner = minX + WALL;                                        // face of the back wall
  const middle = inner + STAIR.width;                                // between the two flights
  const outer = middle + STAIR.width;                               // the side facing the room
  for (let i = 0; i < STAIR.steps; i++) {
    const height = (i + 1) * rise;
    const offset = (i + 0.5) * STAIR.going;
    box(middle + STAIR.width / 2, 0, foot - offset, STAIR.width, height, STAIR.going, stone);
    box(inner + STAIR.width / 2, half + height - 0.5, head + offset, STAIR.width, 0.5, STAIR.going, stone);
  }
  box((inner + outer) / 2, 0, head - STAIR.landing / 2, outer - inner, half, STAIR.landing, stone);
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  for (const x of [outer - 0.06, middle]) {
    addRail(THREE, kit, group, point(x, 0, foot), point(x, half, head));
  }
  addRail(THREE, kit, group, point(middle, half, head), point(middle, floorHeight, foot));
  surfaces.push(
    { minX: middle, maxX: outer, minZ: head, maxZ: foot, axis: 'z', x0: foot, y0: 0, x1: head, y1: half },
    { minX: inner, maxX: outer, minZ: minZ + WALL, maxZ: head, y: half }
  );
  // The open side is fenced, and the two flights are kept apart
  block(outer - 0.05, (minZ + foot) / 2, 0.1, foot - minZ, floorHeight);
  block(middle, (head + foot) / 2, 0.1, foot - head, floorHeight, 0);
  surfaces.push({ minX: inner, maxX: middle, minZ: head, maxZ: foot, axis: 'z', x0: head, y0: half, x1: foot, y1: floorHeight });

  // ---- First floor, open above the second flight ----
  const floor = (x0, x1, z0, z1) => {
    box((x0 + x1) / 2, floorHeight - 0.1, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, '#d9d3c4');
    surfaces.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, y: floorHeight });
  };
  floor(middle, maxX, minZ, maxZ);
  floor(minX, middle, minZ, head);
  floor(minX, middle, foot, maxZ);
  block(middle, (head + foot) / 2, 0.1, foot - head, floorHeight * 2, 1);
  block((inner + middle) / 2, head, STAIR.width, 0.1, floorHeight * 2, 1);
  addRail(THREE, kit, group, point(middle, floorHeight, head), point(middle, floorHeight, foot));
  addRail(THREE, kit, group, point(inner, floorHeight, head), point(middle, floorHeight, head));
  // Front wall upstairs, with a window over the one below
  const face = maxX - WALL / 2;
  for (const [y, height, z, long] of [
    [floorHeight, WINDOW.sill, midZ, width],
    [floorHeight + WINDOW.top, floorHeight - WINDOW.top, midZ, width],
    [floorHeight + WINDOW.sill, WINDOW.top - WINDOW.sill, (minZ + WINDOW.z - WINDOW.width / 2) / 2, WINDOW.z - WINDOW.width / 2 - minZ],
    [floorHeight + WINDOW.sill, WINDOW.top - WINDOW.sill, (maxZ + WINDOW.z + WINDOW.width / 2) / 2, maxZ - WINDOW.z - WINDOW.width / 2]
  ]) box(face, y, z, WALL, height, long, style.wall);
  block(face, midZ, WALL, width, floorHeight * 2, 1);

  // ---- Furniture, all on the right as you walk in ----
  // A table with legs at its corners
  const table = (x, z, length, breadth) => {
    box(x, TABLE - 0.05, z, length, 0.05, breadth, '#8b5a2b');
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      box(x + dx * (length / 2 - 0.08), 0, z + dz * (breadth / 2 - 0.08), 0.07, TABLE - 0.05, 0.07, '#2b2d31');
    }
    block(x, z, length, breadth, TABLE);
  };
  // Draws something around its own centre and turns it to face the given way, as for a seat
  const turned = (x, z, facing) => {
    const part = new THREE.Group();
    part.position.set(x, 0, z);
    part.rotation.y = facing;
    group.add(part);
    return (dx, y, dz, width, height, depth, color) =>
      kit.addBox(part, null, { x: dx, y: y + height / 2, z: dz, width, height, depth, color, solid: false });
  };
  const printer = (x, z, facing) => {
    const draw = turned(x, z, facing);
    draw(0, TABLE, 0, 0.55, 0.22, 0.42, '#e8e8e4');
    draw(0, TABLE + 0.22, -0.04, 0.5, 0.06, 0.32, '#3a3d42');
    draw(0, TABLE + 0.04, 0.24, 0.34, 0.02, 0.14, '#fdfdfa');
    draw(0.16, TABLE + 0.17, 0.215, 0.12, 0.04, 0.01, '#4d8fd6');
  };
  // An open laptop, facing whoever is using it
  const laptop = (x, z, facing) => {
    const draw = turned(x, z, facing);
    draw(0, TABLE, 0.08, 0.36, 0.02, 0.25, '#4a4f57');
    draw(0, TABLE + 0.02, -0.06, 0.36, 0.24, 0.02, '#2b2d31');
    draw(0, TABLE + 0.035, -0.048, 0.32, 0.2, 0.005, '#4d8fd6');
  };
  // A chair with its back behind the sitter. facing is the way the sitter looks, as for any seat
  const chair = (x, z, facing) => {
    const ahead = { x: Math.sin(facing), z: Math.cos(facing) };
    box(x, SEAT - 0.06, z, 0.46, 0.06, 0.46, '#1f5fa8');
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) box(x + dx, 0, z + dz, 0.05, SEAT - 0.06, 0.05, '#2b2d31');
    box(x - ahead.x * 0.22, SEAT, z - ahead.z * 0.22, Math.abs(ahead.z) > 0.5 ? 0.46 : 0.05, 0.45,
      Math.abs(ahead.x) > 0.5 ? 0.46 : 0.05, '#1f5fa8');
    seats.push({ x, y: 0, z, facing, back: true });
  };

  // The bench under the window, two attendants behind it facing out
  const benchX = maxX - WALL - BENCH.depth / 2;
  table(benchX, (BENCH.from + BENCH.to) / 2, BENCH.depth, BENCH.to - BENCH.from);
  for (const z of [BENCH.from + 0.45, BENCH.to - 0.45]) printer(benchX, z, -Math.PI / 2);
  for (const z of [41.6, 43.1]) {
    laptop(benchX, z, -Math.PI / 2);
    chair(benchX - 0.8, z, Math.PI / 2);
  }

  // ---- Behind the attendants, what a cyber cafe keeps within reach ----
  const shelfX = -9.3;
  const shelfFrom = 40.2;
  const shelfTo = 44.2;
  const shelfZ = (shelfFrom + shelfTo) / 2;
  for (const z of [shelfFrom, shelfZ, shelfTo]) box(shelfX, 0, z, 0.5, 1.5, 0.05, '#6b4a2f');
  for (const y of [0.05, 0.55, 1.05, 1.47]) box(shelfX, y, shelfZ, 0.5, 0.03, shelfTo - shelfFrom, '#8b5a2b');
  block(shelfX, shelfZ, 0.5, shelfTo - shelfFrom, 1.5);

  // Reams of paper on the bottom shelf
  for (let i = 0; i < 9; i++) {
    const z = shelfFrom + 0.3 + i * 0.42;
    for (let stack = 0; stack < 1 + (i % 3); stack++) {
      box(shelfX, 0.08 + stack * 0.09, z, 0.3, 0.08, 0.22, '#f4f4ee');
      box(shelfX + 0.151, 0.1 + stack * 0.09, z, 0.004, 0.04, 0.22, '#2f6fb3');
    }
  }
  // Box files in the middle
  const files = ['#b33a3a', '#1f5fa8', '#2f7d4f', '#d9a62e'];
  for (let i = 0; i < 30; i++) {
    const z = shelfFrom + 0.16 + i * 0.125;
    if (Math.abs(z - shelfZ) > 0.08) box(shelfX, 0.58, z, 0.3, 0.34, 0.1, files[i % files.length]);
  }
  // Ink bottles, then a laminator and a binding machine on the upper shelf and top
  for (const [i, ink] of ['#111111', '#00a3e0', '#e5007d', '#ffd200'].entries()) {
    box(shelfX, 1.08, shelfFrom + 0.35 + i * 0.22, 0.12, 0.2, 0.12, ink);
  }
  box(shelfX, 1.08, shelfZ + 1.1, 0.26, 0.12, 0.5, '#d4d4ce');
  box(shelfX, 1.5, shelfFrom + 0.8, 0.36, 0.22, 0.5, '#3a3d42');
  box(shelfX + 0.1, 1.72, shelfFrom + 0.8, 0.05, 0.05, 0.56, '#c3c8ce');
  box(shelfX, 1.5, shelfTo - 0.8, 0.3, 0.14, 0.45, '#5d6168');

  // The two big copiers against the right wall: black and white, then colour
  const copierZ = minZ + WALL + 0.31;
  for (const [x, colour] of [[-7.5, false], [-8.5, true]]) {
    const part = new THREE.Group();
    part.position.set(x, 0, copierZ);
    part.rotation.y = -Math.PI / 2;
    part.scale.setScalar(COPIER);
    group.add(part);
    copier((dx, y, dz, width, height, depth, color) =>
      kit.addBox(part, null, { x: dx, y: y + height / 2, z: dz, width, height, depth, color, solid: false }), 0, 0, 1, colour);
    block(x, copierZ, 0.6 * COPIER, 0.47 * COPIER, 0.85 * COPIER);
  }
  kit.addSign(group, { text: 'PRINT  COPY  SCAN  BIND', x: -8, y: 2.2, z: minZ + WALL + 0.02, faces: '+z', width: 3.2 });

  // The office lights itself, so it is bright at night without slowing the game with more lamps
  const lit = new Map();
  group.traverse(mesh => {
    if (!mesh.isMesh || upper.getObjectById(mesh.id) || !mesh.material.isMeshLambertMaterial) return;
    if (!lit.has(mesh.material)) {
      const copy = mesh.material.clone();
      copy.emissive.copy(copy.color).multiplyScalar(0.28);
      lit.set(mesh.material, copy);
    }
    mesh.material = lit.get(mesh.material);
  });
  for (const [x, z] of [[-8, 42], [-8, 48], [-12.5, 42], [-12.5, 48]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 2.4), new THREE.MeshBasicMaterial({ color: '#fff8dc' }));
    panel.material.userData.glow = 2.4;
    panel.userData.shaft = floorHeight - 0.2;
    panel.position.set(x, floorHeight - 0.13, z);
    group.add(panel);
  }

  return {
    group, colliders, seats, surfaces, doors: [door],
    zones: [{ level: 0, bounds: D_ONE, ceilingY: floorHeight * 2 - 0.1 }, { level: 1, bounds: D_ONE, ceilingY: floorHeight * 2 - 0.1 }],
    landmarks: [{ name: 'D Block 1 Printing', x: maxX + 3, z: DOOR.z }]
  };
}
