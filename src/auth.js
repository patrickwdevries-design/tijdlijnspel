import { CLIENT_ID, SCOPES, redirectUri } from './config.js';

const TOKENS = 'tijdlijnspel.tokens';
const VERIFIER = 'tijdlijnspel.verifier';
const CLIENT = 'tijdlijnspel.clientId';
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';

const store = () => globalThis.localStorage;
const safeGet = (k) => { try { return store().getItem(k); } catch { return null; } };
const safeSet = (k, v) => { try { v == null ? store().removeItem(k) : store().setItem(k, v); } catch { /* ignore */ } };

export function makeVerifier() {
  const bytes = crypto.getRandomValues(new Uint8Array(64));
  return Array.from(bytes, (b) => CHARS[b % CHARS.length]).join('');
}

export async function challengeFor(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  let s = '';
  for (const b of new Uint8Array(digest)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function clientId() { return CLIENT_ID || safeGet(CLIENT) || ''; }
export function setClientId(id) { safeSet(CLIENT, id.trim() || null); }
export function isLoggedIn() { return !!safeGet(TOKENS); }
export function logout() { safeSet(TOKENS, null); }

export async function login() {
  const verifier = makeVerifier();
  safeSet(VERIFIER, verifier);
  const params = new URLSearchParams({
    client_id: clientId(), response_type: 'code', redirect_uri: redirectUri(),
    code_challenge_method: 'S256', code_challenge: await challengeFor(verifier),
    scope: SCOPES.join(' '),
  });
  location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

async function tokenRequest(body) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId(), ...body }),
  });
  if (!res.ok) {
    let reason = '';
    try { reason = (await res.json()).error ?? ''; } catch { /* ignore */ }
    const e = new Error(`token ${res.status} ${reason}`);
    e.invalidGrant = reason === 'invalid_grant';
    throw e;
  }
  const t = await res.json();
  const old = JSON.parse(safeGet(TOKENS) || '{}');
  const tokens = {
    access: t.access_token,
    refresh: t.refresh_token || old.refresh,
    expiresAt: Date.now() + (t.expires_in - 60) * 1000,
  };
  safeSet(TOKENS, JSON.stringify(tokens));
  return tokens;
}

/** Call on page load. Returns true if a login just completed. */
export async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  const code = q.get('code');
  if (!code && !q.get('error')) return false;
  history.replaceState(null, '', redirectUri());
  if (!code) return false;
  await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: safeGet(VERIFIER) || '' });
  safeSet(VERIFIER, null);
  return true;
}

let refreshing = null;

export function refresh() {
  if (refreshing) return refreshing;
  const old = JSON.parse(safeGet(TOKENS) || '{}');
  if (!old.refresh) return Promise.reject(new Error('not logged in'));
  refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: old.refresh })
    .then((t) => t.access)
    .catch((e) => {
      if (e.invalidGrant) { logout(); throw new Error('not logged in'); } // refresh token expired
      throw e; // network trouble: keep the login and try again later
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function getAccessToken() {
  const t = JSON.parse(safeGet(TOKENS) || '{}');
  if (!t.access) throw new Error('not logged in');
  if (Date.now() >= t.expiresAt) return refresh();
  return t.access;
}
