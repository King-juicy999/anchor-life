// Test hut building - 8x8 hut near spawn point, well away from campus obstacles

const buildTestHut = (THREE, scene, config) => {
  const spawnPoint = { x: 0, z: 145 };
  const hutWidth = 8;
  const hutDepth = 8;
  const wallThickness = 0.3;
  const hutHeight = 4;

  // Hut center at x=25, z=140, door facing the spawn (+z direction)
  let hutX = 25;
  let hutZ = 140;

  // Hut must be at least 3 units away from every campus collider, perimeter walls, spawn point
  const minDistanceFromObstacles = 3;

  const campusPerimeter = 210;
  const campusHalfSize = 105;

  const checkOverlap = (testX, testZ) => {
    // Check against spawn point at (0, 145)
    const distToSpawn = Math.sqrt(Math.pow(testX - 0, 2) + Math.pow(testZ - 145, 2));
    if (distToSpawn < minDistanceFromObstacles + 2) {
      return true;
    }

    // Check against perimeter walls (10 unit thick)
    const safeBorder = 15;

    // Top wall (z = +campusHalfSize)
    if (testZ + hutDepth / 2 + minDistanceFromObstacles > campusHalfSize - safeBorder) return true;
    // Bottom wall (z = -campusHalfSize)
    if (testZ - hutDepth / 2 - minDistanceFromObstacles < -campusHalfSize + safeBorder) return true;
    // Left wall (x = -campusHalfSize)
    if (testX - hutWidth / 2 - minDistanceFromObstacles < -campusHalfSize + safeBorder) return true;
    // Right wall (x = +campusHalfSize)
    if (testX + hutWidth / 2 + minDistanceFromObstacles > campusHalfSize - safeBorder) return true;

    return false;
  };

  // Move hut if it overlaps with obstacles
  if (checkOverlap(hutX, hutZ)) {
    for (let attemptX = 25; attemptX <= 200; attemptX += 10) {
      for (let attemptZ = 130; attemptZ <= 160; attemptZ += 10) {
        if (!checkOverlap(attemptX, attemptZ)) {
          hutX = attemptX;
          hutZ = attemptZ;
          break;
        }
      }
      if (!checkOverlap(hutX, hutZ)) break;
    }
  }

  // Build the four walls from one list of wall segments
  // Wall facing +z (toward spawn): two segments with 2 unit gap in the middle, door sits in the gap
  const wallThicknessHalf = wallThickness / 2;
  const frontWallZ = hutZ - hutDepth / 2 + wallThicknessHalf;
  const backWallZ = hutZ + hutDepth / 2 - wallThicknessHalf;
  const leftWallX = hutX - hutWidth / 2 + wallThicknessHalf;
  const rightWallX = hutX + hutWidth / 2 - wallThicknessHalf;
  const doorWidth = 2;
  const doorGap = 2;
  const halfFrontWidth = hutWidth / 2;

  // Two segments with a 2-unit gap in the middle
  // Left segment spans from -halfWidth to -(halfWidth - segmentWidth)
  // Gap: 2 units
  // Right segment spans from +(halfWidth - segmentWidth) to +halfWidth
  // segmentWidth = (hutWidth - doorGap) / 2 = (8 - 2) / 2 = 3
  const segmentWidth = (hutWidth - doorGap) / 2;

  // Left segment center in local coords, then convert to world
  const leftSegmentLocalCenter = -(halfFrontWidth - segmentWidth / 2);
  const rightSegmentLocalCenter = +(halfFrontWidth - segmentWidth / 2);

  // Door center is at the gap center
  const doorLocalX = 0;

  const wallSegments = [
    // Left segment of front wall
    { x: hutX + leftSegmentLocalCenter, z: frontWallZ, width: segmentWidth, depth: wallThickness, facing: 'front' },
    // Right segment of front wall
    { x: hutX + rightSegmentLocalCenter, z: frontWallZ, width: segmentWidth, depth: wallThickness, facing: 'front' },
    // Back wall (full width)
    { x: hutX, z: backWallZ, width: hutWidth, depth: wallThickness, facing: 'back' },
    // Left wall (full depth)
    { x: leftWallX, z: hutZ, width: wallThickness, depth: hutDepth, facing: 'left' },
    // Right wall (full depth)
    { x: rightWallX, z: hutZ, width: wallThickness, depth: hutDepth, facing: 'right' }
  ];

  const walls = [];
  const wallColliders = [];

  for (const seg of wallSegments) {
    const geo = new THREE.BoxGeometry(seg.width, hutHeight, seg.depth);
    const wall = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x8b4513 }));
    wall.castShadow = true;
    wall.position.set(seg.x, hutHeight / 2, seg.z);
    scene.add(wall);

    wallColliders.push({
      x: seg.x,
      z: seg.z,
      width: seg.width,
      depth: seg.depth,
      height: hutHeight
    });
  }

  // Floor
  const floorGeo = new THREE.BoxGeometry(hutWidth, 0.1, hutDepth);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshLambertMaterial({ color: 0x5a3a1a }));
  floor.castShadow = true;
  floor.position.set(hutX, 0.05, hutZ);
  scene.add(floor);

  // Roof
  const roofGeo = new THREE.ConeGeometry(Math.max(hutWidth, hutDepth) / 1.3, 2, 4);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0xa05242 }));
  roof.castShadow = true;
  roof.position.set(hutX, hutHeight + 1, hutZ);
  scene.add(roof);

  // Door spec - door sits in the gap in the front wall, facing +z toward spawn
  const doorSpec = {
    id: 'hut_door',
    position: { x: hutX + doorLocalX, z: frontWallZ, y: 1 },
    width: doorWidth,
    height: hutHeight - 0.5,
    depth: wallThickness,
    rotationY: 0
  };

  // Pickup items: Inside the hut: Notebook and Water Bottle
  // Outside, within 2 units in front of the door: Student ID and Phone
  const createPickup = (id, name, x, z) => {
    const geo = new THREE.SphereGeometry(0.2, 8, 8);
    const pickupMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x3d7ab8, emissive: 0x1a1a1a }));
    pickupMesh.castShadow = true;
    pickupMesh.position.set(x, 0.3, z);

    return {
      id,
      name,
      position: { x, z },
      mesh: pickupMesh,
      rotation: 0
    };
  };

  const pickups = [];

  // Inside the hut (centered, slightly back from front)
  pickups.push(createPickup('notebook', 'Notebook', hutX, hutZ - 1));
  pickups.push(createPickup('water_bottle', 'Water Bottle', hutX + 2, hutZ - 1));

  // Outside, within 2 units in front of the door
  // Door faces +z toward spawn, so "front" is +z direction
  const doorZ = doorSpec.position.z;
  const frontOfDoorZ = doorZ + 2;
  pickups.push(createPickup('student_id', 'Student ID', hutX - doorWidth / 2 - 0.5, frontOfDoorZ));
  pickups.push(createPickup('phone', 'Phone', hutX + doorWidth / 2 + 0.5, frontOfDoorZ));

  // Door wall colliders - exclude the door gap area
  // Gap runs from -doorGap/2 to +doorGap/2 in local coords
  const gapMinX = hutX - doorGap / 2;
  const gapMaxX = hutX + doorGap / 2;

  const finalWallColliders = wallColliders.filter((c, i) => {
    // Get the facing from wallSegments
    const seg = wallSegments[i];
    // Only exclude from front wall segments, when z matches
    if (seg.facing !== 'front' || Math.abs(c.z - frontWallZ) > 0.001) return true;
    // Exclude area under the door gap
    const colliderRight = c.x + c.width / 2;
    const colliderLeft = c.x - c.width / 2;
    // If collider overlaps door gap, exclude it
    // gap runs from gapMinX to gapMaxX
    if (colliderRight > gapMinX && colliderLeft < gapMaxX) return false;
    return true;
  });

  return {
    wallColliders: finalWallColliders,
    doorSpec,
    pickups,
    hutPosition: { x: hutX, z: hutZ }
  };
};

const animatePickupItems = (items, dt) => {
  for (const item of items) {
    if (item.mesh && item.rotation !== undefined) {
      item.rotation += 40 * dt;
      item.mesh.rotation.y = item.rotation;
    }
  }
};

export { buildTestHut, animatePickupItems };