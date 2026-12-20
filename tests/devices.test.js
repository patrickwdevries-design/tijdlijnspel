import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseDevice } from '../src/devices.js';

const d = (id, extra = {}) => ({ id, name: id, type: 'Smartphone', is_active: false, is_restricted: false, ...extra });

test('remembered device is used when present', () => {
  assert.deepEqual(chooseDevice([d('a'), d('b', { is_active: true })], 'a'), { id: 'a', ask: false });
});
test('remembered gone: an active device is used', () => {
  assert.deepEqual(chooseDevice([d('b', { is_active: true })], 'a'), { id: 'b', ask: false });
});
test('remembered gone and none active: ask', () => {
  assert.deepEqual(chooseDevice([d('b')], 'a'), { id: null, ask: true });
  assert.deepEqual(chooseDevice([], null), { id: null, ask: true });
});
test('restricted devices are never chosen', () => {
  assert.deepEqual(chooseDevice([d('r', { is_active: true, is_restricted: true })], 'r'), { id: null, ask: true });
});
