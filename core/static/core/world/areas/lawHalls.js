// The two halls of the Law Faculty, each with one solid staircase: on the right of the lobby as
// you enter and on the left at the far end. You start facing the side wall, climb towards it, turn
// on a landing and climb back up to the first floor.
//
// u is how far in from the outer wall (front door wall or end wall), v is how far from the side wall.
export const FLOOR_UP = 4.7;
export const FLOOR_MID = 2.35;
export const FLOOR_2 = 9.2;
// Each staircase climbs one storey: the floor it starts on and the floor it reaches
const STOREYS = [[0, FLOOR_UP], [FLOOR_UP, FLOOR_2]];

const FLIGHT1 = [0.3, 2.1];
const FLIGHT2 = [2.2, 4.1];
const LANDING = 2.1;
const BOTTOM = 6.3;
const STEPS = 20;

// The white handrail used on every staircase. start and end are points on the floor or steps
export function addRail(THREE, kit, group, start, end) {
  const silver = '#c3c8ce';
  const from = start.clone().setY(start.y + 1.05);
  const to = end.clone().setY(end.y + 1.05);
  const along = to.clone().sub(from);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(along.length(), 0.1, 0.12), kit.material(silver));
  bar.position.copy(from).addScaledVector(along, 0.5);
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), along.normalize());
  group.add(bar);
  const posts = Math.max(1, Math.round(from.distanceTo(to) / 0.7));
  for (let i = 0; i <= posts; i++) {
    const p = from.clone().lerp(to, i / posts);
    kit.addBox(group, null, { x: p.x, y: p.y - 0.525, z: p.z, width: 0.08, height: 1.05, depth: 0.08, color: silver, solid: false });
  }
}

export function buildHall(THREE, kit, group, hall, plan) {
  const colliders = [];
  const surfaces = [];
  const depth = plan.maxZ - plan.minZ;
  const innerU = Math.abs(hall.innerX - hall.outerX);
  const side = hall.name === 'lobby' ? 'N' : 'S';
  const X = u => hall.outerX + hall.dirIn * u;
  const Z = v => (side === 'N' ? plan.minZ + v : plan.maxZ - v);
  const rect = (u0, u1, v0, v1) => ({
    minX: Math.min(X(u0), X(u1)), maxX: Math.max(X(u0), X(u1)), minZ: Math.min(Z(v0), Z(v1)), maxZ: Math.max(Z(v0), Z(v1))
  });
  const draw = (r, y0, y1, color) => kit.addBox(group, null, {
    x: (r.minX + r.maxX) / 2, y: (y0 + y1) / 2, z: (r.minZ + r.maxZ) / 2,
    width: r.maxX - r.minX, height: y1 - y0, depth: r.maxZ - r.minZ, color, solid: false
  });
  // Player barriers. The camera looks past them, so it is not pushed into the player's head.
  const block = (r, level, height = FLOOR_UP + 1) => colliders.push({
    x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, width: r.maxX - r.minX, depth: r.maxZ - r.minZ,
    height, level, noCamera: true
  });

  const stone = '#c9c0a8';
  const slab = '#b4ae9c';
  // Where the stairwell ends. A hall wider than the two flights has floor beyond it.
  const well = Math.min(innerU, FLIGHT2[1] + 0.1);

  // A handrail with posts between two points given as [u, v, floor height]
  const rail = (a, b) => addRail(THREE, kit, group,
    new THREE.Vector3(X(a[0]), a[2], Z(a[1])), new THREE.Vector3(X(b[0]), b[2], Z(b[1])));

  const mid = (FLIGHT1[1] + FLIGHT2[0]) / 2;
  block(rect(mid - 0.05, mid + 0.05, LANDING, BOTTOM), 'all');
  if (well < innerU) block(rect(well - 0.05, well + 0.05, 0, BOTTOM), 'all');
  for (const [level, [base, top]] of STOREYS.entries()) {
    const half = (base + top) / 2;
    // ---- The two flights, solid down to the floor ----
    const ramp = (lane, vStart, yStart, vEnd, yEnd) => surfaces.push({
      ...rect(lane[0], lane[1], LANDING, BOTTOM), axis: 'z', x0: Z(vStart), y0: yStart, x1: Z(vEnd), y1: yEnd
    });
    ramp(FLIGHT1, BOTTOM, base, LANDING, half);
    ramp(FLIGHT2, LANDING, half, BOTTOM, top);
    const run = (BOTTOM - LANDING) / STEPS;
    for (let i = 0; i < STEPS; i++) {
      const rise = (half - base) * (i + 0.5) / STEPS;
      // Only the lowest flight is solid to the ground, so nothing hangs into the storey below
      draw(rect(...FLIGHT1, BOTTOM - (i + 1) * run, BOTTOM - i * run), base ? base + rise - 0.5 : 0, base + rise, stone);
      // Upper flight and landing are thick slabs, so no pillar stands under them
      draw(rect(...FLIGHT2, LANDING + i * run, LANDING + (i + 1) * run), half + rise - 0.5, half + rise, stone);
    }
    const landing = rect(FLIGHT1[0], FLIGHT2[1], 0, LANDING);
    surfaces.push({ ...landing, y: half });
    draw(landing, half - 0.5, half, stone);

    // Stair sides. The first flight is against the outer wall and the second against the inner wall.
    rail([mid, BOTTOM, base], [mid, LANDING, half]);
    rail([mid, LANDING, half], [mid, BOTTOM, top]);
    if (well < innerU) {
      rail([well, LANDING, half], [well, BOTTOM, top]);
      rail([well, 0, top], [well, LANDING, top]);
    }

    // ---- First floor: covered everywhere except where the upper flight comes up ----
    const floors = [rect(0, FLIGHT2[0], 0, depth), rect(FLIGHT2[0], innerU, BOTTOM, depth)];
    if (well < innerU) floors.push(rect(well, innerU, 0, BOTTOM));
    for (const r of floors) {
      surfaces.push({ ...r, y: top });
      draw(r, top - 0.3, top, slab);
    }
    // Unseen edge of the stair opening, so nobody drops through it
    block(rect(FLIGHT2[0] - 0.05, FLIGHT2[0] + 0.05, level + 1 === STOREYS.length ? 0 : LANDING, BOTTOM), level + 1);
  }

  // Ground floor ceilings: high only under the opening. The first match is used.
  const zones = [
    { level: 0, bounds: rect(FLIGHT2[0], innerU, 0, BOTTOM), ceilingY: plan.lobbyCeilingY },
    { level: 0, bounds: rect(0, innerU, 0, depth), ceilingY: plan.ceilingY },
    { level: 1, bounds: rect(FLIGHT2[0], innerU, 0, BOTTOM), ceilingY: plan.topCeilingY }
  ];

  return { colliders, surfaces, zones };
}
