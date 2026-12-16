export function buildGate(THREE, kit, data) {
  const { boundary, roads, pitch } = data;
  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  kit.addWall(group, colliders, {
    points: boundary,
    height: 3,
    thickness: 1,
    color: '#bfe3e6'
  });

  const gateGap = { xMin: 32.5, xMax: 47, zMin: 143, zMax: 153 };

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

  const gatehouseX = 39.7;
  const gatehouseZ = 147;
  const gatehouseWidth = 4.5;
  const gatehouseDepth = 4;
  const gatehouseHeight = 7;
  const gateColor = kit.material('#bfe3e6');
  const navyColor = kit.material('#1d2a4d');
  const blueColor = kit.material('#3fae8c');

  kit.addBox(group, colliders, {
    x: gatehouseX,
    y: gatehouseHeight / 2,
    z: gatehouseZ,
    width: gatehouseWidth,
    height: gatehouseHeight,
    depth: gatehouseDepth,
    color: '#bfe3e6',
    solid: true
  });

  const crestGeo = new THREE.CircleGeometry(1.2, 32);
  const crestMat = kit.material('#1d2a4d');
  const crestMesh = new THREE.Mesh(crestGeo, crestMat);
  crestMesh.position.set(gatehouseX, gatehouseHeight - 1.5, gatehouseZ + gatehouseDepth / 2 + 0.05);
  crestMesh.rotation.y = 0;
  group.add(crestMesh);

  kit.addSign(group, {
    text: 'ANCHOR UNIVERSITY',
    x: gatehouseX,
    y: 5,
    z: 149.1,
    faces: '+z',
    width: 6
  });

  const gateLeafWidth = 0.4;
  const gateLeafHeight = 4;
  const gateLeafDepth = 4;

  const gateLeafGeo = new THREE.BoxGeometry(gateLeafWidth, gateLeafHeight, gateLeafDepth);
  const gateLeafMat = kit.material('#1d2a4d');

  let leftLeaf = new THREE.Mesh(gateLeafGeo, gateLeafMat);
  leftLeaf.position.set(32.7, gateLeafHeight / 2, 145);
  group.add(leftLeaf);
  colliders.push({ x: 32.7, z: 145, width: gateLeafWidth, depth: gateLeafDepth, height: gateLeafHeight });

  let rightLeaf = new THREE.Mesh(gateLeafGeo, gateLeafMat);
  rightLeaf.position.set(46.8, gateLeafHeight / 2, 145);
  group.add(rightLeaf);
  colliders.push({ x: 46.8, z: 145, width: gateLeafWidth, depth: gateLeafDepth, height: gateLeafHeight });

  const securityPostWidth = 4;
  const securityPostDepth = 5;
  const securityPostHeight = 3;
  const securityPostX = 30.5;
  const securityPostZ = 146.5;

  kit.addBox(group, colliders, {
    x: securityPostX,
    y: securityPostHeight / 2,
    z: securityPostZ,
    width: securityPostWidth,
    height: securityPostHeight,
    depth: securityPostDepth,
    color: '#bfe3e6',
    solid: true
  });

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

  const treeHeight = 3;
  const trunkDiameter = 0.5;
  const foliageRadius = 1.8;
  const treeTrunkColor = kit.material('#8b4513');
  const treeFoliageColor = kit.material('#228b22');

  for (let z = 65; z <= 125; z += 8) {
    const x = ((18 + (z - 38) * 0.243) + (16 + (z - 61) * 0.232)) / 2;

    const treeGroup = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(trunkDiameter / 2, trunkDiameter / 2, treeHeight, 6);
    const trunkMesh = new THREE.Mesh(trunkGeo, treeTrunkColor);
    trunkMesh.castShadow = true;
    trunkMesh.position.set(0, treeHeight / 2, 0);
    treeGroup.add(trunkMesh);

    const foliageGeo = new THREE.SphereGeometry(foliageRadius, 12, 12);
    foliageGeo.scale(1, 1.5, 1);
    const foliageMesh = new THREE.Mesh(foliageGeo, treeFoliageColor);
    foliageMesh.castShadow = true;
    foliageMesh.position.set(0, treeHeight + 1, 0);
    treeGroup.add(foliageMesh);

    treeGroup.position.set(x, 0, z);
    group.add(treeGroup);
  }

  landmarks.push({ name: 'Main Gate', x: 44.4, z: 141 });
  landmarks.push({ name: 'Sports Area', x: 66, z: 130 });

  return {
    group,
    colliders,
    landmarks
  };
}
