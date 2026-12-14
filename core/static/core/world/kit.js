// Shared building kit for campus builders
// Functions must not import THREE; it is passed in

const materialCache = new Map();

export function createKit(THREE) {
  return {
    material,
    addBuilding,
    addBox,
    addWall,
    addSign,
    footprintColliders
  };

  function material(color) {
    const key = typeof color === 'string' ? color : color.getHexString?.() ?? String(color);
    if (materialCache.has(key)) return materialCache.get(key);
    const mat = new THREE.MeshLambertMaterial({ color });
    materialCache.set(key, mat);
    return mat;
  }

  function addBuilding(group, colliders, { points, holes, floors, floorHeight, wall, roof }) {
    if (!points || points.length === 0) return;
    const height = floors * floorHeight;

    // Build walls from outer ring and holes
    const allRings = [points[0], ...(holes || [])];
    for (const ring of allRings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, z1] = ring[i];
        const [x2, z2] = ring[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;
        const angle = Math.atan2(z2 - z1, x2 - x1);
        const wallGeo = new THREE.BoxGeometry(w, height, 0.3);
        const wallMesh = new THREE.Mesh(wallGeo, material(wall));
        wallMesh.castShadow = true;
        wallMesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
        wallMesh.rotation.y = angle;
        group.add(wallMesh);
        if (colliders) {
          colliders.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, width: w, depth: 0.3, height });
        }
      }
    }

    // Floor bands
    for (let f = 1; f < floors; f++) {
      const y = f * floorHeight;
      for (const ring of allRings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, z1] = ring[i];
          const [x2, z2] = ring[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 0.01) continue;
          const angle = Math.atan2(z2 - z1, x2 - x1);
          const bandGeo = new THREE.BoxGeometry(w, 0.2, 0.35);
          const bandMesh = new THREE.Mesh(bandGeo, material('#6b4a40'));
          bandMesh.castShadow = true;
          bandMesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
          bandMesh.rotation.y = angle;
          group.add(bandMesh);
        }
      }
    }

    // Windows on each floor
    for (let f = 0; f < floors; f++) {
      const wy = f * floorHeight + floorHeight / 2;
      for (const ring of allRings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, z1] = ring[i];
          const [x2, z2] = ring[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 2) continue;
          const angle = Math.atan2(z2 - z1, x2 - x1);
          const winCount = Math.max(1, Math.floor(w / 4));
          for (let wi = 0; wi < winCount; wi++) {
            const t = (wi + 0.5) / winCount;
            const wx = x1 + (x2 - x1) * t;
            const wz = z1 + (z2 - z1) * t;
            const winGeo = new THREE.BoxGeometry(1.2, 1.2, 0.1);
            const winMesh = new THREE.Mesh(winGeo, material('#1a1a2e'));
            winMesh.position.set(wx, wy, wz);
            winMesh.rotation.y = angle + Math.PI / 2;
            group.add(winMesh);
          }
        }
      }
    }

    // One painted door on ground floor, on the longest outer wall segment
    let best = null;
    const outer = points[0];
    for (let i = 0; i < outer.length - 1; i++) {
      const [x1, z1] = outer[i];
      const [x2, z2] = outer[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (!best || w > best.w) best = { x1, z1, x2, z2, w, angle: Math.atan2(z2 - z1, x2 - x1) };
    }
    if (best) {
      const doorGeo = new THREE.BoxGeometry(1.4, 2.2, 0.1);
      const doorMesh = new THREE.Mesh(doorGeo, material('#8b4513'));
      doorMesh.position.set((best.x1 + best.x2) / 2, 1.1, (best.z1 + best.z2) / 2);
      doorMesh.rotation.y = best.angle + Math.PI / 2;
      group.add(doorMesh);
    }

    // Roof
    const roofShape = new THREE.Shape();
    const outerRing = points[0];
    for (let i = 0; i < outerRing.length; i++) {
      const [x, z] = outerRing[i];
      if (i === 0) roofShape.moveTo(x, z);
      else roofShape.lineTo(x, z);
    }
    for (const hole of holes || []) {
      const holePath = new THREE.Path();
      for (let i = 0; i < hole.length; i++) {
        const [x, z] = hole[i];
        if (i === 0) holePath.moveTo(x, z);
        else holePath.lineTo(x, z);
      }
      roofShape.holes.push(holePath);
    }
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false });
    const roofMesh = new THREE.Mesh(roofGeo, material(roof));
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roofMesh.rotation.x = -Math.PI / 2;
    roofMesh.position.y = height;
    group.add(roofMesh);

    if (colliders) {
      colliders.push(...footprintColliders(points, holes, height));
    }
  }

  function addBox(group, colliders, { x, y, z, width, height, depth, color, rotationY = 0, solid = true }) {
    const geo = new THREE.BoxGeometry(width, height, depth);
    const mesh = new THREE.Mesh(geo, material(color));
    mesh.castShadow = true;
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotationY;
    group.add(mesh);
    if (solid && colliders) {
      colliders.push({ x, z, width, depth, height });
    }
    return mesh;
  }

  function addWall(group, colliders, { points, height, thickness, color }) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (w < 0.01) continue;
      const angle = Math.atan2(z2 - z1, x2 - x1);
      const geo = new THREE.BoxGeometry(w, height, thickness);
      const mesh = new THREE.Mesh(geo, material(color));
      mesh.castShadow = true;
      mesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
      mesh.rotation.y = angle;
      group.add(mesh);
      if (colliders) {
        colliders.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, width: w, depth: thickness, height });
      }
    }
  }

  function footprintColliders(points, holes, height) {
    const result = [];
    // outer ring
    const outer = points[0];
    for (let i = 0; i < outer.length - 1; i++) {
      const [x1, z1] = outer[i];
      const [x2, z2] = outer[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (w < 0.01) continue;
      result.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, width: w, depth: 0.5, height });
    }
    // holes
    for (const hole of holes || []) {
      for (let i = 0; i < hole.length - 1; i++) {
        const [x1, z1] = hole[i];
        const [x2, z2] = hole[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;
        result.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, width: w, depth: 0.5, height });
      }
    }
    return result;
  }

  function addSign(group, { text, x, y, z, faces }) {
    const signGroup = new THREE.Group();
    // post
    const postGeo = new THREE.CylinderGeometry(0.1, 0.1, y + 0.5, 8);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x8b4513 });
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(0, (y + 0.5) / 2, 0);
    post.rotation.x = -Math.PI / 2;
    signGroup.add(post);
    // board
    const boardWidth = Math.max(2, text.length * 0.3);
    const boardHeight = 0.8;
    const boardGeo = new THREE.PlaneGeometry(boardWidth, boardHeight);
    const boardMat = new THREE.MeshLambertMaterial({ color: 0xfffff0, side: THREE.DoubleSide });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, y + 0.2, 0);
    board.rotation.x = -Math.PI / 2;
    if (faces === '+x') board.rotation.y = -Math.PI / 2;
    else if (faces === '-x') board.rotation.y = Math.PI / 2;
    else if (faces === '+z') board.rotation.y = Math.PI;
    signGroup.add(board);
    signGroup.position.set(x, 0, z);
    group.add(signGroup);
  }
}