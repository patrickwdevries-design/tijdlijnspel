/** Where the fragment starts, in ms. */
export function chooseStartMs(durationMs, mode, fragmentMs, rng = Math.random) {
  if (mode === 'begin') return 0;
  const start = Math.round(durationMs * (0.2 + 0.4 * rng()));
  return Math.max(0, Math.min(start, durationMs - fragmentMs));
}
