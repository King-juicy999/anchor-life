import { buildCampus } from '../core/static/core/world/campus.js';
import * as THREE from 'three';

let passed = 0;
let failed = 0;
const report = (ok, name) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${name}`);
  ok ? passed++ : failed++;
};

const materials = options => {
  const scene = new THREE.Scene();
  buildCampus(THREE, scene, options);
  const found = new Set();
  scene.traverse(node => { if (node.isMesh) found.add(node.material); });
  return [...found];
};

const detailed = materials();
const kinds = new Set(detailed.map(m => m.userData.surface));
report(['plaster', 'concrete', 'tile', 'wood', 'metal', 'glass'].every(k => kinds.has(k)), 'Walls, floors, wood, metal and glass each get a surface');
report(detailed.filter(m => m.userData.surface === 'metal').every(m => m.metalness > 0.5 && m.envMap), 'Metal reflects the sky');
report(detailed.some(m => m.userData.surface === 'glass' && m.color.getHexString() === '35506b'), 'Window glass can still be lit at night');

const coated = detailed.filter(m => m.clearcoat > 0);
report(['tile', 'wood', 'plaster'].every(k => coated.some(m => m.userData.surface === k)), 'Floor tiles, doors and copiers get a clear coat');

const scene = new THREE.Scene();
const campus = buildCampus(THREE, scene);
const mirror = scene.children.find(node => node.isReflector);
const floor = new THREE.Box3();
scene.traverse(node => { if (node.userData.mirror && floor.isEmpty()) floor.setFromObject(node); });
const above = floor.getCenter(new THREE.Vector3()).setY(floor.max.y + 0.8);
campus.reflect(above);
report(mirror.visible && Math.abs(mirror.position.y - floor.max.y) < 0.1, 'The mirror moves to the floor under the player');
campus.reflect(new THREE.Vector3(500, 1, 500));
report(!mirror.visible, 'No mirror outdoors');

const light = materials({ quality: 'low' });
report(light.every(m => !m.isMeshStandardMaterial), 'The light quality used on phones has no heavy materials');

report(materials({ quality: 'medium' }).every(m => !(m.clearcoat > 0)), 'Medium quality has textured surfaces without clear coats');

console.log(`Results: ${passed}/${passed + failed} tests passed`);
if (failed) process.exit(1);
