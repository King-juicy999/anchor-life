// Others area builder - builds all buildings except faculty (46), its A to B link (52), hostels (45, 38, 39)

export function buildOthers(THREE, kit, data) {
  const floorHeight = data.floorHeight;
  const buildings = data.buildings;

  const excludedIds = new Set([45, 46, 52, 38, 39]);

  const group = new THREE.Group();
  const colliders = [];
  const landmarks = [];

  for (const b of buildings) {
    if (excludedIds.has(b.id)) continue;

    kit.addBuilding(
      group,
      colliders,
      {
        points: b.points,
        holes: b.holes,
        floors: b.floors,
        floorHeight,
        wall: b.wall,
        roof: b.roof
      }
    );

    if (b.id === 32) {
      kit.addSign(group, {
        text: 'SDC Student Affairs',
        x: -45.3,
        y: 2,
        z: -32,
        faces: '+x'
      });
      landmarks.push({ name: 'SDC Student Affairs', x: -43, z: -32 });
    }
  }

  const idht25 = buildings.find(b => b.id === 25);
  const idht28 = buildings.find(b => b.id === 28);

  if (idht25 && idht28) {
    const linkX = -32;
    const linkZ1 = -57;
    const linkZ2 = -42;
    const linkWidth = 4;
    const linkDepth = Math.abs(linkZ2 - linkZ1);
    const linkHeight = 4;

    const linkRoofGeo = new THREE.BoxGeometry(linkWidth, 0.5, linkDepth);
    const linkRoofMesh = new THREE.Mesh(linkRoofGeo, kit.material('#5a3a32'));
    linkRoofMesh.castShadow = true;
    linkRoofMesh.receiveShadow = true;
    linkRoofMesh.position.set(linkX, idht25.floors * floorHeight + linkHeight / 2, (linkZ1 + linkZ2) / 2);
    group.add(linkRoofMesh);

    const postColor = kit.material('#8b4513');
    const postRadius = 0.2;
    const postHeight = idht25.floors * floorHeight + linkHeight / 2;
    const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, postHeight, 8);
    const postPositions = [
      [linkX - linkWidth / 2, linkZ1],
      [linkX + linkWidth / 2, linkZ1],
      [linkX - linkWidth / 2, linkZ2],
      [linkX + linkWidth / 2, linkZ2]
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(postGeo, postColor);
      post.castShadow = true;
      post.position.set(px, postHeight / 2, pz);
      group.add(post);
    }

    const wallHeight = linkHeight;
    const wallThickness = 0.3;
    const wallColor = kit.material(idht25.wall);

    const northWallGeo = new THREE.BoxGeometry(linkWidth, wallHeight, wallThickness);
    const northWallMesh = new THREE.Mesh(northWallGeo, wallColor);
    northWallMesh.castShadow = true;
    northWallMesh.position.set(linkX, idht25.floors * floorHeight + wallHeight / 2, linkZ2);
    group.add(northWallMesh);
    colliders.push({ x: linkX, z: linkZ2, width: linkWidth, depth: wallThickness, height: wallHeight + idht25.floors * floorHeight });

    const southWallGeo = new THREE.BoxGeometry(linkWidth, wallHeight, wallThickness);
    const southWallMesh = new THREE.Mesh(southWallGeo, wallColor);
    southWallMesh.castShadow = true;
    southWallMesh.position.set(linkX, idht25.floors * floorHeight + wallHeight / 2, linkZ1);
    group.add(southWallMesh);
    colliders.push({ x: linkX, z: linkZ1, width: linkWidth, depth: wallThickness, height: wallHeight + idht25.floors * floorHeight });
  }

  kit.addSign(group, {
    text: 'IDHT',
    x: -30,
    y: 2,
    z: -50,
    faces: '+x'
  });
  landmarks.push({ name: 'IDHT', x: -28, z: -50 });

  return { group, colliders, landmarks };
}