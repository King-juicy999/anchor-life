// The sports area east of the gate avenue: the netted basketball court is the first thing seen from
// the gate, then the football pitch, then the Boys' Hostel.
// Real sizes in unscaled campus metres (FIBA court 28 x 15, FIFA pitch 105 x 68).

// The court is drawn larger than FIBA size so it feels right next to the players
export const COURT_SCALE = 1.2;
export const COURT = { minX: 72, maxX: 105.6, minZ: 153, maxZ: 171 }; // the painted lines, lying west to east
export const CAGE = { minX: 70, maxX: 107.6, minZ: 150, maxZ: 174, height: 7, gateWidth: 2.4, gateHeight: 2.8 };
export const PITCH = { minX: 54, maxX: 159, minZ: 79, maxZ: 147 };
// The seating behind the court (covered) and along the pitch (open tiers)
export const COVERED = { minX: 111, maxX: 117, minZ: 151, maxZ: 174, roof: 3 };
export const STANDS = { minX: 117, maxX: 156, minZ: 151, maxZ: 159 };

export function buildSports(THREE, kit) {
  const group = new THREE.Group();
  const colliders = [];
  const doors = [];

  const white = '#ffffff';
  const post = '#1d2a4d';
  const netMaterial = new THREE.LineBasicMaterial({ color: 0xd9dee5, transparent: true, opacity: 0.55 });

  const box = (x, y, z, width, height, depth, color, parent = group, rotationY = 0) =>
    kit.addBox(parent, null, { x, y, z, width, height, depth, color, rotationY, solid: false });
  const slab = (minX, maxX, minZ, maxZ, y, color) =>
    box((minX + maxX) / 2, y - 0.02, (minZ + maxZ) / 2, maxX - minX, 0.04, maxZ - minZ, color);
  const block = (x, z, width, depth, height) => colliders.push({ x, z, width, depth, height, level: 0, noCamera: true });

  // Painted lines, straight and curved
  const line = (x1, z1, x2, z2, width) => {
    const length = Math.hypot(x2 - x1, z2 - z1);
    box((x1 + x2) / 2, 0.09, (z1 + z2) / 2, length + width, 0.02, width, white, group, -Math.atan2(z2 - z1, x2 - x1));
  };
  const arc = (x, z, radius, from, to, width) => {
    const steps = Math.max(4, Math.ceil((to - from) * radius / 0.8));
    for (let i = 0; i < steps; i++) {
      const a = from + (to - from) * i / steps;
      const b = from + (to - from) * (i + 1) / steps;
      line(x + Math.cos(a) * radius, z + Math.sin(a) * radius, x + Math.cos(b) * radius, z + Math.sin(b) * radius, width);
    }
  };
  const rect = (minX, maxX, minZ, maxZ, width) => {
    line(minX, minZ, maxX, minZ, width);
    line(minX, maxZ, maxX, maxZ, width);
    line(minX, minZ, minX, maxZ, width);
    line(maxX, minZ, maxX, maxZ, width);
  };

  // A net stretched between four corners, drawn as a grid of thin cords
  const net = (parent, a, b, c, d, cell) => {
    const corner = [a, b, c, d].map(p => new THREE.Vector3(...p));
    const [pa, pb, pc, pd] = corner;
    const points = [];
    const across = Math.max(1, Math.round(pa.distanceTo(pb) / cell));
    const up = Math.max(1, Math.round(pa.distanceTo(pd) / cell));
    for (let i = 0; i <= across; i++) points.push(pa.clone().lerp(pb, i / across), pd.clone().lerp(pc, i / across));
    for (let i = 0; i <= up; i++) points.push(pa.clone().lerp(pd, i / up), pb.clone().lerp(pc, i / up));
    parent.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), netMaterial));
  };

  // The gates sit to one side of the middle, so the hoop posts do not stand in the doorway, and
  // on the north side so the walk from the avenue passes the sports store
  const gateZ = (COURT.minZ + COURT.maxZ) / 2 - 5;

  // ---- Walkways: avenue to the court, court round to the pitch, and one in front of the hostel ----
  const paving = '#d4c0a1';
  slab(46.5, CAGE.minX, gateZ - 1.5, gateZ + 1.5, 0.07, paving);
  slab(CAGE.maxX, CAGE.maxX + 3.5, gateZ - 1.5, gateZ + 1.5, 0.07, paving);
  slab(CAGE.maxX + 0.5, CAGE.maxX + 3.5, PITCH.maxZ + 2, gateZ - 1.5, 0.07, paving);
  slab(29, 163, 74.5, 77.5, 0.07, paving);

  // ---- Basketball court ----
  const C = COURT;
  const K = COURT_SCALE;
  const cx = (C.minX + C.maxX) / 2;
  const cz = (C.minZ + C.maxZ) / 2;
  slab(CAGE.minX, CAGE.maxX, CAGE.minZ, CAGE.maxZ, 0.05, '#3f8f7a');
  slab(C.minX, C.maxX, C.minZ, C.maxZ, 0.07, '#c4773f');
  rect(C.minX, C.maxX, C.minZ, C.maxZ, 0.12);
  line(cx, C.minZ, cx, C.maxZ, 0.12);
  arc(cx, cz, 1.8 * K, 0, Math.PI * 2, 0.1);

  for (const [baseline, into] of [[C.minX, 1], [C.maxX, -1]]) {
    const x = d => baseline + into * d;
    const facing = into > 0 ? 0 : Math.PI;
    rect(Math.min(baseline, x(5.8 * K)), Math.max(baseline, x(5.8 * K)), cz - 2.45 * K, cz + 2.45 * K, 0.1);
    arc(x(5.8 * K), cz, 1.8 * K, facing - Math.PI / 2, facing + Math.PI / 2, 0.1);
    const sweep = Math.asin(6.6 / 6.75);
    arc(x(1.575 * K), cz, 6.75 * K, facing - sweep, facing + sweep, 0.1);
    for (const side of [-6.6 * K, 6.6 * K]) line(baseline, cz + side, x((1.575 + 6.75 * Math.cos(sweep)) * K), cz + side, 0.1);
    arc(x(1.575 * K), cz, 1.25 * K, facing - Math.PI / 2, facing + Math.PI / 2, 0.08);

    // Hoop: post behind the baseline, arm, backboard, rim and net
    box(x(-0.9), 1.75, cz, 0.3, 3.5, 0.3, post);
    box(x(1.2 * K - 1.05), 3.35, cz, 2.1, 0.16, 0.16, post);
    box(x(1.2 * K), 3.42, cz, 0.08, 1.05, 1.8, white);
    box(x(1.2 * K + 0.05), 3.27, cz, 0.02, 0.45, 0.6, '#c0392b');
    box(x(1.2 * K + 0.065), 3.27, cz, 0.02, 0.34, 0.48, white);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 6, 20), kit.material('#e8641e'));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(x(1.575 * K), 3.05, cz);
    group.add(rim);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.4, 10, 2, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
    cord.position.set(x(1.575 * K), 2.83, cz);
    group.add(cord);
    block(x(-0.9), cz, 0.3, 0.3, 3.5);
  }

  // ---- The net cage around the court, with a small double gate front and back ----
  const { minX, maxX, minZ, maxZ, height, gateWidth, gateHeight } = CAGE;
  const gateMin = gateZ - gateWidth / 2;
  const gateMax = gateZ + gateWidth / 2;

  // One straight stretch of fence: posts, top and bottom rails, net and the solid line
  const fence = (x1, z1, x2, z2, solid = true, from = 0) => {
    const length = Math.hypot(x2 - x1, z2 - z1);
    const count = Math.max(1, Math.ceil(length / 4));
    for (let i = 0; i <= count; i++) {
      box(x1 + (x2 - x1) * i / count, height / 2, z1 + (z2 - z1) * i / count, 0.16, height, 0.16, post);
    }
    const angle = -Math.atan2(z2 - z1, x2 - x1);
    box((x1 + x2) / 2, height, (z1 + z2) / 2, length, 0.12, 0.12, post, group, angle);
    if (from === 0) box((x1 + x2) / 2, 0.15, (z1 + z2) / 2, length, 0.1, 0.1, post, group, angle);
    net(group, [x1, from, z1], [x2, from, z2], [x2, height, z2], [x1, height, z1], 0.45);
    if (solid) block((x1 + x2) / 2, (z1 + z2) / 2, Math.abs(x2 - x1) + 0.2, Math.abs(z2 - z1) + 0.2, height);
  };

  fence(minX, minZ, maxX, minZ);
  // The same net runs on past the court, with one opening where the path goes to the pitch
  fence(PITCH.minX, minZ, minX, minZ);
  fence(maxX, minZ, maxX + 0.5, minZ);
  fence(maxX + 4.5, minZ, PITCH.maxX, minZ);
  fence(minX, maxZ, maxX, maxZ);
  for (const [x, out, id] of [[minX, -1, 'court_front_gate'], [maxX, 1, 'court_back_gate']]) {
    fence(x, minZ, x, gateMin);
    fence(x, gateMax, x, maxZ);
    fence(x, gateMin, x, gateMax, false, gateHeight);   // net above the gate only

    const holder = new THREE.Group();
    holder.position.set(x, 0, gateZ);
    holder.rotation.y = Math.PI / 2;
    group.add(holder);
    const leaf = gateWidth / 2;
    const [leftPivot, rightPivot] = [-1, 1].map(side => {
      const pivot = new THREE.Group();
      pivot.position.set(side * leaf, 0, 0);
      holder.add(pivot);
      const mid = -side * leaf / 2;
      for (const y of [0.12, gateHeight / 2, gateHeight - 0.05]) box(mid, y, 0, leaf - 0.04, 0.1, 0.1, '#8d96a3', pivot);
      for (const along of [0.05, leaf - 0.05]) box(-side * along, gateHeight / 2, 0, 0.1, gateHeight, 0.1, '#8d96a3', pivot);
      net(pivot, [0, 0.1, 0], [-side * leaf, 0.1, 0], [-side * leaf, gateHeight, 0], [0, gateHeight, 0], 0.3);
      return pivot;
    });
    doors.push({
      id, level: 0, glass: true, angle: Math.PI / 2, x, z: gateZ, nx: out, nz: 0,
      width: gateWidth, height: gateHeight, s: out, leftPivot, rightPivot
    });
  }

  // ---- Football pitch ----
  const P = PITCH;
  const px = (P.minX + P.maxX) / 2;
  const pz = (P.minZ + P.maxZ) / 2;
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    const a = P.minX + (P.maxX - P.minX) * i / stripes;
    slab(a, a + (P.maxX - P.minX) / stripes, P.minZ, P.maxZ, 0.06, i % 2 ? '#3f8a35' : '#4a9a3e');
  }
  slab(P.minX - 2.5, P.minX, P.minZ - 2, P.maxZ + 2, 0.06, '#4a9a3e');
  slab(P.maxX, P.maxX + 2.5, P.minZ - 2, P.maxZ + 2, 0.06, '#4a9a3e');
  rect(P.minX, P.maxX, P.minZ, P.maxZ, 0.25);
  line(px, P.minZ, px, P.maxZ, 0.25);
  arc(px, pz, 9.15, 0, Math.PI * 2, 0.25);
  box(px, 0.09, pz, 0.6, 0.02, 0.6, white);

  for (const [goalLine, into] of [[P.minX, 1], [P.maxX, -1]]) {
    const x = d => goalLine + into * d;
    const facing = into > 0 ? 0 : Math.PI;
    for (const [depth, half] of [[16.5, 20.16], [5.5, 9.16]]) {
      rect(Math.min(goalLine, x(depth)), Math.max(goalLine, x(depth)), pz - half, pz + half, 0.25);
    }
    box(x(11), 0.09, pz, 0.5, 0.02, 0.5, white);
    const bulge = Math.acos(5.5 / 9.15);
    arc(x(11), pz, 9.15, facing - bulge, facing + bulge, 0.25);
    for (const [z, down] of [[P.minZ, 1], [P.maxZ, -1]]) {
      const start = Math.atan2(down, into) - Math.PI / 4;
      arc(goalLine, z, 1, start, start + Math.PI / 2, 0.15);
    }

    // Goal, 7.32 wide and 2.44 high, with its net behind the line
    const back = x(-2);
    const [z1, z2] = [pz - 3.66, pz + 3.66];
    for (const z of [z1, z2]) {
      box(goalLine, 1.22, z, 0.14, 2.44, 0.14, white);
      box(x(-1), 2.44, z, 2, 0.08, 0.08, white);
      net(group, [goalLine, 0, z], [back, 0, z], [back, 2.44, z], [goalLine, 2.44, z], 0.35);
      block(x(-1), z, 2.1, 0.2, 2.44);
    }
    box(goalLine, 2.44, pz, 0.14, 0.14, 7.46, white);
    net(group, [back, 0, z1], [back, 0, z2], [back, 2.44, z2], [back, 2.44, z1], 0.35);
    net(group, [goalLine, 2.44, z1], [goalLine, 2.44, z2], [back, 2.44, z2], [back, 2.44, z1], 0.35);
    block(back, pz, 0.2, 7.5, 2.44);
  }

  // ---- Seating: a 7 shape. Covered benches behind the court, then open stands along the pitch ----
  const seats = [];
  const surfaces = [];
  const zones = [];
  const concrete = '#c9c4b8';
  const benchColor = '#1f5fa8';
  const step = 0.35;                       // height of one tier, low enough to walk up
  const SEAT = 0.3;                        // height of a bench above its tier
  const addSeat = (x, z, tier, facing) => seats.push({ x, y: tier, z, facing });
  const tier = (minX, maxX, minZ, maxZ, y) => {
    box((minX + maxX) / 2, y / 2, (minZ + maxZ) / 2, maxX - minX, y, maxZ - minZ, concrete);
    surfaces.push({ minX, maxX, minZ, maxZ, y });
  };

  // The covered arm: a front row and a raised back row, both facing the court
  const C2 = COVERED;
  slab(C2.minX, C2.maxX, C2.minZ, C2.maxZ, 0.08, concrete);
  tier(C2.minX + 2.9, C2.maxX - 0.2, C2.minZ + 0.4, C2.maxZ - 0.4, step);
  for (const [x, y] of [[C2.minX + 1.6, 0], [C2.minX + 4.3, step]]) {
    box(x, y + SEAT - 0.05, (C2.minZ + C2.maxZ) / 2, 0.55, 0.1, C2.maxZ - C2.minZ - 1.4, benchColor);
    for (let z = C2.minZ + 1; z <= C2.maxZ - 1; z += 3) box(x, y + SEAT / 2 - 0.05, z, 0.2, SEAT - 0.1, 0.2, post);
    for (let z = C2.minZ + 1.3; z <= C2.maxZ - 1.2; z += 1.2) addSeat(x, z, y, -Math.PI / 2);
  }
  for (let z = C2.minZ + 0.2; z <= C2.maxZ; z += (C2.maxZ - C2.minZ - 0.4) / 4) {
    for (const x of [C2.minX + 0.3, C2.maxX - 0.2]) {
      box(x, C2.roof / 2, z, 0.18, C2.roof, 0.18, post);
      block(x, z, 0.2, 0.2, C2.roof);
    }
  }
  box((C2.minX + C2.maxX) / 2, C2.roof + 0.1, (C2.minZ + C2.maxZ) / 2, C2.maxX - C2.minX + 0.8, 0.2, C2.maxZ - C2.minZ + 0.6, '#8d3b32');
  block(C2.maxX, (C2.minZ + C2.maxZ) / 2, 0.2, C2.maxZ - C2.minZ, C2.roof);
  zones.push({ level: 0, bounds: { minX: C2.minX, maxX: C2.maxX, minZ: C2.minZ, maxZ: C2.maxZ }, ceilingY: C2.roof });

  // The stadium arm: three tiers rising away from the pitch, facing it
  const T = STANDS;
  const depth = (T.maxZ - T.minZ) / 3;
  for (let i = 0; i < 3; i++) {
    const near = T.minZ + i * depth;
    const y = step * (i + 1);
    tier(T.minX, T.maxX, near, near + depth, y);
    box((T.minX + T.maxX) / 2, y + SEAT - 0.05, near + depth * 0.65, T.maxX - T.minX - 1, 0.1, 0.55, benchColor);
    for (let x = T.minX + 1; x <= T.maxX - 0.8; x += 1.2) addSeat(x, near + depth * 0.65, y, Math.PI);
  }
  // A rail along the back and ends, so nobody walks into the high side of the stand
  box((T.minX + T.maxX) / 2, step * 3 + 0.9, T.maxZ, T.maxX - T.minX, 0.1, 0.1, post);
  for (let x = T.minX; x <= T.maxX; x += (T.maxX - T.minX) / 12) box(x, step * 3 + 0.45, T.maxZ, 0.1, 0.9, 0.1, post);
  block((T.minX + T.maxX) / 2, T.maxZ, T.maxX - T.minX, 0.2, 2);
  for (const x of [T.minX, T.maxX]) block(x, T.minZ + depth * 2, 0.2, depth * 2, 2);

  kit.addSign(group, { text: 'SPORTS STORE', x: 80.8, y: 4, z: 175.7, faces: '-z', width: 6 });

  return { group, colliders, doors, seats, surfaces, zones, landmarks: [{ name: 'Sports Area', x: 49, z: gateZ }] };
}
