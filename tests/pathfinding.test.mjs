import * as THREE from '../node_modules/three/build/three.module.js';
import { CAMPUS_WIDTH, CAMPUS_PERIMETER, WORLD_SCALE } from '../core/static/core/ui/config.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { isBlocked, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, buildGrid } from '../core/static/core/ui/pathfinding.js';

const campusHalfSize = CAMPUS_WIDTH / 2;
const OBSTACLE_WIDTH = 350 * WORLD_SCALE;
const OBSTACLE_DEPTH = 10 * WORLD_SCALE;
const SPAWN_Z = 145 * WORLD_SCALE;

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
  console.log(`Campus width: ${CAMPUS_WIDTH}, Perimeter: ${CAMPUS_PERIMETER}, Half-size: ${campusHalfSize}, WORLD_SCALE: ${WORLD_SCALE}`);

  initPathfinding(THREE);

  const mockScene = createTestScene();
  const campus = buildCampus(THREE, mockScene);

  const obstacles = [
    ...campus.colliders,
    { x: 0, z: -campusHalfSize, width: OBSTACLE_WIDTH, depth: OBSTACLE_DEPTH },
    { x: 0, z: campusHalfSize, width: OBSTACLE_WIDTH, depth: OBSTACLE_DEPTH },
    { x: -campusHalfSize, z: 0, width: OBSTACLE_DEPTH, depth: OBSTACLE_WIDTH },
    { x: campusHalfSize, z: 0, width: OBSTACLE_DEPTH, depth: OBSTACLE_WIDTH }
  ];

  const spawnPoint = new THREE.Vector3(0, 0, SPAWN_Z);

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

  console.log('\n=== Lane Block Tests ===');

  const lane1 = { x: 35 * WORLD_SCALE, z: 181 * WORLD_SCALE, width: 2 * WORLD_SCALE, depth: 5 * WORLD_SCALE };
  const lane2 = { x: 44.4 * WORLD_SCALE, z: 182 * WORLD_SCALE, width: 2 * WORLD_SCALE, depth: 5 * WORLD_SCALE };

  const lane1Blocked = isBlocked(new THREE.Vector3(lane1.x, 0, lane1.z), obstacles);
  const lane2Blocked = isBlocked(new THREE.Vector3(lane2.x, 0, lane2.z), obstacles);

  report(lane1Blocked, `The closed side of the gate at x=35, z=181 is blocked`);
  report(!lane2Blocked, `Lane at x=44.4, z=182 is not blocked`);

  console.log(`\nResults: ${passed}/${passed + failed} tests passed`);

  if (failed > 0) {
    process.exit(1);
  }
};

runTests();
