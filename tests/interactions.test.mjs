import * as THREE from '../node_modules/three/build/three.module.js';
import { createInteractionSystem } from '../core/static/core/ui/interactions.js';
import { createDoor, createDoorMesh } from '../core/static/core/ui/doors.js';
import { createInventory, pickUpItem } from '../core/static/core/ui/inventory.js';
import { buildCampus } from '../core/static/core/world/campus.js';
import { buildTestHut } from '../core/static/core/world/testHut.js';
import { GAME_CONFIG } from '../core/static/core/ui/config.js';
import { createGestureController } from '../core/static/core/ui/gestures.js';

let passed = 0;
let failed = 0;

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

console.log('Running interaction system tests...\n');

// ========== TEST 1: Nearest target and cone ==========
console.log('=== TEST 1: Nearest target and cone ===');

const is1 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

const actorPos1 = { x: 0, z: 0 };
const actorFacing1 = 0;

is1.registerInteractable('item_near', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 5,
  getPrompt: () => '[F] Near item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'item_near', action: 'pickup', data: { name: 'Near Item' }, time: 0 })
});

is1.registerInteractable('item_far', {
  type: 'pickup',
  position: { x: 5, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Far item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'item_far', action: 'pickup', data: { name: 'Far Item' }, time: 0 })
});

is1.registerInteractable('item_behind', {
  type: 'pickup',
  position: { x: -5, z: 0 },
  interactionRadius: 5,
  getPrompt: () => '[F] Behind item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'item_behind', action: 'pickup', data: { name: 'Behind Item' }, time: 0 })
});

is1.registerInteractable('item_right', {
  type: 'pickup',
  position: { x: 0, z: 2 },
  interactionRadius: 5,
  getPrompt: () => '[F] Right item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'item_right', action: 'pickup', data: { name: 'Right Item' }, time: 0 })
});

const facing1 = Math.atan2(1 - actorPos1.x, 0 - actorPos1.z);
is1.update(actorPos1, facing1, 0);
const nearest = is1.getCurrentTarget();
assertTrue(nearest && nearest.id === 'item_near', 'Nearest target is chosen correctly (within radius 1)');

const farPos = { x: 20, z: 20 };
const facingFar = Math.atan2(farPos.x - actorPos1.x, farPos.z - actorPos1.z);
is1.update(farPos, facingFar, 0);
assertFalse(is1.getCurrentTarget(), 'No target selected when outside radius');

// ========== TEST 2: Pickup is not selected beyond its own radius ==========
console.log('\n=== TEST 2: Pickup is not selected beyond its own radius ===');

const facingToNear = Math.atan2(1 - actorPos1.x, 0 - actorPos1.z);
is1.update(actorPos1, facingToNear, 0);
const notBeyond = is1.getCurrentTarget();
assertTrue(notBeyond && notBeyond.id === 'item_near', 'Pickup within its radius is selected');

is1.update({ x: 20, z: 20 }, facingFar, 0);
assertFalse(is1.getCurrentTarget(), 'Pickup beyond its radius is not selected');

// ========== TEST 3: Cone edge tests with single item ==========
console.log('\n=== TEST 3: Cone edge tests with single item ===');

const isCone = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

const itemAt2 = { x: 0, z: 2 };
isCone.registerInteractable('cone_test_item', {
  type: 'pickup',
  position: itemAt2,
  interactionRadius: 5,
  getPrompt: () => '[F] Cone test',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'cone_test_item', action: 'pickup', data: { name: 'Cone Test' }, time: 0 })
});

const facing50Deg = 50 * Math.PI / 180;
const facing60Deg = 60 * Math.PI / 180;
isCone.update({ x: 0, z: 0 }, facing50Deg, 0);
assertTrue(isCone.getCurrentTarget() && isCone.getCurrentTarget().id === 'cone_test_item', '50 degree facing selects item');

isCone.update({ x: 0, z: 0 }, facing60Deg, 0);
assertFalse(isCone.getCurrentTarget(), '60 degree facing selects nothing');

// ========== TEST 4: Door is not selected beyond its own radius ==========
console.log('\n=== TEST 4: Door is not selected beyond its own radius ===');

const doorFarPos = { x: 5, z: 0 };
const actorPos3 = { x: 3.5, z: 0 };
const actorFacing3 = Math.atan2(doorFarPos.x - actorPos3.x, doorFarPos.z - actorPos3.z);

const is3 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

is3.registerInteractable('door_far', {
  type: 'door',
  position: doorFarPos,
  interactionRadius: 2.2,
  getPrompt: () => '[F] Far door',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'door_toggle', actorId: 1, targetId: 'door_far', action: 'open', data: { state: 'open' }, time: 0 })
});

is3.update({ x: 7.5, z: 0 }, Math.atan2(doorFarPos.x - 7.5, doorFarPos.z - 0), 0);
assertFalse(is3.getCurrentTarget(), 'Door beyond its interaction radius is not selected');

is3.update(actorPos3, actorFacing3, 0);
assertTrue(is3.getCurrentTarget() && is3.getCurrentTarget().id === 'door_far', 'Door within interaction radius is selected');

// ========== TEST 4: Cooldown blocks a second interact within 0.35 seconds of accumulated dt ==========
console.log('\n=== TEST 4: Cooldown blocks a second interact within 0.35 seconds of accumulated dt ===');

const is4 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

is4.registerInteractable('test_pickup', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Test',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => { return [{ type: 'item_pickup', actorId: 1, targetId: 'test_pickup', action: 'pickup', data: { name: 'Test' }, time: 0 }]; }
});

const facingToPickup = Math.atan2(1 - 0, 0 - 0);
is4.update({ x: 0, z: 0 }, facingToPickup, 0);
const events4a = is4.interact('player1');
assertTrue(events4a.length > 0, 'First interact succeeds');
assertTrue(events4a[0]?.type === 'item_pickup', 'First event type is item_pickup');

is4.update({ x: 0, z: 0 }, facingToPickup, 0.1);
const events4b = is4.interact('player1');
assertTrue(events4b.length === 0, 'Second interact within cooldown is blocked (returns empty)');

is4.update({ x: 0, z: 0 }, facingToPickup, 0.5);
const events4c = is4.interact('player1');
assertTrue(events4c.length > 0, 'Interact works after cooldown expires');

// ========== TEST 5: Actor object passed to onInteract has the player's position ==========
console.log('\n=== TEST 5: Actor object passed to onInteract has the player position ===');

const is5 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

let capturedActor = null;
is5.registerInteractable('actor_test', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Test',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: (actor) => { capturedActor = actor; return [{ type: 'item_pickup', actorId: actor.id, targetId: 'actor_test', action: 'pickup', data: { name: 'Test' }, time: 0 }]; }
});

const facing5 = Math.atan2(1 - 0, 0 - 0);
is5.update({ x: 0, z: 0 }, facing5, 0);
is5.interact('player1');
assertTrue(capturedActor !== null, 'Actor object is passed to onInteract');
assertTrue(capturedActor.position.x === 0, 'Actor has player position x');
assertTrue(capturedActor.position.z === 0, 'Actor has player position z');
assertTrue(capturedActor.id === 'player1', 'Actor has player id');

// ========== TEST 6: A door goes closed to open in 0.5 seconds and back in 0.5 ==========
console.log('\n=== TEST 6: A door goes closed to open in 0.5 seconds and back in 0.5 ===');

const door6 = createDoor({
  id: 'test_door6',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

assertEqual(door6.state, 'closed', 'Door starts in closed state');

door6.open();

for (let i = 0; i < 32; i++) {
  door6.update(1 / 60);
}
assertEqual(door6.openAmount, 1, 'Door opens to 1.0 in ~0.5s', 0.05);
assertEqual(door6.state, 'open', 'Door state is open after 0.5s');

door6.close();

for (let i = 0; i < 32; i++) {
  door6.update(1 / 60);
}
assertEqual(door6.openAmount, 0, 'Door closes to 0 in ~0.5s', 0.05);
assertEqual(door6.state, 'closed', 'Door state is closed after 0.5s');

// ========== TEST 7: door.update works with no global THREE defined ==========
console.log('\n=== TEST 7: door.update works with no global THREE defined ===');

let threw7a = false;
try {
  door6.update(1 / 60);
} catch (e) {
  threw7a = true;
}
assertTrue(!threw7a, 'door.update() runs without global THREE');

let threw7b = false;
try {
  door6.update(1 / 60);
} catch (e) {
  threw7b = true;
}
assertTrue(!threw7b, 'door.update() runs again without global THREE');

// ========== TEST 8: A locked door refuses with its reason and changes nothing ==========
console.log('\n=== TEST 8: A locked door refuses with its reason and changes nothing ===');

const lockedDoor8 = createDoor({
  id: 'locked_test',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5,
  locked: true,
  lockedReason: 'Closed until 6 PM'
});

assertEqual(lockedDoor8.locked, true, 'Door is locked');
assertEqual(lockedDoor8.lockedReason, 'Closed until 6 PM', 'Door has locked reason');

lockedDoor8.toggle();
assertTrue(lockedDoor8.state === 'closed', 'Locked door stays closed when toggle called');

// ========== TEST 9: The collider rules while opening and closing ==========
console.log('\n=== TEST 9: The collider rules while opening and closing ===');

const door9 = createDoor({
  id: 'test_door9',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

const closedCollider9 = door9.getCollider();
assertTrue(closedCollider9 !== null, 'Closed door has collider');

door9.open();

for (let i = 0; i < 32; i++) {
  door9.update(1 / 60);
}
const openCollider9 = door9.getCollider();
assertTrue(openCollider9 === null, 'Collider disappears when openAmount > 0.25 during opening');

door9.close();

door9.update(1 / 60);
const colliderAbsentInFirstFrame = door9.getCollider();
assertTrue(colliderAbsentInFirstFrame === null, 'Collider absent in first frame of closing');

for (let i = 0; i < 29; i++) {
  door9.update(1 / 60);
}
const closedCollider9b = door9.getCollider();
assertTrue(closedCollider9b !== null, 'Collider present after 30 frames of closing');

// ========== TEST 10: canClose refuses with an actor in the doorway ==========
console.log('\n=== TEST 10: canClose refuses with an actor in the doorway ===');

const door10 = createDoor({
  id: 'test_door10',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

const actorInDoorway = {
  position: { x: 0, z: 0 },
  id: 'player'
};

const canCloseResult = door10.canClose([actorInDoorway]);
assertTrue(canCloseResult.allowed === false, 'canClose refuses when actor in doorway');
assertTrue(canCloseResult.reason === 'Something is in the way', 'canClose returns correct reason');

const canCloseResult2 = door10.canClose([]);
assertTrue(canCloseResult2.allowed === true, 'canClose allows when no actor in doorway');

// ========== TEST 11: An item pickup adds exactly one item and a second interact does nothing ==========
console.log('\n=== TEST 11: An item pickup adds exactly one item and a second interact does nothing ===');

const is11 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

const inventory11 = createInventory();

let pickupHandled = false;
is11.registerInteractable('single_pickup', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Single',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => { pickupHandled = true; return pickUpItem(inventory11, { id: 'test_item', name: 'Test Item' }, 'player1'); }
});

const facing11 = Math.atan2(1 - 0, 0 - 0);
is11.update({ x: 0, z: 0 }, facing11, 0);
const events11a = is11.interact('player1');
assertTrue(pickupHandled, 'First interact was processed');
assertTrue(inventory11.count('test_item') === 1, 'Inventory has exactly 1 item after first pickup');

// Second interact within cooldown should be blocked by cooldown
is11.update({ x: 0, z: 0 }, facing11, 0.1);
pickupHandled = false;
const events11b = is11.interact('player1');
assertTrue(events11b.length === 0, 'Second interact within cooldown is blocked');

// After cooldown, interact again
is11.update({ x: 0, z: 0 }, facing11, 0.5);
pickupHandled = false;
const events11c = is11.interact('player1');
assertTrue(events11c.length > 0, 'Third interact after cooldown succeeds');
assertTrue(inventory11.count('test_item') === 2, 'Inventory has 2 items after second pickup (stacking)');

// ========== TEST 12: The events have all the required fields ==========
console.log('\n=== TEST 12: The events have all the required fields ===');

const is12 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

let receivedEvents = [];

is12.on('interact', (event) => {
  receivedEvents.push(event);
});

is12.registerInteractable('event_test', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Test',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'test_event', actorId: 1, targetId: 'event_test', action: 'test_action', data: { key: 'value' }, time: Date.now() })
});

const facing12 = Math.atan2(1 - 0, 0 - 0);
is12.update({ x: 0, z: 0 }, facing12, 0);
is12.interact('player1');

if (receivedEvents.length > 0) {
  const lastEvent = receivedEvents[receivedEvents.length - 1];
  assertTrue(typeof lastEvent.type === 'string', 'Event has type field');
  assertTrue(typeof lastEvent.actorId !== 'undefined', 'Event has actorId field');
  assertTrue(typeof lastEvent.targetId === 'string', 'Event has targetId field');
  assertTrue(typeof lastEvent.action === 'string', 'Event has action field');
  assertTrue(typeof lastEvent.data === 'object', 'Event has data field');
  assertTrue(typeof lastEvent.time === 'number', 'Event has time field');
} else {
  console.log('FAIL: No events received');
  failed++;
}

// ========== TEST 13: createDoorMesh has no loop ==========
console.log('\n=== TEST 13: createDoorMesh has no loop ===');

const doorMesh13 = createDoorMesh(THREE, {
  position: { x: 0, y: 1, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

// Walk the object tree and check for loops: a loop means an object that appears
// among its own ancestors, using a set of ancestors for the current path only
let hasLoop = false;

const checkNoLoop = (obj, ancestors = new Set()) => {
  if (obj.uuid) {
    if (ancestors.has(obj.uuid)) {
      hasLoop = true;
      return;
    }
    if (obj.children) {
      const newAncestors = new Set(ancestors);
      newAncestors.add(obj.uuid);
      for (const child of obj.children) {
        checkNoLoop(child, newAncestors);
      }
    }
  }
};

checkNoLoop(doorMesh13.mesh.group || doorMesh13.mesh);
assertFalse(hasLoop, 'createDoorMesh has no loop in object tree');

assertTrue(doorMesh13.hingePivot !== undefined, 'doorMesh has hingePivot');
assertTrue(typeof doorMesh13.hingePivot.rotation.y === 'number', 'hingePivot.rotation.y exists for Y-axis rotation');

// ========== TEST 14: Door mesh tests ==========
console.log('\n=== TEST 14: Door mesh tests ===');

const doorMesh14 = createDoorMesh(THREE, {
  position: { x: 0, y: 1, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

const doorTest14 = createDoor({
  id: 'door_mesh_test',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

doorTest14.close();
doorTest14.update(1 / 60);

const doorGroup = doorMesh14.mesh;
doorMesh14.mesh.updateMatrixWorld(true);
assertTrue(doorGroup.position.x === 0, 'Door mesh group at correct x');
assertTrue(Math.abs(doorGroup.position.y - 1.5) < 0.01, 'Door mesh group at correct y (height / 2)');
assertTrue(doorGroup.position.z === 0, 'Door mesh group at correct z');

const panel = doorMesh14.panel;
panel.updateMatrixWorld(true);
const bounds = new THREE.Box3().setFromObject(panel);
assertTrue(Math.abs(bounds.min.x - (-1)) < 0.3, 'Panel left at -width/2');
assertTrue(Math.abs(bounds.max.x - 1) < 0.3, 'Panel right at +width/2');

const hingePivot = doorMesh14.hingePivot;
assertTrue(Math.abs(hingePivot.position.x - (-1)) < 0.01, 'hingePivot at -width/2');
assertTrue(hingePivot.position.y === 0, 'hingePivot at y=0');

assertTrue(panel.position.x === 1, 'Panel positioned at +width/2 from pivot');

assertTrue(typeof doorMesh14.openAmount === 'number', 'doorMesh has openAmount property');
assertTrue(doorMesh14.width === 2, 'doorMesh width is 2');
assertTrue(doorMesh14.thickness === 0.5, 'doorMesh thickness is 0.5');
assertTrue(doorMesh14.height === 3, 'doorMesh height is 3');

doorTest14.open();
for (let i = 0; i < 32; i++) {
  doorTest14.update(1 / 60);
}
assertTrue(doorTest14.openAmount === 1, 'door openAmount is 1 when fully open');
assertTrue(doorTest14.doorAngle > 0, 'doorAngle is nonzero when fully open');

doorTest14.close();
for (let i = 0; i < 32; i++) {
  doorTest14.update(1 / 60);
}
assertTrue(doorTest14.openAmount === 0, 'door openAmount is 0 when fully closed');
assertTrue(doorTest14.doorAngle === 0, 'doorAngle is 0 when fully closed');

// ========== TEST 15: Door mesh positioning tests ==========
console.log('\n=== TEST 15: Door mesh positioning tests ===');

const doorMeshTest = createDoorMesh(THREE, {
  position: { x: 0, y: 1, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

const doorTest15 = createDoor({
  id: 'door_mesh_test_15',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

doorTest15.close();
doorTest15.update(1 / 60);

doorMeshTest.mesh.updateMatrixWorld(true);
const meshBox = new THREE.Box3().setFromObject(doorMeshTest.panel);
assertTrue(Math.abs(meshBox.min.x - (-1)) < 0.01, 'Closed mesh spans x -1');
assertTrue(Math.abs(meshBox.max.x - 1) < 0.01, 'Closed mesh spans x 1');
assertTrue(Math.abs(meshBox.min.y - 0) < 0.01, 'Closed mesh spans y 0');
assertTrue(Math.abs(meshBox.max.y - 3) < 0.01, 'Closed mesh spans y 3');

doorTest15.open();
for (let i = 0; i < 32; i++) {
  doorTest15.update(1 / 60);
}
assertTrue(doorTest15.openAmount === 1, 'door openAmount is 1 when fully open');
assertTrue(doorTest15.doorAngle > 0, 'doorAngle is nonzero when fully open');

// ========== TEST 16: Door within radius is selected with correct facing ==========
console.log('\n=== TEST 16: Door within radius is selected with correct facing ===');

const is15 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

const doorPos15 = { x: 1, z: 0 };
const actorPos15 = { x: 0, z: 0 };
const dx15 = doorPos15.x - actorPos15.x;
const dz15 = doorPos15.z - actorPos15.z;
const doorFacing15 = Math.atan2(dx15, dz15);

is15.registerInteractable('test_door15', {
  type: 'door',
  position: doorPos15,
  interactionRadius: 2.2,
  getPrompt: () => '[F] Test door',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'door_toggle', actorId: 1, targetId: 'test_door15', action: 'open', data: { state: 'open' }, time: 0 })
});

is15.update(actorPos15, doorFacing15, 0);
assertTrue(is15.getCurrentTarget() && is15.getCurrentTarget().id === 'test_door15', 'Door selected when facing it correctly');

// ========== TEST 17: Hut geometry and colliders ==========
console.log('\n=== TEST 17: Hut geometry and colliders ===');

const scene16 = new THREE.Scene();

const campusResult = buildCampus(THREE, scene16);
const hutData = buildTestHut(THREE, scene16, { interaction: { doorRadius: 2.2, pickupRadius: 2.5 } });

const spawnPoint = campusResult.spawnPoint;

// Check each wall collider has a visible wall mesh within 0.3 units
for (let i = 0; i < hutData.wallColliders.length; i++) {
  const collider = hutData.wallColliders[i];
  let foundMesh = false;
  for (const child of scene16.children) {
    if (child.isMesh) {
      const bounds = new THREE.Box3().setFromObject(child);
      const centerX = (bounds.min.x + bounds.max.x) / 2;
      const centerZ = (bounds.min.z + bounds.max.z) / 2;
      const width = bounds.max.x - bounds.min.x;
      const depth = bounds.max.z - bounds.min.z;
      if (Math.abs(centerX - collider.x) < 0.3 && Math.abs(centerZ - collider.z) < 0.3 &&
          Math.abs(width - collider.width) < 0.3 && Math.abs(depth - collider.depth) < 0.3) {
        foundMesh = true;
        break;
      }
    }
  }
  assertTrue(foundMesh, `Wall collider ${i} has visible mesh within tolerance`);
}

// Check front opening is exactly 2 units wide
const doorZ = hutData.doorSpec.position.z;
const doorCenterX = hutData.doorSpec.position.x;
const doorWidth = hutData.doorSpec.width;
assertTrue(doorWidth === 2, 'Door opening is exactly 2 units wide');

// Check hut footprint does not overlap campus collider, perimeter wall, or spawn point
const hutX = hutData.hutPosition.x;
const hutZ = hutData.hutPosition.z;
const hutWidth = 8;
const hutDepth = 8;

for (const collider of campusResult.colliders) {
  const overlapX = Math.abs(hutX - collider.x) < (hutWidth / 2 + collider.width / 2);
  const overlapZ = Math.abs(hutZ - collider.z) < (hutDepth / 2 + collider.depth / 2);
  assertFalse(overlapX && overlapZ, 'Hut footprint does not overlap campus collider');
}

const perimeterWalls = [
  { x: 0, z: - campusResult.colliders[0]?.depth / 2 || 210, width: 350, depth: 10 },
  { x: 0, z: campusResult.colliders[0]?.depth / 2 || 210, width: 350, depth: 10 },
  { x: -210, z: 0, width: 10, depth: 350 },
  { x: 210, z: 0, width: 10, depth: 350 }
];

for (const wall of perimeterWalls) {
  const overlapX = Math.abs(hutX - wall.x) < (hutWidth / 2 + wall.width / 2);
  const overlapZ = Math.abs(hutZ - wall.z) < (hutDepth / 2 + wall.depth / 2);
  assertFalse(overlapX && overlapZ, 'Hut footprint does not overlap perimeter wall');
}

const distToSpawn = Math.sqrt(Math.pow(hutX - spawnPoint.x, 2) + Math.pow(hutZ - spawnPoint.z, 2));
assertFalse(distToSpawn < 3 + 4, 'Hut footprint does not overlap spawn point');

// Check spawn is not inside the hut
const spawnInsideHut = Math.abs(spawnPoint.x - hutX) < hutWidth / 2 && Math.abs(spawnPoint.z - hutZ) < hutDepth / 2;
assertFalse(spawnInsideHut, 'Spawn is not inside the hut');

// Check pickups marked as outside are outside hut footprint and within 2.5 units of door
const doorPos = hutData.doorSpec.position;
for (const pickup of hutData.pickups) {
  const distToDoor = Math.sqrt(Math.pow(pickup.position.x - doorPos.x, 2) + Math.pow(pickup.position.z - doorPos.z, 2));
  const inHut = Math.abs(pickup.position.x - hutX) < hutWidth / 2 && Math.abs(pickup.position.z - hutZ) < hutDepth / 2;

  if (pickup.id === 'student_id' || pickup.id === 'phone') {
    assertTrue(distToDoor < 2.5, `Outside pickup ${pickup.id} is within 2.5 units of door`);
    assertFalse(inHut, `Outside pickup ${pickup.id} is not inside hut footprint`);
  } else if (pickup.id === 'notebook' || pickup.id === 'water_bottle') {
    assertTrue(inHut, `Inside pickup ${pickup.id} is inside hut footprint`);
  }
}

// Helper function to check if a point is blocked by obstacles
const isBlocked = (position, obstacles) => {
  const clearance = GAME_CONFIG.playerRadius + 0.13;
  for (const obs of obstacles) {
    const distX = Math.abs(position.x - obs.x);
    const distZ = Math.abs(position.z - obs.z);
    const safeWidth = obs.width / 2 + clearance;
    const safeDepth = obs.depth / 2 + clearance;
    if (distX < safeWidth && distZ < safeDepth) {
      return true;
    }
  }
  return false;
};

// Test: Door closed - player cannot walk from outside to inside through doorway
console.log('\n--- Door closed collision tests ---');
const doorTest = createDoor({
  id: 'door_collision_test',
  position: { x: hutX, z: doorZ },
  width: doorWidth,
  height: 3,
  depth: 0.5
});

doorTest.close();
doorTest.update(1 / 60);

const doorCollider = doorTest.getCollider();
const obstacles = [...hutData.wallColliders];
if (doorCollider !== null) {
  obstacles.push({
    x: doorCollider.x,
    z: doorCollider.z,
    width: doorCollider.width,
    depth: doorCollider.depth
  });
}

const outsidePos = { x: hutX, z: doorZ - 3 };
const insidePos = { x: hutX, z: doorZ + 3 };

assertFalse(isBlocked(outsidePos, obstacles), 'Outside position is not blocked');
assertFalse(isBlocked(insidePos, obstacles), 'Inside position is not blocked');

let blockedByDoor = false;
const step = 0.13;
let pos = { x: outsidePos.x, z: outsidePos.z };

while (pos.z < insidePos.z) {
  pos = { x: outsidePos.x, z: pos.z + step };
  if (isBlocked(pos, obstacles)) {
    blockedByDoor = true;
    break;
  }
}
assertTrue(blockedByDoor, 'Door closed blocks passage from outside to inside');

// Test: Door open - player can walk through
console.log('\n--- Door open passage test ---');
const doorTestOpen = createDoor({
  id: 'door_collision_test_open',
  position: { x: hutX, z: doorZ },
  width: doorWidth,
  height: 3,
  depth: 0.5
});

doorTestOpen.open();
for (let i = 0; i < 32; i++) {
  doorTestOpen.update(1 / 60);
}

const obstaclesOpen = [...hutData.wallColliders];
const openedCollider = doorTestOpen.getCollider();
if (openedCollider !== null) {
  obstaclesOpen.push({
    x: openedCollider.x,
    z: openedCollider.z,
    width: openedCollider.width,
    depth: openedCollider.depth
  });
}

let canPassThrough = true;
pos = { x: outsidePos.x, z: outsidePos.z };

while (pos.z < insidePos.z) {
  pos = { x: outsidePos.x, z: pos.z + step };
  if (isBlocked(pos, obstaclesOpen)) {
    canPassThrough = false;
    break;
  }
}
assertTrue(canPassThrough, 'Door open allows passage from outside to inside');

// Test: Walls block completely
console.log('\n--- Wall blocking tests ---');
for (const collider of hutData.wallColliders) {
  const centerX = collider.x;
  const centerZ = collider.z;
  const testOffsets = [
    { x: 0, z: 0 },
    { x: collider.width / 2 + 0.1, z: 0 },
    { x: -collider.width / 2 - 0.1, z: 0 },
    { x: 0, z: collider.depth / 2 + 0.1 },
    { x: 0, z: -collider.depth / 2 - 0.1 }
  ];

  for (const offset of testOffsets) {
    const testPos = { x: centerX + offset.x, z: centerZ + offset.z };
    assertTrue(isBlocked(testPos, obstacles), `Wall blocks position at (${testPos.x}, ${testPos.z})`);
  }
}

// ========== TEST 19: Pickup gesture - hand gets lower and forward at midpoint ==========
console.log('\n=== TEST 19: Pickup gesture - hand gets lower and forward at midpoint ===');

const gestureController = createGestureController();

let hips = null;
let spine = null;
let rightShoulder = null;

const testModel = {
  isBone: false,
  name: 'TestModel',
  position: new THREE.Vector3(0, 0, 0),
  rotation: new THREE.Euler(0, 0, 0),
  traverse: (fn) => {
    const h = {
      name: 'Hips',
      isBone: true,
      position: new THREE.Vector3(0, 0, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    const s = {
      name: 'Spine',
      isBone: true,
      position: new THREE.Vector3(0, 0.5, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    const r = {
      name: 'RightShoulder',
      isBone: true,
      position: new THREE.Vector3(0.5, 1.0, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    fn(h);
    fn(s);
    fn(r);
  }
};

testModel.traverse((child) => {
  if (child.isBone && child.name === 'Hips') hips = child;
  if (child.isBone && child.name === 'Spine') spine = child;
  if (child.isBone && child.name === 'RightShoulder') rightShoulder = child;
});

assertTrue(hips !== undefined, 'Hips bone found');
assertTrue(spine !== undefined, 'Spine bone found');
assertTrue(rightShoulder !== undefined, 'RightShoulder bone found');

const pickupGesture = gestureController.registry.get('pickup');

const originalHipsRotation = hips.rotation.clone();
const originalSpineRotation = spine.rotation.clone();
const originalRightShoulderRotation = rightShoulder.rotation.clone();

pickupGesture.start(testModel, { clock: { getDelta: () => 0.1 } });

let midpointElapsed = 0;
for (let i = 0; i < 3; i++) {
  midpointElapsed += 0.1;
  pickupGesture.update(0.1);
}

const midpointHipsY = hips.rotation.y;
const midpointSpineX = spine.rotation.x;
const midpointSpineZ = spine.rotation.z;
const midpointRightShoulderX = rightShoulder.rotation.x;
const midpointRightShoulderZ = rightShoulder.rotation.z;

assertTrue(midpointSpineX > 0, 'Spine bends forward at midpoint');
assertTrue(Math.abs(midpointSpineZ) < 0.3, 'Spine leans slightly at midpoint');
assertTrue(midpointRightShoulderX < 0, 'RightShoulder lifts at midpoint');

const handLowered = midpointRightShoulderX < -0.01;
assertTrue(handLowered, 'Hand gets lower at midpoint');

pickupGesture.stop();

assertTrue(Math.abs(hips.rotation.y - originalHipsRotation.y) < 0.01, 'Hips rotation restored');
assertTrue(Math.abs(spine.rotation.x - originalSpineRotation.x) < 0.01, 'Spine rotation restored');
assertTrue(Math.abs(rightShoulder.rotation.x - originalRightShoulderRotation.x) < 0.01, 'RightShoulder rotation restored');

// ========== TEST 20: Pickup gesture - bones return after completion ==========
console.log('\n=== TEST 20: Pickup gesture - bones return after completion ===');

const gestureController20 = createGestureController();
const pickupGesture20 = gestureController20.registry.get('pickup');

const testModel20 = {
  isBone: false,
  name: 'TestModel20',
  position: new THREE.Vector3(0, 0, 0),
  rotation: new THREE.Euler(0, 0, 0),
  traverse: (fn) => {
    const h = {
      name: 'Hips',
      isBone: true,
      position: new THREE.Vector3(0, 0, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    const s = {
      name: 'Spine',
      isBone: true,
      position: new THREE.Vector3(0, 0.5, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    const r = {
      name: 'RightShoulder',
      isBone: true,
      position: new THREE.Vector3(0.5, 1.0, 0),
      rotation: new THREE.Euler(0, 0, 0)
    };
    fn(h);
    fn(s);
    fn(r);
  }
};

let hips20, spine20, rightShoulder20;
testModel20.traverse((child) => {
  if (child.isBone && child.name === 'Hips') hips20 = child;
  if (child.isBone && child.name === 'Spine') spine20 = child;
  if (child.isBone && child.name === 'RightShoulder') rightShoulder20 = child;
});

const origHips20 = hips20.rotation.clone();
const origSpine20 = spine20.rotation.clone();
const origRS20 = rightShoulder20.rotation.clone();

pickupGesture20.start(testModel20, { clock: { getDelta: () => 0.1 } });

for (let i = 0; i < 10; i++) {
  pickupGesture20.update(0.1);
}

assertTrue(pickupGesture20.isComplete(), 'Pickup gesture completes after duration');

assertTrue(Math.abs(hips20.rotation.y - origHips20.y) < 0.01, 'Hips returns to original after completion');
assertTrue(Math.abs(spine20.rotation.x - origSpine20.x) < 0.01, 'Spine returns to original after completion');
assertTrue(Math.abs(rightShoulder20.rotation.x - origRS20.x) < 0.01, 'RightShoulder returns to original after completion');

// ========== TEST 21: Pickup gesture - item added exactly once ==========
console.log('\n=== TEST 21: Pickup gesture - item added exactly once ===');

const inventory21 = createInventory();
let addCount = 0;

const is21 = createInteractionSystem({
  cone: 180,
  cooldown: 0.35
});

const testItem = {
  id: 'test_item_21',
  position: { x: 1, z: 0 },
  interactionRadius: 5,
  cone: 180,
  getPrompt: () => '[F] Test item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => {
    addCount++;
    pickUpItem(inventory21, { id: 'item_21', name: 'Test Item 21' }, 'player21');
    return { type: 'item_pickup', actorId: 'player21', targetId: 'test_item_21', action: 'pickup', data: { name: 'Item 21' }, time: 0 };
  }
};

is21.registerInteractable('test_item_21', testItem);

const facing21 = Math.atan2(1 - 0, 0 - 0);
is21.update({ x: 0, z: 0 }, facing21, 0);

const events21a = is21.interact('player21');
assertTrue(addCount === 1, 'Item added exactly once after first interact');

is21.update({ x: 0, z: 0 }, facing21, 0.5);
const events21b = is21.interact('player21');
assertTrue(events21b.length === 0, 'Second interact blocked by cooldown');
assertTrue(inventory21.count('item_21') === 1, 'Inventory still has exactly 1 item (no double pickup)');

console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}