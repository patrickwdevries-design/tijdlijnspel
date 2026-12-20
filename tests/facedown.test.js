import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFaceDown, createFaceDownWatcher } from '../src/facedown.js';

test('isFaceDown uses |beta| > 150', () => {
  assert.equal(isFaceDown({ beta: 178 }), true);
  assert.equal(isFaceDown({ beta: -170 }), true);
  assert.equal(isFaceDown({ beta: 10 }), false);
  assert.equal(isFaceDown({ beta: null }), false);
});

function fakeTimers() {
  let t = 0; const timers = new Map(); let id = 0;
  return {
    setTimeoutFn: (fn, ms) => { timers.set(++id, { fn, at: t + ms }); return id; },
    clearTimeoutFn: (i) => timers.delete(i),
    advance(ms) { t += ms; for (const [i, x] of [...timers]) if (x.at <= t) { timers.delete(i); x.fn(); } },
  };
}

test('short face-down does not fire onDown', () => {
  const ft = fakeTimers(); let down = 0;
  const w = createFaceDownWatcher({ onDown: () => down++, onUp: () => {}, ...ft });
  w.feed({ beta: 179 }); ft.advance(300); w.feed({ beta: 5 }); ft.advance(500);
  assert.equal(down, 0);
});

test('held face-down fires onDown once, then onUp once', () => {
  const ft = fakeTimers(); let down = 0, up = 0;
  const w = createFaceDownWatcher({ onDown: () => down++, onUp: () => up++, ...ft });
  w.feed({ beta: 179 }); ft.advance(500);
  assert.equal(down, 1);
  w.feed({ beta: 178 }); w.feed({ beta: -179 }); ft.advance(1000);
  assert.equal(down, 1);
  w.feed({ beta: 3 }); w.feed({ beta: 4 });
  assert.equal(up, 1);
});

test('onUp does not fire if onDown never fired', () => {
  const ft = fakeTimers(); let up = 0;
  const w = createFaceDownWatcher({ onDown: () => {}, onUp: () => up++, ...ft });
  w.feed({ beta: 3 });
  assert.equal(up, 0);
});
