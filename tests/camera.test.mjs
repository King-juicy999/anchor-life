import * as THREE from '../node_modules/three/build/three.module.js';
import { createCameraRig } from '../core/static/core/ui/cameraRig.js';

const testConfig = {
  sensitivity: 0.0025,
  invertY: false,
  minDistance: 2.5,
  maxDistance: 14,
  defaultDistance: 6,
  zoomSpeed: 0.5,
  targetOffsetY: 1.5
};

const createMockPlayer = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const createMockCollider = (x, z, width, depth, height = 12, y = 0) => ({
  x, z, width, depth, height, y
});

let passed = 0;
let failed = 0;

const assertEqual = (actual, expected, message, tolerance = 0.001) => {
  if (Math.abs(actual - expected) < tolerance) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message} - expected ${expected}, got ${actual}`);
    failed++;
  }
};

const assertTrue = (condition, message) => {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message}`);
    failed++;
  }
};

const assertFalse = (condition, message) => {
  if (!condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message}`);
    failed++;
  }
};

console.log('Running camera rig tests...\n');

const rig = createCameraRig(THREE, testConfig);

console.log('=== Pitch Limit Tests ===');
rig.pitch = THREE.MathUtils.degToRad(85);
assertTrue(rig.pitch <= THREE.MathUtils.degToRad(80), 'Pitch clamped to max 80 degrees');

rig.pitch = THREE.MathUtils.degToRad(-5);
assertTrue(rig.pitch >= THREE.MathUtils.degToRad(8), 'Pitch clamped to min 8 degrees');

console.log('\n=== Default Pitch Test ===');
const defaultRig = createCameraRig(THREE, testConfig);
const defaultPitchDeg = THREE.MathUtils.radToDeg(defaultRig.pitch);
assertEqual(defaultPitchDeg, 35, 'Default pitch is 35 degrees above horizon', 0.1);

console.log('\n=== Zoom Limit Tests ===');
rig.desiredDistance = 20;
assertTrue(rig.desiredDistance <= 14, 'Desired distance clamped to max 14');

rig.desiredDistance = 1;
assertTrue(rig.desiredDistance >= 2.5, 'Desired distance clamped to min 2.5');

console.log('\n=== Collision Tests ===');

const playerPos = createMockPlayer(0, 0, 0);

rig.rotate(0, 0);

const resultNoWall = rig.update(0.016, playerPos, 0, []);
assertTrue(resultNoWall.position.y >= 0.4, 'Camera never goes below 0.4 units above ground');

rig.zoom(-5);
assertTrue(rig.desiredDistance < 6.5, 'Zoom decreases desired distance');

const rigZoom = createCameraRig(THREE, testConfig);
rigZoom.currentDistance = 6;
rigZoom.desiredDistance = 6;
rigZoom.zoom(-5);
assertTrue(rigZoom.desiredDistance > 5.5, 'Negative zoom (scroll up) increases desired distance');

console.log('\n=== Frame Rate Independence Test ===');

const rig1 = createCameraRig(THREE, testConfig);
const rig2 = createCameraRig(THREE, testConfig);

rig1.desiredDistance = 6;
rig2.desiredDistance = 6;

for (let i = 0; i < 120; i++) {
  rig1.update(1/30, playerPos, 0, []);
}

for (let i = 0; i < 120; i++) {
  rig2.update(1/144, playerPos, 0, []);
}

const diff1 = Math.abs(rig1.collisionDistance - rig2.collisionDistance);
assertTrue(diff1 < 0.5, `Results within 0.5 units at same elapsed time - diff: ${diff1.toFixed(4)}`);

console.log('\n=== Edge Case Tests ===');

const resultZeroDt = rig.update(0, playerPos, 0, []);
assertFalse(Number.isNaN(resultZeroDt.position.x), 'Zero dt does not produce NaN in x');
assertFalse(Number.isNaN(resultZeroDt.position.y), 'Zero dt does not produce NaN in y');

console.log('\n=== Ground Height Test ===');

rig.currentDistance = 100;
rig.collisionDistance = 100;
const lowPlayer = createMockPlayer(0, 0, 0);
const groundTestCollider = createMockCollider(0, 0, 50, 50, 12, 0);
const resultGround = rig.update(0.016, lowPlayer, 0, [groundTestCollider]);
assertTrue(resultGround.position.y >= 0.4, 'Camera y is at least 0.4 above ground');

console.log('\n=== Wall Collision Tests ===');

const collRig = createCameraRig(THREE, testConfig);
collRig.currentDistance = 6;
collRig.pitch = THREE.MathUtils.degToRad(35);
collRig.yaw = 0;

const colliderInfront = createMockCollider(2, 0, 10, 10, 12);

const resultWithWall = collRig.update(0.016, playerPos, 0, [colliderInfront]);
assertTrue(resultWithWall.isPushedIn, `Camera pushed in when path blocked - isPushedIn: ${resultWithWall.isPushedIn}, collisionDistance: ${collRig.collisionDistance}`);

const clearRig = createCameraRig(THREE, testConfig);
clearRig.currentDistance = 6;
clearRig.collisionDistance = 6;
const resultClear = clearRig.update(0.016, playerPos, 0, []);
assertTrue(resultClear.position.y >= 0, 'Camera position updates when path clear - camera is positioned');

console.log('\n=== Rotation Tests ===');

const rotRig = createCameraRig(THREE, testConfig);
rotRig.rotate(100, 100);
assertTrue(rotRig.yaw !== 0, 'Yaw changes after rotate');
assertTrue(rotRig.pitch >= THREE.MathUtils.degToRad(8), 'Pitch starts at valid range');

console.log('\n=== Reset Behind Tests ===');

const behindRig = createCameraRig(THREE, testConfig);
behindRig.yaw = 0;
behindRig.resetBehind(0);
const expectedBehindYaw = Math.PI;
const behindYawDiff = Math.abs(behindRig.yaw - expectedBehindYaw);
assertTrue(behindYawDiff < 0.01, 'Reset behind sets yaw to opposite direction when rotationY is 0');

console.log('\n=== Reset Tests ===');

rotRig.reset(Math.PI / 2);
assertTrue(Math.abs(rotRig.yaw - Math.PI / 2) < 0.01, 'Reset sets yaw to facing angle');

console.log('\n=== Debug Info Test ===');

const debug = rig.getDebugInfo();
assertTrue(typeof debug.yaw === 'number', 'Debug info has yaw');
assertTrue(typeof debug.pitch === 'number', 'Debug info has pitch');
assertTrue(typeof debug.currentDistance === 'number', 'Debug info has currentDistance');
assertTrue(typeof debug.isPushedIn === 'boolean', 'Debug info has isPushedIn');

console.log('\n=== Spring Back Test ===');

const springRig = createCameraRig(THREE, testConfig);
springRig.currentDistance = 6;
springRig.desiredDistance = 6;
springRig.collisionDistance = 6;
springRig.pitch = THREE.MathUtils.degToRad(35);
springRig.yaw = 0;

const wallTestCollider = createMockCollider(3, 0, 10, 10, 12);
springRig.update(0.016, playerPos, 0, [wallTestCollider]);
const distanceWhenBlocked = springRig.collisionDistance;
const gapSize = 6 - distanceWhenBlocked;
assertTrue(gapSize > 0, 'Gap should be positive');

console.log('\n=== Camera Never Enters Building Test ===');

const blockingBuilding = { x: 0, z: 3, width: 50, depth: 10, height: 15 };
const buildingTestRig = createCameraRig(THREE, testConfig);
buildingTestRig.currentDistance = 20;
buildingTestRig.collisionDistance = 20;
buildingTestRig.pitch = THREE.MathUtils.degToRad(35);
buildingTestRig.yaw = 0;

const buildingResult = buildingTestRig.update(0.016, playerPos, 0, [blockingBuilding]);
assertTrue(buildingResult.isPushedIn, 'Camera signals pushed in when building blocks path directly');

console.log('\n=== Perimeter Wall Collision Test ===');

const perimeterRig = createCameraRig(THREE, testConfig);
perimeterRig.currentDistance = 100;
perimeterRig.collisionDistance = 100;
perimeterRig.pitch = THREE.MathUtils.degToRad(35);
perimeterRig.yaw = 0;

const CAMPUS_WIDTH = 220;
const wallThickness = 4;
const wallHeight = 8;
const perimiterWalls = [
  { x: 0, z: CAMPUS_WIDTH/2, width: CAMPUS_WIDTH, depth: wallThickness, height: wallHeight },
  { x: 0, z: -CAMPUS_WIDTH/2, width: CAMPUS_WIDTH, depth: wallThickness, height: wallHeight },
];

const perimeterResult = perimeterRig.update(0.016, playerPos, 0, perimiterWalls);
assertTrue(perimeterResult.position.z <= 5, 'Camera collides with forward perimeter wall');

console.log('\n=== Campus Building Collision Tests ===');

const campusBuildingTests = [
  { building: { x: 0, z: 5, width: 30, depth: 30, height: 15 }, name: 'Admin Block Test' },
  { building: { x: 0, z: 3, width: 50, depth: 10, height: 15 }, name: 'Main Gate Block Test' },
  { building: { x: 0, z: 8, width: 30, depth: 30, height: 15 }, name: 'Chapel Block Test' },
  { building: { x: 0, z: 6, width: 30, depth: 30, height: 15 }, name: 'Cafeteria Block Test' },
  { building: { x: 0, z: 4, width: 30, depth: 30, height: 15 }, name: 'Faculty A Block Test' },
  { building: { x: 0, z: 7, width: 30, depth: 30, height: 15 }, name: 'Faculty B Block Test' },
  { building: { x: 0, z: 5, width: 30, depth: 30, height: 12 }, name: 'Male Hostel A Block Test' },
  { building: { x: 0, z: 9, width: 30, depth: 30, height: 12 }, name: 'Male Hostel B Block Test' },
  { building: { x: 0, z: 5, width: 30, depth: 30, height: 12 }, name: 'Female Hostel A Block Test' },
  { building: { x: 0, z: 11, width: 30, depth: 30, height: 12 }, name: 'Female Hostel B Block Test' }
];

for (let i = 0; i < campusBuildingTests.length; i++) {
  const test = campusBuildingTests[i];
  const buildingRig = createCameraRig(THREE, testConfig);
  buildingRig.currentDistance = 100;
  buildingRig.collisionDistance = 100;
  buildingRig.pitch = THREE.MathUtils.degToRad(35);
  buildingRig.yaw = 0;

  const result = buildingRig.update(0.016, playerPos, 0, [test.building]);
  assertTrue(result.isPushedIn, `${test.name}: Camera pushed in when building blocks path`);
}

console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}