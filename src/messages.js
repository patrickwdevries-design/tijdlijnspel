import { SpotifyError } from './spotify.js';

/** Dutch message for a failed playlist load: wrong link vs. connection trouble. */
export function playlistLoadMessage(err) {
  const status = err instanceof SpotifyError ? err.status : 0;
  if (status === 404 || status === 400 || status === 403) {
    return 'De Top 2000-afspeellijst kon niet worden geopend. Plak onder Instellingen een nieuwe link.';
  }
  return 'De Top 2000-afspeellijst laden lukte niet. Controleer de verbinding en probeer het opnieuw.';
}

/** A playlist with very few matches is not the Top 2000 list. */
export function matchProblem(matchedCount) {
  if (matchedCount >= 100) return null;
  return 'Deze afspeellijst past niet bij de Top 2000-lijst. Plak onder Instellingen de link naar de Top 2000-afspeellijst van NPO Radio 2.';
}
