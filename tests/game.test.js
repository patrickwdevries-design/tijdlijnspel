import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, viewModel } from '../src/game.js';
import { createPool } from '../src/pool.js';
import { lcg } from './helpers.js';

const tr = (n) => ({ uri: `u${n}`, title: `Titel${n}`, artists: [`Artiest${n}`], durationMs: 200000, isrc: null, spotifyYear: 1980 + n });
const newGame = (count = 3, players = 1) => createGame({ pool: createPool(Array.from({ length: count }, (_, i) => tr(i)), lcg(3)), players });

test('happy path through all states', () => {
  const g = newGame(3, 1);
  assert.equal(g.state, 'startcards');
  assert.equal(g.startCards().length, 1);
  g.next(); assert.equal(g.state, 'waitFaceDown');
  g.faceDown(); assert.equal(g.state, 'playing');
  g.pickedUp(); assert.equal(g.state, 'paused');
  g.reveal({ year: 1981, certain: true }); assert.equal(g.state, 'revealed');
  g.next(); assert.equal(g.state, 'waitFaceDown');
  g.stop(); assert.equal(g.state, 'ended');
});

test('replay keeps the same track', () => {
  const g = newGame(3, 1);
  g.next(); g.faceDown(); g.pickedUp();
  const uri = g.current().uri;
  g.replay(); assert.equal(g.state, 'waitFaceDown');
  assert.equal(g.current().uri, uri);
});

test('view model never leaks the current track before reveal', () => {
  const g = newGame(4, 1);
  const cardTitles = g.startCards().map((t) => t.title);
  const check = () => {
    const t = g.current();
    if (!t) return;
    const s = JSON.stringify(viewModel(g));
    assert.ok(!s.includes(t.title), `title leaked in ${g.state}`);
    assert.ok(!s.includes(t.artists[0]), `artist leaked in ${g.state}`);
  };
  g.next(); check(); g.faceDown(); check(); g.pickedUp(); check();
  g.reveal({ year: 1, certain: false });
  assert.equal(viewModel(g).answer.title, g.current().title);
  assert.ok(cardTitles.length === 1);
});

test('buttons per state', () => {
  const g = newGame(3, 1);
  g.next(); g.faceDown(); g.pickedUp();
  assert.deepEqual(viewModel(g).buttons, ['Onthul', 'Nog eens luisteren']);
  g.reveal({ year: 1981, certain: true });
  assert.deepEqual(viewModel(g).buttons, ['Volgend nummer']);
});

test('startcards view includes card answers', () => {
  const g = createGame({ pool: createPool([tr(1), tr(2), tr(3)], lcg(1)), players: 2 });
  g.setStartCardYears([{ year: 1981, certain: true }, { year: 1982, certain: false }]);
  const vm = viewModel(g);
  assert.equal(vm.startCards.length, 2);
  assert.equal(vm.startCards[0].year, 1981);
  assert.equal(vm.startCards[1].certain, false);
});

test('next after last reveal ends the game', () => {
  const g = newGame(2, 1); // 1 start card + 1 track
  g.next(); g.faceDown(); g.pickedUp(); g.reveal({ year: 1, certain: true });
  g.next(); assert.equal(g.state, 'ended');
});
