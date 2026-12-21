// A stand-in T3 Code server for the tests: its sign-in, and the few MCP tools Copper Code uses, over a handful of made-up chats. It holds no T3 Code source.
import crypto from "node:crypto";
import http from "node:http";

export async function fakeT3() {
  const T = { threads: new Map(), projects: [{ id: "pj:demo", title: "demo", workspaceRoot: "/home/me/src/demo", updatedAt: "2026-12-01T00:00:00Z" }, { id: "pj:site", title: "site", workspaceRoot: "/home/me/src/site", updatedAt: "2026-11-01T00:00:00Z" }], calls: [], codes: new Map(), tokens: new Set(), down: false, refuse: null };
  let seq = 0; const iso = () => new Date().toISOString();
  T.add = (o) => { const t = { threadId: "thread:mcp:" + ++seq + ":0", projectId: "pj:demo", title: "Chat " + seq, status: "completed", providerInstanceId: "claudeAgent", model: "claude-opus-5-6", pinned: false, waitingForInput: false, relationshipToParent: null, link: "https://t3.example/" + seq, createdAt: iso(), updatedAt: iso(), items: [], ...o }; T.threads.set(t.threadId, t); return t; };
  T.say = (t, type, text, more = {}) => { t.items.push({ position: t.items.length, itemId: `${t.threadId}/${t.items.length}`, type, status: "completed", title: null, text, updatedAt: iso(), ...more }); t.updatedAt = new Date(Date.now() + ++seq).toISOString(); };
  T.ask = (t, questions) => { t.request = { id: "request:" + ++seq, questions }; t.status = "running"; t.waitingForInput = true; T.say(t, "user_input_request", JSON.stringify(questions), { status: "waiting" }); };
  const view = ({ items, request, ...t }) => ({ ...t, itemCount: items.length, ...(request ? { pendingQuestionRequestIds: [request.id] } : {}), pendingRequestCount: t.waitingForInput ? 1 : 0 });
  const need = (id) => { const t = T.threads.get(id); if (!t) throw new Error("No such thread."); return t; };
  const tools = {
    orchestrator_capabilities: () => T.caps ? { providers: T.caps.map(([id, kind, name, model, label]) => ({ providerInstanceId: id, driverKind: kind, displayName: name, constraints: [], models: [{ id: model, label, options: [] }] })) } : ({ providers: [{ providerInstanceId: "claudeAgent", driverKind: "claudeAgent", displayName: "Claude", constraints: [], models: [{ id: "claude-opus-5-6", label: "Claude Opus 5.6", options: [{ id: "effort", values: ["low", "medium", "high", "max"], default: "medium" }] }, { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", options: [] }] }, { providerInstanceId: "codex", driverKind: "codex", displayName: "Codex", constraints: ["Not signed in"], models: [] }] }),
    t3_project_list: () => ({ projects: T.projects, nextCursor: null }),
    t3_environment_read: () => ({ label: "testbox", machine: { cpuUsedPercent: 7, memoryAvailableGb: 12, memoryTotalGb: 16, diskFreeGb: 80 } }),
    t3_thread_list: ({ cursor = 0, limit }) => { const l = [...T.threads.values()].reverse().map(view); return { threads: l.slice(cursor, cursor + limit), nextCursor: cursor + limit < l.length ? cursor + limit : null, total: l.length }; },
    t3_thread_read: ({ threadId, limit, afterPosition, itemId, textOffset = 0, maxCharsPerItem }) => {
      const t = need(threadId), cut = (i) => { const s = i.text ?? "", end = textOffset + maxCharsPerItem; return { ...i, text: s.slice(textOffset, end), textTruncated: s.length > end, nextTextOffset: s.length > end ? end : null }; };
      if (itemId) return { thread: view(t), recentRuns: [], items: t.items.filter((i) => i.itemId === itemId).map(cut), nextPosition: null, hasMore: false };
      const l = afterPosition === undefined ? t.items.slice(-limit) : t.items.filter((i) => i.position > afterPosition).slice(0, limit), end = l.at(-1)?.position ?? null;
      return { thread: view(t), recentRuns: [], items: l.map(cut), nextPosition: end, hasMore: afterPosition !== undefined && end !== null && end < t.items.length - 1, earlierPosition: l[0]?.position > 0 ? l[0].position : null };
    },
    t3_pending_request: ({ action, threadId, answers }) => {
      const t = need(threadId); if (action === "list") return { requestIds: t.request ? [t.request.id] : [] }; if (action === "read") return { requestId: t.request.id, questions: t.request.questions };
      T.answers = answers; t.items.findLast((i) => i.type === "user_input_request").status = "completed"; t.items.findLast((i) => i.type === "user_input_request").text = JSON.stringify({ answers, questions: t.request.questions }); t.request = null; t.waitingForInput = false; T.say(t, "assistant_message", "Thanks, carrying on."); t.status = "completed"; return { sequence: 1 };
    },
    t3_thread_send: ({ threadId, message }) => { const t = need(threadId); T.say(t, "user_message", message); t.status = "running"; return { threadId }; },
    t3_thread_launch: (a) => { const t = T.add({ projectId: a.projectId || "pj:scratch", title: a.title, status: "running", model: a.modelSelection?.model || "claude-opus-5-6" }); T.say(t, "user_message", a.message); return { threadId: t.threadId }; },
    t3_thread_interrupt: ({ threadId }) => { const t = need(threadId); t.status = "interrupted"; T.say(t, "run_interrupt_result", "Stopped"); return {}; },
    t3_thread_configure: ({ threadId, modelSelection }) => { need(threadId).model = modelSelection.model; return {}; },
  };
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, T.url); let raw = ""; for await (const c of req) raw += c;
    const send = (s, d, h = {}) => { res.writeHead(s, { "Content-Type": "application/json", ...h }); res.end(d === undefined ? "" : typeof d === "string" ? d : JSON.stringify(d)); };
    if (T.down) return req.socket.destroy();
    if (u.pathname === "/.well-known/oauth-authorization-server") return send(200, Object.fromEntries(["authorization", "token", "registration"].map((k) => [k + "_endpoint", `${T.url}/oauth/${k}`])));
    if (u.pathname === "/oauth/registration") return send(201, { client_id: "c1" });
    if (u.pathname === "/oauth/authorization") { const q = u.searchParams, code = "code" + ++seq; T.codes.set(code, q.get("code_challenge")); const back = new URL(q.get("redirect_uri")); if (T.deny) back.searchParams.set("error", "access_denied"); else back.searchParams.set("code", code); back.searchParams.set("state", q.get("state")); return send(302, "", { Location: back.href }); }
    if (u.pathname === "/oauth/token") { const q = new URLSearchParams(raw); if (crypto.createHash("sha256").update(q.get("code_verifier")).digest("base64url") !== T.codes.get(q.get("code"))) return send(400, { error: "invalid_grant" }); const token = "tok" + ++seq; T.tokens.add(token); return send(200, { access_token: token, token_type: "Bearer", expires_in: 3600 }); }
    if (u.pathname === "/oauth/mcp/revoke") { T.tokens.delete(new URLSearchParams(raw).get("token")); return send(200, {}); }
    if (u.pathname !== "/mcp") return send(404, {});
    if (!T.tokens.has((req.headers.authorization || "").slice(7))) return send(401, {});
    const m = JSON.parse(raw); if (m.id === undefined) return send(202);
    if (m.method === "initialize") return send(200, { jsonrpc: "2.0", id: m.id, result: { protocolVersion: m.params.protocolVersion, capabilities: {} } }, { "Mcp-Session-Id": "s1" });
    const { name, arguments: a } = m.params; T.calls.push([name, a]); let result;
    try { if (T.refuse?.[name]) throw new Error(T.refuse[name]); result = { structuredContent: tools[name](a), content: [] }; } catch (e) { result = { isError: true, content: [{ type: "text", text: JSON.stringify({ message: e.message }) }] }; }
    res.writeHead(200, { "Content-Type": "text/event-stream" }); res.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result })}\n\n`); // T3 may answer either way; the plain one is in initialize
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r)); T.url = "http://127.0.0.1:" + server.address().port; T.close = () => { server.close(); server.closeAllConnections(); };
  return T;
}
