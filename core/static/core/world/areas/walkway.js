// The open walkway from D Block 1, through Blocks D, C and B, into the Block A corridor
export const WALKWAY = { minX: -12, maxX: -9, minZ: 50.4, maxZ: 140.2, top: 3.6 };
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
