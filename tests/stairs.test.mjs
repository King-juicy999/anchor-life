// Walks a simulated player up and down the Law Faculty stairs using the same movement, floor
// height and floor level rules as the game.
import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, WORLD_SCALE } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { isBlocked } from '../core/static/core/ui/pathfinding.js';
import { moveWithCollision } from '../core/static/core/ui/movement.js';
import { groundHeightAt, levelForHeight, collidersForLevel } from '../core/static/core/ui/walkSurfaces.js';
import { LAW_FLOOR_PLAN } from '../core/static/core/world/areas/lawInterior.js';

const S = WORLD_SCALE;
const FLOOR_UP = 4.7 * S;
const half = CAMPUS_WIDTH / 2;
const campus = buildCampus(THREE, { children: [], add() {} });
const edges = [
  { x: 0, z: -half, width: CAMPUS_WIDTH + 20, depth: 10 }, { x: 0, z: half, width: CAMPUS_WIDTH + 20, depth: 10 },
  { x: -half, z: 0, width: 10, depth: CAMPUS_WIDTH + 20 }, { x: half, z: 0, width: 10, depth: CAMPUS_WIDTH + 20 }
];

let passed = 0;
let failed = 0;
const report = (ok, message) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`);
  if (ok) passed++; else failed++;
};

class Player {
  constructor(x, z) { this.pos = new THREE.Vector3(x * S, 0, z * S); this.level = 0; this.minY = 0; this.maxY = 0; }
  obstacles() { return [...collidersForLevel(campus.colliders, this.level), ...edges]; }
  settle() {
    const g = groundHeightAt(campus.walkSurfaces, this.pos.x, this.pos.z, this.pos.y, 0.6 * S);
    if (g >= this.pos.y || this.pos.y - g < 0.5 * S) this.pos.y = g; else this.pos.y -= 0.5 * S;
    const level = levelForHeight(this.level, this.pos.y, FLOOR_UP);
    this.level = level;
    this.minY = Math.min(this.minY, this.pos.y);
    this.maxY = Math.max(this.maxY, this.pos.y);
  }
  // Walks towards a point at running speed, the way the game moves the player
  walkTo(x, z) {
    const tx = x * S, tz = z * S;
    for (let tick = 0; tick < 900; tick++) {
      const dx = tx - this.pos.x, dz = tz - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) return true;
      const step = Math.min(dist, 10 * 0.033);
      const moved = moveWithCollision(THREE, this.pos, (dx / dist) * step, (dz / dist) * step, this.obstacles(), isBlocked);
      this.settle();
      if (!moved) return false;
    }
    return false;
  }
}

const halls = [
  { name: 'lobby', outerX: LAW_FLOOR_PLAN.maxX, dirIn: -1, innerU: 16 },
  { name: 'end hall', outerX: LAW_FLOOR_PLAN.minX, dirIn: 1, innerU: 12 }
];

for (const hall of halls) {
  for (const side of ['N', 'S']) {
    const X = u => hall.outerX + hall.dirIn * u;
    const Z = v => (side === 'N' ? LAW_FLOOR_PLAN.minZ + v : LAW_FLOOR_PLAN.maxZ - v);
    const label = `${hall.name}, ${side === 'N' ? 'north' : 'south'} stairs`;
    const start = hall.name === 'lobby' ? [28, 142] : [-30, 142];
    const p = new Player(...start);
    const upPath = [
      [X(hall.name === 'lobby' ? 3 : 3), 142], [X(0.8), Z(8)], [X(0.8), Z(1.5)], [X(3), Z(1.5)], [X(6), Z(1.5)],
      [X(7.8), Z(1.8)], [X(7.8), Z(4.3)], [X(4), Z(4.3)], [X(1.2), Z(4.3)], [X(0.7), Z(4.3)], [X(0.7), Z(1.8)],
      [X(6), Z(1.8)], [X(hall.innerU - 1.2), Z(1.8)], [X(hall.innerU - 1.2), Z(8)], [X(hall.innerU - 1.2), 142],
      [X(hall.innerU + 2), 142], [X(hall.innerU + 8), 142]
    ];
    // Open the door for the lobby by starting inside; the end hall is reached from the corridor
    if (hall.name === 'lobby') { p.pos.set(25 * S, 0, 142 * S); } else { p.pos.set(-30 * S, 0, 142 * S); }
    let reached = true;
    for (const [x, z] of upPath) {
      if (!p.walkTo(x, z)) { reached = false; console.log('   stuck near', (p.pos.x / S).toFixed(1), (p.pos.z / S).toFixed(1), 'y', (p.pos.y / S).toFixed(2), 'level', p.level, 'heading to', x.toFixed(1), z.toFixed(1)); break; }
    }
    report(reached, `${label}: a player can climb to the first floor corridor`);
    report(Math.abs(p.pos.y - FLOOR_UP) < 0.05, `${label}: the player ends on the first floor (y ${(p.pos.y / S).toFixed(2)})`);
    report(p.minY > -0.01, `${label}: the player never falls below the ground`);
    // Back down again
    let down = true;
    for (const [x, z] of [...upPath].reverse().slice(2)) {
      if (!p.walkTo(x, z)) { down = false; console.log('   down: stuck at', (p.pos.x / S).toFixed(1), (p.pos.z / S).toFixed(1), 'y', (p.pos.y / S).toFixed(2), 'level', p.level, 'heading to', x.toFixed(1), z.toFixed(1)); break; }
    }
    report(down && p.pos.y < 0.05, `${label}: a player can walk back down to the ground floor`);
  }
}

// Nobody can walk into the stairwell void from the first floor, or under the stairs from the ground
{
  const p = new Player(7.2, 142);
  p.pos.y = FLOOR_UP; p.level = 1;
  p.walkTo(16, 142);
  report(p.pos.x / S < 8.7 && p.pos.y > FLOOR_UP - 0.01, 'The railing stops a player stepping off the first floor catwalk into the lobby');
  const q = new Player(21, 136.5);
  q.walkTo(16, 136.5);
  report(q.pos.x / S > 20.2 && q.pos.y < 0.05, 'The space under the stairs is closed off on the ground floor');
}

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
