// Home: the radial hub (Orvix in its center, the six orbits round it, the ask bar under), and
// the five orbital views — Message, Task (with the task detail's three columns), Live / Meeting,
// Learning and Doc / Note. The SVG is built with createElementNS-style DOM so its strokes render.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, Foot, TabRow, TabPanel, PagedList, Picks, Row, ToggleRow, SelectField, Armed, LinkBtn, KeyField } from '@/components.jsx';
import { HUB_SVG, TASK_SVG, Ico } from '@/lib/icons.jsx';
import { Orvix } from '@/Orvix.jsx';
import * as S from '@/lib/store.js';

const ORBIT_NODES = [
  { id: 'message', label: 'Message', dx: -106, dy: -102, tip: 'Recent conversations, quick actions, and chat.' },
  { id: 'task', label: 'Task', dx: 106, dy: -102, tip: 'Commitments, reminders, focus blocks, and scheduled jobs.' },
  { id: 'meeting', label: 'Live / Meeting', dx: 172, dy: 0, tip: 'Real-time Live call, voice mode, mic, and auto-listen.' },
  { id: 'learning', label: 'Learning', dx: 106, dy: 102, tip: 'What Orvix remembers about you and learned skills.' },
  { id: 'docs', label: 'Doc / Note', dx: -106, dy: 102, tip: 'Second brain notes folder and connected apps.' },
  { id: 'settings', label: 'Settings', dx: -172, dy: 0, tip: 'All settings: Model, Appearance, Speaking, Listening, Shortcuts, General & more.' },
];

// SVG markup can't use var(), so compose the purple from the theme's --primary with the alphas
// design.md §7 prescribes (a one-word token string, only the alpha changes per stroke).
let PURPLE = null;
const purple = (a) => {
  if (!PURPLE) {
    PURPLE = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
    if (!/hsl/.test(PURPLE)) PURPLE = 'hsl(' + PURPLE + ')';
  }
  return PURPLE.replace(/\)$/, ` / ${a})`);
};
// The hub SVG must be DOM, not innerHTML: strokes only exist on namespace-correct children.
function HubSvg({ onSpoke }) {
  const ref = useRef(null);
  useEffect(() => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'hub-svg');
    svg.setAttribute('viewBox', '-264 -192 528 384');
    svg.setAttribute('aria-hidden', 'true');
    const NS = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
    const defs = NS('defs', {});
    const grad = NS('radialGradient', { id: 'hubGlow', cx: '50%', cy: '50%', r: '50%' });
    grad.append(Object.assign(NS('stop', { offset: '0%' }), {})).setAttribute?.('stop-color');
    for (const [o, c] of [['0%', purple(0.22)], ['65%', purple(0.04)], ['100%', purple(0)]]) { const st = NS('stop', { offset: o }); st.style.stopColor = c; grad.append(st); }
    defs.append(grad);
    svg.append(defs);
    svg.append(NS('circle', { cx: '0', cy: '0', r: '146', fill: 'url(#hubGlow)' }));
    svg.append(NS('circle', { class: 'ring-inner', cx: '0', cy: '0', r: '74', fill: 'none', stroke: purple(0.45), 'stroke-width': '1.5' }));
    svg.append(NS('ellipse', { class: 'ring-orbit', cx: '0', cy: '0', rx: '172', ry: '118', fill: 'none', stroke: purple(0.45), 'stroke-width': '1.5', 'stroke-dasharray': '4 6' }));
    for (const n of ORBIT_NODES) {
      const line = NS('line', { class: 'hub-spoke', 'data-spoke': n.id, x1: '0', y1: '0', x2: n.dx, y2: n.dy, stroke: purple(0.5), 'stroke-width': '1.5' });
      line.style.stroke = purple(0.5);
      svg.append(line);
    }
    ref.current.replaceWith(svg);
    ref.current = { current: svg, replaceWith: () => {}, __svg: svg };
    HubSvg.spokes = svg;
    return () => { svg.remove(); HubSvg.spokes = null; };
  }, []);
  return <span ref={(n) => { if (n && !HubSvg.spokes) HubSvg.svgHolder = n; }} style={{ display: 'none' }} />;
}

const orbitBadge = (id, s) => {
  if (id === 'message') return s.recent?.length ? String(s.recent.length) : null;
  if (id === 'task') { const n = (s.tasks?.length ? s.tasks : SAMPLE_TASKS).length; return String(n); }
  if (id === 'meeting') return s.voiceMode === 'live' ? 'LIVE' : s.voice?.on ? 'MIC' : null;
  if (id === 'learning') { const n = (s.facts?.length ?? 0) + (s.skills?.length ?? 0); return n ? String(n) : null; }
  if (id === 'docs') return s.secondBrain?.using?.root ? 'ON' : null;
  if (id === 'settings') return s.status?.state === 'off' ? '!' : null;
  return null;
};

// The hub core: a live Orvix; clicking it waves and asks for the prompt.
function HubCore({ s }) {
  const ref = useRef(null);
  const input = () => document.getElementById('hub-ask-input');
  return (
    <button type="button" className="px hub-core" data-k="hub-core"
      aria-label={`${s.name ?? 'Orvix'} — click to ask anything`}
      onClick={() => { ref.current?.raw; ref.current?.act('wave'); input()?.focus(); }}>
      <span className="hub-halo" aria-hidden="true" />
      <Orvix ref={ref} w={124} h={92} y={0.56} look={s.look} form={s.size}
        pose={s.busy ? 'think' : s.status.state === 'off' ? 'concerned' : null} className="hub-avatar" id="hub-avatar" />
    </button>
  );
}

export function AskBar({ s }) {
  const u = S.store.ui, mac = s.os === 'mac';
  const submit = (e) => {
    const q = (e.target?.value ?? u.askDraft).trim();
    if (!q) return;
    u.askDraft = '';
    S.send({ type: 'panel_ask', text: q });
    if (S.TAURI()) S.hidePanel();
  };
  return (
    <div className="hub-ask">
      <span className={`hub-ask-dot${s.busy ? ' busy' : ''}`} aria-hidden="true" />
      <input
        type="text" id="hub-ask-input" className="hub-ask-input" placeholder="Ask me anything…"
        aria-label="Ask Orvix anything" autoComplete="off" maxLength={4000}
        value={u.askDraft}
        onChange={(e) => { u.askDraft = e.target.value; S.refresh(); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(e); } }}
      />
      {s.snap ?? mac ? (
        <Button variant="ghost" size="icon" className="hub-ask-icon" data-k="hub-snap" title="Ask about an area of your screen" aria-label="Ask about an area"
          onClick={() => S.act('snap', true)}><Ico m={HUB_SVG.snap} /></Button>
      ) : null}
      <Button variant="default" size="icon" className="hub-ask-send" data-k="hub-send" aria-label="Send prompt" title="Ask Orvix (Enter)"
        onClick={(e) => { const q = u.askDraft.trim(); if (!q) return document.getElementById('hub-ask-input')?.focus(); u.askDraft = ''; document.getElementById('hub-ask-input').value = ''; S.send({ type: 'panel_ask', text: q }); if (S.TAURI()) S.hidePanel(); }}><Ico m={HUB_SVG.send} /></Button>
    </div>
  );
}

export function HubOrbit({ s }) {
  const hover = useRef(null);
  const setSpoke = (id, on) => { const l = HubSvg.spokes?.querySelector?.(`[data-spoke="${id}"]`); l?.classList?.toggle('on', on); };
  const st = s.status;
  const statusLabel = st.state === 'off' ? 'Sign in needed' : s.model?.name ? `${st.text} · ${s.model.name}` : st.text;
  return (
    <>
      <svgHolderBridge />
      <div className="radial-hub">
        <div className="hub-stage">
          <HubSvgElement />
          <div className="hub-center">
            <HubCore s={s} />
            <div className="hub-nameplate">
              <span className="hub-name">{s.name}</span>
              <span className={`hub-status${st.state === 'off' ? ' off' : ''}`} title={statusLabel}>{statusLabel}</span>
            </div>
          </div>
          {ORBIT_NODES.map((n) => {
            const badge = orbitBadge(n.id, s);
            const warn = n.id === 'settings' && st.state === 'off';
            const liveOn = n.id === 'meeting' && s.voiceMode === 'live';
            return (
              <button
                key={n.id} type="button" data-k={`orb-${n.id}`} data-tip={n.tip} aria-label={`${n.label}: ${n.tip}`} title={n.tip}
                className={`hub-orb${warn ? ' warn' : ''}${liveOn ? ' live-on' : ''}`}
                style={{ left: `calc(50% + ${n.dx}px)`, top: `calc(50% + ${n.dy}px)` }}
                onMouseEnter={() => setSpoke(n.id, true)} onMouseLeave={() => setSpoke(n.id, false)}
                onFocus={() => setSpoke(n.id, true)} onBlur={() => setSpoke(n.id, false)}
                onClick={() => {
                  if (n.id === 'settings') { u2Clear(); S.show(S.store.ui.lastSettings || 'model'); return; }
                  if (n.id !== 'task') S.store.ui.taskDetail = null;
                  S.store.ui.hubView = n.id; S.refresh();
                }}
              >
                <span className="px orb-circle">
                  <Ico m={HUB_SVG[n.id]} cls="orb-ico" />
                  {badge ? <span className={`orb-badge${warn ? ' warn' : liveOn ? ' live' : ''}`}>{badge}</span> : null}
                </span>
                <span className="orb-label">{n.label}</span>
              </button>
            );
          })}
        </div>
        <AskBar s={s} />
      </div>
    </>
  );
}
const u2Clear = () => { const u = S.store.ui; u.hubView = null; u.taskDetail = null; S.refresh(); };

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
    for (const [o, c] of [['0%', purple(0.22)], ['65%', purple(0.04)], ['100%', purple(0)]]) { const st = NS('stop', { offset: o }); st.setAttribute('stop-color', c); grad.append(st); }
    defs.append(grad);
    svg.append(defs);
    svg.append(NS('circle', { cx: '0', cy: '0', r: '146', fill: 'url(#hubGlow)' }));
    svg.append(NS('circle', { class: 'ring-inner', cx: '0', cy: '0', r: '74', fill: 'none', stroke: purple(0.45), 'stroke-width': '1.5' }));
    svg.append(NS('ellipse', { class: 'ring-orbit', cx: '0', cy: '0', rx: '172', ry: '118', fill: 'none', stroke: purple(0.45), 'stroke-width': '1.5', 'stroke-dasharray': '4 6' }));
    for (const n of ORBIT_NODES) {
      svg.append(NS('line', { class: 'hub-spoke', 'data-spoke': n.id, x1: '0', y1: '0', x2: n.dx, y2: n.dy, stroke: purple(0.5), 'stroke-width': '1.5' }));
    }
    HubSvg.spokes = svg;
    holder.current.append(svg);
    return () => { HubSvg.spokes = null; svg.remove(); };
  }, []);
  return <span ref={holder} />;
}
function svgHolderBridge() { return null; }

export function HubSubhead({ s, activeId, title, badge }) {
  const items = ORBIT_NODES.filter((n) => n.id !== 'settings');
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
              if (n.id === 'settings') { u2Clear(); S.show(u.lastSettings || 'model'); return; }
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
  { num: 1, phase: 'PHASE 1 · START', label: '1. Get the MR', sub: 'No rating needed', state: 'done', logLabel: 'Codexia Code Review', logTime: '00:08:20', single: false, api: false, fe: false },
  { num: 2, phase: 'PHASE 2 · PLANNING', label: '2. User Story', sub: 'No rating needed', state: 'done', logLabel: 'Understanding User Story', logTime: '00:11:05', single: false, api: false, fe: false },
  { num: 3, phase: 'PHASE 2 · PLANNING', label: '3. Technical Docs', sub: 'Rating required · In progress', state: 'active', logLabel: 'Technical Docs Review', logTime: '00:12:38', single: true, api: true, fe: true },
  { num: 4, phase: 'PHASE 2 · PLANNING', label: '4. API Docs', sub: 'Rating required (API / Single)', state: 'pending', logLabel: 'API Docs Review', logTime: '--:--:--', single: true, api: true, fe: false },
  { num: 5, phase: 'PHASE 2 · PLANNING', label: '5. Grill Me', sub: 'Rating required', state: 'pending', logLabel: 'Grill Me', logTime: '--:--:--', single: true, api: true, fe: true },
  { num: 6, phase: 'PHASE 3 · IMPLEMENTATION', label: '6. Code', sub: 'Locked until planning is done', state: 'locked', logLabel: 'Code Review & Implementation', logTime: '--:--:--', single: true, api: true, fe: true },
];
export const makeSteps = (doneUpTo, activeNum, activeLog = '00:12:38') => DEFAULT_STEPS.map((x) => ({
  ...x,
  state: x.num < activeNum && x.num <= doneUpTo ? 'done' : x.num === activeNum ? 'active' : x.num === 6 && activeNum < 6 ? 'locked' : 'pending',
  sub: x.num === activeNum ? (x.single ? 'Rating required · In progress' : 'In progress') : x.sub,
  logTime: x.num < activeNum ? x.logTime : x.num === activeNum ? activeLog : '--:--:--',
}));

export const SAMPLE_TASKS = [
  { id: 'mr-482', code: 'MR !482', by: 'Codexia Agent', ago: '12 min ago', title: 'E2E: Add multi-currency wallet top-up flow', src: 'codexia/wallet-topup', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:47:12', step: 3, steps: makeSteps(2, 3, '00:12:38') },
  { id: 'mr-479', code: 'MR !479', by: 'Orvix Agent', ago: '28 min ago', title: 'Fix OAuth PKCE token refresh race on system wake', src: 'orvix/auth-refresh', dst: 'main', status: 'Needs review', tone: 'cyan', logged: '00:24:10', step: 2, steps: makeSteps(1, 2, '00:09:42') },
  { id: 'tsk-474', code: 'TSK #474', by: 'You', ago: '1 hr ago', title: 'Refine dark glassmorphism radial hub orbital interactions', src: 'ui/radial-hub', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:38:05', step: 4, steps: makeSteps(3, 4, '00:14:20') },
  { id: 'mr-471', code: 'MR !471', by: 'Codexia Agent', ago: '2 hr ago', title: 'Add exponential backoff to webhook delivery worker', src: 'codexia/webhook-retry', dst: 'release/2.4', status: 'Ready to merge', tone: 'green', logged: '01:02:18', step: 5, steps: makeSteps(4, 5, '00:18:10') },
  { id: 'tsk-468', code: 'TSK #468', by: 'Sprint Bot', ago: '3 hr ago', title: 'Migrate local session cache to WAL SQLite checkpointing', src: 'infra/sqlite-wal', dst: 'main', status: 'Planning', tone: 'purple', logged: '00:15:44', step: 2, steps: makeSteps(1, 2, '00:07:19') },
  { id: 'mr-463', code: 'MR !463', by: 'Sarah Agent', ago: '5 hr ago', title: 'Audit global talk & ask hotkeys conflict on Windows 11', src: 'fix/win-hotkeys', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:31:50', step: 3, steps: makeSteps(2, 3, '00:10:15') },
  { id: 'tsk-459', code: 'TSK #459', by: 'You', ago: 'Yesterday', title: 'Optimize Parakeet voice model cold-start initialization', src: 'perf/voice-preload', dst: 'main', status: 'Waiting input', tone: 'cyan', logged: '00:19:03', step: 3, steps: makeSteps(2, 3, '00:06:51') },
  { id: 'mr-452', code: 'MR !452', by: 'Codexia Agent', ago: 'Yesterday', title: 'Add CSV and PDF export for monthly billing ledger', src: 'codexia/ledger-export', dst: 'main', status: 'Changes requested', tone: 'red', logged: '00:54:27', step: 5, steps: makeSteps(4, 5, '00:16:04') },
  { id: 'tsk-447', code: 'TSK #447', by: 'You', ago: '2 days ago', title: 'Wire Second Brain markdown wiki backlink indexer', src: 'feat/sb-backlinks', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:29:40', step: 3, steps: makeSteps(2, 3, '00:11:30') },
  { id: 'mr-441', code: 'MR !441', by: 'Ultren Agent', ago: '3 days ago', title: 'Harden command safety sandbox rules for PowerShell scripts', src: 'sec/ps-safety', dst: 'main', status: 'Approved', tone: 'green', logged: '01:12:09', step: 6, steps: makeSteps(5, 6, '00:21:45') },
];

function TaskCard({ t }) {
  return (
    <button type="button" className="px tcard" role="listitem" data-k={`task-${t.id}`}
      onClick={() => { const u = S.store.ui; u.taskDetail = t.id; u.taskStep = t.step ?? 3; u.taskRunning = true; S.refresh(); }}>
      <span className={`tcard-ico ${t.tone}`}><Ico m={TASK_SVG.branch} /></span>
      <div className="tcard-main">
        <div className="tcard-meta">{t.code} • opened by <b>{t.by}</b> • {t.ago}</div>
        <div className="tcard-title">{t.title}</div>
        <div className="tcard-pills">
          <span className="tpill branch">{t.src}</span>
          <span className="tarrow" aria-hidden="true">→</span>
          <span className="tpill branch">{t.dst}</span>
          <span className={`tpill status ${t.tone}`}>{t.status}</span>
        </div>
      </div>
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
  const chatMsgs = (u.chat[t.id] ??= [{
    who: 'ai',
    text: `This is ${t.by}'s ${activeStep.logLabel}, exactly as it arrived. Ask for a change — "explain the FX cache", "add an idempotency section", "cut it to the key points" — and I'll edit it in place.`,
  }]);
  const chatLabel = activeStep.logLabel;
  u.chatLabel = chatLabel;
  const send = (input) => {
    S.sendChat(t.id, chatLabel, input.value);
    input.value = '';
    u.chatLabel = chatLabel;
  };
  const chatInput = useRef(null);
  const logRef = useRef(null);
  const stick = () => requestAnimationFrame(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
  stick();

  const chatName = (who) => (who === 'me' ? 'You' : s.name ?? 'Orvix');
  return (
    <div className="td-wrap">
      <div className="px td-head">
        <Button variant="ghost" size="mini" className="td-back" data-k="td-back"
          onClick={() => { u.taskDetail = null; S.refresh(); }}>← Tasks</Button>
        <span className={`tcard-ico ${t.tone}`}><Ico m={TASK_SVG.branch} /></span>
        <div className="td-head-info">
          <div className="tcard-meta">{t.code} • opened by <b>{t.by}</b> • {t.ago}</div>
          <div className="td-head-title">{t.title}</div>
          <div className="tcard-pills">
            <span className="tpill branch">{t.src}</span>
            <span className="tarrow" aria-hidden="true">→</span>
            <span className="tpill branch">{t.dst}</span>
            <span className={`tpill status ${t.tone}`}>{t.status}</span>
          </div>
        </div>
        <div className="td-head-right">
          <div className="td-role-block">
            <span className="td-cap">Reviewing as</span>
            <div className="td-roles" role="radiogroup" aria-label="Reviewing as" data-k="td-roles">
              {[['single', 'Single Dev'], ['api', 'API Dev'], ['fe', 'Frontend Dev']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={String(u.taskRole === id)} data-k={`role-${id}`}
                  className={`td-role${u.taskRole === id ? ' on' : ''}`}
                  onClick={() => { u.taskRole = id; S.refresh(); }}>{label}</button>
              ))}
            </div>
          </div>
          <div className="td-total">
            <span className="td-cap">Total logged</span>
            <span className="td-total-val">{t.logged ?? '00:47:12'}</span>
          </div>
        </div>
      </div>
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
                  return (
                    <button key={x.num} type="button" disabled={locked} data-k={`step-${x.num}`}
                      className={`td-step${selected ? ' on' : ''}${locked ? ' locked' : ''}`}
                      onClick={() => { if (!locked) { u.taskStep = x.num; S.refresh(); } }}>
                      {x.state === 'done' ? <Ico m={TASK_SVG.check} cls="td-sico done" />
                        : locked ? <Ico m={TASK_SVG.lock} cls="td-sico locked" />
                        : <span className={`td-snum${selected ? ' on' : ''}`}>{String(x.num)}</span>}
                      <span className="td-step-txt">
                        <span className="td-step-name">{x.label}</span>
                        <small>{x.sub}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>
        <section className="px td-card td-middle" aria-label="Chat to edit">
          <div className="td-card-head">
            <span className="td-card-title">Chat to edit</span>
            <span className="td-chat-cap">{chatLabel}</span>
          </div>
          <div className="td-chat-log" role="log" aria-live="polite" ref={logRef}>
            {chatMsgs.map((m, i) => (
              <div className={`td-msg ${m.who}`} key={i}>
                <span className="td-msg-who">{chatName(m.who)}</span>
                <span className="td-msg-text">{m.text}</span>
              </div>
            ))}
          </div>
          <div className="td-chat-form">
            <input ref={chatInput} className="px td-chat-input" type="text" data-k="td-chat-input"
              placeholder={`Ask to edit "${chatLabel}"…`} aria-label="Ask to edit this step"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault(); e.stopPropagation();
                  const v = e.target.value.trim();
                  if (!v) return;
                  u.chat[t.id].push({ who: 'me', text: v.slice(0, 500) });
                  S.refresh();
                  chatInput.current.value = ''; chatInput.current?.focus();
                  clearTimeout(send.t);
                  send.t = setTimeout(() => { u.chat[t.id].push({ who: 'ai', text: S.chatReplyFor(chatLabel) }); S.refresh(); }, 650);
                } else if (e.key === 'Escape') { e.stopPropagation(); e.target.blur(); }
              }} />
            <Button variant="dark" className="px td-chat-send" data-k="td-chat-send" aria-label="Send"
              onClick={() => {
                const input = chatInput.current || document.querySelector('[data-k="td-chat-input"]');
                const v = input.value.trim();
                if (!v) return;
                u.chat[t.id].push({ who: 'me', text: v.slice(0, 500) });
                input.value = '';
                S.refresh();
                setTimeout(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
                clearTimeout(send.t);
                send.t = setTimeout(() => { u.chat[t.id].push({ who: 'ai', text: S.chatReplyFor(chatLabel) }); S.refresh(); }, 650);
              }}>Send</Button>
          </div>
        </section>
        <aside className="td-right">
          <div className="px td-card td-timelog">
            <div className="td-card-head">
              <span className="td-card-title wrap">Timelog · {chatLabel}</span>
              <span className={`td-live-tag${u.taskRunning ? ' on' : ''}`}>
                <span className="td-live-dot" aria-hidden="true" />
                {u.taskRunning ? 'Running' : 'Paused'}
              </span>
            </div>
            <div className="td-clock">{chatLabel === steps[0].logLabel ? (activeStep.logTime === '--:--:--' ? '00:00:00' : activeStep.logTime) : (activeStep.logTime === '--:--:--' ? '00:00:00' : activeStep.logTime)}</div>
            <div className="td-time-btns">
              <Button variant="dark" className="td-pause-btn" data-k="td-timer-toggle"
                onClick={() => { u.taskRunning = !u.taskRunning; S.refresh(); }}>
                <Ico m={u.taskRunning ? TASK_SVG.pause : TASK_SVG.play} />
                {u.taskRunning ? 'Pause' : 'Resume'}
              </Button>
              <Button variant="ghost" className="td-manual-btn" data-k="td-manual"
                onClick={() => S.note('Manual timelog entry will appear here.')}>+ Manual</Button>
            </div>
          </div>
          <div className="px td-card">
            <div className="td-card-head"><span className="td-card-title">Per-step Timelogs</span></div>
            <ul className="td-log-list">
              {steps.map((x) => (
                <li key={x.num} className={`td-log-row${x.num === activeStep.num ? ' on' : ''}`}>
                  {x.state === 'done' ? <Ico m={TASK_SVG.check} cls="td-lstat done" />
                    : x.num === activeStep.num ? <Ico m={TASK_SVG.play} cls="td-lstat on" />
                    : <span className="td-lstat idle" aria-hidden="true" />}
                  <span className="td-lname" title={x.logLabel}>{x.logLabel}</span>
                  <span className="td-ltime">{x.logTime}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="px td-card">
            <div className="td-rhead">
              <span className="td-card-title">Rating requirements</span>
              <span className="td-rsub">Viewing as <b>{RATE[u.taskRole] ?? 'Single Developer'}</b></span>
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
        </aside>
      </div>
    </div>
  );
}

import { MeetingView, LearningView, DocsView } from '@/pages/hubviews.jsx';
import { MicPicker, SpeakPicker } from '@/pages/hubviews.jsx';

export function Home({ s }) {
  const u = S.store.ui;
  if (u.hubView === 'message') return <MessageView s={s} />;
  if (u.hubView === 'task') return <TaskView s={s} />;
  if (u.hubView === 'meeting') return <MeetingView s={s} />;
  if (u.hubView === 'learning') return <LearningView s={s} />;
  if (u.hubView === 'docs') return <DocsView s={s} />;
  return <HubOrbit s={s} />;
}
