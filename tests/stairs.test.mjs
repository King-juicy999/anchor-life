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
  { name: 'lobby', outerX: LAW_FLOOR_PLAN.maxX, dirIn: -1, innerU: 7.3 },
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

// The lobby is wider than its stairs, so the stairwell is railed off upstairs
{
  const at = (u, v) => [LAW_FLOOR_PLAN.maxX - u, LAW_FLOOR_PLAN.minZ + v];
  const p = new Player(...at(1.2, 8));
  const round = [at(1.2, 6), at(1.2, 1), at(3.2, 1), at(3.2, 7.5), at(5.8, 7.5), at(5.8, 3)];
  report(round.every(q => p.walkTo(...q)) && Math.abs(p.pos.y - FLOOR_UP) < 0.05, 'lobby: there is floor beside the stairwell upstairs');
  report(!p.walkTo(...at(3.2, 3)) && Math.abs(p.pos.y - FLOOR_UP) < 0.05, 'lobby: the stairwell rail stops a fall');
}

// On up from the first floor to the second, and all the way back down
for (const hall of halls) {
  const front = hall.name === 'lobby';
  const at = (u, v) => [hall.outerX + hall.dirIn * u, front ? LAW_FLOOR_PLAN.minZ + v : LAW_FLOOR_PLAN.maxZ - v];
  const p = new Player(...at(1.2, 8));
  const flight = [at(1.2, 1), at(3.2, 1), at(3.2, 7.5)];
  const climbed = [at(1.2, 6), ...flight, at(1.2, 8), ...flight].every(q => p.walkTo(...q));
  report(climbed && Math.abs(p.pos.y - 9.2 * S) < 0.05 && p.level === 2, `${hall.name}: a player can climb to the second floor`);
  const back = [at(3.2, 1), at(1.2, 1), at(1.2, 8), at(3.2, 7.5), at(3.2, 1), at(1.2, 1), at(1.2, 8)];
  report(back.every(q => p.walkTo(...q)) && p.pos.y < 0.05 && p.level === 0, `${hall.name}: and walk down to the ground again`);
}

// Out of the upstairs doors onto the balconies, back (dir -1) and front (dir 1)
for (const { name, wallX, dir, stairs } of [
  { name: 'back balcony', wallX: LAW_FLOOR_PLAN.minX, dir: -1,
    stairs: [[1.2, 146], [1.2, 151], [3.2, 151], [3.2, 144.5], [3.2, 142]] },
  { name: 'front balcony', wallX: LAW_FLOOR_PLAN.maxX, dir: 1,
    stairs: [[1.2, 138], [1.2, 133], [3.2, 133], [3.2, 139.5], [3.2, 142]] }
]) {
  const out = d => wallX + dir * d;
  const inside = u => wallX - dir * u;
  const b = new Player(inside(1.2), stairs[0][1] + (dir < 0 ? -2 : 2));
  const up = [...stairs.map(([u, z]) => [inside(u), z]), [out(2), 142]];
  report(up.every(q => b.walkTo(...q)) && Math.abs(b.pos.y - FLOOR_UP) < 0.05, `${name}: a player can walk out onto it from upstairs`);
  report([[out(3), 135], [out(3), 149], [out(3), 142]].every(q => b.walkTo(...q)), `${name}: there is room for an office and a store`);
  report([[out(1.5), 135], [inside(1.2), 135], [out(1.5), 135], [out(1.5), 148], [inside(1.2), 148], [out(1.5), 148], [out(3), 142]].every(q => b.walkTo(...q)),
    `${name}: the stair hall and the balcony are one open space`);
  b.walkTo(out(12), 142);
  report(dir * (b.pos.x / S - wallX) < 5.5 && Math.abs(b.pos.y - FLOOR_UP) < 0.05, `${name}: the front railing holds`);
  b.walkTo(out(3), 165);
  report(b.pos.z / S < 150.5 && Math.abs(b.pos.y - FLOOR_UP) < 0.05, `${name}: the side wall holds`);
  report([[out(2), 142], [inside(1.2), 142]].every(q => b.walkTo(...q)), `${name}: a player can walk back inside`);
}
// The doors upstairs lead from each hall into the corridor
const upperDoors = campus.doors.filter(d => d.id.startsWith('law_upper_'));
report(upperDoors.length === 2 && campus.doors.filter(d => d.id.startsWith('law_top_')).length === 2 && upperDoors.every(d => d.level === 1), 'both corridor entrances have a door upstairs');
report(!campus.doors.some(d => d.id.includes('balcony')), 'no door stands between a stair and a balcony');

const low = new Player(LAW_FLOOR_PLAN.minX + 6, 142);
low.walkTo(LAW_FLOOR_PLAN.minX - 1.5, 142);
report(low.pos.x / S > LAW_FLOOR_PLAN.minX, 'the back wall is still solid on the ground floor');
const behind = new Player(-80, 148);
report(behind.walkTo(-99, 148) && !behind.walkTo(-106, 148), 'the west wall stands just beyond Back of Fac');

const drain = new Player(-60, 100);
report(drain.walkTo(-63.6, 100) && Math.abs(drain.pos.y - 0.2 * S) < 0.01, 'a player can step up onto the gutter');
report(drain.walkTo(-64.6, 100) && Math.abs(drain.pos.y + 0.67 * S) < 0.01, 'then straight down, with no step along the gutter');
report(drain.walkTo(-68, 100) && Math.abs(drain.pos.y + 0.67 * S) < 0.01, 'and stay on the lower ground of the shops');
report(drain.walkTo(-60, 100) && Math.abs(drain.pos.y) < 0.01, 'and climb back up again');

// The shops: into one on each side through its doorway, and along the walkway behind
const shopper = new Player(-68, 123.7);
report([[-70, 123.7], [-75, 123.7]].every(q => shopper.walkTo(...q)), 'the bread shop can be entered');
report(!shopper.walkTo(-96, 123.7), 'the two rows of shops are walled apart');
const seller = new Player(-100.3, 130);
report([[-100.3, 123.7], [-96, 123.7]].every(q => seller.walkTo(...q)), 'a back shop can be entered from the walkway');

// Block B is the same building, so the same walk works there, moved across
{
  const { BLOCK_B } = await import('../core/static/core/world/areas/faculty.js');
  const { dx, dz } = BLOCK_B;
  const b = new Player(LAW_FLOOR_PLAN.maxX - 1.2 + dx, 140 + dz);
  const up = [[1.2, 138], [1.2, 133], [3.2, 133], [3.2, 139.5], [3.2, 142]].map(([u, z]) => [LAW_FLOOR_PLAN.maxX - u + dx, z + dz]);
  report([...up, [LAW_FLOOR_PLAN.maxX + 3 + dx, 142 + dz]].every(q => b.walkTo(...q)) && Math.abs(b.pos.y - FLOOR_UP) < 0.05, 'Block B: a player climbs its stairs and walks onto its balcony');
  const mine = campus.doors.filter(d => d.id.startsWith('b_'));
  report(mine.length === 5 && new Set(campus.doors.map(d => d.id)).size === campus.doors.length, 'Block B has its own entrance and four upstairs doors');
}

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exit(1);
