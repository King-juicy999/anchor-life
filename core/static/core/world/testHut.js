// Test hut building - 8x8 hut at x=53, z=111, door facing -z (toward campus interior)

import { WORLD_SCALE } from '../core/static/core/ui/config.js';

const buildTestHut = (THREE, scene, config) => {
  const spawnPoint = { x: 0, z: 145 * WORLD_SCALE };
  const hutWidth = 8 * WORLD_SCALE;
  const hutDepth = 8 * WORLD_SCALE;
  const wallThickness = 0.3 * WORLD_SCALE;
  const hutHeight = 4;

  // Hut center at x=53, z=111, door facing -z (toward campus interior)
  const hutX = 53 * WORLD_SCALE;
  const hutZ = 111 * WORLD_SCALE;

  const wallThicknessHalf = wallThickness / 2;
  const frontWallZ = hutZ - hutDepth / 2 + wallThicknessHalf;
  const backWallZ = hutZ + hutDepth / 2 - wallThicknessHalf;
  const leftWallX = hutX - hutWidth / 2 + wallThicknessHalf;
  const rightWallX = hutX + hutWidth / 2 - wallThicknessHalf;
  const doorWidth = 2 * WORLD_SCALE;
  const doorGap = 2 * WORLD_SCALE;
  const halfFrontWidth = hutWidth / 2;

  const segmentWidth = (hutWidth - doorGap) / 2;

  const leftSegmentLocalCenter = -(halfFrontWidth - segmentWidth / 2);
  const rightSegmentLocalCenter = +(halfFrontWidth - segmentWidth / 2);

  const doorLocalX = 0;

  const wallSegments = [
    { x: hutX + leftSegmentLocalCenter, z: frontWallZ, width: segmentWidth, depth: wallThickness, facing: 'front' },
    { x: hutX + rightSegmentLocalCenter, z: frontWallZ, width: segmentWidth, depth: wallThickness, facing: 'front' },
    { x: hutX, z: backWallZ, width: hutWidth, depth: wallThickness, facing: 'back' },
    { x: leftWallX, z: hutZ, width: wallThickness, depth: hutDepth, facing: 'left' },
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

  const floorGeo = new THREE.BoxGeometry(hutWidth, 0.1, hutDepth);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshLambertMaterial({ color: 0x5a3a1a }));
  floor.castShadow = true;
  floor.position.set(hutX, 0.05, hutZ);
  scene.add(floor);

  const roofGeo = new THREE.ConeGeometry(Math.max(hutWidth, hutDepth) / 1.3, 2, 4);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0xa05242 }));
  roof.castShadow = true;
  roof.position.set(hutX, hutHeight + 1, hutZ);
  scene.add(roof);

  const doorSpec = {
    id: 'hut_door',
    position: { x: hutX + doorLocalX, z: frontWallZ, y: 1 },
    width: doorWidth,
    height: hutHeight - 0.5,
    depth: wallThickness,
    rotationY: 0
  };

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

  pickups.push(createPickup('notebook', 'Notebook', hutX, hutZ - 1));
  pickups.push(createPickup('water_bottle', 'Water Bottle', hutX + 2 * WORLD_SCALE, hutZ - 1));

  const doorZ = doorSpec.position.z;
  const frontOfDoorZ = doorZ - 1.8 * WORLD_SCALE;
  pickups.push(createPickup('student_id', 'Student ID', hutX - 1.5 * WORLD_SCALE, frontOfDoorZ));
  pickups.push(createPickup('phone', 'Phone', hutX + 1.5 * WORLD_SCALE, frontOfDoorZ));

  const gapMinX = hutX - doorGap / 2;
  const gapMaxX = hutX + doorGap / 2;

  const finalWallColliders = wallColliders.filter((c, i) => {
    const seg = wallSegments[i];
    if (seg.facing !== 'front' || Math.abs(c.z - frontWallZ) > 0.001) return true;
    const colliderRight = c.x + c.width / 2;
    const colliderLeft = c.x - c.width / 2;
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