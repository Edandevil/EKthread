// The settings pages, one per concern — each ported from the vanilla sheet with its same
// data-k names, using the shadcn kit (Button/KeyField/Picks/ToggleRow/SelectField) over the store.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, TabRow, TabPanel, PagedList, Picks, Row, ToggleRow, Armed, LinkBtn, KeyField, SelectField, Foot } from '@/components.jsx';
import { ConnectionsTab, RoutinesTab } from '@/pages/parts.jsx';
import { MicPicker, SpeakPicker } from '@/pages/hubviews.jsx';
import * as S from '@/lib/store.js';

const pageTab = (page, tabs, first = tabs[0]?.[0]) => (tabs.filter(Boolean).some(([id]) => id === S.store.ui.tabs[page]) ? S.store.ui.tabs[page] : first);

// ---- Model
const modelOptgroups = () => (S.store.state?.providers ?? []).filter((p) => p.on).map((p) => ({ label: p.label, id: p.id, models: p.models }));
// The model a 'provider:modelId' names, and its display name (the raw id when it isn't).
const modelName = (v) => S.modelName(v);

function EffortRow({ slot, value, hint = false }) {
  const s = S.store.state;
  const m = S.findModel(value);
  if (!m) return null;
  const stops = S.effortStops(m);
  if (!stops) return <p className="effort-none">This model doesn't think.</p>;
  const current = S.effortStart(stops, s.efforts?.[slot] ?? '');
  const [idx, setIdx] = useState(current);
  const [noteTxt, setNote] = useState(S.effortNote(stops[current]));
  useEffect(() => { setIdx(current); }, [value]);
  const show = (i) => { setIdx(i); setNote(S.effortNote(stops[i])); };
  return (
    <div className="effort">
      <p className="sub">Effort</p>
      <input
        type="range" className="effort-range" min={0} max={stops.length - 1} step={1}
        value={idx} data-k={`effort_${slot}`} aria-label={`Effort for ${m.name}`}
        style={{ '--p': `${idx / (stops.length - 1)}`, '--n': stops.length }}
        onInput={(e) => show(Number(e.target.value))}
        onChange={(e) => S.act(`effort_${slot}:${stops[Number(e.target.value)]}`)}
      />
      <div className="effort-ticks" aria-hidden="true">
        {stops.map((x, i) => <span key={x} style={{ '--i': i }} className={i === idx ? 'on' : ''}>{S.EFFORT_NAMES[x] ?? x}</span>)}
      </div>
      {hint ? <p className="why wrap effort-hint">{noteTxt}</p> : null}
    </div>
  );
}

function KeyRow({ p }) {
  const u = S.store.ui;
  const save = (key, kind) => S.send({ type: 'panel_key', provider: p.id, kind, key });
  return p.method === 'key' || p.key ? <KeyField id={p.id} label={p.label} save={save} kinds={p.kinds} /> : null;
}

const ADD = S.ADD;
function AccountRow({ p }) {
  const u = S.store.ui;
  if (p.add) return <AddServerRow p={p} />;
  if (p.server) return <ServerRow x={p} />;
  const open = u.key === p.id;
  return (
    <li className={`acct${open ? ' open' : ''}`}>
      <div className="setting">
        <span className="acct-name">
          {p.label}
          {p.on ? <span className="led on" role="img" aria-label={p.method === 'local' ? 'Connected' : 'Signed in'} title={p.method === 'local' ? 'Connected' : 'Signed in'} data-tip={p.method === 'local' ? 'Connected' : 'Signed in'} /> : null}
        </span>
        {p.on ? (
          <span className="row-btns">
            {p.key ? <LinkBtn label={u.key === p.id ? 'Cancel' : p.keySaved ? 'Change key' : 'Add key'} k={`addkey:${p.id}`} aria={`${p.keySaved ? 'Change the' : 'Add a'} ${p.label} API key`} onClick={() => S.toggleKey(p.id)} /> : null}
            <Armed label={p.signedIn && !p.keySaved ? 'Sign out' : 'Remove'} yes="Confirm" id={`signout:${p.id}`} aria={`Remove ${p.label} from Orvix`} />
          </span>
        ) : s0(p) === null ? null : null}
        {!p.on ? (
          s0(p) ? <span className="waiting">{s0(p)}</span>
          : p.method === 'oauth' ? (
            p.key ? <span className="links"><LinkBtn label="Sign in" k={`login:${p.id}`} aria={`Sign in to ${p.label}`} disabled={!!S.store.state.loggingIn} onClick={() => S.act(`login:${p.id}`)} />
              <LinkBtn label={u.key === p.id ? 'Cancel' : 'Add key'} k={`addkey:${p.id}`} aria={`Add ${p.label} API key`} onClick={() => S.toggleKey(p.id)} /></span>
            : <LinkBtn label="Sign in" k={`login:${p.id}`} aria={`Sign in to ${p.label}`} disabled={!!S.store.state.loggingIn} onClick={() => S.act(`login:${p.id}`)} />
          ) : (
            <LinkBtn label={u.key === p.id ? 'Cancel' : 'Add key'} k={`addkey:${p.id}`} aria={`Add ${p.label} API key`} onClick={() => S.toggleKey(p.id)} />
          )
        ) : null}
      </div>
      <KeyRow p={p} />
    </li>
  );
}
const s0 = (p) => (S.store.state.loggingIn === p.id ? 'Signing in…' : null);

function ServerRow({ x }) {
  return (
    <li className="acct">
      <Row label={
        <span className="acct-label" data-tip={x.baseUrl ?? null} title={x.baseUrl ?? ''}>{x.label}{x.baseUrl ? <span className="vh">{x.baseUrl}</span> : null}
        </span>}
        small={
          <span className="acct-name">{x.on ? <span className="led on" role="img" aria-label="Connected" title="Connected" data-tip="Connected" /> : null}</span>}
      >
        <span className="row-btns">
          {x.on ? <Armed label={x.custom ? 'Remove' : 'Disconnect'} yes="Confirm" id={`local:remove:${x.id}`} aria={`${x.custom ? 'Remove' : 'Disconnect'} ${x.label}`} />
            : x.custom ? <span className="links">
              <LinkBtn label="Connect" k={`local:connect:${x.id}`} aria={`Connect ${x.label}`} onClick={() => S.act(`local:connect:${x.id}`)} />
              <Armed label="Remove" yes="Confirm" id={`local:remove:${x.id}`} aria={`Remove ${x.label}`} />
            </span>
            : <LinkBtn label="Connect" k={`local:connect:${x.id}`} aria={`Connect ${x.label}`} onClick={() => S.act(`local:connect:${x.id}`)} />}
        </span>
      </Row>
      {x.note ? <p className="empty note">{x.note}</p> : null}
    </li>
  );
}

function AddServerRow() {
  const u = S.store.ui, a = u.add;
  const open = u.key === ADD;
  const field = (id, prop, label, o = {}) => (
    <span className="px field">
      <input id={id} value={a[prop]} aria-label={label} placeholder={o.placeholder ?? label} type={o.type ?? 'text'}
        autoComplete="off" spellCheck={false} maxLength={o.max ?? 200}
        onInput={(e) => { a[prop] = e.target.value; }}
        onKeyDown={(e) => { if (e.key === 'Enter') saveAdd(); else if (e.key === 'Escape') { e.stopPropagation(); S.closeKey(); } }} />
    </span>
  );
  const saveAdd = () => {
    const label = a.label.trim(), url = a.url.trim();
    if (!label) return document.getElementById(`${ADD}-name`)?.focus() ?? document.getElementById(`key-${ADD}`)?.focus();
    if (!url) return document.getElementById(`${ADD}-url`)?.focus();
    a.sent = true;
    u.addSent = (S.store.state.localServers ?? []).length;
    S.send({ type: 'panel_local_add', label, baseUrl: url, key: a.key.trim(), images: a.images });
  };
  return (
    <li className={`acct${open ? ' open' : ''}`}>
      <Row label={<span className="acct-label" data-tip="llama.cpp, vLLM, oMLX or any OpenAI-compatible server." title="llama.cpp, vLLM, oMLX or any OpenAI-compatible server.">Another server</span>}>
        <span className="row-btns">
          <LinkBtn label={open ? 'Cancel' : 'Add server'} k={`addkey:${ADD}`} aria={open ? 'Cancel adding a server' : 'Add a server'} onClick={() => S.toggleKey(ADD)} />
        </span>
      </Row>
      {open ? (
        <div className="addserver" data-anim={`key-${ADD}`}>
          <div className="keyform">{field(`${ADD}-name`, 'label', 'Server name', { placeholder: 'Name', max: 40 })}{field(`${ADD}-url`, 'url', 'Server address', { placeholder: 'http://127.0.0.1:8080', max: 500 })}</div>
          <div className="keyform">{field(`${ADD}-key`, 'key', 'API key (optional)', { type: 'password', max: 1000 })}
            <Button variant="default" data-k={`save:${ADD}`} onClick={saveAdd}>Save</Button>
          </div>
          <ToggleRow label="Its models can see images" hint="Most servers don't say, so tell me." on={a.images} k={`img:${ADD}`} flip={() => { a.images = !a.images; S.refresh(); }} />
        </div>
      ) : null}
    </li>
  );
}

export function ModelPage({ s }) {
  const u = S.store.ui;
  const on = s.providers.filter((p) => p.on);
  const model = s.model ? `${s.model.provider}:${s.model.id}` : '';
  const servers = s.localServers ?? [];
  if (u.addSent != null && servers.length > u.addSent) { u.addSent = null; u.add = { label: '', url: '', key: '', images: false }; if (u.key === ADD) u.key = null; }
  const accounts = [...s.providers.filter((p) => p.id !== 'local' && (p.on || p.method)), ...servers.map((x) => ({ ...x, server: true })), { id: ADD, add: true }];
  const hybrid = s.hybrid && s.providers.some((p) => p.on) ? <HybridGroup s={s} /> : null;
  const crew = s.subagents && (s.providers.some((p) => p.on) || s.subagents?.codex?.ok) ? <SubagentGroup s={s} /> : null;
  const backups = s.fallbacks && s.providers.some((p) => p.on) ? <FallbackGroup s={s} /> : null;
  const tabs = [true, hybrid, crew, backups].filter(Boolean);
  const tabList = [['default', 'Default']].concat([
    s.hybrid && s.providers.some((p) => p.on) ? ['hybrid', 'Hybrid'] : null,
    s.subagents && (s.providers.some((p) => p.on) || s.subagents?.codex?.ok) ? ['crew', 'Subagents'] : null,
    s.fallbacks && s.providers.some((p) => p.on) ? ['backups', 'Backups'] : null,
    ['accounts', 'Accounts'],
  ].filter(Boolean));
  const t = pageTab('model', tabList, on.length ? 'default' : 'accounts');
  if (t === 'accounts') {
    return (
      <>
        <TabRow id="model-panel" label="Model" on={t} pick={(id) => { u.tabs.model = id; }} tabs={tabList} />
        <TabPanel id="model-panel" on={t}>
          <div className="group paged">
            <div className="ghead"><p>Sign in to use their models.</p></div>
            <PagedList pageKey="accounts" items={accounts} label="Accounts"
              row={(p) => <AccountRow key={p.id} p={p} />} />
          </div>
        </TabPanel>
        <Foot />
      </>
    );
  }
  return (
    <>
      <TabRow id="model-panel" label="Model" on={t} pick={(id) => { u.tabs.model = id; }} tabs={tabList} />
      <TabPanel id="model-panel" on={t}>
        {t === 'hybrid' ? hybrid : t === 'crew' ? crew : t === 'backups' ? backups : (
          <Group desc="Which AI answers you.">
            {on.length ? (
              <SelectField aria="Model" k="model" value="" first={model ? undefined : 'Pick a model'}
                onChange={(sel) => S.act(`model:${sel.value}`)} optgroups={modelOptgroups()}>
                {modelOptgroups().map((g) => g.models.map((m) => <option key={`${g.id}:${m.id}`} value={`${g.id}:${m.id}`} selected={model === `${g.id}:${m.id}`}>{m.name}</option>))}
              </SelectField>
            ) : <p className="empty">Sign in on the Accounts tab first.</p>}
            <EffortRow slot="default" value={model} hint />
            <ToggleRow label="Lite mode" hint="For small or local models. Fewer features." on={s.lite} k="lite" flip={() => S.act('lite')} />
          </Group>
        )}
      </TabPanel>
    </>
  );
}

// Hybrid models: a fast default for chatting; the jobs that switch to a model picked here.
function HybridGroup({ s }) {
  const h = s.hybrid, on = !!h.on;
  return (
    <Group desc="A different model for each kind of job.">
      {on && h.active ? <p className="why" role="status">Using {modelName(h.active)} for this job</p> : null}
      <ToggleRow label="Use hybrid models" hint='Or name one: "use Opus for this".' on={on} k="hybrid" flip={() => S.act('hybrid')} />
      {on ? (
        <div className="setting">
          <span id="lbl-heavyall">Set all jobs to</span>
          <SelectField aria="Set all jobs to" k="heavyall" value="" first="Choose…"
            onChange={(sel) => { if (sel.value) { S.act(`heavyall:${sel.value}`); sel.value = ''; } }} />
        </div>
      ) : null}
      {on ? h.jobs.map((j) => (
        <div className="slot" key={j.kind}>
          <Row label={j.label} idFor={`lbl-heavy-${j.kind}`}>
            <SelectField aria={`${j.label} model`} k={`heavy_${j.kind}`} value={j.value} first="Default model"
              onChange={(sel) => S.act(`heavy_${j.kind}:${sel.value}`)} optgroups={modelOptgroups()} />
          </Row>
          {j.value ? <EffortRow slot={j.kind} value={j.value} /> : null}
        </div>
      )) : null}
    </Group>
  );
}

// Backup models, tried in order when a model reaches its limit; shown once an account is signed in.
function FallbackGroup({ s }) {
  const f = s.fallbacks, on = !!f.on;
  const slots = f.slots ?? ['', ''];
  const limits = (f.limited ?? []).map((x, i) => (
    <p className="why" role="status" key={i}>
      {x.until ? `${x.label} is at its limit until ${new Date(x.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
        : `${x.label} is at its limit; I'll try it again soon`}
    </p>
  ));
  const chain = s.model && slots.some(Boolean) ? `Order: ${[s.model.name, ...slots.filter(Boolean).map(modelName)].join(' → ')}` : null;
  const row = (i, label) => (
    <div className="slot" key={i}>
      <Row label={label} idFor={`lbl-fallback-${i}`}>
        <SelectField aria={label} k={`fallback_${i}`} value={slots[i - 1] ?? ''} first="None"
          onChange={(sel) => S.act(`fallback_${i}:${sel.value}`)} optgroups={modelOptgroups()} />
      </Row>
      {slots[i - 1] ? <EffortRow slot={`backup${i}`} value={slots[i - 1]} /> : null}
    </div>
  );
  return (
    <Group desc="Up to two, tried in order.">
      {on ? limits : null}
      {on && f.using ? <p className="why" role="status">Using {modelName(f.using)} for now</p> : null}
      <ToggleRow label="Use backup models" hint="Switch when a model hits its limit." on={on} k="backups" flip={() => S.act('backups')} />
      {on ? row(1, 'First backup') : null}
      {on ? row(2, 'Second backup') : null}
      {on && chain ? <p className="why wrap">{chain}</p> : null}
    </Group>
  );
}

// The Codex (headless) engine for a subagent: its models, or a disabled option saying why not.
const codexOptionGroup = (cx, current) => {
  const out = [];
  if (cx?.ok) {
    out['Codex (headless)'] = cx.models?.length ? <optgroup key="codex" label="Codex (headless)">{cx.models.map((m) => <option key={m.id} value={`codex:${m.id}`} selected={`codex:${m.id}` === current}>{`${m.name} (Codex)`}</option>)}</optgroup> : null;
  }
  return out['Codex (headless)'] ?? <optgroup key="codex" label="Codex (headless)"><option value="" disabled>{`Codex unavailable: ${cx?.reason ?? 'not checked yet.'}`}</option></optgroup>;
};

function SubagentGroup({ s }) {
  const sa = s.subagents;
  const on = !!sa.on, hybridOn = !!(s.hybrid && s.hybrid.on);
  return (
    <Group desc="Specialists I hand background work to.">
      <ToggleRow label="Use subagents" hint="Up to three at once. They report back." on={on} k="subagents" flip={() => S.act('subagents')} />
      {on ? (
        <div className="setting">
          <span id="lbl-delegate">Hand off</span>
          <Picks label="Hand off" list={[['ask', 'When I ask'], ['auto', 'On its own too']]} value={sa.delegate ?? 'ask'} k="delegate"
            pick={(x) => S.act(`delegate_${x}`)} />
        </div>
      ) : null}
      {on ? <p className="why wrap">{sa.delegate === 'auto' ? 'I also hand off long jobs myself.' : 'Only when you ask for an agent.'}</p> : null}
      {on ? sa.crew.map((c) => (
        <div className="slot" key={c.id}>
          <Row label={c.label} idFor={`lbl-crew-${c.id}`} small={<small className="wrap">{c.via === 'hybrid' ? `${c.hint} Uses ${modelName(c.uses)}.` : c.hint}</small>}>
            <SelectField aria={`${c.label} engine and model`} k={`crew_${c.id}`} value={c.value}
              first={hybridOn ? 'Follow hybrid' : 'Off'} onChange={(x2) => S.act(`crew_${c.id}:${x2.value}`)}
              optgroups={modelOptgroups()}>
              {codexOptionGroup(sa.codex, c.value)}
            </SelectField>
          </Row>
          {c.value ? <EffortRow slot={`sub_${c.id}`} value={c.value} /> : null}
        </div>
      )) : null}
    </Group>
  );
}

// ---- Appearance: looks as live tiles, plus the size pick.
export function AppearancePage({ s }) {
  const u = S.store.ui;
  const tabs = [['look', 'Look'], ['size', 'Size']], t = pageTab('appearance', tabs);
  return (
    <>
      <TabRow id="look-panel" label="Appearance" on={t} pick={(id) => { u.tabs.appearance = id; }} tabs={tabs} />
      <TabPanel id="look-panel" on={t}>
        {t === 'look' ? <LookTiles s={s} /> : (
          <Group desc="How big I am on your screen." n={null}>
            <Picks label="Size" list={s.sizes} value={s.size} k="size" tips={S.SIZE_TIPS} pick={(x) => S.act(`size:${x}`)} />
          </Group>
        )}
      </TabPanel>
    </>
  );
}

// The looks as live tiles: each one playing at the size picked below; hover or focus waves,
// picking one cheers.
function LookTiles({ s }) {
  const tiles = useRef(new Map());
  useEffect(() => () => tiles.current.clear(), []);
  useEffect(() => { if (S.store.state && !tiles.current.get('_crt')) { tiles.current.set('_crt', true); for (const [, t] of tiles.current) { if (t.r) t.r; } } }, [s]);
  return (
    <div className="looks" role="radiogroup" aria-label="Look">
      {s.looks.map(([id, name]) => (
        <LookTile key={id} s={s} id={id} name={name} tiles={tiles.current} />
      ))}
    </div>
  );
}
function LookTile({ s, id, name, tiles }) {
  const ref = useRef(null);
  const waved = useRef(0);
  const t = {};
  const on = s.look === id;
  const wave = () => {
    if (Date.now() - waved.current > 3500) { waved.current = Date.now(); ref.current?.act('wave'); }
  };
  return (
    <button type="button" className={`px looktile${on ? ' on' : ''}`} role="radio" aria-checked={String(on)} data-k={`look:${id}`}
      tabIndex={on ? 0 : -1}
      title={on ? `I'm ${name} now.` : `Switch me to ${name}, with ${name}'s own voice.`}
      data-tip={on ? `I'm ${name} now.` : `Switch me to ${name}, with ${name}'s own voice.`}
      onMouseEnter={wave}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) wave(); }}
      onClick={() => { if (s.look !== id) { ref.current?.act('hype'); S.act(`look:${id}`); } }}>
      <OrvixLook ref={ref} w={104} h={76} look={id} size={s.size} key={id} />
      <span className="name">{name}</span>
    </button>
  );
}
// A look tile's character: an Orvix at the current form, kept between renders.
import { Orvix } from '@/Orvix.jsx';
const OrvixLook = React.forwardRef(({ s, ...p }, ref) => {
  const [, bump] = useState(0);
  useEffect(() => bump((n) => n + 1), [s?.size]);
  const st = S.store.state;
  return <Orvix ref={ref} {...p} form={st?.size ?? 'default'} pose={null} />;
});

// ---- Speaking: the voice provider and its key, the voices, and the model picks.
function StudioRows({ s }) {
  const vs = s.studio ?? { checking: true };
  const status = vs.checking ? 'Checking VoiceStudio…' : vs.ok ? `Connected${vs.engine ? ` · ${vs.engine}` : ''}` : vs.message || "VoiceStudio isn't available.";
  const voices = vs.voices ?? [];
  return (
    <>
      <Row label="VoiceStudio" small={<small className={vs.ok || vs.checking ? '' : 'bad'} role={vs.ok || vs.checking ? null : 'alert'}>{status}</small>}>
        <span className="row-btns"><LinkBtn label="Check again" k="voicestudio_check" aria="Check VoiceStudio again" onClick={() => S.act('voicestudio_check')} /></span>
      </Row>
      {vs.ok ? (
        <div className="reveal" data-anim="studio-voice">
          <p className="sub">Voice for {s.name}</p>
          <SelectField aria="VoiceStudio voice" k="studiovoice"
            value={vs.voice ?? 'default'} onChange={(sel) => S.act(`studiovoice:${sel.value}`)}>
            <option value="default" selected={!vs.voice || !voices.some((x) => x.id === vs.voice)}>Engine default</option>
            {voices.map((x) => <option key={x.id} value={x.id} selected={x.id === vs.voice}>{x.name}</option>)}
          </SelectField>
          {voices.length ? null : <p className="why">Save a voice in VoiceStudio (clone or design one) to pick it here.</p>}
        </div>
      ) : null}
    </>
  );
}

export function SpeakingPage({ s }) {
  const u = S.store.ui;
  const tts = S.TTS_NAMES[s.tts] ? s.tts : 'fish', T = S.TTS_NAMES[tts], local = tts === 'voicestudio', hasKey = local || !!s[`${tts}Key`];
  const shared = tts === 'gemini' && hasKey && !!s.geminiShared;
  return (
    <>
      <Group title="Voice mode" desc="How I talk with you." n={null}>
        <Picks label="Voice mode" list={[['classic', 'Classic'], ['live', 'Live']]} value={s.voiceMode ?? 'classic'} k="voicemode"
          tips={{ classic: 'I listen, think, then speak, one sentence at a time.', live: 'A hands-free Gemini Live call: talk over me any time.' }}
          pick={(x) => S.act(`voicemode_${x}`)} />
      </Group>
      <Group title="Spoken replies" desc="Hear me as well as read me." n={null}>
        <Picks label="Replies" list={[['text', 'Text only'], ['voice', 'Voice and text']]} value={s.replies} k="replies"
          tips={{ text: 'I answer in writing only.', voice: `I say my answers out loud too, in the voice below${hasKey ? '' : `. Needs a ${T} key`}.` }}
          pick={(x) => { if (x === 'voice' && !hasKey) { S.toggleKey(tts); S.note(`Add a ${T} key to hear me talk.`); return; } S.act(`replies:${x}`); }} />
        <p className="sub">Voice provider</p>
        <Picks label="Voice provider" list={Object.entries(S.TTS_NAMES)} value={tts} k="tts"
          tips={{ fish: 'A voice for each look, acted out with feeling. Billed to your Fish Audio account.', gemini: "Google's voices: pick one of 30. Billed to your Google AI Studio account.", voicestudio: 'The free VoiceStudio app on this computer, in the engine and voices you set up there. Nothing leaves your computer.' }}
          pick={(x) => { if (x !== 'voicestudio' && !s[`${x}Key`]) { S.toggleKey(x); S.note(`Add a ${S.TTS_NAMES[x]} key to hear me talk.`); } S.act(`tts:${x}`); }} />
        {local ? <StudioRows s={s} /> : null}
        {local ? (
          <div className="reveal" data-anim="studio-speak">
            <p className="sub">How much it speaks</p>
            <Picks label="How much it speaks" list={[['short', 'Short'], ['medium', 'Medium'], ['full', 'Everything']]} value={s.voice?.studioSpeak ?? 'short'} k="studiospeak" pick={(x) => S.act(`studiospeak_${x}`)} />
            <p className="why wrap">VoiceStudio is slow. The full answer always shows as text.</p>
          </div>
        ) : null}
        {tts === 'gemini' && hasKey && s.geminiVoices?.length ? (
          <div className="reveal" data-anim="gemini-voice">
            <p className="sub">Voice for {s.name}</p>
            <SelectField aria="Gemini voice" k="geminivoice" value={s.geminiVoice} onChange={(sel) => S.act(`geminivoice:${sel.value}`)}>
              {s.geminiVoices.map((g) => <option key={g.id} value={g.id} selected={g.id === s.geminiVoice}>{`${g.id} · ${g.style}`}</option>)}
            </SelectField>
          </div>
        ) : null}
        {tts === 'gemini' && hasKey && s.geminiModels?.length ? (
          <div className="reveal" data-anim="gemini-model">
            <p className="sub">Voice model</p>
            <Picks label="Voice model" list={s.geminiModels.map((c) => [c.id, c.name])} value={s.geminiModel} k="geminimodel"
              tips={Object.fromEntries(s.geminiModels.map((c) => [c.id, `${S.GEMINI_WHY_LONG[c.id] ?? ''} ${S.geminiPrice(c)}`.trim()]))}
              pick={(x) => S.act(`geminimodel:${x}`)} />
            <p className="why">{S.GEMINI_WHY[s.geminiModel] ?? ''}</p>
          </div>
        ) : null}
        {tts === 'fish' && s.replies === 'voice' && s.fishModels?.length ? (
          <div className="reveal" data-anim="fish-model">
            <p className="sub">Voice model</p>
            <Picks label="Voice model" list={s.fishModels.map((c) => [c.id, c.name])} value={s.fishModel} k="fishmodel"
              tips={Object.fromEntries(s.fishModels.map((c) => [c.id, `${S.WHY_LONG[c.id] ?? ''} ${S.price(c)}`.trim()]))}
              pick={(x) => S.act(`fishmodel:${x}`)} />
            <p className={`why${s.fishFree ? ' late' : ''}`}>{s.fishFree ? "No credit left, so it's on Fish's free tier" : S.WHY[s.fishModel] ?? ''}</p>
          </div>
        ) : null}
        {local ? null : (
          <>
            <Row label={`${T} key`} hint={shared ? 'Shared with the Model page' : hasKey ? `Saved in ${S.where()}` : 'Needed for spoken replies'}>
              <span className="row-btns">
                <LinkBtn label={u.key === tts ? 'Cancel' : shared ? 'Use another' : hasKey ? 'Change' : 'Add'} k={`addkey:${tts}`}
                  aria={hasKey ? `Change the ${T} key` : `Add a ${T} key`} onClick={() => S.toggleKey(tts)} />
                {hasKey && !shared && u.key !== tts ? <Armed label="Remove" yes="Confirm" id={`${tts}key_remove`} aria={`Remove the ${T} key`} /> : null}
              </span>
            </Row>
            <KeyField id={tts} label={T} save={(key) => S.send({ type: `panel_${tts}key`, key })} />
          </>
        )}
      </Group>
    </>
  );
}

// ---- Listening: the mic, and when it opens without a key.
export function ListeningPage({ s }) {
  const u = S.store.ui;
  const v = s.voice;
  if (!v) return <Group title="Listening" desc="Voice input isn’t available on this computer." n={null} />;
  const needs = (hint) => (v.on ? hint : 'Needs Voice control on');
  const tabs = [['talking', 'Talking'], ['handsfree', 'Hands-free']], t = pageTab('listening', tabs);
  return (
    <>
      <TabRow id="listen-panel" label="Listening" on={t} pick={(id) => { u.tabs.listening = id; }} tabs={tabs} />
      <TabPanel id="listen-panel" on={t}>
        {t === 'talking' ? (
          <Group desc="Speak instead of typing." n={null}>
            <ToggleRow label="Voice control"
              hint={v.download
                ? (v.download.status === 'downloading' ? `Downloading the voice model… ${v.download.pct}%` : v.download.status === 'error' ? 'The download failed' : `Needs a ${v.download.size} download`)
                : v.keys ? `Hold ${v.keys} to talk` : 'Press your talk shortcut to talk'}
              on={v.on} k="voice" flip={() => S.act('voice')} />
            {v.download && v.download.status !== 'downloading' ? (
              <div className="links">
                <LinkBtn label={v.download.status === 'error' ? 'Retry the download' : `Download (${v.download.size})`} k="voicedl" onClick={() => S.act('voicedl')} />
              </div>
            ) : null}
            <MicPicker v={v} />
            {v.mac ? <ToggleRow label="Mute Mac while talking" hint="Other sounds go quiet while you talk" on={v.mute} k="mutetalk" flip={() => S.act('mutetalk')} /> : null}
            {v.mac && v.on ? <SpeakPicker v={v} /> : null}
          </Group>
        ) : (
          <Group desc="When the mic opens without a key." n={null}>
            <ToggleRow label="Auto-listen" hint={needs(v.listenEvery ? 'Mic opens after every spoken reply.' : 'Mic opens when I ask you something.')} on={v.autoListen} k="autolisten" flip={() => S.act('autolisten')} />
            {v.autoListen && v.listenChoices ? (
              <div className="reveal" data-anim="listen-more">
                <ToggleRow label="After every reply" hint={needs('Not just questions, so you can keep talking.')} on={v.listenEvery} k="listenevery" flip={() => S.act('listenevery')} />
                <p className="sub">Mic waits for you</p>
                <Picks label="Mic waits for you" list={v.listenChoices.map((sec) => [String(sec), `${sec} s`])} value={String(v.listenSecs)} k="listensecs" pick={(x) => S.act(`listensecs:${x}`)} />
              </div>
            ) : null}
            <ToggleRow label="Listen after reminders" hint={needs('Mic opens after a reminder, so you can say “snooze 10 minutes”.')} on={v.snoozeListen} k="snoozelisten" flip={() => S.act('snoozelisten')} />
            {v.wake ? <ToggleRow label="Wake word" hint={needs(`Say “Hey ${v.wakeName || 'Orvix'}” to talk. Mic stays on.`)} on={v.wakeWord} k="wakeword" flip={() => S.act('wakeword')} /> : null}
            {v.wake ? (
              <div className="setting">
                <span>Wake word name<small>{`Hey ${v.wakeName || 'Orvix'}`}</small></span>
                <LinkBtn label="Change" k="wakename" aria="Change the wake word name" onClick={() => S.act('wakename')} />
              </div>
            ) : null}
          </Group>
        )}
      </TabPanel>
    </>
  );
}

// ---- Shortcuts: the keys that work from anywhere (Wayland: the commands to bind instead).
export function ShortcutsPage({ s }) {
  const u = S.store.ui;
  const b = s.bind, sc = s.shortcuts, w = s.writeKeys;
  if (b) {
    return (
      <Group title="Shortcuts" desc="Add these as custom shortcuts in your keyboard settings, with any keys you like." n={null}>
        {S.BIND_ROWS.filter(([k]) => b[k]).map(([k, label]) => (
          <div className="setting" key={k}>
            <span>{label}{u.bindShown.has(k) ? <small className="cmd">{b[k]}</small> : null}</span>
            <LinkBtn label="Copy" k={`bind-${k}`} aria={`Copy the command for ${label.toLowerCase()}`} onClick={() => S.send({ type: 'copy_bind', which: k })} />
          </div>
        ))}
      </Group>
    );
  }
  if (!sc) return <Group title="Shortcuts" desc="This computer doesn’t allow shortcuts that work from anywhere." n={null} />;
  return (
    <>
      {sc.talk ? (
        <Group title="Talk" desc="Hold two keys to talk. Tap them to talk hands-free." n={null}>
          <Picks label="Talk keys" list={sc.talk.pairs} value={sc.talk.value} k="talk"
            tips={Object.fromEntries(sc.talk.pairs.map(([id, keys]) => [id, `Hold ${keys} to talk. If they’re your typing keys, the two swap.`]))}
            pick={(x) => S.act(`talk:${x}`)} />
        </Group>
      ) : null}
      {sc.highlight ? (
        <Group title="Highlight" desc="Hold two keys and move the cursor round something to show me." n={null}>
          <div className="setting">
            <span>{sc.highlight.words ?? 'Off'}<small className="wrap">{sc.highlight.note}</small></span>
          </div>
        </Group>
      ) : null}
      {w ? (
        <Group title="Type to me" desc="Press a shortcut or tap two keys together to open a text box by the cursor." n={null}>
          <Picks label="Type-to-ask keys" list={[...w.pairs, ['off', 'Off']]} value={w.value} k="write"
            tips={Object.fromEntries([...w.pairs.map(([id, keys]) => [id, /\b(Control|Alt|Shift|Command)\b.*\b(Key|Digit|[A-Z0-9])\b/.test(id) ? `Press ${keys} anywhere to type to me.` : `Tap ${keys} together, anywhere, to type to me.`]), ['off', 'No shortcut opens the text box, so the keys stay free for other apps. The Ask button on Home still opens it.']])}
            pick={(x) => S.act(`write:${x}`)} />
        </Group>
      ) : null}
      <Group title="Other keys" desc="Press Change, then the new keys. Esc cancels." n={null}>
        {sc.keys.map(({ id, words }) => {
          const rec = u.rec === id, label = S.SHORTCUT_LABELS[id] ?? id;
          return (
            <div className={`setting${rec ? ' recording' : ''}`} key={id}>
              <span>{label}<small aria-live={rec ? 'polite' : null}>{rec ? 'Press the new keys…' : words}</small></span>
              <LinkBtn label={rec ? 'Cancel' : 'Change'} k={`rec-${id}`}
                aria={rec ? `Stop changing the keys for ${label.toLowerCase()}` : `Change the keys for ${label.toLowerCase()}`}
                onClick={() => { u.rec = rec ? null : id; S.refresh(); }} />
            </div>
          );
        })}
      </Group>
    </>
  );
}

// ---- General: what I may do, and when I start; then help links.
export function GeneralPage({ s }) {
  const copyProblem = S.copyProblem;
  return (
    <>
      <Group title="General" desc="What I may do, and when I start." n={null}>
        <ToggleRow label="Sound effects" hint={null} on={s.sound} k="sound" flip={() => S.act('sound')} />
        {s.notch != null ? (
          <Group title="Where I appear" desc="Beside your cursor, or from the top of the screen." n={null}>
            <Picks label="Where I appear" list={[['off', 'Beside the cursor'], ['drop', 'Capsule'], ...(s.notchReal ? [['spread', 'Notch']] : [])]} value={s.notch} k="notch"
              tips={{ off: 'Everything beside your cursor, as usual.', spread: 'Everything in the notch, widening sideways.', drop: s.notchReal ? 'Everything in a capsule that drops from the notch.' : 'Everything in a capsule at the top of the screen.' }}
              pick={(x) => S.act(`notch_${x}`)} />
          </Group>
        ) : null}
        {s.gameMode != null ? <ToggleRow label="Game mode" hint="In a fullscreen game, I move to a panel at the edge of the screen." on={s.gameMode} k="gamemode" flip={() => S.act('gamemode')} /> : null}
        <ToggleRow label="Allow file edits and commands" hint="Change files and run commands" on={s.actions} k="actions" flip={() => S.act('actions')} />
        {s.actions ? <ToggleRow label="Skip Allow prompts" hint="Go ahead without asking first. Blocked steps stay blocked." on={s.skipAllow} k="skipallow" flip={() => S.act('skipallow')} /> : null}
        {s.learnSkills != null ? <ToggleRow label="Learn skills" hint="After a long task that worked, I keep the how-to for next time." on={s.learnSkills} k="learnskills" flip={() => S.act('learnskills')} /> : null}
        {s.login ? <ToggleRow label="Open at login" hint={null} on={s.login.on} k="login" flip={() => S.act('login')} /> : null}
        {s.sync ? (
          <Row label="Sync memory" small={
            <small title={s.sync.dir}>
              {!s.sync.dir ? 'Share reminders and memory with your other computer'
                : s.sync.error ? `Not syncing: ${s.sync.error}`
                : `Via ${s.sync.dir.split(/[\\/]/).filter(Boolean).pop()}${s.sync.at ? ` · ${new Date(s.sync.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}`}
            </small>}>
            {s.sync.dir ? (
              <span className="row-btns">
                {s.sync.paused ? <LinkBtn label="Sync anyway" k="syncallow" danger aria="Sync anyway, removing those items on every computer" onClick={() => S.act('syncallow')} /> : null}
                <LinkBtn label="Stop" k="syncstop" aria="Stop syncing memory" onClick={() => S.act('syncstop')} />
              </span>
            ) : <LinkBtn label="Set up" k="syncsetup" aria="Set up memory sync" onClick={() => S.act('syncsetup')} />}
          </Row>
        ) : null}
      </Group>
      <Group title="Help" desc={null} n={null}>
        <div className="links">
          <LinkBtn label="Setup guide" k="setup" onClick={() => S.act('setup', true)} />
          <LinkBtn label="Show logs" k="logs" onClick={() => S.act('logs')} />
          <LinkBtn label="Save diagnostics" k="diagnostics" aria="Save a diagnostics file to send when something goes wrong" onClick={() => S.act('diagnostics')} />
          {s.problem ? (
            <LinkBtn label="Copy last error" k="copy-problem" onClick={() => {
              S.send({ type: 'copy_problem', from: 'panel' });
            }} />
          ) : null}
        </div>
      </Group>
    </>
  );
}
