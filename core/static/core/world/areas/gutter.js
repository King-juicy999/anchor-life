// The raised gutter from the yard wall to D Block: two kerbs, slabs with gaps to step on, and water
// running underneath. Unscaled campus metres.
export const GUTTER = { x: -63.6, minZ: 71, maxZ: 144, width: 1.4, height: 0.2 };

const FLOW = 0.8; // metres of water passing in a second
const WAVE = 4;   // length of one repeat of the ripples

// Soft ripples that repeat cleanly, so the water can scroll for ever
function ripples(THREE) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size * Math.PI * 2;
      const v = y / size * Math.PI * 2;
      const light = Math.max(0, Math.sin(3 * v + Math.sin(u)) * Math.sin(2 * v - 2 * u)) ** 2;
      data.set([40 + 130 * light, 100 + 120 * light, 130 + 110 * light, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function buildGutter(THREE, group, box) {
  const { x, minZ, maxZ, width, height } = GUTTER;
  const length = maxZ - minZ;
  const midZ = (minZ + maxZ) / 2;

  box(x, 0.01, midZ, width, 0.02, length, '#23282c');
  for (const side of [-1, 1]) box(x + side * (width / 2 - 0.08), height / 2, midZ, 0.16, height, length, '#8b9096');
  for (let z = minZ; z < maxZ; z += 1) box(x, height - 0.03, z + 0.32, width - 0.32, 0.06, 0.64, '#9aa0a6');

  const map = ripples(THREE);
  map.repeat.set(1, length / WAVE);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.32, length),
    new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 }));
  water.material.userData.plain = true; // keeps its own ripples, not a wall finish
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, 0.07, midZ);
  // Moves only while it is being drawn, so nothing outside has to tick it
  water.onBeforeRender = () => { map.offset.y = (performance.now() / 1000 * FLOW / WAVE) % 1; };
  group.add(water);

  return { minX: x - width / 2, maxX: x + width / 2, minZ, maxZ, y: height };
}
