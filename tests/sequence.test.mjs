import * as THREE from '../node_modules/three/build/three.module.js';
import { createPickupSequence, createDoorSequence } from '../core/static/core/ui/pickupSequence.js';
import { createGestureController, updateGestures } from '../core/static/core/ui/gestures.js';
import { createInventory } from '../core/static/core/ui/inventory.js';
import { WORLD_SCALE } from '../core/static/core/ui/config.js';

let passed = 0;
let failed = 0;

const assertTrue = (condition, message) => {
  if (condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message}`);
    failed++;
  }
};

const assertEqual = (actual, expected, message, tolerance = 0.001) => {
  if (typeof actual === 'number' && typeof expected === 'number') {
    if (Math.abs(actual - expected) < tolerance) {
      console.log(`PASS: ${message}`);
      passed++;
    } else {
      console.log(`FAIL: ${message} - expected ${expected}, got ${actual}`);
      failed++;
    }
  } else if (actual === expected) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message} - expected ${expected}, got ${actual}`);
    failed++;
  }
};

console.log('Running pickup sequence tests...\n');

// ========== TEST 1: Pickup item is added once and mesh removed ==========
console.log('=== TEST 1: Pickup item is added once, mesh removed ===');

const inventory1 = createInventory();
const scene1 = new THREE.Scene();

const pickupBone = new THREE.Bone();
pickupBone.name = 'Spine';
const pickupShoulderBone = new THREE.Bone();
pickupShoulderBone.name = 'RightShoulder';
pickupShoulderBone.position.set(0, 0, 0);
pickupBone.add(pickupShoulderBone);

const pickupModel = new THREE.Group();
pickupModel.add(pickupBone);
pickupModel.position.set(0, 0, 0);

const gestureController1 = createGestureController();

const mesh1 = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.5, 0.5),
  new THREE.MeshBasicMaterial()
);
mesh1.position.set(0, 0.5, 0.5);
scene1.add(mesh1);

const item1 = {
  id: 'test_item_1',
  name: 'Test Item',
  position: { x: 0, z: 2.5 },
  mesh: mesh1
};

const pickupSequence1 = createPickupSequence();

const obstacles1 = [];

const startResult = pickupSequence1.start(item1, pickupModel, gestureController1, obstacles1);
assertTrue(startResult === true, 'Pickup sequence starts successfully');

const setMessage = (msg) => {};

let time = 0;
const maxTime = 5;
while (!pickupSequence1.isFinished() && time < maxTime) {
  pickupSequence1.update(1 / 60, inventory1, null, scene1, null, setMessage);
  updateGestures(gestureController1, 1 / 60);
  time += 1 / 60;
}

const items1 = inventory1.list();
const hasItem1 = items1.some(i => i.id === 'test_item_1');
assertTrue(hasItem1 === true, 'Item added to inventory');
assertTrue(items1.filter(i => i.id === 'test_item_1').length === 1, 'Item appears exactly once in inventory');
items1.forEach(i => {
  assertTrue(typeof i.id === 'string', 'Inventory id is a string');
});
const meshRemoved = mesh1.parent !== scene1 || mesh1.parent === null;
assertTrue(meshRemoved, 'Mesh removed from scene');

assertTrue(pickupSequence1.isFinished() === true, 'Sequence finished');

// ========== TEST 1b: Second item pickup also works ==========
console.log('\n=== TEST 1b: Second item pickup works ===');

const inventory1b = createInventory();
const scene1b = new THREE.Scene();

const mesh1b = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.5, 0.5),
  new THREE.MeshBasicMaterial()
);
mesh1b.position.set(0, 0.5, 0.5);
scene1b.add(mesh1b);

const item1b = {
  id: 'test_item_2',
  name: 'Second Item',
  position: { x: 0, z: 2.5 },
  mesh: mesh1b
};

const pickupSequence1b = createPickupSequence();
const gestureController1b = createGestureController();

pickupSequence1b.start(item1b, pickupModel, gestureController1b, obstacles1);

time = 0;
while (!pickupSequence1b.isFinished() && time < maxTime) {
  pickupSequence1b.update(1 / 60, inventory1b, null, scene1b, null, setMessage);
  updateGestures(gestureController1b, 1 / 60);
  time += 1 / 60;
}

const items1b = inventory1b.list();
const hasItem1b = items1b.some(i => i.id === 'test_item_2');
assertTrue(hasItem1b === true, 'Second item added to inventory');

// ========== TEST 2: Door sequence toggle runs exactly once (outside) ==========
console.log('\n=== TEST 2: Door sequence toggle runs exactly once (outside) ===');

const inventory2 = createInventory();
const scene2 = new THREE.Scene();

const doorPos = { x: 25 * WORLD_SCALE, z: 136.15 * WORLD_SCALE };

let toggleCallCount = 0;
const doorSpec = {
  position: doorPos,
  toggle: () => {
    toggleCallCount++;
  }
};

const doorSequence = createDoorSequence();
const gestureController2 = createGestureController();

const playerModel2 = new THREE.Group();
playerModel2.position.set(25 * WORLD_SCALE, 0, 134.6 * WORLD_SCALE);

const startResult2 = doorSequence.start(playerModel2, gestureController2, [], doorSpec);
assertTrue(startResult2 === true, 'Door sequence starts successfully');

time = 0;
while (!doorSequence.isFinished() && time < maxTime) {
  doorSequence.update(1 / 60, inventory2, null, scene2, null, setMessage);
  updateGestures(gestureController2, 1 / 60);
  time += 1 / 60;
}

assertTrue(toggleCallCount === 1, 'Door toggle called exactly once (outside)');

// ========== TEST 3: Door sequence player stays on same side (inside) ==========
console.log('\n=== TEST 3: Door sequence player stays on same side (inside) ===');

const doorSequence3 = createDoorSequence();
const gestureController3 = createGestureController();

const playerModel3 = new THREE.Group();
playerModel3.position.set(25 * WORLD_SCALE, 0, 137.6 * WORLD_SCALE);

toggleCallCount = 0;
const doorSpec3 = {
  position: { x: 25 * WORLD_SCALE, z: 136.15 * WORLD_SCALE },
  toggle: () => { toggleCallCount++; }
};
doorSequence3.start(playerModel3, gestureController3, [], doorSpec3);

time = 0;
while (!doorSequence3.isFinished() && time < maxTime) {
  doorSequence3.update(1 / 60, inventory2, null, scene2, null, setMessage);
  updateGestures(gestureController3, 1 / 60);
  time += 1 / 60;
}

assertTrue(toggleCallCount === 1, 'Door toggle called exactly once (inside)');

const playerStayedInside = playerModel3.position.z > 136.15 * WORLD_SCALE;
assertTrue(playerStayedInside, 'Player stayed on inside (z > 136.15)');

// ========== TEST 4: Runs at delta 0.15 ==========
console.log('\n=== TEST 4: Tests run at delta 0.15 ===');

const inventory4a = createInventory();
const scene4a = new THREE.Scene();

const mesh4a = new THREE.Mesh(
  new THREE.BoxGeometry(0.5, 0.5, 0.5),
  new THREE.MeshBasicMaterial()
);
mesh4a.position.set(0, 0.5, 0.5);
scene4a.add(mesh4a);

const item4a = {
  id: 'test_item_4a',
  name: 'Test Item 4a',
  position: { x: 0, z: 2.5 },
  mesh: mesh4a
};

const pickupSequence4a = createPickupSequence();
const gestureController4a = createGestureController();

pickupSequence4a.start(item4a, pickupModel, gestureController4a, obstacles1);

time = 0;
while (!pickupSequence4a.isFinished() && time < maxTime) {
  pickupSequence4a.update(0.15, inventory4a, null, scene4a, null, setMessage);
  updateGestures(gestureController4a, 0.15);
  time += 0.15;
}

const items4a = inventory4a.list();
const hasItem4a = items4a.some(i => i.id === 'test_item_4a');
assertTrue(hasItem4a === true, 'Item added at delta 0.15');

// Door test at delta 0.15 - start from outside (z 134.6)
const inventory4b = createInventory();

let toggleCallCount4b = 0;
const doorPos4b = { x: 25 * WORLD_SCALE, z: 136.15 * WORLD_SCALE };
const doorSpec4b = {
  position: doorPos4b,
  toggle: () => {
    toggleCallCount4b++;
  }
};

const doorSequence4b = createDoorSequence();
const gestureController4b = createGestureController();

const playerModel4b = new THREE.Group();
playerModel4b.position.set(25 * WORLD_SCALE, 0, 134.6 * WORLD_SCALE);

doorSequence4b.start(playerModel4b, gestureController4b, [], doorSpec4b);

time = 0;
while (!doorSequence4b.isFinished() && time < maxTime) {
  doorSequence4b.update(0.15, inventory4b, null, scene2, null, setMessage);
  updateGestures(gestureController4b, 0.15);
  time += 0.15;
}

assertTrue(toggleCallCount4b === 1, 'Door toggle called exactly once at delta 0.15 (outside)');

// ========== TEST 5: Player position change after door toggle ==========
console.log('\n=== TEST 5: Player stays on same side after door toggle ===');

const doorSpec5 = {
  position: { x: 25 * WORLD_SCALE, z: 136.15 * WORLD_SCALE },
  toggle: () => {}
};

const doorSequence5 = createDoorSequence();
const gestureController5 = createGestureController();

const playerModel5 = new THREE.Group();
playerModel5.position.set(25 * WORLD_SCALE, 0, 138 * WORLD_SCALE);

doorSequence5.start(playerModel5, gestureController5, [], doorSpec5);

const startPos5 = playerModel5.position.z;

time = 0;
while (!doorSequence5.isFinished() && time < maxTime) {
  doorSequence5.update(1 / 60, inventory2, null, scene2, null, setMessage);
  updateGestures(gestureController5, 1 / 60);
  time += 1 / 60;
}

assertTrue(doorSequence5.isFinished() === true, 'Door sequence finished');

const endPos5 = playerModel5.position.z;
const doorZ = 136.15 * WORLD_SCALE;
const startedInside = startPos5 > doorZ;
const endedInside = endPos5 > doorZ;
assertTrue(startedInside === endedInside, 'Player stayed on same side (inside)');

console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}