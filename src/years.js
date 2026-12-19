const MB = 'https://musicbrainz.org/ws/2';
const GAP_MS = 1000;

/** Strip remaster / live / version suffixes from a Spotify title. */
export function cleanTitle(title) {
  return String(title)
    .replace(/\s+-\s+.*$/, '')                     // "Song - Remastered 2011", "Song - Live"
    .replace(/\s*[([][^)\]]*(remaster|live|version|edit|mono|stereo|mix)[^)\]]*[)\]]/gi, '')
    .trim();
}

/** Oldest year among recordings with score >= minScore, or null. */
export function earliestYear(recordings, minScore = 0) {
  let best = null;
  for (const r of recordings ?? []) {
    if ((r.score ?? 100) < minScore) continue;
    const y = parseInt(String(r['first-release-date'] ?? '').slice(0, 4), 10);
    if (Number.isFinite(y) && (best === null || y < best)) best = y;
  }
  return best;
}

const isLiveOrCover = (r) => /\b(live|cover)\b/i.test(r.disambiguation ?? '');

export function createYearResolver({
  fetchFn = (...a) => fetch(...a),
  now = () => Date.now(),
  sleep = (ms) => new Promise((res) => setTimeout(res, ms)),
  timeoutMs = 5000,
} = {}) {
  const cache = new Map();
  let offlineUntil = -Infinity; // circuit breaker after a timeout/network error
  let lastStart = -Infinity;
  let queue = Promise.resolve();

  // Serialize requests and keep them >= GAP_MS apart.
  function getJson(url) {
    const run = async () => {
      const wait = lastStart + GAP_MS - now();
      if (wait > 0) await sleep(wait);
      lastStart = now();
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timer;
      const timeout = new Promise((_, rej) => { timer = setTimeout(() => { ctrl?.abort(); rej(new Error('timeout')); }, timeoutMs); });
      try {
        const res = await Promise.race([fetchFn(url, { signal: ctrl?.signal, headers: { Accept: 'application/json' } }), timeout]);
        if (!res.ok) return null;
        return await Promise.race([res.json(), timeout]);
      } finally {
        clearTimeout(timer);
      }
    };
    const p = queue.then(run, run);
    queue = p.catch(() => {});
    return p;
  }

  async function lookup(track) {
    let isrcYear = null;
    if (track.isrc) {
      const data = await getJson(`${MB}/isrc/${encodeURIComponent(track.isrc)}?fmt=json`);
      isrcYear = earliestYear((data?.recordings ?? []).filter((r) => !isLiveOrCover(r)), 0);
      // An ISRC year equal to Spotify's album year may just be a remaster: double-check by search.
      if (isrcYear && isrcYear !== track.spotifyYear) return isrcYear;
    }
    const q = `recording:"${cleanTitle(track.title)}" AND artist:"${track.artists[0] ?? ''}"`;
    const data = await getJson(`${MB}/recording?fmt=json&limit=25&query=${encodeURIComponent(q)}`);
    const searchYear = earliestYear((data?.recordings ?? []).filter((r) => !isLiveOrCover(r)), 90);
    const ys = [isrcYear, searchYear].filter(Boolean);
    return ys.length ? Math.min(...ys) : null;
  }

  async function resolve(track) {
    if (cache.has(track.uri)) return cache.get(track.uri);
    let year = null;
    if (now() >= offlineUntil) {
      try { year = await lookup(track); } catch { year = null; offlineUntil = now() + 30000; }
    }
    const result = year ? { year, certain: true } : { year: track.spotifyYear, certain: false };
    cache.set(track.uri, result);
    return result;
  }

  return { resolve };
}
