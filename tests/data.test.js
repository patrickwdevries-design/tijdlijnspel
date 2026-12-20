import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rows = JSON.parse(readFileSync(new URL('../data/top2000-2026.json', import.meta.url), 'utf8'));

test('NPO list has 2000 unique positions with plausible years', () => {
  assert.equal(rows.length, 2000);
  assert.equal(new Set(rows.map((r) => r.position)).size, 2000);
  assert.ok(rows.every((r, i) => r.position === i + 1));
  assert.ok(rows.every((r) => Number.isInteger(r.year) && r.year >= 1900 && r.year <= 2026));
});

test('NPO list carries the official years', () => {
  assert.deepEqual(rows[0], { position: 1, title: 'Bohemian Rhapsody', artist: 'Queen', year: 1975 });
  assert.equal(rows.find((r) => r.title === 'Yellow Submarine' && r.artist === 'The Beatles').year, 1966);
});
