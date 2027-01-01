// The open walkway from D Block 1, through Blocks D, C and B, into the Block A corridor
export const WALKWAY = { minX: -14.7, maxX: -11.7, minZ: 50.4, maxZ: 140.2, top: 3.6 };
const { minX, maxX, minZ, maxZ, top } = WALKWAY;

// What is left of a rectangle { x0, x1, z0, z1 } once the walkway is taken out of it
const around = r => [
    { ...r, x1: Math.min(r.x1, minX) },
    { ...r, x0: Math.max(r.x0, maxX) },
    { x0: Math.max(r.x0, minX), x1: Math.min(r.x1, maxX), z0: r.z0, z1: Math.min(r.z1, minZ) },
    { x0: Math.max(r.x0, minX), x1: Math.min(r.x1, maxX), z0: Math.max(r.z0, maxZ), z1: r.z1 }
].filter(p => p.x1 - p.x0 > 0.01 && p.z1 - p.z0 > 0.01);

const crosses = r => r.x0 < maxX && r.x1 > minX && r.z0 < maxZ && r.z1 > minZ;

// Cuts the doorway shaped hole out of every wall, piece of furniture and collision box in the way
export function carve(THREE, root, colliders, seats) {
    root.updateMatrixWorld(true);
    const hit = [];
    // Floors stay, and so does anything above head height
    const inWay = box => crosses({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z }) && box.max.y > 0.15 && box.min.y < top;
    root.traverse(mesh => {
        if (!mesh.isMesh || mesh.geometry.type !== 'BoxGeometry') return;
        if (!mesh.isInstancedMesh) {
            const box = new THREE.Box3().setFromObject(mesh);
            if (inWay(box)) hit.push({ mesh, box, material: mesh.material, remove: () => mesh.removeFromParent() });
            return;
        }
        // Many boxes share this one object, so each is looked at on its own
        mesh.geometry.computeBoundingBox();
        const matrix = new THREE.Matrix4();
        for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            const box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld));
            if (!inWay(box)) continue;
            let material = mesh.material;
            if (mesh.instanceColor) {
                material = material.clone();
                mesh.getColorAt(i, material.color);
            }
            hit.push({ mesh, box, material, remove: () => {
                mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
                mesh.instanceMatrix.needsUpdate = true;
            } });
        }
    });
    for (const { mesh, box: { min, max }, material, remove } of hit) {
        const rect = { x0: min.x, x1: max.x, z0: min.z, z1: max.z };
        const pieces = around(rect).map(p => ({ ...p, low: min.y, high: max.y }));
        if (max.y > top) {
            pieces.push({ x0: Math.max(rect.x0, minX), x1: Math.min(rect.x1, maxX), z0: Math.max(rect.z0, minZ), z1: Math.min(rect.z1, maxZ), low: top, high: max.y });
        }
        for (const p of pieces) {
            const piece = new THREE.Mesh(new THREE.BoxGeometry(p.x1 - p.x0, p.high - p.low, p.z1 - p.z0), material);
            piece.position.set((p.x0 + p.x1) / 2, (p.low + p.high) / 2, (p.z0 + p.z1) / 2);
            piece.castShadow = mesh.castShadow;
            piece.receiveShadow = mesh.receiveShadow;
            Object.assign(piece.userData, mesh.userData);
            root.add(piece);
        }
        remove();
    }

    // Only the ground floor opens: walls shared with the floors above stay solid up there
    for (let i = colliders.length - 1; i >= 0; i--) {
        const c = colliders[i];
        const rect = { x0: c.x - c.width / 2, x1: c.x + c.width / 2, z0: c.z - c.depth / 2, z1: c.z + c.depth / 2 };
        if (c.level === 1 || c.level === 2 || !crosses(rect)) continue;
        const cut = around(rect).map(p => ({ ...c, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, width: p.x1 - p.x0, depth: p.z1 - p.z0, level: 0 }));
        const above = c.level === 0 ? [] : [{ ...c, level: 1 }, { ...c, level: 2 }];
        colliders.splice(i, 1, ...cut, ...above);
    }
    for (let i = seats.length - 1; i >= 0; i--) {
        const s = seats[i];
        if (s.x > minX && s.x < maxX && s.z > minZ && s.z < maxZ && s.y < top) seats.splice(i, 1);
    }
}

// One door at the front of each block (D, C, B and A), and the corridors the walkway crosses
const DOORS = [50.85, 78, 105, 132];
const CORRIDORS = [58.75, 85.75, 112.75].map(z => [z, z + 4.5]);

// Lit walls, floor and ceiling between each pair of doors, with a switch for each stretch.
// Flat planes with their own materials, so nothing merges them and each stretch dims alone
export function buildPassage(THREE, kit) {
    const group = new THREE.Group();
    const switches = [];
    const midX = (minX + maxX) / 2;
    const wide = maxX - minX;
    const doors = DOORS.map(z => kit.addDoor(group, { id: `walk_${Math.round(z)}_door`, x: midX, z, nx: 0, nz: 1, angle: 0, width: wide, height: 3.5, base: 0, level: 0, glass: true }));
    const ends = [...DOORS, maxZ - 0.5];

    for (let i = 0; i < DOORS.length; i++) {
        const [from, to] = [ends[i], ends[i + 1]];
        const lit = ['#e8dfc8', '#b9b2a2', '#d8d3c6', '#ffffff', '#93a193', '#56645b'].map(colour => new THREE.MeshBasicMaterial({ color: colour }));
        const full = lit.map(material => material.color.clone());
        const [wallSkin, floorSkin, ceilingSkin, lampSkin, dadoSkin, trimSkin] = lit;
        const plane = (width, height, x, y, z, rotX, rotY, material) => {
            const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rotX, rotY, 0);
            group.add(mesh);
        };
        plane(wide, to - from, midX, 0.1, (from + to) / 2, -Math.PI / 2, 0, floorSkin);
        plane(wide, to - from, midX, 3.55, (from + to) / 2, Math.PI / 2, 0, ceilingSkin);
        for (let z = from + 2; z < to - 1; z += 4) plane(1.6, 0.5, midX, 3.53, z, Math.PI / 2, 0, lampSkin);
        // Floor tile joints, drawn together in one call
        const joints = new THREE.InstancedMesh(new THREE.PlaneGeometry(wide, 0.05).rotateX(-Math.PI / 2), trimSkin, Math.floor((to - from) / 1.5));
        for (let n = 0; n < joints.count; n++) joints.setMatrixAt(n, new THREE.Matrix4().makeTranslation(midX, 0.105, from + (n + 0.5) * 1.5));
        group.add(joints);
        // The walls stop where a corridor crosses
        const cuts = CORRIDORS.filter(([a, b]) => a > from && b < to).flat();
        const stops = [from, ...cuts, to];
        for (let k = 0; k < stops.length; k += 2) {
            const length = stops[k + 1] - stops[k];
            // The wall, its painted lower half and the skirting, on both sides
            for (const [x, way] of [[minX, 1], [maxX, -1]]) {
                const z = stops[k] + length / 2;
                plane(length, 3.45, x + way * 0.02, 1.82, z, 0, way * Math.PI / 2, wallSkin);
                plane(length, 1.1, x + way * 0.03, 0.65, z, 0, way * Math.PI / 2, dadoSkin);
                plane(length, 0.14, x + way * 0.04, 0.17, z, 0, way * Math.PI / 2, trimSkin);
            }
        }
        const z = from + 1.6;
        plane(0.25, 0.4, minX + 0.05, 1.4, z, 0, Math.PI / 2, new THREE.MeshBasicMaterial({ color: '#c0392b' }));
        let on = true;
        switches.push({ x: minX + 0.3, z, toggle: () => {
            on = !on;
            lit.forEach((material, n) => material.color.copy(full[n]).multiplyScalar(on ? 1 : 0.12));
            return on;
        } });
    }
    return { group, doors, switches };
}
