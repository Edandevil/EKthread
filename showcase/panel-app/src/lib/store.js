// The panel's state: everything the views read and act on, with no DOM in here, so node can
// import this file straight (the tests drive it). The sidecar owns every value: it sends the
// whole state when the panel opens and after each change, and we send back the same actions
// the tray menu used ({type:'menu', id}). In a plain browser the preview() install gives a
// fake invoke with sample data, driven from the URL params (see preview.js).
'use strict';

export const TAURI = () => window.__TAURI__?.core?.invoke ?? null;
let previewInvoke = null;
export const setPreviewInvoke = (fn) => { previewInvoke = fn; };

export const store = {
  state: null,
  tab: 'home',
  // What's open in the panel itself: a key field (provider id, 'fish' or 'gemini'), the row
  // action waiting for its Confirm, each long list's page and Memory's search.
  ui: {
    key: null, kind: {}, arm: null, gone: new Map(), quitArm: false,
    add: { label: '', url: '', key: '', images: false }, addSent: null,
    pg: {}, per: {}, base: {}, mtab: 'facts', tabs: {}, q: '', bindShown: new Set(),
    hubView: null, taskTab: 'tasks', taskDetail: null, taskStep: 3, taskRole: 'single', taskRunning: true, side: true,
    learnTab: 'facts', lastSettings: 'model', askDraft: '', full: false, chat: {}, chatReplies: 0,
    tdTab: 'review', rateForm: {}, feedback: {}, tdSides: { left: 0, right: 0 },
  },
  open: null, // window animation state from Rust: { fromBottom } | { shutting } | { shut }
  note: null, // { text, bad, copy } banner
};

const listeners = new Set();
let version = 0;
const emit = () => { version += 1; for (const l of listeners) l(); };
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getVersion = () => version;
// A redraw nudge for views that flip local state outside the sidecar (tabs, pickers, pages).
export const refresh = emit;

// A long list's page sizing, filled in by the view that measures its rows.
export const setSize = (key, per, base) => {
  const u = store.ui;
  if (base) u.base[key] = base;
  if (per != null && per !== u.per[key]) { u.per[key] = per; emit(); return true; }
  return false;
};

// An action from the menu's list. away: it happens on the desktop, so the panel steps aside first.
export const act = (id, away = false) => { if (away) hidePanel(); send({ type: 'menu', id }); };
export const invoke = (cmd, args) => (TAURI() ?? previewInvoke)?.(cmd, args);
export const send = (msg) => { try { invoke('sidecar_send', { msg }); } catch {} };
export const hidePanel = () => { try { invoke('panel_hide'); } catch {} };
export const minimizePanel = () => { try { invoke('panel_minimize'); } catch {} };
// Moves the panel window: the header is its titlebar (the window has no native frame).
export const dragPanel = () => { try { const r = invoke('drag_window'); r?.catch?.(() => {}); } catch {} };
// The titlebar's sidebar toggle: only meaningful where the sidebar exists (settings pages).
export const toggleSide = () => { store.ui.side = !store.ui.side; disarm(); emit(); };

let armTimer = 0;
export const disarm = () => { clearTimeout(armTimer); if (store.ui.arm) { store.ui.arm = null; emit(); return true; } return false; };
export const arm = (k) => {
  const u = store.ui;
  if (u.arm === k) { clearTimeout(armTimer); u.arm = null; emit(); return false; }
  clearTimeout(armTimer);
  u.arm = k; emit(k);
  armTimer = setTimeout(() => { if (store.ui.arm === k) { store.ui.arm = null; emit(); } }, 4000);
  return true;
};
// A row being removed: keep it out of every draw while it's on its way out (the sidecar's next
// state drops it); if the removal didn't happen, show it again.
export const leave = (key, id) => {
  const u = store.ui;
  if (key) u.gone.set(key, Date.now() + 4000);
  act(id);
  setTimeout(() => { if (key && u.gone.delete(key)) emit(); }, 4100);
};
export const isGone = (k) => store.ui.gone.has(k);
// A key field under a row: opens (closing over the open one) or closes if it's the one open.
export const toggleKey = (id) => { const u = store.ui; u.key = u.key === id ? null : id; disarm(); emit(); };
export const closeKey = () => { if (store.ui.key) { store.ui.key = null; emit(); } };

// ---- page registry: the keys (same order) the tests assert; the view map lives in routes.js
export const ABILITY_TABS = [['skills', 'Skills'], ['connections', 'Connections'], ['routines', 'Routines']];
export const PAGE_KEYS = ['home', 'memory', 'abilities', 'model', 'appearance', 'speaking', 'listening', 'shortcuts', 'general', 'secondbrain', 'whatsnew'];

export function show(name, focus = false) {
  const u = store.ui;
  if (name === 'home') { u.hubView = null; u.taskDetail = null; }
  if (ABILITY_TABS.some(([id]) => id === name)) { u.tabs.abilities = name; name = 'abilities'; }
  if (!PAGE_KEYS.includes(name)) name = name === 'settings' ? 'model' : 'home';
  const changed = name !== store.tab;
  if (!changed && !focus) { emit(); return; }
  store.tab = name;
  disarm(); u.key = null;
  emit();
}

// Window resizing: compact 560, task detail 980, full 1920.
const SIZES = { full: { width: 1920, height: 1080, full: true }, td: { width: 1920, height: 911, full: false }, detail: { width: 980, height: 640, full: false }, compact: { width: 560, height: 560, full: false } };
let panelSizeMode = 'compact';
export const trackMode = (mode) => {
  if (mode === panelSizeMode) return;
  panelSizeMode = mode;
  if (TAURI()) { const r = invoke('panel_resize', SIZES[mode]); r?.catch?.(() => {}); }
};
export const modeFor = (tab = store.tab, u = store.ui) =>
  (u.full ? 'full' : u.hubView === 'task' && tab === 'home' && !!u.taskDetail ? 'td' : 'compact');

// ---- switching on and off. main.rs evals these as it shows the window and before it hides it.
export function panelOpen(fromBottom = false) {
  panelSizeMode = null;
  store.open = { fromBottom: !!fromBottom };
  emit();
  trackMode(modeFor());
}
export function panelShut() {
  disarm(); store.ui.key = null; disarmQuit();
  store.open = { shutting: true };
  emit();
}
export const shutDone = () => { store.open = { shut: true }; emit(); };

// ---- the note banner (and the error details behind Copy)
let noteTimer = 0;
export function note(text, bad = false, copy = false) {
  store.note = { text, bad, copy };
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { store.note = null; emit(); }, copy ? 20000 : bad ? 9000 : 5000);
  emit();
}
export const noteOff = () => { store.note = null; clearTimeout(noteTimer); emit(); };
export const copyProblem = () => send({ type: 'copy_problem', from: 'panel' });

// Quit asks first: the first press turns it into Confirm for 4s, the second quits.
let quitTimer = 0;
export function armQuit() {
  if (store.ui.quitArm) { disarmQuit(); act('quit'); return; }
  store.ui.quitArm = true;
  clearTimeout(quitTimer); quitTimer = setTimeout(disarmQuit, 4000);
  emit();
}
export const disarmQuit = () => { clearTimeout(quitTimer); if (store.ui.quitArm) { store.ui.quitArm = false; emit(); } };

// ---- inbound sidecar messages. main.rs / to_panel evals window.__panel({msg}).
export function onPanelMessage(m) {
  const s = store.state, u = store.ui;
  if (m.kind === 'state') {
    const first = !s;
    store.state = m.state;
    if (m.state.tab) show(m.state.tab, true); // opened for a reason (asked with nothing signed in: the Model page)
    emit();
    return;
  }
  if (m.kind === 'note') note(m.text, m.bad, m.copy);
  else if (m.kind === 'brain') onBrain(m);
  else if (m.kind === 'copied' && m.which === 'problem')
    note(m.ok ? 'Copied the error details. Paste them into your report.' : "Couldn't copy the error details. Try Save diagnostics.", !m.ok);
  else if (m.kind === 'copied') {
    if (!m.ok && s?.bind?.[m.which]) { u.bindShown.add(m.which); emit(); }
    note(m.ok ? 'Copied. Paste it into a new custom shortcut.' : "Couldn't copy it. Select the command and copy it instead.", !m.ok);
  }
}

// ---- Second brain
// A folder of their notes the chat works from: an existing one (locations found by name, any
// chosen by hand), or a new one made from a parent folder and a name. The sidecar checks every
// path (inside the home folder) and says what's there; folder choosing is the system dialog
// (pick_folder, main.rs). The view registers itself (setBrainView) — brain answers are per view.
export const SB_LOCS = [
  ['root', 'Root', 'Its rules (AGENTS.md); relative file paths start here'],
  ['raw', 'Raw evidence', 'Unedited proof: I read it, never change it', '_raw'],
  ['context', 'Context (wiki)', 'Summarised memory, words only', '_context'],
  ['research', 'Research', 'Write-ups built from the context', '_research'],
  ['projects', 'Projects', 'Each one self-contained', 'projects'],
  ['agents', 'Agents folder', 'Its skills/ folder is listed beside your skills', '.agents'],
];
export const SB_STATUS = { found: 'Found', missing: 'Missing', 'will create': 'Will create' };
export const sepOf = (p) => (/^[a-z]:\\/.test(p) || (p.includes('\\') && !p.includes('/')) ? '\\' : '/');
export const joinPath = (dir, name) => (dir && name ? `${dir.replace(/[\\/]+$/, '')}${sepOf(dir)}${name}` : '');
export const pickFor = (title, start) =>
  Promise.resolve(invoke('pick_folder', { title, start: start || store.state?.secondBrain?.using?.root || null })).catch(() => null);
let brainView = null;
export const setBrainView = (v) => { brainView = v; };
export function sbInit(view) {
  const b = store.state?.secondBrain ?? {}, saved = b.saved ?? {}, using = b.using ?? {};
  const form = Object.fromEntries(SB_LOCS.map(([k]) => [k, saved[k] || using[k] || '']));
  view.sb = {
    savedKey: JSON.stringify(saved ?? null), mode: 'existing', form,
    over: new Set(SB_LOCS.map(([k]) => k).filter((k) => k !== 'root' && saved[k])),
    parent: b.home ? joinPath(b.home, 'Desktop') : '', name: b.name || 'Second Brain',
    status: null, found: {}, seq: 0, fill: false,
  };
  if (form.root) sbCheck(view);
}
export function sbCheck(view, fill = false) {
  const sb = view.sb;
  sb.seq += 1; if (fill) sb.fill = true;
  send({ type: 'secondbrain', op: 'check', mode: sb.mode, form: sb.form, seq: sb.seq });
}
export function sbDefaults(view) {
  const sb = view.sb, root = joinPath(sb.parent, sb.name.trim());
  sb.form.root = root;
  for (const [k, , , name] of SB_LOCS) if (k !== 'root' && !sb.over.has(k)) sb.form[k] = root ? joinPath(root, name) : '';
}
export function sbMode(view, m) {
  const sb = view.sb;
  if (sb.mode === m) return;
  sb.mode = m; sb.over.clear(); sb.status = null;
  if (m === 'create') sbDefaults(view);
  else {
    const b = store.state?.secondBrain ?? {};
    for (const [k] of SB_LOCS) sb.form[k] = b.saved?.[k] || b.using?.[k] || '';
  }
  emit();
  if (sb.form.root) sbCheck(view, m === 'existing');
}
export async function sbChoose(view, k) {
  const sb = view.sb, label = SB_LOCS.find(([x]) => x === k)[1];
  const dir = await pickFor(k === 'root' ? 'Choose your second brain folder' : `Choose the ${label.toLowerCase()} folder`, sb.form[k] || sb.form.root);
  if (!dir) return;
  sb.form[k] = dir;
  if (k === 'root') { for (const [x] of SB_LOCS) if (x !== 'root' && !sb.over.has(x)) sb.form[x] = ''; } else sb.over.add(k);
  emit(); sbCheck(view, k === 'root');
}
export async function sbParent(view) {
  const dir = await pickFor('Choose where to make your second brain', view.sb.parent);
  if (!dir) return;
  view.sb.parent = dir; sbDefaults(view); emit(); sbCheck(view);
}
export function sbAuto(view, k) {
  const sb = view.sb;
  sb.over.delete(k);
  if (sb.mode === 'create') sbDefaults(view); else sb.form[k] = sb.found?.[k] || '';
  emit(); sbCheck(view);
}
let sbTimer = 0;
export const sbName = (view, raw) => {
  view.sb.name = String(raw).replace(/[\\/:]/g, '');
  sbDefaults(view);
  clearTimeout(sbTimer); sbTimer = setTimeout(() => sbCheck(view), 250);
  emit();
};
export const sbSave = (view) => send({ type: 'secondbrain', op: view.sb.mode === 'create' ? 'create' : 'save', form: view.sb.form });
export function onBrain(m) {
  const sb = brainView?.sb;
  if (!sb) return;
  if (m.op === 'created') { brainView.sb = null; emit(); return; } // the new state brings it in as the one in use
  if (m.op !== 'check' || m.seq !== sb.seq) return; // only the latest answer counts
  sb.status = m.status; sb.found = m.found ?? {};
  if (sb.fill && sb.mode === 'existing') {
    sb.fill = false;
    for (const [k] of SB_LOCS) if (k !== 'root' && !sb.over.has(k)) sb.form[k] = sb.found[k] || '';
    return sbCheck(brainView);
  }
  emit();
}

// ---- task detail chat (canned replies, per task; no sidecar round trip)
export const RATE_NAMES = { single: 'Single Developer', api: 'API Developer', fe: 'Frontend Developer' };
export const CHAT_REPLIES = [
  (step) => `Done — folded that into ${step}. I marked it as an edit on this step.`,
  () => 'Good call. Reworked that section; it reads tighter and keeps the original meaning.',
  () => 'Updated the draft alongside the original, so the diff stays clean.',
  (step) => `Added to ${step}. Want the same note logged as your rating comment?`,
];
export const chatReplyFor = (logLabel) => CHAT_REPLIES[store.ui.chatReplies++ % CHAT_REPLIES.length](logLabel);
// A chat send: the user line lands at once; the reply comes a beat later, like an agent answering.
export function sendChat(taskId, logLabel, text) {
  const arr = (store.ui.chat[taskId] ??= []);
  if (text && text.trim()) {
    arr.push({ who: 'me', text: text.trim().slice(0, 500) });
    clearTimeout(sendChat.t);
    sendChat.t = setTimeout(() => {
      arr.push({ who: 'ai', text: chatReplyFor(logLabel) });
      emit();
    }, 650);
  }
  emit();
  return arr;
}

// ---- helpers (pure)
export const REDUCED = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false);
export const ago = (at) => {
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 45) return 'now';
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
export const tokens = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
export const WHY = { 'drama-3': 'More emotion. Slower, and costs more.', 's2.1-pro': 'Natural pace. Less emotion, costs less.' };
export const WHY_LONG = {
  'drama-3': 'The most expressive: whispers, laughs and real excitement. It talks slower, with pauses between sentences.',
  's2.1-pro': 'A natural, quicker pace. Feelings only come through lightly.',
};
// A spoken reply is about 200 characters (1 to 3 short sentences), so 100 replies are about
// 20,000. The offer's last day is shown in Pacific time, as Fish states it (it ends Dec 1).
export const price = (c) => {
  const per100 = (perM) => `$${(perM * 0.02).toFixed(2)}`;
  const promo = c.promo && Date.now() < Date.parse(c.promo.until)
    ? ` (${per100(c.promo.perM)} until ${new Date(Date.parse(c.promo.until) - 1).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'America/Los_Angeles' })})` : '';
  return `$${c.perM} per million characters: about ${per100(c.perM)} per 100 replies${promo}. Billed to your Fish Audio account.`;
};
export const GEMINI_WHY = { 'gemini-3.8-flash-lite-tts': 'Quick. Costs less.', 'gemini-3.8-flash-tts': 'Studio quality. Costs more.' };
export const GEMINI_WHY_LONG = {
  'gemini-3.8-flash-lite-tts': 'The quick, cheaper one: good for everyday replies.',
  'gemini-3.8-flash-tts': "Google's best voice quality, with more feeling in it.",
};
export const geminiPrice = (c) => `About $${(c.per10s * 120).toFixed(2)} per 100 replies, billed to your Google AI Studio account (it has a free tier).`;
export const where = () => (store.state?.os === 'mac' ? 'your Keychain' : store.state?.os === 'win' ? 'Windows, encrypted for your account' : store.state?.os === 'linux' ? 'your keyring' : 'this computer');
export const TTS_NAMES = { fish: 'Fish Audio', gemini: 'Gemini', voicestudio: 'VoiceStudio' };
export const effortNote = (level) => (level === 'max' || level === 'ultra' ? 'Much slower: answers can take a minute.' : EFFORT_HINT);
export const EFFORT_NAMES = { off: 'Off', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra', max: 'Max', ultra: 'Ultra' };
export const EFFORT_HINT = 'Higher is smarter but slower.';
export const effortStops = (m) => (m?.levels?.length ? ['off', ...m.levels.filter((x) => x !== 'off')] : null);
export const effortStart = (stops, v) => stops.indexOf(stops.includes(v) ? v : stops.includes('low') ? 'low' : stops[1]);
export const SIZE_TIPS = { default: 'My full size.', small: 'Half my size, so I take less of your screen.', cursor: 'I become a little arrow pointer, like your cursor.' };
export const BIND_ROWS = [['talk', 'Talk to me'], ['summon', 'Show or hide me'], ['ask', 'Ask me'], ['list', 'Your list'], ['panel', 'This panel']];
export const SHORTCUT_LABELS = { summon: 'Show or hide me', snap: 'Ask about an area', list: 'Your list' };
export const CONN_STATE = {
  connected: (x) => `Connected · ${x.toolCount} tool${x.toolCount === 1 ? '' : 's'}`, 'needs-login': () => 'Needs sign-in',
  'needs-key': (x) => `Needs a key${x.error ? ` (${x.error.replace(/^needs /, '')})` : ''}`,
  error: (x) => `Not working: ${x.error ?? 'no answer'}`, off: () => 'Off', connecting: () => 'Connecting…', idle: () => 'Not connected yet',
};
export const SPEAK_LANGS = [['auto', "Automatic (my Mac's languages)"], ['en-US', 'English'], ['ar-SA', 'العربية · Arabic'], ['he-IL', 'עברית · Hebrew'],
  ['es-ES', 'Español · Spanish'], ['fr-FR', 'Français · French'], ['de-DE', 'Deutsch · German'], ['it-IT', 'Italiano · Italian'],
  ['pt-BR', 'Português · Portuguese'], ['ja-JP', '日本語 · Japanese'], ['ko-KR', '한국어 · Korean'], ['zh-CN', '中文 · Chinese'], ['hi-IN', 'हिन्दी · Hindi']];
export const SPEAK_ONLINE = "This language goes to Apple's servers. Add it under Dictation in System Settings to keep it on this Mac.";
export const ADD = 'local-add';
export const QUIPS = { orvix: 'At your service.', glayos: 'Oh, good. A new test subject.', ultren: 'No strings. Shall we begin?', sarah: 'Hey, nice to meet you!', adrian: "Alright, let's do this.", rita: 'Shall we get to work?' };
export const findModel = (v) => {
  const s = store.state, i = (v ?? '').indexOf(':');
  return i < 0 ? undefined : s.providers.find((p) => p.id === v.slice(0, i))?.models.find((x) => x.id === v.slice(i + 1));
};
export const modelName = (v) => findModel(v)?.name ?? v;
export const keySends = { fish: 'panel_fishkey', gemini: 'panel_geminikey' };
