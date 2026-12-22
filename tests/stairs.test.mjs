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
    const level = g === this.pos.y ? levelForHeight(this.level, this.pos.y, FLOOR_UP) : this.level;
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
  { name: 'lobby', outerX: LAW_FLOOR_PLAN.maxX, dirIn: -1, innerU: 4.3 },
  { name: 'end hall', outerX: LAW_FLOOR_PLAN.minX, dirIn: 1, innerU: 4.3 }
];

for (const hall of halls) {
  const lobby = hall.name === 'lobby';
  const X = u => hall.outerX + hall.dirIn * u;
  const Z = v => (lobby ? LAW_FLOOR_PLAN.minZ + v : LAW_FLOOR_PLAN.maxZ - v);
  const at = (u, v) => [X(u), Z(v)];
  const p = new Player(...at(1.2, 8));
  const up = [at(1.2, 6), at(1.2, 1), at(3.2, 1), at(3.2, 7.5), at(3.2, 10)];
  report(up.every(q => p.walkTo(...q)) && Math.abs(p.pos.y - FLOOR_UP) < 0.05, `${hall.name}: a player can climb to the first floor`);
  const down = [at(3.2, 7.5), at(3.2, 1), at(1.2, 1), at(1.2, 8)];
  report(down.every(q => p.walkTo(...q)) && p.pos.y < 0.05, `${hall.name}: a player can walk back down`);
  p.walkTo(...at(1.2, 4));
  p.walkTo(...at(3.2, 4));
  report(Math.abs(p.pos.x / S - hall.outerX) < 2.2, `${hall.name}: the rail between the flights holds`);
}

// Out of the upstairs back door onto the balcony
const west = LAW_FLOOR_PLAN.minX;
const b = new Player(west + 1.2, 144);
const climb = [[west + 1.2, 146], [west + 1.2, 151], [west + 3.2, 151], [west + 3.2, 144.5], [west + 3.2, 142], [west - 1.8, 142]];
report(climb.every(q => b.walkTo(...q)) && Math.abs(b.pos.y - FLOOR_UP) < 0.05, 'balcony: a player can walk out onto it from upstairs');
b.walkTo(west - 8, 142);
report(b.pos.x / S > west - 3 && Math.abs(b.pos.y - FLOOR_UP) < 0.05, 'balcony: the front railing holds');
b.walkTo(west - 1.5, 160);
report(b.pos.z / S < 147 && Math.abs(b.pos.y - FLOOR_UP) < 0.05, 'balcony: the side wall holds');
report([[west - 1.5, 142], [west + 1.2, 142]].every(q => b.walkTo(...q)), 'balcony: a player can walk back inside');
const low = new Player(west + 6, 142);
low.walkTo(west - 1.5, 142);
report(low.pos.x / S > west, 'balcony: the back wall is still solid on the ground floor');

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
