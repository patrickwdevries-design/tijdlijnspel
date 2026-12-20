import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playlistLoadMessage, matchProblem } from '../src/messages.js';
import { SpotifyError } from '../src/spotify.js';

test('a missing playlist points to Instellingen', () => {
  assert.match(playlistLoadMessage(new SpotifyError('HTTP', 404)), /Instellingen/);
  assert.match(playlistLoadMessage(new SpotifyError('HTTP', 400)), /Instellingen/);
});

test('network and server trouble asks to check the connection, not to change the link', () => {
  for (const e of [new TypeError('Failed to fetch'), new SpotifyError('HTTP', 503), new SpotifyError('HTTP', 429)]) {
    const m = playlistLoadMessage(e);
    assert.match(m, /verbinding/);
    assert.doesNotMatch(m, /Instellingen/);
  }
});

test('a playlist that hardly matches the Top 2000 says so', () => {
  assert.match(matchProblem(0), /past niet bij de Top 2000/);
  assert.match(matchProblem(99), /Instellingen/);
  assert.equal(matchProblem(1500), null);
});
