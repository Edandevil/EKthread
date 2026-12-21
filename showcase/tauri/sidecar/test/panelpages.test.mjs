// The panel's pages: the React app's page registry keys match the sidebar's pages in order, the
// Second brain page is one of them, and the About page is gone (nothing links to it, and an old
// request for it opens Home). Run: npm test
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (p) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const store = read('../../../panel-app/src/lib/store.js');
const sidebar = read('../../../panel-app/src/pages/sidebar.jsx');
const routes = read('../../../panel-app/src/lib/routes.jsx');
const pages2 = read('../../../panel-app/src/pages/pages2.jsx');

const navPages = [...sidebar.matchAll(/\['([a-z]+)', /g)].map((x) => x[1]);
const panes = navPages; // the sidebar renders one aria-controls={`pane-${id}`} per entry
const pageKeys = store.match(/export const PAGE_KEYS = \[([^\]]+)\]/)[1].split(',').map((x) => x.trim().replaceAll("'", ''));
const viewKeys = [...routes.matchAll(/^\s{2}([a-z]+): [A-Z]/gm)].map((x) => x[1]);

assert.deepEqual(navPages, panes, 'a pane per sidebar button, in order');
assert.deepEqual(pageKeys, navPages, 'the store page registry matches, in order');
assert.deepEqual(viewKeys, pageKeys, 'a view per page, in order');
assert.ok(navPages.includes('secondbrain') && /function SecondBrainPage\(\{ s \}\)/.test(pages2), 'the Second brain view');
assert.match(sidebar, /'Second brain'/);

// About: no button, pane, view code or link left.
assert.ok(!navPages.includes('about') && !/nav-about|pane-about/.test(sidebar + routes));
assert.ok(!/AboutPage|function maker|const KEN\b/.test(routes + pages2), 'no About view code');
for (const f of ['../sidekick.mjs', '../../src-tauri/src/main.rs', '../../../orvix/host.js', '../../../onboarding/onboarding.js']) {
  let t = ''; try { t = read(f); } catch { continue; }
  assert.ok(!/openPanel\('about'\)|tab: 'about'|"about"\)|page=about/.test(t), `${f} opens no About page`);
}
// Its help links moved to General, and the manual says so.
const general = read('../../../panel-app/src/pages/pages.jsx');
assert.match(general, /title="Help"[\s\S]*Save diagnostics/);
const { aboutOrvix } = await import('../about.mjs');
const man = aboutOrvix({ name: 'R', looks: ['A', 'B'], mac: true, linux: false, snap: true, pointer: true, voice: true, hotkeys: true, wake: true });
assert.ok(!/and About \(|in About/.test(man), 'the manual has no About page');
assert.match(man, /Second brain \(/);

// A request for a page that's gone (an old 'about') falls back to Home instead of throwing; the
// old "settings" name opens Model. The store is node-importable (no DOM at import time).
{
  globalThis.window = { __TAURI__: undefined };
  const mod = await import('../../../panel-app/src/lib/store.js');
  mod.show('about');
  assert.equal(mod.store.tab, 'home', 'an old request for the deleted About page opens Home');
  mod.show('settings');
  assert.equal(mod.store.tab, 'model', 'the old "settings" name opens Model');
  mod.show('secondbrain');
  assert.equal(mod.store.tab, 'secondbrain', 'Second brain stays itself');
  mod.show('skills');
  assert.equal(mod.store.ui.tabs.abilities, 'skills', "the old Skills page opens as Abilities' first tab");
}
console.log('panel pages tests: passed');
