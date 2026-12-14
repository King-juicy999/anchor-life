import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, CAMPUS_PERIMETER } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { isBlocked, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, buildGrid } from '../core/static/core/ui/pathfinding.js';

const campusHalfSize = CAMPUS_WIDTH / 2;

const createTestScene = () => {
  const children = [];
  return {
    children,
    add: (child) => children.push(child),
    addChild: (child) => children.push(child)
  };
};

const rectOverlaps = (a, b) => (
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
  Math.abs(a.z - b.z) < (a.depth + b.depth) / 2
);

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
  console.log(`Total landmarks: ${campus.landmarks.length}`);
  console.log(`Total colliders: ${campus.colliders.length}\n`);

  let passed = 0;
  let failed = 0;

  const report = (condition, message) => {
    if (condition) {
      console.log(`PASS: ${message}`);
      passed++;
    } else {
      console.log(`FAIL: ${message}`);
      failed++;
    }
  };

  // Test buildGrid performance - must finish in under 2 seconds
  console.log('=== BuildGrid Performance Test ===');
  const buildGridStart = performance.now();
  initPathfinding(THREE);
  const grid = buildGrid(campusHalfSize, obstacles);
  const buildGridTime = performance.now() - buildGridStart;
  report(buildGridTime < 2000, `buildGrid finishes in ${buildGridTime.toFixed(2)}ms (under 2000ms)`);

  console.log(''); // blank line

  console.log('=== Landmark Reachability Tests ===');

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

  console.log('\n=== Building Collider Tests ===');

  const sceneBoxes = mockScene.children.map((child) => new THREE.Box3().setFromObject(child));

  const matchesSceneBox = (collider, tolerance = 0.1) => sceneBoxes.some((box) => (
    Math.abs((box.min.x + box.max.x) / 2 - collider.x) <= tolerance &&
    Math.abs((box.min.z + box.max.z) / 2 - collider.z) <= tolerance &&
    Math.abs((box.max.x - box.min.x) - collider.width) <= tolerance &&
    Math.abs((box.max.z - box.min.z) - collider.depth) <= tolerance &&
    Math.abs((box.max.y - box.min.y) - collider.height) <= tolerance
  ));

  for (const collider of campus.colliders) {
    const landmark = campus.landmarks.find((item) => (
      Math.abs(item.x - collider.x) < 0.001 && Math.abs(item.z - collider.z) < 0.001
    ));
    const name = landmark ? landmark.name : `Collider at ${collider.x.toFixed(1)}, ${collider.z.toFixed(1)}`;
    const size = `${collider.width.toFixed(2)} x ${collider.depth.toFixed(2)} x ${collider.height.toFixed(2)}`;
    report(matchesSceneBox(collider), `${name} collider matches a visible mesh bounding box (${size})`);
  }

  console.log('\n=== Walkable Ground Collider Tests ===');

  const walkableAreas = [
    { name: 'Sports field', x: 0, z: -150, width: 100, depth: 60 },
    { name: 'Main gate area', x: 0, z: 130, width: 35, depth: 10 },
    { name: 'Gate path', x: 0, z: 100, width: 4, depth: 30 },
    { name: 'Cross path', x: 0, z: 0, width: 4, depth: 80 },
    { name: 'Admin path', x: -60, z: 70, width: 20, depth: 4 },
    { name: 'Main path', x: 0, z: 0, width: 200, depth: 4 }
  ];

  for (const area of walkableAreas) {
    const invisible = campus.colliders.filter((collider) => (
      rectOverlaps(collider, area) && !matchesSceneBox(collider)
    ));
    report(invisible.length === 0, `${area.name} has no invisible collider (blocking colliders: ${invisible.length})`);
  }

  console.log('\n=== Walk Along Z Equals 0 Test ===');

  let blockedAt = null;
  for (let x = -120; x <= 60; x += 0.13) {
    if (isBlocked(new THREE.Vector3(x, 0, 0), obstacles)) {
      blockedAt = x;
      break;
    }
  }

  report(
    blockedAt === null,
    blockedAt === null
      ? 'Player walks z=0 from x=-120 to x=60 in 0.13 steps without being blocked'
      : `Player blocked at x=${blockedAt.toFixed(2)} walking z=0 from x=-120 to x=60`
  );

  console.log(`\nResults: ${passed}/${passed + failed} tests passed`);

  if (failed > 0) {
    process.exit(1);
  }
};

runTests();
