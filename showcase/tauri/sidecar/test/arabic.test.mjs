// Arabic replies: the font that draws them is bundled and declared in every page that shows text (desktop.html for the
// overlay, onboarding.css for the panel and setup guide), with its licence and credit. Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const WOFF = 'onboarding/fonts/readex-pro-arabic.woff2';
assert.ok(fs.statSync(new URL(WOFF, root)).size > 10_000, 'the Arabic font file is bundled');
assert.ok(fs.statSync(new URL('onboarding/fonts/OFL-ReadexPro.txt', root)).size > 1000, 'with its licence text');
assert.match(fs.readFileSync(new URL('../THIRD_PARTY_NOTICES.md', root), 'utf8'), /Readex Pro/, 'and its credit');

for (const [file, url] of [['desktop.html', 'onboarding/fonts/readex-pro-arabic.woff2'], ['onboarding/onboarding.css', 'fonts/readex-pro-arabic.woff2']]) {
  const css = read(file);
  const face = (name) => new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*"${name}";[^}]*\\}`).exec(css)?.[0] ?? '';
  const letters = face('Orvix Arabic'), rtl = face('Orvix Arabic RTL');
  assert.ok(letters && rtl, `${file} declares both Arabic faces`);
  assert.ok(letters.includes(url) && rtl.includes(url), `${file}: both load the bundled file`);
  assert.ok(!/U\+0020/.test(letters), `${file}: the letters face leaves the space to Martian Mono`);
  assert.ok(/U\+0020/.test(rtl) && /U\+0600-06FF/.test(rtl), `${file}: the right-to-left face also takes the space`);
}
assert.match(read('onboarding/onboarding.css'), /--mono:\s*"Martian Mono",\s*"Orvix Arabic"/, 'the panel stack has the Arabic letters after Martian Mono');

// Where the overlay draws or lays out text, Arabic gets the font: the canvas stacks keep the Arabic faces
// literal; the DOM rules consume the --mono/--sans tokens whose stacks carry them in the same order (the token
// blocks are the scopes in design.md §1 — desktop.html's :root and onboarding.css's :root).
const js = (f) => read(`orvix/${f}`);
for (const f of ['glass.js', 'ink.js', 'agent.js', 'notch.js']) {
  assert.match(js(f), /"Martian Mono", "Orvix Arabic"/, `${f}: Arabic letters after Martian Mono`);
}
for (const f of ['agent-panel.js', 'agent-home.js', 'ask-bar.js']) {
  assert.match(js(f), /var\(--mono\)/, `${f}: mono text takes the --mono token`);
}
for (const f of ['agent-panel.js', 'agent-home.js']) {
  assert.match(js(f), /var\(--sans\)/, `${f}: sans text takes the --sans token`);
}
for (const scope of ['desktop.html', 'onboarding/onboarding.css', 'panel-app/src/theme.css']) {
  const css = read(scope);
  assert.match(css, /--mono:\s*"Martian Mono",\s*"Orvix Arabic"/, `${scope}: the mono stack has the Arabic letters after Martian Mono`);
  assert.match(css, /--sans:[^;]*"Orvix Arabic"/, `${scope}: the sans stack carries Arabic too`);
}
assert.match(js('core.js'), /R\.rtlFont = \(s, font\) => \(R\.rtl\(s\) \? String\(font\)\.replace\('"Martian Mono"', '"Orvix Arabic RTL", "Martian Mono"'\)/, 'right-to-left canvas text puts the Arabic face first');
assert.match(js('agent.js'), /const rf = R\.rtlFont\(line\.s, fontFor\(0\)\)/, 'the bubble draws Arabic lines with it');
assert.match(js('agent-panel.js'), /\.rp-body :dir\(rtl\) \{ font-family: "Orvix Arabic RTL"/, 'the card too, per paragraph');
assert.match(js('notch.js'), /\.nc-line:dir\(rtl\) \{ font-family: "Orvix Arabic RTL"/, 'and the capsule, per line');
assert.match(js('ask-bar.js'), /ta\.dir = 'auto'/, 'typing Arabic runs right to left');

console.log('arabic tests: passed');
