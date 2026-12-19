// Vul hier je Client ID in, of laat leeg en vul hem één keer in de app in.
export const CLIENT_ID = '';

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
