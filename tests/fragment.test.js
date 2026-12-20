import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseStartMs } from '../src/fragment.js';

test('begin mode starts at 0', () => assert.equal(chooseStartMs(200000, 'begin', 30000), 0));
test('random mode spans 20%–60% of duration', () => {
  assert.equal(chooseStartMs(200000, 'random', 30000, () => 0), 40000);
  assert.equal(chooseStartMs(200000, 'random', 30000, () => 1), 120000);
});
test('random start is clamped so the fragment fits', () => {
  assert.equal(chooseStartMs(40000, 'random', 30000, () => 1), 10000);
  assert.equal(chooseStartMs(20000, 'random', 30000, () => 0.5), 0);
});
