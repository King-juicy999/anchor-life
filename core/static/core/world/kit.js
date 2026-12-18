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

  // Finds the wall edge nearest to the wanted spot and works out which way is outside
  function makeDoor(points, { id = 'door', x, z, width = 6, height = 5.5 }) {
    let best = null;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const len = Math.hypot(x2 - x1, z2 - z1);
      const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (z - z1) * (z2 - z1)) / (len * len)));
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const dist = Math.hypot(x - px, z - pz);
      if (!best || dist < best.dist) best = { dist, px, pz, edge: i, t, len, dx: (x2 - x1) / len, dz: (z2 - z1) / len, angle: -Math.atan2(z2 - z1, x2 - x1) };
    }
    let nx = -best.dz;
    let nz = best.dx;
    let inside = false;
    const tx = best.px + nx * 0.5;
    const tz = best.pz + nz * 0.5;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, zi] = points[i];
      const [xj, zj] = points[j];
      if ((zi > tz) !== (zj > tz) && tx < ((xj - xi) * (tz - zi)) / (zj - zi) + xi) inside = !inside;
    }
    if (inside) { nx = -nx; nz = -nz; }
    return { id, x: best.px, z: best.pz, nx, nz, angle: best.angle, width, height, edge: best.edge, t: best.t, len: best.len };
  }

  // Double doors with a frame, a glass panel above and a canopy. The two leaves swing on hinges.
  function addGrandDoor(group, d) {
    const frameColor = material('#1d2a4d');
    const holder = new THREE.Group();
    holder.position.set(d.x, 0, d.z);
    holder.rotation.y = d.angle;
    group.add(holder);
    // Which way the holder's own z axis points compared with "outside"
    const s = Math.sin(d.angle) * d.nx + Math.cos(d.angle) * d.nz >= 0 ? 1 : -1;

    const place = (parent, w, h, depth, along, up, out, color) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), color);
      mesh.position.set(along, up, s * out);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const leafW = d.width / 2;
    const leafH = d.height - 1.3;
    place(holder, 0.5, d.height, 0.7, -d.width / 2 - 0.25, d.height / 2, 0.1, frameColor);
    place(holder, 0.5, d.height, 0.7, d.width / 2 + 0.25, d.height / 2, 0.1, frameColor);
    place(holder, d.width + 1, 0.5, 0.7, 0, d.height - 0.25, 0.1, frameColor);
    place(holder, d.width, 0.9, 0.2, 0, d.height - 0.95, 0, material('#35506b'));
    place(holder, d.width + 3.5, 0.4, 3.2, 0, d.height + 0.25, 1.6, frameColor);

    const leaves = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * d.width / 2, 0, 0);
      holder.add(pivot);
      place(pivot, leafW, leafH, 0.35, -side * leafW / 2, leafH / 2, 0, material('#6b3a1e'));
      place(pivot, 0.14, 0.9, 0.12, -side * (leafW - 0.5), leafH * 0.5, 0.22, material('#d4af37'));
      place(pivot, 0.14, 0.9, 0.12, -side * (leafW - 0.5), leafH * 0.5, -0.22, material('#d4af37'));
      leaves.push(pivot);
    }
    return { id: d.id, x: d.x, z: d.z, nx: d.nx, nz: d.nz, width: d.width, height: d.height, s, leftPivot: leaves[0], rightPivot: leaves[1] };
  }

  // points is ONE ring [[x,z],...], holes is a list of rings
  function addBuilding(group, colliders, { points, holes, floors, floorHeight, wall, roof, doors }) {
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

    const customDoors = (doors || []).map(d => makeDoor(points, d));
    const doorMidX = best && !customDoors.length ? (best.x1 + best.x2) / 2 : null;
    const doorMidZ = best && !customDoors.length ? (best.z1 + best.z2) / 2 : null;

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

          const winCount = Math.max(1, Math.floor(w / 4.6));
          for (let wi = 0; wi < winCount; wi++) {
            const t = (wi + 0.5) / winCount;
            const wx = x1 + (x2 - x1) * t;
            const wz = z1 + (z2 - z1) * t;

            if (f === 0 && doorMidX !== null) {
              const distToDoor = Math.hypot(wx - doorMidX, wz - doorMidZ);
              if (distToDoor < 2) continue;
            }

            if (f === 0 && customDoors.some(d => Math.hypot(wx - d.x, wz - d.z) < d.width / 2 + 1.8)) continue;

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

    if (best && !customDoors.length) {
      // Ground floor door 1.6 wide, 2.6 high, 0.5 deep, standing on the ground
      const midX = (best.x1 + best.x2) / 2;
      const midZ = (best.z1 + best.z2) / 2;
      doorSpecs.push({ x: midX, y: 2.2, z: midZ, rotationY: best.angle });
    }

    // Add windows as instanced mesh
    if (windows.length > 0) {
      const winGeo = new THREE.BoxGeometry(2.4, 3, 0.4);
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
      const doorGeo = new THREE.BoxGeometry(3.2, 4.4, 0.5);
      const doorMat = material('#8b4513');
      const doorMesh = new THREE.Mesh(doorGeo, doorMat);
      doorMesh.position.set(d.x, d.y, d.z);
      doorMesh.rotation.y = d.rotationY;
      group.add(doorMesh);
    }

    const doorHandles = customDoors.map(d => addGrandDoor(group, d));

    // Walls, with an opening cut for each custom door
    const wallSegments = [];
    for (const ring of allRings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, z1] = ring[i];
        const [x2, z2] = ring[i + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 0.01) continue;
        const door = ring === points ? customDoors.find(d => d.edge === i) : null;
        const at = t => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
        const seg = (ta, tb, y0, y1) => wallSegments.push({ a: at(ta), b: at(tb), y0, y1 });
        if (!door) { seg(0, 1, 0, height); continue; }
        const half = (door.width / 2 + 0.5) / w;
        if (door.t - half > 0) seg(0, door.t - half, 0, height);
        if (door.t + half < 1) seg(door.t + half, 1, 0, height);
        seg(door.t - half, door.t + half, door.height - 0.1, height);
      }
    }
    if (wallSegments.length > 0) {
      const wallGeo = new THREE.BoxGeometry(1, height, 0.3);
      const wallMesh = new THREE.InstancedMesh(wallGeo, material(wall), wallSegments.length);
      const tempQuat = new THREE.Quaternion();
      wallSegments.forEach((sg, idx) => {
        const [x1, z1] = sg.a;
        const [x2, z2] = sg.b;
        const w = Math.hypot(x2 - x1, z2 - z1);
        const pos = new THREE.Vector3((x1 + x2) / 2, (sg.y0 + sg.y1) / 2, (z1 + z2) / 2);
        tempQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(z2 - z1, x2 - x1));
        wallMesh.setMatrixAt(idx, new THREE.Matrix4().compose(pos, tempQuat, new THREE.Vector3(w, (sg.y1 - sg.y0) / height, 1)));
      });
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
    return { doors: doorHandles, roofMesh };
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

  function addSign(group, { text, x, y, z, width = 6, faces, rotationY, background = '#fffff0', color = '#1a1a2e' }) {
    if (typeof document === 'undefined') return;

    const height = width / 4;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    let fontSize = 48;
    ctx.font = `bold ${fontSize}px sans-serif`;
    while (fontSize > 16 && ctx.measureText(text).width > canvas.width * 0.92) {
      fontSize -= 2;
      ctx.font = `bold ${fontSize}px sans-serif`;
    }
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
      mesh.rotation.y = rotationY !== undefined ? rotationY : cfg.rotationY;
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