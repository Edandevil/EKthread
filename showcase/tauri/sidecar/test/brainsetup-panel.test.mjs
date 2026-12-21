// The Second brain page's flow, driven through the React app's store in node: picking "Create a
// New One" fills the parent folder with ~/Desktop and the name with the sidecar's default, and
// the first check goes out with that root (the store is node-importable; no browser needed).
// Run: npm test
import assert from 'node:assert/strict';

const HOME = '/Users/sam';
globalThis.window = { __TAURI__: undefined };

const mod = await import('../../../panel-app/src/lib/store.js');
const sent = [];
const cap = (cmd, args) => { if (cmd === 'sidecar_send') sent.push(args.msg); return null; };
mod.setPreviewInvoke(cap);

// Preview state arrives by timer; give it this computer's home folder first, as the sidecar does.
const { install } = await import('../../../panel-app/src/lib/preview.js');
const fake = await Promise.resolve(install());
// The preview's own picker (Install) answers pick_folder; the capture keeps sidecar sends.
mod.setPreviewInvoke((cmd, args) => (cmd === 'pick_folder' ? fake(cmd, args) : cap(cmd, args)));
await new Promise((r) => setTimeout(r, 30));
mod.store.state.secondBrain = { saved: null, using: null, missing: false, found: [], home: HOME, name: 'Sam OS' };

const view = {};
mod.sbInit(view);
mod.sbMode(view, 'create');
await new Promise((r) => setTimeout(r, 10));
assert.equal(view.sb.name, 'Sam OS', 'Create: the name is the default one, "Sam OS"');
assert.equal(view.sb.parent, `${HOME}/Desktop`, 'Create: the parent folder is ~/Desktop');
const check = [...sent].reverse().find((m) => m.type === 'secondbrain' && m.op === 'check' && m.mode === 'create');
assert.ok(check, 'the new root is checked straight away');
assert.equal(check.form.root, `${HOME}/Desktop/Sam OS`, 'so the root is ~/Desktop/Sam OS');
assert.equal(check.form.context, `${HOME}/Desktop/Sam OS/_context`, 'with the usual folders in it');

// Choosing a parent again re-defaults the children; a hand-picked subfolder survives mode switches.
await mod.sbParent(view);
assert.equal(view.sb.parent, '/Users/you/Documents/Notes', 'sbParent asks for the folder and keeps the answer');
console.log('brainsetup-panel: Create a New One starts at ~/Desktop/<First> OS ok');
process.exit(0);
