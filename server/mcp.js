// A small client for T3 Code's interface for outside programs: MCP over HTTP, signed in with the server's own OAuth approval page.
import crypto from "node:crypto";

/* an error whose message can be shown as it is */
export class Says extends Error { constructor(says, more = {}) { super(says); this.says = says; Object.assign(this, more); } }

const b64 = (b) => Buffer.from(b).toString("base64url");
const reach = async (url, init = {}) => {
  try { return await fetch(url, { signal: AbortSignal.timeout(20000), redirect: "error", ...init }); }
  catch (e) { throw new Says("T3 Code isn't answering. Start it, and Copper Code connects by itself.", { away: true, cause: e }); }
};

/* tokens go only to https or to this machine */
export function serverUrl(text) {
  let u;
  try { u = new URL(/^\w+:\/\//.test(text) ? text : (/^(localhost|127\.|\[::1\])/.test(text) ? "http://" : "https://") + text); } catch (e) { throw new Says("That isn't an address."); }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))) throw new Says("T3 Code on another machine needs an https address.");
  return u.origin;
}

/* the first half of the sign-in: where to send the person, and what to remember until they are back */
export async function beginSignIn(origin, redirectUri) {
  const meta = await reach(origin + "/.well-known/oauth-authorization-server").then((r) => (r.ok ? r.json() : null)).catch((e) => { if (e.says) throw e; return null; });
  const same = (u) => { try { return new URL(u).origin === origin; } catch (e) { return false; } };
  if (!meta || ![meta.authorization_endpoint, meta.token_endpoint, meta.registration_endpoint].every(same)) throw new Says("There's no T3 Code at that address.");
  const reg = await reach(meta.registration_endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_name: "Copper Code", redirect_uris: [redirectUri], token_endpoint_auth_method: "none" }) });
  if (!reg.ok) throw new Says("T3 Code refused the sign-in request.");
  const { client_id } = await reg.json(), verifier = b64(crypto.randomBytes(32)), state = b64(crypto.randomBytes(16));
  const url = new URL(meta.authorization_endpoint);
  for (const [k, v] of Object.entries({ response_type: "code", client_id, redirect_uri: redirectUri, code_challenge: b64(crypto.createHash("sha256").update(verifier).digest()), code_challenge_method: "S256", state, resource: origin + "/mcp" })) url.searchParams.set(k, v);
  return { url: url.href, pending: { origin, state, verifier, client_id, redirectUri, token_endpoint: meta.token_endpoint, at: Date.now() } };
}
export async function finishSignIn(pending, params) {
  if (!pending || params.get("state") !== pending.state || Date.now() - pending.at > 15 * 60e3) throw new Says("That sign-in has expired. Try again.");
  if (params.get("error") || !params.get("code")) throw new Says("The sign-in was not approved in T3 Code.");
  const r = await reach(pending.token_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code: params.get("code"), redirect_uri: pending.redirectUri, client_id: pending.client_id, code_verifier: pending.verifier, resource: pending.origin + "/mcp" }) });
  if (!r.ok) throw new Says("T3 Code refused the sign-in. Try again.");
  const t = await r.json();
  return { url: pending.origin, token: t.access_token, until: Date.now() + (t.expires_in || 0) * 1000 };
}
export const signOut = ({ url, token }) => reach(url + "/oauth/mcp/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) }).catch(() => {});

export class Mcp {
  constructor({ url, token }) { this.url = url + "/mcp"; this.token = token; this.session = null; this.opening = null; this.id = 0; }
  async #post(body, session) {
    const r = await reach(this.url, { method: "POST", headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(session ? { "Mcp-Session-Id": session.id, "MCP-Protocol-Version": session.version } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", ...body }) });
    if (r.status === 401) throw new Says("T3 Code no longer accepts this sign-in. Connect again.", { signedOut: true });
    if (r.status === 404 && session) { this.session = null; throw Object.assign(new Error("session gone"), { retry: true }); }
    if (!r.ok) throw new Says(`T3 Code answered with an error (${r.status}).`, { away: r.status >= 500 });
    const text = await r.text(); if (body.id === undefined || !text) return { r };
    /* an answer comes as JSON, or as an event stream that holds it */
    const all = (r.headers.get("content-type") || "").includes("event-stream") ? text.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trimStart()).join("\n")).filter(Boolean).map((d) => JSON.parse(d)) : [JSON.parse(text)].flat();
    const m = all.find((x) => x.id === body.id); if (!m) throw new Says("T3 Code sent an answer Copper Code can't read.");
    if (m.error) throw new Says(m.error.message, { code: m.error.code });
    return { r, result: m.result };
  }
  async #open() {
    const version = "2025-06-18", { r, result } = await this.#post({ id: ++this.id, method: "initialize", params: { protocolVersion: version, capabilities: {}, clientInfo: { name: "copper-code", version: "0.1.0" } } });
    const s = { id: r.headers.get("mcp-session-id") || "", version: result.protocolVersion || version };
    await this.#post({ method: "notifications/initialized" }, s);
    return (this.session = s);
  }
  async #ask(method, params) {
    for (let again = true; ; again = false) {
      const s = this.session || (await (this.opening ||= this.#open().finally(() => (this.opening = null))));
      try { return (await this.#post({ id: ++this.id, method, params }, s)).result; } catch (e) { if (!e.retry || !again) throw e; }
    }
  }
  tools() { return this.#ask("tools/list", {}); }
  async call(name, args = {}) {
    const res = await this.#ask("tools/call", { name, arguments: args });
    if (res.isError || res.structuredContent?._tag?.endsWith?.("Failure")) { const t = res.content?.find((c) => c.text)?.text || ""; let m = t; try { m = JSON.parse(t).message || t; } catch (e) {} throw new Says(m || "T3 Code refused that."); }
    if (res.structuredContent !== undefined) return res.structuredContent;
    const t = res.content?.find((c) => c.text)?.text; try { return JSON.parse(t); } catch (e) { return t; }
  }
}
