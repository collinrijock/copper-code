// Small helpers with no state: DOM lookup, escaping, icons, a little text handling.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const use = (id, s = 16) => `<svg width="${s}" height="${s}" aria-hidden="true"><use href="#${id}"/></svg>`;
export const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export function pick(o, ks) { const v = {}; ks.forEach((k) => (v[k] = o[k])); return v; }
export function host(u) { return String(u).replace(/^\w+:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0]; }
/* a search page's query lives in its URL, so the results always match the address */
export function qOf(u) { const m = /[?&]q=([^&#]*)/.exec(String(u || "")); if (!m) return undefined; try { return decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (e) { return m[1]; } }
export function isUrl(q) { return !/\s/.test(q) && /^(https?:\/\/)?(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([/?#]\S*)?$/i.test(q); }
export function cap(s) { s = s.trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "") || "project";
export const short = (s, n = 26) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
export const fmt = (x) => esc(x).replace(/`([^`]+)`/g, "<code>$1</code>");
/* a path in your home folder the short way: ~/src/app */
export const tilde = (p) => String(p).replace(/^\/(?:home|Users)\/[^/]+(?=\/|$)/, "~");
