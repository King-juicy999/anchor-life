export function buildHostels(THREE, kit, data) {
  const floorHeight = data.floorHeight;
  const buildings = data.buildings;

  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  const hostelIds = [45, 38, 39];
  const hostelBuildings = buildings.filter(b => hostelIds.includes(b.id));

  for (const b of hostelBuildings) {
    kit.addBuilding(
      group,
      colliders,
      {
        points: b.points,
        holes: b.holes,
        floors: b.floors,
        floorHeight: floorHeight,
        wall: b.wall,
        roof: b.roof
      }
    );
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

  return { group, colliders, landmarks };
}