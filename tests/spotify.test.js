import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpotify, parsePlaylistLink, SpotifyError } from '../src/spotify.js';

test('parsePlaylistLink handles urls, uris and junk', () => {
  assert.equal(parsePlaylistLink('https://open.spotify.com/playlist/37i9dQZF1DX?si=abc'), '37i9dQZF1DX');
  assert.equal(parsePlaylistLink('https://open.spotify.com/intl-nl/playlist/AbC123'), 'AbC123');
  assert.equal(parsePlaylistLink('spotify:playlist:XYZ'), 'XYZ');
  assert.equal(parsePlaylistLink('hallo'), null);
});

const res = (status, body) => Promise.resolve({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body ?? '') });

test('401 triggers one refresh and a retry', async () => {
  let refreshed = 0; const auths = [];
  const replies = [res(401, {}), res(200, { items: [], next: null })];
  const sp = createSpotify({
    getToken: async () => (refreshed ? 'new' : 'old'),
    refresh: async () => { refreshed++; return 'new'; },
    fetchFn: (url, opt) => { auths.push(opt.headers.Authorization); return replies.shift(); },
  });
  await sp.myPlaylists();
  assert.equal(refreshed, 1);
  assert.deepEqual(auths, ['Bearer old', 'Bearer new']);
});

test('NO_ACTIVE_DEVICE is surfaced as a SpotifyError code', async () => {
  const sp = createSpotify({ getToken: async () => 't', refresh: async () => 't',
    fetchFn: () => res(404, { error: { status: 404, message: 'Player command failed: No active device found', reason: 'NO_ACTIVE_DEVICE' } }) });
  await assert.rejects(sp.play('spotify:track:a', 1000), (e) => e instanceof SpotifyError && e.code === 'NO_ACTIVE_DEVICE');
});

test('PREMIUM_REQUIRED is surfaced', async () => {
  const sp = createSpotify({ getToken: async () => 't', refresh: async () => 't',
    fetchFn: () => res(403, { error: { status: 403, reason: 'PREMIUM_REQUIRED' } }) });
  await assert.rejects(sp.pause(), (e) => e.code === 'PREMIUM_REQUIRED');
});

test('play sends uri, position and device id', async () => {
  let call;
  const sp = createSpotify({ getToken: async () => 't', refresh: async () => 't',
    fetchFn: (url, opt) => { call = { url, opt }; return res(204); } });
  await sp.play('spotify:track:a', 42000, 'dev1');
  assert.equal(call.opt.method, 'PUT');
  assert.match(call.url, /\/v1\/me\/player\/play\?device_id=dev1$/);
  assert.deepEqual(JSON.parse(call.opt.body), { uris: ['spotify:track:a'], position_ms: 42000 });
});

test('playlistTracks follows pages via /items and maps tracks', async () => {
  const item = (uri) => ({ item: { type: 'track', uri, name: uri, artists: [{ name: 'A' }], duration_ms: 1000, external_ids: {}, album: { release_date: '1990' } } });
  const urls = [];
  const pages = [
    res(200, { items: [item('a'), { item: null }], next: 'https://api.spotify.com/v1/playlists/P/items?offset=100&limit=100' }),
    res(200, { items: [item('b')], next: null }),
  ];
  const sp = createSpotify({ getToken: async () => 't', refresh: async () => 't', fetchFn: (url) => { urls.push(url); return pages.shift(); } });
  const tracks = await sp.playlistTracks('P');
  assert.deepEqual(tracks.map((t) => t.uri), ['a', 'b']);
  assert.match(urls[0], /\/v1\/playlists\/P\/items\?/);
});

test('playlistTracks asks for market=from_token so unavailable tracks are marked', async () => {
  const urls = [];
  const sp = createSpotify({ getToken: async () => 't', refresh: async () => 't', fetchFn: (url) => { urls.push(url); return res(200, { items: [], next: null }); } });
  await sp.playlistTracks('P');
  assert.match(urls[0], /market=from_token/);
});
