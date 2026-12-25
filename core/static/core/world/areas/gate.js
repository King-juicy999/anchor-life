import { pavingMaterial } from '../paving.js';

export function buildGate(THREE, kit, data) {
  const { boundary, roads } = data;
  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  kit.addWall(group, colliders, {
    points: boundary,
    height: 8,
    thickness: 1,
    color: '#bfe3e6'
  });

  const gateGap = { xMin: 32.5, xMax: 47, zMin: 178, zMax: 186 };

  for (let i = group.children.length - 1; i >= 0; i--) {
    const child = group.children[i];
    const p = child.position;
    if (p.x >= gateGap.xMin && p.x <= gateGap.xMax && p.z >= gateGap.zMin && p.z <= gateGap.zMax) {
      group.remove(child);
      const colIdx = colliders.findIndex(c => c.x >= gateGap.xMin && c.x <= gateGap.xMax && c.z >= gateGap.zMin && c.z <= gateGap.zMax);
      if (colIdx !== -1) {
        colliders.splice(colIdx, 1);
      }
    }
  }

  const gx = 39.7;
  const gz = 182;
  const teal = '#bfe3e6';
  const navy = '#1d2a4d';
  const tall = 2.1;
  const box = (x, y, z, width, height, depth, color, solid = false) =>
    kit.addBox(group, colliders, { x, y: y * tall, z, width, height: height * tall, depth, color, solid });

  const stoneColor = kit.material('#d4c0a1');
  const hedgeColor = kit.material('#3a5a2e');
  const benchColor = kit.material('#8b4513');
  const flagpoleColor = kit.material('#8b4513');

  const plazaXMin = 22.5;
  const plazaXMax = 30.5;
  const plazaZMin = 136;
  const plazaZMax = 148;
  const plazaWidth = plazaXMax - plazaXMin;
  const plazaDepth = plazaZMax - plazaZMin;

  const plazaGeo = new THREE.BoxGeometry(plazaWidth, 0.1, plazaDepth);
  const plazaMesh = new THREE.Mesh(plazaGeo, pavingMaterial(THREE));
  plazaMesh.castShadow = true;
  plazaMesh.receiveShadow = true;
  plazaMesh.position.set((plazaXMin + plazaXMax) / 2, 0.05, (plazaZMin + plazaZMax) / 2);
  group.add(plazaMesh);

  // A paved path runs east from the plaza to the lane road, so people walk from the road to the door
  const pathGeo = new THREE.BoxGeometry(4.2, 0.1, 4);
  const pathMesh = new THREE.Mesh(pathGeo, pavingMaterial(THREE));
  pathMesh.receiveShadow = true;
  pathMesh.position.set(plazaXMax + 2.1 - 0.2, 0.05, 142);
  group.add(pathMesh);

  // Low hedges along the north and south edges of the plaza (visual only)
  for (const z of [plazaZMin - 0.15, plazaZMax + 0.15]) {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(plazaWidth, 0.7, 0.4), hedgeColor);
    hedge.position.set((plazaXMin + plazaXMax) / 2, 0.35, z);
    group.add(hedge);
  }

  const treeHeight = 3;
  const trunkDiameter = 0.3;
  const foliageRadius = 1.2;
  const treeTrunkColor = kit.material('#8b4513');
  const treeFoliageColor = kit.material('#228b22');
  const addTree = (x, z, scale = 1) => {
    const treeGroup = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(trunkDiameter / 2, trunkDiameter / 2, treeHeight, 6), treeTrunkColor);
    trunk.castShadow = true;
    trunk.position.set(0, treeHeight / 2, 0);
    treeGroup.add(trunk);
    const foliageGeo = new THREE.SphereGeometry(foliageRadius, 12, 12);
    foliageGeo.scale(1, 1.5, 1);
    const foliage = new THREE.Mesh(foliageGeo, treeFoliageColor);
    foliage.castShadow = true;
    foliage.position.set(0, treeHeight + 1, 0);
    treeGroup.add(foliage);
    treeGroup.position.set(x, 0, z);
    treeGroup.scale.setScalar(scale);
    group.add(treeGroup);
    colliders.push({ x, z, width: trunkDiameter * 2 * scale, depth: trunkDiameter * 2 * scale, height: treeHeight * scale });
  };

  // Trees at the corners of the plaza, kept clear of the front balcony
  for (const [x, z] of [[plazaXMin + 1, plazaZMin - 4.5], [plazaXMax - 1, plazaZMin - 1.5]]) addTree(x, z, 1.3);


  const benchGeo = new THREE.BoxGeometry(1.2, 0.3, 0.4);
  const benchMesh1 = new THREE.Mesh(benchGeo, benchColor);
  benchMesh1.castShadow = true;
  benchMesh1.position.set(plazaXMin + 3, 0.15, plazaZMax - 4);
  group.add(benchMesh1);
  colliders.push({ x: plazaXMin + 3, z: plazaZMax - 4, width: 1.2, depth: 0.4, height: 0.3 });

  const benchMesh2 = new THREE.Mesh(benchGeo, benchColor);
  benchMesh2.castShadow = true;
  benchMesh2.position.set(plazaXMin + 7, 0.15, plazaZMax - 2);
  group.add(benchMesh2);
  colliders.push({ x: plazaXMin + 7, z: plazaZMax - 2, width: 1.2, depth: 0.4, height: 0.3 });

  const flagpoleHeight = 5;
  const flagpoleGeo = new THREE.CylinderGeometry(0.1, 0.1, flagpoleHeight, 8);
  const flagpoleMesh = new THREE.Mesh(flagpoleGeo, flagpoleColor);
  flagpoleMesh.castShadow = true;
  flagpoleMesh.position.set(plazaXMax - 1, flagpoleHeight / 2, plazaZMin + 1.5);
  group.add(flagpoleMesh);
  colliders.push({ x: plazaXMax - 1, z: plazaZMin + 1.5, width: 0.2, depth: 0.2, height: flagpoleHeight });

  // Pillars at both sides of the opening, with the leaves folded back against the walls
  for (const x of [32.4, 47]) {
    const away = x < gx ? -1 : 1;
    const leafZ = gz - 1.9;
    box(x, 2, gz - 1, 0.8, 4, 0.8, navy, true);
    box(x + away * 2.2, 1.8, leafZ, 4.0, 3.6, 0.25, navy, true);
    for (let i = 0; i < 5; i++) box(x + away * (0.8 + i * 0.76), 1.8, leafZ, 0.12, 3.6, 0.36, '#2f4170');
  }

  box(gx, 1.6, gz, 4.6, 3.2, 3.6, teal, true);
  box(gx, 3.35, gz, 5.4, 0.3, 4.4, navy);
  box(gx, 4.15, gz, 4.6, 1.3, 2.6, navy);
  for (const side of [1, -1]) {
    for (const dx of [-1.3, 0, 1.3]) box(gx + dx, 1.9, gz + side * 1.82, 1.0, 1.1, 0.06, navy);
    kit.addSign(group, {
      text: 'ANCHOR UNIVERSITY', x: gx, y: 4.15 * tall, z: gz + side * 1.33,
      faces: side > 0 ? '+z' : '-z', width: 4.4, background: navy, color: '#ffffff'
    });
  }

  const profile = [[2.3, 4.8], [1.55, 5.3], [1.15, 6], [0.95, 7.1]].map(([r, y]) => new THREE.Vector2(r, y));
  const tower = new THREE.Mesh(new THREE.LatheGeometry(profile, 24), kit.material(teal));
  tower.position.set(gx, 0, gz);
  tower.scale.set(1, tall, 0.55);
  tower.castShadow = true;
  group.add(tower);
  for (let i = 0; i < 6; i++) {
    const angle = i < 3 ? [-0.7, 0, 0.7][i] : [Math.PI - 0.7, Math.PI, Math.PI + 0.7][i - 3];
    const curve = new THREE.CatmullRomCurve3(profile.map(v =>
      new THREE.Vector3(Math.sin(angle) * v.x, v.y, Math.cos(angle) * v.x)));
    const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.09, 6), kit.material(navy));
    rib.position.copy(tower.position);
    rib.scale.copy(tower.scale);
    group.add(rib);
  }
  box(gx, 7.25, gz, 2.8, 0.3, 1.6, '#4a3b36');

  const disc = (radius, depth, color) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 32), kit.material(color));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(gx, 8.3 * tall, gz);
    mesh.castShadow = true;
    group.add(mesh);
  };
  disc(1.3, 0.4, teal);
  disc(0.95, 0.46, '#ffffff');
  disc(0.6, 0.52, navy);

  // The security post, built into the school wall: door on the school side, sign in window on the gate side
  const post = (x, y, z, width, height, depth, color, solid = false) =>
    kit.addBox(group, colliders, { x, y, z, width, height, depth, color, solid });
  const wall = (x, z, width, depth, height = 3.5) => post(x, height / 2, z, width, height, depth, '#f4efe2', true);
  wall(23.5, 171, 3, 0.3);
  wall(29.25, 171, 4.5, 0.3);
  wall(22, 175.7, 0.3, 9.4);
  wall(31.5, 172.5, 0.3, 3);
  wall(31.5, 179.3, 0.3, 4.6);
  wall(31.5, 175.5, 0.3, 3, 1.1);
  post(31.5, 2.95, 175.5, 0.3, 1.1, 3, '#f4efe2');
  post(31.7, 1.15, 175.5, 0.8, 0.1, 3.2, '#8b4513');
  post(31.2, 1.25, 175.5, 0.5, 0.06, 0.7, '#ffffff');
  post(26.75, 3.65, 175.8, 10.3, 0.3, 10.4, navy);
  kit.addSign(group, { text: 'SECURITY POST', x: 31.7, y: 3.1, z: 172.6, faces: '+x', width: 3 });
  kit.addSign(group, { text: 'SIGN IN HERE', x: 31.7, y: 2.75, z: 175.5, faces: '+x', width: 3 });
  // Two desks with screens and a row of lockers
  for (const x of [24, 27.5]) {
    post(x, 0.45, 178, 2, 0.9, 1, '#8b4513', true);
    post(x, 1.15, 178.2, 0.8, 0.45, 0.1, '#141416');
  }
  for (const z of [172, 173, 174]) post(22.5, 1.1, z, 0.6, 2.2, 0.8, '#5d6d7e', true);

  const chair = (x, z, facing) => {
    post(x, 0.27, z, 0.6, 0.23, 0.6, '#1d2a4d');
    post(x - Math.sin(facing) * 0.3, 0.7, z - Math.cos(facing) * 0.3, facing % Math.PI ? 0.1 : 0.6, 0.7, facing % Math.PI ? 0.6 : 0.1, '#1d2a4d');
  };
  for (const [x, z, facing] of [[30.6, 175.5, Math.PI / 2], [24, 176.9, 0], [27.5, 176.9, 0]]) chair(x, z, facing);
  // The bench behind the post, against its wall, for parents and visitors
  post(29.2, 0.27, 170.6, 4.2, 0.23, 0.6, '#8b4513');
  const seats = [27.8, 29.2, 30.6].map(x => ({ x, y: 0, z: 170.6, facing: Math.PI }));
  // Across the gate, the guards' umbrella and chairs
  post(51, 1.5, 175, 0.15, 3, 0.15, '#4a4f57', true);
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.9, 10), kit.material('#b3202a'));
  umbrella.position.set(51, 3.3, 175);
  umbrella.castShadow = true;
  group.add(umbrella);
  chair(49.8, 175, Math.PI / 2);
  chair(52.2, 175, -Math.PI / 2);
  const zones = [{ level: 0, bounds: { minX: 22, maxX: 31.5, minZ: 171, maxZ: 181 }, ceilingY: 3.5 }];

  const roadWidth = 4;

  if (roads && Array.isArray(roads)) {
    for (const road of roads) {
      if (Array.isArray(road) && road.length >= 2) {
        for (let i = 0; i < road.length - 1; i++) {
          const p1 = road[i];
          const p2 = road[i + 1];
          const [x1, z1] = p1;
          const [x2, z2] = p2;

          const dx = x2 - x1;
          const dz = z2 - z1;
          const dist = Math.hypot(dx, dz);

          if (dist > 0.1) {
            const midX = (x1 + x2) / 2;
            const midZ = (z1 + z2) / 2;

            const roadGeo = new THREE.BoxGeometry(dist, 0.1, roadWidth);
            const roadMesh = new THREE.Mesh(roadGeo, pavingMaterial(THREE));
            roadMesh.castShadow = false;
            roadMesh.receiveShadow = true;

            roadMesh.position.set(midX, 0.05, midZ);
            roadMesh.rotation.y = -Math.atan2(dz, dx);

            group.add(roadMesh);
          }
        }
      }
    }
  }

  // The only grass on the walkways: the strip the big trees stand in
  const medianX = z => ((18 + (z - 38) * 0.243) + (16 + (z - 61) * 0.232)) / 2;
  const median = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 68), kit.material('#3f7a32'));
  median.position.set(medianX(95), 0.07, 95);
  median.rotation.y = Math.atan(0.2375);
  median.receiveShadow = true;
  group.add(median);

  const treeHeightOld = 3;
  const trunkDiameterOld = 0.5;
  const foliageRadiusOld = 1.8;
  const treeTrunkColorOld = kit.material('#8b4513');
  const treeFoliageColorOld = kit.material('#228b22');

  for (let z = 65; z <= 125; z += 8) {
    const x = medianX(z);

    const treeGroup = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(trunkDiameterOld / 2, trunkDiameterOld / 2, treeHeightOld, 6);
    const trunkMesh = new THREE.Mesh(trunkGeo, treeTrunkColorOld);
    trunkMesh.castShadow = true;
    trunkMesh.position.set(0, treeHeightOld / 2, 0);
    treeGroup.add(trunkMesh);

    const foliageGeo = new THREE.SphereGeometry(foliageRadiusOld, 12, 12);
    foliageGeo.scale(1, 1.5, 1);
    const foliageMesh = new THREE.Mesh(foliageGeo, treeFoliageColorOld);
    foliageMesh.castShadow = true;
    foliageMesh.position.set(0, treeHeightOld + 1, 0);
    treeGroup.add(foliageMesh);

    treeGroup.position.set(x, 0, z);
    treeGroup.scale.setScalar(2);
    group.add(treeGroup);
  }

  landmarks.push({ name: 'Main Gate', x: 44.4, z: 176 });
  landmarks.push({ name: 'Law Faculty', x: 22, z: 142 });

  return { seats, zones, 
    group,
    colliders,
    landmarks
  };
}