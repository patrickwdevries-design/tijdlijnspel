import { toTrack } from './pool.js';

const API = 'https://api.spotify.com/v1';

export class SpotifyError extends Error {
  constructor(code, status, message) { super(message || code); this.code = code; this.status = status; }
}

export function parsePlaylistLink(text) {
  const s = String(text ?? '').trim();
  const m = s.match(/playlist[/:]([A-Za-z0-9]+)/);
  return m ? m[1] : null;
}

export function createSpotify({ getToken, refresh, fetchFn = (...a) => fetch(...a) }) {
  async function call(method, path, body, retried = false) {
    const url = path.startsWith('http') ? path : API + path;
    const token = await getToken();
    const res = await fetchFn(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 && !retried) { await refresh(); return call(method, path, body, true); }
    if (res.status === 204 || res.status === 202) return null;
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok) {
      const reason = data?.error?.reason;
      const code = reason === 'NO_ACTIVE_DEVICE' || reason === 'PREMIUM_REQUIRED' ? reason
        : res.status === 404 && path.startsWith('/me/player') ? 'NO_ACTIVE_DEVICE' : 'HTTP';
      throw new SpotifyError(code, res.status, data?.error?.message);
    }
    return data;
  }

  return {
    async myPlaylists() {
      const out = [];
      let next = '/me/playlists?limit=50';
      while (next) {
        const page = await call('GET', next);
        for (const p of page?.items ?? []) if (p) out.push({ id: p.id, name: p.name, count: p.items?.total ?? p.tracks?.total ?? null });
        next = page?.next ?? null;
      }
      return out;
    },
    async playlistName(id) {
      const p = await call('GET', `/playlists/${id}?fields=name`);
      return p?.name ?? '';
    },
    async playlistTracks(id) {
      const out = [];
      let next = `/playlists/${id}/items?limit=100&market=from_token`;
      while (next) {
        const page = await call('GET', next);
        for (const it of page?.items ?? []) { const t = toTrack(it); if (t) out.push(t); }
        next = page?.next ?? null;
      }
      return out;
    },
    play(uri, positionMs, deviceId) {
      const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
      return call('PUT', `/me/player/play${q}`, { uris: [uri], position_ms: positionMs });
    },
    pause() { return call('PUT', '/me/player/pause'); },
    async devices() { return (await call('GET', '/me/player/devices'))?.devices ?? []; },
  };
}
