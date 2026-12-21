// Memory: what I remember (with search) and my commitments, each a page of rows; the forget/done
// asks ask first, in place. The Home learning orbit reuses the same lists.
import React from 'react';
import { Button } from '@/ui/button.jsx';
import { Group, PagedList, Armed, LinkBtn, TabRow, TabPanel, Foot } from '@/components.jsx';
import * as S from '@/lib/store.js';

export const FactList = ({ s, plain = false }) => {
  const u = S.store.ui;
  const f = s.facts ?? [];
  const q = u.q.trim().toLowerCase();
  const hits = q ? f.filter((x) => x.text.toLowerCase().includes(q)) : f;
  // Search once there's more than a page: it looks through all of them, pages following the hits.
  const search = f.length > (u.per.facts ?? 8) || q ? (
    <div className="find">
      <span className="px field">
        <input type="search" id="find-facts" defaultValue={u.q ?? ''} placeholder={`Search ${f.length} memories`}
          aria-label="Search what I remember" autoComplete="off" spellCheck={false}
          onInput={(e) => { u.q = e.target.value; u.pg.facts = 0; S.refresh(); }}
          onKeyDown={(e) => { if (e.key === 'Escape' && u.q) { e.preventDefault(); e.stopPropagation(); u.q = ''; e.target.value = ''; S.refresh(); } }} />
      </span>
    </div>
  ) : null;
  const body = (
    <div className="group paged" role="tabpanel" id="mem-panel" aria-labelledby="tab-facts">
      {search}
      <PagedList pageKey="facts" id="facts-box" items={hits} label="What I remember"
        empty={q ? `No match for "${u.q.trim()}".` : 'Nothing yet…'}
        row={(x) => S.isGone(`forget:${x.id}`) ? null : (
          <li key={x.id} className={`item mem${S.isGone(`forget:${x.id}`) ? ' gone' : ''}`}>
            <span className="text" dir="auto" title={x.text}>{x.text}</span>
            <span className="row-btns icons">
              <Armed withIcon="x" label="Forget" id={`forget:${x.id}`} aria={`Forget: ${x.text}`} />
            </span>
          </li>
        )} />
    </div>
  );
  return (
    <>
      {body}
      <Foot id="facts-foot" left={f.length ? <Armed label="Forget everything" yes={`Forget all ${f.length}`} id="forgetall:yes" aria={`Forget all ${f.length} things I remember`} /> : null} />
    </>
  );
};

export const CommitList = ({ s, plain = false }) => {
  const c = s.commitments ?? [];
  const body = (
    <div className="group paged" role="tabpanel" id="mem-panel" aria-labelledby="tab-commits">
      <PagedList pageKey="commits" items={c} label="Commitments" row={(x) => (
        <li key={x.id} className="item mem">
          <span className="text" dir="auto" title={x.text}>
            {x.text}
            {x.when ? <small className={x.overdue ? 'late' : ''}>{x.overdue ? `Overdue · ${x.when}` : x.when}</small> : null}
          </span>
          <span className="row-btns icons">
            <Armed withIcon="tick" label="Done" id={`done:${x.id}`} aria={`Done: ${x.text}`} />
            <Armed withIcon="x" label="Drop" id={`drop:${x.id}`} aria={`Drop: ${x.text}`} />
          </span>
        </li>
      )} />
    </div>
  );
  return <>{body}<Foot left={c.length ? <p className="usage">{c.length} open</p> : null} /></>;
};

export const SkillList = ({ s }) => {
  const k = s.skills ?? [];
  return (
    <>
      <div className="group paged">
        <PagedList pageKey="skills" items={k} label="Skills"
          empty={`None yet. Say “remember how to do this” after I've done something.`}
          row={(x) => (
            <li key={x.slug} className="item mem">
              <span className="text" dir="auto" title={x.description}>{x.name}<small>{x.description}</small></span>
              <span className="row-btns">
                <LinkBtn label="View" k={`skill:view:${x.slug}`} aria={`View the skill ${x.name}`} onClick={() => S.act(`skill:view:${x.slug}`, true)} />
                {x.readonly ? null : <Armed label="Remove" yes="Confirm" id={`skill:forget:${x.slug}`} aria={`Remove the skill ${x.name}`} />}
              </span>
            </li>
          )} />
      </div>
      <Foot left={k.length ? <p className="usage">{k.length} skill{k.length === 1 ? '' : 's'}</p> : null} />
    </>
  );
};

// The Memory page: two tabs, What I remember and Commitments; Get to know me opens the intro.
export function Memory({ s }) {
  const u = S.store.ui;
  const on = u.mtab === 'commits' ? 'commits' : 'facts';
  return (
    <>
      <TabRow id="mem-panel" label="Memory" on={on} pick={(id) => { u.mtab = id; }} tabs={[['facts', 'What I remember'], ['commits', 'Commitments']]}
        right={<LinkBtn label="Get to know me" k="intro" disabled={s.intro} onClick={() => S.act('intro', true)} />} />
      {on === 'commits' ? <CommitList s={s} plain /> : <FactList s={s} />}
    </>
  );
}
