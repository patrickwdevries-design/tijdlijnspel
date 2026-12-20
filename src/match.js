/** Matching Spotify playlist tracks to rows of the official NPO Top 2000 list. */

function base(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/\s+(and|en)\s+/g, ' & ')
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^the /, '');
}

/**
 * Title without version notes: "(Albumversie)", "- Remastered 2011", "[Mono]".
 * Parts stay: "(Part 2)" / "(Pts. 1-5)" name a different song.
 */
export function normTitle(s) {
  const cut = String(s ?? '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\s*[([]([^)\]]*)[)\]]/g, (m, inner) => (/\b(part|pts?\.?|deel)\b/i.test(inner) ? ` ${inner}` : ''));
  return base(cut);
}

/** Artist without "feat." guests. */
export function normArtist(s) {
  return base(String(s ?? '').replace(/\s+(feat\.?|ft\.?|featuring)\s+.*$/i, ''));
}

const parts = (artist) => normArtist(artist).split(/\s*[&,]\s*/).map((p) => p.replace(/^the /, '').trim()).filter(Boolean);

/**
 * How well an NPO artist fits the Spotify artists:
 * 3 = the same artists, 2 = all NPO artists are on the Spotify track, 1 = only one name contains the other, 0 = no match.
 */
export function artistScore(npoArtist, spotifyArtists) {
  const npo = new Set(parts(npoArtist));
  const sp = new Set((spotifyArtists ?? []).flatMap(parts));
  if (!npo.size || !sp.size) return 0;
  const allNpoInSp = [...npo].every((p) => sp.has(p));
  if (allNpoInSp && npo.size === sp.size) return 3;
  if (allNpoInSp) return 2;
  return artistMatches(npoArtist, spotifyArtists) ? 1 : 0;
}

/** NPO artist matches if equal to, or containing / contained in, a Spotify artist (or all of them joined). */
export function artistMatches(npoArtist, spotifyArtists) {
  const a = normArtist(npoArtist);
  if (!a) return false;
  const list = (spotifyArtists ?? []).map(normArtist).filter(Boolean);
  const cands = [...list, list.join(' & ')].filter(Boolean);
  return cands.some((b) => a === b || (b.length >= 3 && a.includes(b)) || (a.length >= 3 && b.includes(a)));
}

/**
 * @param {import('./pool.js').Track[]} tracks
 * @param {{position:number,title:string,artist:string,year:number}[]} rows
 */
export function matchTracks(tracks, rows) {
  const byTitle = new Map();
  for (const r of rows) {
    const k = normTitle(r.title);
    if (!byTitle.has(k)) byTitle.set(k, []);
    byTitle.get(k).push(r);
  }
  const used = new Set();
  const matched = [];
  const unmatched = [];
  for (const t of tracks) {
    // Score every unused row with this title; a loose (score 1) match only counts when it's the only candidate.
    // A taken best row means this is a duplicate: never fall back to a worse row.
    const scored = (byTitle.get(normTitle(t.title)) ?? [])
      .map((r) => ({ r, score: artistScore(r.artist, t.artists) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    const best = scored[0];
    const ambiguous = best && best.score === 1 && scored.length > 1;
    const row = best && !ambiguous && !used.has(best.r.position) ? best.r : null;
    if (row) {
      used.add(row.position);
      matched.push({ ...t, title: row.title, artists: [row.artist], year: row.year, position: row.position });
    } else {
      unmatched.push(t);
    }
  }
  return { matched, unmatched };
}
