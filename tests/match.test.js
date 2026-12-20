import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normTitle, normArtist, artistMatches, matchTracks } from '../src/match.js';

const tr = (uri, title, artists) => ({ uri, title, artists, durationMs: 1, isrc: null, spotifyYear: null });

test('normTitle drops version suffixes and punctuation', () => {
  assert.equal(normTitle('Africa (Albumversie)'), normTitle('Africa'));
  assert.equal(normTitle('Bohemian Rhapsody - Remastered 2011'), 'bohemian rhapsody');
  assert.equal(normTitle("Rock 'n' Roll"), normTitle('Rock n Roll'));
  assert.equal(normTitle('The Chain'), normTitle('Chain'));
});

test('normArtist cuts featuring', () => {
  assert.equal(normArtist('Santana feat. Rob Thomas'), normArtist('Santana'));
});

test('artistMatches handles duos, bands and case', () => {
  assert.equal(artistMatches('Prince & The Revolution', ['Prince']), true);
  assert.equal(artistMatches('Queen & David Bowie', ['Queen', 'David Bowie']), true);
  assert.equal(artistMatches('Simon & Garfunkel', ['Simon & Garfunkel']), true);
  assert.equal(artistMatches('Boudewijn de Groot', ['Boudewijn De Groot']), true);
  assert.equal(artistMatches('Jeff Buckley', ['Leonard Cohen']), false);
});

test('same title by different artists goes to the right row', () => {
  const rows = [
    { position: 10, title: 'Hallelujah', artist: 'Jeff Buckley', year: 1994 },
    { position: 20, title: 'Hallelujah', artist: 'Leonard Cohen', year: 1984 },
  ];
  const { matched } = matchTracks([tr('c', 'Hallelujah', ['Leonard Cohen']), tr('b', 'Hallelujah', ['Jeff Buckley'])], rows);
  assert.deepEqual(matched.map((m) => [m.uri, m.year]), [['c', 1984], ['b', 1994]]);
});

test('a song listed twice in the playlist enters once', () => {
  const rows = [{ position: 1782, title: 'Yellow Submarine', artist: 'The Beatles', year: 1966 }];
  const { matched, unmatched } = matchTracks([
    tr('a', 'Yellow Submarine - Remastered 2009', ['The Beatles']),
    tr('b', 'Yellow Submarine', ['The Beatles']),
  ], rows);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].year, 1966);
  assert.equal(matched[0].position, 1782);
  assert.equal(unmatched.length, 1);
});

test('tracks not in the list are unmatched', () => {
  const { matched, unmatched } = matchTracks([tr('x', 'Unknown Song', ['Nobody'])], [{ position: 1, title: 'Bohemian Rhapsody', artist: 'Queen', year: 1975 }]);
  assert.equal(matched.length, 0);
  assert.equal(unmatched.length, 1);
});

test('matched tracks carry the official NPO title and artist for display', () => {
  const rows = [{ position: 132, title: 'Under Pressure', artist: 'Queen & David Bowie', year: 1981 }];
  const { matched } = matchTracks([tr('u', 'Under Pressure - Remastered 2011', ['Queen', 'David Bowie'])], rows);
  assert.equal(matched[0].title, 'Under Pressure');
  assert.deepEqual(matched[0].artists, ['Queen & David Bowie']);
  assert.equal(matched[0].uri, 'u');
});

const R = {
  stlQueen: { position: 89, title: 'Somebody To Love', artist: 'Queen', year: 1976 },
  stlGM: { position: 85, title: 'Somebody To Love', artist: 'George Michael & Queen', year: 1993 },
  oneU2: { position: 149, title: 'One', artist: 'U2', year: 1992 },
  oneMJB: { position: 358, title: 'One', artist: 'Mary J. Blige & U2', year: 2006 },
  esmJay: { position: 648, title: 'Empire State Of Mind', artist: 'Jay-Z & Alicia Keys', year: 2009 },
  esmAK: { position: 1385, title: 'Empire State Of Mind (Part 2)', artist: 'Alicia Keys', year: 2009 },
};
const rowsAll = Object.values(R).sort((a, b) => a.position - b.position);

test('solo version alone never lands on the duo row (Somebody To Love)', () => {
  const { matched } = matchTracks([tr('q', 'Somebody To Love - Remastered 2011', ['Queen'])], rowsAll);
  assert.equal(matched[0].year, 1976);
});

test('solo and duo versions get their own rows in either order', () => {
  const q = tr('q', 'Somebody To Love', ['Queen']);
  const gm = tr('gm', 'Somebody To Love - Live', ['George Michael', 'Queen']);
  for (const order of [[q, gm], [gm, q]]) {
    const { matched } = matchTracks(order, rowsAll);
    const y = Object.fromEntries(matched.map((m) => [m.uri, m.year]));
    assert.deepEqual(y, { q: 1976, gm: 1993 });
  }
});

test('duo track alone goes to the duo row (One)', () => {
  assert.equal(matchTracks([tr('m', 'One', ['Mary J. Blige', 'U2'])], rowsAll).matched[0].year, 2006);
  assert.equal(matchTracks([tr('u', 'One', ['U2'])], rowsAll).matched[0].year, 1992);
});

test('"Part 2" stays part of the title (Empire State Of Mind)', () => {
  const { matched } = matchTracks([tr('a', 'Empire State of Mind (Part II) Broken Down', ['Alicia Keys'])], rowsAll);
  // Spotify writes "Part II": not a sure match to "(Part 2)", and certainly not to the Jay-Z row.
  assert.ok(matched.every((m) => m.position !== 648));
  const { matched: m2 } = matchTracks([tr('a2', 'Empire State Of Mind (Part 2)', ['Alicia Keys'])], rowsAll);
  assert.equal(m2[0].position, 1385);
});

test('a duplicate solo track does not fall back to the duo row once the solo row is taken', () => {
  const { matched, unmatched } = matchTracks([
    tr('q1', 'Somebody To Love', ['Queen']),
    tr('q2', 'Somebody To Love - Remastered 2011', ['Queen']),
  ], rowsAll);
  assert.deepEqual(matched.map((m) => [m.uri, m.year]), [['q1', 1976]]);
  assert.equal(unmatched.length, 1);
});
