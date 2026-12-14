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

    const allRings = [points, ...(holes || [])];

    const glassColor = material('#35506b');
    const creamColor = material('#fffff0');

    // Find longest wall segment for door placement
    let best = null;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (!best || w > best.w) {
        best = { x1, z1, x2, z2, w, i, angle: -Math.atan2(z2 - z1, x2 - x1) };
      }
    }

    const doorMidX = best ? (best.x1 + best.x2) / 2 : null;
    const doorMidZ = best ? (best.z1 + best.z2) / 2 : null;

    for (let f = 0; f < floors; f++) {
      for (const ring of allRings) {
        for (let j = 0; j < ring.length - 1; j++) {
          const [x1, z1] = ring[j];
          const [x2, z2] = ring[j + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 2) continue;

          const winCount = Math.max(1, Math.floor(w / 3.5));
          for (let wi = 0; wi < winCount; wi++) {
            const t = (wi + 0.5) / winCount;
            const wx = x1 + (x2 - x1) * t;
            const wz = z1 + (z2 - z1) * t;

            if (f === 0 && doorMidX !== null) {
              const distToDoor = Math.hypot(wx - doorMidX, wz - doorMidZ);
              if (distToDoor < 2) continue;
            }

            const winGeo = new THREE.BoxGeometry(1.8, 1.5, 0.4);
            const winMesh = new THREE.Mesh(winGeo, glassColor);
            winMesh.castShadow = true;
            winMesh.position.set(wx, f * floorHeight + floorHeight / 2, wz);
            winMesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
            group.add(winMesh);
          }
        }
      }
    }

    // Cream floor band 0.25 high and 0.45 deep along outer and courtyard walls at each floor above ground
    // Parapet 0.9 high at roof level, same angle as walls
    // Only on outer wall (points) and courtyard walls (holes), not inner dividing walls
    for (let f = 1; f < floors; f++) {
      // Outer walls
      for (let i = 0; i < points.length - 1; i++) {
        const [x1, z1] = points[i];
        const [x2, z2] = points[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;

        const angle = -Math.atan2(z2 - z1, x2 - x1);

        // Floor band
        const bandGeo = new THREE.BoxGeometry(w, 0.25, 0.45);
        const bandMesh = new THREE.Mesh(bandGeo, creamColor);
        bandMesh.castShadow = true;
        bandMesh.position.set((x1 + x2) / 2, f * floorHeight + 0.125, (z1 + z2) / 2);
        bandMesh.rotation.y = angle;
        group.add(bandMesh);

        // Parapet at roof level
        const parapetGeo = new THREE.BoxGeometry(w, 0.9, 0.45);
        const parapetMesh = new THREE.Mesh(parapetGeo, material(roof));
        parapetMesh.castShadow = true;
        parapetMesh.position.set((x1 + x2) / 2, height - 0.45, (z1 + z2) / 2);
        parapetMesh.rotation.y = angle;
        group.add(parapetMesh);
      }

      // Courtyard walls (holes)
      for (const hole of holes || []) {
        for (let i = 0; i < hole.length - 1; i++) {
          const [x1, z1] = hole[i];
          const [x2, z2] = hole[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 0.01) continue;

          const angle = -Math.atan2(z2 - z1, x2 - x1);

          // Floor band
          const bandGeo = new THREE.BoxGeometry(w, 0.25, 0.45);
          const bandMesh = new THREE.Mesh(bandGeo, creamColor);
          bandMesh.castShadow = true;
          bandMesh.position.set((x1 + x2) / 2, f * floorHeight + 0.125, (z1 + z2) / 2);
          bandMesh.rotation.y = angle;
          group.add(bandMesh);

          // Parapet at roof level
          const parapetGeo = new THREE.BoxGeometry(w, 0.9, 0.45);
          const parapetMesh = new THREE.Mesh(parapetGeo, material(roof));
          parapetMesh.castShadow = true;
          parapetMesh.position.set((x1 + x2) / 2, height - 0.45, (z1 + z2) / 2);
          parapetMesh.rotation.y = angle;
          group.add(parapetMesh);
        }
      }
    }

    if (best) {
      // Ground floor door 1.6 wide, 2.6 high, 0.5 deep, standing on the ground
      const doorGeo = new THREE.BoxGeometry(1.6, 2.6, 0.5);
      const doorMat = material('#8b4513');
      const doorMesh = new THREE.Mesh(doorGeo, doorMat);
      const midX = (best.x1 + best.x2) / 2;
      const midZ = (best.z1 + best.z2) / 2;
      doorMesh.position.set(midX, 1.3, midZ);
      // Rotation.y equal to wall angle (no PI/2 added)
      doorMesh.rotation.y = best.angle;
      group.add(doorMesh);
    }

    // Walls
    for (const ring of allRings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, z1] = ring[i];
        const [x2, z2] = ring[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;

        const wallGeo = new THREE.BoxGeometry(w, height, 0.3);
        const wallMesh = new THREE.Mesh(wallGeo, material(wall));
        wallMesh.castShadow = true;
        wallMesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
        wallMesh.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
        group.add(wallMesh);
      }
    }

    // Roof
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

  function getRingBounds(ring) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of ring) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    return { minX, maxX, minZ, maxZ };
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