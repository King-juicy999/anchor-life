// Procedural instancing: still boxes that look alike are drawn in one call, whatever their colour.
// Each box keeps its own colour through the instance, which is far cheaper than a material per colour.

const GLASS = '35506b';          // sky.js lights this material up at night, so it must stay its own
const CELL = 60;                 // boxes are grouped by area, so what is behind the camera can be skipped

export function batch(THREE, root, kindOf = () => '') {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const shared = new Map();
  const groups = [];
  root.traverse(node => { if (node.isGroup) groups.push(node); });

  // One white material for every look, tinted per instance
  const tinted = (material, key) => {
    if (!shared.has(key)) {
      const copy = material.clone();
      copy.color.set('#ffffff');
      shared.set(key, copy);
    }
    return shared.get(key);
  };

  for (const group of groups) {
    const sets = new Map();
    for (const mesh of group.children) {
      // Textured, see-through and anything with parts of its own stay as they are
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.children.length || mesh.geometry.type !== 'BoxGeometry') continue;
      const { material } = mesh;
      if (Array.isArray(material) || material.map || material.transparent) continue;
      const colour = material.color.getHexString();
      const look = [material.type, material.emissive?.getHexString(), material.side, kindOf(colour), colour === GLASS ? colour : '', !!mesh.userData.coat].join(' ');
      const cell = `${Math.floor(mesh.position.x / CELL)} ${Math.floor(mesh.position.z / CELL)}`;
      const key = `${look} ${mesh.castShadow} ${mesh.receiveShadow} ${cell}`;
      if (!sets.has(key)) sets.set(key, { look, meshes: [] });
      sets.get(key).meshes.push(mesh);
    }

    for (const { look, meshes } of sets.values()) {
      if (meshes.length < 2) continue;
      const [first] = meshes;
      const glass = first.material.color.getHexString() === GLASS;
      const all = new THREE.InstancedMesh(unit, glass ? first.material : tinted(first.material, look), meshes.length);
      all.userData.coat = first.userData.coat;
      all.castShadow = first.castShadow;
      all.receiveShadow = first.receiveShadow;
      meshes.forEach((mesh, i) => {
        const { width, height, depth } = mesh.geometry.parameters;
        mesh.updateMatrix();
        all.setMatrixAt(i, mesh.matrix.clone().scale(new THREE.Vector3(width, height, depth)));
        if (!glass) all.setColorAt(i, mesh.material.color);
        group.remove(mesh);
        mesh.geometry.dispose();
      });
      all.computeBoundingSphere();
      group.add(all);
    }
  }
}
