/** Which Spotify device to play on; ask the players when there's no clear choice. */
export function chooseDevice(devices, rememberedId) {
  const usable = (devices ?? []).filter((x) => x && x.id && !x.is_restricted);
  const remembered = usable.find((x) => x.id === rememberedId);
  if (remembered) return { id: remembered.id, ask: false };
  const active = usable.find((x) => x.is_active);
  if (active) return { id: active.id, ask: false };
  return { id: null, ask: true };
}
