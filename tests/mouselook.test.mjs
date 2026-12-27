import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { createMouseLook } from '../core/static/core/ui/mouseLook.js';

mock.timers.enable({ apis: ['setTimeout'] });

const canvas = Object.assign(new EventTarget(), { style: {} });
const listeners = {};
globalThis.window = { addEventListener: (type, handler) => { listeners[type] = handler; } };
const turns = [];
createMouseLook(canvas, { rotate: (x, y) => turns.push([x, y]) });

const move = (movementX, movementY, target = canvas) => listeners.mousemove({ movementX, movementY, target });
const click = () => canvas.dispatchEvent(new Event('mousedown'));

move(10, 0);
assert.equal(turns.length, 0, 'the camera waits for a click');

click();
move(10, 5);
move(900, -900);
move(10, 0, {});
assert.deepEqual(turns, [[10, 5], [60, -60]], 'it turns after a click, caps jumps and ignores panels');

mock.timers.tick(2000);
move(1, 1);
mock.timers.tick(2999);
move(1, 1);
assert.equal(turns.length, 4, 'moving keeps it awake');

mock.timers.tick(3000);
move(10, 0);
assert.equal(turns.length, 4, 'a still mouse puts it to sleep');

console.log('PASS: mouse look wakes on click and sleeps when still');
