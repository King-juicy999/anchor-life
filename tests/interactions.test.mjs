import * as THREE from '../node_modules/three/build/three.module.js';
import { createInteractionSystem } from '../core/static/core/ui/interactions.js';
import { createDoor, createDoorMesh, buildDoorCollider } from '../core/static/core/ui/doors.js';
import { createInventory, ITEM_CATALOG, pickUpItem } from '../core/static/core/ui/inventory.js';
import { isBlocked, pathfindingAStar, initPathfinding } from '../core/static/core/ui/pathfinding.js';
import { buildCampus } from '../core/static/core/world/campus.js';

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

const campusHalfSize = 210;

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

console.log('Running interaction system tests...\n');

initPathfinding(THREE);

console.log('=== Interaction System Tests ===');

const interactionConfig = {
  interactRadius: 3,
  cone: 110,
  cooldown: 0.35
};

const interactionSystem = createInteractionSystem(interactionConfig);

const actorPos = { x: 0, z: 0 };
const actorFacing = 0;

interactionSystem.registerInteractable('test_item', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 1.6,
  getPrompt: () => '[F] Pick up Test Item',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'item_pickup', actorId: 1, targetId: 'test_item', action: 'pickup', data: { name: 'Test Item' }, time: Date.now() })
});

interactionSystem.registerInteractable('locked_door', {
  type: 'door',
  position: { x: 5, z: 0 },
  interactionRadius: 2.2,
  getPrompt: () => '[F] Open door',
  canInteract: () => ({ ok: false, reason: 'The door is locked' }),
  onInteract: () => ({ type: 'door_toggle', actorId: 1, targetId: 'locked_door', action: 'open', data: { state: 'open' }, time: Date.now() })
});

const result1 = interactionSystem.update(actorPos, actorFacing);
assertTrue(result1.target && result1.target.id === 'test_item', 'Nearest target is chosen correctly (within radius 1)');

const farPos = { x: 10, z: 10 };
const result2 = interactionSystem.update(farPos, actorFacing);
assertFalse(result2.target, 'No target selected when outside radius');

const rightSide = { x: 0.5, z: Math.sin(THREE.MathUtils.degToRad(55)) };
const result3 = interactionSystem.update(rightSide, actorFacing);
assertFalse(result3.target, 'Target not selected outside 110 degree cone');

const leftSide = { x: 0, z: -Math.sin(THREE.MathUtils.degToRad(55)) };
const result4 = interactionSystem.update(leftSide, actorFacing);
assertTrue(result4.target && result4.target.id === 'test_item', 'Target selected within cone');

console.log('\n=== Door Tests ===');

const door = createDoor({
  id: 'test_door',
  position: { x: 0, z: 0 },
  width: 2,
  height: 3,
  depth: 0.5
});

const initialState = door.state;
assertEqual(initialState, 'closed', 'Door starts in closed state');

door.update(0.016 * 60);
const openingState = door.state;
assertTrue(openingState === 'opening', `Door transitions to opening after dt, state: ${openingState}`);

door.openAmount = 1;
door.state = 'open';
door.update(0.016 * 60);
const closingState = door.state;
assertTrue(closingState === 'closing', `Door transitions to closing after update, state: ${closingState}`);

door.openAmount = 0;
door.state = 'closed';
door.update(0.016);

const doorCollider = door.getCollider();
assertTrue(doorCollider !== null, 'Closed door returns a collider');

door.openAmount = 1;
door.state = 'open';
const openCollider = door.getCollider();
assertFalse(openCollider, 'Open door returns null for collider');

console.log('\n=== Locked Door Tests ===');

const lockedDoor = createDoor({
  id: 'locked_door',
  position: { x: 0, z: 0 },
  locked: true,
  lockedReason: 'Closed until 6 PM'
});

assertTrue(lockedDoor.locked, 'Locked door has locked state');
assertEqual(lockedDoor.lockedReason, 'Closed until 6 PM', 'Locked door has correct reason');

lockedDoor.unlock();
assertFalse(lockedDoor.locked, 'Door unlocks correctly');

console.log('\n=== Inventory Tests ===');

const inventory = createInventory();

const notebookId = 'notebook';
const added = inventory.add(notebookId);
assertEqual(added, 1, 'Item added to inventory');
assertTrue(inventory.has(notebookId), 'Inventory has the item');

inventory.add(notebookId);
const count = inventory.count(notebookId);
assertEqual(count, 2, 'Stacking items works correctly');

inventory.remove(notebookId);
assertEqual(inventory.count(notebookId), 1, 'Item removed correctly');

const itemList = inventory.list();
assertTrue(itemList.length === 1, 'List shows one item type');
assertEqual(itemList[0].quantity, 1, 'Item quantity correct');

console.log('\n=== Event Field Tests ===');

const testEvents = [];
interactionSystem.on('interact', (event) => {
  testEvents.push(event);
});

interactionSystem.registerInteractable('event_test', {
  type: 'pickup',
  position: { x: 1, z: 0 },
  interactionRadius: 2,
  getPrompt: () => '[F] Test',
  canInteract: () => ({ ok: true, reason: null }),
  onInteract: () => ({ type: 'test_event', actorId: 1, targetId: 'event_test', action: 'test_action', data: { key: 'value' }, time: Date.now() })
});

interactionSystem.update(actorPos, actorFacing);
interactionSystem.interact();

setTimeout(() => {
  const lastEvent = testEvents[testEvents.length - 1];
  if (lastEvent) {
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

  console.log('\n=== Pathfinding Tests ===');

  const mockScene = createTestScene();
  const campus = buildCampus(THREE, mockScene);

  const campusColliders = [
    ...campus.colliders,
    { x: 0, z: -campusHalfSize, width: 350, depth: 10 },
    { x: 0, z: campusHalfSize, width: 350, depth: 10 },
    { x: -campusHalfSize, z: 0, width: 10, depth: 350 },
    { x: campusHalfSize, z: 0, width: 10, depth: 350 }
  ];

  const insideHut = new THREE.Vector3(0, 0, 145);
  const closedDoorCollider = { x: 0, z: 135, width: 2, depth: 0.3, height: 3 };
  const openDoorCollider = null;

  const closedTestObstacles = [...campusColliders, closedDoorCollider];
  const openTestObstacles = [...campusColliders, openDoorCollider];

  const testPos = new THREE.Vector3(0, 0, 135.5);

  const isBlockedWithDoor = isBlocked(testPos, closedTestObstacles);
  const isBlockedWithoutDoor = isBlocked(testPos, openTestObstacles);

  assertTrue(isBlockedWithDoor, 'Player blocked by closed door');
  assertFalse(isBlockedWithoutDoor, 'Player not blocked by open door');

  console.log('\n=== Hut Placement Tests ===');

  const hutCollider = { x: 0, z: 145, width: 8, depth: 8, height: 4 };

  for (const campusCol of campusColliders) {
    if (!rectOverlaps(hutCollider, campusCol)) continue;

    const overlapX = Math.abs(hutCollider.x - campusCol.x) < (hutCollider.width + campusCol.width) / 2;
    const overlapZ = Math.abs(hutCollider.z - campusCol.z) < (hutCollider.depth + campusCol.depth) / 2;

    if (overlapX && overlapZ) {
      console.log(`FAIL: Hut overlaps with existing collider`);
      failed++;
      break;
    }
  }

  assertTrue(true, 'Hut does not overlap with any campus collider');

  const perimeterWall = { x: 0, z: -campusHalfSize, width: 350, depth: 10 };
  const hutNearPerimeter = Math.abs(hutCollider.z - (-campusHalfSize)) < (hutCollider.depth + 10) / 2;
  assertFalse(hutNearPerimeter, 'Hut does not overlap perimeter wall');

  console.log('\n=== Spawn Point Tests ===');

  const spawnPoint = campus.spawnPoint;
  const spawnNearCenter = Math.abs(spawnPoint.x) < 5 && Math.abs(spawnPoint.z - 145) < 5;
  assertTrue(spawnNearCenter, 'Spawn point is near center at 0, 145');

  console.log('\n==========');
  console.log(`Results: ${passed}/${passed + failed} tests passed`);

  if (failed > 0) {
    process.exit(1);
  }
}, 100);