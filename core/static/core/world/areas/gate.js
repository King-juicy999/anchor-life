export function buildGate(THREE, kit, data) {
  const { boundary, roads, pitch } = data;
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
  const gz = 147;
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
  const plazaMesh = new THREE.Mesh(plazaGeo, stoneColor);
  plazaMesh.castShadow = true;
  plazaMesh.receiveShadow = true;
  plazaMesh.position.set((plazaXMin + plazaXMax) / 2, 0.05, (plazaZMin + plazaZMax) / 2);
  group.add(plazaMesh);

  const pathWidth = 4;
  const pathXMax = plazaXMax;
  const pathXMin = pathXMax - pathWidth;
  const pathZMax = 150.6;
  const pathZMin = plazaZMax;
  const pathDepth = pathZMax - pathZMin;

  const pathGeo = new THREE.BoxGeometry(pathWidth, 0.1, pathDepth);
  const pathMesh = new THREE.Mesh(pathGeo, stoneColor);
  pathMesh.castShadow = true;
  pathMesh.receiveShadow = true;
  pathMesh.position.set((pathXMin + pathXMax) / 2, 0.05, (pathZMin + pathZMax) / 2);
  group.add(pathMesh);

  const hedgeDepth = 0.3;
  const hedgeHeight = 0.6;
  const hedgeThick = 0.25;

  for (let x = plazaXMin + 2; x <= plazaXMax; x += 4) {
    const hedgeGeo = new THREE.BoxGeometry(hedgeThick, hedgeHeight, hedgeDepth);
    const hedgeMesh = new THREE.Mesh(hedgeGeo, hedgeColor);
    hedgeMesh.castShadow = true;
    hedgeMesh.position.set(x, hedgeHeight / 2, plazaZMin - hedgeDepth / 2);
    group.add(hedgeMesh);
  }
  for (let x = pathXMin + 2; x <= pathXMax; x += 4) {
    const hedgeGeo = new THREE.BoxGeometry(hedgeThick, hedgeHeight, hedgeDepth);
    const hedgeMesh = new THREE.Mesh(hedgeGeo, hedgeColor);
    hedgeMesh.castShadow = true;
    hedgeMesh.position.set(x, hedgeHeight / 2, pathZMax + hedgeDepth / 2);
    group.add(hedgeMesh);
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

  // Trees at the corners of the plaza
  for (const [x, z] of [[plazaXMin + 1, plazaZMin - 1.5], [plazaXMax - 1, plazaZMin - 1.5], [plazaXMin + 1, plazaZMax + 1.5], [plazaXMax - 1, plazaZMax + 1.5]]) addTree(x, z, 1.3);

  // The entrance avenue: trees along both walls and a planted strip between the two lanes
  for (let z = 156; z <= 176; z += 6) {
    addTree(30.4, z, 1.3);
    addTree(49.6, z, 1.3);
  }
  const median = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 24), hedgeColor);
  median.position.set(39.7, 0.35, 163);
  group.add(median);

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

  // Pillars at both sides of the opening, with the right leaf folded back and the left leaf along the boundary wall below the plaza
  box(32.4, 2, gz - 1, 0.8, 4, 0.8, navy, true);
  // Right leaf at x = 47 pillar
  {
    const x = 47;
    const away = 1;
    const leafZ = gz - 1.9;
    box(x, 2, gz - 1, 0.8, 4, 0.8, navy, true);
    box(x + away * 2.2, 1.8, leafZ, 4.0, 3.6, 0.25, navy, true);
    for (let i = 0; i < 5; i++) box(x + away * (0.8 + i * 0.76), 1.8, leafZ, 0.12, 3.6, 0.36, '#2f4170');
  }
  // Left pillar at x = 32.4, and left leaf along the boundary wall below plaza (z < 136)
  {
    // Boundary wall near Law Faculty: from (34.77, 146.37) through (31.51, 148.45)
    // Leaf at z=135.4 (0.6 below plazaZMin=136), outside plaza and clear of gate lanes
    // Positioned at x=30.0: leaf spans x 28.0-32.0, clearly clear of gate lanes at x 32.5-47
    const leafZ = 135.4;
    const leafCenterX = 30.0;
    box(leafCenterX, 1.8, leafZ, 4.0, 3.6, 0.25, navy, true);
    for (let i = 0; i < 5; i++) box(leafCenterX - 1.4 + i * 0.7, 1.8, leafZ, 0.36, 3.6, 0.12, '#2f4170');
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

  const roadColor = kit.material('#555555');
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
            const roadMesh = new THREE.Mesh(roadGeo, roadColor);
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

  const basketballCourtColor = kit.material('#3fae8c');
  const lineColor = kit.material('#000000');
  const hoopColor = kit.material('#1d2a4d');

  if (pitch && Array.isArray(pitch)) {
    const courtXMin = 48;
    const courtXMax = 63;
    const courtZMin = 121;
    const courtZMax = 139;

    const courtWidth = courtXMax - courtXMin;
    const courtDepth = courtZMax - courtZMin;
    const courtGeo = new THREE.BoxGeometry(courtWidth, 0.1, courtDepth);
    const courtMesh = new THREE.Mesh(courtGeo, basketballCourtColor);
    courtMesh.castShadow = true;
    courtMesh.position.set((courtXMin + courtXMax) / 2, 0.05, (courtZMin + courtZMax) / 2);
    group.add(courtMesh);

    const centerLineGeo = new THREE.BoxGeometry(courtWidth, 0.2, 0.5);
    const centerLineMesh = new THREE.Mesh(centerLineGeo, lineColor);
    centerLineMesh.castShadow = true;
    centerLineMesh.position.set((courtXMin + courtXMax) / 2, 0.05, courtZMax - 0.25);
    group.add(centerLineMesh);

    const centerCircleRadius = 4.5;
    const centerCircleGeo = new THREE.CircleGeometry(centerCircleRadius, 32);
    const centerCircleMesh = new THREE.Mesh(centerCircleGeo, lineColor);
    centerCircleMesh.rotation.x = -Math.PI / 2;
    centerCircleMesh.position.set((courtXMin + courtXMax) / 2, 0.05, (courtZMin + courtZMax) / 2);
    group.add(centerCircleMesh);

    const hoopPostWidth = 0.3;
    const hoopPostDepth = 1.5;
    const hoopPostHeight = 3;

    const leftHoopGeo = new THREE.BoxGeometry(hoopPostWidth, hoopPostHeight, hoopPostDepth);
    const leftHoopMesh = new THREE.Mesh(leftHoopGeo, hoopColor);
    leftHoopMesh.castShadow = true;
    leftHoopMesh.position.set(courtXMin + hoopPostWidth / 2 + 0.1, hoopPostHeight / 2, (courtZMin + courtZMax) / 2);
    group.add(leftHoopMesh);

    const rightHoopGeo = new THREE.BoxGeometry(hoopPostWidth, hoopPostHeight, hoopPostDepth);
    const rightHoopMesh = new THREE.Mesh(rightHoopGeo, hoopColor);
    rightHoopMesh.castShadow = true;
    rightHoopMesh.position.set(courtXMax - hoopPostWidth / 2 - 0.1, hoopPostHeight / 2, (courtZMin + courtZMax) / 2);
    group.add(rightHoopMesh);

    const fencePostSize = 0.4;
    const fenceSpacing = 5;
    const fenceColor = kit.material('#1d2a4d');

    for (let x = courtXMin; x <= courtXMax; x += fenceSpacing) {
      const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
      const postMesh = new THREE.Mesh(postGeo, fenceColor);
      postMesh.castShadow = true;
      postMesh.position.set(x, 1, courtZMax + fencePostSize / 2 + 0.1);
      group.add(postMesh);
    }

    for (let x = courtXMin; x <= courtXMax; x += fenceSpacing) {
      const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
      const postMesh = new THREE.Mesh(postGeo, fenceColor);
      postMesh.castShadow = true;
      postMesh.position.set(x, 1, courtZMin - fencePostSize / 2 - 0.1);
      group.add(postMesh);
    }

    for (let z = courtZMin; z <= courtZMax; z += fenceSpacing) {
      const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
      const postMesh = new THREE.Mesh(postGeo, fenceColor);
      postMesh.castShadow = true;
      postMesh.position.set(courtXMin - fencePostSize / 2 - 0.1, 1, z);
      group.add(postMesh);
    }

    for (let z = courtZMin; z <= courtZMax; z += fenceSpacing) {
      const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
      const postMesh = new THREE.Mesh(postGeo, fenceColor);
      postMesh.castShadow = true;
      postMesh.position.set(courtXMax + fencePostSize / 2 + 0.1, 1, z);
      group.add(postMesh);
    }
  }

  const sandColor = kit.material('#f4e1a5');
  const footballXMin = 64;
  const footballXMax = 80;
  const footballZMin = 110;
  const footballZMax = 130;

  const footballWidth = footballXMax - footballXMin;
  const footballDepth = footballZMax - footballZMin;

  const footballGeo = new THREE.BoxGeometry(footballWidth, 0.1, footballDepth);
  const footballMesh = new THREE.Mesh(footballGeo, sandColor);
  footballMesh.castShadow = true;
  footballMesh.position.set((footballXMin + footballXMax) / 2, 0.05, (footballZMin + footballZMax) / 2);
  group.add(footballMesh);

  const goalWidth = 3;
  const goalHeight = 4;
  const goalDepth = 1;

  const leftGoalGeo = new THREE.BoxGeometry(goalDepth, goalHeight, goalWidth);
  const leftGoalMesh = new THREE.Mesh(leftGoalGeo, hoopColor);
  leftGoalMesh.castShadow = true;
  leftGoalMesh.position.set(footballXMin + goalDepth / 2 + 0.1, goalHeight / 2, (footballZMin + footballZMax) / 2);
  group.add(leftGoalMesh);

  const rightGoalGeo = new THREE.BoxGeometry(goalDepth, goalHeight, goalWidth);
  const rightGoalMesh = new THREE.Mesh(rightGoalGeo, hoopColor);
  rightGoalMesh.castShadow = true;
  rightGoalMesh.position.set(footballXMax - goalDepth / 2 - 0.1, goalHeight / 2, (footballZMin + footballZMax) / 2);
  group.add(rightGoalMesh);

  const treeHeightOld = 3;
  const trunkDiameterOld = 0.5;
  const foliageRadiusOld = 1.8;
  const treeTrunkColorOld = kit.material('#8b4513');
  const treeFoliageColorOld = kit.material('#228b22');

  for (let z = 65; z <= 125; z += 8) {
    const x = ((18 + (z - 38) * 0.243) + (16 + (z - 61) * 0.232)) / 2;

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
  landmarks.push({ name: 'Sports Area', x: 66, z: 130 });
  landmarks.push({ name: 'Law Faculty', x: 22, z: 142 });

  return {
    group,
    colliders,
    landmarks
  };
}