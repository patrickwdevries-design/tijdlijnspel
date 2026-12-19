export function isFaceDown({ beta }) {
  return typeof beta === 'number' && Math.abs(beta) > 150;
}

/** Turns a stream of orientation events into onDown (after settleMs) and onUp. */
export function createFaceDownWatcher({
  onDown, onUp, settleMs = 500,
  setTimeoutFn = (f, ms) => setTimeout(f, ms), clearTimeoutFn = (i) => clearTimeout(i),
}) {
  let timer = null;
  let fired = false;
  return {
    feed(e) {
      if (isFaceDown(e)) {
        if (!fired && timer === null) {
          timer = setTimeoutFn(() => { timer = null; fired = true; onDown(); }, settleMs);
        }
      } else {
        if (timer !== null) { clearTimeoutFn(timer); timer = null; }
        if (fired) { fired = false; onUp(); }
      }
    },
    reset() {
      if (timer !== null) clearTimeoutFn(timer);
      timer = null; fired = false;
    },
  };
}

/** iOS needs an explicit permission prompt from a user tap. */
export async function requestMotionPermission() {
  const DOE = globalThis.DeviceOrientationEvent;
  if (!DOE) return false;
  if (typeof DOE.requestPermission === 'function') {
    try { return (await DOE.requestPermission()) === 'granted'; } catch { return false; }
  }
  return 'ontouchstart' in globalThis; // Android etc.; desktops get the button fallback
}
