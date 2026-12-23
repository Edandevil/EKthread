// Home: the radial hub (Orvix in its center, the six orbits round it, the ask bar under), and
// the five orbital views — Message, Task (with the task detail's three columns), Live / Meeting,
// Learning and Doc / Note. The SVG is built with createElementNS-style DOM so its strokes render.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, Clock3, GitBranch, GitPullRequest, ListChecks } from 'lucide-react';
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
  crumb: ['TASK', 'Miscellaneous Tasks', 'Sprint 11', 'Code Refactor and API Deployment'],
  state: 'Closed', when: 'Issue created 4 months ago', by: 'Manish dahal',
  title: 'API and Backend Deployment',
  intro: 'As a backend developer,\nI want to include tasks related to deployment discussions, and execution,\nso that the API and backend deployment is smooth, efficient, and aligned with best practices.',
  criteria: [
    { h: '1. Deployment Strategy and Planning', items: [
      'Collaborate with stakeholders to define deployment strategies, including blue-green deployments or rolling updates.',
      'Research deployment best practices, including zero-downtime deployment and rollback mechanisms.',
      'Document deployment strategies, tools, and configurations to ensure clarity and consistency.',
    ] },
    { h: '2. CI/CD Pipeline Setup and Optimization', items: [
      'Work with DevOps to set up CI/CD pipelines for automated builds, testing, and deployments.',
      'Optimize the pipeline for performance, ensuring minimal deployment time and robust error handling.',
      'Document the CI/CD process, including triggers, stages, and rollback procedures.',
    ] },
    { h: '3. Infrastructure and Environment Configuration', items: [
      'Define and configure infrastructure requirements, including server setup, load balancers, and database connections.',
      'Ensure consistency across development, staging, and production environments.',
      'Document infrastructure configurations, including environment variables and secret management.',
    ] },
    { h: '4. Monitoring and Alerting Setup', items: [
      'Research and implement monitoring tools to track API performance and availability post-deployment (e.g., Prometheus, ELK Stack).',
      'Set up alerting mechanisms for critical metrics like response times, error rates, and resource utilization.',
      'Document monitoring and alerting configurations for team reference and ongoing maintenance.',
    ] },
    { h: '5. Security and Compliance Checks', items: [
      'Implement security measures, including SSL/TLS certificates, API gateways, and firewall rules.',
      'Conduct compliance checks to ensure adherence to data protection and security regulations.',
      'Document security and compliance configurations and processes for audit readiness.',
    ] },
    { h: '6. Performance and Load Testing', items: [
      'Conduct performance and load testing to ensure the API can handle expected traffic and scale accordingly.',
      'Optimize deployment configurations based on load testing results to improve performance.',
      'Document load testing procedures, results, and any optimizations made.',
    ] },
    { h: '7. Rollback and Recovery Procedures', items: [
      'Define and implement rollback strategies to quickly revert deployments in case of issues.',
      'Document rollback procedures, including automated and manual recovery steps.',
      'Test rollback mechanisms regularly to ensure reliability during critical incidents.',
    ] },
    { h: '8. Knowledge Sharing and Documentation', items: [
      'Document deployment processes, tools, and configurations for team accessibility.',
      'Create shared resources like deployment guides, checklists, and playbooks.',
      'Conduct knowledge-sharing sessions or demos to align the team on deployment strategies and best practices.',
    ] },
    { h: '9. Task Tracking and Updates', items: [
      'Break down deployment tasks into actionable items in tracking tools like Jira or Trello.',
      'Provide regular updates on deployment progress, status, and blockers during standups.',
    ] },
    { h: '10. Collaboration Across Teams', items: [
      'Engage in discussions with DevOps, QA, and frontend teams to ensure seamless deployment processes.',
      'Collaborate on setting up staging environments, deployment schedules, and contingency plans.',
    ] },
  ],
};

export const SAMPLE_TASKS = [
  { id: 'mr-482', kind: 'USER STORY', summaryTitle: 'Quote internal-note files (backend)', desc: 'Compare current self-evaluation with a previous evaluation side-by-side on the admin edit page', notes: [{"h":"Implemented","items":["`QuoteFile.isInternalNote` **(default false)**. No migration (rolled out separately, per plan).","DTOs `internalNoteFiles` (draft + final): array, max 10, unique fileName, extension check; url never read.","Vendors `VendorRfqsService.reconcileInternalNoteFiles`: omit=keep, array=replace, []=clear; new files moved from temp to `quotes/{rfqNumber}`; dropped files removed from S3 best-effort after commit (logged).","`deleteQuotePart`: collects internal files for part + descendants, best-effort S3 cleanup after delete.","Specs: `docs/specs/quote-internal-note-files/`."]},{"h":"Tests","items":["New: internal-note-file.dto.spec, vendor-rfqs.service.internal-note-files.spec, common/internal-note-guards.spec, quote-part-serializer-internal-files.spec; updated app.controller.spec, quote.repository.spec, vendor-rfqs.service.spec (deleteQuotePart mocks).","Full baseline (once): only failures were 2 deleteQuotePart tests (fixed) + ai-pilot suites (P3, missing zod/ai deps, pre-existing).","Scoped runs green; coverage on touched new files 100% (app.controller, guard, filter), dto/serializer >80%.","Lint: touched files clean (only 3 pre-existing warnings in untouched files)."]},{"h":"Not done / notes","items":["Frontend items out of scope. `quote.repository.ts`/`vendor-rfqs.service.ts` file-level coverage not measured (huge files); new methods covered by specs.","Steering docs absent in repo `docs/prompt/steering`","parts-files tree builder reads PartFile (not quote_files), so no change needed; internal files blocked at the listeners that copy quote files into part files.","DB column must exist before deploy."]}], story: USER_STORY, code: 'MR !482', by: 'Codexia Agent', ago: '12 min ago', title: 'E2E: Add multi-currency wallet top-up flow', src: 'codexia/wallet-topup', dst: 'main', status: 'Review in progress', tone: 'amber', logged: '00:47:12', step: 3, steps: makeSteps(2, 3, '00:12:38') },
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
      <div className="td-head-toolbar">
        <Button variant="ghost" size="mini" className="td-head-back" data-k="td-back"
          onClick={() => { u.taskDetail = null; S.refresh(); }}><ArrowLeft />Tasks</Button>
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
      <div className="td-head-body">
        <span className="td-head-icon" aria-hidden="true">
          {isMr ? <GitPullRequest /> : <ListChecks />}
        </span>
        <div className="td-head-info">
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
          <div className="td-head-title">{t.title}</div>
          <div className="td-head-desc"><Txt text={t.desc ?? `Compare and rate this ${t.kind ? t.kind.toLowerCase() : 'task'} — ${t.src} → ${t.dst}, then log the time spent on the right.`} /></div>
        </div>
      </div>
    </Card>
  );
}

// The mid card: a generated summary of where the review stands (bullets with `code` chips),
// the agent chat under it, and the ask bar.
function SummaryCard({ s, t, activeStep }) {
  const u = S.store.ui;
  const chatName = (who) => (who === 'me' ? 'You' : s.name ?? 'Orvix');
  const logLabel = activeStep.logLabel;
  const msgs = (u.chat[t.id] ??= [{
    who: 'ai',
    text: `This is ${t.by}'s ${logLabel}, exactly as it arrived. Ask for a change — "explain the FX cache", "add an idempotency section", "cut it to the key points" — and I'll edit it in place.`,
  }]);
  const logRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
  const input = useRef(null);
  const send = () => {
    const el = input.current;
    if (!el) return;
    const v = el.value.trim();
    if (!v) { el.focus(); return; }
    u.chat[t.id].push({ who: 'me', text: v.slice(0, 500) });
    el.value = '';
    S.refresh();
    clearTimeout(send.t);
    send.t = setTimeout(() => { u.chat[t.id].push({ who: 'ai', text: S.chatReplyFor(logLabel) }); S.refresh(); }, 650);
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
      <div className="td-card-head">
        <div>
          <div className="sum-title">Summary — {t.summaryTitle ?? t.code}</div>
          <div className="sum-sub">{logLabel}</div>
        </div>
      </div>
      <div className="sum-body">
        {secs.map((g) => (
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
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <div className="td-ask">
        <input ref={input} className="td-ask-text" type="text" placeholder="Ask for follow-up changes" aria-label="Ask for follow-up changes"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } else if (e.key === 'Escape') e.stopPropagation(); }} />
        <div className="td-ask-actions">
          <span className="td-ask-plus" data-k="td-attach" title="Insert this step's context"
            onClick={() => { input.current.value = `About "${logLabel}": `; input.current?.focus(); }}>+</span>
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

// The right card's Review tab: rate the step and log the time, then submit.
function RateForm({ activeStep, t }) {
  const u = S.store.ui;
  const key = `rf:${t.id}`;
  const f = (u.rateForm[key] ??= { stars: 0, hover: 0, comment: '', timelog: '', min: 0 });
  const ready = f.stars > 0 && f.comment.trim().length > 0 && f.min > 0;
  const ai = () => {
    f.timelog = `${f.stars}/5 for "${activeStep.logLabel}" — ${f.comment.trim()}${f.min ? ` Spent about ${f.min}m focused.` : ''} No open threads left.`;
    S.refresh();
  };
  const submit = () => {
    (u.chat[t.id] ??= []).push({ who: 'me', text: `Rating ★${f.stars} · ${f.min}m · ${f.comment.trim().slice(0, 160)}` });
    u.chat[t.id].push({ who: 'ai', text: `Rating saved for **${activeStep.logLabel}**: ★${f.stars}, ${f.min}m logged. The timelog went to your timesheet.` });
    u.rateForm[key] = { stars: 0, hover: 0, comment: '', timelog: '', min: 0 };
    S.note('Rating and timelog submitted.');
    S.refresh();
  };
  return (
    <div className="rform">
      <div className="rform-h">Rate and log your time</div>
      <p className="rform-lead">Rate this user story, add a comment and generate a timelog for the time spent.</p>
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
      <div className="rform-fld">
        <div className="rform-lbl">Comment <span className="req">*</span></div>
        <textarea className="rform-area" rows={3} maxLength={2500} value={f.comment}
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
        <Button variant="ghost" size="sm" onClick={() => { u.rateForm[key] = { stars: 0, hover: 0, comment: '', timelog: '', min: 0 }; S.refresh(); }}>Cancel</Button>
        <Button variant="default" size="sm" disabled={!ready} data-k="rf-submit" title={ready ? 'Submit the rating and timelog' : 'Pick a rating, write a comment and choose the time'}
          onClick={submit}>✓ Submit</Button>
      </div>
    </div>
  );
}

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
  return (
    <div className="td-wrap td-split">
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
        <SummaryCard s={s} t={t} activeStep={activeStep} />
      </div>
      </div>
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
            {tab === 'review' ? <RateForm activeStep={activeStep} t={t} /> : null}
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
          <div className="td-card-head"><span className="td-card-title">As a — I want — So that</span></div>
          <p className="story-intro"><Txt text={story.intro} /></p>
          <div className="td-card-head with-gap"><span className="td-card-title">Acceptance Criteria</span></div>
          <div className="story-criteria">
            {story.criteria.map((g) => (
              <div className="story-crit" key={g.h}>
                <div className="sum-h">{g.h}</div>
                <ul className="sum-list">
                  {g.items.map((it, i) => <li key={i}>{it}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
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
