import { groundHeightAt } from '../core/static/core/ui/walkSurfaces.js';
import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, CAMPUS_PERIMETER, WORLD_SCALE } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { collidersForLevel } from '../core/static/core/ui/walkSurfaces.js';
import { LAW_ROOMS, LAW_FLOOR_PLAN } from '../core/static/core/world/areas/lawInterior.js';
import { isBlocked, buildGrid, initPathfinding } from '../core/static/core/ui/pathfinding.js';

initPathfinding(THREE);
const half = CAMPUS_WIDTH / 2;
const halfScaled = half;
const scene = { children: [], add(c) { this.children.push(c); } };
const campus = buildCampus(THREE, scene);
const door = campus.doors.find(d => d.id === 'law_door');

let passed = 0;
let failed = 0;
const report = (ok, message) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`);
  if (ok) passed++; else failed++;
};

console.log('=== Law Faculty ground floor ===');
report(!!door, 'The Law Faculty entrance door exists');
report(door && Math.abs(door.x - 37.5) < 0.01 && Math.abs(door.z - 213) < 0.01, 'The door sits in the middle of the east wall (z = 213)');
report(campus.indoorZones.some(z => z.level === 0 && z.ceilingY < 8) && campus.indoorZones.some(z => z.level === 0 && z.ceilingY > 12) && campus.indoorZones.some(z => z.level === 1), 'Each floor has ceiling heights, so the camera can stay below them');

const edges = [
  { x: 0, z: -half, width: CAMPUS_WIDTH, depth: 10 }, { x: 0, z: half, width: CAMPUS_WIDTH, depth: 10 },
  { x: -half, z: 0, width: 10, depth: CAMPUS_WIDTH }, { x: half, z: 0, width: 10, depth: CAMPUS_WIDTH }
];
const DOOR_THICKNESS = 0.8 * WORLD_SCALE;
const closedDoor = { x: door.x, z: door.z, width: DOOR_THICKNESS, depth: door.width, height: door.height };
// campus.colliders are already in game units (scaled by WORLD_SCALE), CAMPUS_WIDTH is scaled too
const groundColliders = collidersForLevel(campus.colliders, 0);
const openObstacles = [...groundColliders, ...edges];
// Block A has a second way in from the walkway, shut here too so the front door is tested alone
const walkwayShut = { x: -13.2 * WORLD_SCALE, z: 132.3 * WORLD_SCALE, width: 3.4 * WORLD_SCALE, depth: 0.6 * WORLD_SCALE, height: 6 };
const closedObstacles = [...groundColliders, closedDoor, walkwayShut, ...edges];

// Flood fill over the same walkable grid the game uses, so thin walls count as walls
const reaches = (from, to, obstacles) => {
  const grid = buildGrid(halfScaled, obstacles);
  const cell = ([x, z]) => [Math.floor(z + halfScaled), Math.floor(x + halfScaled)];
  const [r0, c0] = cell(from);
  const [r1, c1] = cell(to);
  if (!grid[r0][c0].walkable || !grid[r1][c1].walkable) return false;
  const seen = new Set([r0 * 10000 + c0]);
  const queue = [[r0, c0]];
  while (queue.length) {
    const [r, c] = queue.pop();
    if (r === r1 && c === c1) return true;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr;
      const nc = c + dc;
      const key = nr * 10000 + nc;
      if (nr < 0 || nc < 0 || nr >= grid.length || nc >= grid[0].length || seen.has(key) || !grid[nr][nc].walkable) continue;
      seen.add(key);
      queue.push([nr, nc]);
    }
  }
  return false;
};

const spots = {
  lobby: [20 * WORLD_SCALE, 140 * WORLD_SCALE],
  corridor: [-3 * WORLD_SCALE, 142 * WORLD_SCALE],
  'corridor west end': [-34 * WORLD_SCALE, 142 * WORLD_SCALE]
};
for (const r of LAW_ROOMS) {
  const wallZ = r.north ? LAW_FLOOR_PLAN.corridor.minZ : LAW_FLOOR_PLAN.corridor.maxZ;
  const dir = r.north ? 1 : -1;
  const farFace = r.north ? LAW_FLOOR_PLAN.minZ + 0.2 : LAW_FLOOR_PLAN.maxZ - 0.2;
  spots[`${r.name} doorway`] = [r.cx * WORLD_SCALE, (wallZ - dir * 1.5) * WORLD_SCALE];
  spots[`${r.name} back of the room`] = [(r.cx + 1.8) * WORLD_SCALE, (farFace + dir * 2.4) * WORLD_SCALE];
}
for (const [name, spot] of Object.entries(spots)) {
  report(!isBlocked(new THREE.Vector3(spot[0], 0, spot[1]), openObstacles), `${name} is a free spot to stand`);
  report(reaches([30 * WORLD_SCALE, 142 * WORLD_SCALE], spot, openObstacles), `${name} can be reached through the open door`);
  report(!reaches([30 * WORLD_SCALE, 142 * WORLD_SCALE], spot, closedObstacles), `${name} cannot be reached with the door closed`);
}
report(LAW_ROOMS.length === 8, 'The ground floor has eight offices');
report(isBlocked(new THREE.Vector3(37.5, 0, 199), openObstacles), 'The east wall beside the door is solid');
report(isBlocked(new THREE.Vector3(LAW_ROOMS[0].x2 * WORLD_SCALE, 0, 135 * WORLD_SCALE), openObstacles), 'The wall between two rooms is solid');
report(!isBlocked(new THREE.Vector3(-13 * WORLD_SCALE, 0, 142 * WORLD_SCALE), openObstacles), 'The corridor is open');

// Block D: the same building, moved. Its rooms can be reached from the path outside
const inD = (x, z) => [(x - 15) * WORLD_SCALE, (z - 81) * WORLD_SCALE];
report(campus.doors.filter(d => d.id?.startsWith('d_')).length === campus.doors.filter(d => d.id?.startsWith('c_')).length - 1, 'Block D has every door Block C has, without the store');
report(reaches(inD(30, 142), inD(-13, 142), openObstacles), 'The Block D corridor can be reached from the path');

// D Block 1: the printing office between Blocks D and E
const d1 = campus.doors.find(d => d.id === 'd1_door');
report(!!d1, 'D Block 1 has its own door');
const walkDoors = campus.doors.filter(d => String(d.id).startsWith('walk_')).map(d => d.id);
report(walkDoors.join() === 'walk_51_door,walk_78_door,walk_105_door,walk_132_door', 'The walkway has one door at the front of each block');
const d1Closed = [...openObstacles, { x: d1.x, z: d1.z, width: DOOR_THICKNESS, depth: d1.width, height: d1.height },
  { x: -13.2 * WORLD_SCALE, z: 51.2 * WORLD_SCALE, width: 3.4 * WORLD_SCALE, depth: 0.6 * WORLD_SCALE, height: 6 }]; // and the walkway behind it
const porch = [-2 * WORLD_SCALE, 46.6 * WORLD_SCALE];
const spotIn = (x, z) => [x * WORLD_SCALE, z * WORLD_SCALE];
const officeSeats = campus.seats.filter(s => s.x < -6 * WORLD_SCALE && s.x > -15 * WORLD_SCALE && s.z > 39 * WORLD_SCALE && s.z < 51 * WORLD_SCALE);
report(reaches(porch, spotIn(-10.4, 48), openObstacles), 'The printing office can be entered');
report(reaches(porch, spotIn(-12.2, 46.5), openObstacles), 'The foot of the stairs can be reached');
report(campus.walkSurfaces.some(s => s.axis === 'z' && s.minX < -13 * WORLD_SCALE && Math.abs(s.y1 - 4.5 * WORLD_SCALE) < 0.01), 'The second flight climbs to the first floor');
report(!reaches(porch, spotIn(-10.4, 48), d1Closed), 'D Block 1 is shut with its door closed');
report(officeSeats.length === 2 && officeSeats.every(s => s.x > -9 * WORLD_SCALE), 'Two attendants sit behind the bench at the window');

// Walk up the first flight a step at a time, the way the game picks the ground under the player
let height = 0;
for (let z = 46.2; z > 40; z -= 0.1) {
  height = groundHeightAt(campus.walkSurfaces, -12.2 * WORLD_SCALE, z * WORLD_SCALE, height, 0.6 * WORLD_SCALE);
}
report(Math.abs(height - 2.25 * WORLD_SCALE) < 0.01, 'The first flight climbs to the half landing');

// The printing place in Block C, with its storage room behind a door
const storeDoor = campus.doors.find(d => d.id === 'c_store_door');
report(!!storeDoor, 'The storage room has a door');
const storeClosed = [...openObstacles, { x: storeDoor.x, z: storeDoor.z, width: storeDoor.width, depth: DOOR_THICKNESS, height: storeDoor.height }];
const street = [22 * WORLD_SCALE, 88 * WORLD_SCALE];
const at = (x, z) => [x * WORLD_SCALE, z * WORLD_SCALE];
report(reaches(street, at(12, 90.3), openObstacles), 'A customer can walk up to the bench');
report(reaches(street, at(11, 94), openObstacles), 'The gap beside the counter leads to the staff side');
report(reaches(street, at(11.4, 96.3), openObstacles), 'The storage room can be entered');
report(!reaches(street, at(11.4, 96.3), storeClosed), 'The storage room cannot be entered with its door closed');
report(campus.seats.filter(s => Math.abs(s.z - 91.4 * WORLD_SCALE) < 0.1).length === 3, 'The customer bench seats three');

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
