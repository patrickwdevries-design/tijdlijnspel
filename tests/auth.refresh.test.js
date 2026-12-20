import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { refresh, isLoggedIn } = await import('../src/auth.js');

beforeEach(() => { mem.clear(); mem.set('tijdlijnspel.tokens', JSON.stringify({ access: 'a', refresh: 'r', expiresAt: 0 })); });

test('a network error during refresh keeps the login', async () => {
  globalThis.fetch = async () => { throw new TypeError('network'); };
  await assert.rejects(refresh());
  assert.equal(isLoggedIn(), true);
});

test('invalid_grant logs out', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) });
  await assert.rejects(refresh());
  assert.equal(isLoggedIn(), false);
});

test('concurrent refreshes share one request', async () => {
  let n = 0;
  globalThis.fetch = async () => { n++; await new Promise((r) => setTimeout(r, 10)); return { ok: true, status: 200, json: async () => ({ access_token: 'new', expires_in: 3600, refresh_token: 'r2' }) }; };
  const [a, b] = await Promise.all([refresh(), refresh()]);
  assert.equal(n, 1);
  assert.equal(a, 'new'); assert.equal(b, 'new');
});
