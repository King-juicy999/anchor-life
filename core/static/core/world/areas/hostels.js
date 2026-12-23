import { pavingMaterial } from '../paving.js';

export function buildHostels(THREE, kit, data) {
  const floorHeight = data.floorHeight;
  const buildings = data.buildings;

  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  const hostelIds = [45, 38, 39];
  const hostelBuildings = buildings.filter(b => hostelIds.includes(b.id));

  // The Boys' Hostel entrance sits at the back of the notch in the H, facing the faculty side
  const entrance = { id: 'hostel_door', x: 49.99, z: 48.26, width: 3.2, height: 4.2, glass: true };
  const doors = [];

  for (const b of hostelBuildings) {
    const built = kit.addBuilding(
      group,
      colliders,
      {
        points: b.points,
        holes: b.holes,
        floors: b.floors,
        floorHeight: floorHeight,
        wall: b.wall,
        roof: b.roof,
        doors: b.id === 45 ? [entrance] : undefined
      }
    );
    doors.push(...built.doors.filter(d => d.id === entrance.id).map(d => ({ ...d, s: -d.s })));
    const entranceX = b.points[0][0];
    const entranceZ = b.points[0][1];
    landmarks.push({ name: b.name.replace(/\s/g, '_'), x: entranceX, z: entranceZ });
  }

  const b38 = hostelBuildings.find(b => b.id === 38);
  const b39 = hostelBuildings.find(b => b.id === 39);

  if (b38) {
    kit.addSign(group, {
      text: "Patience Girls' Hostel",
      x: b38.points[0][0],
      y: 4,
      z: b38.points[0][1],
      faces: '+x'
    });
    landmarks.push({ name: "Patience Girls' Hostel", x: b38.points[0][0] + 3, z: b38.points[0][1] });
  }

  if (b39) {
    kit.addSign(group, {
      text: "Guest House",
      x: b39.points[0][0],
      y: 4,
      z: b39.points[0][1],
      faces: '-x'
    });
    landmarks.push({ name: "Guest House", x: b39.points[0][0] - 3, z: b39.points[0][1] });
  }

  const fBlock = data.signs.find(s => s.text === 'F BLOCK');
  const gBlock = data.signs.find(s => s.text === 'G BLOCK');

  if (fBlock) {
    kit.addSign(group, {
      text: fBlock.text,
      x: fBlock.x,
      y: 4,
      z: fBlock.z,
      faces: fBlock.faces
    });
    if (fBlock.faces === '+z') {
      landmarks.push({ name: 'F BLOCK', x: fBlock.x + 3, z: fBlock.z });
    }
  }

  if (gBlock) {
    kit.addSign(group, {
      text: gBlock.text,
      x: gBlock.x,
      y: 4,
      z: gBlock.z,
      faces: gBlock.faces
    });
    if (gBlock.faces === '+z') {
      landmarks.push({ name: 'G BLOCK', x: gBlock.x + 3, z: gBlock.z });
    }
  }

  if (b39) {
    const balconyHeight = b39.floors * floorHeight;
    const wallThickness = 0.3;
    const railingHeight = 1.2;
    const postRadius = 0.15;

    const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, railingHeight, 8);
    const postMat = kit.material('#8b4513');

    const pts = b39.points;
    let eastX = Math.max(...pts.map(p => p[0]));

    let minZ1 = -19.5;
    let maxZ1 = -0.03;
    let minZ2 = 12.11;
    let maxZ2 = 18.88;

    for (let z = minZ1; z <= maxZ1; z += 1) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.castShadow = true;
      post.position.set(eastX - wallThickness / 2, balconyHeight + railingHeight / 2, z);
      group.add(post);
    }

    for (let z = minZ2; z <= maxZ2; z += 1) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.castShadow = true;
      post.position.set(eastX - wallThickness / 2, balconyHeight + railingHeight / 2, z);
      group.add(post);
    }
  }

  // ---- The wall around the H shaped Boys' Hostel, with a gate facing the walkway ----
  const boys = hostelBuildings.find(b => b.id === 45);
  if (boys) {
    // The hostel stands at a slant, so the wall is measured along its own sides
    const [x1, z1] = boys.points[0];
    const [x2, z2] = boys.points[1];
    const length = Math.hypot(x2 - x1, z2 - z1);
    const along = [(x2 - x1) / length, (z2 - z1) / length];
    const down = [-along[1], along[0]];
    const spread = axis => boys.points.map(([x, z]) => x * axis[0] + z * axis[1]);
    const gap = 2.5;
    const [u0, u1] = [Math.min(...spread(along)) - gap, Math.max(...spread(along)) + gap];
    const [v0, v1] = [Math.min(...spread(down)) - gap, Math.max(...spread(down)) + gap];
    const at = (u, v) => [u * along[0] + v * down[0], u * along[1] + v * down[1]];
    const door = doors[0];
    const doorU = door.x * along[0] + door.z * along[1];
    const gate = door.x * down[0] + door.z * down[1];
    const wall = { height: 3, thickness: 0.5, color: '#a8cfd1' };
    kit.addWall(group, colliders, {
      ...wall,
      points: [at(u0, gate + 1), at(u0, v1), at(u1, v1), at(u1, v0), at(u0, v0), at(u0, gate - 1)]
    });
    for (const side of [-1.35, 1.35]) {
      const [x, z] = at(u0, gate + side);
      kit.addBox(group, colliders, { x, y: 1.8, z, width: 0.6, height: 3.6, depth: 0.6, color: '#1d2a4d' });
    }

    // First gate: the small door in the wall
    const [gx, gz] = at(u0, gate);
    doors.push(kit.addDoor(group, {
      id: 'hostel_gate', x: gx, z: gz, nx: -along[0], nz: -along[1],
      angle: -Math.atan2(down[1], down[0]), width: 2, height: 3.4, noCanopy: true
    }));

    // Dark hall behind the glass until the inside of the hostel is built
    kit.addBox(group, null, { x: door.x, y: 1.9, z: door.z, width: 0.04, height: 3.8, depth: 3.2, color: '#232a33', rotationY: -Math.atan2(along[1], along[0]), solid: false });

    // Paved walkway between the two doors, with football turf laid flat on both sides
    const strip = (offset, width, y, material) => {
      const length = doorU - u0;
      const [x, z] = at(u0 + length / 2, gate + offset);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, width), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = -Math.atan2(along[1], along[0]);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    strip(0, 3, 0.04, pavingMaterial(THREE, doorU - u0, 3, '#e8d9c0'));
    for (const side of [-2.6, 2.6]) strip(side, 2, 0.05, kit.material('#2f8f3a'));

    const [lx, lz] = at(u0 - 2, gate);
    landmarks.push({ name: "Boys' Hostel Gate", x: lx, z: lz });
  }

  return { group, colliders, landmarks, doors };
}