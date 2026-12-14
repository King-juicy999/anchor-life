// Gate area builder - central gatehouse, boundary wall, pitch with basketball court and football field, roads, and trees

export function buildGate(THREE, kit, data) {
  const { boundary, roads, pitch } = data;
  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  // ============================================================
  // 1. Boundary wall along data.boundary
  //    3 m high, pale blue #bfe3e6, leaving a gap from x 32.5 to 47
  //    where z is between 143 and 153 (the gate passage)
  // ============================================================
  const wallHeight = 3;
  const wallThickness = 1;
  const wallColor = new THREE.Color('#bfe3e6');

  // Build boundary wall segments, skipping the gate gap (x 32.5-47, z 143-153)
  const gateGap = { xMin: 32.5, xMax: 47, zMin: 143, zMax: 153 };
  const boundarySegments = [];

  for (let i = 0; i < boundary.length; i++) {
    const p1 = boundary[i];
    const p2 = boundary[(i + 1) % boundary.length];

    const [x1, z1] = p1;
    const [x2, z2] = p2;

    // Check if this segment overlaps the gate gap zone
    const segXMin = Math.min(x1, x2);
    const segXMax = Math.max(x1, x2);
    const segZMin = Math.min(z1, z2);
    const segZMax = Math.max(z1, z2);

    // Skip if this edge overlaps the gate gap
    if (segXMax > gateGap.xMin && segXMin < gateGap.xMax &&
        segZMax > gateGap.zMin && segZMin < gateGap.zMax) {
      continue;
    }

    // Create wall segment along this boundary edge
    const segWidth = Math.hypot(x2 - x1, z2 - z1);
    if (segWidth > 0.1) {
      const wallSegGeo = new THREE.BoxGeometry(segWidth, wallHeight, wallThickness);
      const wallSegMesh = new THREE.Mesh(wallSegGeo, wallColor);
      wallSegMesh.castShadow = true;

      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;
      wallSegMesh.position.set(midX, wallHeight / 2, midZ);

      const angle = Math.atan2(z2 - z1, x2 - x1);
      wallSegMesh.rotation.y = angle;

      group.add(wallSegMesh);
      colliders.push({
        x: midX,
        z: midZ,
        width: segWidth,
        depth: wallThickness,
        height: wallHeight
      });
      boundarySegments.push(wallSegMesh);
    }
  }

  // ============================================================
  // 2. Gatehouse: central gatehouse centred at x 39.7, z 147
  //    4.5 wide, pale blue with tall top, round blue crest and
  //    sign ANCHOR UNIVERSITY facing +z. Navy #1d2a4d gate leaves
  //    standing open so both lanes (west 32.5-37.4, east 42-47) are walkable
  // ============================================================
  const gatehouseX = 39.7;
  const gatehouseZ = 147;
  const gatehouseWidth = 4.5;
  const gatehouseDepth = 6;
  const gatehouseHeight = 7;
  const gateColor = new THREE.Color('#bfe3e6');
  const navyColor = new THREE.Color('#1d2a4d');

  // Gatehouse main body
  const gatehouseGeo = new THREE.BoxGeometry(gatehouseWidth, gatehouseHeight, gatehouseDepth);
  const gatehouseMesh = new THREE.Mesh(gatehouseGeo, gateColor);
  gatehouseMesh.castShadow = true;
  gatehouseMesh.position.set(gatehouseX, gatehouseHeight / 2, gatehouseZ - gatehouseDepth / 2);
  group.add(gatehouseMesh);
  colliders.push({
    x: gatehouseX,
    z: gatehouseZ,
    width: gatehouseWidth,
    depth: gatehouseDepth,
    height: gatehouseHeight
  });

  // Gate tall top / round blue crest - pyramid on top
  const crestHeight = 3;
  const crestGeo = new THREE.BoxGeometry(gatehouseWidth, crestHeight, gatehouseDepth);
  const crestMesh = new THREE.Mesh(crestGeo, navyColor);
  crestMesh.castShadow = true;
  crestMesh.position.set(gatehouseX, gatehouseHeight - crestHeight / 2, gatehouseZ - gatehouseDepth / 2 - crestHeight / 2);
  group.add(crestMesh);

  // Sign: ANCHOR UNIVERSITY facing +z
  const signWidth = 8;
  const signHeight = 2;
  const signDepth = 0.3;
  const signGeo = new THREE.BoxGeometry(signWidth, signHeight, signDepth);
  const signMesh = new THREE.Mesh(signGeo, navyColor);
  signMesh.castShadow = true;
  signMesh.position.set(gatehouseX, gatehouseHeight + signHeight / 2, gatehouseZ + gatehouseDepth / 2 + signDepth / 2);
  // Rotation.y = 0 faces +z in Three.js
  group.add(signMesh);

  // ============================================================
  // 3. Gate leaves: navy #1d2a4d, standing open
  //    West lane: x 32.5 to 37.4, East lane: x 42 to 47
  // ============================================================
  const gateLeafWidth = 2.5;
  const gateLeafHeight = gatehouseHeight - 0.5;
  const gateLeafDepth = 0.5;

  // West gate leaf - at left edge of gatehouse (x=37.05)
  // Walkable lane 32.5-37.4 is to the left of this leaf
  const westGateLeafGeo = new THREE.BoxGeometry(gateLeafWidth, gateLeafHeight, gateLeafDepth);
  const westGateLeaf = new THREE.Mesh(westGateLeafGeo, navyColor);
  westGateLeaf.castShadow = true;
  westGateLeaf.position.set(37.05, gateLeafHeight / 2, gatehouseZ);
  group.add(westGateLeaf);

  // East gate leaf - at right edge of gatehouse (x=42.35)
  // Walkable lane 42-47 is to the right of this leaf
  const eastGateLeafGeo = new THREE.BoxGeometry(gateLeafWidth, gateLeafHeight, gateLeafDepth);
  const eastGateLeaf = new THREE.Mesh(eastGateLeafGeo, navyColor);
  eastGateLeaf.castShadow = true;
  eastGateLeaf.position.set(42.35, gateLeafHeight / 2, gatehouseZ);
  group.add(eastGateLeaf);

  // Colliders for gate leaves
  colliders.push({
    x: 37.05,
    z: gatehouseZ,
    width: gateLeafWidth,
    depth: gateLeafDepth,
    height: gateLeafHeight
  });
  colliders.push({
    x: 42.35,
    z: gatehouseZ,
    width: gateLeafWidth,
    depth: gateLeafDepth,
    height: gateLeafHeight
  });

  // ============================================================
  // 4. Small security post on the west side
  //    x 28.5 to 32.5, z 144 to 149
  // ============================================================
  const securityPostWidth = 32.5 - 28.5; // 4m
  const securityPostDepth = 149 - 144; // 5m
  const securityPostHeight = 3;

  const securityPostGeo = new THREE.BoxGeometry(securityPostWidth, securityPostHeight, securityPostDepth);
  const securityPostMesh = new THREE.Mesh(securityPostGeo, new THREE.Color('#bfe3e6'));
  securityPostMesh.castShadow = true;
  securityPostMesh.position.set((28.5 + 32.5) / 2, securityPostHeight / 2, (144 + 149) / 2);
  group.add(securityPostMesh);
  colliders.push({
    x: (28.5 + 32.5) / 2,
    z: (144 + 149) / 2,
    width: securityPostWidth,
    depth: securityPostDepth,
    height: securityPostHeight
  });

  // ============================================================
  // 5. Draw data.roads as flat grey strips 4 m wide, no colliders
  // ============================================================
  const roadColor = new THREE.Color('#555555');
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
            const nx = -dz / dist;
            const nz = dx / dist;

            const midX = (x1 + x2) / 2;
            const midZ = (z1 + z2) / 2;

            const roadSegLength = Math.max(dist, 0.1);
            const roadGeo = new THREE.BoxGeometry(roadSegLength, 0.1, roadWidth);
            const roadMesh = new THREE.Mesh(roadGeo, roadColor);
            roadMesh.castShadow = false;
            roadMesh.receiveShadow = true;

            roadMesh.position.set(midX, 0.05, midZ);

            const angle = Math.atan2(dz, dx);
            roadMesh.rotation.y = angle;

            group.add(roadMesh);
          }
        }
      }
    }
  }

  // ============================================================
  // 6. Basketball court inside data.pitch
  //    x 48 to 63, z 121 to 139 with lines and two hoops
  //    Color: #3fae8c (green)
  // ============================================================
  const basketballCourtColor = new THREE.Color('#3fae8c');
  const lineColor = new THREE.Color('#000000');
  const hoopColor = new THREE.Color('#1d2a4d');

  if (pitch && Array.isArray(pitch)) {
    // Find bounding box of pitch
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const point of pitch) {
      const [x, z] = point;
      minX = Math.min(minX, x);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxZ = Math.max(maxZ, z);
    }

    // Basketball court: x 48 to 63, z 121 to 139
    const courtXMin = 48;
    const courtXMax = 63;
    const courtZMin = 121;
    const courtZMax = 139;

    // Court floor
    const courtWidth = courtXMax - courtXMin; // 15
    const courtDepth = courtZMax - courtZMin; // 18
    const courtGeo = new THREE.BoxGeometry(courtWidth, 0.1, courtDepth);
    const courtMesh = new THREE.Mesh(courtGeo, basketballCourtColor);
    courtMesh.castShadow = true;
    courtMesh.position.set((courtXMin + courtXMax) / 2, 0.05, (courtZMin + courtZMax) / 2);
    group.add(courtMesh);

    // Center line
    const centerLineLength = courtWidth;
    const centerLineThickness = 0.2;
    const centerLineGeo = new THREE.BoxGeometry(centerLineLength, centerLineThickness, 0.5);
    const centerLineMesh = new THREE.Mesh(centerLineGeo, lineColor);
    centerLineMesh.castShadow = true;
    centerLineMesh.position.set((courtXMin + courtXMax) / 2, 0.05, courtZMax - 0.25);
    group.add(centerLineMesh);

    // Center circle
    const centerCircleRadius = 4.5;
    const centerCircleGeo = new THREE.CircleGeometry(centerCircleRadius, 32);
    const centerCircleMesh = new THREE.Mesh(centerCircleGeo, lineColor);
    centerCircleMesh.rotation.x = -Math.PI / 2;
    centerCircleMesh.position.set((courtXMin + courtXMax) / 2, 0.05, (courtZMin + courtZMax) / 2);
    group.add(centerCircleMesh);

    // Two hoops at each end of the court
    const hoopPostWidth = 0.3;
    const hoopPostDepth = 1.5;
    const hoopPostHeight = 3;

    // Left hoop
    const leftHoopGeo = new THREE.BoxGeometry(hoopPostWidth, hoopPostHeight, hoopPostDepth);
    const leftHoopMesh = new THREE.Mesh(leftHoopGeo, hoopColor);
    leftHoopMesh.castShadow = true;
    leftHoopMesh.position.set(courtXMin + hoopPostWidth / 2 + 0.1, hoopPostHeight / 2, (courtZMin + courtZMax) / 2);
    group.add(leftHoopMesh);

    // Right hoop
    const rightHoopGeo = new THREE.BoxGeometry(hoopPostWidth, hoopPostHeight, hoopPostDepth);
    const rightHoopMesh = new THREE.Mesh(rightHoopGeo, hoopColor);
    rightHoopMesh.castShadow = true;
    rightHoopMesh.position.set(courtXMax - hoopPostWidth / 2 - 0.1, hoopPostHeight / 2, (courtZMin + courtZMax) / 2);
    group.add(rightHoopMesh);

    // Fence posts around the basketball court, not blocking the entrance
    const fencePostSize = 0.4;
    const fenceSpacing = 5;
    const fenceColor = new THREE.Color('#1d2a4d');

    // Front fence (facing +z, near courtZMax)
    for (let x = courtXMin; x <= courtXMax; x += fenceSpacing) {
      if (x >= courtXMin && x <= courtXMax) {
        const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
        const postMesh = new THREE.Mesh(postGeo, fenceColor);
        postMesh.castShadow = true;
        postMesh.position.set(x, 1, courtZMax + fencePostSize / 2 + 0.1);
        group.add(postMesh);
      }
    }

    // Back fence (facing -z, near courtZMin)
    for (let x = courtXMin; x <= courtXMax; x += fenceSpacing) {
      if (x >= courtXMin && x <= courtXMax) {
        const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
        const postMesh = new THREE.Mesh(postGeo, fenceColor);
        postMesh.castShadow = true;
        postMesh.position.set(x, 1, courtZMin - fencePostSize / 2 - 0.1);
        group.add(postMesh);
      }
    }

    // Left fence (facing -x, near courtXMin)
    for (let z = courtZMin; z <= courtZMax; z += fenceSpacing) {
      if (z >= courtZMin && z <= courtZMax) {
        const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
        const postMesh = new THREE.Mesh(postGeo, fenceColor);
        postMesh.castShadow = true;
        postMesh.position.set(courtXMin - fencePostSize / 2 - 0.1, 1, z);
        group.add(postMesh);
      }
    }

    // Right fence (facing +x, near courtXMax)
    for (let z = courtZMin; z <= courtZMax; z += fenceSpacing) {
      if (z >= courtZMin && z <= courtZMax) {
        const postGeo = new THREE.BoxGeometry(fencePostSize, 2, fencePostSize);
        const postMesh = new THREE.Mesh(postGeo, fenceColor);
        postMesh.castShadow = true;
        postMesh.position.set(courtXMax + fencePostSize / 2 + 0.1, 1, z);
        group.add(postMesh);
      }
    }
  }

  // ============================================================
  // 7. Sandy football field x 64 to 80 with goals
  // ============================================================
  const sandColor = new THREE.Color('#f4e1a5');

  const footballXMin = 64;
  const footballXMax = 80;
  const footballZMin = 110;
  const footballZMax = 130;

  const footballWidth = footballXMax - footballXMin; // 16
  const footballDepth = footballZMax - footballZMin; // 20

  const footballGeo = new THREE.BoxGeometry(footballWidth, 0.1, footballDepth);
  const footballMesh = new THREE.Mesh(footballGeo, sandColor);
  footballMesh.castShadow = true;
  footballMesh.position.set((footballXMin + footballXMax) / 2, 0.05, (footballZMin + footballZMax) / 2);
  group.add(footballMesh);

  // Goals at each end of the football field
  const goalWidth = 3;
  const goalHeight = 4;
  const goalDepth = 1;

  // Goal at front (+z end)
  const leftGoalGeo = new THREE.BoxGeometry(goalDepth, goalHeight, goalWidth);
  const leftGoalMesh = new THREE.Mesh(leftGoalGeo, hoopColor);
  leftGoalMesh.castShadow = true;
  leftGoalMesh.position.set(footballXMin + goalDepth / 2 + 0.1, goalHeight / 2, (footballZMin + footballZMax) / 2);
  group.add(leftGoalMesh);

  // Goal at back (-z end)
  const rightGoalGeo = new THREE.BoxGeometry(goalDepth, goalHeight, goalWidth);
  const rightGoalMesh = new THREE.Mesh(rightGoalGeo, hoopColor);
  rightGoalMesh.castShadow = true;
  rightGoalMesh.position.set(footballXMax - goalDepth / 2 - 0.1, goalHeight / 2, (footballZMin + footballZMax) / 2);
  group.add(rightGoalMesh);

  // ============================================================
  // 8. A row of trees midway between the two lanes from z 40 to 120, never on a road
  // ============================================================
  // Get road positions to avoid them
  const roadPositions = new Set();
  if (roads && Array.isArray(roads)) {
    for (const road of roads) {
      if (Array.isArray(road) && road.length >= 2) {
        for (let i = 0; i < road.length - 1; i++) {
          const p1 = road[i];
          const p2 = road[i + 1];
          const segDist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
          const steps = Math.max(1, Math.floor(segDist / 5));
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const x = p1[0] + (p2[0] - p1[0]) * t;
            const z = p1[1] + (p2[1] - p1[1]) * t;
            roadPositions.add(`${Math.round(x * 10)}/${Math.round(z * 10)}`);
          }
        }
      }
    }
  }

  // Tree configuration
  const treeTrunkColor = new THREE.Color('#8b4513');
  const treeHeight = 8;
  const trunkDiameter = 0.3;
  const foliageDiameter = 1.5;

  // Generate trees in a row from z=40 to z=120, midway between lanes
  // Place trees at x=0 (center line) from z=40 to z=120, checking against road positions

  for (let z = 40; z <= 120; z += 8) {
    const isNearRoad = roadPositions.has(`0/${Math.round(z * 10)}`);

    if (!isNearRoad) {
      const treeGroup = new THREE.Group();

      // Trunk
      const trunkGeo = new THREE.CylinderGeometry(trunkDiameter / 2, trunkDiameter / 2, treeHeight, 6);
      const trunkMesh = new THREE.Mesh(trunkGeo, treeTrunkColor);
      trunkMesh.castShadow = true;
      trunkMesh.position.set(0, treeHeight / 2, 0);
      treeGroup.add(trunkMesh);

      // Foliage
      const foliageGeo = new THREE.SphereGeometry(foliageDiameter / 2, 12, 12);
      foliageGeo.scale.set(1, 1.5, 1);
      const foliageMesh = new THREE.Mesh(foliageGeo, new THREE.Color('#228b22'));
      foliageMesh.castShadow = true;
      foliageMesh.position.set(0, treeHeight + 1, 0);
      treeGroup.add(foliageMesh);

      treeGroup.position.set(0, 0, z);
      group.add(treeGroup);
    }
  }

  // ============================================================
  // Return group, colliders, and landmarks
  // ============================================================
  landmarks.push({ name: 'Main Gate', x: 39.7, z: 147 });
  landmarks.push({ name: 'Sports Area', x: 0, z: -150 });

  return {
    group,
    colliders,
    landmarks
  };
}