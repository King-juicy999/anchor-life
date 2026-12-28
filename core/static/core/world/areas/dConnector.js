// D Block 1, the connector between Blocks D and E: a printing corner on the left of the ground floor
// and the stairs at the back. Unscaled campus metres.
import { printer as copier } from './printShop.js';

export const D_ONE = { minX: -22, maxX: -6, minZ: 40.5, maxZ: 51 };

const { minX, maxX, minZ, maxZ } = D_ONE;
const MID = (minZ + maxZ) / 2;
const WALL = 0.3;
const BACK = -17;                       // the wall between the office and the stairs
const OPENING = 6;                      // wide enough to see the stairs from the front door
const STAIR = { steps: 12, going: 0.36, width: 1.7, foot: 48.6, lowerX: -19.15, upperX: -20.85 };
const DOOR = { width: 3.2, height: 4.2 };
const SEAT = 0.3;
const TABLE = 0.55;                     // top of the work tables

export function buildDConnector(THREE, kit, data) {
  const { floorHeight } = data;
  const style = data.buildings.find(b => b.id === 46);
  const group = new THREE.Group();
  const colliders = [];
  const seats = [];

  // y is the underside, so things can be stacked by their heights
  const box = (x, y, z, width, height, depth, color) =>
    kit.addBox(group, null, { x, y: y + height / 2, z, width, height, depth, color, solid: false });
  const block = (x, z, width, depth, height) => colliders.push({ x, z, width, depth, height, level: 0 });
  const wall = (x, z, width, depth, color = style.wall) => {
    box(x, 0, z, width, floorHeight, depth, color);
    block(x, z, width, depth, floorHeight);
  };

  // ---- Upper floors, the same outside as before, standing on the open ground floor ----
  const upper = new THREE.Group();
  upper.position.y = floorHeight;
  group.add(upper);
  kit.addBuilding(upper, [], {
    points: [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ], [minX, minZ]],
    holes: [], floors: style.floors - 1, floorHeight, wall: style.wall, roof: style.roof
  });

  // ---- Floor, ceiling and walls ----
  const depth = maxX - minX;
  const width = maxZ - minZ;
  box((minX + maxX) / 2, 0, MID, depth, 0.06, width, '#d9d3c4');
  box((minX + maxX) / 2, floorHeight - 0.1, MID, depth, 0.1, width, '#f7f5ee');
  wall((minX + maxX) / 2, minZ + WALL / 2, depth, WALL);
  wall((minX + maxX) / 2, maxZ - WALL / 2, depth, WALL);
  wall(minX + WALL / 2, MID, WALL, width);

  // Front: the door in the middle with a wide glass window on each side
  const front = maxX - WALL / 2;
  const side = (width - DOOR.width) / 2;
  const glass = new THREE.MeshBasicMaterial({ color: '#9cc4e4', transparent: true, opacity: 0.22, depthWrite: false });
  for (const [from, to] of [[minZ, minZ + side], [maxZ - side, maxZ]]) {
    const z = (from + to) / 2;
    box(front, 0, z, WALL, 0.9, to - from, style.wall);                              // sill
    box(front, 3.2, z, WALL, floorHeight - 3.2, to - from, style.wall);               // above the window
    for (const end of [from + 0.25, to - 0.25]) box(front, 0.9, end, WALL, 2.3, 0.5, style.wall);
    for (const y of [0.9, 3.12]) box(front, y, z, 0.12, 0.08, to - from - 1, '#f6f5f0');
    for (const at of [from + 0.54, z, to - 0.54]) box(front, 0.9, at, 0.12, 2.3, 0.08, '#f6f5f0');
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.3, to - from - 1), glass);
    pane.position.set(front, 2.05, z);
    group.add(pane);
    block(front, z, WALL, to - from, floorHeight);
  }
  box(front, DOOR.height, MID, WALL, floorHeight - DOOR.height, DOOR.width, style.wall);
  const door = kit.addDoor(group, {
    id: 'd1_door', x: front, z: MID, nx: 1, nz: 0, angle: Math.PI / 2,
    width: DOOR.width, height: DOOR.height, level: 0, glass: true, noCanopy: true
  });
  kit.addSign(group, { text: 'D BLOCK 1  PRINTING', x: maxX + 0.1, y: floorHeight + 0.2, z: MID, faces: '+x', width: 5.6 });

  // Wall to the stairs, open across the middle
  for (const [from, to] of [[minZ, MID - OPENING / 2], [MID + OPENING / 2, maxZ]]) {
    wall(BACK, (from + to) / 2, 0.2, to - from, '#f3efe4');
  }
  box(BACK, 3.4, MID, 0.2, floorHeight - 3.4, OPENING, '#f3efe4');

  // ---- Stairs: up to a half landing, then back the other way. Not climbable yet ----
  const rise = floorHeight / 2 / STAIR.steps;
  const run = STAIR.steps * STAIR.going;
  const head = STAIR.foot - run;                                    // where the half landing starts
  for (let i = 0; i < STAIR.steps; i++) {
    const height = (i + 1) * rise;
    const offset = (i + 0.5) * STAIR.going;
    box(STAIR.lowerX, 0, STAIR.foot - offset, STAIR.width, height, STAIR.going, '#b9b6ae');
    box(STAIR.upperX, floorHeight / 2 + height - 0.25, head + offset, STAIR.width, 0.25, STAIR.going, '#b9b6ae');
  }
  const landing = { minX: STAIR.upperX - STAIR.width / 2, maxX: STAIR.lowerX + STAIR.width / 2 };
  box((landing.minX + landing.maxX) / 2, floorHeight / 2 - 0.2, (minZ + head) / 2 + WALL / 2,
    landing.maxX - landing.minX, 0.2, head - minZ - WALL, '#b9b6ae');

  // Handrail on the open side of the lower flight
  const railX = landing.maxX - 0.06;
  for (let i = 1; i < STAIR.steps; i += 2) {
    box(railX, (i + 1) * rise, STAIR.foot - (i + 0.5) * STAIR.going, 0.06, 0.6, 0.06, '#2b2d31');
  }
  const rail = box(railX, floorHeight / 4 + 0.6, STAIR.foot - run / 2, 0.08, 0.08, Math.hypot(run, floorHeight / 2), '#5a3a22');
  rail.rotation.x = Math.atan2(floorHeight / 2, run);
  block((landing.minX + landing.maxX) / 2, (minZ + STAIR.foot) / 2, landing.maxX - landing.minX, STAIR.foot - minZ, floorHeight);

  // ---- Furniture, all in the left corner as you walk in ----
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
    box(x, SEAT - 0.06, z, 0.42, 0.06, 0.42, '#1f5fa8');
    box(x, 0, z, 0.08, SEAT - 0.06, 0.08, '#2b2d31');
    box(x - ahead.x * 0.2, SEAT, z - ahead.z * 0.2, Math.abs(ahead.z) > 0.5 ? 0.42 : 0.05, 0.42,
      Math.abs(ahead.x) > 0.5 ? 0.42 : 0.05, '#1f5fa8');
    seats.push({ x, y: 0, z, facing, back: true });
  };

  const leftWall = maxZ - WALL;

  // Work table along the left wall, printers at both ends and laptops between them
  const tableZ = leftWall - 0.45;
  table(-9.5, tableZ, 4.2, 0.8);
  for (const x of [-11.2, -7.8]) printer(x, tableZ, Math.PI);
  for (const x of [-10.1, -8.9]) {
    laptop(x, tableZ, Math.PI);
    chair(x, tableZ - 0.8, 0);
  }

  // The two big copiers, side by side on the same wall: black and white, then colour
  for (const [x, colour] of [[-12.35, false], [-13.15, true]]) {
    copier(turned(x, leftWall - 0.27, Math.PI / 2), 0, 0, 1, colour);
    block(x, leftWall - 0.27, 0.6, 0.47, 0.85);
  }

  // The attendants' counter across the end of the corner, their chairs backing onto the stairs
  table(-14.2, leftWall - 1.65, 0.7, 3.3);
  printer(-14.2, leftWall - 0.5, -Math.PI / 2);
  for (const z of [leftWall - 2.6, leftWall - 1.4]) {
    laptop(-14.2, z, -Math.PI / 2);
    chair(-14.95, z, Math.PI / 2);
  }

  // Waiting chairs under the front window, facing into the room
  for (const z of [maxZ - 1.1, maxZ - 1.9, maxZ - 2.7]) chair(maxX - 0.9, z, -Math.PI / 2);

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
  for (const x of [-9, -13, -19.5]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 2.4), new THREE.MeshBasicMaterial({ color: '#fff8dc' }));
    panel.position.set(x, floorHeight - 0.13, MID);
    group.add(panel);
  }

  return {
    group, colliders, seats, doors: [door],
    zones: [{ level: 0, bounds: D_ONE, ceilingY: floorHeight - 0.1 }],
    landmarks: [{ name: 'D Block 1 Printing', x: maxX + 3, z: MID }]
  };
}
