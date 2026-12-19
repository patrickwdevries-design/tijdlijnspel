import { chooseStartMs } from './fragment.js';

export function noDeviceMessage(deviceCount) {
  return deviceCount
    ? 'Spotify speelt nergens af. Open Spotify even en kom terug, of kies hieronder waar de muziek moet klinken:'
    : 'Spotify speelt nergens af. Open Spotify even en kom terug, en probeer het dan opnieuw.';
}

/**
 * Drives one round of playback on top of the pure game state machine.
 * Guards against late Spotify responses: a play that returns after the round
 * moved on is paused right away.
 */
export function createPlayback({
  game, spotify, settings, render, onError,
  rng = Math.random,
  setTimeoutFn = (f, ms) => setTimeout(f, ms),
  clearTimeoutFn = (i) => clearTimeout(i),
  getDeviceId = () => null,
}) {
  let seq = 0;          // increases whenever a pending play becomes stale
  let pending = false;  // a play request is in flight
  let timer = null;
  let startMs = 0;

  const clearTimer = () => { if (timer !== null) clearTimeoutFn(timer); timer = null; };
  const safePause = () => spotify.pause().catch(() => spotify.pause().catch(() => {}));

  async function start() {
    if (game.state !== 'waitFaceDown') return;
    const t = game.current();
    game.faceDown();
    render();
    const mine = ++seq;
    pending = true;
    try {
      await spotify.play(t.uri, startMs, getDeviceId());
    } catch (e) {
      pending = false;
      if (mine !== seq) return;
      game.pickedUp(); game.replay();  // back to waiting; the phone must be lifted first
      render();
      onError(e);
      return;
    }
    pending = false;
    if (mine !== seq || game.state !== 'playing') { safePause(); return; }
    clearTimer();
    timer = setTimeoutFn(stop, settings.fragmentMs);
  }

  function stop() {
    clearTimer();
    if (game.state !== 'playing') return;
    game.pickedUp();
    render();
    if (pending) seq++;   // the late play will pause itself
    else safePause();
  }

  return {
    start,
    stop,
    /** Draw the next track and fix its fragment start. */
    next() {
      clearTimer();
      game.next();
      const t = game.current();
      if (game.state === 'waitFaceDown' && t) startMs = chooseStartMs(t.durationMs, settings.startMode, settings.fragmentMs, rng);
    },
    replay() { game.replay(); },
    end() {
      clearTimer();
      const wasPlaying = game.state === 'playing';
      if (pending) seq++;
      else if (wasPlaying) safePause();
      game.stop();
    },
  };
}
