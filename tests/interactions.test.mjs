import * as THREE from '../node_modules/three/build/three.module.js';
import { createInteractionSystem } from '../core/static/core/ui/interactions.js';
import { createDoor, createDoorMesh } from '../core/static/core/ui/doors.js';
import { createInventory, pickUpItem } from '../core/static/core/ui/inventory.js';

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

is1.update(actorPos1, actorFacing1, 0);
const nearest = is1.getCurrentTarget();
assertTrue(nearest && nearest.id === 'item_near', 'Nearest target is chosen correctly (within radius 1)');

const farPos = { x: 20, z: 20 };
is1.update(farPos, actorFacing1, 0);
assertFalse(is1.getCurrentTarget(), 'No target selected when outside radius');

const rightSidePos = { x: Math.sin(55 * Math.PI / 180), z: Math.cos(55 * Math.PI / 180) };
is1.update(rightSidePos, 0, 0);
assertTrue(is1.getCurrentTarget() && is1.getCurrentTarget().id === 'item_right', 'Target selected within 55-degree right edge of cone');

const leftSidePos = { x: -Math.sin(55 * Math.PI / 180), z: Math.cos(55 * Math.PI / 180) };
is1.update(leftSidePos, 0, 0);
assertTrue(is1.getCurrentTarget(), 'Target selected within left side of cone');

// ========== TEST 2: Pickup is not selected beyond its own radius ==========
console.log('\n=== TEST 2: Pickup is not selected beyond its own radius ===');

is1.update(actorPos1, actorFacing1, 0);
const notBeyond = is1.getCurrentTarget();
assertTrue(notBeyond && notBeyond.id === 'item_near', 'Pickup within its radius is selected');

is1.update({ x: 20, z: 20 }, actorFacing1, 0);
assertFalse(is1.getCurrentTarget(), 'Pickup beyond its radius is not selected');

// ========== TEST 3: Door is not selected beyond its own radius ==========
console.log('\n=== TEST 3: Door is not selected beyond its own radius ===');

const is3 = createInteractionSystem({
  cone: 110,
  cooldown: 0.35
});

is3.registerInteractable('door_far', {
  type: 'door',
  position: { x: 5, z: 0 },
  interactionRadius: 2.2,
  getPrompt: () => '[F] Far door',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'door_toggle', actorId: 1, targetId: 'door_far', action: 'open', data: { state: 'open' }, time: 0 })
});

is3.update(actorPos1, actorFacing1, 0);
assertFalse(is3.getCurrentTarget(), 'Door beyond its interaction radius is not selected');

is3.update({ x: 1, z: 0 }, actorFacing1, 0);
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

is4.update({ x: 0, z: 0 }, 0, 0);
const events4a = is4.interact('player1');
assertTrue(events4a.length > 0, 'First interact succeeds');
assertTrue(events4a[0].type === 'item_pickup', 'First event type is item_pickup');

is4.update({ x: 0, z: 0 }, 0, 0.1);
const events4b = is4.interact('player1');
assertTrue(events4b.length === 0, 'Second interact within cooldown is blocked (returns empty)');

is4.update({ x: 0, z: 0 }, 0, 0.5);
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

is5.update({ x: 0, z: 0 }, 0, 0);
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

assertTrue(door6.update(1 / 60) !== undefined, 'door.update() runs without global THREE');
assertTrue(door6.update(1 / 60) !== undefined, 'door.update() runs again without global THREE');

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

for (let i = 0; i < 20; i++) {
  door9.update(1 / 60);
}
const openCollider9 = door9.getCollider();
assertTrue(openCollider9 === null, 'Collider disappears when openAmount > 0.25 during opening');

door9.close();

for (let i = 0; i < 20; i++) {
  door9.update(1 / 60);
}
const closedCollider9b = door9.getCollider();
assertTrue(closedCollider9b !== null, 'Collider returns when openAmount < 0.25 during closing');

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

is11.update({ x: 0, z: 0 }, 0, 0);
const events11a = is11.interact('player1');
assertTrue(pickupHandled, 'First interact was processed');
assertTrue(inventory11.count('test_item') === 1, 'Inventory has exactly 1 item after first pickup');

// Second interact within cooldown should be blocked by cooldown
is11.update({ x: 0, z: 0 }, 0, 0.1);
pickupHandled = false;
const events11b = is11.interact('player1');
assertTrue(events11b.length === 0, 'Second interact within cooldown is blocked');

// After cooldown, interact again
is11.update({ x: 0, z: 0 }, 0, 0.5);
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

is12.update({ x: 0, z: 0 }, 0, 0);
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

// Walk the object tree and check for loops
const visited = new Set();
let hasLoop = false;

const checkNoLoop = (obj, path = '') => {
  if (obj.uuid) {
    if (visited.has(obj.uuid)) {
      hasLoop = true;
      return;
    }
    visited.add(obj.uuid);
  }
  if (obj.children) {
    for (const child of obj.children) {
      if (child.uuid) {
        if (visited.has(child.uuid)) {
          hasLoop = true;
          return;
        }
        visited.add(child.uuid);
      }
      checkNoLoop(child, path + ' -> ' + (child.name || 'unnamed'));
    }
  }
};

checkNoLoop(doorMesh13.mesh.group || doorMesh13.mesh);
assertFalse(hasLoop, 'createDoorMesh has no loop in object tree');

assertTrue(doorMesh13.hingePivot !== undefined, 'doorMesh has hingePivot');
assertTrue(typeof doorMesh13.hingePivot.rotation.y === 'number', 'hingePivot.rotation.y exists for Y-axis rotation');

console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}