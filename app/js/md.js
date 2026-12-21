// Agent messages are Markdown. This draws the parts agents use, and nothing else: every character is escaped first, so a message can never add HTML of its own.
import { esc } from "./util.js";

const safeUrl = (u) => /^(https?:\/\/|mailto:)/i.test(u);
const link = (u, label) => (safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label);

function inline(src) {
  const kept = [], keep = (h) => `\u0000${kept.push(h) - 1}\u0000`; // finished pieces are set aside, so later rules never touch them
  let s = String(src).replace(/\u0000/g, "");
  s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (m, t, c) => keep(`<code>${esc(c.trim() || c)}</code>`));
  s = s.replace(/!?\[([^\]\n]+)\]\(<?([^\s)>]+)>?(?:\s+"[^"]*")?\)/g, (m, l, u) => keep(link(u, emphasis(esc(l)))));
  s = s.replace(/<?(https?:\/\/[^\s<>\u0000]*[^\s<>\u0000.,;:!?)'"\]])>?/g, (m, u) => keep(link(u, esc(u))));
  s = emphasis(esc(s));
  while (/\u0000\d+\u0000/.test(s)) s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => kept[i]);
  return s.replace(/ {2,}\n|\n/g, "<br>");
}
const emphasis = (s) => s
  .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<strong>$1</strong>")
  .replace(/(^|[^\w*])\*(?=[^\s*])([^*\n]*[^\s*])\*(?![\w*])/g, "$1<em>$2</em>")
  .replace(/(^|[^\w_])_(?=[^\s_])([^_\n]*[^\s_])_(?![\w_])/g, "$1<em>$2</em>")
  .replace(/~~(?=\S)([^~\n]*\S)~~/g, "<del>$1</del>");

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/, HEAD = /^ {0,3}(#{1,6})\s+(.*?)\s*#*$/, RULE = /^ {0,3}([-*_])( *\1){2,} *$/, QUOTE = /^ {0,3}> ?/;
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/, DIVIDER = /^ *\|?( *:?-+:? *\|)+ *(:?-+:? *)?$/;
const indent = (l) => /^\s*/.exec(l.replace(/\t/g, "    "))[0].length;
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const starts = (l, next) => FENCE.test(l) || HEAD.test(l) || RULE.test(l) || QUOTE.test(l) || ITEM.test(l) || (l.includes("|") && DIVIDER.test(next || ""));

function blocks(lines, depth) {
  let out = "", i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const f = FENCE.exec(l);
    if (f) {
      const body = [], end = new RegExp(`^ {0,3}${f[1][0]}{${f[1].length},}\\s*$`);
      for (i++; i < lines.length && !end.test(lines[i]); i++) body.push(lines[i]);
      i++; out += `<pre tabindex="0"><code>${esc(body.join("\n"))}</code></pre>`; continue;
    }
    const h = HEAD.exec(l);
    if (h) { out += `<div class="md-h" role="heading" aria-level="${Math.min(6, h[1].length + 1)}">${inline(h[2])}</div>`; i++; continue; }
    if (RULE.test(l)) { out += "<hr>"; i++; continue; }
    if (QUOTE.test(l) && depth < 8) {
      const body = [];
      for (; i < lines.length && QUOTE.test(lines[i]); i++) body.push(lines[i].replace(QUOTE, ""));
      out += `<blockquote>${blocks(body, depth + 1)}</blockquote>`; continue;
    }
    if (l.includes("|") && DIVIDER.test(lines[i + 1] || "")) {
      const head = cells(l), rows = [];
      for (i += 2; i < lines.length && lines[i].includes("|") && lines[i].trim(); i++) rows.push(cells(lines[i]));
      out += `<div class="md-t" tabindex="0"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, k) => `<td>${inline(r[k] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; continue;
    }
    const it = ITEM.exec(l);
    if (it && depth < 8) {
      const base = indent(l), num = /\d/.test(it[2]), li = [];
      while (i < lines.length) {
        const m = ITEM.exec(lines[i]);
        if (!m || indent(lines[i]) > base + 1 || indent(lines[i]) < base || /\d/.test(m[2]) !== num) break;
        const body = [m[3]];
        for (i++; i < lines.length; i++) { // the lines that belong to this item: indented ones, and plain text carried over from it
          const x = lines[i];
          if (!x.trim()) { if (indent(lines[i + 1] || "") > base && (lines[i + 1] || "").trim()) { body.push(""); continue; } break; }
          if (indent(x) <= base && (ITEM.test(x) || starts(x, lines[i + 1]))) break;
          body.push(indent(x) > base ? x.replace(/\t/g, "    ").slice(Math.min(indent(x), base + (num ? 3 : 2))) : x);
        }
        li.push(body);
        while (i < lines.length && !lines[i].trim() && ITEM.test(lines[i + 1] || "") && indent(lines[i + 1]) === base) i++;
      }
      const tag = num ? "ol" : "ul", from = num ? parseInt(it[2], 10) : 1;
      out += `<${tag}${num && from !== 1 ? ` start="${from}"` : ""}>${li.map((b) => { const t = /^\[([ xX])\]\s+/.exec(b[0]); if (t) b[0] = (t[1] === " " ? "☐ " : "☑ ") + b[0].slice(t[0].length); return `<li>${blocks(b, depth + 1).replace(/^<p>([\s\S]*?)<\/p>/, "$1")}</li>`; }).join("")}</${tag}>`; continue;
    }
    const p = [l];
    for (i++; i < lines.length && lines[i].trim() && !starts(lines[i], lines[i + 1]); i++) p.push(lines[i]);
    out += `<p>${inline(p.join("\n").trim())}</p>`;
  }
  return out;
}
export const md = (src) => blocks(String(src ?? "").replace(/\r\n?/g, "\n").split("\n"), 0);
