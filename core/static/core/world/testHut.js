// Test hut building - small 8x8 hut near spawn point

import { ITEM_CATALOG } from '../ui/inventory.js';

const buildTestHut = (THREE, scene, config) => {
  const hutX = 0;
  const hutZ = 145;
  const hutWidth = 8;
  const hutDepth = 8;
  const hutHeight = 4;
  const wallThickness = 0.3;

  const materials = {
    wood: new THREE.MeshLambertMaterial({ color: 0x8b4513 }),
    floor: new THREE.MeshLambertMaterial({ color: 0x5a3a1a }),
    roof: new THREE.MeshLambertMaterial({ color: 0xa05242 }),
    pickup: new THREE.MeshLambertMaterial({ color: 0x3d7ab8, emissive: 0x1a1a1a })
  };

  const halfWidth = hutWidth / 2;
  const halfDepth = hutDepth / 2;

  const floorGeo = new THREE.BoxGeometry(hutWidth, 0.1, hutDepth);
  const floor = new THREE.Mesh(floorGeo, materials.floor);
  floor.position.set(hutX, 0.05, hutZ);
  floor.receiveShadow = true;
  scene.add(floor);

  const walls = [];
  const wallPositions = [
    { x: hutX, z: hutZ - halfDepth + wallThickness / 2, width: hutWidth, rotateY: 0 },
    { x: hutX + halfWidth - wallThickness / 2, z: hutZ, depth: hutDepth, rotateY: Math.PI / 2 },
    { x: hutX, z: hutZ + halfDepth - wallThickness / 2, width: hutWidth, rotateY: Math.PI },
  ];

  for (const wallSpec of wallPositions) {
    const wallGeo = new THREE.BoxGeometry(
      wallSpec.width || wallThickness,
      hutHeight,
      wallSpec.depth || wallThickness
    );
    const wall = new THREE.Mesh(wallGeo, materials.wood);
    wall.castShadow = true;

    if (wallSpec.rotateY !== undefined) {
      wall.rotation.y = wallSpec.rotateY;
    }

    wall.position.set(wallSpec.x, hutHeight / 2, wallSpec.z);
    scene.add(wall);
  }

  const roofGeo = new THREE.ConeGeometry(Math.max(hutWidth, hutDepth) / 1.3, 2, 4);
  const roof = new THREE.Mesh(roofGeo, materials.roof);
  roof.position.set(hutX, hutHeight + 1, hutZ);
  roof.castShadow = true;
  scene.add(roof);

  const colliders = [];

  const frontWallZ = hutZ - halfDepth + wallThickness / 2;
  colliders.push({
    x: hutX,
    z: frontWallZ,
    width: hutWidth - 2,
    depth: wallThickness,
    height: hutHeight
  });

  colliders.push({
    x: hutX - halfWidth + wallThickness / 2,
    z: hutZ,
    width: wallThickness,
    depth: hutDepth,
    height: hutHeight
  });

  colliders.push({
    x: hutX + halfWidth - wallThickness / 2,
    z: hutZ,
    width: wallThickness,
    depth: hutDepth,
    height: hutHeight
  });

  const backWallZ = hutZ + halfDepth - wallThickness / 2;
  colliders.push({
    x: hutX,
    z: backWallZ,
    width: hutWidth - 2,
    depth: wallThickness,
    height: hutHeight
  });

  const doorSpec = {
    id: 'hut_door',
    position: { x: hutX, z: frontWallZ, y: 1 },
    width: 2,
    height: 2.5,
    depth: 0.3,
    rotationY: 0
  };

  const doorColliders = colliders;

  const pickupItems = [];

  const createPickup = (id, name, x, z, inside = false) => {
    const pickupGroup = new THREE.Group();

    const geo = new THREE.SphereGeometry(0.2, 8, 8);
    const pickupMesh = new THREE.Mesh(geo, materials.pickup);
    pickupMesh.castShadow = true;
    pickupGroup.add(pickupMesh);

    pickupGroup.position.set(x, 0.3, z);
    scene.add(pickupGroup);

    pickupItems.push({
      id,
      name,
      position: { x, z },
      mesh: pickupGroup,
      inside,
      rotation: 0
    });

    return {
      id,
      name,
      position: { x, z },
      inside
    };
  };

  createPickup('notebook', 'Notebook', hutX, hutZ);
  createPickup('water_bottle', 'Water Bottle', hutX + 2, hutZ);
  createPickup('student_id', 'Student ID', hutX - 2, hutZ + 5);
  createPickup('phone', 'Phone', hutX + 2, hutZ + 5);

  const spawnPoint = new THREE.Vector3(0, 0, 145);

  return {
    colliders: doorColliders,
    door: doorSpec,
    spawnPoint,
    pickupItems
  };
};

const animatePickupItems = (pickupItems, deltaTime) => {
  for (const item of pickupItems) {
    item.rotation += deltaTime * 2;
    item.mesh.rotation.y = item.rotation;
    item.mesh.position.y = 0.3 + Math.sin(item.rotation * 4) * 0.1;
  }
};

export { buildTestHut, animatePickupItems };