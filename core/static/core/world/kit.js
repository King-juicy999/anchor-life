import { pavingMaterial } from './paving.js';
import { windowMaterials } from './windows.js';
// Shared building kit for campus builders
// Functions must not import THREE; it is passed in
// Functions must not import document; it is guarded with typeof document !== 'undefined'

const materialCache = new Map();
const instanceCache = new Map();

export function createKit(THREE) {
  return {
    material,
    addBuilding,
    // A single double door placed anywhere, such as inside a building
    addDoor: (group, d) => addGrandDoor(group, d),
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

  // Details seen on the real faculty and hostel blocks: white bands at every floor, recessed
  // balconies with railings, white window frames with bars, and water tanks on the roof.
  function addFacadeDetails(group, { points, holes, floors, floorHeight, customDoors, doorMidX, doorMidZ, balconies, seeThrough }) {
    const white = material('#f6f5f0');
    const recessColor = material('#2b303b');
    const tankColor = material('#8a8f8c');
    const rings = [points, ...(holes || [])];
    const height = floors * floorHeight;

    const isInside = (x, z) => {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, zi] = points[i];
        const [xj, zj] = points[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      return inside;
    };

    const bands = [];
    const frames = [];
    const bars = [];
    const recesses = [];
    const slabs = [];
    const rails = [];
    const posts = [];

    rings.forEach((ring, ringIndex) => {
      for (let j = 0; j < ring.length - 1; j++) {
        const [x1, z1] = ring[j];
        const [x2, z2] = ring[j + 1];
        const w = Math.hypot(x2 - x1, z2 - z1);
        if (w < 2) continue;
        const angle = -Math.atan2(z2 - z1, x2 - x1);
        const ux = (x2 - x1) / w;
        const uz = (z2 - z1) / w;
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        // Which way is outside this wall? Only the outer ring carries balconies
        let nx = -uz;
        let nz = ux;
        if (isInside(mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
        const door = ringIndex === 0 ? customDoors.find(d => d.edge === j) : null;
        const balcony = ringIndex === 0 ? balconies.find(b => b.edge === j) : null;
        const at = t => [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];

        // Floor bands, skipping the doorway
        const spans = [[0, 1]];
        if (door) {
          const half = (door.width / 2 + 0.5) / w;
          spans.length = 0;
          if (door.t - half > 0) spans.push([0, door.t - half]);
          if (door.t + half < 1) spans.push([door.t + half, 1]);
        }
        for (let f = 1; f <= floors; f++) {
          for (const [ta, tb] of spans) {
            const [ax, az] = at(ta);
            const [bx, bz] = at(tb);
            bands.push({ x: (ax + bx) / 2, y: f * floorHeight - 0.2, z: (az + bz) / 2, length: Math.hypot(bx - ax, bz - az) + 0.2, angle, thick: f === floors ? 0.7 : 0.4 });
          }
        }

        // Window frames and bars, at the same places as the windows
        const winCount = Math.max(1, Math.floor(w / 4.6));
        for (let f = 0; f < floors; f++) {
          for (let wi = 0; wi < winCount; wi++) {
            const t = (wi + 0.5) / winCount;
            const [wx, wz] = at(t);
            if (f === 0 && doorMidX !== null && Math.hypot(wx - doorMidX, wz - doorMidZ) < 2) continue;
            if (f === 0 && customDoors.some(d => Math.hypot(wx - d.x, wz - d.z) < d.width / 2 + 1.8)) continue;
            if (f >= 1 && underBalcony(balconies, wx, wz)) continue;
            const y = f * floorHeight + floorHeight / 2;
            frames.push({ x: wx, y, z: wz, angle });
            // Every third window on an upper floor of a long outer wall becomes a balcony
            if (ringIndex === 0 && !door && !balcony && f >= 1 && w >= 14 && wi % 3 === 1) {
              if (!seeThrough) recesses.push({ x: wx + nx * 0.12, y, z: wz + nz * 0.12, angle });
              slabs.push({ x: wx + nx * 0.7, y: f * floorHeight + 0.1, z: wz + nz * 0.7, angle });
              rails.push({ x: wx + nx * 1.25, y: f * floorHeight + 1.1, z: wz + nz * 1.25, angle });
              for (const dx of [-1.6, -0.8, 0, 0.8, 1.6]) {
                posts.push({ x: wx + ux * dx + nx * 1.25, y: f * floorHeight + 0.65, z: wz + uz * dx + nz * 1.25, angle });
              }
            }
          }
        }
      }
    });

    const place = (geo, mat, items, build) => {
      if (!items.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      items.forEach((it, i) => {
        q.setFromAxisAngle(up, it.angle);
        const [px, py, pz, sx, sy, sz] = build(it);
        mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      group.add(mesh);
    };
    const unit = new THREE.BoxGeometry(1, 1, 1);
    place(unit, white, bands, b => [b.x, b.y, b.z, b.length, 0.4, 0.5 + b.thick]);
    // A solid board behind a painted window; a border of four pieces around a real one
    const along = (f, d) => [f.x + Math.cos(f.angle) * d, f.z - Math.sin(f.angle) * d];
    if (seeThrough) {
      for (const dy of [-1.59, 1.59]) place(unit, white, frames, f => [f.x, f.y + dy, f.z, 2.75, 0.18, 0.4]);
      for (const d of [-1.29, 1.29]) place(unit, white, frames, f => [along(f, d)[0], f.y, along(f, d)[1], 0.18, 3.35, 0.4]);
    } else {
      place(unit, white, frames, f => [f.x, f.y, f.z, 2.75, 3.35, 0.28]);
    }
    place(unit, white, frames, f => [f.x, f.y, f.z, 0.1, 3, 0.47]);
    place(unit, white, frames, f => [f.x, f.y, f.z, 2.4, 0.1, 0.47]);
    place(unit, recessColor, recesses, r => [r.x, r.y, r.z, 3.6, floorHeight - 0.7, 0.46]);
    place(unit, white, slabs, sl => [sl.x, sl.y, sl.z, 3.8, 0.2, 1.3]);
    place(unit, white, rails, r => [r.x, r.y, r.z, 3.8, 0.1, 0.1]);
    place(unit, white, posts, p => [p.x, p.y, p.z, 0.07, 1.0, 0.07]);

    // Two water tanks on the roof, set back from the longest outer wall
    let longest = null;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];
      const w = Math.hypot(x2 - x1, z2 - z1);
      if (!longest || w > longest.w) longest = { x1, z1, x2, z2, w };
    }
    if (longest && longest.w > 12) {
      const ux = (longest.x2 - longest.x1) / longest.w;
      const uz = (longest.z2 - longest.z1) / longest.w;
      let nx = -uz;
      let nz = ux;
      const mx = (longest.x1 + longest.x2) / 2;
      const mz = (longest.z1 + longest.z2) / 2;
      if (isInside(mx + nx * 0.5, mz + nz * 0.5)) { nx = -nx; nz = -nz; }
      for (const t of [-5, 1.5]) {
        const tank = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 3), tankColor);
        tank.position.set(mx + ux * t * 1.4 - nx * 3, height + 1.3, mz + uz * t * 1.4 - nz * 3);
        tank.rotation.y = -Math.atan2(uz, ux);
        tank.castShadow = true;
        group.add(tank);
      }
    }
  }

  // True where a full balcony bay covers this spot, so no window is drawn there
  function underBalcony(balconies, x, z) {
    return balconies.some(b => Math.hypot(x - b.x, z - b.z) < b.bayWidth / 2);
  }

  // Double doors with a frame, a glass panel above and a canopy. The two leaves swing on hinges.
  function addGrandDoor(group, d) {
    const glass = d.glass ?? d.id === 'law_door';
    const white = material('#ffffff');
    const pane = new THREE.MeshLambertMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.25, depthWrite: false });
    const frameColor = glass ? white : material('#1d2a4d');
    const holder = new THREE.Group();
    holder.position.set(d.x, d.base || 0, d.z);
    holder.rotation.y = d.angle;
    group.add(holder);
    // Which way the holder's own z axis points compared with "outside"
    const s = Math.sin(d.angle) * d.nx + Math.cos(d.angle) * d.nz >= 0 ? 1 : -1;

    const place = (parent, w, h, depth, along, up, out, color) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), color);
      mesh.position.set(along, up, s * out);
      mesh.castShadow = true;
      mesh.userData.coat = !color.transparent;   // painted and varnished door parts, not the panes
      parent.add(mesh);
      return mesh;
    };
    const leafW = d.width / 2;
    const leafH = d.height - 1.3;
    place(holder, 0.5, d.height, 0.7, -d.width / 2 - 0.25, d.height / 2, 0.1, frameColor);
    place(holder, 0.5, d.height, 0.7, d.width / 2 + 0.25, d.height / 2, 0.1, frameColor);
    place(holder, d.width + 1, 0.5, 0.7, 0, d.height - 0.25, 0.1, frameColor);
    place(holder, d.width, 0.9, 0.2, 0, d.height - 0.95, 0, glass ? pane : material('#35506b'));
    if (!d.base && !d.noCanopy) place(holder, d.width + 3.5, 0.4, 3.2, 0, d.height + 0.25, 1.6, frameColor);

    const leaves = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * d.width / 2, 0, 0);
      holder.add(pivot);
      const mid = -side * leafW / 2;
      if (glass) {
        place(pivot, leafW, leafH, 0.08, mid, leafH / 2, 0, pane).castShadow = false;
        // White window grid: three uprights and five cross bars
        for (let i = 0; i <= 2; i++) place(pivot, 0.14, leafH, 0.2, -side * (0.07 + (leafW - 0.14) * i / 2), leafH / 2, 0, white);
        for (let i = 0; i <= 4; i++) place(pivot, leafW, 0.14, 0.2, mid, 0.07 + (leafH - 0.14) * i / 4, 0, white);
      } else {
        place(pivot, leafW, leafH, 0.35, mid, leafH / 2, 0, material('#6b3a1e'));
      }
      place(pivot, 0.14, 0.9, 0.12, -side * (leafW - 0.5), leafH * 0.5, 0.22, material(glass ? '#111111' : '#d4af37'));
      place(pivot, 0.14, 0.9, 0.12, -side * (leafW - 0.5), leafH * 0.5, -0.22, material(glass ? '#111111' : '#d4af37'));
      leaves.push(pivot);
    }
    return { id: d.id, level: d.level, glass, angle: d.angle, x: d.x, z: d.z, nx: d.nx, nz: d.nz, width: d.width, height: d.height, s, leftPivot: leaves[0], rightPivot: leaves[1] };
  }

  // points is ONE ring [[x,z],...], holes is a list of rings
  function addBuilding(group, colliders, { points, holes, floors, floorHeight, wall, roof, doors, balconies, seeThrough }) {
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

    const customDoors = (doors || []).map(d => ({ ...makeDoor(points, d), level: d.level, noCanopy: d.noCanopy, glass: d.glass }));
    // Balconies with the wall opened behind them: { x, z, width, open: { width, base, height } }
    const openings = (balconies || []).map(b => ({
      ...makeDoor(points, { x: b.x, z: b.z, width: b.open.width, height: b.open.height }),
      base: b.open.base, bayWidth: b.width
    }));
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
            if (f >= 1 && underBalcony(openings, wx, wz)) continue;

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

        // No band across an opened wall: the floor runs straight through to the balcony
        const open = f === 1 ? openings.find(d => d.edge === i) : null;
        const spans = open ? [[0, open.t - open.width / 2 / w], [open.t + open.width / 2 / w, 1]] : [[0, 1]];
        for (const [a, b] of spans) {
          floorBands.push({ x: x1 + (x2 - x1) * (a + b) / 2, y: f * floorHeight + 0.125, z: z1 + (z2 - z1) * (a + b) / 2, width: w * (b - a), depth: 0.45, rotationY: angle });
        }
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
      const winGeo = new THREE.BoxGeometry(2.4, 3, seeThrough ? 0.04 : 0.4);
      // Most rooms have their lights on at night, the rest are dark
      const clear = new THREE.MeshLambertMaterial({ color: '#bcd6ee', transparent: true, opacity: 0.18, depthWrite: false });
      const panes = seeThrough ? [clear] : typeof document === 'undefined' ? [glassColor] : windowMaterials(THREE);
      const up = new THREE.Vector3(0, 1, 0);
      const unit = new THREE.Vector3(1, 1, 1);
      panes.forEach((pane, kind) => {
        const own = windows.filter((w, i) => panes.length === 1 || Number((i * 7) % 5 > 2) === kind);
        const winMesh = new THREE.InstancedMesh(winGeo, pane, own.length);
        own.forEach((w, i) => {
          const turn = new THREE.Quaternion().setFromAxisAngle(up, w.rotationY);
          winMesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(w.x, w.y, w.z), turn, unit));
        });
        winMesh.castShadow = !seeThrough;
        winMesh.instanceMatrix.needsUpdate = true;
        winMesh.computeBoundingSphere();
        group.add(winMesh);
      });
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
    if (floors >= 3) addFacadeDetails(group, { points, holes, floors, floorHeight, customDoors, doorMidX, doorMidZ, balconies: openings, seeThrough });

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
        const upper = ring === points ? openings.find(d => d.edge === i) : null;
        if (upper) {
          const gap = upper.width / 2 / w;
          seg(0, upper.t - gap, 0, height);
          seg(upper.t + gap, 1, 0, height);
          seg(upper.t - gap, upper.t + gap, upper.base + upper.height, height);
          // Below the opening the wall is whole, apart from any ground floor door
          if (door) {
            const half = (door.width / 2 + 0.5) / w;
            seg(upper.t - gap, upper.t - half, 0, upper.base);
            seg(upper.t + half, upper.t + gap, 0, upper.base);
            seg(upper.t - half, upper.t + half, door.height - 0.1, upper.base);
          } else {
            seg(upper.t - gap, upper.t + gap, 0, upper.base);
          }
          continue;
        }
        if (!door) { seg(0, 1, 0, height); continue; }
        const half = (door.width / 2 + 0.5) / w;
        if (door.t - half > 0) seg(0, door.t - half, 0, height);
        if (door.t + half < 1) seg(door.t + half, 1, 0, height);
        seg(door.t - half, door.t + half, door.height - 0.1, height);
      }
    }
    // Real windows need a hole in the wall behind each one
    if (seeThrough) wallSegments.splice(0, wallSegments.length, ...cutWindows(wallSegments, windows));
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
    return {
    addDoor: addGrandDoor, doors: doorHandles, roofMesh };
  }

  // Splits each wall piece into the parts left, right, below and above every window on it
  function cutWindows(segments, windows) {
    return windows.reduce((list, win) => list.flatMap(sg => {
      const [x1, z1] = sg.a;
      const [x2, z2] = sg.b;
      const length = Math.hypot(x2 - x1, z2 - z1);
      const ux = (x2 - x1) / length;
      const uz = (z2 - z1) / length;
      const at = (win.x - x1) * ux + (win.z - z1) * uz;
      const off = Math.abs((win.x - x1) * uz - (win.z - z1) * ux);
      const from = Math.max(0, at - 1.2), to = Math.min(length, at + 1.2);
      const low = Math.max(sg.y0, win.y - 1.5), high = Math.min(sg.y1, win.y + 1.5);
      if (off > 0.01 || from >= to || low >= high) return [sg];
      const piece = (s, e, y0, y1) => ({ a: [x1 + ux * s, z1 + uz * s], b: [x1 + ux * e, z1 + uz * e], y0, y1, length: e - s });
      return [piece(0, from, sg.y0, sg.y1), piece(to, length, sg.y0, sg.y1), piece(from, to, sg.y0, low), piece(from, to, high, sg.y1)]
        .filter(p => p.length > 0.01 && p.y1 - p.y0 > 0.01);
    }), segments);
  }

  function addBox(group, colliders, { x, y, z, width, height, depth, color, rotationY = 0, solid = true }) {
    const geo = new THREE.BoxGeometry(width, height, depth);
    // Anything in the walkway colour is laid with paving stones
    const skin = color === '#d4c0a1' ? pavingMaterial(THREE) : material(color);
    const mesh = new THREE.Mesh(geo, skin);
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