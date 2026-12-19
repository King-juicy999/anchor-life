// Campus builder - data-driven from campusData.js
import { createKit } from './kit.js';
import { buildFaculty } from './areas/faculty.js';
import { buildHostels } from './areas/hostels.js';
import { buildGate } from './areas/gate.js';
import { buildOthers } from './areas/others.js';
import { CAMPUS_DATA } from '../data/campusData.js';
import { CAMPUS_WIDTH, WORLD_SCALE } from '../ui/config.js';

const GRASS = 0x2d5a27;

export function buildCampus(THREE, scene) {
  const kit = createKit(THREE);
  const colliders = [];
  const doors = [];

  const world = new THREE.Group();
  scene.add(world);

  const grassGeo = new THREE.PlaneGeometry(CAMPUS_WIDTH, CAMPUS_WIDTH);
  const grassMat = kit.material(GRASS);
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  world.add(grass);

  const faculty = buildFaculty(THREE, kit, CAMPUS_DATA);
  const hostels = buildHostels(THREE, kit, CAMPUS_DATA);
  const gate = buildGate(THREE, kit, CAMPUS_DATA);
  const others = buildOthers(THREE, kit, CAMPUS_DATA);

  world.add(faculty.group, hostels.group, gate.group, others.group);

  world.scale.setScalar(WORLD_SCALE);

  colliders.push(...faculty.colliders, ...hostels.colliders, ...gate.colliders, ...others.colliders);

  const allLandmarks = [];
  for (const l of [faculty.landmarks, hostels.landmarks, gate.landmarks, others.landmarks]) {
    if (Array.isArray(l)) allLandmarks.push(...l);
    else if (l) allLandmarks.push(...Object.entries(l).map(([name, p]) => ({ name, ...p })));
  }

  const spawnPoint = new THREE.Vector3(42.8 * WORLD_SCALE, 0.85, 135 * WORLD_SCALE);

  const scaleDoor = (d) => ({
    ...d,
    x: d.x * WORLD_SCALE,
    z: d.z * WORLD_SCALE,
    width: d.width * WORLD_SCALE,
    height: d.height * WORLD_SCALE
  });

  return {
    spawnPoint, colliders, landmarks: allLandmarks,
    doors: [...(faculty.doors || []).map(scaleDoor), ...doors.map(scaleDoor)],
    cutaways: faculty.cutaway ? [{
      bounds: {
        minX: faculty.cutaway.bounds.minX * WORLD_SCALE,
        maxX: faculty.cutaway.bounds.maxX * WORLD_SCALE,
        minZ: faculty.cutaway.bounds.minZ * WORLD_SCALE,
        maxZ: faculty.cutaway.bounds.maxZ * WORLD_SCALE
      },
      meshes: faculty.cutaway.meshes
    }] : []
  };
}