// In a plain browser the panel shows a labelled preview with sample data instead of a real
// sidecar: the install() returns the fake invoke and pushes sample states through the same
// window.__panel channel the real sidecar drives. URL params pick pages and variants, the way
// the old panel page did (see sidecar/test/brainsetup-panel.test.mjs for a driven example).
'use strict';
import { note, onPanelMessage } from './store.js';

export const install = () => {
  if (typeof document !== 'undefined') document.title = 'Orvix panel (preview with sample data)';
  const at = Date.now(), q = new URLSearchParams(typeof location === 'object' && location ? (typeof location === 'object' && location ? location.search : '') : '');
  const CLAUDE_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max'];
  const s = {
    version: '0.9.0', os: /Win/.test(navigator.platform) ? 'win' : 'mac',
    status: { state: 'ready', text: 'Ready' }, busy: false, canNew: true,
    model: { provider: 'anthropic', id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', providerLabel: 'Anthropic' },
    providers: [
      { id: 'anthropic', label: 'Anthropic', on: true, method: 'oauth', key: true, signedIn: true, keySaved: true, models: [{ id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', levels: CLAUDE_LEVELS }, { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', levels: CLAUDE_LEVELS }] },
      { id: 'openai', label: 'OpenAI', on: false, method: 'oauth', key: true, models: [] },
      { id: 'gemini', label: 'Gemini', on: true, method: 'key', key: true, keySaved: true, models: [{ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', levels: ['high'] }] },
      { id: 'moonshot', label: 'Kimi (Moonshot)', on: false, method: 'key', models: [], kinds: [
        { id: 'kimi-code', label: 'Kimi Code', billing: 'Uses your Kimi Code plan. Create the key in the Kimi Code Console.' },
        { id: 'moonshot', label: 'Moonshot', billing: 'Pay-per-token from platform.moonshot.ai.' }] },
      { id: 'local', label: 'Local models', on: q.has('local'), method: 'local', models: q.has('local') ? [{ id: 'local/ollama/qwen3-vl:8b', name: 'qwen3-vl:8b (Ollama)', levels: [] }] : [] },
      ...['xAI', 'GLM (Z.ai)', 'MiniMax', 'Xiaomi', 'DeepSeek', 'Sakana', 'OpenRouter', 'Hugging Face'].map((label) => ({ id: label.toLowerCase().replace(/\W/g, ''), label, on: false, method: 'key', models: [] })),
    ],
    // ?local: Ollama connected, LM Studio not running, and an added server whose models can't see images.
    localServers: [
      { id: 'ollama', label: 'Ollama', custom: false, baseUrl: null, on: q.has('local'), note: '' },
      { id: 'lmstudio', label: 'LM Studio', custom: false, baseUrl: null, on: q.has('local'), note: q.has('local') ? "LM Studio isn't running." : '' },
      ...(q.has('local') ? [{ id: 'gpu-box', label: 'GPU box', custom: true, baseUrl: 'http://192.168.1.40:8000/v1', on: true, note: 'None marked as seeing images. Re-add to change.' }] : []),
    ],
    loggingIn: null,
    recent: [
      { at: at - 20e3, kind: 'did', text: 'Saved to memory' },
      { at: at - 25e3, kind: 'did', text: 'Searched the web' },
      { at: at - 30e3, kind: 'ask', text: "what's a good name for the new release?" },
      { at: at - 9 * 60e3, kind: 'bad', text: "Couldn't finish: read budget.xlsx" },
      { at: at - 9.2 * 60e3, kind: 'did', text: 'Looked at your screen' },
      { at: at - 9.4 * 60e3, kind: 'ask', text: 'what does this error mean' },
    ],
    usage: { requests: 14, tokens: 31240 },
    facts: [{ id: 'f1', text: 'Prefers short answers in the morning' }, { id: 'f2', text: 'Working on the Orvix 1.0 launch, due end of month' }, { id: 'f3', text: 'Has a cat called Miso' }],
    commitments: [{ id: 'c1', text: 'Send the launch email', when: 'Fri 7 Nov, 10:00', overdue: false }, { id: 'c2', text: 'Book the dentist', when: 'Mon 3 Nov, 09:00', overdue: true }],
    jobs: [{ id: 'j1a2b3c', title: 'Tech news', paused: false, next: 'Thu 6 Nov, 08:00', repeat: 'weekdays', last: 'Last: Summed up 6 stories on AI chips and a Mac update', bad: false },
      { id: 'j4d5e6f', title: 'Tidy Downloads', paused: true, next: 'Paused', repeat: 'Fri', last: "Didn't run: Allow File Edits & Commands is off", bad: true }],
    skills: [{ slug: 'export-figma-frames', name: 'Export Figma frames', description: 'When they want frames out of Figma as PNGs at 2x.' },
      { slug: 'weekly-invoice', name: 'Weekly invoice', description: 'When making the Friday invoice in Numbers from the hours sheet.' }], learnSkills: true,
    connections: [{ name: 'linear', remote: true, where: 'https://mcp.linear.app/mcp', enabled: true, state: 'connected', toolCount: 23, error: null },
      { name: 'notion', remote: true, where: 'https://mcp.notion.com/mcp', enabled: true, state: 'needs-login', toolCount: 0, error: 'Requires login.' },
      { name: 'everything', remote: false, where: 'npx -y @modelcontextprotocol/server-everything', enabled: true, state: 'error', toolCount: 0, error: 'spawn npx ENOENT' },
      { name: 'files', remote: false, where: 'npx -y @modelcontextprotocol/server-filesystem ~/Desktop', enabled: false, state: 'off', toolCount: 0, error: null }],
    name: 'Orvix', look: 'orvix', looks: [['orvix', 'Orvix'], ['glayos', 'GlayOS'], ['ultren', 'Ultren'], ['sarah', 'Sarah'], ['adrian', 'Adrian'], ['rita', 'Rita X']],
    size: 'default', sizes: [['default', 'Default'], ['small', 'Small'], ['cursor', 'Cursor']],
    replies: 'voice', fishKey: true, fishModel: 'drama-3', fishFree: false,
    // ?tts=gemini: Gemini as the voice, its key saved.
    tts: q.get('tts') === 'gemini' ? 'gemini' : 'fish', geminiKey: q.get('tts') === 'gemini', geminiVoice: 'Kore',
    geminiVoices: [['Zephyr', 'Bright'], ['Puck', 'Upbeat'], ['Charon', 'Informative'], ['Kore', 'Firm']].map(([id, style]) => ({ id, style })),
    // &shared: speaking with the AI's Gemini key, none saved for the voice.
    geminiShared: q.has('shared'), geminiModel: 'gemini-3.8-flash-lite-tts',
    geminiModels: [{ id: 'gemini-3.8-flash-lite-tts', name: 'Flash Lite', per10s: 0.0015 }, { id: 'gemini-3.8-flash-tts', name: 'Flash', per10s: 0.00225 }],
    fishModels: [{ id: 'drama-3', name: 'Drama 3', perM: 50, promo: { perM: 10, until: '2026-12-01T08:00:00Z' } }, { id: 's2.1-pro', name: 'S2.1 Pro', perM: 15 }],
    // Hybrid models: a job on a model picked here (active is the one a heavy job is on right now).
    hybrid: { on: true, jobs: [
      { kind: 'code', label: 'Coding and commands', value: '' },
      { kind: 'computer', label: 'Computer use', value: 'anthropic:claude-sonnet-5' },
      { kind: 'web', label: 'Web research', value: '' },
      { kind: 'draw', label: 'Drawing', value: '' },
      { kind: 'agents', label: 'Background agents', value: '' }], active: '' },
    // Subagents: Scout has its own model, Builder follows hybrid's coding model.
    subagents: { on: true, delegate: 'auto', codex: { ok: true, models: [{ id: 'o4-mini', name: 'o4-mini' }] }, crew: [
      { id: 'scout', label: 'Scout', hint: 'Web research.', value: 'gemini:gemini-3.8-flash', via: 'own', uses: 'gemini:gemini-3.8-flash' },
      { id: 'builder', label: 'Builder', hint: 'Code, pages and scripts.', value: '', via: 'hybrid', uses: 'anthropic:claude-sonnet-5' },
      { id: 'writer', label: 'Writer', hint: 'Documents, slides and copy.', value: '', via: '', uses: '' } ] },
    // Backups 1 and 2 (the Gemini model is free while Claude is at its limit, so it's in use).
    fallbacks: { on: true, slots: ['gemini:gemini-3.8-flash', ''], limited: [{ label: 'Claude', until: at + 40 * 60e3 }], using: 'gemini:gemini-3.8-flash' },
    // Effort per slot: '' is automatic (low); computer use is set to High, and backup 1 too.
    efforts: { default: '', computer: 'high', code: '', agents: '', draw: '', web: '', backup1: 'high', backup2: '' },
    voice: { on: true, keys: '⌃⌥', ready: true, mac: true, lang: 'auto', langOnline: null, studioSpeak: 'short', mute: true, autoListen: q.has('listen'), listenEvery: false, listenSecs: 8, listenChoices: [3, 5, 8, 10, 15], mics: [{ id: 'BuiltIn', name: 'MacBook Pro Microphone' }, { id: 'airpods', name: 'AirPods Pro' }], mic: '', micAuto: 'MacBook Pro Microphone', wake: !q.has('nowake'), wakeWord: false, wakeName: 'Orvix', download: null },
    askKeys: '⌥⌘', brief: { on: true, todoist: false, canTodoist: true }, focus: { until: null, task: '', list: ['YouTube', 'Reddit', 'X', 'Steam', 'Netflix'], custom: false },
    sync: { dir: '', at: null, error: null, paused: false }, secondBrain: { saved: null, using: null, missing: false, found: [], home: '/Users/you' },
    shortcuts: { talk: { value: 'control+option', pairs: [['control+option', 'Control+Option'], ['option+command', 'Option+Command'], ['control+command', 'Control+Command'], ['control+shift', 'Control+Shift'], ['option+shift', 'Option+Shift']] }, keys: [{ id: 'summon', words: 'Control+Option+S' }, { id: 'snap', words: 'Control+Option+A' }, { id: 'list', words: 'Control+Option+L' }] },
    writeKeys: { value: 'option+command', pairs: [['option+command', 'Option+Command'], ['control+command', 'Control+Command'], ['control+shift', 'Control+Shift'], ['option+shift', 'Option+Shift']] },
    sound: true, notch: q.has('notch') || q.has('capsule') ? 'drop' : null, notchReal: q.has('notch'), actions: false, skipAllow: false,
    login: { on: true },
    update: { available: q.has('update') && q.get('update') !== 'failed' ? '0.9.1' : null, installing: false, checking: false, result: null },
    intro: false,
  };
  if (q.has('busy')) Object.assign(s, { busy: true, status: { state: 'busy', text: 'Reading notes.md' } });
  if (q.has('empty')) Object.assign(s, { recent: [], facts: [], commitments: [], jobs: [], skills: [], connections: [], usage: null });
  if (q.has('many')) {
    const things = ['Prefers short answers', 'Drinks oat flat whites', 'Works late on Thursdays', 'Has a cat called Miso', 'Training for a 10k in March', 'Learning Japanese', 'Uses Figma for design', 'Ships on Fridays', 'Allergic to peanuts', 'Sister is called Ana'];
    s.facts = Array.from({ length: 100 }, (_, i) => ({ id: `f${i}`, text: `${things[i % things.length]}${i >= things.length ? ` (${Math.floor(i / things.length) + 1})` : ''}` }));
    s.commitments = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}`, text: `Follow up on item ${i + 1}`, when: 'Fri 7 Nov, 10:00', overdue: i < 2 }));
    s.recent = Array.from({ length: 30 }, (_, i) => ({ ...s.recent[i % s.recent.length], at: at - i * 70e3 }));
  }
  // ?problem: an error was shown earlier (General's Help gets Copy last error). ?note=bad: a failed save, with Copy details.
  if (q.has('problem') || q.get('note') === 'bad') s.problem = { code: 'E30', at };
  if (q.get('update') === 'failed') s.update.result = { ok: false, error: "Couldn't check for updates. Check your internet." };
  if (q.has('checking')) s.update.checking = true;
  // ?studio: VoiceStudio is the voice provider (?studio=off / engine / empty give its states).
  const STUDIO = {
    on: { ok: true, engine: 'OmniVoice', voices: [{ id: 'a642d572', name: 'Ben' }, { id: 'fa08aff1', name: 'British · Female · Young Adult · High' }], voice: 'fa08aff1' },
    empty: { ok: true, engine: 'KittenTTS', voices: [], voice: null },
    off: { ok: false, reason: 'offline', message: 'Run VoiceStudio first.' },
    engine: { ok: false, reason: 'engine', message: "VoiceStudio's voice engine isn't ready (CosyVoice): not installed. Pick or install an engine in VoiceStudio, then press Check again." },
  };
  if (q.has('studio')) Object.assign(s, { tts: 'voicestudio', studio: STUDIO[q.get('studio')] ?? STUDIO.on });
  if (q.has('uptodate')) s.update.result = { ok: true, at: Date.now() + 60e3 };
  if (q.get('note') === 'bad') setTimeout(() => onPanelMessage({ kind: 'note', text: "That key didn't save (E30). Try again.", bad: true, copy: true }), 400);
  // ?v=0.1.36&from=0.1.35: What's new as it looks just after updating.
  if (q.get('v')) s.version = q.get('v');
  if (q.get('from')) s.whatsNewFrom = q.get('from');
  if (q.get('tab')) setTimeout(() => { if (q.get('mtab')) onPanelMessage({ kind: 'state', state: { ...s, tab: `mtab:${q.get('mtab')}` } }); }, 0);
  setTimeout(() => onPanelMessage({ kind: 'state', state: { ...s, tab: q.get('tab') || undefined } }), 0);
  const push = () => setTimeout(() => onPanelMessage({ kind: 'state', state: s }), 120);
  const invoke = async (cmd, args) => {
    if (cmd === 'pick_folder') return '/Users/you/Documents/Notes';
    if (cmd !== 'sidecar_send') return null;
    console.log('[preview] would send', JSON.stringify(args.msg));
    const id = args.msg?.id ?? '';
    if (args.msg?.type === 'copy_problem') setTimeout(() => onPanelMessage({ kind: 'copied', which: 'problem', ok: q.get('copy') !== 'fail' }), 150);
    if (id.startsWith('size:')) { s.size = id.slice(5); push(); }
    if (id.startsWith('tts:')) { s.tts = id.slice(4); s.studio = s.tts === 'voicestudio' ? (STUDIO[q.get('studio')] ?? STUDIO.on) : null; push(); }
    if (id.startsWith('studiovoice:') && s.studio) { s.studio.voice = id.slice(12) === 'default' ? null : id.slice(12); push(); }
    if (id === 'secondbrainclear') { s.secondBrain = { saved: null, using: null, missing: false, found: [] }; push(); }
    // The Second brain page's checks and saves, answered with sample results.
    const sbm = args.msg;
    if (sbm?.type === 'secondbrain' && sbm.op === 'check') {
      const status = Object.fromEntries(Object.entries(sbm.form).map(([k, v]) => [k, v ? { path: v, status: sbm.mode === 'create' ? 'will create' : 'found' } : { path: '', status: 'unset' }]));
      const r = sbm.form.root, found = r && sbm.mode !== 'create' ? { raw: `${r}/_raw`, context: `${r}/_context`, research: '', projects: `${r}/projects`, agents: `${r}/.agents` } : {};
      setTimeout(() => onPanelMessage({ kind: 'brain', op: 'check', seq: sbm.seq, status, found }), 80);
    }
    if (sbm?.type === 'secondbrain' && (sbm.op === 'save' || sbm.op === 'create')) {
      s.secondBrain = { saved: { ...sbm.form }, using: { ...sbm.form }, missing: false, found: ['raw', 'context (wiki)', 'projects', 'skills'] };
      push();
    }
    if (id === 'lite') { s.lite = !s.lite; push(); }
    if (id === 'hybrid') { s.hybrid.on = !s.hybrid.on; push(); }
    if (id === 'backups') { s.fallbacks.on = !s.fallbacks.on; push(); }
    if (id.startsWith('effort_')) { const at = id.indexOf(':'); s.efforts[id.slice(7, at)] = id.slice(at + 1); push(); }
    if (s.voice && ['autolisten', 'listenevery'].includes(id)) { const k = id === 'autolisten' ? 'autoListen' : 'listenEvery'; s.voice[k] = !s.voice[k]; push(); }
    if (s.voice && id.startsWith('speechlang:')) { s.voice.lang = id.slice(11); s.voice.langOnline = ['ar-SA', 'he-IL'].includes(s.voice.lang) ? true : null; push(); }
    if (s.voice && id.startsWith('listensecs:')) { s.voice.listenSecs = Number(id.slice(11)); push(); }
    if (s.voice && ['voice', 'mutetalk', 'snoozelisten', 'wakeword', 'morningbrief', 'brieftodoist'].includes(id)) { /* the sidecar owns these; the next real state arrives */ }
    // A look change comes back as new state, so Orvix's reaction can be seen; removals too.
    if (args.msg?.type === 'panel_ask' && typeof args.msg.text === 'string') {
      s.recent.unshift({ at: Date.now(), kind: 'ask', text: args.msg.text });
      setTimeout(() => { onPanelMessage({ kind: 'state', state: s }); note(`Sent: “${args.msg.text.slice(0, 40)}”`); }, 120);
    }
    const gone = [[/^skill:forget:(.+)$/, 'skills', (x, v) => x.slug === v], [/^mcp:remove:(.+)$/, 'connections', (x, v) => x.name === v], [/^job:remove:(.+)$/, 'jobs', (x, v) => x.id === v],
      [/^forget:(.+)$/, 'facts', (x, v) => x.id === v], [/^(?:done|drop):(.+)$/, 'commitments', (x, v) => x.id === v]].find(([re]) => re.test(id));
    if (gone) { const v = id.match(gone[0])[1]; s[gone[1]] = s[gone[1]].filter((x) => !gone[2](x, v)); setTimeout(() => onPanelMessage({ kind: 'state', state: s }), Number(q.get('lag') ?? 120)); }
    if (id.startsWith('look:')) { s.look = id.slice(5); s.name = s.looks.find(([v2]) => v2 === s.look)?.[1] ?? s.name; push(); }
    return null;
  };
  return invoke;
};
