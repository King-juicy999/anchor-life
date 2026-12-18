// Campus builder - data-driven from campusData.js
import { createKit } from './kit.js';
import { buildFaculty } from './areas/faculty.js';
import { buildHostels } from './areas/hostels.js';
import { buildGate } from './areas/gate.js';
import { buildOthers } from './areas/others.js';
import { CAMPUS_DATA } from '../data/campusData.js';

const GRASS = 0x2d5a27;

const CAMPUS_WIDTH = 440;
const CAMPUS_PERIMETER = 220;

export function buildCampus(THREE, scene) {
  const kit = createKit(THREE);
  const colliders = [];

  const grassGeo = new THREE.PlaneGeometry(CAMPUS_WIDTH, CAMPUS_WIDTH);
  const grassMat = kit.material(GRASS);
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  const faculty = buildFaculty(THREE, kit, CAMPUS_DATA);
  const hostels = buildHostels(THREE, kit, CAMPUS_DATA);
  const gate = buildGate(THREE, kit, CAMPUS_DATA);
  const others = buildOthers(THREE, kit, CAMPUS_DATA);

  scene.add(faculty.group, hostels.group, gate.group, others.group);

  colliders.push(...faculty.colliders, ...hostels.colliders, ...gate.colliders, ...others.colliders);

  const allLandmarks = [];
  for (const l of [faculty.landmarks, hostels.landmarks, gate.landmarks, others.landmarks]) {
    if (Array.isArray(l)) allLandmarks.push(...l);
    else if (l) allLandmarks.push(...Object.entries(l).map(([name, p]) => ({ name, ...p })));
  }

  const spawnPoint = new THREE.Vector3(42.8, 0.85, 135);

  return {
    spawnPoint, colliders, landmarks: allLandmarks,
    doors: faculty.doors || [],
    cutaways: faculty.cutaway ? [faculty.cutaway] : []
  };
}