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

  // points is ONE ring [[x,z],...], holes is a list of rings
  function addBuilding(group, colliders, { points, holes, floors, floorHeight, wall, roof }) {
    if (!points || points.length === 0) return;
    const height = floors * floorHeight;

    // Build walls from outer ring (points) and holes
    const allRings = [points, ...(holes || [])];

    for (const ring of allRings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, z1] = ring[i];
        const [x2, z2] = ring[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;

        // Box length lies along x
        const angle = -Math.atan2(z2 - z1, x2 - x1);

        // Wall depth 0.3, but window and door are 0.4 so they show outside the 0.3 wall
        const wallGeo = new THREE.BoxGeometry(w, height, 0.3);
        const wallMesh = new THREE.Mesh(wallGeo, material(wall));
        wallMesh.castShadow = true;
        wallMesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
        wallMesh.rotation.y = angle;
        group.add(wallMesh);
        // Walls add no colliders of their own
      }
    }

    // Windows on each floor - depth 0.4 so they show outside the 0.3 wall
    for (let f = 0; f < floors; f++) {
      const wy = f * floorHeight + floorHeight / 2;
      for (const ring of allRings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, z1] = ring[i];
          const [x2, z2] = ring[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          const angle = -Math.atan2(z2 - z1, x2 - x1);
          if (w < 2) continue;

          const winCount = Math.max(1, Math.floor(w / 4));
          for (let wi = 0; wi < winCount; wi++) {
            const t = (wi + 0.5) / winCount;
            const wx = x1 + (x2 - x1) * t;
            const wz = z1 + (z2 - z1) * t;

            const winGeo = new THREE.BoxGeometry(1, 1, 0.4);
            const winMesh = new THREE.Mesh(winGeo, material('#ffffff'));
            winMesh.castShadow = true;
            winMesh.position.set(wx, wy, wz);
            winMesh.rotation.y = angle;
            group.add(winMesh);
          }
        }
      }
    }

    // One painted door on ground floor, on the longest outer wall segment
    let best = null;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (!best || w > best.w) best = { x1, z1, x2, z2, w, angle: -Math.atan2(z2 - z1, x2 - x1) };
    }
    if (best) {
      const doorGeo = new THREE.BoxGeometry(1.4, 2.2, 0.4);
      const doorMesh = new THREE.Mesh(doorGeo, material('#8b4513'));
      doorMesh.position.set((best.x1 + best.x2) / 2, 1.1, (best.z1 + best.z2) / 2);
      doorMesh.rotation.y = best.angle;
      group.add(doorMesh);
    }

    // Roof: build the Shape and holes with (x, -z), then geometry.rotateX(-Math.PI / 2), position.y = height
    const roofShape = new THREE.Shape();
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i];
      if (i === 0) roofShape.moveTo(x, -z);
      else roofShape.lineTo(x, -z);
    }
    for (const hole of holes || []) {
      const holePath = new THREE.Path();
      for (let i = 0; i < hole.length; i++) {
        const [x, z] = hole[i];
        if (i === 0) holePath.moveTo(x, -z);
        else holePath.lineTo(x, -z);
      }
      roofShape.holes.push(holePath);
    }
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false });
    const roofMesh = new THREE.Mesh(roofGeo, material(roof));
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    roofGeo.rotateX(-Math.PI / 2);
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

      const n = Math.ceil(w);
      const angle = -Math.atan2(z2 - z1, x2 - x1);

      for (let j = 0; j <= n; j++) {
        const t = j / n;
        const wallGeo = new THREE.BoxGeometry(1, height, thickness);
        const wallMesh = new THREE.Mesh(wallGeo, material(color));
        wallMesh.castShadow = true;
        wallMesh.position.set(
          x1 + (x2 - x1) * t,
          height / 2,
          z1 + (z2 - z1) * t
        );
        wallMesh.rotation.y = angle;
        group.add(wallMesh);

        if (colliders) {
          colliders.push({
            x: x1 + (x2 - x1) * t,
            z: z1 + (z2 - z1) * t,
            width: 1,
            depth: 1,
            height
          });
        }
      }
    }
  }

  function footprintColliders(points, holes, height) {
    const rings = [points, ...(holes || [])];
    const zs = points.map(p => p[1]);
    const out = [];
    for (let z0 = Math.min(...zs); z0 < Math.max(...zs); z0 += 1) {
      const z = z0 + 0.5;
      const xs = [];
      for (const r of rings) for (let i = 0; i < r.length - 1; i++) {
        const [x1, z1] = r[i], [x2, z2] = r[i + 1];
        if ((z1 > z) !== (z2 > z)) xs.push(x1 + (x2 - x1) * (z - z1) / (z2 - z1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        out.push({ x: (xs[i] + xs[i + 1]) / 2, z, width: xs[i + 1] - xs[i], depth: 1, height });
    }
    return out;
  }

  function addSign(group, { text, x, y, z, width = 6, faces }) {
    if (typeof document === 'undefined') return;

    const height = width / 4;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fffff0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1a1a2e';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;

    const geo = new THREE.BoxGeometry(width, height, 0.1);
    const textMat = new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide });

    const faceConfigs = {
      '+z': { rotationY: 0, zOffset: 0.05 },
      '+x': { rotationY: Math.PI / 2, xOffset: 0.05 },
      '-x': { rotationY: -Math.PI / 2, xOffset: -0.05 },
      '-z': { rotationY: Math.PI, zOffset: -0.05 }
    };

    if (faces && faceConfigs[faces]) {
      const cfg = faceConfigs[faces];
      const mesh = new THREE.Mesh(geo, textMat);
      mesh.position.set(x, y, z);
      if (cfg.xOffset !== undefined) mesh.position.x += cfg.xOffset;
      if (cfg.zOffset !== undefined) mesh.position.z += cfg.zOffset;
      mesh.rotation.y = cfg.rotationY;
      group.add(mesh);
    } else {
      const mesh = new THREE.Mesh(geo, textMat);
      mesh.position.set(x, y, z + 0.05);
      mesh.rotation.y = 0;
      group.add(mesh);
    }
  }
}