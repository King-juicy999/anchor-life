import assert from 'node:assert';
import { pickQuality, createSharpness, LEVELS } from '../core/static/core/ui/quality.js';

assert.deepEqual(LEVELS, ['low', 'medium', 'high'], 'LEVELS should be low, medium, high');

assert.equal(pickQuality('', false), 'medium');
assert.equal(pickQuality('', true), 'low');
assert.equal(pickQuality('?quality=high', true), 'high');
assert.equal(pickQuality('?quality=nonsense', false), 'medium');

const run = (sharpen, seconds, count) => {
  const changes = [];
  for (let i = 0; i < count; i++) { const r = sharpen(seconds); if (r) changes.push(r); }
  return changes;
};
assert.deepEqual(run(createSharpness(1.25), 1 / 60, 1000), []);
const slow = run(createSharpness(1.25), 1 / 20, 1000);
assert.equal(slow.at(-1), 0.75);
assert.deepEqual(run(createSharpness(1.25), 1, 100), []);
assert.equal(pickQuality('', false, 'high'), 'high');
assert.equal(pickQuality('?quality=low', false, 'high'), 'low');
console.log('quality tests passed');
