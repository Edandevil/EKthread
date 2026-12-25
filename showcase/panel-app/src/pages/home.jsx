// Home: the radial hub (Orvix in its center, the five orbits round it, the ask bar under), and
// the five orbital views — Message, Task (with the task detail's three columns), Live / Meeting,
// Learning and Doc / Note. The SVG is built with createElementNS-style DOM so its strokes render.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Clock3, GitBranch, GitPullRequest, ImagePlus, ListChecks } from 'lucide-react';
import { Button } from '@/ui/button.jsx';
import { Badge } from '@/ui/badge.jsx';
import { Card } from '@/ui/card.jsx';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/ui/collapsible.jsx';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/ui/dropdown-menu.jsx';
import { Group, Foot, TabRow, TabPanel, PagedList, Picks, Row, ToggleRow, SelectField, Armed, LinkBtn, KeyField } from '@/components.jsx';
import { HUB_SVG, TASK_SVG, WINSVG, Ico } from '@/lib/icons.jsx';
import { Orvix } from '@/Orvix.jsx';
import * as S from '@/lib/store.js';

const ORBIT_NODES = [
  { id: 'message', label: 'Message', tip: 'Recent conversations, quick actions, and chat.' },
  { id: 'task', label: 'Task', tip: 'Commitments, reminders, focus blocks, and scheduled jobs.' },
  { id: 'meeting', label: 'Live / Meeting', tip: 'Real-time Live call, voice mode, mic, and auto-listen.' },
  { id: 'learning', label: 'Learning', tip: 'What Orvix remembers about you and learned skills.' },
  { id: 'docs', label: 'Doc / Note', tip: 'Second brain notes folder and connected apps.' },
];

// Cards sit at equal angles around a shared ellipse, starting at 12 o'clock: odd counts mirror
// left/right with a top card, even counts add a bottom card, and adding or removing a card keeps
// the ring balanced without per-card coordinates. The radii leave room for the centre card,
// badges and labels inside the 528x384 hub viewBox.
const ORBIT = { rx: 205, ry: 143 };
const ORBIT_POINTS = ORBIT_NODES.map((_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / ORBIT_NODES.length;
  return { dx: Math.round(ORBIT.rx * Math.cos(a)), dy: Math.round(ORBIT.ry * Math.sin(a)) };
});
let hubSpokes = null;

// SVG markup can't use var(), so compose the primary color from the theme's --primary with the alphas
// design.md §7 prescribes (a one-word token string, only the alpha changes per stroke).
let PRIMARY = null;
const primary = (a) => {
  if (!PRIMARY) {
    PRIMARY = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
    if (!/hsl/.test(PRIMARY)) PRIMARY = 'hsl(' + PRIMARY + ')';
  }
  return PRIMARY.replace(/\)$/, ` / ${a})`);
};
let TEAL = null;
const teal = (a) => {
  if (!TEAL) {
    TEAL = getComputedStyle(document.documentElement).getPropertyValue('--live').trim();
    if (!/hsl/.test(TEAL)) TEAL = 'hsl(' + TEAL + ')';
  }
  return TEAL.replace(/\)$/, ` / ${a})`);
};
const orbitBadge = (id, s) => {
  if (id === 'message') return s.recent?.length ? String(s.recent.length) : null;
  if (id === 'task') { const n = (s.tasks?.length ? s.tasks : SAMPLE_TASKS).length; return String(n); }
  if (id === 'meeting') return s.voiceMode === 'live' ? 'LIVE' : s.voice?.on ? 'MIC' : null;
  if (id === 'learning') { const n = (s.facts?.length ?? 0) + (s.skills?.length ?? 0); return n ? String(n) : null; }
  if (id === 'docs') return s.secondBrain?.using?.root ? 'ON' : null;
  return null;
};

// The hub core: a live Orvix; clicking it waves and asks for the prompt.
function HubCore({ s }) {
  const ref = useRef(null);
  const input = () => document.getElementById('hub-ask-input');
  const st = s.status;
  const statusLabel = st.state === 'off' ? 'Sign in needed' : s.model?.name ? `${st.text} · ${s.model.name}` : st.text;
  return (
    <button type="button" className="px hub-core" data-k="hub-core"
      aria-label={`${s.name ?? 'Orvix'} — click to ask anything`}
      onClick={() => { ref.current?.raw; ref.current?.act('wave'); input()?.focus(); }}>
      <span className="hub-halo" aria-hidden="true" />
      <Orvix ref={ref} w={132} h={98} y={0.56} look={s.look} form={s.size}
        pose={s.busy ? 'think' : s.status.state === 'off' ? 'concerned' : null} className="hub-avatar" id="hub-avatar" />
      <span className="hub-nameplate">
        <span className="hub-name">{s.name}</span>
        <span className={`hub-status${st.state === 'off' ? ' off' : ''}${st.state === 'busy' ? ' busy' : ''}`} title={statusLabel}>{statusLabel}</span>
      </span>
    </button>
  );
}

export function AskBar({ s }) {
  const u = S.store.ui, mac = s.os === 'mac';
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const files = (u.askFiles ??= []);
  const addFiles = (list) => {
    const incoming = [...(list ?? [])].filter((f) => f && String(f.type || '').startsWith('image/'));
    if (!incoming.length) return;
    const room = Math.max(0, 4 - files.length);
    if (incoming.length > room) S.note('Up to 4 images per message.', true);
    for (const f of incoming.slice(0, room)) {
      if (f.size > 5 * 1024 * 1024) { S.note(`${f.name || 'Image'} is over 5 MB.`, true); continue; }
      const reader = new FileReader();
      reader.onload = () => {
        files.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: f.name || 'screenshot.png', dataUrl: String(reader.result) });
        S.refresh();
      };
      reader.readAsDataURL(f);
    }
  };
  const submit = () => {
    const q = (u.askDraft ?? '').trim();
    const attached = files.slice();
    if (!q && !attached.length) { inputRef.current?.focus(); return; }
    u.askDraft = '';
    u.askFiles = [];
    S.send({ type: 'panel_ask', text: q, ...(attached.length ? { images: attached } : {}) });
    S.refresh();
    if (S.TAURI()) S.hidePanel();
  };
  return (
    <div className={`hub-ask${dragOver ? ' dragging' : ''}`}
      onDragOver={(e) => { if ([...(e.dataTransfer?.types ?? [])].includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles([...(e.dataTransfer?.files ?? [])]); }}>
      {files.length ? (
        <div className="hub-ask-files">
          {files.map((f) => (
            <div className="hub-ask-file" key={f.id}>
              <img src={f.dataUrl} alt={f.name} title={f.name} />
              <button type="button" className="hub-ask-file-x" aria-label={`Remove ${f.name}`} title="Remove image"
                onClick={() => { const i = files.findIndex((x) => x.id === f.id); if (i >= 0) files.splice(i, 1); S.refresh(); }}>×</button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="hub-ask-top">
        <span className={`hub-ask-dot${s.busy ? ' busy' : ''}`} aria-hidden="true" />
        <textarea
          id="hub-ask-input" ref={inputRef} className="hub-ask-input" placeholder="Ask me anything…"
          aria-label="Ask Orvix anything" autoComplete="off" maxLength={4000} rows={1}
          value={u.askDraft}
          onChange={(e) => { u.askDraft = e.target.value; S.refresh(); }}
          onPaste={(e) => {
            const imgs = [...(e.clipboardData?.items ?? [])].filter((it) => it.type.startsWith('image/'));
            if (!imgs.length) return;
            e.preventDefault();
            addFiles(imgs.map((it) => it.getAsFile()).filter(Boolean));
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
        />
      </div>
      <div className="hub-ask-actions">
        <div className="hub-ask-tools">
          <button type="button" className="hub-ask-tool" data-k="hub-attach" title="Attach images or screenshots — paste with Ctrl+V or drop here"
            aria-label="Attach images or screenshots" onClick={() => fileRef.current?.click()}>+</button>
          <button type="button" className="hub-ask-tool" data-k="hub-attach-image" title="Attach images or screenshots — paste with Ctrl+V or drop here"
            aria-label="Attach images or screenshots" onClick={() => fileRef.current?.click()}><ImagePlus size={15} /></button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
        </div>
        <div className="hub-ask-cluster">
          <SelectField aria="Model for this ask" k="hub-model" value="" first={s.model?.name ?? 'Model'} onChange={() => {}} optgroups={[]} />
          {s.snap ?? mac ? (
            <button type="button" className="hub-ask-tool" data-k="hub-snap" title="Ask about an area of your screen" aria-label="Ask about an area"
              onClick={() => S.act('snap', true)}><Ico m={HUB_SVG.snap} /></button>
          ) : null}
          <button type="button" className="hub-ask-tool" data-k="hub-mic" title="Talk instead — toggles voice control (⌃⌥)" aria-label="Talk instead"
            onClick={() => S.act('voice')}><Ico m={HUB_SVG.mic} /></button>
          <Button variant="default" size="icon" className="hub-ask-send" data-k="hub-send" aria-label="Send prompt" title="Ask Orvix (Enter)"
            onClick={submit}><Ico m={HUB_SVG.send} /></Button>
        </div>
      </div>
    </div>
  );
}

export function HubOrbit({ s }) {
  const hover = useRef(null);
  const setSpoke = (id, on) => { const l = hubSpokes?.querySelector?.(`[data-spoke="${id}"]`); l?.classList?.toggle('on', on); };
  return (
    <div className="radial-hub">
      <div className="hub-stage">
        <HubSvgElement />
        <div className="hub-center">
          <HubCore s={s} />
        </div>
        {ORBIT_NODES.map((n, i) => {
          const badge = orbitBadge(n.id, s);
          const liveOn = n.id === 'meeting' && s.voiceMode === 'live';
          const pos = ORBIT_POINTS[i];
          return (
            <button
              key={n.id} type="button" data-k={`orb-${n.id}`} data-tip={n.tip} aria-label={`${n.label}: ${n.tip}`} title={n.tip}
              className={`hub-orb${liveOn ? ' live-on' : ''}`}
              style={{ left: `calc(50% + ${pos.dx}px)`, top: `calc(50% + ${pos.dy}px)` }}
                onMouseEnter={() => setSpoke(n.id, true)} onMouseLeave={() => setSpoke(n.id, false)}
                onFocus={() => setSpoke(n.id, true)} onBlur={() => setSpoke(n.id, false)}
                onClick={() => {
                  if (n.id !== 'task') S.store.ui.taskDetail = null;
                  S.store.ui.hubView = n.id; S.refresh();
                }}
              >
              <span className="px orb-circle">
                <Ico m={HUB_SVG[n.id]} cls="orb-ico" />
                {badge ? <span className={`orb-badge${liveOn ? ' live' : ''}`}>{badge}</span> : null}
              </span>
              <span className="orb-label">{n.label}</span>
            </button>
          );
        })}
      </div>
      <AskBar s={s} />
    </div>
  );
}
// The hub svg needs the real DOM svg inserted where React rendered a placeholder; a component
// with a ref builds it into its own span's parent (namespace-correct, so strokes exist).
function HubSvgElement() {
  const holder = useRef(null);
  useEffect(() => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'hub-svg');
    svg.setAttribute('viewBox', '-264 -192 528 384');
    svg.setAttribute('aria-hidden', 'true');
    const NS = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
    const defs = NS('defs', {});
    const grad = NS('radialGradient', { id: 'hubGlow', cx: '50%', cy: '50%', r: '50%' });
    for (const [o, c] of [['0%', primary(0.28)], ['55%', primary(0.07)], ['100%', primary(0)]]) { const st = NS('stop', { offset: o }); st.setAttribute('stop-color', c); grad.append(st); }
    const orbitGrad = NS('linearGradient', { id: 'orbitStroke', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    for (const [o, c] of [['0%', primary(0.55)], ['50%', teal(0.48)], ['100%', primary(0.55)]]) { const st = NS('stop', { offset: o }); st.setAttribute('stop-color', c); orbitGrad.append(st); }
    defs.append(grad); defs.append(orbitGrad);
    svg.append(defs);
    svg.append(NS('circle', { cx: '0', cy: '0', r: '180', fill: 'url(#hubGlow)' }));
    svg.append(NS('circle', { class: 'ring-inner', cx: '0', cy: '0', r: '80', fill: 'none', stroke: primary(0.32), 'stroke-width': '1.5', 'stroke-dasharray': '1 6', 'stroke-linecap': 'round' }));
    svg.append(NS('ellipse', { class: 'ring-outer', cx: '0', cy: '0', rx: ORBIT.rx + 18, ry: ORBIT.ry + 16, fill: 'none', stroke: primary(0.12), 'stroke-width': '1' }));
    svg.append(NS('ellipse', { class: 'ring-orbit', cx: '0', cy: '0', rx: ORBIT.rx, ry: ORBIT.ry, fill: 'none', stroke: 'url(#orbitStroke)', 'stroke-width': '1.5', 'stroke-dasharray': '2 8', 'stroke-linecap': 'round' }));
    ORBIT_NODES.forEach((n, i) => {
      const pos = ORBIT_POINTS[i];
      svg.append(NS('line', { class: 'hub-spoke', 'data-spoke': n.id, x1: '0', y1: '0', x2: pos.dx, y2: pos.dy, stroke: primary(0.32), 'stroke-width': '1.25', 'stroke-dasharray': '3 5', 'stroke-linecap': 'round' }));
    });
    hubSpokes = svg;
    holder.current.append(svg);
    return () => { hubSpokes = null; svg.remove(); };
  }, []);
  return <span ref={holder} />;
}

export function HubSubhead({ s, activeId, title, badge }) {
  const items = ORBIT_NODES;
  const u = S.store.ui;
  return (
    <div className="hub-subhead">
      <Button variant="ghost" size="mini" data-k="hub-back" onClick={() => { u.hubView = null; S.refresh(); }}>← Hub</Button>
      <div className="hub-title-wrap">
        <Ico m={HUB_SVG[activeId]} cls="hub-title-ico" />
        <h2 className="hub-title">{title}</h2>
        {badge ? <span className="hub-pill">{badge}</span> : null}
      </div>
      <div className="hub-switcher" role="navigation" aria-label="Hub sections">
        {items.map((n) => (
          <button key={n.id} type="button" title={n.label} aria-label={n.label}
            className={`hub-sw${n.id === activeId ? ' on' : ''}`} data-k={`sw-${n.id}`}
            aria-current={n.id === activeId ? 'page' : null}
            onClick={() => {
              if (n.id !== 'task') u.taskDetail = null;
              u.hubView = n.id; S.refresh();
            }}><Ico m={HUB_SVG[n.id]} /></button>
        ))}
      </div>
    </div>
  );
}

// ---- Message
function RecentList({ s }) {
  return (
    <>
      <div className="group paged">
        <div className="ghead"><h2>Recent</h2></div>
        <PagedList pageKey="recent" items={s.recent ?? []} label="Recent" row={(r) => (
          <li key={r.at} className={`item ${r.kind}`}>
            <span className="mark" aria-hidden="true" />
            <span className="text" dir="auto" title={r.text}>{r.kind === 'ask' ? `“${r.text}”` : r.text}</span>
            <span className="meta">{S.ago(r.at)}</span>
          </li>
        )} />
      </div>
      <Foot left={s.usage ? <p className="usage">Today: {s.usage.requests} request{s.usage.requests === 1 ? '' : 's'} · {S.tokens(s.usage.tokens)} tokens</p> : null} />
    </>
  );
}

export function MessageView({ s }) {
  const u = S.store.ui;
  const mac = s.os === 'mac';
  return (
    <>
      <HubSubhead s={s} activeId="message" title="Message" badge={s.usage ? `${s.usage.requests} today` : null} />
      <Group title={null} desc={null} n={null}>
        <div className="actions">
          <BtnAsk s={s} />
          {null}
        </div>
      </Group>
      <Group>
        <RecentList s={s} />
      </Group>
      <AskBar s={s} />
    </>
  );
}

const BtnAsk = ({ s }) => {
  const u = S.store.ui;
  return (
    <div className="actions">
      <Button variant={s.update?.available ? 'ghost' : 'default'} data-k="ask" disabled={s.busy}
        aria-label={s.askKeys ? `Ask ${s.name}, or tap ${s.askKeys} anywhere` : `Ask ${s.name}`}
        title={s.askKeys ? `Or tap ${s.askKeys} anywhere` : null}
        onClick={() => S.act('ask', true)}>Ask</Button>
      <Button variant="ghost" data-k="list" onClick={() => S.act('list', true)}>Show list</Button>
      {s.snap ?? s.os === 'mac' ? <Button variant="ghost" data-k="snap" onClick={() => S.act('snap', true)}>Ask about an area</Button> : null}
      {s.busy
        ? <Button variant="ghost" data-k="stop" onClick={() => S.act('stop')}>Stop</Button>
        : <Button variant="ghost" data-k="new" disabled={!s.canNew} aria-label="Start a new conversation" onClick={() => S.act('new')}>New chat</Button>}
      {s.os === 'mac' ? null : <Button variant="ghost" data-k="show" onClick={() => S.act('show', true)}>Show {s.name}</Button>}
    </div>
  );
};
export { BtnAsk };

// ---- Task (list + detail)
export const DEFAULT_STEPS = [
  { num: 1, phase: 'PHASE 1 · START', label: 'Get the MR', sub: 'No rating needed', state: 'done', logLabel: 'Codexia Code Review', logTime: '00:08:20', single: false, api: false, fe: false },
  { num: 2, phase: 'PHASE 2 · PLANNING', label: 'User Story', sub: 'Rating required', state: 'done', logLabel: 'Understanding User Story', logTime: '00:11:05', single: true, api: true, fe: true },
  { num: 3, phase: 'PHASE 2 · PLANNING', label: 'Technical Docs', sub: 'Rating required · In progress', state: 'active', logLabel: 'Technical Docs Review', logTime: '00:12:38', single: true, api: true, fe: true },
  { num: 4, phase: 'PHASE 2 · PLANNING', label: 'API Docs', sub: 'Rating required (API / Single)', state: 'pending', logLabel: 'API Docs Review', logTime: '--:--:--', single: true, api: true, fe: false },
  { num: 5, phase: 'PHASE 2 · PLANNING', label: 'Grill Me', sub: 'Rating required', state: 'pending', logLabel: 'Grill Me', logTime: '--:--:--', single: true, api: true, fe: true },
  { num: 6, phase: 'PHASE 3 · IMPLEMENTATION', label: 'Code', sub: 'Locked until planning is done', state: 'locked', logLabel: 'Code Review & Implementation', logTime: '--:--:--', single: true, api: true, fe: true },
];
export const makeSteps = (doneUpTo, activeNum, activeLog = '00:12:38') => DEFAULT_STEPS.map((x) => ({
  ...x,
  state: x.num < activeNum && x.num <= doneUpTo ? 'done' : x.num === activeNum ? 'active' : x.num === 6 && activeNum < 6 ? 'locked' : 'pending',
  sub: x.num === activeNum ? (x.single ? 'Rating required · In progress' : 'In progress') : x.sub,
  logTime: x.num < activeNum ? x.logTime : x.num === activeNum ? activeLog : '--:--:--',
}));

// The Orchestration tab's checklist, with how long each step took.
export const ORCHESTRATION_TREE = [
  { label: 'Started', time: '00:00:42' },
  { label: 'Generate stories', time: '00:01:35' },
  { label: 'Save stories', time: '00:00:28' },
  { label: 'Orchestrate stories', time: '00:14:22', children: [
    { label: 'Auto research complete', time: '00:03:12' },
    { label: 'Story verified', time: '00:01:08' },
    { label: 'GitLab synced', time: '00:00:45' },
    { label: 'Tasks created', time: '00:00:36' },
    { label: 'QA refine me completed', time: '00:02:05' },
    { label: 'API docs generated', time: '00:01:52' },
    { label: 'Test cases generated', time: '00:02:18' },
    { label: 'API test cases generated', time: '00:01:47' },
  ] },
  { label: 'API Task', time: '00:08:32', children: [
    { label: 'Mark ready', time: '00:00:31' },
    { label: 'Grill me', time: '00:02:14' },
    { label: 'Planning', time: '00:02:40' },
    { label: 'Coding', time: '00:03:07' },
  ] },
  { label: 'FRONTEND Task', time: '00:07:18', children: [
    { label: 'Mark ready', time: '00:00:29' },
    { label: 'Grill me', time: '00:01:58' },
    { label: 'Planning', time: '00:02:21' },
    { label: 'Coding', time: '00:02:30' },
  ] },
  { label: 'QA Task', time: '00:04:05', children: [
    { label: 'Coding', time: '00:04:05' },
  ] },
  { label: 'Completed', time: '00:00:15' },
];

// 00:14:22 -> 14m 22s, 00:00:42 -> 42s: the duration as people read it.
const formatDuration = (t) => {
  const [h = 0, m = 0, s = 0] = String(t).split(':').map(Number);
  const parts = [];
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || !parts.length) parts.push(`${s}s`);
  return parts.join(' ');
};

function OrchestrationTree() {
  const [closed, setClosed] = useState(() => new Set());
  const toggle = (label) => setClosed((prev) => {
    const next = new Set(prev);
    if (next.has(label)) next.delete(label); else next.add(label);
    return next;
  });
  const setAll = (openAll) => setClosed(openAll
    ? new Set()
    : new Set(ORCHESTRATION_TREE.filter((n) => n.children?.length).map((n) => n.label)));
  return (
    <div className="orch-tree">
      <div className="orch-tree-head">
        <span className="orch-tree-title">ORCHESTRATION</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="text" className="orch-tree-menu-trigger">
              <Badge variant="secondary" className="orch-tree-pill">Completed</Badge>
              <ChevronDown className="orch-tree-menu-chev" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setAll(true)}>Expand all</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setAll(false)}>Collapse all</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="orch-tree-list">
        {ORCHESTRATION_TREE.map((node) => {
          if (!node.children?.length) {
            return (
              <div key={node.label} className="orch-node">
                <CheckCircle2 className="orch-check" />
                <span className="orch-label"><span className="orch-label-text">{node.label}</span></span>
                <span className="orch-time" title={node.time}>{formatDuration(node.time)}</span>
                <span className="orch-arrow-spacer" aria-hidden="true" />
              </div>
            );
          }
          const open = !closed.has(node.label);
          return (
            <Collapsible key={node.label} open={open} onOpenChange={() => toggle(node.label)} className={`orch-group${open ? ' open' : ''}`}>
              <CollapsibleTrigger asChild>
                <Button variant="text" className="orch-node parent">
                  <CheckCircle2 className="orch-check" />
                  <span className="orch-label">
                    <span className="orch-label-text">{node.label}</span>
                    <span className="orch-count" title={`${node.children.length} subtasks`}>{node.children.length}</span>
                  </span>
                  <span className="orch-time" title={node.time}>{formatDuration(node.time)}</span>
                  <ChevronDown className={`orch-arrow${open ? ' open' : ''}`} />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent forceMount className="orch-children">
                <div className="orch-children-clip">
                  <div className="orch-children-inner">
                    {node.children.map((child) => (
                      <div key={child.label} className="orch-node child">
                        <CheckCircle2 className="orch-check" />
                        <span className="orch-label"><span className="orch-label-text">{child.label}</span></span>
                        <span className="orch-time" title={child.time}>{formatDuration(child.time)}</span>
                        <span className="orch-arrow-spacer" aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>
    </div>
  );
}

// The user story behind the task: the whole spec, rendered as the reference's story detail.
export const USER_STORY = {
  crumb: ['TASK', 'Miscellaneous Tasks', 'Sprint 11', 'UI-FORMAT-002'],
  state: 'Closed', when: 'Issue created 4 months ago', by: 'Manish dahal',
  uuid: 'e86c7750-1186-4902-aaca-0ab794593c69',
  code: 'UI-FORMAT-002',
  title: 'USER STORY >> Display Quantity Values in Comma-Formatted Numbers',
  acceptance: [
    'All quantity values display comma-separated formatting (e.g., 1000 → 1,000, 1000000 → 1,000,000)',
    'Whole-number decimals are trimmed: 12.00 → 12, 1000.00 → 1,000',
    'Meaningful decimals are preserved: 12.50 → 12.5 (trailing zero after a non-zero decimal is dropped, but the significant decimal remains)',
    'Formatting is applied via a single shared/reusable utility function (e.g., formatQuantity() using Intl.NumberFormat with minimumFractionDigits: 0 / maximumFractionDigits: 2) instead of duplicated inline logic',
    'Underlying raw numeric values remain unchanged in state, database, and API payloads — only the display layer is affected',
    'Editable input fields (if any) format on blur/display and unformat (raw value) on focus/edit',
    'Negative numbers are formatted correctly (e.g., -1000 → -1,000, -12.50 → -12.5)',
    'Zero is displayed as 0, not 0.00',
    'No regressions in sorting, filtering, or calculations that rely on the raw numeric value',
    'Formatting is consistently applied across all UI components: tables, cards, detail views, forms (read-only state), tooltips, exports, and PDFs',
  ],
  details: [
    { h: 'Business Rules', items: [
      'Quantity formatting must use locale-aware thousand separators (commas for en-US locale)',
      'Display layer formatting must not alter the underlying numeric data stored in state, database, or transmitted via API',
      'Decimal precision should show up to 2 decimal places maximum, with trailing zeros removed when not meaningful',
      "The formatQuantity() utility function must use Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) for consistent formatting",
      'Editable quantity fields must display formatted values when not in focus and raw values when being edited',
    ] },
    { h: 'Dependencies', items: [
      'Implementation of a shared utility function (e.g., formatQuantity()) using Intl.NumberFormat; Existing quantity fields across all UI components (tables, cards, detail views, forms, tooltips, exports, PDFs)',
    ] },
  ],
  fields: [
    { name: 'Quantity', type: 'Decimal/Integer', min: 'NA', max: 'NA', mandatory: 'True', remarks: 'Numeric value representing quantity; displayed with comma separators and trimmed decimals; underlying value remains unchanged' },
  ],
};

// The technical design document for the task, shown when the Technical Docs step is selected.
export const TECHNICAL_DOC = {
  meta: [
    ['Technical Doc UUID:', '7f3a2c90-5b41-4e7a-9c1d-2f8b6a0e4d13'],
    ['Doc Code:', 'TD-QUOTE-014'],
    ['Technical Doc Title:', 'Technical Design — Quote Internal-Note Files (Backend)'],
  ],
  descriptionHeading: 'Technical Doc Description:',
  description: [
    { h: 'Implementation:', items: [
      '`QuoteFile.isInternalNote` **(default false)** — no migration (rolled out separately, per plan).',
      'DTOs `internalNoteFiles` (draft + final): array, max 10, unique fileName, extension check; `url` never read.',
      'Vendors `VendorRfqsService.reconcileInternalNoteFiles`: omit = keep, array = replace, [] = clear; new files moved from temp to `quotes/{rfqNumber}`; dropped files removed from S3 best-effort after commit (logged).',
      '`deleteQuotePart`: collects internal files for part + descendants, best-effort S3 cleanup after delete.',
      'Specs: `docs/specs/quote-internal-note-files/`.',
    ] },
    { h: 'Tests:', items: [
      'New: `internal-note-file.dto.spec`, `vendor-rfqs.service.internal-note-files.spec`, `common/internal-note-guards.spec`, `quote-part-serializer-internal-files.spec`.',
      'Full baseline (once): only failures were 2 `deleteQuotePart` tests (fixed) + ai-pilot suites (P3, missing zod/ai deps, pre-existing).',
      'Scoped runs green; coverage on touched new files 100% (`app.controller`, `guard`, `filter`), dto/serializer >80%.',
      'Lint: touched files clean (only 3 pre-existing warnings in untouched files).',
    ] },
  ],
  additional: [
    { h: 'Business Rules:', items: [
      'A quote can hold at most 10 internal-note files; file names must be unique.',
      'Only allowed extensions are accepted; links are never exposed or read.',
      'Internal-note files stay attached to draft and final quote DTOs; clearing the array removes all files.',
      'Dropped files are removed from S3 best-effort after the commit is logged.',
      '`deleteQuotePart` cascades cleanup to parts and descendants.',
    ] },
    { h: 'Dependencies:', items: [
      'Quote DTOs (`internalNoteFiles` for draft + final), `VendorRfqsService`, `QuotePart` / `PartFile` listeners, S3 storage adapter.',
    ] },
  ],
  fields: {
    heading: 'Associated Fields:',
    columns: ['Name', 'Data Type', 'Min Length/Min Value', 'Max Length/Max Value', 'Is Mandatory?', 'Remarks'],
    rows: [
      ['isInternalNote', 'Boolean', 'NA', 'NA', 'False', 'Defaults to false; marks a quote file as an internal note. No migration — rolled out separately.'],
      ['internalNoteFiles', 'Array<Object>', 'NA', '10', 'False', 'Unique fileName; extension check enforced; url is never read or returned.'],
      ['fileName', 'String', '1', '255', 'True', 'Stored under quotes/{rfqNumber}; omitting it from an update keeps the existing file.'],
      ['quotePartId', 'UUID', 'NA', 'NA', 'True', 'Owns the internal-note files; deleting it runs best-effort S3 cleanup.'],
    ],
  },
};

// The API document for the task, shown when the API Docs step is selected.
export const API_DOC = {
  meta: [
    ['API Doc UUID:', 'c91d4e62-8a07-4b3f-b5e2-1d6c9f0a7b48'],
    ['Doc Code:', 'API-QUOTE-014'],
    ['API Doc Title:', 'API Specification — Quote Internal-Note Files'],
  ],
  descriptionHeading: 'API Doc Description:',
  description: [
    { h: 'Endpoints:', items: [
      '`POST /quotes/{quoteId}/internal-note-files` — upload and attach internal-note files to a quote draft.',
      '`PATCH /quotes/{quoteId}/internal-note-files` — replace the file list; omit to keep, [] to clear.',
      '`DELETE /quotes/{quoteId}/parts/{partId}` — deletes the part and descendants with best-effort S3 cleanup.',
    ] },
    { h: 'Requests and Responses:', items: [
      'Request body: `internalNoteFiles` array (max 10), each item `fileName` + uploaded file; unique names and allowed extensions are validated.',
      'Draft and final quote responses return `internalNoteFiles`; `url` is never read or serialized.',
      'Errors: 400 validation failure (extension, duplicate name, more than 10 files), 404 quote or part not found.',
    ] },
  ],
  additional: [
    { h: 'Business Rules:', items: [
      'Omitted `internalNoteFiles` keeps existing files; an array replaces them; [] clears all files.',
      'New files move from temp storage to `quotes/{rfqNumber}` after commit.',
      'Dropped files are removed from S3 best-effort after the database commit is logged.',
      'Quote parts and descendants are cleaned up on `deleteQuotePart`.',
    ] },
    { h: 'Dependencies:', items: [
      'VendorRfqsService, QuoteFile entity, QuotePart serializer, S3 storage adapter, internal-note guard/filter.',
    ] },
  ],
  fields: {
    heading: 'Associated Fields:',
    columns: ['Name', 'Data Type', 'Min Length/Min Value', 'Max Length/Max Value', 'Is Mandatory?', 'Remarks'],
    rows: [
      ['quoteId', 'UUID', 'NA', 'NA', 'True', 'Quote that owns the internal-note files.'],
      ['internalNoteFiles', 'Array<Object>', '0', '10', 'False', 'Omit = keep, array = replace, [] = clear.'],
      ['fileName', 'String', '1', '255', 'True', 'Unique within the quote; allowed extension required.'],
      ['url', 'String', 'NA', 'NA', 'False', 'Never read, never returned by the API.'],
      ['quotePartId', 'UUID', 'NA', 'NA', 'True', 'Part and descendants are cleaned up on delete.'],
    ],
  },
};

// The Grill Me step's clarification questions, asked before planning is signed off.
export const GRILL_QUESTIONS = [
  { id: 'auto-create', text: 'Should a policy be configured to enable or disable “automatic creation of tasks” when a trip or event is created?',
    options: ['Enable task creation by default', 'Disable task creation by default', 'Enable for platform-wide activation only', 'Enable per-user preference only'] },
  { id: 'status-events', text: 'Which Status Change events (for example CANCEL, COMPLETED) should trigger task creation?',
    options: ['Create tasks for “COMPLETED” status', 'Create tasks for “CANCEL” status', 'Create tasks for “IN_PROGRESS” status', 'Do not create tasks on status change'] },
  { id: 'max-frequency', text: 'What is the maximum frequency of tasks allowed for periodic events?',
    options: ['Daily / Monthly frequency limit', 'Weekly frequency limit only', 'No frequency limit', 'Custom cron expression'] },
  { id: 'duplicates', text: 'How should duplicate creation of tasks be handled?',
    options: ['Disallow duplicate task creation', 'Allow duplicates with warning', 'Merge into existing open task', 'Deduplicate by event id only'] },
  { id: 'timezone', text: 'Which timezone should apply when evaluating policy windows?',
    options: ['Use system default timezone', 'Use user’s local timezone', 'Use tenant configured timezone', 'Use UTC for all evaluations'] },
  { id: 'retroactive', text: 'Should policy changes apply retroactively to in-flight trips and events?',
    options: ['Apply to new trips/events only', 'Apply retroactively to open trips', 'Prompt operator on publish', 'Schedule overnight backfill'] },
  { id: 'exceptions', text: 'Who can approve policy exceptions outside the configured rules?',
    options: ['Tenant admin only', 'Any project manager', 'Requester with dual approval', 'No exceptions allowed'] },
  { id: 'notifications', text: 'Which notification methods should be used when task frequency changes?',
    options: ['Email notification', 'System notification', 'SMS notification', 'No notification'] },
];

export const SAMPLE_TASKS = [
  { id: 'mr-482', kind: 'USER STORY', summaryTitle: 'Quote internal-note files (backend)', desc: 'Compare current self-evaluation with a previous evaluation side-by-side on the admin edit page', notes: [{"h":"Implemented","items":["`QuoteFile.isInternalNote` **(default false)**. No migration (rolled out separately, per plan).","DTOs `internalNoteFiles` (draft + final): array, max 10, unique fileName, extension check; url never read.","Vendors `VendorRfqsService.reconcileInternalNoteFiles`: omit=keep, array=replace, []=clear; new files moved from temp to `quotes/{rfqNumber}`; dropped files removed from S3 best-effort after commit (logged).","`deleteQuotePart`: collects internal files for part + descendants, best-effort S3 cleanup after delete.","Specs: `docs/specs/quote-internal-note-files/`."]},{"h":"Tests","items":["New: internal-note-file.dto.spec, vendor-rfqs.service.internal-note-files.spec, common/internal-note-guards.spec, quote-part-serializer-internal-files.spec; updated app.controller.spec, quote.repository.spec, vendor-rfqs.service.spec (deleteQuotePart mocks).","Full baseline (once): only failures were 2 deleteQuotePart tests (fixed) + ai-pilot suites (P3, missing zod/ai deps, pre-existing).","Scoped runs green; coverage on touched new files 100% (app.controller, guard, filter), dto/serializer >80%.","Lint: touched files clean (only 3 pre-existing warnings in untouched files)."]},{"h":"Not done / notes","items":["Frontend items out of scope. `quote.repository.ts`/`vendor-rfqs.service.ts` file-level coverage not measured (huge files); new methods covered by specs.","Steering docs absent in repo `docs/prompt/steering`","parts-files tree builder reads PartFile (not quote_files), so no change needed; internal files blocked at the listeners that copy quote files into part files.","DB column must exist before deploy."]}], story: USER_STORY, code: 'MR !482', project: 'Wallet', pic: 'projects/wallet.svg', by: 'Codexia Agent', ago: '12 min ago', title: 'E2E: Add multi-currency wallet top-up flow', src: 'codexia/wallet-topup', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:47:12', step: 3, steps: makeSteps(2, 3, '00:12:38') },
  { id: 'mr-479', code: 'MR !479', project: 'Auth', pic: 'projects/auth.svg', by: 'Orvix Agent', ago: '28 min ago', title: 'Fix OAuth PKCE token refresh race on system wake', src: 'orvix/auth-refresh', dst: 'main', status: 'Needs review', tone: 'cyan', logged: '00:24:10', step: 2, steps: makeSteps(1, 2, '00:09:42') },
  { id: 'tsk-474', code: 'TSK #474', project: 'Orvix Hub', pic: 'projects/hub.svg', by: 'You', ago: '1 hr ago', title: 'Refine dark glassmorphism radial hub orbital interactions', src: 'ui/radial-hub', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:38:05', step: 4, steps: makeSteps(3, 4, '00:14:20') },
  { id: 'mr-471', code: 'MR !471', project: 'Webhooks', pic: 'projects/webhooks.svg', by: 'Codexia Agent', ago: '2 hr ago', title: 'Add exponential backoff to webhook delivery worker', src: 'codexia/webhook-retry', dst: 'release/2.4', status: 'Ready to merge', tone: 'green', logged: '01:02:18', step: 5, steps: makeSteps(4, 5, '00:18:10') },
  { id: 'tsk-468', code: 'TSK #468', project: 'Infra', pic: 'projects/infra.svg', by: 'Sprint Bot', ago: '3 hr ago', title: 'Migrate local session cache to WAL SQLite checkpointing', src: 'infra/sqlite-wal', dst: 'main', status: 'Planning', tone: 'purple', logged: '00:15:44', step: 2, steps: makeSteps(1, 2, '00:07:19') },
  { id: 'mr-463', code: 'MR !463', project: 'Desktop', pic: 'projects/desktop.svg', by: 'Sarah Agent', ago: '5 hr ago', title: 'Audit global talk & ask hotkeys conflict on Windows 11', src: 'fix/win-hotkeys', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:31:50', step: 3, steps: makeSteps(2, 3, '00:10:15') },
  { id: 'tsk-459', code: 'TSK #459', project: 'Voice', pic: 'projects/voice.svg', by: 'You', ago: 'Yesterday', title: 'Optimize Parakeet voice model cold-start initialization', src: 'perf/voice-preload', dst: 'main', status: 'Waiting input', tone: 'cyan', logged: '00:19:03', step: 3, steps: makeSteps(2, 3, '00:06:51') },
  { id: 'mr-452', code: 'MR !452', project: 'Billing', pic: 'projects/billing.svg', by: 'Codexia Agent', ago: 'Yesterday', title: 'Add CSV and PDF export for monthly billing ledger', src: 'codexia/ledger-export', dst: 'main', status: 'Changes requested', tone: 'red', logged: '00:54:27', step: 5, steps: makeSteps(4, 5, '00:16:04') },
  { id: 'tsk-447', code: 'TSK #447', project: 'Second Brain', pic: 'projects/brain.svg', by: 'You', ago: '2 days ago', title: 'Wire Second Brain markdown wiki backlink indexer', src: 'feat/sb-backlinks', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:29:40', step: 3, steps: makeSteps(2, 3, '00:11:30') },
  { id: 'mr-441', code: 'MR !441', project: 'Security', pic: 'projects/security.svg', by: 'Ultren Agent', ago: '3 days ago', title: 'Harden command safety sandbox rules for PowerShell scripts', src: 'sec/ps-safety', dst: 'main', status: 'Approved', tone: 'green', logged: '01:12:09', step: 6, steps: makeSteps(5, 6, '00:21:45') },
];

function TaskCard({ t }) {
  const project = t.project ?? 'Workspace';
  const pic = t.pic ?? 'projects/hub.svg';
  const steps = t.steps ?? DEFAULT_STEPS;
  const done = steps.filter((x) => x.state === 'done').length;
  const active = steps.find((x) => x.state === 'active') ?? steps.find((x) => x.state === 'pending') ?? steps[steps.length - 1];
  return (
    <button type="button" className="px tcard" role="listitem" data-k={`task-${t.id}`}
      aria-label={`${project}, ${t.code}: ${t.title} — ${t.status}`}
      onClick={() => { const u = S.store.ui; u.taskDetail = t.id; u.taskStep = t.step ?? 3; u.taskRunning = true; S.refresh(); }}>
      <span className="tcard-cover" aria-hidden="true">
        <img src={pic} alt="" draggable="false" />
      </span>
      <span className="tcard-body">
        <span className="tcard-top">
          <span className="tcard-project">{project}</span>
          <span className="tcard-code">{t.code}</span>
          <span className={`tcard-status ${t.tone}`}><i aria-hidden="true" />{t.status}</span>
        </span>
        <span className="tcard-title">{t.title}</span>
        <span className="tcard-byline">opened by <b>{t.by}</b><span className="tsep" aria-hidden="true">·</span><span className="tcard-when"><Clock3 size={11} aria-hidden="true" />{t.ago}</span></span>
        <span className="tcard-bottom">
          <span className="tbranch" title={`${t.src} → ${t.dst}`}>
            <GitBranch size={13} aria-hidden="true" />
            <span className="tbranch-src">{t.src}</span>
            <ArrowRight size={12} aria-hidden="true" className="tbranch-arrow" />
            <span className="tbranch-dst">{t.dst}</span>
          </span>
          <span className="tcard-right">
            <span className="tprog" title={`Review progress: ${done} of ${steps.length}${active ? ` · ${active.label}` : ''}${t.logged ? ` · ${t.logged} logged` : ''}`}>
              <span className="tprog-bars" aria-hidden="true">
                {steps.map((x, i) => <i key={x.num ?? i} className={x.state === 'done' ? 'done' : x.state === 'active' ? 'on' : ''} />)}
              </span>
              <span className="tprog-num">{done}<span>/{steps.length}</span></span>
            </span>
            <span className="tcard-open" aria-hidden="true"><ArrowUpRight size={14} /></span>
          </span>
        </span>
      </span>
    </button>
  );
}

export const taskListView = (tasks) => (
  <div className="tlist" role="list" aria-label="Tasks">{tasks.map((t) => <TaskCard key={t.id} t={t} />)}</div>
);

import { RoutinesTab } from '@/pages/parts.jsx';
import { CommitList } from '@/pages/memory.jsx';
import { SkillList, FactList } from '@/pages/memory.jsx';

export function TaskView({ s }) {
  const u = S.store.ui;
  const tasks = s.tasks?.length ? s.tasks : SAMPLE_TASKS;
  if (u.taskDetail) {
    const selected = tasks.find((t) => t.id === u.taskDetail) ?? tasks[0];
    if (selected) return <TaskDetail s={s} t={selected} />;
  }
  const t = ['tasks', 'commits', 'routines'].includes(u.taskTab) ? u.taskTab : 'tasks';
  const cCount = s.commitments?.length ?? 0, jCount = s.jobs?.length ?? 0;
  const body = t === 'tasks' ? taskListView(tasks) : t === 'routines' ? <RoutinesTab s={s} plain /> : <CommitList s={s} plain />;
  return (
    <>
      <HubSubhead s={s} activeId="task" title="Task" badge={`${tasks.length} tasks`} />
      <TabRow id="task-panel" label="Tasks" on={t} pick={(id) => { u.taskTab = id; }}
        right={<LinkBtn label="Open overlay list" k="task-overlay-list" onClick={() => S.act('list', true)} />}
        tabs={[['tasks', `Tasks (${tasks.length})`], ['commits', `Commitments${cCount ? ` (${cCount})` : ''}`], ['routines', `Routines & Jobs${jCount ? ` (${jCount})` : ''}`]]} />
      {body}
    </>
  );
}

const RATE = S.RATE_NAMES;

// Inline `code` and **bold** in notes render as chip / bold; the rest stays plain text.
export function Txt({ text = '' }) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) => (p.startsWith('`') && p.endsWith('`')
        ? <code key={i} className="note-code">{p.slice(1, -1)}</code>
        : p.startsWith('**') && p.endsWith('**')
        ? <b key={i}>{p.slice(2, -2)}</b>
        : <span key={i}>{p}</span>))}
    </>
  );
}

// The header chip of the task detail: run badge, meta, id/kind pills, the title, the description
// strip and — on the right — the clock and the status pill (the reference layout's top card).
function TdHead({ t }) {
  const u = S.store.ui;
  const logged = t.logged ?? '00:47:12';
  const isMr = /^mr/i.test(String(t.id)) || /^MR/i.test(t.code ?? '');
  return (
    <Card className="td-head-card">
      <div className="td-head-body">
        <Button variant="ghost" size="iconSm" className="td-head-back" data-k="td-back" aria-label="Back to tasks" title="Back to tasks"
          onClick={() => { u.taskDetail = null; S.refresh(); }}><ArrowLeft /></Button>
        <span className="td-head-icon" aria-hidden="true">
          {isMr ? <GitPullRequest /> : <ListChecks />}
        </span>
        <div className="td-head-info">
          <div className="td-head-topline">
            <div className="td-head-meta-row">
              <span className="td-code">{t.code}</span>
              <span className="td-id">#{t.id}</span>
              {t.kind ? (
                t.story
                  ? <Button variant="text" className="td-kind td-kind-link" data-k="td-story" title="Open the user story"
                      onClick={() => { u.hubView = 'userstory'; S.refresh(); }}>{t.kind}<ArrowUpRight /></Button>
                  : <Badge variant="secondary" className="td-kind">{t.kind}</Badge>
              ) : null}
              <span className="td-branch"><GitBranch /><span>{t.src}</span><ArrowRight /><b>{t.dst}</b></span>
            </div>
            <div className="td-head-toolbar-right">
              <Badge variant="outline" className={`td-head-status ${t.tone ?? 'amber'}`}>
                <span className="td-status-dot" aria-hidden="true" />
                {t.status}
              </Badge>
              <Badge variant="outline" className="td-head-time" title={`Time logged: ${logged}`}>
                <Clock3 />
                {formatDuration(logged)}
              </Badge>
            </div>
          </div>
          <div className="td-head-title">{t.title}</div>
          <div className="td-head-desc"><Txt text={t.desc ?? `Compare and rate this ${t.kind ? t.kind.toLowerCase() : 'task'} — ${t.src} → ${t.dst}, then log the time spent on the right.`} /></div>
        </div>
      </div>
    </Card>
  );
}

// The user story spec: UUID, code, title, acceptance criteria, additional details and fields.
function StoryDetails({ story }) {
  return (
    <div className="story-detail">
      <div className="story-sec">
        <div className="story-kv"><span>User Story UUID:</span><b>{story.uuid}</b></div>
        <div className="story-kv"><span>Story Code:</span><b>{story.code}</b></div>
        <div className="story-kv"><span>User Story Title:</span><b>{story.title}</b></div>
      </div>
      <div className="story-sec">
        <div className="sum-h">User Story Description:</div>
        <div className="story-crit">
          <div className="story-subh">Acceptance Criteria:</div>
          <ul className="sum-list">
            {story.acceptance.map((it, i) => <li key={i}><Txt text={it} /></li>)}
          </ul>
        </div>
      </div>
      <div className="story-sec">
        <div className="sum-h">Additional Details:</div>
        {story.details.map((d) => (
          <div className="story-crit" key={d.h}>
            <div className="story-subh">{d.h}:</div>
            <ul className="sum-list">
              {d.items.map((it, i) => <li key={i}><Txt text={it} /></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="story-sec">
        <div className="sum-h">Associated Fields:</div>
        <div className="story-table-wrap">
          <table className="td-table story-fields">
            <thead>
              <tr>
                <th>Name</th><th>Data Type</th><th>Min Length/Min Value</th><th>Max Length/Max Value</th><th>Is Mandatory?</th><th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {story.fields.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td><td>{f.type}</td><td>{f.min}</td><td>{f.max}</td><td>{f.mandatory}</td><td>{f.remarks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// A technical or API document spec, rendered in the same layout as the user story detail.
function SpecDetails({ spec }) {
  return (
    <div className="story-detail">
      <div className="story-sec">
        {spec.meta.map(([label, value]) => (
          <div className="story-kv" key={label}><span>{label}</span><b>{value}</b></div>
        ))}
      </div>
      <div className="story-sec">
        <div className="sum-h">{spec.descriptionHeading}</div>
        {spec.description.map((g) => (
          <div className="story-crit" key={g.h}>
            <div className="story-subh">{g.h}</div>
            <ul className="sum-list">
              {g.items.map((it, i) => <li key={i}><Txt text={it} /></li>)}
            </ul>
          </div>
        ))}
      </div>
      {spec.additional?.length ? (
        <div className="story-sec">
          <div className="sum-h">Additional Details:</div>
          {spec.additional.map((g) => (
            <div className="story-crit" key={g.h}>
              <div className="story-subh">{g.h}</div>
              <ul className="sum-list">
                {g.items.map((it, i) => <li key={i}><Txt text={it} /></li>)}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
      {spec.fields ? (
        <div className="story-sec">
          <div className="sum-h">{spec.fields.heading ?? 'Associated Fields:'}</div>
          <div className="story-table-wrap">
            <table className="td-table story-fields">
              <thead>
                <tr>{spec.fields.columns.map((c) => <th key={c}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {spec.fields.rows.map((r) => (
                  <tr key={r[0]}>{r.map((cell, i) => <td key={i}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// The mid card: a generated summary of where the review stands (bullets with `code` chips),
// the agent chat under it, and the ask bar.
function SummaryCard({ s, t, activeStep }) {
  const u = S.store.ui;
  const chatName = (who) => (who === 'me' ? 'You' : s.name ?? 'Orvix');
  const logLabel = activeStep.logLabel;
  const storyStep = activeStep.num === 2;
  const grillStep = activeStep.num === 5;
  const story = t.story ?? USER_STORY;
  const docSpec = activeStep.num === 3 ? (t.techDoc ?? TECHNICAL_DOC) : activeStep.num === 4 ? (t.apiDoc ?? API_DOC) : null;
  const specTitle = storyStep ? `User Story — ${story.code}` : docSpec ? `${activeStep.label} — ${docSpec.meta[1][1]}` : `Summary — ${t.summaryTitle ?? t.code}`;
  const g = (u.grill ??= { answers: {}, notes: {}, saved: {}, savedNotes: {}, openNotes: new Set() });
  const openNotes = (g.openNotes ??= new Set());
  const grillStatus = (q) => {
    const ans = g.answers[q.id];
    const saved = !!ans && g.saved?.[q.id] === ans && (g.notes?.[q.id] ?? '') === (g.savedNotes?.[q.id] ?? '');
    return saved ? 'saved' : ans ? 'answered' : 'pending';
  };
  const grillAnswered = GRILL_QUESTIONS.filter((q) => g.answers[q.id]).length;
  const grillSaved = GRILL_QUESTIONS.filter((q) => g.saved?.[q.id]).length;
  const grillDirty = GRILL_QUESTIONS.some((q) => (g.answers[q.id] ?? '') !== (g.saved?.[q.id] ?? '') || (g.notes[q.id] ?? '') !== (g.savedNotes?.[q.id] ?? ''));
  const saveGrill = () => {
    g.saved = { ...g.answers };
    g.savedNotes = { ...g.notes };
    const n = GRILL_QUESTIONS.filter((q) => g.saved[q.id]).length;
    S.note(`Saved ${n} of ${GRILL_QUESTIONS.length} Grill Me answers to Refine.`);
    S.refresh();
  };
  const jumpToQuestion = (id) => {
    const body = document.querySelector('.grill-body');
    const el = document.getElementById(`grill-q-${id}`);
    if (!body || !el) return;
    body.scrollTo({ top: el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 6, behavior: 'smooth' });
  };
  const chatKey = `${t.id}:${activeStep.num}`;
  const intro = storyStep
    ? `This is ${t.by}'s user story ${story.code}, exactly as it arrived. Ask for a change — "tighten the acceptance criteria", "add a business rule", "cut it to the key points" — and I'll edit it in place.`
    : `This is ${t.by}'s ${logLabel}, exactly as it arrived. Ask for a change — "explain the FX cache", "add an idempotency section", "cut it to the key points" — and I'll edit it in place.`;
  const msgs = (u.chat[chatKey] ??= [{ who: 'ai', text: intro }]);
  const logRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
  const input = useRef(null);
  const fileRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const filesByChat = (u.tdAskFiles ??= {});
  const files = (filesByChat[chatKey] ??= []);
  const addFiles = (list) => {
    const incoming = [...(list ?? [])].filter((f) => f && String(f.type || '').startsWith('image/'));
    if (!incoming.length) return;
    const room = Math.max(0, 4 - files.length);
    if (incoming.length > room) S.note('Up to 4 images per message.', true);
    for (const f of incoming.slice(0, room)) {
      if (f.size > 5 * 1024 * 1024) { S.note(`${f.name || 'Image'} is over 5 MB.`, true); continue; }
      const reader = new FileReader();
      reader.onload = () => {
        files.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: f.name || 'screenshot.png', dataUrl: String(reader.result) });
        S.refresh();
      };
      reader.readAsDataURL(f);
    }
  };
  const onPick = (e) => { addFiles(e.target.files); e.target.value = ''; };
  const send = () => {
    const el = input.current;
    if (!el) return;
    const v = el.value.trim();
    const attached = files.slice();
    if (!v && !attached.length) { el.focus(); return; }
    u.chat[chatKey].push({ who: 'me', text: v.slice(0, 500), ...(attached.length ? { images: attached } : {}) });
    u.tdAskFiles[chatKey] = [];
    el.value = '';
    S.refresh();
    clearTimeout(send.t);
    send.t = setTimeout(() => { u.chat[chatKey].push({ who: 'ai', text: S.chatReplyFor(logLabel) }); S.refresh(); }, 650);
  };
  // Sections: a task carries ready-made Figma notes (sections) when present; otherwise derive
  // them from the step states.
  const all = t.steps ?? DEFAULT_STEPS;
  let secs = [];
  if (Array.isArray(t.notes) && t.notes.length && typeof t.notes[0] === 'object') {
    secs = t.notes; // { h, items } sections, straight from the reference content
  }
  if (!secs.length) {
    const done = all.filter((x) => x.state === 'done');
    const open = all.filter((x) => x.state !== 'done' && x.state !== 'locked');
    if (done.length) secs.push({ h: 'Completed', items: done.map((x) => `\`${x.logLabel}\` — ${x.sub}`) });
    if (t.notes?.length) secs.push({ h: 'Implemented', items: t.notes });
    secs.push({ h: 'Now in review', items: [`\`${logLabel}\` — rating required · the ask bar below sends follow-up changes`] });
    if (open.length) secs.push({ h: 'Not done / notes', items: open.map((x) => `${x.label} — ${x.sub}`) });
  }
  return (
    <div className="px td-card td-middle summary">
      {grillStep ? (
        <>
          <div className="grill-head">
            <div className="grill-agent-row">
              <div className="grill-agent">
                <span className="grill-avatar" aria-hidden="true">C</span>
                <div className="grill-agent-id"><b>Codexia</b><span>AI Agent</span></div>
              </div>
              <span className="grill-tag">Loading Policy · Refine</span>
            </div>
            <p className="grill-intro">Review all Loading Policy refine questions below. Fill in any order, then click Save Strategy to push your answers into the Refine panel. After that I'll ask before starting the next implementation work.</p>
          </div>
          <div className="grill-toolbar">
            <div className="grill-toolbar-top">
              <div className="grill-toolbar-title">
                <div className="grill-h">Clarifications Needed</div>
                <div className="grill-count"><b>{grillSaved}</b> of {GRILL_QUESTIONS.length} saved in Refine{grillAnswered > grillSaved ? <span className="grill-draft-note"> · {grillAnswered - grillSaved} drafted</span> : null}</div>
              </div>
              <Button variant="default" size="sm" className="grill-save-btn" data-k="grill-save" disabled={!grillDirty || !grillAnswered}
                title={!grillAnswered ? 'Choose at least one answer first' : 'Push your answers into the Refine panel'}
                onClick={saveGrill}>Save Strategy</Button>
            </div>
            <div className="grill-progress" aria-hidden="true">
              <span className="grill-progress-draft" style={{ width: `${(grillAnswered / GRILL_QUESTIONS.length) * 100}%` }} />
              <span className="grill-progress-saved" style={{ width: `${(grillSaved / GRILL_QUESTIONS.length) * 100}%` }} />
            </div>
            <div className="grill-jump" role="navigation" aria-label="Jump to a question">
              {GRILL_QUESTIONS.map((q, idx) => {
                const st = grillStatus(q);
                return (
                  <button key={q.id} type="button" data-k={`grill-jump-${idx + 1}`}
                    className={`grill-jump-btn ${st}`} title={`Question ${idx + 1} — ${st}`}
                    aria-label={`Go to question ${idx + 1}, ${st}`}
                    onClick={() => jumpToQuestion(q.id)}>{idx + 1}</button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="td-card-head">
          <div>
            <div className="sum-title">{specTitle}</div>
            <div className="sum-sub">{logLabel}</div>
          </div>
        </div>
      )}
      <div className={`sum-body${grillStep ? ' grill-body' : ''}`}>
        {grillStep ? (
          <div className="grill-list">
            {GRILL_QUESTIONS.map((q, idx) => {
              const ans = g.answers[q.id];
              const n = idx + 1;
              const status = grillStatus(q);
              const statusLabel = status === 'saved' ? 'Saved' : status === 'answered' ? 'Answered' : 'Pending';
              const noteOpen = openNotes.has(q.id);
              const hasNote = !!(g.notes[q.id] ?? '').trim();
              return (
                <article className={`grill-q ${status}`} key={q.id} id={`grill-q-${q.id}`} data-k={`grill-q-${n}`}>
                  <div className="grill-q-head">
                    <div className="grill-q-title-wrap">
                      <span className="grill-q-num" aria-hidden="true">{String(n).padStart(2, '0')}</span>
                      <span className="grill-q-of">Question {n} of {GRILL_QUESTIONS.length}</span>
                    </div>
                    <span className={`grill-status ${status}`}>{statusLabel}</span>
                  </div>
                  <div className="grill-q-text">{q.text}</div>
                  <div className="grill-opts" role="radiogroup" aria-label={`Question ${n}`}>
                    {q.options.map((opt, i) => (
                      <button key={opt} type="button" role="radio" aria-checked={String(ans === opt)}
                        tabIndex={ans === opt ? 0 : -1} data-k={`grill-${n}-opt-${i}`}
                        className={`grill-opt${ans === opt ? ' on' : ''}`}
                        onClick={() => { g.answers[q.id] = opt; S.refresh(); }}>
                        <span className="grill-radio" aria-hidden="true" />
                        <span className="grill-opt-label">{opt}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" className="grill-note-toggle" aria-expanded={String(noteOpen)}
                    data-k={`grill-note-toggle-${n}`}
                    onClick={() => { if (noteOpen) openNotes.delete(q.id); else openNotes.add(q.id); S.refresh(); }}>
                    <span className="grill-note-toggle-icon" aria-hidden="true">{noteOpen ? '−' : '+'}</span>
                    <span>Plan / strategy (optional)</span>
                    {hasNote && !noteOpen ? <span className="grill-note-badge">Note</span> : null}
                  </button>
                  {noteOpen ? (
                    <textarea id={`grill-note-${q.id}`} className="grill-note" rows={2} maxLength={1000}
                      aria-label={`Plan / strategy for question ${n}`}
                      placeholder="Add a short note for this decision…"
                      value={g.notes[q.id] ?? ''}
                      onChange={(e) => { g.notes[q.id] = e.target.value; S.refresh(); }} />
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : storyStep ? <StoryDetails story={story} /> : docSpec ? <SpecDetails spec={docSpec} /> : secs.map((g) => (
          <div className="sum-sec" key={g.h}>
            <div className="sum-h">{g.h}</div>
            <ul className="sum-list">
              {g.items.map((it, i) => <li key={i}><Txt text={it} /></li>)}
            </ul>
          </div>
        ))}
        {msgs.length > 1 ? (
          <div className="sum-chat" role="log" aria-live="polite" ref={logRef}>
            {msgs.map((m, i) => (
              <div className={`td-msg ${m.who}`} key={i}>
                <span className="td-msg-who">{chatName(m.who)}</span>
                <span className="td-msg-text"><Txt text={m.text} /></span>
                {m.images?.length ? (
                  <div className="td-msg-images">
                    {m.images.map((img) => <img key={img.id} className="td-msg-img" src={img.dataUrl} alt={img.name} title={img.name} />)}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <div className={`td-ask${dragOver ? ' dragging' : ''}`}
        onDragOver={(e) => { if ([...(e.dataTransfer?.types ?? [])].includes('Files')) { e.preventDefault(); setDragOver(true); } }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); addFiles([...(e.dataTransfer?.files ?? [])]); }}>
        {files.length ? (
          <div className="td-ask-files">
            {files.map((f) => (
              <div className="td-ask-file" key={f.id}>
                <img src={f.dataUrl} alt={f.name} title={f.name} />
                <button type="button" className="td-ask-file-x" aria-label={`Remove ${f.name}`} title="Remove image"
                  onClick={() => { const i = files.findIndex((x) => x.id === f.id); if (i >= 0) files.splice(i, 1); S.refresh(); }}>×</button>
              </div>
            ))}
          </div>
        ) : null}
        <input ref={input} className="td-ask-text" type="text" placeholder="Ask for follow-up changes" aria-label="Ask for follow-up changes"
          onPaste={(e) => {
            const imgs = [...(e.clipboardData?.items ?? [])].filter((it) => it.type.startsWith('image/'));
            if (!imgs.length) return;
            e.preventDefault();
            addFiles(imgs.map((it) => it.getAsFile()).filter(Boolean));
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } else if (e.key === 'Escape') e.stopPropagation(); }} />
        <div className="td-ask-actions">
          <div className="td-ask-tools">
            <span className="td-ask-plus" data-k="td-attach" title="Insert this step's context"
              onClick={() => { input.current.value = `About "${logLabel}": `; input.current?.focus(); }}>+</span>
            <button type="button" className="td-ask-attach td-ask-icon" data-k="td-attach-image"
              title="Attach images or screenshots — paste with Ctrl+V or drop here" aria-label="Attach images or screenshots"
              onClick={() => fileRef.current?.click()}><ImagePlus size={16} /></button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
          </div>
          <div className="td-ask-cluster">
            <SelectField aria="Model for this ask" k="td-model" value="" first={s.model?.name ?? 'Model'} onChange={() => {}} optgroups={[]} />
            <span className="td-ask-icon" data-k="td-mic" title="Talk instead — toggles voice control (⌃⌥)" onClick={() => S.act('voice')}><Ico m={HUB_SVG.mic} /></span>
            <Button variant="dark" size="iconSm" className="td-ask-send" data-k="td-ask-send" aria-label="Send"
              onClick={send}><Ico m={HUB_SVG.send} /></Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// The right card's Review tab: one independent feedback form per review step, labelled with the step.
function RateForm({ activeStep, t }) {
  const u = S.store.ui;
  const commentFileRef = useRef(null);
  const [commentDragOver, setCommentDragOver] = useState(false);
  const needsReview = Boolean(activeStep.single || activeStep.api || activeStep.fe) || /rating required/i.test(activeStep.sub ?? '');
  const formLabel = `Step ${activeStep.num} · ${activeStep.label}`;
  if (!needsReview) {
    return (
      <div className="rform rform-empty">
        <div className="rform-target" data-k="rf-target" role="note" aria-label={`Feedback form for ${formLabel}`}>
          <span className="rform-target-k">Feedback form</span>
          <span className="rform-target-v">{formLabel}</span>
        </div>
        <div className="rform-h">No review needed</div>
        <p className="rform-lead">This step doesn’t need a rating or timelog. Pick a step marked “Rating required” to leave feedback.</p>
      </div>
    );
  }
  const key = `rf:${t.id}:${activeStep.num}`;
  const f = (u.rateForm[key] ??= { stars: 0, hover: 0, comment: '', timelog: '', min: 0, images: [] });
  const commentFiles = (f.images ??= []);
  const ready = f.stars > 0 && f.comment.trim().length > 0 && f.min > 0;
  const addCommentFiles = (list) => {
    const incoming = [...(list ?? [])].filter((file) => file && String(file.type || '').startsWith('image/'));
    if (!incoming.length) return;
    const room = Math.max(0, 4 - commentFiles.length);
    if (incoming.length > room) S.note('Up to 4 images per comment.', true);
    for (const file of incoming.slice(0, room)) {
      if (file.size > 5 * 1024 * 1024) { S.note(`${file.name || 'Image'} is over 5 MB.`, true); continue; }
      const reader = new FileReader();
      reader.onload = () => {
        commentFiles.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: file.name || 'screenshot.png', dataUrl: String(reader.result) });
        S.refresh();
      };
      reader.readAsDataURL(file);
    }
  };
  const rateLead = activeStep.num === 2 ? 'Rate this user story, add a comment and generate a timelog for the time spent.'
    : activeStep.num === 3 ? 'Rate this technical doc, add a comment and generate a timelog for the time spent.'
    : activeStep.num === 4 ? 'Rate this API doc, add a comment and generate a timelog for the time spent.'
    : `Rate ${activeStep.label}, add a comment and generate a timelog for the time spent.`;
  const ai = () => {
    f.timelog = `${f.stars}/5 for "${activeStep.logLabel}" — ${f.comment.trim()}${f.min ? ` Spent about ${f.min}m focused.` : ''} No open threads left.`;
    S.refresh();
  };
  const submit = () => {
    const chatKey = `${t.id}:${activeStep.num}`;
    const attached = (f.images ?? []).slice();
    (u.chat[chatKey] ??= []).push({ who: 'me', text: `Rating ★${f.stars} · ${f.min}m · ${f.comment.trim().slice(0, 160)}`, ...(attached.length ? { images: attached } : {}) });
    u.chat[chatKey].push({ who: 'ai', text: `Rating saved for **${activeStep.logLabel}**: ★${f.stars}, ${f.min}m logged. The timelog went to your timesheet.` });
    (u.feedback ??= {})[key] = { stars: f.stars, comment: f.comment.trim(), timelog: f.timelog.trim(), min: f.min, at: Date.now() };
    u.rateForm[key] = { stars: 0, hover: 0, comment: '', timelog: '', min: 0, images: [] };
    S.note(`${activeStep.logLabel} rating and timelog submitted.`);
    S.refresh();
  };
  return (
    <div className="rform" data-step={activeStep.num}>
      <div className="rform-target" data-k="rf-target" role="note" aria-label={`Feedback form for ${formLabel}`}>
        <span className="rform-target-k">Feedback form</span>
        <span className="rform-target-v">{formLabel}</span>
      </div>
      <div className="rform-h">Rate and log your time</div>
      <p className="rform-lead">{rateLead}</p>
      <div className="rform-fld">
        <div className="rform-lbl">Rating <span className="req">*</span></div>
        <div className="stars" role="radiogroup" aria-label={`Rating for ${activeStep.logLabel}`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={String(f.stars >= n)} data-k={`star:${n}`}
              className={`star${(f.hover || f.stars) >= n ? ' on' : ''}`}
              onMouseEnter={() => { f.hover = n; S.refresh(); }}
              onMouseLeave={() => { f.hover = 0; S.refresh(); }}
              onClick={() => { f.stars = n; S.refresh(); }}><Ico m={TASK_SVG.star} /></button>
          ))}
          <span className="stars-hint" aria-hidden="true">{f.stars ? `★ ${f.stars}/5` : 'Select a rating'}</span>
        </div>
      </div>
      <div className={`rform-fld${commentDragOver ? ' dragging' : ''}`}
        onDragOver={(e) => { if ([...(e.dataTransfer?.types ?? [])].includes('Files')) { e.preventDefault(); setCommentDragOver(true); } }}
        onDragLeave={() => setCommentDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setCommentDragOver(false); addCommentFiles([...(e.dataTransfer?.files ?? [])]); }}>
        <div className="rform-lbl rform-lbl-row">
          <span>Comment <span className="req">*</span></span>
          <button type="button" className="rform-attach" data-k="rf-attach"
            title="Attach images or screenshots — paste with Ctrl+V or drop here" aria-label="Attach images or screenshots to your comment"
            onClick={() => commentFileRef.current?.click()}><ImagePlus size={14} /><span>Add image</span></button>
          <input ref={commentFileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addCommentFiles(e.target.files); e.target.value = ''; }} />
        </div>
        {commentFiles.length ? (
          <div className="rform-images">
            {commentFiles.map((img) => (
              <div className="rform-image" key={img.id}>
                <img src={img.dataUrl} alt={img.name} title={img.name} />
                <button type="button" className="rform-image-x" aria-label={`Remove ${img.name}`} title="Remove image"
                  onClick={() => { const i = commentFiles.findIndex((x) => x.id === img.id); if (i >= 0) commentFiles.splice(i, 1); S.refresh(); }}>×</button>
              </div>
            ))}
          </div>
        ) : null}
        <textarea className="rform-area" rows={3} maxLength={2500} value={f.comment}
          onPaste={(e) => {
            const imgs = [...(e.clipboardData?.items ?? [])].filter((it) => it.type.startsWith('image/'));
            if (!imgs.length) return;
            e.preventDefault();
            addCommentFiles(imgs.map((it) => it.getAsFile()).filter(Boolean));
          }}
          placeholder="Share what worked well or what could be improved…"
          onChange={(e) => { f.comment = e.target.value; S.refresh(); }} />
        <div className="rform-hint"><span>Your comment is used to generate the timelog.</span><span className="mono">{f.comment.length}/2500</span></div>
      </div>
      <div className="rform-fld">
        <div className="rform-lbl">Timelog <span className="req">*</span></div>
        <div className="rform-ta">
          <textarea className="rform-area short" rows={2} maxLength={2500} value={f.timelog}
            placeholder="Timelog comment about the effort spent on this…"
            onChange={(e) => { f.timelog = e.target.value; S.refresh(); }} />
          <span className="ai-chip" data-k="rf-ai" title="Draft the timelog from your rating and comment" onClick={ai}><Ico m={WINSVG.refresh} /> AI</span>
        </div>
        <div className="rform-hint"><span>Tip: a rating and comment help the AI polish your timelog better.</span></div>
      </div>
      <div className="rform-fld">
        <div className="rform-lbl">Time spent <span className="req">*</span></div>
        <div className="time-chips" role="radiogroup" aria-label="Time spent">
          {[5, 10, 15, 30, 45, 60].map((m) => (
            <button key={m} type="button" role="radio" aria-checked={String(f.min === m)} data-k={`time:${m}`}
              className={`time-chip${f.min === m ? ' on' : ''}`}
              onClick={() => { f.min = m; S.refresh(); }}>{m}m</button>
          ))}
        </div>
      </div>
      <div className="rform-foot">
        <Button variant="ghost" size="sm" onClick={() => { u.rateForm[key] = { stars: 0, hover: 0, comment: '', timelog: '', min: 0, images: [] }; S.refresh(); }}>Cancel</Button>
        <Button variant="default" size="sm" disabled={!ready} data-k="rf-submit" title={ready ? 'Submit the rating and timelog' : 'Pick a rating, write a comment and choose the time'}
          onClick={submit}>✓ Submit</Button>
      </div>
    </div>
  );
}

// The task detail's side rails can be dragged wider or narrower (double-click resets a rail;
// the arrow keys nudge a focused divider). 0 means the stylesheet's default for the current mode.
const TD_SIDE = { left: { min: 180, max: 480, def: 272 }, right: { min: 260, max: 820, def: 364 } };
const tdSideMax = (side, wrapW, otherW) => {
  const l = TD_SIDE[side];
  return Math.max(l.min, Math.min(l.max, wrapW - otherW - 380)); // leave room for the centre column
};

// The right card: Review (rate + log) | Orchestration (timer + per-step timelogs) | Preview (ratings matrix).
function TaskDetail({ s, t }) {
  const u = S.store.ui;
  const steps = t.steps ?? DEFAULT_STEPS;
  const doneCount = steps.filter((x) => x.state === 'done').length;
  const pct = Math.round(((doneCount + (steps.some((x) => x.state === 'active') ? 0.5 : 0)) / steps.length) * 100);
  const activeStep = steps.find((x) => x.num === u.taskStep) ?? steps.find((x) => x.state === 'active') ?? steps[0];
  const groups = [];
  for (const x of steps) {
    let g = groups.find((q) => q.phase === x.phase);
    if (!g) groups.push((g = { phase: x.phase, items: [] }));
    g.items.push(x);
  }
  const shortStep = (lbl) => lbl.replace(/^\d+\.\s*/, '');
  const tab = ['review', 'orchestration', 'preview'].includes(u.tdTab) ? u.tdTab : 'review';
  const wrapRef = useRef(null);
  const sides = (u.tdSides ??= { left: 0, right: 0 });
  const sideWidth = (side) => {
    const wrap = wrapRef.current;
    const el = wrap?.querySelector(side === 'left' ? '.td-left' : '.td-right');
    return sides[side] || Math.round(el?.getBoundingClientRect().width ?? TD_SIDE[side].def);
  };
  const applySide = (side, w) => {
    const n = Math.round(w);
    sides[side] = n;
    wrapRef.current?.style.setProperty(side === 'left' ? '--td-left-w' : '--td-right-w', `${n}px`);
  };
  const sideDrag = (side, e) => {
    if (e.button !== 0) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    e.preventDefault();
    const startX = e.clientX;
    const wrapW = wrap.getBoundingClientRect().width;
    const leftW = wrap.querySelector('.td-left')?.getBoundingClientRect().width ?? TD_SIDE.left.def;
    const rightW = wrap.querySelector('.td-right')?.getBoundingClientRect().width ?? TD_SIDE.right.def;
    const startW = side === 'left' ? leftW : rightW;
    const max = tdSideMax(side, wrapW, side === 'left' ? rightW : leftW);
    const handle = e.currentTarget;
    const pid = e.pointerId;
    let last = startW;
    try { handle.setPointerCapture(pid); } catch {}
    handle.classList.add('dragging');
    document.body.classList.add('td-resizing');
    const move = (ev) => {
      const raw = startW + (side === 'left' ? ev.clientX - startX : startX - ev.clientX);
      last = Math.min(max, Math.max(TD_SIDE[side].min, raw));
      applySide(side, last);
    };
    const end = () => {
      handle.classList.remove('dragging');
      document.body.classList.remove('td-resizing');
      try { handle.releasePointerCapture(pid); } catch {}
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      applySide(side, last);
      S.refresh();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  const sideKey = (side, e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const wrap = wrapRef.current;
    if (!wrap) return;
    const wrapW = wrap.getBoundingClientRect().width;
    const otherEl = wrap.querySelector(side === 'left' ? '.td-right' : '.td-left');
    const otherW = otherEl?.getBoundingClientRect().width ?? (side === 'left' ? TD_SIDE.right.def : TD_SIDE.left.def);
    const max = tdSideMax(side, wrapW, otherW);
    const grow = side === 'left' ? e.key === 'ArrowRight' : e.key === 'ArrowLeft';
    const next = Math.min(max, Math.max(TD_SIDE[side].min, sideWidth(side) + (grow ? 1 : -1) * (e.shiftKey ? 64 : 16)));
    applySide(side, next);
    S.refresh();
  };
  const sideReset = (side) => {
    sides[side] = 0;
    wrapRef.current?.style.removeProperty(side === 'left' ? '--td-left-w' : '--td-right-w');
    S.refresh();
  };
  const wrapStyle = {};
  if (sides.left) wrapStyle['--td-left-w'] = `${sides.left}px`;
  if (sides.right) wrapStyle['--td-right-w'] = `${sides.right}px`;
  return (
    <div className="td-wrap td-split" ref={wrapRef} style={wrapStyle}>
      <div className="td-main">
      <TdHead t={t} />
      <div className="td-grid">
        <aside className="px td-card td-left" aria-label="Review Progress">
          <div className="td-card-head">
            <span className="td-card-title">Review Progress</span>
            <span className="td-frac">{`${Math.min(doneCount + 1, steps.length)} of ${steps.length}`}</span>
          </div>
          <div className="td-bar"><span className="td-bar-fill" style={{ width: `${pct}%` }} /></div>
          <div className="td-phases">
            {groups.map((g) => (
              <div className="td-phase" key={g.phase}>
                <div className="td-phase-lbl">{g.phase}</div>
                {g.items.map((x) => {
                  const selected = activeStep.num === x.num;
                  const locked = x.state === 'locked';
                  const fkey = `rf:${t.id}:${x.num}`;
                  const saved = u.feedback?.[fkey];
                  const draft = u.rateForm?.[fkey];
                  const hasDraft = !saved && draft && (draft.stars > 0 || draft.comment?.trim() || draft.timelog?.trim() || draft.min > 0 || draft.images?.length);
                  const needsReview = Boolean(x.single || x.api || x.fe) || /rating required/i.test(x.sub ?? '');
                  const fb = saved ? 'has' : hasDraft ? 'draft' : needsReview ? 'none' : 'na';
                  const fbTitle = fb === 'has'
                    ? `${x.label}: feedback submitted${saved.stars ? ` — ★${saved.stars}/5` : ''}${saved.min ? ` · ${saved.min}m` : ''}`
                    : fb === 'draft' ? `${x.label}: draft feedback not submitted`
                    : fb === 'none' ? `${x.label}: no feedback yet`
                    : `${x.label}: no review needed for this step`;
                  return (
                    <button key={x.num} type="button" disabled={locked} data-k={`step-${x.num}`}
                      className={`td-step${selected ? ' on' : ''}${locked ? ' locked' : ''}`}
                      onClick={() => { if (!locked) { u.taskStep = x.num; S.refresh(); } }}>
                      {x.state === 'done' ? <Ico m={TASK_SVG.check} cls="td-sico done" />
                        : locked ? <Ico m={TASK_SVG.lock} cls="td-sico locked" />
                        : <span className={`td-snum${selected ? ' on' : ''}`}>{String(x.num)}</span>}
                      <span className="td-step-txt">
                        <span className="td-step-name-row">
                          <span className="td-step-name">{x.label}</span>
                          {!locked ? (
                            <span className={`td-feedback ${fb}`} data-k={`fb-${x.num}`} title={fbTitle} role="img" aria-label={fbTitle}>
                              <Ico m={fb === 'has' ? HUB_SVG.messageFill : HUB_SVG.message} cls="td-feedback-ico" />
                            </span>
                          ) : null}
                        </span>
                        <small>{x.sub}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>
        <div className="td-resizer td-resizer-left" role="separator" aria-orientation="vertical" aria-label="Resize review progress sidebar"
          aria-valuemin={TD_SIDE.left.min} aria-valuemax={TD_SIDE.left.max} aria-valuenow={sides.left || TD_SIDE.left.def} tabIndex={0}
          onPointerDown={(e) => sideDrag('left', e)} onKeyDown={(e) => sideKey('left', e)} onDoubleClick={() => sideReset('left')} />
        <SummaryCard s={s} t={t} activeStep={activeStep} />
      </div>
      </div>
      <div className="td-resizer td-resizer-right" role="separator" aria-orientation="vertical" aria-label="Resize right sidebar"
        aria-valuemin={TD_SIDE.right.min} aria-valuemax={TD_SIDE.right.max} aria-valuenow={sides.right || TD_SIDE.right.def} tabIndex={0}
        onPointerDown={(e) => sideDrag('right', e)} onKeyDown={(e) => sideKey('right', e)} onDoubleClick={() => sideReset('right')} />
      <aside className="td-right">
        <div className="px td-card tabs-card">
            <div className="td-card-tabs" role="tablist" aria-label="Task panels">
              {[['review', 'Review'], ['orchestration', 'Orchestration'], ['preview', 'Preview']].map(([id, label]) => (
                <button key={id} type="button" role="tab" data-k={`tdt-${id}`}
                  aria-selected={String(tab === id)} tabIndex={tab === id ? 0 : -1}
                  className={`td-tab${tab === id ? ' current' : ''}`}
                  onClick={() => { u.tdTab = id; S.refresh(); }}>{label}</button>
              ))}
            </div>
            {tab === 'review' ? <RateForm key={activeStep.num} activeStep={activeStep} t={t} /> : null}
            {tab === 'orchestration' ? <OrchestrationTree /> : null}
            {tab === 'preview' ? (
              <div className="previewr">
                <div className="setting">
                  <span>Reviewing as</span>
                  <span className="td-roles" role="radiogroup" aria-label="Reviewing as" data-k="td-roles">
                    {[['single', 'Single Dev'], ['api', 'API Dev'], ['fe', 'Frontend Dev']].map(([id, label]) => (
                      <button key={id} type="button" role="radio" aria-checked={String(u.taskRole === id)} data-k={`role-${id}`}
                        className={`td-role${u.taskRole === id ? ' on' : ''}`}
                        onClick={() => { u.taskRole = id; S.refresh(); }}>{label}</button>
                    ))}
                  </span>
                </div>
                <table className="td-table">
                  <thead><tr><th>Step</th><th>Single</th><th>API</th><th>FE</th></tr></thead>
                  <tbody>
                    {steps.map((x) => (
                      <tr key={x.num} className={x.num === activeStep.num ? 'on' : ''}>
                        <td className="td-tstep">{shortStep(x.label)}</td>
                        <td className="td-tcol">{x.single ? <Ico m={TASK_SVG.star} cls="td-star" /> : <span className="td-dash">–</span>}</td>
                        <td className="td-tcol">{x.api ? <Ico m={TASK_SVG.star} cls="td-star" /> : <span className="td-dash">–</span>}</td>
                        <td className="td-tcol">{x.fe ? <Ico m={TASK_SVG.star} cls="td-star" /> : <span className="td-dash">–</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
        </div>
      </aside>
    </div>
  );
}


// The User Story page: opened from the task chip's "USER STORY >>" pill.
export function UserStoryView({ s, t }) {
  const u = S.store.ui;
  const story = t?.story ?? USER_STORY;
  return (
    <div className="td-wrap story">
      <div className="px td-head chip story-head">
        <Button variant="ghost" size="mini" className="td-back" data-k="story-back"
          onClick={() => { u.hubView = 'task'; S.refresh(); }}>← Back to task</Button>
        <span className="run-badge"><img src="orvix-logo.png" alt="" aria-hidden="true" /></span>
        <div className="td-head-info">
          <div className="td-meta">
            {story.crumb.map((c, i) => (
              <React.Fragment key={i}>
                {i > 0 ? <span className="tarrow" aria-hidden="true">→</span> : null}
                <span className={i === story.crumb.length - 1 ? 'run-id' : 'tpill branch'}>{c}</span>
              </React.Fragment>
            ))}
          </div>
          <div className="td-head-title">{story.title}</div>
          <div className="story-meta">
            <span className={`tpill status ${story.state === 'Closed' ? 'green' : 'amber'}`}>{story.state}</span>
            <span className="story-when">{story.when} by <b>{story.by}</b></span>
          </div>
        </div>
      </div>
      <div className="td-grid story-grid">
        <div className="px td-card story-main">
          <StoryDetails story={story} />
        </div>
      </div>
    </div>
  );
}

import { MeetingView, LearningView, DocsView } from '@/pages/hubviews.jsx';


export function Home({ s }) {
  const u = S.store.ui;
  if (u.hubView === 'message') return <MessageView s={s} />;
  if (u.hubView === 'task') return <TaskView s={s} />;
  if (u.hubView === 'userstory') {
    const tasks = s.tasks?.length ? s.tasks : SAMPLE_TASKS;
    const t = tasks.find((x) => x.id === S.store.ui.taskDetail) ?? tasks[0];
    return <UserStoryView s={s} t={t} />;
  }
  if (u.hubView === 'meeting') return <MeetingView s={s} />;
  if (u.hubView === 'learning') return <LearningView s={s} />;
  if (u.hubView === 'docs') return <DocsView s={s} />;
  return <HubOrbit s={s} />;
}
