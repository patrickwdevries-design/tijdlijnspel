// Vul hier je Client ID in, of laat leeg en vul hem één keer in de app in.
export const CLIENT_ID = '';

// Officiële Top 2000-afspeellijst van NPO Radio 2 op Spotify (wordt elk jaar bijgewerkt).
export const DEFAULT_PLAYLIST = '1DTzz7Nh2rJBnyFbjsH1Mh';

// Officiële NPO-lijst met jaartallen (zie scripts/build-top2000.py).
export const TOP2000_DATA = 'data/top2000-2026.json';

export const SCOPES = [
  'user-modify-playback-state',
  'user-read-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
];

/** The page's own address (without query/hash) is the Spotify redirect URI. */
export function redirectUri() {
  return location.origin + location.pathname;
}
