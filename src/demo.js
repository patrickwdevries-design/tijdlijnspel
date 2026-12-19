// Demo mode (?demo=1): fake Spotify and years, for trying the screens without an account.
const SONGS = [
  ['Bohemian Rhapsody', 'Queen', 1975], ['Hotel California', 'Eagles', 1977], ['Piano Man', 'Billy Joel', 1973],
  ['Africa', 'Toto', 1982], ['Avond', 'Boudewijn de Groot', 1997], ['Imagine', 'John Lennon', 1971],
  ['Wish You Were Here', 'Pink Floyd', 1975], ['Stairway to Heaven', 'Led Zeppelin', 1971],
];

export function createDemo() {
  const tracks = SONGS.map(([title, artist, year], i) => ({
    uri: `demo:${i}`, title, artists: [artist], durationMs: 240000, isrc: null, spotifyYear: year,
  }));
  return {
    spotify: {
      myPlaylists: async () => [{ id: 'demo', name: 'Demo-klassiekers', count: tracks.length }],
      playlistName: async () => 'Demo-klassiekers',
      playlistTracks: async () => tracks.slice(),
      play: async () => null,
      pause: async () => null,
      devices: async () => [],
    },
    resolver: { resolve: async (t) => ({ year: t.spotifyYear, certain: t.uri !== 'demo:4' }) },
  };
}
