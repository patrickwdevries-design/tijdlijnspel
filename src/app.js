import * as auth from './auth.js';
import { createSpotify, parsePlaylistLink, SpotifyError } from './spotify.js';
import { buildPool } from './pool.js';
import { createGame, viewModel } from './game.js';
import { createYearResolver } from './years.js';
import { createPlayback, noDeviceMessage } from './playback.js';
import { createFaceDownWatcher, requestMotionPermission } from './facedown.js';
import { createDemo } from './demo.js';

const $ = (id) => document.getElementById(id);
const PARAMS = new URLSearchParams(location.search);
const DEMO = PARAMS.has('demo');

const settings = { fragmentMs: 30000, startMode: 'random', players: 2 };
let spotify, resolver;
let game = null;
let deviceId = null;
let motionOk = false;
let playback = null;
let yearPromise = null;
let wakeLock = null;
let demo = null;

const watcher = createFaceDownWatcher({
  onDown: () => playback?.start(),
  onUp: () => playback?.stop(),
});

// ---------- rendering ----------

const SCREENS = ['login', 'setup', 'loading', 'startcards', 'waitFaceDown', 'playing', 'paused', 'revealed', 'ended'];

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
      li.querySelector('.year').textContent = (c.certain ? '' : '≈') + (c.year ?? '?');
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
    $('label-year').textContent = (a.certain ? '' : '≈') + (a.year ?? '?');
    $('answer-artist').textContent = a.artists.join(', ');
    $('answer-title').textContent = a.title;
    $('answer-uncertain').hidden = a.certain;
    confetti();
  }
  show(vm.screen);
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
    let devices = [];
    try { devices = await spotify.devices(); } catch { /* ignore */ }
    banner(noDeviceMessage(devices.length), devices);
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
  const link = parsePlaylistLink($('playlist-link').value);
  const id = link || $('playlist').value;
  if (!id) { banner('Kies een afspeellijst of plak een link.'); return; }
  settings.players = Number($('players').value);
  settings.fragmentMs = Number($('fragment').value) * 1000;
  settings.startMode = document.querySelector('input[name=start]:checked').value;

  motionOk = DEMO ? PARAMS.has('motion') : await requestMotionPermission();
  await keepAwake();

  show('loading');
  $('loading-text').textContent = 'Afspeellijst laden…';
  let tracks;
  try {
    tracks = await spotify.playlistTracks(id);
    const name = link ? await spotify.playlistName(id).catch(() => '') : $('playlist').selectedOptions[0]?.textContent;
    $('label-top').textContent = (name || 'Tijdlijnspel').slice(0, 22);
  } catch (e) {
    if (e?.message === 'not logged in') { loggedOut(); return; }
    show('setup');
    banner(e.status === 404 || e.status === 403
      ? 'Deze afspeellijst kan niet worden geopend. Lijsten die Spotify zelf maakt werken niet; kopieer hem naar een eigen lijst.'
      : 'De afspeellijst laden lukte niet. Probeer het opnieuw.');
    return;
  }
  const { pool, problem } = buildPool(tracks, settings.players);
  if (problem) { show('setup'); banner(problem); return; }

  game = createGame({ pool, players: settings.players });
  playback = createPlayback({
    game, spotify, settings, render,
    onError: (e) => { handlePlaybackError(e); },
    getDeviceId: () => deviceId,
  });
  $('loading-text').textContent = 'Jaartallen opzoeken…';
  const years = [];
  for (const card of game.startCards()) years.push(await resolver.resolve(card));
  game.setStartCardYears(years);
  render();
}

function next() {
  yearPromise = null;
  watcher.reset();
  playback.next();
  if (game.state === 'waitFaceDown') yearPromise = resolver.resolve(game.current());
  render();
}

async function reveal() {
  $('screen-paused').querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const y = await (yearPromise ?? resolver.resolve(game.current()));
  $('screen-paused').querySelectorAll('button').forEach((b) => { b.disabled = false; });
  game.reveal(y);
  render();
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
  if (document.visibilityState === 'visible' && game && game.state !== 'ended') keepAwake();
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

async function loadPlaylists() {
  const sel = $('playlist');
  try {
    const lists = await spotify.myPlaylists();
    sel.replaceChildren(new Option(lists.length ? 'Kies een lijst' : 'Geen lijsten gevonden', ''),
      ...lists.map((p) => new Option(p.name, p.id)));
  } catch {
    sel.replaceChildren(new Option('Lijsten laden lukte niet: plak een link', ''));
  }
}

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
  $('btn-again').onclick = () => { game = null; show('setup'); };
  $('btn-stop').onclick = endGame;
  $('banner-close').onclick = hideBanner;
  $('players-min').onclick = () => setPlayers(Number($('players').value) - 1);
  $('players-plus').onclick = () => setPlayers(Number($('players').value) + 1);
  $('btn-play-manual').onclick = () => playback?.start();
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
    resolver = demo.resolver;
    await loadPlaylists();
    show('setup');
    return;
  }
  resolver = createYearResolver();
  spotify = createSpotify({ getToken: auth.getAccessToken, refresh: auth.refresh });
  try { await auth.handleRedirect(); } catch { banner('Inloggen lukte niet. Probeer het opnieuw.'); }
  if (!auth.isLoggedIn()) { $('client-box').hidden = !!auth.clientId(); show('login'); return; }
  show('setup');
  loadPlaylists();
}

boot();
