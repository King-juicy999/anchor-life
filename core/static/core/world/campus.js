// Campus builder - data-driven from campusData.js
import { createKit } from './kit.js';
import { buildFaculty } from './areas/faculty.js';
import { buildHostels } from './areas/hostels.js';
import { buildGate } from './areas/gate.js';
import { buildOthers } from './areas/others.js';

const GRASS = 0x2d5a27;

export function buildCampus(THREE, scene, campusData) {
  const kit = createKit(THREE);
  const colliders = [];
  const landmarks = {};

  // Grass ground plane
  const grassGeo = new THREE.PlaneGeometry(500, 500);
  const grassMat = kit.material(GRASS);
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  // Build each area
  const faculty = buildFaculty(THREE, kit, campusData);
  const hostels = buildHostels(THREE, kit, campusData);
  const gate = buildGate(THREE, kit, campusData);
  const others = buildOthers(THREE, kit, campusData);

  // Merge colliders and landmarks
  colliders.push(...faculty.colliders, ...hostels.colliders, ...gate.colliders, ...others.colliders);
  Object.assign(landmarks, faculty.landmarks, hostels.landmarks, gate.landmarks, others.landmarks);

  // Spawn point as specified
  const spawnPoint = new THREE.Vector3(42.8, 0.85, 135);

  return { spawnPoint, colliders, landmarks };
}