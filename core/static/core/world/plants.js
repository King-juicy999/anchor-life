// Trees, hedges, grass and fallen leaves. Every leaf and blade is an instance of one small shape,
// placed by a seeded random number, so all players see exactly the same plants.

const GREENS = ['#2f6b2a', '#3d7f31', '#4c8f38', '#5b9a3c', '#356f2c', '#6aa343'];
const DRY = ['#8a6b2f', '#a8823a', '#6f7a2c', '#7a5a2a'];

function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPlants(THREE) {
  const shape = points => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    return geometry;
  };
  // A leaf one unit long, folded a little along its middle
  const leaf = shape([0, 0, -0.5, -0.3, 0.08, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, 0.3, 0.08, 0]);
  // Five blades leaning outwards, one unit tall
  const blades = [];
  for (let i = 0; i < 5; i++) {
    const turn = i * 1.26;
    const [x, z] = [Math.cos(turn) * 0.25, Math.sin(turn) * 0.25];
    blades.push(x - z * 0.3, 0, z + x * 0.3, x + z * 0.3, 0, z - x * 0.3, x * 2.4, 1, z * 2.4);
  }
  const tuft = shape(blades);

  const foliage = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const bark = new THREE.MeshLambertMaterial({ color: '#5c4230' });
  const core = new THREE.MeshLambertMaterial({ color: '#24491f' });
  foliage.userData.plain = true;          // thousands of leaves, so they skip the heavier surfaces
  core.userData.plain = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);

  // count copies of a shape. place(dummy, random) positions each one.
  function scatter(group, geometry, count, colours, random, place, castShadow = false) {
    const mesh = new THREE.InstancedMesh(geometry, foliage, count);
    for (let i = 0; i < count; i++) {
      dummy.rotation.set(0, 0, 0);
      place(dummy, random);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.set(colours[Math.floor(random() * colours.length)]));
    }
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  }

  // Grass tufts wherever spot(random) says, which returns [x, z]
  function grass(group, { count, seed, spot }) {
    scatter(group, tuft, count, GREENS, seeded(seed), (blade, random) => {
      const [x, z] = spot(random);
      blade.position.set(x, 0, z);
      blade.rotation.y = random() * Math.PI;
      blade.scale.set(0.14, 0.12 + random() * 0.18, 0.14);
    });
  }

  // A random point in a circle
  const around = (x, z, radius) => random => {
    const angle = random() * Math.PI * 2;
    const reach = radius * Math.sqrt(random());
    return [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach];
  };

  // A tapered trunk, limbs reaching into the crown, and leaves in clumps at the end of each limb
  function tree(group, { x, z, scale = 1, seed, leaves = 220, leafSize = 1, bare = false }) {
    const random = seeded(seed);
    const plant = new THREE.Group();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(scale);
    group.add(plant);

    const limb = (from, to, thick, thin) => {
      const along = to.clone().sub(from);
      const wood = new THREE.Mesh(new THREE.CylinderGeometry(thin, thick, along.length(), 7), bark);
      wood.position.copy(from).addScaledVector(along, 0.5);
      wood.quaternion.setFromUnitVectors(up, along.normalize());
      wood.castShadow = true;
      plant.add(wood);
    };
    const fork = new THREE.Vector3(0, 2.4, 0);
    limb(new THREE.Vector3(0, 0, 0), fork, 0.2, 0.12);
    const clumps = [new THREE.Vector3(0, 4.5, 0)];
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + random() * 0.6;
      const reach = 0.8 + random() * 0.5;
      clumps.push(new THREE.Vector3(Math.cos(angle) * reach, 3.2 + random() * 1, Math.sin(angle) * reach));
    }
    for (const end of clumps) limb(fork, end, 0.09, 0.03);

    let next = 0;
    scatter(plant, leaf, clumps.length * leaves, GREENS, random, (blade) => {
      const centre = clumps[next++ % clumps.length];
      // A random point inside a ball, a little flatter than it is wide
      const angle = random() * Math.PI * 2;
      const height = random() * 2 - 1;
      const reach = 0.85 * Math.cbrt(random());
      const flat = Math.sqrt(1 - height * height);
      blade.position.set(centre.x + Math.cos(angle) * flat * reach, centre.y + height * reach * 0.75,
        centre.z + Math.sin(angle) * flat * reach);
      blade.rotation.set(random() * 1.4 - 0.7, random() * Math.PI * 2, random() * 1.4 - 0.7);
      blade.scale.setScalar((0.16 + random() * 0.1) * leafSize);
    }, true);

    if (bare) return;                       // no litter or grass under seating
    scatter(group, leaf, 90, DRY, seeded(seed + 1), (fallen, drop) => {
      const angle = drop() * Math.PI * 2;
      const reach = 0.3 + drop() * 1.9 * scale;
      fallen.position.set(x + Math.cos(angle) * reach, 0.11, z + Math.sin(angle) * reach);
      fallen.rotation.set(0, drop() * Math.PI * 2, 0);
      fallen.scale.setScalar(0.1 + drop() * 0.06);
    });
    grass(group, { count: 60, seed: seed + 2, spot: around(x, z, 0.55 * scale) });
  }

  // A clipped hedge running along x: a dark heart covered in small leaves
  function hedge(group, { x, z, length, height = 0.7, depth = 0.4, seed }) {
    const heart = new THREE.Mesh(new THREE.BoxGeometry(length - 0.1, height - 0.1, depth - 0.1), core);
    heart.position.set(x, (height - 0.1) / 2, z);
    group.add(heart);

    scatter(group, leaf, Math.round(length * 260), GREENS, seeded(seed), (blade, random) => {
      const side = random();
      const at = [(random() - 0.5) * length, random() * height, (random() - 0.5) * depth];
      // Push each leaf out to the top, the front or the back
      if (side < 0.34) at[1] = height;
      else at[2] = (side < 0.67 ? -0.5 : 0.5) * depth;
      blade.position.set(x + at[0], at[1] + (random() - 0.5) * 0.05, z + at[2] + (random() - 0.5) * 0.05);
      blade.rotation.set(random() * 3, random() * 3, random() * 3);
      blade.scale.setScalar(0.09 + random() * 0.06);
    });
    grass(group, {
      count: Math.round(length * 22), seed: seed + 1,
      spot: random => [x + (random() - 0.5) * (length + 0.4), z + (random() - 0.5) * (depth + 0.35)]
    });
  }

  return { tree, hedge, grass };
}
