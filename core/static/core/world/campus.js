// Campus builder - data-driven from campusData.js
import { createKit } from './kit.js';
import { pavingMaterial } from './paving.js';
import { cutGround } from './areas/sunken.js';
import { createMirror } from './mirror.js';
import { brighten } from './bloom.js';
import { createShafts } from './shafts.js';
import { batch } from './batch.js';
import { applySurfaces, surfaceOf } from './surfaces.js';
import { buildFaculty } from './areas/faculty.js';
import { buildHostels } from './areas/hostels.js';
import { buildGate } from './areas/gate.js';
import { buildOthers } from './areas/others.js';
import { buildSports } from './areas/sports.js';
import { buildBackYard } from './areas/backYard.js';
import { CAMPUS_DATA } from '../data/campusData.js';
import { CAMPUS_WIDTH, WORLD_SCALE } from '../ui/config.js';

// quality: low, medium or high (see ui/quality.js)
export function buildCampus(THREE, scene, { quality = 'high' } = {}) {
  const detailed = quality !== 'low';
  const high = quality === 'high';
  const kit = createKit(THREE);
  const colliders = [];

  const world = new THREE.Group();
  scene.add(world);

  const groundGeo = cutGround(THREE, CAMPUS_WIDTH);
  const groundMat = pavingMaterial(THREE);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  const faculty = buildFaculty(THREE, kit, CAMPUS_DATA);
  const hostels = buildHostels(THREE, kit, CAMPUS_DATA);
  const gate = buildGate(THREE, kit, CAMPUS_DATA);
  const others = buildOthers(THREE, kit, CAMPUS_DATA);

  const sports = buildSports(THREE, kit);
  const backYard = buildBackYard(THREE, kit);

  world.add(faculty.group, hostels.group, gate.group, others.group, sports.group, backYard.group);

  world.scale.setScalar(WORLD_SCALE);

  // Everything outside the faculty stands on the ground, so it never blocks anyone on an upper floor
  const onGround = list => list.map(c => ({ ...c, level: c.level ?? 0 }));
  colliders.push(...faculty.colliders, ...onGround([...hostels.colliders, ...gate.colliders, ...others.colliders, ...sports.colliders, ...backYard.colliders]));

  const allLandmarks = [];
  for (const l of [faculty.landmarks, hostels.landmarks, gate.landmarks, others.landmarks, sports.landmarks, backYard.landmarks]) {
    if (Array.isArray(l)) allLandmarks.push(...l);
    else if (l) allLandmarks.push(...Object.entries(l).map(([name, p]) => ({ name, ...p })));
  }

  // Everything is built at the original size and drawn inside a group scaled by WORLD_SCALE,
  // so the collision boxes and landmarks must be scaled by the same amount.
  const scaledColliders = colliders.map(c => ({
    ...c,
    x: c.x * WORLD_SCALE,
    z: c.z * WORLD_SCALE,
    width: c.width * WORLD_SCALE,
    depth: c.depth * WORLD_SCALE,
    height: (c.height ?? 0) * WORLD_SCALE
  }));
  const scaledLandmarks = allLandmarks.map(l => ({ ...l, x: l.x * WORLD_SCALE, z: l.z * WORLD_SCALE }));

  const spawnPoint = new THREE.Vector3(39.7 * WORLD_SCALE, 0.85, 172 * WORLD_SCALE);

  const scaleDoor = (d) => ({
    ...d,
    x: d.x * WORLD_SCALE,
    z: d.z * WORLD_SCALE,
    width: d.width * WORLD_SCALE,
    height: d.height * WORLD_SCALE
  });

  // Colours pushed past white only make sense with bloom
  if (high) brighten(world);
  if (detailed) createShafts(THREE, scene, world);
  // The mirror draws the campus a second time, so it is for strong computers only
  const mirror = high ? createMirror(THREE, scene, world) : null;
  batch(THREE, world, surfaceOf);
  if (detailed) applySurfaces(THREE, world, { coats: high });

  return {
    spawnPoint, colliders: scaledColliders, landmarks: scaledLandmarks,
    reflect: position => mirror?.update(position),
    moveLights: z => faculty.moveLights?.(z / WORLD_SCALE),
    doors: [...(faculty.doors || []).map(scaleDoor), ...sports.doors.map(scaleDoor), ...hostels.doors.map(scaleDoor), ...backYard.doors.map(scaleDoor)],
    // Where ceilings are, so the camera stays below them while the player is indoors
    atms: backYard.atms.map(a => ({ ...a, x: a.x * WORLD_SCALE, z: a.z * WORLD_SCALE })),
    // Benches nobody sits on, which can still be vaulted
    vaults: gate.benches.map(p => ({ ...p, x: p.x * WORLD_SCALE, y: p.y * WORLD_SCALE, z: p.z * WORLD_SCALE })),
    switches: faculty.switches.map(s => ({ ...s, x: s.x * WORLD_SCALE, z: s.z * WORLD_SCALE })),
    seats: [...faculty.seats, ...sports.seats, ...backYard.seats, ...gate.seats].map(p => ({ ...p, x: p.x * WORLD_SCALE, y: p.y * WORLD_SCALE, z: p.z * WORLD_SCALE, lift: (p.lift || 0) * WORLD_SCALE })),
    walkSurfaces: [...(faculty.surfaces || []), ...sports.surfaces, ...backYard.surfaces].map(s => ({
      ...s,
      minX: s.minX * WORLD_SCALE, maxX: s.maxX * WORLD_SCALE, minZ: s.minZ * WORLD_SCALE, maxZ: s.maxZ * WORLD_SCALE,
      ...(s.axis ? { x0: s.x0 * WORLD_SCALE, x1: s.x1 * WORLD_SCALE, y0: s.y0 * WORLD_SCALE, y1: s.y1 * WORLD_SCALE } : { y: s.y * WORLD_SCALE })
    })),
    indoorZones: [...(faculty.zones || []), ...sports.zones, ...gate.zones, ...backYard.zones].map(z => ({
      level: z.level,
      bounds: {
        minX: z.bounds.minX * WORLD_SCALE, maxX: z.bounds.maxX * WORLD_SCALE,
        minZ: z.bounds.minZ * WORLD_SCALE, maxZ: z.bounds.maxZ * WORLD_SCALE
      },
      ceilingY: z.ceilingY * WORLD_SCALE
    }))
  };
}