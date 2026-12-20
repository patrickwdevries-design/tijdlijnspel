// Demo mode (?demo=1): fake Spotify, for trying the screens without an account.
// Titles are written the way Spotify writes them, so the matching with the NPO list is exercised too.
const SONGS = [
  ['Bohemian Rhapsody - Remastered 2011', ['Queen']],
  ['Piano Man', ['Billy Joel']],
  ['Hotel California - 2013 Remaster', ['Eagles']],
  ['Yellow Submarine - Remastered 2009', ['The Beatles']],
  ['Africa', ['TOTO']],
  ['Purple Rain', ['Prince', 'The Revolution']],
  ['Under Pressure - Remastered 2011', ['Queen', 'David Bowie']],
  ['Hallelujah', ['Jeff Buckley']],
  ['Een liedje dat niet in de lijst staat', ['Niemand']],
];

export function createDemo() {
  const tracks = SONGS.map(([title, artists], i) => ({
    uri: `demo:${i}`, title, artists, durationMs: 240000, isrc: null, spotifyYear: null,
  }));
  let calls = 0;
  return {
    spotify: {
      playlistTracks: async () => tracks.slice(),
      play: async () => null,
      pause: async () => null,
      // ?late=1: the speaker only shows up as active from the third look (like opening Spotify on it).
      devices: async () => {
        calls++;
        const active = new URLSearchParams(location.search).has('late') && calls >= 3;
        return [{ id: 'd1', name: 'Woonkamer', type: 'Speaker', is_active: active, is_restricted: false }];
      },
    },
  };
}
