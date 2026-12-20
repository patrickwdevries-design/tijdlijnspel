import * as auth from './auth.js';
import { createSpotify, parsePlaylistLink, SpotifyError } from './spotify.js';
import { buildPool } from './pool.js';
import { createGame, viewModel } from './game.js';
import { createPlayback, noDeviceMessage } from './playback.js';
import { matchTracks } from './match.js';
import { chooseDevice } from './devices.js';
import { DEFAULT_PLAYLIST, TOP2000_DATA } from './config.js';
import { playlistLoadMessage, matchProblem } from './messages.js';
import { createFaceDownWatcher, requestMotionPermission } from './facedown.js';
import { createDemo } from './demo.js';

const $ = (id) => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);
const DEMO = PARAMS.has('demo');

const settings = { fragmentMs: 30000, startMode: 'random', players: 2 };
const DEVICE_KEY = 'tijdlijnspel.device';
const PLAYLIST_KEY = 'tijdlijnspel.playlist';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ignore */ } },
};

let spotify;
let game = null;
let deviceId = store.get(DEVICE_KEY);
let needDevice = false;
let motionOk = false;
let playback = null;
let wakeLock = null;
let demo = null;

const watcher = createFaceDownWatcher({
  onDown: () => { if (!needDevice) playback?.start(); },
  onUp: () => playback?.stop(),
});

// ---------- rendering ----------

const SCREENS = ['login', 'setup', 'loading', 'nodevice', 'startcards', 'waitFaceDown', 'playing', 'paused', 'revealed', 'ended'];

function show(name) {
  for (const s of SCREENS) $(`screen-${s}`).hidden = s !== name;
  document.body.classList.toggle('compact', name === 'setup' || name === 'login' || name === 'startcards');
  document.body.classList.toggle('spinning', name === 'playing');
  document.body.classList.toggle('revealed', name === 'revealed');
  const inGame = game && name !== 'setup' && name !== 'login' && name !== 'ended';
  $('btn-stop').hidden = !inGame;
  $('remaining').hidden = !inGame;
  document.title = 'Tijdlijnspel';
}

function render() {
  if (!game) return;
  const vm = viewModel(game);
  $('remaining').textContent = `Nog ${vm.remaining} nummers`;
  $('label-year').textContent = '';
  if (vm.screen === 'startcards') {
    $('cards').replaceChildren(...vm.startCards.map((c, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="who"></span><span class="year"></span><span class="t"></span><span class="a"></span>`;
      li.querySelector('.who').textContent = `Speler of groep ${i + 1}`;
      li.querySelector('.year').textContent = String(c.year);
      li.querySelector('.t').textContent = c.title;
      li.querySelector('.a').textContent = c.artists.join(', ');
      return li;
    }));
  }
  if (vm.screen === 'waitFaceDown') {
    $('facedown-text').textContent = motionOk ? 'Leg de telefoon op de kop.' : 'Klaar om te luisteren?';
    // Always offer a way forward, in case face-down isn't detected (soft couch, odd angle).
    const manual = $('btn-play-manual');
    manual.className = motionOk ? 'link' : 'primary';
    manual.textContent = motionOk ? 'Lukt het niet? Speel fragment' : 'Speel fragment';
  }
  if (vm.screen === 'playing') {
    const stopBtn = $('btn-stop-manual');
    stopBtn.className = motionOk ? 'link' : 'secondary';
  }
  if (vm.screen === 'revealed') {
    const a = vm.answer;
    $('label-year').textContent = String(a.year);
    $('answer-artist').textContent = a.artists.join(', ');
    $('answer-title').textContent = a.title;
    confetti();
  }
  show(vm.screen === 'waitFaceDown' && needDevice ? 'nodevice' : vm.screen);
}

function banner(text, devices = []) {
  $('banner-text').textContent = text;
  $('banner-devices').replaceChildren(...devices.map((d) => {
    const b = document.createElement('button');
    b.textContent = d.name;
    b.onclick = () => { deviceId = d.id; hideBanner(); };
    return b;
  }));
  $('banner').hidden = false;
}
function hideBanner() { $('banner').hidden = true; }

// ---------- playback ----------

async function handlePlaybackError(e) {
  if (e instanceof SpotifyError && e.code === 'NO_ACTIVE_DEVICE') {
    deviceId = null;
    await askDevice();
  } else if (e instanceof SpotifyError && e.code === 'PREMIUM_REQUIRED') {
    banner('Voor dit spel is Spotify Premium nodig.');
  } else if (e?.message === 'not logged in') {
    loggedOut();
  } else {
    banner('Afspelen lukte niet. Controleer de verbinding en probeer het opnieuw.');
  }
}

// ---------- game flow ----------

async function beginGame() {
  hideBanner();
  needDevice = false;
  settings.players = Number($('players').value);
  settings.fragmentMs = Number($('fragment').value) * 1000;
  settings.startMode = document.querySelector('input[name=start]:checked').value;
  const linkText = $('playlist-link').value.trim();
  if (linkText && !parsePlaylistLink(linkText)) { banner('Dat is geen geldige Spotify-link naar een afspeellijst.'); return; }
  store.set(PLAYLIST_KEY, parsePlaylistLink(linkText));
  const playlistId = store.get(PLAYLIST_KEY) || DEFAULT_PLAYLIST;

  motionOk = DEMO ? PARAMS.has('motion') : await requestMotionPermission();
  await keepAwake();

  show('loading');
  $('loading-text').textContent = 'Top 2000 laden…';
  let tracks, rows;
  try {
    rows = await (await fetch(TOP2000_DATA)).json();
  } catch {
    show('setup'); banner('De Top 2000-lijst kon niet worden geladen. Controleer de verbinding.'); return;
  }
  try {
    tracks = await spotify.playlistTracks(playlistId);
  } catch (e) {
    if (e?.message === 'not logged in') { loggedOut(); return; }
    show('setup');
    banner(playlistLoadMessage(e));
    return;
  }
  const { matched } = matchTracks(tracks, rows);
  const mismatch = DEMO ? null : matchProblem(matched.length);
  if (mismatch) { show('setup'); banner(mismatch); return; }
  $('label-top').textContent = 'Top 2000';
  $('loading-text').textContent = `${matched.length} van de 2000 nummers doen mee`;
  const { pool, problem } = buildPool(matched, settings.players);
  if (problem) { show('setup'); banner(problem); return; }

  game = createGame({ pool, players: settings.players });
  game.setStartCardYears(game.startCards().map((c) => ({ year: c.year, certain: true })));
  playback = createPlayback({
    game, spotify, settings, render,
    onError: (e) => { handlePlaybackError(e); },
    getDeviceId: () => deviceId,
  });
  await new Promise((r) => setTimeout(r, 1500));
  render();
}

async function next() {
  watcher.reset();
  playback.next();
  if (game.state === 'waitFaceDown' && !deviceId) await askDevice();
  render();
}

function reveal() {
  game.reveal({ year: game.current().year, certain: true });
  render();
}

// ---------- where the music plays ----------

/** Pick a device; if there's no clear choice, show the "Waar klinkt de muziek?" screen. */
async function askDevice() {
  let devices = [];
  try { devices = await spotify.devices(); } catch { /* ignore */ }
  const pick = chooseDevice(devices, deviceId || store.get(DEVICE_KEY));
  if (!pick.ask) { useDevice(pick.id); render(); return; }
  needDevice = true;
  $('nodevice-text').textContent = noDeviceMessage(devices.filter((d) => !d.is_restricted).length);
  $('nodevice-list').replaceChildren(...devices.filter((d) => !d.is_restricted).map((d) => {
    const b = document.createElement('button');
    b.textContent = d.name;
    b.onclick = () => { useDevice(d.id); render(); };
    return b;
  }));
  render();
}

function useDevice(id) {
  deviceId = id;
  needDevice = false;
  store.set(DEVICE_KEY, id);
}

async function refreshDeviceSelect() {
  const sel = $('device');
  let devices = [];
  try { devices = await spotify.devices(); } catch { /* ignore */ }
  const usable = devices.filter((d) => !d.is_restricted);
  const pick = chooseDevice(usable, store.get(DEVICE_KEY));
  sel.replaceChildren(
    new Option(usable.length ? 'Kies een apparaat' : 'Geen apparaat gevonden: open Spotify', ''),
    ...usable.map((d) => new Option(d.is_active ? `${d.name} (speelt nu)` : d.name, d.id)),
  );
  sel.value = pick.id ?? '';
  if (pick.id) useDevice(pick.id);
  else deviceId = null;   // a remembered device that is gone: ask at the first song
}

function replay() {
  watcher.reset();
  playback.replay();
  render();
}

function endGame() {
  playback?.end();
  watcher.reset();
  render();
}

function loggedOut() {
  auth.logout();
  game = null; playback = null;
  $('client-box').hidden = !!auth.clientId();
  show('login');
  banner('Je bent uitgelogd bij Spotify. Log opnieuw in.');
}

// ---------- device helpers ----------

async function keepAwake() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (game && game.state !== 'ended') keepAwake();
  if (needDevice) askDevice();   // back from the Spotify app: check again
});
window.addEventListener('deviceorientation', (e) => { if (motionOk) watcher.feed({ beta: e.beta }); });

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('confetti'); const ctx = c.getContext('2d');
  const dpr = devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const colors = ['#e8b84a', '#f5e6c4', '#b8232f', '#ffd97a'];
  const bits = Array.from({ length: 90 }, () => ({
    x: innerWidth / 2 + (Math.random() - .5) * 80, y: innerHeight * .35,
    vx: (Math.random() - .5) * 9, vy: -Math.random() * 11 - 3,
    r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
    w: 6 + Math.random() * 6, h: 3 + Math.random() * 4, col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  (function frame(now) {
    const dt = Math.min(2, (now - (frame.last || now)) / 16); frame.last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += .32 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.col;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
    if (now - t0 < 2200) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(t0);
}

// ---------- setup screen ----------

function setPlayers(n) {
  const v = Math.max(1, Math.min(10, n));
  $('players').value = String(v);
  $('players-out').textContent = String(v);
}

function wire() {
  $('btn-login').onclick = () => {
    const box = $('client-box');
    if (!auth.clientId()) {
      if (box.hidden) { box.hidden = false; $('client-id').focus(); return; }
      const v = $('client-id').value.trim();
      if (!v) { banner('Vul eerst je Spotify Client ID in.'); return; }
      auth.setClientId(v);
    }
    auth.login();
  };
  $('btn-logout').onclick = () => { auth.logout(); show('login'); };
  $('btn-start').onclick = beginGame;
  $('btn-again').onclick = () => { game = null; show('setup'); refreshDeviceSelect(); };
  $('btn-devices').onclick = refreshDeviceSelect;
  $('device').onchange = () => { if ($('device').value) useDevice($('device').value); };
  $('btn-recheck').onclick = () => askDevice();
  $('playlist-link').value = store.get(PLAYLIST_KEY) ? `https://open.spotify.com/playlist/${store.get(PLAYLIST_KEY)}` : '';
  $('btn-stop').onclick = endGame;
  $('banner-close').onclick = hideBanner;
  $('players-min').onclick = () => setPlayers(Number($('players').value) - 1);
  $('players-plus').onclick = () => setPlayers(Number($('players').value) + 1);
  $('btn-play-manual').onclick = () => { if (!needDevice) playback?.start(); };
  $('btn-stop-manual').onclick = () => playback?.stop();
  document.querySelectorAll('[data-action]').forEach((b) => {
    const a = b.dataset.action;
    b.onclick = () => (a === 'next' ? next() : a === 'reveal' ? reveal() : replay());
  });
}

async function boot() {
  wire();
  if (DEMO) {
    demo = createDemo();
    spotify = demo.spotify;
    show('setup');
    refreshDeviceSelect();
    return;
  }
  spotify = createSpotify({ getToken: auth.getAccessToken, refresh: auth.refresh });
  try { await auth.handleRedirect(); } catch { banner('Inloggen lukte niet. Probeer het opnieuw.'); }
  if (!auth.isLoggedIn()) { $('client-box').hidden = !!auth.clientId(); show('login'); return; }
  show('setup');
  refreshDeviceSelect();
}

boot();
