// A double height entrance hall of the Law Faculty with two stair cores, one on each side wall.
// Each core is a dog leg stair: you step in from the hall, climb one flight along the wall, turn
// 180 degrees on a landing and climb a second flight back to the first floor.
//
// Positions inside a hall use two numbers: u is how far in from the outer wall (the front door
// wall for the lobby, the end wall for the west hall) and v is how far from the side wall.
export const FLOOR_UP = 4.7;
export const FLOOR_MID = 2.35;

const FLIGHT_START = 1.5;
const FLIGHT_END = 6.3;
const LANDING_END = 9.5;
const CORE_DEPTH = 5.5;
const FLIGHT_V = [0.3, 2.7];
const FLIGHT2_V = [3.1, 5.5];
const CATWALK = 2.5;
const STEPS = 12;

export function buildHall(THREE, kit, group, hall, plan) {
  const colliders = [];
  const surfaces = [];
  const depthZ = plan.maxZ - plan.minZ;
  const innerU = Math.abs(hall.innerX - hall.outerX);
  const X = u => hall.outerX + hall.dirIn * u;
  const Z = (side, v) => (side === 'N' ? plan.minZ + v : plan.maxZ - v);
  const rect = (side, u0, u1, v0, v1) => {
    const xa = X(u0), xb = X(u1), za = Z(side, v0), zb = Z(side, v1);
    return { minX: Math.min(xa, xb), maxX: Math.max(xa, xb), minZ: Math.min(za, zb), maxZ: Math.max(za, zb) };
  };
  const draw = (r, y0, y1, color) => kit.addBox(group, null, {
    x: (r.minX + r.maxX) / 2, y: (y0 + y1) / 2, z: (r.minZ + r.maxZ) / 2,
    width: r.maxX - r.minX, height: y1 - y0, depth: r.maxZ - r.minZ, color, solid: false
  });
  const block = (r, level, height = FLOOR_UP) => colliders.push({
    x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, width: r.maxX - r.minX, depth: r.maxZ - r.minZ, height, level
  });
  const floor = (r, y = FLOOR_UP) => surfaces.push({ ...r, y });
  const ramp = (r, uStart, yStart, uEnd, yEnd) => surfaces.push({ ...r, axis: 'x', x0: X(uStart), y0: yStart, x1: X(uEnd), y1: yEnd });

  const white = '#f6f5f0';
  const stone = '#c9c0a8';
  const slabThick = 0.3;

  for (const side of ['N', 'S']) {
    // ---- Flights, landing and their walkable surfaces ----
    const flight1 = rect(side, FLIGHT_START, FLIGHT_END, FLIGHT_V[0], FLIGHT_V[1]);
    const flight2 = rect(side, FLIGHT_START, FLIGHT_END, FLIGHT2_V[0], FLIGHT2_V[1]);
    const landing = rect(side, FLIGHT_END, LANDING_END, FLIGHT_V[0], FLIGHT2_V[1]);
    ramp(flight1, FLIGHT_START, 0, FLIGHT_END, FLOOR_MID);
    ramp(flight2, FLIGHT_END, FLOOR_MID, FLIGHT_START, FLOOR_UP);
    floor(landing, FLOOR_MID);

    // Floating steps, so the space under the stairs stays open
    const stepRun = (FLIGHT_END - FLIGHT_START) / STEPS;
    for (let i = 0; i < STEPS; i++) {
      const uA = FLIGHT_START + i * stepRun;
      const uB = uA + stepRun;
      const top1 = FLOOR_MID * (i + 1) / STEPS;
      draw(rect(side, uA, uB, FLIGHT_V[0], FLIGHT_V[1]), top1 - 0.3, top1, stone);
      const top2 = FLOOR_UP - (FLOOR_UP - FLOOR_MID) * i / STEPS;
      draw(rect(side, uB, uA, FLIGHT2_V[0], FLIGHT2_V[1]), top2 - 0.3, top2, stone);
    }
    draw(landing, FLOOR_MID - slabThick, FLOOR_MID, stone);

    // Wall between the two flights (both floors), and a low balustrade on the hall side
    const middle = rect(side, FLIGHT_START, FLIGHT_END, 2.9, 3.1);
    draw(middle, 0, FLOOR_UP + 1, white);
    block(middle, 'all');

    // Ground level only: close in the space under the stairs so nobody walks into it
    const southWall = rect(side, FLIGHT_START, LANDING_END, CORE_DEPTH - 0.1, CORE_DEPTH + 0.1);
    const closet = rect(side, FLIGHT_START - 0.1, FLIGHT_START + 0.1, FLIGHT2_V[0], CORE_DEPTH);
    const westWall = rect(side, LANDING_END - 0.1, LANDING_END + 0.1, 0, CORE_DEPTH);
    for (const w of [southWall, closet, westWall]) {
      draw(w, 0, FLOOR_MID + 0.6, white);
      block(w, 0);
    }

    // ---- First floor slabs around the core ----
    const strips = [
      rect(side, 0, innerU, 0, FLIGHT2_V[0]),
      rect(side, 0, FLIGHT_START, FLIGHT2_V[0], CORE_DEPTH),
      rect(side, FLIGHT_END, innerU, FLIGHT2_V[0], CORE_DEPTH)
    ];
    for (const r of strips) {
      floor(r);
      draw(r, FLOOR_UP - slabThick, FLOOR_UP, '#b4ae9c');
    }

    // ---- First floor railings: the edge of the hall void and the stairwell opening ----
    const railings = [
      rect(side, 0, innerU - CATWALK, CORE_DEPTH - 0.1, CORE_DEPTH + 0.1),
      rect(side, FLIGHT_START, FLIGHT_END, FLIGHT2_V[0] - 0.1, FLIGHT2_V[0] + 0.1),
      rect(side, FLIGHT_END + 0.05, FLIGHT_END + 0.25, FLIGHT2_V[0], CORE_DEPTH)
    ];
    for (const r of railings) {
      draw(r, FLOOR_UP, FLOOR_UP + 1.0, white);
      block(r, 1, FLOOR_UP + 1.0);
    }
  }

  // ---- Catwalk along the inner wall, joining the two sides and the first floor corridor ----
  const catwalk = rect('N', innerU - CATWALK, innerU, CORE_DEPTH, depthZ - CORE_DEPTH);
  floor(catwalk);
  draw(catwalk, FLOOR_UP - slabThick, FLOOR_UP, '#b4ae9c');
  const voidEdge = rect('N', innerU - CATWALK - 0.1, innerU - CATWALK + 0.1, CORE_DEPTH, depthZ - CORE_DEPTH);
  draw(voidEdge, FLOOR_UP, FLOOR_UP + 1.0, white);
  block(voidEdge, 1, FLOOR_UP + 1.0);

  return { colliders, surfaces };
}
