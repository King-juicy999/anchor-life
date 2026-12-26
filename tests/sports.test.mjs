// The sports area: nothing built on top of it, and a player can get in and out of the court
import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, WORLD_SCALE as S } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { isBlocked } from '../core/static/core/ui/pathfinding.js';
import { CAMPUS_DATA } from '../core/static/core/data/campusData.js';
import { createSeating } from '../core/static/core/ui/seating.js';
import { COURT, CAGE, PITCH, COVERED, STANDS } from '../core/static/core/world/areas/sports.js';

const campus = buildCampus(THREE, { children: [], add() {} });
let passed = 0;
let failed = 0;
const report = (ok, message) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${message}`);
  if (ok) passed++; else failed++;
};

report(Math.abs(COURT.maxX - COURT.minX - 28 * 1.2) < 0.01 && COURT.maxZ - COURT.minZ === 15 * 1.2, 'basketball court is 33.6 by 18 and lies flat like the pitch');
report(PITCH.maxX - PITCH.minX === 105 && PITCH.maxZ - PITCH.minZ === 68, 'football pitch is 105 by 68');

const onSports = b => {
  const x = b.points.map(p => p[0]), z = b.points.map(p => p[1]);
  return [CAGE, PITCH].some(a => Math.min(...x) < a.maxX && Math.max(...x) > a.minX && Math.min(...z) < a.maxZ && Math.max(...z) > a.minZ);
};
report(!CAMPUS_DATA.buildings.some(onSports), 'no building stands on the court or the pitch');

const clear = (x, z, solids) => !isBlocked({ x: x * S, z: z * S }, solids);
// Walks in a straight line and says whether anything solid was in the way
const walk = (x1, z1, x2, z2, solids) => {
  for (let i = 0; i <= 600; i++) if (!clear(x1 + (x2 - x1) * i / 600, z1 + (z2 - z1) * i / 600, solids)) return false;
  return true;
};
const gateZ = campus.doors.find(d => d.id === 'court_front_gate').z / S;
report(!walk(130, 160, 130, 140, campus.colliders), 'the net divides the court side from the pitch');
const half = CAMPUS_WIDTH / 2;
const insideWorld = [PITCH.maxX, PITCH.maxZ, 210, 182].every(v => v * S < half - 5);

report(insideWorld, 'the sports area and the moved wall are inside the game world');
report(walk(42, gateZ, 109.6, gateZ, campus.colliders) && walk(109.6, gateZ, 109.6, 120, campus.colliders), 'with the gates open a player walks from the avenue through the court to the pitch');
report(!walk(60, 170, 80, 170, campus.colliders), 'the net stops a player anywhere else');
report(walk(57, 117, 156, 117, campus.colliders), 'the pitch is open from goal to goal');
report(campus.doors.filter(d => d.id.startsWith('court_')).length === 2, 'the court has a front gate and a back gate');

const hostel = CAMPUS_DATA.buildings.find(b => b.id === 45);
report(CAGE.minZ > PITCH.maxZ && PITCH.minZ > Math.max(...hostel.points.map(p => p[1])) + 8, 'from the gate: court first, then pitch, then hostel');
report(walk(44, 170, 68, 170, campus.colliders), 'no wall stands between the gate avenue and the court');

const store = CAMPUS_DATA.buildings.find(b => b.id === 51);
const sx = store.points.map(p => p[0]), sz = store.points.map(p => p[1]);
report(Math.min(...sx) > CAGE.minX && Math.max(...sx) < CAGE.maxX && Math.max(...sz) < 181.5 && Math.min(...sz) > CAGE.maxZ, 'the sports store stands between the court and the front wall');
report(COVERED.minX > CAGE.maxX + 3 && STANDS.minZ > PITCH.maxZ + 2, 'seating is behind the court and along the pitch, with a walkway');
const tops = campus.walkSurfaces.filter(s => s.minX >= COVERED.minX * S && s.minZ >= STANDS.minZ * S && s.maxZ <= COVERED.maxZ * S).map(s => s.y);
report(tops.length >= 4 && Math.max(...tops) < 2 && campus.seats.length > 100, 'there are many seats on tiers low enough to walk up');
{
  const seating = createSeating();
  const player = { position: { x: 1, y: 0, z: 2 }, rotation: { y: 0 } };
  seating.sit(campus.seats[0], player);
  seating.update(1);
  const sat = seating.sitting && player.position.x === campus.seats[0].x && seating.pose().bones.LeftHip[0] < -1;
  seating.stand(player);
  report(sat && !seating.sitting && player.position.x === 1 && seating.pose() === null, 'a player can sit down and get up again');
}

console.log(`\nResults: ${passed}/${passed + failed} tests passed`);
if (failed) process.exit(1);
