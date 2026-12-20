# Spotify-tijdlijnspel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static web page (iPhone Safari, home-screen capable) that acts as DJ + answer book for a Hitster-style timeline game on any Spotify playlist.

**Architecture:** Plain ES modules, no build step. Pure logic modules (pool, fragment, years, facedown, game state) are unit-tested with Node's built-in test runner; thin I/O modules (auth, spotify, app/UI) wrap browser APIs and are verified manually on device. Spotify playback via Web API + Spotify Connect; years via MusicBrainz.

**Tech Stack:** HTML/CSS/vanilla JS (ES2022 modules), `node --test` (Node 22) for tests, Spotify Web API (PKCE), MusicBrainz WS/2 JSON, DeviceOrientationEvent, Screen Wake Lock API, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-19-spotify-tijdlijnspel-design.md`

## Global Constraints

- All UI copy in Dutch; button labels exactly: "Volgend nummer", "Leg de telefoon op de kop.", "Onthul", "Nog eens luisteren", "Start spel", "Stop", "Speel fragment".
- No track info (title, artist, year, album, URI-derived names) in DOM, `document.title`, `title` attributes or console before "Onthul".
- No server, no build step; must run from GitHub Pages over https.
- Players/groups: 1–10. Fragment length default 30 s. Random start between 20% and 60% of duration (fragment must also end before track end).
- MusicBrainz: max 1 request per second; fallback year shown with "≈".
- Face-down settle delay ≈ 0.5 s; picking up pauses playback.
- Each track at most once per game; start cards are removed from the pool.
- Theme: festive music-classics (vinyl, gold/deep red on dark), not Firda branding; year is the largest element on reveal.

## Review Focus

1. Playlist contains local files, unavailable tracks, `null` items or podcast episodes → silently excluded from the pool (test in Task 2).
2. Playlist with fewer playable tracks than players + 1 → clear Dutch message, game does not start (test in Task 2).
3. Spotify returns 404 `NO_ACTIVE_DEVICE` → message "Open Spotify even en kom terug" plus device picker, no crash (test in Task 6).
4. Access token expires mid-game (401) → one silent refresh and retry (test in Task 5).
5. MusicBrainz times out / 503 / network error → Spotify year with "≈" within 5 s, reveal never hangs (test in Task 3).

---

## File Structure

```
index.html            – single page, all screens as <section>s
styles.css            – festive theme
manifest.webmanifest  – home-screen app
src/config.js         – CLIENT_ID, REDIRECT_URI, SCOPES
src/pool.js           – playable filter, shuffled pool, start cards
src/fragment.js       – fragment start position
src/years.js          – MusicBrainz year resolution
src/facedown.js       – orientation → face-down events
src/game.js           – pure game state machine + view model
src/auth.js           – PKCE login, token refresh
src/spotify.js        – Web API wrapper
src/app.js            – UI wiring, wake lock, timers
tests/*.test.js
README.md             – Dutch setup guide (Spotify dev app, GitHub Pages)
```

**Shared type** (JSDoc, defined in `src/pool.js`):
`Track = { uri: string, title: string, artists: string[], durationMs: number, isrc: string|null, spotifyYear: number|null }`

---

### Task 1: Project skeleton + test runner

**Files:** Create `package.json` (`"type":"module"`, script `"test": "node --test tests/"`), `.gitignore`, `tests/smoke.test.js`

- [ ] **Step 1:** `tests/smoke.test.js` asserts `1 + 1 === 2` with `node:test` + `node:assert/strict`.
- [ ] **Step 2:** Run `npm test` → PASS (1 test).
- [ ] **Step 3:** Commit `chore: skeleton`.

### Task 2: Track pool

**Files:** Create `src/pool.js`, `tests/pool.test.js`

**Interfaces — Produces:**
- `toTrack(item: object): Track|null` — maps a Spotify playlist item (`item.track` or `item.item`) to Track; returns `null` for `is_local`, `is_playable === false`, `type !== 'track'`, missing track.
- `createPool(tracks: Track[], rng = Math.random): { draw(): Track|null, size(): number }` — Fisher–Yates shuffle once, dedupe by `uri`.
- `pickStartCards(pool, n: number): Track[]`
- `checkEnough(playableCount: number, players: number): string|null` — returns Dutch error message or null.

- [ ] **Step 1: Write failing tests**
  - `toTrack` returns null for `{track:{is_local:true}}`, `{track:null}`, `{track:{type:'episode'}}`, `{track:{type:'track', is_playable:false, ...}}`.
  - `toTrack` maps a valid item: `spotifyYear` from `album.release_date` `"1975-10-31"` → `1975`; `isrc` from `external_ids.isrc`; artists = names.
  - `createPool` with duplicate URIs → `size()` counts unique; drawing all returns each uri once then `null`.
  - `pickStartCards(pool, 3)` returns 3 tracks and `pool.size()` drops by 3.
  - `checkEnough(3, 3)` → message containing `"te weinig"`; `checkEnough(4, 3)` → `null`.
- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement in `src/pool.js`. Seedable rng in tests via a simple LCG helper.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: track pool`.

### Task 3: Year resolution (MusicBrainz)

**Files:** Create `src/years.js`, `tests/years.test.js`

**Interfaces — Produces:**
- `cleanTitle(title: string): string` — strips remaster/live/version suffixes.
- `earliestYear(recordings: {"first-release-date"?: string, score?: number}[], minScore = 90): number|null`
- `createYearResolver({ fetchFn = fetch, now = Date.now, sleep, timeoutMs = 5000 }): { resolve(track: Track): Promise<{year: number|null, certain: boolean}> }` — internal queue enforcing ≥1000 ms between requests.

Algorithm for `resolve`:
1. If `track.isrc`: GET `https://musicbrainz.org/ws/2/isrc/{isrc}?fmt=json` → `earliestYear(recordings, 0)`.
2. Else/none: GET `https://musicbrainz.org/ws/2/recording?fmt=json&limit=25&query=` + encoded `recording:"<cleanTitle>" AND artist:"<artists[0]>"` → `earliestYear(recordings, 90)`, skipping recordings whose `disambiguation` contains `live` or `cover` (case-insensitive).
3. Found → `{year, certain:true}`; otherwise (incl. timeout/HTTP error) → `{year: track.spotifyYear, certain:false}`.
4. Cache results per `uri`.

- [ ] **Step 1: Write failing tests**
  - `cleanTitle("Bohemian Rhapsody - Remastered 2011")` → `"Bohemian Rhapsody"`; `"Hotel California - 2013 Remaster"` → `"Hotel California"`; `"Africa (Live)"` → `"Africa"`; `"Hallelujah"` unchanged.
  - `earliestYear([{ "first-release-date":"1985-03-01"},{ "first-release-date":"1975"}])` → `1975`; ignores empty dates; returns null on `[]`.
  - Resolver with fake `fetchFn` returning ISRC recordings → `{year:1975, certain:true}`.
  - Fake fetch returning 503 → `{year: spotifyYear, certain:false}`.
  - Fake fetch that never resolves + `timeoutMs: 50` → resolves with `certain:false` (Review Focus 5).
  - Two consecutive resolves → second fetch call starts ≥1000 ms after the first (fake `now`/`sleep`).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement; timeout via `AbortController` + `Promise.race`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: MusicBrainz year resolver`.

### Task 4: Fragment start + face-down detection

**Files:** Create `src/fragment.js`, `src/facedown.js`, `tests/fragment.test.js`, `tests/facedown.test.js`

**Interfaces — Produces:**
- `chooseStartMs(durationMs: number, mode: 'begin'|'random', fragmentMs: number, rng = Math.random): number` — `begin` → 0; `random` → uniform in [20%, 60%] of duration, clamped so `start + fragmentMs <= durationMs` (min 0).
- `isFaceDown({beta}: {beta: number|null}): boolean` — `Math.abs(beta) > 150`.
- `createFaceDownWatcher({ onDown, onUp, settleMs = 500, setTimeoutFn, clearTimeoutFn }): { feed(event: {beta:number|null}): void, reset(): void }` — `onDown` fires once after face-down held `settleMs`; `onUp` fires once when leaving face-down after `onDown` fired.
- `requestMotionPermission(): Promise<boolean>` — calls `DeviceOrientationEvent.requestPermission()` if present; returns false if denied or API missing (UI then shows "Speel fragment").

- [ ] **Step 1: Write failing tests**
  - `chooseStartMs(200000,'begin',30000)` → 0; with rng 0 → 40000, rng 1 → 120000; `chooseStartMs(40000,'random',30000, ()=>1)` → 10000 (clamped).
  - `isFaceDown({beta:178})` true, `{beta:-170}` true, `{beta:10}` false, `{beta:null}` false.
  - Watcher with fake timers: face-down 300 ms then up → no `onDown`; face-down held 500 ms → `onDown` once; further face-down events → no repeat; then up → `onUp` once.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement both files.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: fragment start and face-down detection`.

### Task 5: Game state machine

**Files:** Create `src/game.js`, `tests/game.test.js`

**Interfaces — Consumes:** `createPool`, `pickStartCards` (Task 2).
**Produces:**
- `createGame({ pool, players: number }): Game` with `state` ∈ `'startcards'|'idle'|'waitFaceDown'|'playing'|'paused'|'revealed'|'ended'` and methods: `next()`, `faceDown()`, `pickedUp()`, `replay()`, `reveal(yearInfo)`, `stop()`, `current(): Track|null`, `startCards(): Track[]`.
- `viewModel(game): { screen: string, buttons: string[], answer?: {year, certain, title, artists} , startCards?: [...] }` — `answer` present **only** in `revealed`; startcards screen includes its cards' year/title/artists.

Transitions: `startcards --next--> waitFaceDown` (draws track; if pool empty → `ended`); `waitFaceDown --faceDown--> playing`; `playing --pickedUp--> paused`; `paused --replay--> waitFaceDown` (same track); `paused --reveal--> revealed`; `revealed --next--> waitFaceDown` (new track) or `ended`; any `--stop--> ended`. Also `playing --(fragment ends)--> paused` via `pickedUp()` call from app timer.

- [ ] **Step 1: Write failing tests**
  - Full happy path through all states with a 3-track pool and 1 player.
  - `replay()` keeps `current().uri` the same.
  - For every state except `revealed` and `startcards`, `JSON.stringify(viewModel(g))` contains neither the current track's title nor its artist (anti-leak).
  - `paused` buttons equal `["Onthul","Nog eens luisteren"]`; `revealed` buttons equal `["Volgend nummer"]`.
  - After last track revealed, `next()` → `ended`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement as plain object + switch.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: game state machine`.

### Task 6: Spotify auth + API wrapper

**Files:** Create `src/config.js`, `src/auth.js`, `src/spotify.js`, `tests/spotify.test.js`, `tests/auth.test.js`

**Interfaces — Produces:**
- `config.js`: `CLIENT_ID = ''` (filled by user), `REDIRECT_URI = location.origin + location.pathname`, `SCOPES = ['user-modify-playback-state','user-read-playback-state','playlist-read-private','playlist-read-collaborative']`.
- `auth.js`: `makeVerifier(): string`, `challengeFor(verifier): Promise<string>` (S256, base64url), `login()`, `handleRedirect(): Promise<boolean>`, `getAccessToken(): Promise<string>`, `refresh(): Promise<string>`; tokens in `localStorage` key `tijdlijnspel.tokens`.
- `spotify.js`: `createSpotify({ getToken, refresh, fetchFn = fetch })` returning `{ myPlaylists(), playlistTracks(id): Promise<Track[]>, play(uri, positionMs, deviceId?), pause(), devices() }`; `parsePlaylistLink(text): string|null`; errors thrown as `SpotifyError{ code: 'NO_ACTIVE_DEVICE'|'PREMIUM_REQUIRED'|'HTTP', status }`.
- Playlist items: page through 100 at a time following `next`. Use the current playlist-items endpoint per Spotify docs at build time (`/v1/playlists/{id}/items`, falling back to `/tracks` on 404); map via `toTrack`, drop nulls.

- [ ] **Step 1: Write failing tests**
  - `parsePlaylistLink("https://open.spotify.com/playlist/37i9dQZF1DX?si=abc")` → `"37i9dQZF1DX"`; `"spotify:playlist:XYZ"` → `"XYZ"`; `"hallo"` → null.
  - `challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")` → `"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"` (RFC 7636 vector).
  - Fake fetch: first call 401, refresh called once, retry succeeds (Review Focus 4).
  - Fake fetch: play → 404 with `{error:{reason:'NO_ACTIVE_DEVICE'}}` → rejects `SpotifyError` code `NO_ACTIVE_DEVICE` (Review Focus 3).
  - `playlistTracks` follows two pages and returns combined mapped tracks.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement; `play` = `PUT /v1/me/player/play[?device_id=]` body `{uris:[uri], position_ms}`; `pause` = `PUT /v1/me/player/pause`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: Spotify auth and API`.

### Task 7: UI, theme and wiring

**Files:** Create `index.html`, `styles.css`, `manifest.webmanifest`, `src/app.js`, `icon-192.png`, `icon-512.png` (simple vinyl icon, generated)

**Interfaces — Consumes:** everything above.

Screens: login → setup (playlist list + link field, players 1–10, fragment length, start mode, "Start spel") → startcards (one card per player: year big, artist – title; "Volgend nummer") → round screens per `viewModel` → ended.

Behaviour pinned by spec:
- "Start spel" tap calls `requestMotionPermission()` and acquires wake lock (re-acquire on `visibilitychange`). No permission/sensor → show "Speel fragment" instead of "Leg de telefoon op de kop.".
- On `playing`: `spotify.play(uri, chooseStartMs(...))`, start year resolve for the current track in parallel, timer `fragmentMs` → `pause()` + `game.pickedUp()`. On `onUp`: `pause()` + `game.pickedUp()`.
- `NO_ACTIVE_DEVICE` → banner "Open Spotify even en kom terug" + device list from `devices()`; chosen device id remembered for the session. `PREMIUM_REQUIRED` → banner explaining Premium is needed.
- Start-card years resolved sequentially via the resolver before showing the startcards screen, with a loading spinner ("Jaartallen opzoeken…").
- Reveal: year (largest element, prefixed "≈" if `!certain`), artist, title, confetti/glitter burst. Spinning vinyl during `playing`.
- `document.title` stays "Tijdlijnspel" always.

- [ ] **Step 1:** Build page; run `npx serve .` (or `python3 -m http.server`) and load in headless browser: login screen renders, no console errors.
- [ ] **Step 2:** Screenshot each screen with a mocked Spotify (query flag `?demo=1` that swaps in a fake spotify object with 5 tracks and a button to simulate face-down/up) and check theme + anti-leak visually.
- [ ] **Step 3:** `npm test` still PASS.
- [ ] **Step 4:** Commit `feat: UI and festive theme`.

### Task 8: README + deployment guide

**Files:** Create `README.md` (Dutch)

Contents: (1) Spotify developer app aanmaken op developer.spotify.com, Web API aanvinken, redirect-URI = GitHub Pages-adres, eigen e-mail op de gebruikerslijst, Client ID in `src/config.js`; (2) repository op GitHub zetten en Pages aanzetten; (3) op iPhone openen in Safari → Deel → "Zet op beginscherm"; (4) voor het spelen: Spotify-app even openen; (5) bekende beperkingen (lijsten van Spotify zelf werken niet, Premium nodig).

- [ ] **Step 1:** Write README; verify every config name matches `src/config.js`.
- [ ] **Step 2:** Commit `docs: setup guide`.
