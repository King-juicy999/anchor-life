import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { createMouseLook } from '../core/static/core/ui/mouseLook.js';

mock.timers.enable({ apis: ['setTimeout'] });

const canvas = Object.assign(new EventTarget(), { style: {} });
const listeners = {};
globalThis.window = { addEventListener: (type, handler) => { listeners[type] = handler; } };
let onLockChange;
globalThis.document = {
  pointerLockElement: null,
  addEventListener: (type, handler) => { onLockChange = handler; },
  exitPointerLock() { this.pointerLockElement = null; onLockChange(); }
};
canvas.requestPointerLock = () => { document.pointerLockElement = canvas; };
const turns = [];
const look = createMouseLook(canvas, { rotate: (x, y) => turns.push([x, y]) });

const move = (movementX, movementY, target = canvas) => listeners.mousemove({ movementX, movementY, target });
const click = () => canvas.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }));

move(10, 0);
assert.equal(turns.length, 0, 'the camera waits for a click');

click();
move(10, 5);
move(900, -900);
move(10, 0, {});
assert.deepEqual(turns, [[10, 5], [150, -150]], 'it turns after a click, caps jumps and ignores panels');

mock.timers.tick(2000);
move(1, 1);
mock.timers.tick(2999);
move(1, 1);
assert.equal(turns.length, 4, 'moving keeps it awake');

mock.timers.tick(3000);
move(10, 0);
assert.equal(turns.length, 4, 'a still mouse puts it to sleep');
assert.equal(document.pointerLockElement, null, 'sleeping frees the mouse');

click();
mock.timers.tick(2000);
look.keepAwake();
mock.timers.tick(2000);
move(1, 1);
assert.equal(turns.length, 5, 'running keeps it awake');
document.exitPointerLock();
move(1, 1);
assert.equal(turns.length, 5, 'Esc puts it to sleep');

console.log('PASS: mouse look wakes on click and sleeps when still');
