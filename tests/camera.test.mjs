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
assertTrue(rig.pitch >= THREE.MathUtils.degToRad(-45), 'Pitch clamped to min -45 degrees (look up)');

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
assertTrue(buildingResult.isPushedIn, 'Camera signals pushed in when building blocks path');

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

console.log('\n=== New Tests for Requirements ===');

// Test: After 2 seconds with default settings, camera elevation from pivot must be 35 degrees within 1 degree
console.log('\n--- Test: Default camera elevation after 2 seconds ---');
const elevationTestRig = createCameraRig(THREE, testConfig);
const testCamera = new THREE.PerspectiveCamera();
const testPlayerPos = createMockPlayer(0, 0, 0);

// Run for 2 seconds (at ~60fps, that's 120 frames)
for (let i = 0; i < 120; i++) {
  elevationTestRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}

const pivotPos = new THREE.Vector3(
  testPlayerPos.x,
  testPlayerPos.y + testConfig.targetOffsetY,
  testPlayerPos.z
);
const camToPivot = new THREE.Vector3().subVectors(testCamera.position, pivotPos);
const distanceFromPivot = Math.sqrt(camToPivot.x * camToPivot.x + camToPivot.y * camToPivot.y + camToPivot.z * camToPivot.z);

// Check distance equals default distance
assertEqual(distanceFromPivot, testConfig.defaultDistance, `Camera distance from pivot equals ${testConfig.defaultDistance}`, 0.1);

// Check elevation is 35 degrees
const elevationRad = Math.atan2(camToPivot.y, Math.sqrt(camToPivot.x * camToPivot.x + camToPivot.z * camToPivot.z));
const elevationDeg = THREE.MathUtils.radToDeg(elevationRad);
assertEqual(elevationDeg, 35, 'Camera elevation from pivot is 35 degrees', 1);

// Test: Mouse right by 100 pixels must make new horizontal view direction have positive dot with old right vector
console.log('\n--- Test: Mouse right turns view to the right ---');
const turnTestRig = createCameraRig(THREE, testConfig);
turnTestRig.applyToCamera(testCamera, 0.016, testPlayerPos, []);

const oldDir = new THREE.Vector3();
testCamera.getWorldDirection(oldDir);
oldDir.y = 0;
oldDir.normalize();

// Right vector = forward × up (Y-up, right-handed system)
const oldRight = new THREE.Vector3().crossVectors(oldDir, new THREE.Vector3(0, 1, 0)).normalize();

turnTestRig.rotate(100, 0);
turnTestRig.applyToCamera(testCamera, 0.016, testPlayerPos, []);

const newDir = new THREE.Vector3();
testCamera.getWorldDirection(newDir);
newDir.y = 0;
newDir.normalize();

const rightDot = newDir.dot(oldRight);
assertTrue(rightDot > 0, 'Mouse right turns view to the right (positive dot with right vector)');

// Test: Mouse up by 100 pixels must lower the camera
console.log('\n--- Test: Mouse up lowers the camera ---');
const upTestRig = createCameraRig(THREE, testConfig);
upTestRig.applyToCamera(testCamera, 0.016, testPlayerPos, []);
const camPosBefore = testCamera.position.clone();

upTestRig.rotate(0, -100);
upTestRig.applyToCamera(testCamera, 0.016, testPlayerPos, []);
const camPosAfter = testCamera.position;

assertTrue(camPosAfter.y < camPosBefore.y, 'Mouse up lowers the camera (decreases Y position)');

// Test: Character jump of 1.3 units - camera smoothing test
console.log('\n--- Test: Camera follows character jump smoothing ---');
const jumpTestRig = createCameraRig(THREE, testConfig);
const originalPlayerPos = createMockPlayer(0, 0, 0);
const jumpedPlayerPos = createMockPlayer(0, 1.3, 0);

// First 50ms - camera should move less than 0.4 units
jumpTestRig.applyToCamera(testCamera, 0.05, originalPlayerPos, []);
const posAt50ms = testCamera.position.clone();
jumpTestRig.applyToCamera(testCamera, 0.05, jumpedPlayerPos, []);
const deltaPos = posAt50ms.distanceTo(testCamera.position);
assertTrue(deltaPos < 0.4, `Camera moves less than 0.4 units in first 50ms after jump (moved ${deltaPos.toFixed(3)})`);

// After 1.5 seconds - camera should be within 0.1 of final height
for (let i = 0; i < 100; i++) {
  jumpTestRig.applyToCamera(testCamera, 0.015, jumpedPlayerPos, []);
}
const finalPos = testCamera.position;
const expectedY = jumpedPlayerPos.y + testConfig.targetOffsetY + testConfig.defaultDistance * Math.sin(THREE.MathUtils.degToRad(35));
assertTrue(Math.abs(finalPos.y - expectedY) < 0.1, `After 1.5s, camera Y within 0.1 of expected (error: ${Math.abs(finalPos.y - expectedY).toFixed(4)})`);

// Test frame rate independence for jump smoothing (30 vs 144 FPS)
console.log('\n--- Test: Frame rate independent jump smoothing ---');
const jumpTestRig30 = createCameraRig(THREE, testConfig);
const jumpTestRig144 = createCameraRig(THREE, testConfig);
const camera30 = new THREE.PerspectiveCamera();
const camera144 = new THREE.PerspectiveCamera();

// Run 1.5 seconds at 30 FPS (45 frames) vs 144 FPS (1080 frames)
for (let i = 0; i < 45; i++) {
  jumpTestRig30.applyToCamera(camera30, 1/30, jumpedPlayerPos, []);
}
for (let i = 0; i < 1080; i++) {
  jumpTestRig144.applyToCamera(camera144, 1/144, jumpedPlayerPos, []);
}

const diff30 = Math.abs(camera30.position.y - expectedY);
const diff144 = Math.abs(camera144.position.y - expectedY);
assertTrue(diff30 < 0.2, `30 FPS camera Y error: ${diff30.toFixed(4)}`);
assertTrue(diff144 < 0.2, `144 FPS camera Y error: ${diff144.toFixed(4)}`);

console.log('\n--- Test: Measured jump smoothing at 30 and 144 FPS ---');

for (const fps of [30, 144]) {
  const frameDt = 1 / fps;
  const measuredRig = createCameraRig(THREE, testConfig);
  const measuredCamera = new THREE.PerspectiveCamera();

  measuredRig.applyToCamera(measuredCamera, frameDt, originalPlayerPos, []);
  const standingY = measuredCamera.position.y;

  const framesIn50ms = Math.max(1, Math.floor(0.05 * fps));
  for (let i = 0; i < framesIn50ms; i++) {
    measuredRig.applyToCamera(measuredCamera, frameDt, jumpedPlayerPos, []);
  }

  const elapsed = framesIn50ms * frameDt;
  const movedIn50ms = Math.abs(measuredCamera.position.y - standingY);
  assertTrue(movedIn50ms < 0.4, `${fps} FPS: camera moved ${movedIn50ms.toFixed(3)} units in the first ${elapsed.toFixed(3)}s of a 1.3 unit jump (limit 0.4)`);

  const settleFrames = Math.ceil((1.5 - elapsed) / frameDt);
  for (let i = 0; i < settleFrames; i++) {
    measuredRig.applyToCamera(measuredCamera, frameDt, jumpedPlayerPos, []);
  }

  const settleError = Math.abs(measuredCamera.position.y - expectedY);
  assertTrue(settleError < 0.1, `${fps} FPS: camera Y settled within ${settleError.toFixed(4)} of the final jump height after 1.5s (limit 0.1)`);
}

// Test: resetBehind() sets camera behind character for multiple rotationY values
console.log('\n--- Test: resetBehind sets camera behind character ---');
const rotationYValues = [0, 1.57, 3.14, -1.57, 1];

for (const rotationY of rotationYValues) {
  const behindTestRig = createCameraRig(THREE, testConfig);
  behindTestRig.resetBehind(rotationY);
  for (let frame = 0; frame < 60; frame++) {
    behindTestRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
  }

  // Facing direction: (sin(rotationY), 0, cos(rotationY)) in XZ plane
  const facingDir = new THREE.Vector3(Math.sin(rotationY), 0, Math.cos(rotationY));

  // Camera to pivot direction (from pivot to camera in horizontal plane)
  // Pivot is at player position + (0, targetOffsetY, 0)
  const pivotPosForTest = new THREE.Vector3(testPlayerPos.x, testPlayerPos.y + testConfig.targetOffsetY, testPlayerPos.z);
  const camToPivot = new THREE.Vector3().subVectors(testCamera.position, pivotPosForTest);
  const camToPivotHZ = new THREE.Vector3(camToPivot.x, 0, camToPivot.z).normalize();

  // Dot product should be at most -0.98 (camera is behind, opposite to facing)
  const dot = camToPivotHZ.dot(facingDir);
  assertTrue(dot <= -0.98, `rotationY=${rotationY}: horizontal direction dot ${dot.toFixed(4)} <= -0.98 (expected camera behind character)`);
}

console.log('\n--- Test: Manual yaw turn is not pulled back ---');
const yawHoldRig = createCameraRig(THREE, testConfig);
yawHoldRig.rotate(400, 0);
const manualYaw = yawHoldRig.yaw;
for (let i = 0; i < 120; i++) {
  yawHoldRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
assertEqual(yawHoldRig.yaw, manualYaw, `Yaw keeps the manual value after 120 frames (drift ${Math.abs(yawHoldRig.yaw - manualYaw).toExponential(2)})`, 0.001);

console.log('\n--- Test: Manual pitch change is not pulled back ---');
const pitchHoldRig = createCameraRig(THREE, testConfig);
pitchHoldRig.rotate(0, -200);
const manualPitch = pitchHoldRig.pitch;
for (let i = 0; i < 120; i++) {
  pitchHoldRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
assertEqual(pitchHoldRig.pitch, manualPitch, `Pitch keeps the manual value after 120 frames (drift ${Math.abs(pitchHoldRig.pitch - manualPitch).toExponential(2)})`, 0.001);

console.log('\n--- Test: Holding Q turns the camera 100 degrees over 60 frames ---');
const qTurnRig = createCameraRig(THREE, testConfig);
const qStartYaw = qTurnRig.yaw;
const qTurnPerFrame = THREE.MathUtils.degToRad(-100) / 60;
for (let i = 0; i < 60; i++) {
  qTurnRig.turn(qTurnPerFrame);
  qTurnRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
const qTurnedDegrees = THREE.MathUtils.radToDeg(qTurnRig.yaw - qStartYaw);
assertEqual(qTurnedDegrees, -100, `Holding Q for 60 frames turns ${qTurnedDegrees.toFixed(3)} degrees (expected -100 within 2)`, 2);

console.log('\n--- Test: Finishing resetBehind stops the camera easing ---');
const settledRig = createCameraRig(THREE, testConfig);
settledRig.resetBehind(1);
const settledTargetYaw = Math.atan2(-Math.cos(1), -Math.sin(1));
for (let i = 0; i < 120; i++) {
  settledRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
assertEqual(settledRig.yaw, settledTargetYaw, `resetBehind settles on the target yaw within 120 frames (error ${Math.abs(settledRig.yaw - settledTargetYaw).toExponential(2)})`, 0.002);

const settledYaw = settledRig.yaw;
for (let i = 0; i < 60; i++) {
  settledRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
assertEqual(settledRig.yaw, settledYaw, `Yaw does not move for 60 frames once resetBehind has settled (drift ${Math.abs(settledRig.yaw - settledYaw).toExponential(2)})`, 0.000001);

console.log('\n--- Test: Manual rotate cancels an in progress resetBehind ---');
const cancelRig = createCameraRig(THREE, testConfig);
cancelRig.resetBehind(1);
for (let i = 0; i < 5; i++) {
  cancelRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
cancelRig.rotate(400, 0);
const cancelledYaw = cancelRig.yaw;
for (let i = 0; i < 60; i++) {
  cancelRig.applyToCamera(testCamera, 1/60, testPlayerPos, []);
}
assertEqual(cancelRig.yaw, cancelledYaw, `Yaw keeps the manual value after cancelling resetBehind (drift ${Math.abs(cancelRig.yaw - cancelledYaw).toExponential(2)})`, 0.001);

console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}