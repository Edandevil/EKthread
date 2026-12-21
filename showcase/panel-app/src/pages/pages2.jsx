// The Abilities tabs, the Second brain page and What's new — the last three panes.
import React, { useEffect, useState } from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, TabRow, TabPanel, Picks, Row, LinkBtn, KeyField, Foot } from '@/components.jsx';
import { FactList, SkillList, CommitList } from '@/pages/memory.jsx';
import { ConnectionsTab, RoutinesTab } from '@/pages/parts.jsx';
import * as S from '@/lib/store.js';

// What I can do beyond talking, a tab each: skills, app connections, and what I do on my own.
export function AbilitiesPage({ s }) {
  const u = S.store.ui;
  const tabs = S.ABILITY_TABS;
  const t = tabs.some(([id]) => id === u.tabs.abilities) ? u.tabs.abilities : tabs[0][0];
  const head = <TabRow id="ab-panel" label="Abilities" on={t} pick={(id) => { u.tabs.abilities = id; }} tabs={tabs} />;
  const { body, foot } = t === 'connections' ? { body: <ConnectionsTab s={s} plain />, foot: null } : t === 'routines' ? { body: <RoutinesTab s={s} />, foot: null } : { body: null, foot: null };
  return (
    <>
      {head}
      <TabPanel id="ab-panel" on={t}>
        {t === 'skills' ? <SkillList s={s} /> : t === 'connections' ? body : { body }}
      </TabPanel>
      {t === 'skills' ? null : foot}
    </>
  );
}

// ---- Second brain
// A folder of their notes the chat works from: an existing one, its locations found by name and
// any chosen by hand, or a new one made from a parent folder and a name.
const sbStatusWord = (st) => (st?.status === 'bad' ? st.why : `${S.SB_STATUS[st?.status] ?? ''}`);

export function SecondBrainPage({ s }) {
  const u = S.store.ui;
  // The page's own copy of what's being set; registered for the sidecar's brain answers.
  const [view, setView] = useState(null);
  useEffect(() => { S.setBrainView(view); }, [view]);
  useEffect(() => {
    const v = {};
    setView(v);
    const b = s?.secondBrain;
    // Saved, cleared or made (the saved setting changed): start again from it.
    if (!v.sb || v.savedKey !== JSON.stringify(b?.saved ?? null)) S.sbInit(v);
    return () => S.setBrainView(null);
  }, [s?.secondBrain?.saved && JSON.stringify(s.secondBrain.saved)]);
  const sb = view?.sb;
  if (!sb) return null;
  const b = s?.secondBrain ?? {}, create = sb.mode === 'create';
  const using = b.using?.root;
  const anyBad = S.SB_LOCS.some(([k]) => sb.status?.[k]?.status === 'bad');
  return (
    <>
      <Group title="Second brain" desc="A folder of your notes I work from: its rules, files and skills." n={null}>
        <Row label="In use" hintTitle={using || ''} hint={using || (b.missing ? `Can't find ${b.saved?.root}` : 'None yet')}
          small={b.found?.length ? <small className="wrap">Found: {b.found.join(', ')}</small> : null}>
          <span className="row-btns">
            {b.saved ? <LinkBtn label="Clear" k="secondbrainclear" aria="Stop using the second brain folder" onClick={() => S.act('secondbrainclear')} /> : null}
          </span>
        </Row>
        <Picks label="How to start" list={[['existing', 'Use an existing folder'], ['create', 'Create a new one']]} value={sb.mode} k="sbmode"
          tips={{ existing: 'Choose its folder; I find the rest by name.', create: 'Pick where and a name; I make the folders and starter files.' }}
          pick={(m) => S.sbMode(view, m)} />
      </Group>
      {create ? (
        <Group title="New one" desc="Made with AGENTS.md and the index files. Nothing there already is written over." n={null}>
          <Row label="Parent folder" hintTitle={sb.parent} hint={sb.parent || 'Where to make it'}>
            <span className="row-btns"><LinkBtn label="Choose folder…" k="sbparent" aria="Choose the folder to make the second brain in" onClick={() => S.sbParent(view)} /></span>
          </Row>
          <div className="keyform">
            <span className="px field">
              <input id="sb-name" value={sb.name} placeholder="Second brain" type="text" autoComplete="off" spellCheck={false} maxLength={80}
                aria-label="Name of the new second brain folder"
                onChange={(e) => S.sbName(view, e.target.value)} />
            </span>
          </div>
        </Group>
      ) : null}
      <Group title="Locations" desc="Outside the root is fine while it is in your home folder." n={null}>
        {S.SB_LOCS.map(([k, label, hint]) => <SbRow key={k} view={view} k={k} label={label} hint={hint} />)}
      </Group>
      <Foot left={
        <span className="links">
          <Button variant="default" data-k="sbsave" disabled={!sb.form.root || anyBad} onClick={() => S.sbSave(view)}>{create ? 'Create' : 'Save'}</Button>
        </span>
      } />
    </>
  );
}

function SbRow({ view, k, label, hint }) {
  const sb = view.sb, st = sb.status?.[k], p = sb.form[k];
  const create = sb.mode === 'create', over = sb.over.has(k);
  const line = !p ? (k === 'root'
    ? (create ? 'Choose a parent folder and a name' : 'Choose a folder')
    : create ? 'Not made' : 'None found in the root. I look again at each new chat.')
    : st ? (st.status === 'bad' ? st.why : `${S.SB_STATUS[st.status] ?? ''}${over ? ' · chosen by hand' : ''}`) : 'Checking…';
  const bad = st && p && (st.status === 'bad' || st.status === 'missing');
  return (
    <div className="setting">
      <span id={`lbl-sb-${k}`}>
        {label}<small title={p || hint}>{p || hint}</small>
        <small className={`wrap${bad ? ' late' : st?.status === 'found' || st?.status === 'will create' ? ' ok' : ''}`}>{line}</small>
        {st?.warn && p ? <small className="wrap late">{st.warn}</small> : null}
      </span>
      <span className="links">
        {over ? <LinkBtn label={create ? 'Default' : 'Auto'} k={`sbauto:${k}`} aria={`${label}: back to ${create ? 'the default name' : 'what is found in the root'}`} onClick={() => S.sbAuto(view, k)} /> : null}
        {create && k === 'root' ? null : <LinkBtn label="Choose folder…" k={`sbpick:${k}`} aria={`Choose the ${label} folder`} onClick={() => S.sbChoose(view, k)} />}
      </span>
    </div>
  );
}

// ---- What's new
// One change per row, from whatsnew.json (written with each commit): this update's first, lit,
// then the rest. This update = everything since version they updated from, else this version's own.
let news = null;
fetch('whatsnew.json').then((r) => r.json()).then((d) => { news = Array.isArray(d?.updates) ? d.updates : []; S.refresh?.(); })
  .catch(() => { news = []; });
const KIND = { new: 'New', improved: 'Improved', fixed: 'Fixed', removed: 'Removed' };
const later = (a, b) => {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
export function WhatsNewPage({ s }) {
  if (!news) return null;
  const from = s.whatsNewFrom, now = s.version;
  const fresh = (u2) => u2.version == null || (from ? later(u2.version, from) && !later(u2.version, now) : u2.version === now);
  const all = news.flatMap((u2) => (u2.items ?? []).map((it) => ({ ...it, version: u2.version, date: u2.date, fresh: fresh(u2) })));
  all.sort((a, b) => b.fresh - a.fresh);
  const lit = all.filter((r) => r.fresh).length;
  const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="group paged">
      <div className="ghead">
        <h2>{"What's new"}<span className="n">{`v${now}`}</span></h2>
        <p>{lit ? `The lit ${lit === 1 ? 'one is' : `${lit} are`} what's new in this update.` : 'Everything I changed lately, newest first.'}</p>
      </div>
      <PagedList pageKey="whatsnew" items={all} label="What's new" empty="Nothing here yet." row={(r) => (
        <li key={`${r.version}-${r.title}`} className={`item wn${r.fresh ? ' fresh' : ''}`}>
          <div className="wn-top">
            <span className="wn-title">{r.title}</span>
            <span className={`wn-kind k-${r.kind}`}>{KIND[r.kind] ?? r.kind}</span>
          </div>
          <span className="wn-date">{`${day(r.date)} · ${r.version ? `v${r.version}` : 'Not out yet'}`}</span>
          <p className="wn-text">{r.text}</p>
          {r.fresh ? <span className="vh">In this update.</span> : null}
        </li>
      )} />
    </div>
  );
}
import { PagedList } from '@/components.jsx';
