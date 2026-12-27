import assert from 'node:assert/strict';
import { createAutoRun } from '../core/static/core/ui/autoRun.js';

let time = 0;
let starts = 0;
const autoRun = createAutoRun(() => starts++, () => time);
const tap = (code, after = 100) => { time += after; autoRun.press(code); };

tap('KeyW', 1000);
tap('KeyW', 500);
assert.equal(autoRun.running, false, 'two slow taps only walk');
tap('KeyW');
assert.equal(autoRun.running, true, 'two quick taps run');
tap('KeyA');
assert.equal(autoRun.running, true, 'steering keeps you running');
tap('KeyW');
assert.equal(autoRun.running, false, 'one more tap stops');
tap('ArrowUp');
tap('ArrowUp');
assert.equal(autoRun.running, true, 'the up arrow works too');
tap('KeyS');
assert.equal(autoRun.running, false, 'back stops');
assert.equal(starts, 2);

console.log('PASS: double tap runs, one tap or back stops');
