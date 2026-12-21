import { test } from "node:test";
import assert from "node:assert/strict";
import { md } from "../app/js/md.js";

test("a message can never add HTML of its own", () => {
  for (const s of ['<img src=x onerror=alert(1)>', '`<b>`', '**<script>x</script>**', '[x](javascript:alert(1))', '[<img src=x>](https://a.b)', '[a](https://a.b/"onclick="x)', '```\n<iframe>\n```', '| <b> | x |\n|---|---|\n| <i> | y |', '# <svg onload=x>', '- <video>', 'https://a.b/"><script>', '\u0000' + '0\u0000 <b>']) {
    const h = md(s), tags = [...h.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>/gi)];
    for (const [, , tag, attrs] of tags) {
      assert.match(tag, /^(p|div|code|pre|strong|em|del|a|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|hr|br)$/, `${s} -> ${h}`);
      assert.match(attrs, /^( (class="[\w-]+"|tabindex="0"|role="heading"|aria-level="\d"|start="\d+"|href="(https?:|mailto:)[^"<>]*"|target="_blank"|rel="noopener noreferrer"))*$/, `${s} -> ${h}`);
    }
  }
});
test("what agents write", () => {
  assert.equal(md("Hi `a<b` and **bold** *it*"), "<p>Hi <code>a&lt;b</code> and <strong>bold</strong> <em>it</em></p>");
  assert.equal(md("snake_case_name and 2*3*4"), "<p>snake_case_name and 2*3*4</p>");
  assert.equal(md("- one\n- two\n  - deep\n- three"), "<ul><li>one</li><li>two<ul><li>deep</li></ul></li><li>three</li></ul>");
  assert.equal(md("2. b\n3. c"), '<ol start="2"><li>b</li><li>c</li></ol>');
  assert.match(md("intro:\n- a\n- b\n\nafter"), /^<p>intro:<\/p><ul>.*<\/ul><p>after<\/p>$/);
  assert.match(md("| a | b |\n|---|:-:|\n| 1 | 2 |"), /<th>a<\/th><th>b<\/th>.*<td>1<\/td><td>2<\/td>/);
  assert.equal(md("```js\nconst x = 1;\n\n**no**\n```"), '<pre tabindex="0"><code>const x = 1;\n\n**no**</code></pre>');
  assert.match(md("```\nnever closed"), /<pre/);
  assert.match(md("see https://a.b/c_d_e."), /href="https:\/\/a\.b\/c_d_e"[^>]*>https:\/\/a\.b\/c_d_e<\/a>\.<\/p>/);
  assert.match(md("[docs](https://a.b)"), /<a href="https:\/\/a\.b"/);
  assert.equal(md("[file](/abs/path.ts:3)"), "<p>file</p>");
  assert.equal(md("- [x] done"), "<ul><li>☑ done</li></ul>");
  assert.match(md("# T\ntext"), /class="md-h" role="heading" aria-level="2">T<\/div><p>text<\/p>/);
});
test("long and odd input stays quick", () => {
  const t = performance.now();
  for (const s of ["*".repeat(20000), "`".repeat(20001), "[".repeat(20000), "> ".repeat(5000) + "x", "- ".repeat(5000) + "x", "a_".repeat(20000), "|".repeat(5000) + "\n" + "|-".repeat(5000), "**a".repeat(8000), "https://" + "a".repeat(50000)]) md(s);
  assert.ok(performance.now() - t < 2000, `${Math.round(performance.now() - t)} ms`);
});
