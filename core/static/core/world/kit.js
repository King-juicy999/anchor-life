// Shared building kit for campus builders
// Functions must not import THREE; it is passed in
// Functions must not import document; it is guarded with typeof document !== 'undefined'

const materialCache = new Map();
const instanceCache = new Map();

export function createKit(THREE) {
  return {
    material,
    addBuilding,
    addBox,
    addWall,
    addSign,
    addSigns,
    footprintColliders
  };

  function material(color) {
    const key = typeof color === 'string' ? color : color.getHexString?.() ?? String(color);
    if (materialCache.has(key)) return materialCache.get(key);
    const mat = new THREE.MeshLambertMaterial({ color });
    materialCache.set(key, mat);
    return mat;
  }

  function getInstance(key) {
    if (instanceCache.has(key)) return instanceCache.get(key);
    const instance = key.instance;
    instanceCache.set(key, instance);
    return instance;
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

    const windows = [];
    const floorBands = [];
    const parapets = [];
    const doorSpecs = [];

    // Windows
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

            const angle = -Math.atan2(z2 - z1, x2 - x1);
            windows.push({ x: wx, y: f * floorHeight + floorHeight / 2, z: wz, rotationY: angle });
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
        const midX = (x1 + x2) / 2;
        const midZ = (z1 + z2) / 2;

        floorBands.push({ x: midX, y: f * floorHeight + 0.125, z: midZ, width: w, depth: 0.45, rotationY: angle });
        parapets.push({ x: midX, y: height - 0.45, z: midZ, width: w, depth: 0.45, rotationY: angle });
      }

      // Courtyard walls (holes)
      for (const hole of holes || []) {
        for (let i = 0; i < hole.length - 1; i++) {
          const [x1, z1] = hole[i];
          const [x2, z2] = hole[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 0.01) continue;

          const angle = -Math.atan2(z2 - z1, x2 - x1);
          const midX = (x1 + x2) / 2;
          const midZ = (z1 + z2) / 2;

          floorBands.push({ x: midX, y: f * floorHeight + 0.125, z: midZ, width: w, depth: 0.45, rotationY: angle });
          parapets.push({ x: midX, y: height - 0.45, z: midZ, width: w, depth: 0.45, rotationY: angle });
        }
      }
    }

    if (best) {
      // Ground floor door 1.6 wide, 2.6 high, 0.5 deep, standing on the ground
      const midX = (best.x1 + best.x2) / 2;
      const midZ = (best.z1 + best.z2) / 2;
      doorSpecs.push({ x: midX, y: 1.7, z: midZ, rotationY: best.angle });
    }

    // Add windows as instanced mesh
    if (windows.length > 0) {
      const winGeo = new THREE.BoxGeometry(1.8, 2.1, 0.4);
      const winCount = windows.length;
      const winMesh = new THREE.InstancedMesh(winGeo, glassColor, winCount);
      const tempQuat = new THREE.Quaternion();
      const tempScale = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < winCount; i++) {
        const w = windows[i];
        tempQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), w.rotationY);
        const matrix = new THREE.Matrix4().compose(
          new THREE.Vector3(w.x, w.y, w.z),
          tempQuat,
          tempScale
        );
        winMesh.setMatrixAt(i, matrix);
        winMesh.castShadow = true;
      }
      winMesh.instanceMatrix.needsUpdate = true;
      winMesh.computeBoundingSphere();
      group.add(winMesh);
    }

    // Add floor bands as instanced mesh
    if (floorBands.length > 0) {
      const bandGeo = new THREE.BoxGeometry(1, 0.25, 0.45);
      const bandCount = floorBands.length;
      const bandMesh = new THREE.InstancedMesh(bandGeo, creamColor, bandCount);
      const tempQuat = new THREE.Quaternion();
      for (let i = 0; i < bandCount; i++) {
        const b = floorBands[i];
        tempQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rotationY);
        const matrix = new THREE.Matrix4().compose(
          new THREE.Vector3(b.x, b.y, b.z),
          tempQuat,
          new THREE.Vector3(b.width, 1, b.depth)
        );
        bandMesh.setMatrixAt(i, matrix);
        bandMesh.castShadow = true;
      }
      bandMesh.instanceMatrix.needsUpdate = true;
      bandMesh.computeBoundingSphere();
      group.add(bandMesh);
    }

    // Add parapets as instanced mesh
    if (parapets.length > 0) {
      const paraGeo = new THREE.BoxGeometry(1, 0.9, 0.45);
      const paraCount = parapets.length;
      const paraMesh = new THREE.InstancedMesh(paraGeo, material(roof), paraCount);
      const tempQuat = new THREE.Quaternion();
      for (let i = 0; i < paraCount; i++) {
        const p = parapets[i];
        tempQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rotationY);
        const matrix = new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, p.y, p.z),
          tempQuat,
          new THREE.Vector3(p.width, 1, p.depth)
        );
        paraMesh.setMatrixAt(i, matrix);
        paraMesh.castShadow = true;
      }
      paraMesh.instanceMatrix.needsUpdate = true;
      paraMesh.computeBoundingSphere();
      group.add(paraMesh);
    }

    // Add door(s)
    for (const d of doorSpecs) {
      const doorGeo = new THREE.BoxGeometry(2.4, 3.4, 0.5);
      const doorMat = material('#8b4513');
      const doorMesh = new THREE.Mesh(doorGeo, doorMat);
      doorMesh.position.set(d.x, d.y, d.z);
      doorMesh.rotation.y = d.rotationY;
      group.add(doorMesh);
    }

    // Walls
    const wallCount = allRings.reduce((sum, ring) => sum + (ring.length - 1), 0);
    if (wallCount > 0) {
      const wallGeo = new THREE.BoxGeometry(1, height, 0.3);
      const wallMesh = new THREE.InstancedMesh(wallGeo, material(wall), wallCount);
      const tempQuat = new THREE.Quaternion();
      let idx = 0;
      for (const ring of allRings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const [x1, z1] = ring[i];
          const [x2, z2] = ring[i + 1];
          const w = Math.hypot(x2 - x1, z2 - z1);
          if (w < 0.01) continue;

          const pos = new THREE.Vector3((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
          const angle = -Math.atan2(z2 - z1, x2 - x1);
          tempQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);

          const matrix = new THREE.Matrix4().compose(pos, tempQuat, new THREE.Vector3(w, 1, 1));
          wallMesh.setMatrixAt(idx, matrix);
          idx++;
        }
      }
      wallMesh.instanceMatrix.needsUpdate = true;
      wallMesh.computeBoundingSphere();
      wallMesh.castShadow = true;
      group.add(wallMesh);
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
      for (let r of rings) for (let i = 0; i < r.length - 1; i++) {
        const [x1, z1] = r[i], [x2, z2] = r[i + 1];
        if ((z1 > z) !== (z2 > z)) xs.push(x1 + (x2 - x1) * (z - z1) / (z2 - z1));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2)
        out.push({ x: (xs[i] + xs[i + 1]) / 2, z, width: xs[i + 1] - xs[i], depth: 1, height });
    }
    return out;
  }

  function addSign(group, { text, x, y, z, width = 6, faces, background = '#fffff0', color = '#1a1a2e' }) {
    if (typeof document === 'undefined') return;

    const height = width / 4;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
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

  function addSigns(group, colliders, signs) {
    if (!signs) return;
    for (const sign of signs) {
      addSign(group, { text: sign.text, x: sign.x, y: 4, z: sign.z, faces: sign.faces });
    }
  }
}