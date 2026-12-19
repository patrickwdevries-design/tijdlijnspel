/**
 * @typedef {{ uri: string, title: string, artists: string[], durationMs: number,
 *             isrc: string|null, spotifyYear: number|null }} Track
 */

/** Map a Spotify playlist item to a Track, or null if it can't be played. */
export function toTrack(item) {
  const t = item && (item.track ?? item.item);
  if (!t || t.is_local || t.type !== 'track' || t.is_playable === false || !t.uri) return null;
  const y = parseInt(String(t.album?.release_date ?? '').slice(0, 4), 10);
  return {
    uri: t.uri,
    title: t.name ?? '',
    artists: (t.artists ?? []).map((a) => a.name),
    durationMs: t.duration_ms ?? 0,
    isrc: t.external_ids?.isrc ?? null,
    spotifyYear: Number.isFinite(y) ? y : null,
  };
}

/** Shuffled pool; each unique track drawn at most once. */
export function createPool(tracks, rng = Math.random) {
  const seen = new Set();
  const list = [];
  for (const t of tracks) {
    if (t && !seen.has(t.uri)) { seen.add(t.uri); list.push(t); }
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return {
    draw: () => list.pop() ?? null,
    size: () => list.length,
  };
}

export function pickStartCards(pool, n) {
  const cards = [];
  for (let i = 0; i < n; i++) {
    const t = pool.draw();
    if (!t) break;
    cards.push(t);
  }
  return cards;
}

/** Pool plus a Dutch problem message if there are too few unique tracks. */
export function buildPool(tracks, players, rng = Math.random) {
  const pool = createPool(tracks, rng);
  return { pool, problem: checkEnough(pool.size(), players) };
}

export function checkEnough(playableCount, players) {
  if (playableCount >= players + 1) return null;
  return `Deze afspeellijst heeft te weinig speelbare nummers (${playableCount}) voor ${players} spelers. Kies een grotere lijst.`;
}
