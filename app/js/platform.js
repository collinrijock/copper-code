// The key names to show and to listen for on this platform.

export const MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform);
const KM = MAC ? "⌘" : "Ctrl+";
export const KA = MAC ? "⌥" : "Alt+", KS = MAC ? "⇧" : "Shift+", AKS = MAC ? "Meta" : "Control";
export const kb = (k) => KM + k;
export const kba = (k) => (MAC ? "⌥⌘" : "Alt+Ctrl+") + k;
