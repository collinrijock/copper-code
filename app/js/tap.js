// A function the full probes may wrap. The screen always calls through here, so a wrapper put in taps sees every call.

export const taps = {};
export function tap(name, fn) {
  taps[name] = fn;
  return (...args) => taps[name](...args);
}
