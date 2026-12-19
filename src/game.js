import { pickStartCards } from './pool.js';

/** Pure game state machine. The app performs side effects (Spotify, timers). */
export function createGame({ pool, players }) {
  const cards = pickStartCards(pool, players);
  let cardYears = cards.map((t) => ({ year: t.spotifyYear, certain: false }));
  let current = null;
  let answer = null;
  const g = {
    state: 'startcards',
    startCards: () => cards,
    current: () => current,
    answer: () => answer,
    cardYears: () => cardYears,
    setStartCardYears(years) { cardYears = years; },
    next() {
      if (g.state !== 'startcards' && g.state !== 'revealed') return;
      current = pool.draw();
      answer = null;
      g.state = current ? 'waitFaceDown' : 'ended';
    },
    faceDown() { if (g.state === 'waitFaceDown') g.state = 'playing'; },
    pickedUp() { if (g.state === 'playing') g.state = 'paused'; },
    replay() { if (g.state === 'paused') g.state = 'waitFaceDown'; },
    reveal(yearInfo) {
      if (g.state !== 'paused') return;
      answer = yearInfo;
      g.state = 'revealed';
    },
    stop() { g.state = 'ended'; },
    remaining: () => pool.size(),
  };
  return g;
}

const BUTTONS = {
  startcards: ['Volgend nummer'],
  waitFaceDown: [],
  playing: [],
  paused: ['Onthul', 'Nog eens luisteren'],
  revealed: ['Volgend nummer'],
  ended: [],
};

/** What the UI may show. Track details appear only for start cards and after reveal. */
export function viewModel(g) {
  const vm = { screen: g.state, buttons: BUTTONS[g.state], remaining: g.remaining() };
  if (g.state === 'startcards') {
    vm.startCards = g.startCards().map((t, i) => ({
      year: g.cardYears()[i]?.year ?? null,
      certain: g.cardYears()[i]?.certain ?? false,
      title: t.title,
      artists: t.artists,
    }));
  }
  if (g.state === 'revealed') {
    const t = g.current();
    vm.answer = { year: g.answer()?.year ?? null, certain: !!g.answer()?.certain, title: t.title, artists: t.artists };
  }
  return vm;
}
