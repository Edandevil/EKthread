// The panel's Effort slider says how slow the top levels are. Regression (v0.2.10, Classic, 2026-11-27):
// Max on GPT-6.2 Sol took 37-52 s before the first word, and nothing on the slider warned of it.
// Now checked against the React app's store (node-importable, no DOM). Run: npm test
import assert from 'node:assert/strict';

const { effortNote, EFFORT_HINT } = await import('../../../panel-app/src/lib/store.js');
assert.equal(EFFORT_HINT, 'Higher is smarter but slower.');
for (const level of ['max', 'ultra']) assert.match(effortNote(level), /much slower: answers can take a minute/i, `${level} warns`);
for (const level of ['off', 'low', 'medium', 'high', 'xhigh', '']) assert.equal(effortNote(level), EFFORT_HINT, `${level || 'automatic'} keeps the usual hint`);
console.log('effort hint tests: passed');
