import { WALKWAY } from './walkway.js';
// Block A, the Faculty of Law. All measures in metres, in the unscaled campus coordinates.
// The building runs from x = -49 to x = 25 and from z = 132 to z = 152. The grand entrance is in
// the east wall at z = 142. Inside there are two double height halls (the lobby at the front and
// a hall at the far end), each with two dog leg stairways, and between them a long corridor with
// eight rooms on each floor: offices on the ground floor, classrooms and lecture halls above.
import { buildHall, FLOOR_UP, FLOOR_2 } from './lawHalls.js';

export const LAW_FLOOR_PLAN = {
  minX: -49, maxX: 25, minZ: 132, maxZ: 152,
  roomsMinX: -44.7,
  corridor: { minZ: 139.75, maxZ: 144.25 },
  lobbyWestX: 17.7,
  partitionsX: [-29.1, -13.5, 2.1],
  ceilingY: 4.5,
  lobbyCeilingY: 9,
  topCeilingY: 13.5
};

const roomWidth = 15.6;
const place = list => list.map((room, i) => {
  const x1 = LAW_FLOOR_PLAN.roomsMinX + (i % 4) * roomWidth;
  return { ...room, x1, x2: x1 + roomWidth, cx: x1 + roomWidth / 2 };
});

const LAW_ROOM_LIST = [
  { name: "DEAN'S OFFICE", kind: 'dean', north: true },
  { name: 'FACULTY SECRETARY', kind: 'secretary', north: true },
  { name: 'HOD PUBLIC LAW', kind: 'hod', north: true },
  { name: 'HOD PRIVATE LAW', kind: 'hod', north: true },
  { name: 'LECTURERS OFFICE 1', kind: 'shared', north: false },
  { name: 'LECTURERS OFFICE 2', kind: 'shared', north: false },
  { name: 'LECTURERS OFFICE 3', kind: 'shared', north: false },
  { name: 'STAFF ROOM', kind: 'lounge', north: false }
];

// On the ground floor the walkway runs between the rooms, two on each side of it. The blocks are
// staggered, so dx moves it within the block and the rooms either side change width to suit
export function groundPlan(dx = 0) {
  const west = WALKWAY.minX - 0.15 - dx;
  const east = WALKWAY.maxX + 0.15 - dx;
  const { roomsMinX, lobbyWestX } = LAW_FLOOR_PLAN;
  const partitions = [(roomsMinX + west) / 2, west, east, (east + lobbyWestX) / 2];
  const spans = [[roomsMinX, partitions[0]], [partitions[0], west], [east, partitions[3]], [partitions[3], lobbyWestX]];
  const rooms = LAW_ROOM_LIST.map((room, i) => {
    const [x1, x2] = spans[i % 4];
    return { ...room, x1, x2, cx: (x1 + x2) / 2 };
  });
  return { rooms, partitions };
}

export const LAW_ROOMS = groundPlan().rooms;

export const LAW_UPPER_ROOMS = place([
  { name: 'CLASSROOM 1', kind: 'classroom', north: true },
  { name: 'CLASSROOM 2', kind: 'classroom', north: true },
  { name: 'CLASSROOM 3', kind: 'classroom', north: true },
  { name: 'CLASSROOM 4', kind: 'classroom', north: true },
  { name: 'LECTURE HALL 1', kind: 'lecture', north: false },
  { name: 'LECTURE HALL 2', kind: 'lecture', north: false },
  { name: 'LECTURE HALL 3', kind: 'lecture', north: false },
  { name: 'LECTURE HALL 4', kind: 'lecture', north: false }
]);

export function buildLawInterior(THREE, kit, roomNames = {}, dx = 0) {
  const rename = list => list.map(r => ({ ...r, name: roomNames[r.name] || r.name }));
  const groundRooms = rename(groundPlan(dx).rooms);
  const upperRooms = rename(LAW_UPPER_ROOMS);
  const P = LAW_FLOOR_PLAN;
  const group = new THREE.Group();
  const colliders = [];
  const H = P.ceilingY;
  const LH = P.lobbyCeilingY;
  const T = 0.35;
  const wallColor = '#f3efe4';
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2c9 });
  lampMat.userData.glow = 2.4;
  const midZ = (P.minZ + P.maxZ) / 2;
  const depthZ = P.maxZ - P.minZ;
  const roomsEast = P.lobbyWestX;

  // Everything drawn for one floor goes through these helpers. yBase is the floor height and
  // level says which floor the collision boxes belong to, so ground floor furniture does not
  // block anyone walking on the first floor.
  function floorBuilder(yBase, level, rooms) {
    const wallH = (yBase === 0 ? H : yBase === FLOOR_UP ? LH - yBase : P.topCeilingY - yBase);
    const tag = c => { c.level = level; return c; };
    const box = (x, y, z, width, height, depth, color, solid = true) => {
      kit.addBox(group, null, { x, y: yBase + y, z, width, height, depth, color, solid: false });
      if (solid) colliders.push(tag({ x, z, width, depth, height }));
    };
    function wallAlongX(z, xa, xb, doorways = [], top = wallH, doorHeight = 3.8) {
      let cursor = xa;
      for (const [c, w] of [...doorways].sort((a, b) => a[0] - b[0])) {
        if (c - w / 2 > cursor) box((cursor + c - w / 2) / 2, top / 2, z, c - w / 2 - cursor, top, T, wallColor);
        box(c, (doorHeight + top) / 2, z, w, top - doorHeight, T, wallColor, false);
        cursor = c + w / 2;
      }
      if (xb > cursor) box((cursor + xb) / 2, top / 2, z, xb - cursor, top, T, wallColor);
    }
    function wallAlongZ(x, za, zb, doorways = [], top = wallH, doorHeight = 3.8) {
      let cursor = za;
      for (const [c, w] of [...doorways].sort((a, b) => a[0] - b[0])) {
        if (c - w / 2 > cursor) box(x, top / 2, (cursor + c - w / 2) / 2, T, top, c - w / 2 - cursor, wallColor);
        box(x, (doorHeight + top) / 2, c, T, top - doorHeight, w, wallColor, false);
        cursor = c + w / 2;
      }
      if (zb > cursor) box(x, top / 2, (cursor + zb) / 2, T, top, zb - cursor, wallColor);
    }
    return { box, wallAlongX, wallAlongZ, wallH, tag };
  }

  // ---------- Floors and ceilings ----------
  const tiled = (c1, c2, tile, width, depth, y, height, cx, cz) => {
    let mat = kit.material(c1);
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 128; canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = c1; ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = c2; ctx.fillRect(0, 0, 64, 64); ctx.fillRect(64, 64, 64, 64);
      const map = new THREE.CanvasTexture(canvas);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(width / (tile * 2), depth / (tile * 2));
      map.colorSpace = THREE.SRGBColorSpace;
      mat = new THREE.MeshLambertMaterial({ map });
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.position.set(cx, y, cz);
    mesh.userData.coat = true;   // polished floor tiles
    mesh.userData.mirror = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const ground = floorBuilder(0, 0, groundRooms);
  const upper = floorBuilder(FLOOR_UP, 1, upperRooms);
  // The second floor has its walls and doorways. Its rooms stay empty until they are described.
  const top = floorBuilder(FLOOR_2, 2, upperRooms);

  ground.box((P.minX + P.maxX) / 2, 0.03, midZ, P.maxX - P.minX - 0.3, 0.06, depthZ - 0.3, '#a9a38f', false);
  tiled('#8c846f', '#b5ad97', 2, P.maxX - roomsEast - 0.3, depthZ - 0.3, 0.08, 0.04, (roomsEast + P.maxX) / 2, midZ);
  tiled('#8c846f', '#b5ad97', 2, P.roomsMinX - P.minX - 0.3, depthZ - 0.3, 0.08, 0.04, (P.minX + P.roomsMinX) / 2, midZ);
  tiled('#d6d2c4', '#c3bfb0', 1.5, roomsEast - P.roomsMinX - 0.3, P.corridor.maxZ - P.corridor.minZ, 0.08, 0.04, (P.roomsMinX + roomsEast) / 2, midZ);
  for (const r of groundRooms) {
    ground.box(r.cx, 0.075, r.north ? (P.minZ + P.corridor.minZ) / 2 : (P.corridor.maxZ + P.maxZ) / 2,
      r.x2 - r.x1 - 0.5, 0.03, P.corridor.minZ - P.minZ - 0.5, '#6f7d8c', false);
  }
  // First floor carpet in each classroom and lecture hall
  for (const r of upperRooms) {
    upper.box(r.cx, 0.075, r.north ? (P.minZ + P.corridor.minZ) / 2 : (P.corridor.maxZ + P.maxZ) / 2,
      roomWidth - 0.5, 0.03, P.corridor.minZ - P.minZ - 0.5, '#7b6f5e', false);
  }
  // First floor corridor tiles
  tiled('#d6d2c4', '#c3bfb0', 1.5, roomsEast - P.roomsMinX - 0.3, P.corridor.maxZ - P.corridor.minZ, FLOOR_UP + 0.02, 0.04, (P.roomsMinX + roomsEast) / 2, midZ);

  // The slab between the floors (ceiling of the ground rooms, floor of the first floor rooms)
  const slabX = (P.roomsMinX + roomsEast) / 2;
  ground.box(slabX, H + 0.1, midZ, roomsEast - P.roomsMinX, 0.2, depthZ, '#b4ae9c', false);
  // The second floor slab over the rooms (the halls draw their own, around the stairs) and the top ceiling
  ground.box(slabX, LH + 0.1, midZ, roomsEast - P.roomsMinX, 0.2, depthZ, '#b4ae9c', false);
  tiled('#d6d2c4', '#c3bfb0', 1.5, roomsEast - P.roomsMinX - 0.3, P.corridor.maxZ - P.corridor.minZ, FLOOR_2 + 0.02, 0.04, (P.roomsMinX + roomsEast) / 2, midZ);
  ground.box((P.minX + P.maxX) / 2, P.topCeilingY + 0.1, midZ, P.maxX - P.minX, 0.2, depthZ, '#fbf9f2', false);

  // ---------- Outer wall colliders (every floor) ----------
  const wall = (x, z, width, depth) => colliders.push({ x, z, width, depth, height: P.topCeilingY, level: 'all' });
  wall((P.minX + P.maxX) / 2, P.minZ, P.maxX - P.minX, 0.6);
  wall((P.minX + P.maxX) / 2, P.maxZ, P.maxX - P.minX, 0.6);
  // The end walls are solid on the ground floor (apart from the entrance) and open onto the
  // balconies upstairs, leaving only a short stub at each corner
  const groundWall = (x, z, depth) => colliders.push({ x, z, width: 0.6, depth, height: P.topCeilingY, level: 0 });
  groundWall(P.minX, midZ, depthZ);
  groundWall(P.maxX, (P.minZ + 140.4) / 2, 140.4 - P.minZ);
  groundWall(P.maxX, (143.6 + P.maxZ) / 2, P.maxZ - 143.6);
  for (const x of [P.minX, P.maxX]) {
    for (const z of [P.minZ + 0.75, P.maxZ - 0.75]) for (const level of [1, 2]) colliders.push({ x, z, width: 0.6, depth: 1.5, height: P.topCeilingY, level });
  }

  // ---------- Walls on both floors ----------
  const corridorWidth = P.corridor.maxZ - P.corridor.minZ;
  for (const [fb, rooms] of [[ground, groundRooms], [upper, upperRooms], [top, upperRooms]]) {
    const doorwaysFor = north => rooms.filter(r => r.north === north).map(r => [r.cx, 3.2]);
    fb.wallAlongX(P.corridor.minZ, P.roomsMinX, roomsEast, doorwaysFor(true));
    fb.wallAlongX(P.corridor.maxZ, P.roomsMinX, roomsEast, doorwaysFor(false));
    for (const x of fb === ground ? groundPlan(dx).partitions : P.partitionsX) {
      fb.wallAlongZ(x, P.minZ, P.corridor.minZ);
      fb.wallAlongZ(x, P.corridor.maxZ, P.maxZ);
    }
    // Walls between the rooms and the two halls, with the corridor opening through them
    fb.wallAlongZ(roomsEast, P.minZ, P.maxZ, [[midZ, corridorWidth]], fb.wallH, 4.2);
    fb.wallAlongZ(P.roomsMinX, P.minZ, P.maxZ, [[midZ, corridorWidth]], fb.wallH, 4.2);
    // Signs above the doorways
    const signY = (fb === upper ? FLOOR_UP : 0) + 4.1;
    for (const r of fb === top ? [] : rooms) {
      kit.addSign(group, {
        text: r.name, x: r.cx, y: signY, z: r.north ? P.corridor.minZ + 0.2 : P.corridor.maxZ - 0.2,
        faces: r.north ? '+z' : '-z', width: 3, background: '#1d2a4d', color: '#ffffff'
      });
    }
  }

  // ---------- Upstairs doors from the two halls into the faculty corridor ----------
  const doors = [];
  for (const [level, base, name] of [[1, FLOOR_UP, 'upper'], [2, FLOOR_2, 'top']]) {
    for (const [x, nx, end] of [[roomsEast, 1, 'front'], [P.roomsMinX, -1, 'back']]) {
      // The posts of the frame, so nobody squeezes past beside the leaves
      for (const side of [-2, 2]) colliders.push({ x, z: midZ + side, width: T, depth: 0.5, height: base + 4.2, level });
      doors.push(kit.addDoor(group, { id: `law_${name}_${end}_door`, x, z: midZ, nx, nz: 0, angle: Math.PI / 2, width: 3.5, height: 4.2, base, level, glass: true }));
    }
  }

  // ---------- Furniture ----------
  const wood = '#8b5a2b';
  const darkWood = '#5a3a22';
  const chairColor = '#2c3e50';
  const sofaColor = '#34495e';
  const steel = '#8a8d91';
  const furnish = (fb, rooms) => {
    for (const r of rooms) {
      const dir = r.north ? 1 : -1;
      const farFace = r.north ? P.minZ + 0.2 : P.maxZ - 0.2;
      const zAt = d => farFace + dir * d;
      const desk = (x, d, w = 1.8, deep = 0.8, color = wood) => fb.box(x, 0.4, zAt(d), w, 0.8, deep, color);
      const chair = (x, d) => fb.box(x, 0.25, zAt(d), 0.55, 0.5, 0.55, chairColor, false);
      const shelf = (x, d, len = 3) => fb.box(x, 1.15, zAt(d), 0.55, 2.3, len, darkWood);
      const cabinet = (x, d) => fb.box(x, 0.65, zAt(d), 0.7, 1.3, 0.6, steel);
      const table = (x, d, w = 3.2, deep = 1.3) => {
        fb.box(x, 0.39, zAt(d), w, 0.78, deep, wood);
        for (const side of [-1, 1]) for (let i = -1; i <= 1; i += 2) chair(x + i * w * 0.28, d + side * (deep / 2 + 0.55));
      };
      const sofa = (x, d, len = 2.4) => fb.box(x, 0.45, zAt(d), 0.9, 0.9, len, sofaColor);
      // Rows of desks leave a wide aisle in the middle and along each side
      const fit = Math.min(1, (r.x2 - r.x1) / roomWidth);
      const rowBlock = (zOffset, color) => {
        const inner = 1.5;
        const outer = roomWidth / 2 - 2.2;
        for (const side of [-1, 1]) fb.box(r.cx + side * fit * (inner + outer) / 2, 0.45, zAt(zOffset), (outer - inner) * fit, 0.9, 0.7, color);
      };

      if (r.kind === 'classroom' || r.kind === 'lecture') {
        // A whiteboard on the far wall, a teacher's desk, and rows of student desks
        fb.box(r.cx, 1.6, zAt(0.12), 6, 1.5, 0.1, '#f7f7f2', false);
        fb.box(r.cx, 0.55, zAt(1.0), 2, 1.1, 0.8, '#6b3a1e');
        const rows = r.kind === 'lecture' ? 4 : 3;
        for (let i = 0; i < rows; i++) rowBlock(2.4 + i * 1.2, wood);
        continue;
      }
      shelf(r.x1 + 0.5, 2.4);
      shelf(r.x2 - 0.5, 2.4);
      cabinet(r.x1 + 1.0, 7.2);
      cabinet(r.x2 - 1.0, 7.2);
      if (r.kind === 'shared') {
        for (const dx of [-3.6, 0, 3.6]) { desk(r.cx + dx * fit, 0.6); chair(r.cx + dx * fit, 1.6); }
        shelf(r.x2 - 0.5, 5.6, 2.2);
        table(r.cx, 4.6);
      } else if (r.kind === 'hod') {
        desk(r.cx, 1.0, 2.4, 1.0, darkWood); chair(r.cx, 2.1);
        desk(r.cx - 3.6 * fit, 0.6); chair(r.cx - 3.6 * fit, 1.6);
        desk(r.cx + 3.6 * fit, 0.6); chair(r.cx + 3.6 * fit, 1.6);
        shelf(r.x2 - 0.5, 5.6, 2.2);
        table(r.cx, 4.6);
      } else if (r.kind === 'dean') {
        desk(r.cx, 0.8, 2.8, 1.0, darkWood); chair(r.cx, 2.0);
        chair(r.cx - 0.8 * fit, 3.4); chair(r.cx + 0.8 * fit, 3.4);
        sofa(r.x2 - 0.9, 5.0); sofa(r.x1 + 0.9, 5.0);
        fb.box(r.cx, 0.2, zAt(5.0), 1.2, 0.4, 0.9, wood);
      } else if (r.kind === 'secretary') {
        for (const dx of [-3.6, 0, 3.6]) { desk(r.cx + dx * fit, 0.6); chair(r.cx + dx * fit, 1.6); }
        fb.box(r.cx + 4 * fit, 0.55, zAt(6.2), 2, 1.1, 0.7, darkWood);
        table(r.cx - 1 * fit, 4.2, 2.4, 1.1);
      } else {
        sofa(r.x1 + 0.9, 3.2, 3); sofa(r.x2 - 0.9, 3.2, 3);
        table(r.cx, 4.4, 3.6, 1.4);
        fb.box(r.cx, 0.45, zAt(0.9), 3.2, 0.9, 0.7, steel);
      }
    }
  };
  furnish(ground, groundRooms);
  furnish(upper, upperRooms);

  // ---------- The two halls with their stairs ----------
  const surfaces = [];
  const hallZones = [];
  const halls = [
    { name: 'lobby', outerX: P.maxX, innerX: roomsEast, dirIn: -1 },
    { name: 'end hall', outerX: P.minX, innerX: P.roomsMinX, dirIn: 1 }
  ];
  for (const hall of halls) {
    const built = buildHall(THREE, kit, group, hall, P);
    colliders.push(...built.colliders);
    surfaces.push(...built.surfaces);
    hallZones.push(...built.zones);
  }
  // The first floor of the rooms and corridor
  surfaces.push({ minX: P.roomsMinX, maxX: roomsEast, minZ: P.minZ, maxZ: P.maxZ, y: FLOOR_UP });
  surfaces.push({ minX: P.roomsMinX, maxX: roomsEast, minZ: P.minZ, maxZ: P.maxZ, y: FLOOR_2 });

  // ---------- Lamps and lights ----------
  const addLamp = (x, y, z, w = 1.6, d = 0.5) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), lampMat);
    mesh.userData.shaft = 4.2;
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  for (const [x, z] of [[21.4, 142], [-46.9, 142]]) addLamp(x, LH - 0.05, z, 2, 1);
  for (const [yBase, ceiling] of [[0, H], [FLOOR_UP, LH], [FLOOR_2, P.topCeilingY]]) {
    for (let x = -41; x <= 15; x += 7) addLamp(x, ceiling - 0.05, midZ);
    for (const r of yBase ? upperRooms : groundRooms) {
      const z = r.north ? 136 : 148;
      addLamp(r.cx - 2.5, ceiling - 0.05, z); addLamp(r.cx + 2.5, ceiling - 0.05, z);
    }
  }
  const addLight = (x, y, z, intensity, distance) => {
    const light = new THREE.PointLight(0xfff0cc, intensity, distance, 1.5);
    light.position.set(x, y, z);
    light.userData.interior = intensity;
    group.add(light);
  };
  addLight(21.4, LH - 1.5, 137, 90, 34);
  addLight(21.4, LH - 1.5, 147, 90, 34);
  addLight(-46.9, LH - 1.5, 142, 90, 34);
  for (const x of [-32, -14, 6]) addLight(x, H - 0.8, midZ, 40, 22);
  for (const x of [-32, -14, 6]) addLight(x, FLOOR_UP + H - 0.8, midZ, 40, 22);

  return {
    group,
    colliders,
    surfaces,
    doors,
    // Where the ceiling is on each floor, so the camera can stay below it while the player is inside
    zones: [
      ...hallZones,
      { level: 0, bounds: { minX: P.roomsMinX, maxX: roomsEast, minZ: P.minZ, maxZ: P.maxZ }, ceilingY: H },
      { level: 1, bounds: { minX: P.minX, maxX: P.maxX, minZ: P.minZ, maxZ: P.maxZ }, ceilingY: LH },
      { level: 2, bounds: { minX: P.minX, maxX: P.maxX, minZ: P.minZ, maxZ: P.maxZ }, ceilingY: P.topCeilingY }
    ],
    landmarks: [{ name: 'Law Faculty Lobby', x: 23, z: 142 }]
  };
}
