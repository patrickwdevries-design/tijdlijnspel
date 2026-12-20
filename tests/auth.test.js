import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challengeFor, makeVerifier } from '../src/auth.js';

test('challengeFor matches the RFC 7636 test vector', async () => {
  assert.equal(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('makeVerifier yields a 64-char url-safe string', () => {
  const v = makeVerifier();
  assert.match(v, /^[A-Za-z0-9\-._~]{64}$/);
});
