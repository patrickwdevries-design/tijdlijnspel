import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayback, noDeviceMessage } from '../src/playback.js';
import { createGame } from '../src/game.js';
import { createPool } from '../src/pool.js';
import { createFaceDownWatcher } from '../src/facedown.js';
import { SpotifyError } from '../src/spotify.js';
import { lcg } from './helpers.js';

const tr = (n) => ({ uri: `u${n}`, title: `T${n}`, artists: ['A'], durationMs: 200000, isrc: null, spotifyYear: 1990 });

function fakeTimers() {
  let t = 0; const timers = new Map(); let id = 0;
  return {
    setTimeoutFn: (fn, ms) => { timers.set(++id, { fn, at: t + ms }); return id; },
    clearTimeoutFn: (i) => timers.delete(i),
    advance(ms) { const end = t + ms; while (true) { const due = [...timers].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; t = due[1].at; timers.delete(due[0]); due[1].fn(); } t = end; },
  };
}

function setup({ play } = {}) {
  const calls = [];
  let resolvePlay;
  const spotify = {
    play: play ?? ((uri, pos) => { calls.push(['play', uri, pos]); return new Promise((r) => { resolvePlay = r; }); }),
    pause: async () => { calls.push(['pause']); },
  };
  const game = createGame({ pool: createPool([tr(1), tr(2), tr(3), tr(4)], lcg(5)), players: 1 });
  const ft = fakeTimers();
  const errors = [];
  let n = 0;
  const pb = createPlayback({
    game, spotify, settings: { fragmentMs: 30000, startMode: 'random' },
    rng: () => (n++ % 2 ? 0.9 : 0.1), render: () => {}, onError: (e) => errors.push(e),
    setTimeoutFn: ft.setTimeoutFn, clearTimeoutFn: ft.clearTimeoutFn,
  });
  return { game, pb, calls, ft, errors, resolve: () => resolvePlay(null) };
}
const flush = () => new Promise((r) => setImmediate(r));

test('pick-up while play request is pending still pauses the music', async () => {
  const s = setup();
  s.pb.next();
  s.pb.start();
  s.pb.stop();                 // picked up before Spotify answered
  s.resolve(); await flush();  // late play succeeds
  assert.equal(s.game.state, 'paused');
  assert.deepEqual(s.calls.at(-1), ['pause']);
  s.ft.advance(30000); await flush();
  assert.equal(s.game.state, 'paused');
});

test('stop game while play is pending pauses after the late play', async () => {
  const s = setup();
  s.pb.next(); s.pb.start();
  s.pb.end();
  s.resolve(); await flush();
  assert.equal(s.game.state, 'ended');
  assert.deepEqual(s.calls.at(-1), ['pause']);
});

test('fragment ends by timer and pauses', async () => {
  const s = setup();
  s.pb.next(); s.pb.start(); s.resolve(); await flush();
  s.ft.advance(30000); await flush();
  assert.equal(s.game.state, 'paused');
  assert.deepEqual(s.calls.at(-1), ['pause']);
});

test('replay uses the same start position', async () => {
  const s = setup();
  s.pb.next(); s.pb.start(); s.resolve(); await flush();
  s.pb.stop(); await flush();
  s.pb.replay(); s.pb.start(); s.resolve(); await flush();
  const plays = s.calls.filter((c) => c[0] === 'play');
  assert.equal(plays.length, 2);
  assert.equal(plays[0][2], plays[1][2]);
});

test('a failed play while face down does not retry until the phone is lifted', async () => {
  let plays = 0;
  const s = setup({ play: async () => { plays++; throw new SpotifyError('NO_ACTIVE_DEVICE', 404); } });
  const w = createFaceDownWatcher({ onDown: () => s.pb.start(), onUp: () => s.pb.stop(), setTimeoutFn: s.ft.setTimeoutFn, clearTimeoutFn: s.ft.clearTimeoutFn });
  s.pb.next();
  for (let i = 0; i < 60; i++) { w.feed({ beta: 179 }); s.ft.advance(50); await flush(); }
  assert.equal(plays, 1);
  assert.equal(s.errors.length, 1);
  assert.equal(s.game.state, 'waitFaceDown');
  w.feed({ beta: 0 });                               // lifted
  for (let i = 0; i < 20; i++) { w.feed({ beta: 179 }); s.ft.advance(50); await flush(); }
  assert.equal(plays, 2);
});

test('noDeviceMessage always tells you to open Spotify', () => {
  assert.match(noDeviceMessage(0), /Open Spotify even/);
  assert.match(noDeviceMessage(2), /Open Spotify even/);
  assert.match(noDeviceMessage(2), /kies/i);
});
