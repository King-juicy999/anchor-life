// The printing place at the far end of a faculty lobby: a customer bench, a counter with computers,
// printers along both side walls and a storage room behind a door. Unscaled campus metres, built
// where Block A stands and then moved with its block, like the block itself.
import { LAW_FLOOR_PLAN as PLAN } from './lawInterior.js';

const WEST = PLAN.lobbyWestX + 0.18;
const EAST = PLAN.maxX - 0.3;
const SOUTH = PLAN.maxZ - 0.3;
const BENCH_Z = 145.4;
const COUNTER_Z = 146.6;
const GAP = 1.9;               // the way in, between the counter and the rooms side wall
const STORE_Z = 149.4;
const STORE_DOOR = { x: (WEST + EAST) / 2, width: 2, height: 3.2 };

// A floor standing office copier, about 1.3 m tall in the world. facing is 1 or -1 along x
export function printer(place, x, z, facing, colour) {
  const box = (...part) => { place(...part).userData.coat = true; };
  const width = 0.6;          // along the wall
  const depth = 0.47;         // out from the wall
  const front = x + facing * (depth / 2 + 0.005);
  const body = colour ? '#e8e8e4' : '#d4d4ce';
  box(x, 0, z, depth, 0.52, width, body);
  for (const y of [0.1, 0.24, 0.38]) box(front, y, z, 0.01, 0.02, width * 0.7, '#3a3d42');   // paper drawers
  box(x, 0.52, z, depth - 0.14, 0.1, width - 0.1, '#3a3d42');                                  // output tray gap
  box(x + facing * 0.04, 0.53, z, depth - 0.1, 0.012, width * 0.45, '#fdfdfa');
  box(x, 0.62, z, depth, 0.14, width, body);                                                   // scanner
  box(x - facing * 0.03, 0.76, z, depth - 0.08, 0.09, width - 0.08, '#5d6168');                // feeder lid
  box(front + facing * 0.04, 0.72, z - width * 0.2, 0.09, 0.03, width * 0.35, '#1c1c1c');     // control panel
  if (colour) {
    for (const [i, ink] of ['#00a3e0', '#e5007d', '#ffd200'].entries()) {
      box(front, 0.67, z + 0.06 + i * 0.07, 0.01, 0.04, 0.05, ink);
    }
  }
}

export function buildPrintShop(THREE, kit, { dx = 0, dz = 0 }) {
  const group = new THREE.Group();
  group.position.set(dx, 0, dz);
  const colliders = [];
  const seats = [];

  // y is the underside, so things can be stacked by their heights
  const box = (x, y, z, width, height, depth, color) =>
    kit.addBox(group, null, { x, y: y + height / 2, z, width, height, depth, color, solid: false });
  const block = (x, z, width, depth, height) => colliders.push({ x: x + dx, z: z + dz, width, depth, height, level: 0 });

  // ---- Customer bench, facing the counter ----
  const benchX = (WEST + GAP + EAST) / 2;
  const benchWidth = 3.6;
  box(benchX, 0.24, BENCH_Z, benchWidth, 0.06, 0.45, '#8b5a2b');
  for (const side of [-1, 1]) box(benchX + side * (benchWidth / 2 - 0.2), 0, BENCH_Z, 0.1, 0.24, 0.4, '#2b2d31');
  block(benchX, BENCH_Z, benchWidth, 0.45, 0.3);
  for (const at of [-1.4, 0, 1.4]) seats.push({ x: benchX + at + dx, y: 0, z: BENCH_Z + dz, facing: 0 });

  // ---- Counter with computers ----
  const counterStart = WEST + GAP;
  const counterWidth = EAST - counterStart;
  const counterX = counterStart + counterWidth / 2;
  box(counterX, 0.52, COUNTER_Z, counterWidth, 0.06, 0.6, '#8b5a2b');
  box(counterX, 0, COUNTER_Z - 0.26, counterWidth, 0.52, 0.06, '#5a3a22');
  block(counterX, COUNTER_Z, counterWidth, 0.6, 0.58);
  // Screens face the staff behind the counter
  for (const at of [-1.6, 0, 1.6]) {
    const x = counterX + at;
    box(x, 0.58, COUNTER_Z - 0.08, 0.16, 0.02, 0.12, '#1c1c1c');
    box(x, 0.6, COUNTER_Z - 0.08, 0.04, 0.08, 0.03, '#1c1c1c');
    box(x, 0.68, COUNTER_Z - 0.08, 0.38, 0.25, 0.03, '#1c1c1c');
    box(x, 0.695, COUNTER_Z - 0.062, 0.34, 0.22, 0.008, '#4d8fd6');
    box(x, 0.58, COUNTER_Z + 0.14, 0.3, 0.02, 0.11, '#2b2d31');
  }

  // ---- Copiers along both side walls: colour on the east, black and white on the west ----
  const copier = (x, z, facing, colour) => {
    printer(box, x, z, facing, colour);
    block(x, z, 0.47, 0.6, 0.85);
  };
  for (const z of [147.7, 148.8]) copier(EAST - 0.27, z, -1, true);
  for (const z of [147.6, 148.3, 149]) copier(WEST + 0.25, z, 1, false);

  // ---- Storage room ----
  const wall = '#f3efe4';
  const jamb = STORE_DOOR.width / 2;
  for (const [from, to] of [[WEST, STORE_DOOR.x - jamb], [STORE_DOOR.x + jamb, EAST]]) {
    box((from + to) / 2, 0, STORE_Z, to - from, PLAN.ceilingY, 0.2, wall);
    block((from + to) / 2, STORE_Z, to - from, 0.2, PLAN.ceilingY);
  }
  box(STORE_DOOR.x, STORE_DOOR.height, STORE_Z, STORE_DOOR.width, PLAN.ceilingY - STORE_DOOR.height, 0.2, wall);
  const door = kit.addDoor(group, {
    id: 'c_store_door', x: STORE_DOOR.x, z: STORE_Z, nx: 0, nz: -1, angle: 0,
    width: STORE_DOOR.width, height: STORE_DOOR.height, level: 0, glass: false, noCanopy: true
  });

  // Metal shelves holding spare printers and boxes of paper
  const rack = (x, z, width, depth) => {
    const alongX = width > depth;
    const length = alongX ? width : depth;
    for (const end of [-1, 1]) {
      const at = end * (length / 2 - 0.03);
      box(alongX ? x + at : x, 0, alongX ? z : z + at, alongX ? 0.06 : width, 1.6, alongX ? depth : 0.06, '#8a8d91');
    }
    for (const [level, y] of [0.15, 0.75, 1.35].entries()) {
      box(x, y, z, width, 0.04, depth, '#8a8d91');
      for (let i = 0; i < Math.floor(length / 0.75); i++) {
        const at = -length / 2 + 0.45 + i * 0.75;
        const spare = (i + level) % 3 !== 0;
        box(alongX ? x + at : x, y + 0.04, alongX ? z : z + at, 0.4, spare ? 0.24 : 0.3, 0.35, spare ? '#d4d4ce' : '#b08a5a');
      }
    }
    block(x, z, width, depth, 1.6);
  };
  rack((WEST + EAST) / 2, SOUTH - 0.22, EAST - WEST - 0.1, 0.42);
  rack(WEST + 0.22, (STORE_Z + SOUTH) / 2 - 0.2, 0.42, 1.3);

  return { group, colliders, seats, doors: [{ ...door, x: door.x + dx, z: door.z + dz }] };
}
