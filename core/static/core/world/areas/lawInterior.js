// Ground floor of Block A, the Faculty of Law. All measures in metres.
// Outer shell: x from -37 to 22, z from 132 to 152. The grand entrance is in the east wall at z = 142.
// Eight offices open off a wide corridor, and a double height lobby sits behind the entrance.
export const LAW_FLOOR_PLAN = {
  minX: -37, maxX: 22, minZ: 132, maxZ: 152,
  corridor: { minZ: 139.75, maxZ: 144.25 },
  lobbyWestX: 6,
  partitionsX: [-26.25, -15.5, -4.75],
  ceilingY: 4.5,
  lobbyCeilingY: 9
};

const roomWidth = 10.75;
export const LAW_ROOMS = [
  { name: "DEAN'S OFFICE", kind: 'dean', north: true },
  { name: 'FACULTY SECRETARY', kind: 'secretary', north: true },
  { name: 'HOD PUBLIC LAW', kind: 'hod', north: true },
  { name: 'HOD PRIVATE LAW', kind: 'hod', north: true },
  { name: 'LECTURERS OFFICE 1', kind: 'shared', north: false },
  { name: 'LECTURERS OFFICE 2', kind: 'shared', north: false },
  { name: 'LECTURERS OFFICE 3', kind: 'shared', north: false },
  { name: 'STAFF ROOM', kind: 'lounge', north: false }
].map((room, i) => {
  const x1 = LAW_FLOOR_PLAN.minX + (i % 4) * roomWidth;
  return { ...room, x1, x2: x1 + roomWidth, cx: x1 + roomWidth / 2 };
});

export function buildLawInterior(THREE, kit) {
  const P = LAW_FLOOR_PLAN;
  const group = new THREE.Group();
  const colliders = [];
  const H = P.ceilingY;
  const LH = P.lobbyCeilingY;
  const T = 0.35;
  const wallColor = '#f3efe4';
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff2c9 });

  const box = (x, y, z, width, height, depth, color, solid = true) =>
    kit.addBox(group, colliders, { x, y, z, width, height, depth, color, solid });

  // A wall along the x direction at depth z, with doorways given as [centre, width]
  function wallAlongX(z, xa, xb, doorways = [], doorHeight = 3.8) {
    let cursor = xa;
    for (const [c, w] of [...doorways].sort((a, b) => a[0] - b[0])) {
      if (c - w / 2 > cursor) box((cursor + c - w / 2) / 2, H / 2, z, c - w / 2 - cursor, H, T, wallColor);
      box(c, (doorHeight + H) / 2, z, w, H - doorHeight, T, wallColor, false);
      cursor = c + w / 2;
    }
    if (xb > cursor) box((cursor + xb) / 2, H / 2, z, xb - cursor, H, T, wallColor);
  }
  function wallAlongZ(x, za, zb, doorways = [], doorHeight = 3.8, top = H) {
    let cursor = za;
    for (const [c, w] of [...doorways].sort((a, b) => a[0] - b[0])) {
      if (c - w / 2 > cursor) box(x, top / 2, (cursor + c - w / 2) / 2, T, top, c - w / 2 - cursor, wallColor);
      box(x, (doorHeight + top) / 2, c, T, top - doorHeight, w, wallColor, false);
      cursor = c + w / 2;
    }
    if (zb > cursor) box(x, top / 2, (cursor + zb) / 2, T, top, zb - cursor, wallColor);
  }

  const midZ = (P.minZ + P.maxZ) / 2;
  const depthZ = P.maxZ - P.minZ;

  // Floors. A checkered stone floor in the lobby, large pale tiles in the corridor, carpet in offices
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
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  box((P.minX + P.maxX) / 2, 0.03, midZ, P.maxX - P.minX - 0.3, 0.06, depthZ - 0.3, '#a9a38f', false);
  tiled('#8c846f', '#b5ad97', 2, P.maxX - P.lobbyWestX - 0.3, depthZ - 0.3, 0.08, 0.04, (P.lobbyWestX + P.maxX) / 2, midZ);
  tiled('#d6d2c4', '#c3bfb0', 1.5, P.lobbyWestX - P.minX - 0.3, P.corridor.maxZ - P.corridor.minZ, 0.08, 0.04, (P.minX + P.lobbyWestX) / 2, midZ);
  for (const r of LAW_ROOMS) {
    box(r.cx, 0.075, r.north ? (P.minZ + P.corridor.minZ) / 2 : (P.corridor.maxZ + P.maxZ) / 2,
      roomWidth - 0.5, 0.03, P.corridor.minZ - P.minZ - 0.5, '#6f7d8c', false);
  }

  // Ceilings. The lobby is twice as tall as everything else.
  const roomsCeiling = box((P.minX + P.lobbyWestX) / 2, H + 0.1, midZ, P.lobbyWestX - P.minX, 0.2, depthZ, '#fbf9f2', false);
  const lobbyCeiling = box((P.lobbyWestX + P.maxX) / 2, LH + 0.1, midZ, P.maxX - P.lobbyWestX, 0.2, depthZ, '#fbf9f2', false);

  // The north wall where Block A touches Block B is not part of the outline, so draw it here
  box((-22.5 + 8.3) / 2, 9, P.minZ + 0.15, 8.3 + 22.5, 18, 0.3, '#e8dcb0', false);

  // Perimeter colliders, the outer walls themselves are drawn by the building
  const wall = (x, z, width, depth) => colliders.push({ x, z, width, depth, height: LH });
  wall((P.minX + P.maxX) / 2, P.minZ, P.maxX - P.minX, 0.6);
  wall((P.minX + P.maxX) / 2, P.maxZ, P.maxX - P.minX, 0.6);
  wall(P.minX, midZ, 0.6, depthZ);
  wall(P.maxX, (P.minZ + 139) / 2, 0.6, 139 - P.minZ);
  wall(P.maxX, (145 + P.maxZ) / 2, 0.6, P.maxZ - 145);

  // Corridor walls, office partitions and the tall wall between the lobby and the corridor
  const doorwaysFor = north => LAW_ROOMS.filter(r => r.north === north).map(r => [r.cx, 3.2]);
  wallAlongX(P.corridor.minZ, P.minX, P.lobbyWestX, doorwaysFor(true));
  wallAlongX(P.corridor.maxZ, P.minX, P.lobbyWestX, doorwaysFor(false));
  for (const x of P.partitionsX) {
    wallAlongZ(x, P.minZ, P.corridor.minZ);
    wallAlongZ(x, P.corridor.maxZ, P.maxZ);
  }
  wallAlongZ(P.lobbyWestX, P.minZ, P.maxZ, [[midZ, P.corridor.maxZ - P.corridor.minZ]], 4.2, LH);

  // Room signs above the doorways, facing the corridor
  for (const r of LAW_ROOMS) {
    kit.addSign(group, {
      text: r.name, x: r.cx, y: 4.1, z: r.north ? P.corridor.minZ + 0.2 : P.corridor.maxZ - 0.2,
      faces: r.north ? '+z' : '-z', width: 3, background: '#1d2a4d', color: '#ffffff'
    });
  }

  // Office furniture. Everything is laid out from the far wall (d = distance from it) so one
  // recipe works on both sides of the corridor. Chairs are not solid, desks and shelves are.
  const wood = '#8b5a2b';
  const darkWood = '#5a3a22';
  const chairColor = '#2c3e50';
  const sofaColor = '#34495e';
  const steel = '#8a8d91';
  for (const r of LAW_ROOMS) {
    const dir = r.north ? 1 : -1;
    const farFace = r.north ? P.minZ + 0.2 : P.maxZ - 0.2;
    const zAt = d => farFace + dir * d;
    const desk = (x, d, w = 1.8, deep = 0.8, color = wood) => box(x, 0.4, zAt(d), w, 0.8, deep, color);
    const chair = (x, d) => box(x, 0.25, zAt(d), 0.55, 0.5, 0.55, chairColor, false);
    const shelf = (x, d, len = 3) => box(x, 1.15, zAt(d), 0.55, 2.3, len, darkWood);
    const cabinet = (x, d) => box(x, 0.65, zAt(d), 0.7, 1.3, 0.6, steel);
    const table = (x, d, w = 3.2, deep = 1.3) => {
      box(x, 0.39, zAt(d), w, 0.78, deep, wood);
      for (const side of [-1, 1]) for (let i = -1; i <= 1; i += 2) chair(x + i * w * 0.28, d + side * (deep / 2 + 0.55));
    };
    const sofa = (x, d, len = 2.4) => box(x, 0.45, zAt(d), 0.9, 0.9, len, sofaColor);

    // Shelves on both side walls and filing cabinets either side of the doorway
    shelf(r.x1 + 0.5, 2.4);
    shelf(r.x2 - 0.5, 2.4);
    cabinet(r.x1 + 1.0, 7.2);
    cabinet(r.x2 - 1.0, 7.2);

    if (r.kind === 'shared') {
      for (const dx of [-3.6, 0, 3.6]) { desk(r.cx + dx, 0.6); chair(r.cx + dx, 1.6); }
      shelf(r.x2 - 0.5, 5.6, 2.2);
      table(r.cx, 4.6);
    } else if (r.kind === 'hod') {
      desk(r.cx, 1.0, 2.4, 1.0, darkWood); chair(r.cx, 2.1);
      desk(r.cx - 3.6, 0.6); chair(r.cx - 3.6, 1.6);
      desk(r.cx + 3.6, 0.6); chair(r.cx + 3.6, 1.6);
      shelf(r.x2 - 0.5, 5.6, 2.2);
      table(r.cx, 4.6);
    } else if (r.kind === 'dean') {
      desk(r.cx, 0.8, 2.8, 1.0, darkWood); chair(r.cx, 2.0);
      chair(r.cx - 0.8, -0.5 + 3.4); chair(r.cx + 0.8, 3.4);
      sofa(r.x2 - 0.9, 5.0); sofa(r.x1 + 0.9, 5.0);
      box(r.cx, 0.2, zAt(5.0), 1.2, 0.4, 0.9, wood);
    } else if (r.kind === 'secretary') {
      for (const dx of [-3.6, 0, 3.6]) { desk(r.cx + dx, 0.6); chair(r.cx + dx, 1.6); }
      box(r.cx + 4, 0.55, zAt(6.2), 2, 1.1, 0.7, darkWood);
      table(r.cx - 1, 4.2, 2.4, 1.1);
    } else {
      sofa(r.x1 + 0.9, 3.2, 3); sofa(r.x2 - 0.9, 3.2, 3);
      table(r.cx, 4.4, 3.6, 1.4);
      box(r.cx, 0.45, zAt(0.9), 3.2, 0.9, 0.7, steel);
    }
  }

  // Lobby: two straight stairways start just inside the door and climb west along the side walls.
  // The middle of the lobby stays open, so the corridor is visible straight ahead from the door.
  const stepCount = 24;
  const stairStartX = 20;
  const stairEndX = 8;
  const runLength = (stairStartX - stairEndX) / stepCount;
  const rise = H / stepCount;
  for (const [zCentre, zNear] of [[134.8, 132.3], [149.2, 151.7]]) {
    for (let i = 0; i < stepCount; i++) {
      const top = (i + 1) * rise;
      box(stairStartX - (i + 0.5) * runLength, top / 2, zCentre, runLength, top, 4.8, '#c9c0a8', false);
    }
    colliders.push({ x: (stairStartX + stairEndX) / 2, z: zCentre, width: stairStartX - stairEndX, depth: 4.8, height: H });
    // Side wall of the flight, facing the open lobby
    box((stairStartX + stairEndX) / 2, 0.5, zCentre + (zCentre < midZ ? 2.5 : -2.5), stairStartX - stairEndX, 1.0, 0.2, '#f6f5f0', false);
  }
  // Two benches facing the middle, beside the stairs
  box(13, 0.25, 138.4, 3.6, 0.5, 0.9, '#6b3a1e');
  box(13, 0.25, 145.6, 3.6, 0.5, 0.9, '#6b3a1e');

  // Ceiling lamps
  const lampMeshes = [];
  const addLamp = (x, y, z, w = 1.6, d = 0.5) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), lampMat);
    mesh.position.set(x, y, z);
    group.add(mesh);
    lampMeshes.push(mesh);
  };
  for (const [x, z] of [[12, 137], [12, 147], [18, 137], [18, 147], [15, 142]]) addLamp(x, LH - 0.05, z, 3, 1);
  for (let x = -34; x <= 3; x += 6) addLamp(x, H - 0.05, midZ);
  for (const r of LAW_ROOMS) {
    const z = r.north ? 136 : 148;
    addLamp(r.cx - 2.5, H - 0.05, z); addLamp(r.cx + 2.5, H - 0.05, z);
  }

  // Real lights, so the corridor and lobby stay bright when the sun is low or gone
  const addLight = (x, y, z, intensity, distance) => {
    const light = new THREE.PointLight(0xfff0cc, intensity, distance, 1.5);
    light.position.set(x, y, z);
    light.userData.interior = intensity;
    group.add(light);
  };
  addLight(14, LH - 1.5, 137, 90, 34);
  addLight(14, LH - 1.5, 147, 90, 34);
  for (const x of [-28, -14, 0]) addLight(x, H - 0.8, midZ, 40, 22);

  return {
    group,
    colliders,
    // Where the ceiling is, so the camera can stay below it while the player is inside
    zones: [
      { bounds: { minX: P.minX, maxX: P.lobbyWestX, minZ: P.minZ, maxZ: P.maxZ }, ceilingY: H },
      { bounds: { minX: P.lobbyWestX, maxX: P.maxX, minZ: P.minZ, maxZ: P.maxZ }, ceilingY: LH }
    ],
    landmarks: [{ name: 'Law Faculty Lobby', x: 14, z: 140 }]
  };
}
