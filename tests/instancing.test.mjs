import { buildCampus } from '../core/static/core/world/campus.js';
import * as THREE from 'three';

let passed = 0;
let failed = 0;
const report = (ok, name) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${name}`);
  ok ? passed++ : failed++;
};

const build = () => {
  const scene = new THREE.Scene();
  buildCampus(THREE, scene);
  const meshes = [];
  scene.traverse(node => { if (node.isMesh) meshes.push(node); });
  return meshes;
};

const meshes = build();
report(meshes.length < 1400, `The campus is drawn in under 1400 pieces (${meshes.length})`);
report(meshes.some(m => m.material.color?.getHexString() === '35506b'), 'Window glass keeps its own material for the night glow');

const leaves = list => list.filter(m => m.isInstancedMesh && m.material.side === THREE.DoubleSide);
report(leaves(meshes).length >= 8, 'Trees, hedges and grass are instanced');

const layout = list => JSON.stringify(leaves(list).map(m => Array.from(m.instanceMatrix.array.slice(0, 32))));
report(layout(meshes) === layout(build()), 'Every player gets the same plants');

console.log(`Results: ${passed}/${passed + failed} tests passed`);
if (failed) process.exit(1);
