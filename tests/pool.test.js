import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toTrack, createPool, pickStartCards, checkEnough } from '../src/pool.js';
import { lcg } from './helpers.js';

const raw = (over = {}) => ({
  track: {
    type: 'track', uri: 'spotify:track:a', name: 'Bohemian Rhapsody - Remastered 2011',
    artists: [{ name: 'Queen' }], duration_ms: 354000,
    external_ids: { isrc: 'GBUM71029604' }, album: { release_date: '1975-10-31' },
    ...over,
  },
});

test('toTrack rejects local, null, episodes and unplayable', () => {
  assert.equal(toTrack({ track: { is_local: true, type: 'track', uri: 'x' } }), null);
  assert.equal(toTrack({ track: null }), null);
  assert.equal(toTrack(null), null);
  assert.equal(toTrack({ track: { type: 'episode', uri: 'x' } }), null);
  assert.equal(toTrack(raw({ is_playable: false })), null);
});

test('toTrack maps a valid item', () => {
  assert.deepEqual(toTrack(raw()), {
    uri: 'spotify:track:a', title: 'Bohemian Rhapsody - Remastered 2011', artists: ['Queen'],
    durationMs: 354000, isrc: 'GBUM71029604', spotifyYear: 1975,
  });
});

test('toTrack accepts the newer item.item shape', () => {
  const t = toTrack({ item: raw().track });
  assert.equal(t.uri, 'spotify:track:a');
});

const tr = (uri) => ({ uri, title: uri, artists: ['x'], durationMs: 1, isrc: null, spotifyYear: 2000 });

test('createPool dedupes by uri and draws each once', () => {
  const pool = createPool([tr('a'), tr('b'), tr('a'), tr('c')], lcg(1));
  assert.equal(pool.size(), 3);
  const drawn = [pool.draw(), pool.draw(), pool.draw()].map((t) => t.uri).sort();
  assert.deepEqual(drawn, ['a', 'b', 'c']);
  assert.equal(pool.draw(), null);
  assert.equal(pool.size(), 0);
});

test('pickStartCards removes cards from the pool', () => {
  const pool = createPool([tr('a'), tr('b'), tr('c'), tr('d'), tr('e')], lcg(2));
  const cards = pickStartCards(pool, 3);
  assert.equal(cards.length, 3);
  assert.equal(pool.size(), 2);
});

test('checkEnough needs players + 1 tracks', () => {
  assert.match(checkEnough(3, 3), /te weinig/);
  assert.equal(checkEnough(4, 3), null);
});

test('buildPool checks the count after removing duplicates', async () => {
  const { buildPool } = await import('../src/pool.js');
  const r = buildPool([tr('a'), tr('a'), tr('b')], 2, lcg(1));
  assert.match(r.problem, /te weinig/);
  const ok = buildPool([tr('a'), tr('b'), tr('c')], 2, lcg(1));
  assert.equal(ok.problem, null);
  assert.equal(ok.pool.size(), 3);
});
