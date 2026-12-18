import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { LAW_ROOMS, LAW_FLOOR_PLAN } from '../core/static/core/world/areas/lawInterior.js';
import { isBlocked, buildGrid, initPathfinding } from '../core/static/core/ui/pathfinding.js';

initPathfinding(THREE);
const half = CAMPUS_WIDTH / 2;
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
report(door && Math.abs(door.x - 22) < 0.01 && Math.abs(door.z - 142) < 0.01, 'The door sits in the middle of the east wall (z = 142)');
report(campus.cutaways.length === 1 && campus.cutaways[0].meshes.length > 1, 'Ceiling and roof can be hidden when a player is inside');

const edges = [
  { x: 0, z: -half, width: 350, depth: 10 }, { x: 0, z: half, width: 350, depth: 10 },
  { x: -half, z: 0, width: 10, depth: 350 }, { x: half, z: 0, width: 10, depth: 350 }
];
const closedDoor = { x: door.x, z: door.z, width: 0.8, depth: door.width, height: door.height };
const openObstacles = [...campus.colliders, ...edges];
const closedObstacles = [...campus.colliders, closedDoor, ...edges];

// Flood fill over the same walkable grid the game uses, so thin walls count as walls
const reaches = (from, to, obstacles) => {
  const grid = buildGrid(half, obstacles);
  const cell = ([x, z]) => [Math.floor(z + half), Math.floor(x + half)];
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

const spots = { lobby: [14, 140], corridor: [-3, 142], 'corridor west end': [-34, 142] };
for (const r of LAW_ROOMS) {
  const wallZ = r.north ? LAW_FLOOR_PLAN.corridor.minZ : LAW_FLOOR_PLAN.corridor.maxZ;
  const dir = r.north ? 1 : -1;
  const farFace = r.north ? LAW_FLOOR_PLAN.minZ + 0.2 : LAW_FLOOR_PLAN.maxZ - 0.2;
  spots[`${r.name} doorway`] = [r.cx, wallZ - dir * 1.5];
  spots[`${r.name} back of the room`] = [r.cx + 1.8, farFace + dir * 2.4];
}
for (const [name, spot] of Object.entries(spots)) {
  report(!isBlocked(new THREE.Vector3(spot[0], 0, spot[1]), openObstacles), `${name} is a free spot to stand`);
  report(reaches([30, 142], spot, openObstacles), `${name} can be reached through the open door`);
  report(!reaches([30, 142], spot, closedObstacles), `${name} cannot be reached with the door closed`);
}
report(LAW_ROOMS.length === 8, 'The ground floor has eight offices');
report(isBlocked(new THREE.Vector3(22, 0, 135), openObstacles), 'The east wall beside the door is solid');
report(isBlocked(new THREE.Vector3(-15.5, 0, 135), openObstacles), 'The wall between two rooms is solid');
report(!isBlocked(new THREE.Vector3(-13, 0, 142), openObstacles), 'The corridor is open');

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
