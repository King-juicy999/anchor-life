// Draws identical still boxes (wall pieces, window bars, trims) together, which is far cheaper than one by one.
export function batch(THREE, root) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const groups = [];
  root.traverse(node => { if (node.isGroup) groups.push(node); });

  for (const group of groups) {
    const sets = new Map();
    for (const mesh of group.children) {
      // Flat slabs, textured surfaces and anything with parts of its own stay as they are
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || mesh.geometry.type !== 'BoxGeometry') continue;
      if (Array.isArray(mesh.material) || mesh.material.map || mesh.material.transparent || mesh.geometry.parameters.height <= 0.2) continue;
      const key = `${mesh.material.uuid} ${mesh.castShadow} ${mesh.receiveShadow}`;
      sets.set(key, [...(sets.get(key) || []), mesh]);
    }

    for (const meshes of sets.values()) {
      if (meshes.length < 8) continue;
      const [first] = meshes;
      const all = new THREE.InstancedMesh(unit, first.material, meshes.length);
      all.castShadow = first.castShadow;
      all.receiveShadow = first.receiveShadow;
      meshes.forEach((mesh, i) => {
        const { width, height, depth } = mesh.geometry.parameters;
        mesh.updateMatrix();
        all.setMatrixAt(i, mesh.matrix.clone().scale(new THREE.Vector3(width, height, depth)));
        group.remove(mesh);
        mesh.geometry.dispose();
      });
      all.computeBoundingSphere();
      group.add(all);
    }
  }
}
