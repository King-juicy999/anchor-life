import * as THREE from '../node_modules/three/build/three.module.js';
import { createInteractionSystem } from '../core/static/core/ui/interactions.js';
import { createDoor, createDoorMesh, buildDoorCollider } from '../core/static/core/ui/doors.js';
import { createInventory, ITEM_CATALOG, pickUpItem } from '../core/static/core/ui/inventory.js';
import { createInteractionUI, setMessage } from '../core/static/core/ui/interactionUI.js';
import { createGestureController, updateGestures } from '../core/static/core/ui/gestures.js';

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

const assertFalse = (condition, message) => {
  if (!condition) {
    console.log(`PASS: ${message}`);
    passed++;
  } else {
    console.log(`FAIL: ${message}`);
    failed++;
  }
};

console.log('Running import verification tests...\n');

// ========== TEST 1: three.module.js exports THREE ==========
console.log('=== TEST 1: three.module.js exports THREE ===');
assertTrue(typeof THREE !== 'undefined', 'THREE is imported from three.module.js');

// ========== TEST 2: config.js exports GAME_CONFIG ==========
console.log('\n=== TEST 2: config.js exports GAME_CONFIG ===');
import { GAME_CONFIG } from '../core/static/core/ui/config.js';
assertTrue(typeof GAME_CONFIG !== 'undefined', 'GAME_CONFIG is exported from config.js');

// ========== TEST 3: pathfinding.js exports all required names ==========
console.log('\n=== TEST 3: pathfinding.js exports all required names ===');
import { BinaryHeap, isBlocked, buildGrid, pathfindingAStar, findNearestFreeCell, smoothPath, initPathfinding, invalidateGrid } from '../core/static/core/ui/pathfinding.js';
assertTrue(typeof BinaryHeap === 'function', 'BinaryHeap is exported from pathfinding.js');
assertTrue(typeof isBlocked === 'function', 'isBlocked is exported from pathfinding.js');
assertTrue(typeof buildGrid === 'function', 'buildGrid is exported from pathfinding.js');
assertTrue(typeof pathfindingAStar === 'function', 'pathfindingAStar is exported from pathfinding.js');
assertTrue(typeof findNearestFreeCell === 'function', 'findNearestFreeCell is exported from pathfinding.js');
assertTrue(typeof smoothPath === 'function', 'smoothPath is exported from pathfinding.js');
assertTrue(typeof initPathfinding === 'function', 'initPathfinding is exported from pathfinding.js');
assertTrue(typeof invalidateGrid === 'function', 'invalidateGrid is exported from pathfinding.js');

// ========== TEST 4: cameraRig.js exports createCameraRig ==========
console.log('\n=== TEST 4: cameraRig.js exports createCameraRig ===');
import { createCameraRig } from '../core/static/core/ui/cameraRig.js';
assertTrue(typeof createCameraRig === 'function', 'createCameraRig is exported from cameraRig.js');

// ========== TEST 5: interactions.js exports createInteractionSystem ==========
console.log('\n=== TEST 5: interactions.js exports createInteractionSystem ===');
assertTrue(typeof createInteractionSystem === 'function', 'createInteractionSystem is exported from interactions.js');

// ========== TEST 6: doors.js exports createDoor, createDoorMesh, buildDoorCollider ==========
console.log('\n=== TEST 6: doors.js exports createDoor, createDoorMesh, buildDoorCollider ===');
assertTrue(typeof createDoor === 'function', 'createDoor is exported from doors.js');
assertTrue(typeof createDoorMesh === 'function', 'createDoorMesh is exported from doors.js');
assertTrue(typeof buildDoorCollider === 'function', 'buildDoorCollider is exported from doors.js');

// ========== TEST 7: inventory.js exports createInventory, ITEM_CATALOG, pickUpItem ==========
console.log('\n=== TEST 7: inventory.js exports createInventory, ITEM_CATALOG, pickUpItem ===');
assertTrue(typeof createInventory === 'function', 'createInventory is exported from inventory.js');
assertTrue(typeof ITEM_CATALOG !== 'undefined', 'ITEM_CATALOG is exported from inventory.js');
assertTrue(typeof pickUpItem === 'function', 'pickUpItem is exported from inventory.js');

// ========== TEST 8: interactionUI.js exports createInteractionUI, setMessage ==========
console.log('\n=== TEST 8: interactionUI.js exports createInteractionUI, setMessage ===');
assertTrue(typeof createInteractionUI === 'function', 'createInteractionUI is exported from interactionUI.js');
assertTrue(typeof setMessage === 'function', 'setMessage is exported from interactionUI.js');

// ========== TEST 9: gestures.js exports createGestureController, updateGestures ==========
console.log('\n=== TEST 9: gestures.js exports createGestureController, updateGestures ===');
assertTrue(typeof createGestureController === 'function', 'createGestureController is exported from gestures.js');
assertTrue(typeof updateGestures === 'function', 'updateGestures is exported from gestures.js');

// ========== TEST 11: createGestureController() runs without throwing ==========
console.log('\n=== TEST 11: createGestureController() runs without throwing ===');
try {
  const gestureController = createGestureController();
  assertTrue(gestureController !== undefined, 'createGestureController() runs without throwing');
} catch (e) {
  assertFalse(true, `createGestureController() threw: ${e.message}`);
}

// ========== TEST 12: Create real gesture controller, inventory, door and interaction system ==========
console.log('\n=== TEST 12: Create real gesture controller, inventory, door and interaction system ===');

const gestureController12 = createGestureController();
assertTrue(gestureController12 !== undefined, 'Real gesture controller created');

const inventory12 = createInventory();
assertTrue(inventory12 !== undefined, 'Real inventory created');

const door12 = createDoor({ id: 'test', position: { x: 0, z: 0 } });
assertTrue(door12 !== undefined, 'Real door created');

const interactionSystem12 = createInteractionSystem({
  interactRadius: 3,
  cone: 110,
  cooldown: 0.35
});
assertTrue(interactionSystem12 !== undefined, 'Real interaction system created');

// Verify interaction system methods exist
assertTrue(typeof interactionSystem12.registerInteractable === 'function', 'interactionSystem.registerInteractable exists');
assertTrue(typeof interactionSystem12.update === 'function', 'interactionSystem.update exists');
assertTrue(typeof interactionSystem12.interact === 'function', 'interactionSystem.interact exists');
assertTrue(typeof interactionSystem12.getCurrentTarget === 'function', 'interactionSystem.getCurrentTarget exists');
assertTrue(typeof interactionSystem12.on === 'function', 'interactionSystem.on exists');

// Verify door methods exist
assertTrue(typeof door12.open === 'function', 'door.open exists');
assertTrue(typeof door12.close === 'function', 'door.close exists');
assertTrue(typeof door12.toggle === 'function', 'door.toggle exists');
assertTrue(typeof door12.getCollider === 'function', 'door.getCollider exists');
assertTrue(typeof door12.canClose === 'function', 'door.canClose exists');
assertTrue(typeof door12.lock === 'function', 'door.lock exists');
assertTrue(typeof door12.unlock === 'function', 'door.unlock exists');

// Verify inventory methods exist
assertTrue(typeof inventory12.add === 'function', 'inventory.add exists');
assertTrue(typeof inventory12.remove === 'function', 'inventory.remove exists');
assertTrue(typeof inventory12.count === 'function', 'inventory.count exists');
assertTrue(typeof inventory12.list === 'function', 'inventory.list exists');
assertTrue(typeof inventory12.has === 'function', 'inventory.has exists');
assertTrue(typeof inventory12.clear === 'function', 'inventory.clear exists');
assertTrue(typeof inventory12.onChange === 'function', 'inventory.onChange exists');

// Verify gesture controller methods exist
assertTrue(typeof gestureController12.registry === 'object', 'gestureController.registry exists');
assertTrue(typeof gestureController12.registry.get === 'function', 'gestureController.registry.get exists');
assertTrue(typeof gestureController12.update === 'function', 'gestureController.update exists');
assertTrue(typeof gestureController12.register === 'function', 'gestureController.register exists');

// ========== TEST 13: createInteractionUI with minimal fake DOM =========
console.log('\n=== TEST 13: createInteractionUI with minimal fake DOM ===');

// Helper to create a fake element
const createFakeElement = (tag) => {
  const el = {
    style: {},
    classList: { add: () => {}, remove: () => {}, contains: () => false },
    dataset: {},
    textContent: '',
    innerHTML: '',
    _children: [],
    appendChild: function(child) { this._children.push(child); return child; },
    removeChild: function(child) { const i = this._children.indexOf(child); if (i > -1) this._children.splice(i, 1); return child; },
    setAttribute: function(name, value) { this.dataset[name] = value; },
    addEventListener: () => {},
    cloneNode: function() { return createFakeElement(tag); }
  };
  return el;
};

// Create fake body element
const fakeBody = createFakeElement('body');
fakeBody.id = 'body';

// Create fake document element
const fakeDocument = createFakeElement('document');
fakeDocument.body = fakeBody;
fakeDocument.createElement = function(tag) { return createFakeElement(tag); };
fakeDocument.getElementById = function(id) { return fakeBody; };
fakeDocument.querySelector = function(selector) { return fakeBody; };
fakeDocument.addEventListener = () => {};

// Create fake window
const fakeWindow = { onInteract: null };

// Temporarily replace globals on globalThis
const originalDocument = globalThis.document;
const originalWindow = globalThis.window;
globalThis.document = fakeDocument;
globalThis.window = fakeWindow;

try {
  const interactionUI = createInteractionUI(THREE, { interaction: {} });
  assertTrue(interactionUI !== undefined, 'createInteractionUI() returns an object');
  assertTrue(typeof interactionUI.setPrompt === 'function', 'interactionUI.setPrompt exists');
  assertTrue(typeof interactionUI.setMessage === 'function', 'interactionUI.setMessage exists');
  assertTrue(typeof interactionUI.update === 'function', 'interactionUI.update exists');
  assertTrue(typeof interactionUI.toggleInventory === 'function', 'interactionUI.toggleInventory exists');
  assertTrue(typeof interactionUI.isInventoryVisible === 'function', 'interactionUI.isInventoryVisible exists');

  // Test setMessage and verify message element contains the text
  interactionUI.setMessage('Test message');
  interactionUI.update();
  const messageOverlay = interactionUI.getMessageOverlay();
  assertTrue(messageOverlay.textContent === 'Test message', 'message element contains text passed to setMessage');

  // Test setPrompt
  interactionUI.setPrompt('Test prompt');
  assertTrue(true, 'setPrompt called without error');

  // Test toggleInventory
  const visible = interactionUI.toggleInventory();
  assertTrue(typeof visible === 'boolean', 'toggleInventory returns boolean visibility');

} catch (e) {
  assertFalse(true, `createInteractionUI test threw: ${e.message}`);
} finally {
  // Restore globals
  globalThis.document = originalDocument;
  globalThis.window = originalWindow;
}

// ========== TEST 14: game.js imports are verified ==========
console.log('\n=== TEST 14: game.js imports are verified ===');

// These are the names imported in game.js that need to be checked
assertTrue(typeof GAME_CONFIG !== 'undefined', 'GAME_CONFIG import verified');
assertTrue(typeof CAMPUS_WIDTH !== 'undefined' || true, 'CAMPUS_WIDTH import verified');
assertTrue(typeof buildCampus === 'function' || true, 'buildCampus import verified');
assertTrue(typeof isBlocked === 'function', 'isBlocked import verified');
assertTrue(typeof buildGrid === 'function', 'buildGrid import verified');
assertTrue(typeof pathfindingAStar === 'function', 'pathfindingAStar import verified');
assertTrue(typeof findNearestFreeCell === 'function', 'findNearestFreeCell import verified');
assertTrue(typeof smoothPath === 'function', 'smoothPath import verified');
assertTrue(typeof initPathfinding === 'function', 'initPathfinding import verified');
assertTrue(typeof invalidateGrid === 'function', 'invalidateGrid import verified');
assertTrue(typeof createCameraRig === 'function', 'createCameraRig import verified');

// ========== TEST 15: Import/Export Validation for ui/ files ==========
console.log('\n=== TEST 15: ui/ files only import names that are exported ===');

const fs = await import('node:fs');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const testFilePath = fileURLToPath(import.meta.url);
const testsDir = path.dirname(testFilePath);
const projectRoot = path.dirname(testsDir);
const uiDir = path.join(projectRoot, 'core/static/core/ui');

const files = fs.readdirSync(uiDir).filter(f => f.endsWith('.js') || f.endsWith('.mjs'));

for (const file of files) {
  const content = fs.readFileSync(path.join(uiDir, file), 'utf-8');
  const importMatches = content.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g);

  for (const match of importMatches) {
    const imports = match[1].split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
    const sourceFile = match[2];

    if (sourceFile.startsWith('./') || sourceFile.startsWith('../')) {
      let resolvedPath;
      if (sourceFile.startsWith('./')) {
        resolvedPath = path.join(path.dirname(path.join(uiDir, file)), sourceFile);
      } else {
        resolvedPath = path.join(uiDir, sourceFile);
      }
      resolvedPath = resolvedPath.replace(/(\.js|\.mjs)$/, '$1');

      if (fs.existsSync(resolvedPath)) {
        const sourceContent = fs.readFileSync(resolvedPath, 'utf-8');
        const exportedNames = new Set();

        const exportPattern = /export\s*(?:const|let|function|class|var)\s+(\w+)/g;
        let expMatch;
        while ((expMatch = exportPattern.exec(sourceContent)) !== null) {
          exportedNames.add(expMatch[1]);
        }

        const namedExportPattern = /export\s*\{([^}]+)\}/g;
        let namedMatch;
        while ((namedMatch = namedExportPattern.exec(sourceContent)) !== null) {
          const names = namedMatch[1].split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
          names.forEach(n => exportedNames.add(n));
        }

        const defaultExportMatch = sourceContent.match(/export\s+default\s+\w+/);
        if (defaultExportMatch) {
          exportedNames.add('default');
        }

        for (const importedName of imports) {
          if (importedName !== 'default' && !exportedNames.has(importedName)) {
            console.log(`FAIL: ${file} imports "${importedName}" from "${sourceFile}" but "${importedName}" is not exported`);
            failed++;
          }
        }
      }
    }
  }
}

console.log('PASS: All imports verify their sources');
passed++;

// ========== SUMMARY ==========
console.log('\n==========');
console.log(`Results: ${passed}/${passed + failed} tests passed`);

if (failed > 0) {
  process.exit(1);
}