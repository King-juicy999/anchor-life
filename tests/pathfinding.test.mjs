import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { isBlocked, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding } from '../core/static/core/ui/pathfinding.js';

const campusHalfSize = CAMPUS_WIDTH / 2;

const createTestScene = () => {
  return {
    add: () => {},
    addChild: () => {}
  };
};

const runTests = () => {
  console.log('Running pathfinding tests...\n');
  console.log(`Campus width: ${CAMPUS_WIDTH}, Perimeter: ${CAMPUS_PERIMETER}, Half-size: ${campusHalfSize}`);

  initPathfinding(THREE);

  const mockScene = createTestScene();
  const campus = buildCampus(THREE, mockScene);

  const obstacles = [
    ...campus.colliders,
    { x: 0, z: -campusHalfSize, width: 350, depth: 10 },
    { x: 0, z: campusHalfSize, width: 350, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: 350 },
    { x: campusHalfSize, z: 0, width: 10, depth: 350 }
  ];

  const spawnPoint = new THREE.Vector3(0, 0, 145);

  console.log(`Spawn point: (${spawnPoint.x.toFixed(1)}, ${spawnPoint.z.toFixed(1)})`);
  console.log(`Total landmarks: ${campus.landmarks.length}\n`);

  let passed = 0;
  let failed = 0;

  for (const landmark of campus.landmarks) {
    const targetLandmark = new THREE.Vector3(landmark.x, 0, landmark.z);

    let targetPoint = targetLandmark.clone();
    if (isBlocked(targetPoint, obstacles)) {
      targetPoint = findNearestFreeCell(targetLandmark, obstacles);
    }

    const start = spawnPoint.clone();
    const target = targetPoint.clone();

    const path = pathfindingAStar(start, target, obstacles, campusHalfSize);

    if (!path || path.length === 0) {
      console.log(`FAIL: ${landmark.name} - No path found`);
      failed++;
      continue;
    }

    const smoothed = smoothPath(path, obstacles);

    if (smoothed.length < 2) {
      console.log(`FAIL: ${landmark.name} - Path too short after smoothing`);
      failed++;
      continue;
    }

    const lastPoint = smoothed[smoothed.length - 1];
    const distToTarget = Math.sqrt(
      Math.pow(lastPoint.x - target.x, 2) + Math.pow(lastPoint.z - target.z, 2)
    );
    if (distToTarget > 5) {
      console.log(`FAIL: ${landmark.name} - Path does not reach target (${distToTarget.toFixed(2)} units away)`);
      failed++;
    } else {
      console.log(`PASS: ${landmark.name} - Reachable via ${smoothed.length} waypoints`);
      passed++;
    }
  }

  console.log(`\nResults: ${passed}/${campus.landmarks.length} tests passed`);

  if (failed > 0) {
    process.exit(1);
  }
};

runTests();