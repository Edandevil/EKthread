// The shared kit: the same row patterns the sheet styled, as small React components over the
// store. Buttons are shadcn's Button (src/ui); asking-first is the arm/leave dance in store.js.
import React, { useLayoutEffect, useRef } from 'react';
import { Button } from '@/ui/button.jsx';
import * as S from '@/lib/store.js';
import { pix } from '@/lib/icons.jsx';

// A page's tabs (Memory, Model, Appearance, Listening): one part of the page at a time.
export function TabRow({ id, label, tabs, on, pick, right = null }) {
  return (
    <div className="mhead">
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.filter(Boolean).map((t) => (
          <button
            key={t[0]}
            type="button" role="tab" id={`tab-${t[0]}`}
            aria-selected={String(on === t[0])}
            aria-controls={id}
            tabIndex={on === t[0] ? 0 : -1}
            data-k={`tab-${t[0]}`}
            className={`tab${on === t[0] ? ' current' : ''}`}
            onClick={() => { if (on !== t[0]) { S.disarm(); pick(t[0]); S.refresh(); } }}
          >{t[1]}</button>
        ))}
      </div>
      {right}
    </div>
  );
}

export const TabPanel = ({ id, on, children }) => <div className="tabpanel" role="tabpanel" id={id} aria-labelledby={`tab-${on}`}>{children}</div>;

// No title: the section is alone in its tab, which names it.
export const Group = ({ title, desc, n, children }) => (
  <div className="group">
    <div className="ghead">
      {title ? <h2>{title}{n != null ? <span className="n">{String(n)}</span> : null}</h2> : null}
      {desc ? <p>{desc}</p> : null}
    </div>
    {children}
  </div>
);

export const Foot = ({ left, nav, id }) =>
  left || nav ? (
    <div className="pfoot" id={id}>
      <div className="pfoot-l">{left}</div>
      {nav}
    </div>
  ) : null;

// A row's action, played out: the row steps out, then the action goes (store.leave). The first
// press turns it into Confirm (for 4 s), the second does it.
export function Armed({ label, yes = 'Confirm', id, danger = true, aria, withIcon = null }) {
  const key = id ?? label;
  const on = S.store.ui.arm === key;
  if (withIcon) {
    return (
      <button
        type="button" className="link ibtn"
        data-k={key}
        aria-pressed={String(on)}
        aria-label={on ? `Confirm: ${aria}` : aria}
        onClick={() => { if (on) { S.disarm(); S.leave(key, key); } else S.arm(key); }}
      >
        <span className="no" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pix(withIcon) }} />
        <span className={on ? 'yes' : 'vh'}>Confirm</span>
      </button>
    );
  }
  return (
    <button
      type="button" className={`link${danger ? ' danger' : ''} arm`} data-k={key}
      aria-pressed={String(on)}
      aria-label={on ? `Confirm: ${aria}` : aria}
      onClick={() => { if (on) { S.disarm(); S.leave(key, key); } else S.arm(key); }}
    >
      <span className="no" aria-hidden="true">{label}</span>
      <span className="yes" aria-hidden="true">{yes}</span>
    </button>
  );
}

// A row's inline link action (Copy, Sign in, Change…). Same look as the sheet's .link.
export const LinkBtn = ({ label, onClick, k, aria, disabled, danger }) => (
  <Button variant={danger ? 'link-danger' : 'link'} data-k={k} aria-label={aria} disabled={disabled} onClick={onClick}
    className={danger ? 'link danger' : 'link'}>{label}</Button>
);

// The key field under a row: opens in place; kinds picked above the field when the provider
// takes more than one kind of key (Kimi: a plan key or a pay-per-token one).
export function KeyField({ id, label, save, kinds = null }) {
  const u = S.store.ui;
  const kind = kinds?.find((x) => x.id === u.kind[id]) ?? kinds?.[0];
  const name = kind?.label ?? label;
  const inputRef = useRef(null);
  if (u.key !== id) return null;
  const done = () => {
    const v = inputRef.current.value.trim();
    if (!v) { inputRef.current.focus(); return; }
    save(v, kind?.id); S.closeKey();
  };
  return (
    <div className="keykinds" data-anim={`key-${id}`}>
      {kinds ? (
        <div className="picks" role="radiogroup" aria-label={`${label} key type`}>
          {kinds.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={String(x.id === kind.id)}
              tabIndex={x.id === kind.id ? 0 : -1} data-k={`kind-${id}:${x.id}`} title={x.billing}
              className={`px chord${x.id === kind.id ? ' on' : ''}`}
              onClick={() => { u.kind[id] = x.id; S.refresh(); }}>
              <span className="px cap">{x.label}</span>
              <span className="vh">{x.billing}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="keyform">
        <span className="px field">
          <input
            ref={inputRef} type="password" autoComplete="off" spellCheck={false}
            id={`key-${id}`} placeholder={`${name} key`} aria-label={`${name} API key`} maxLength={1000}
            onKeyDown={(e) => {
              if (e.key === 'Enter') done();
              else if (e.key === 'Escape') { e.stopPropagation(); S.closeKey(); }
            }}
          />
        </span>
        <Button variant="default" size="default" data-k={`save:${id}`} onClick={done}>Save</Button>
      </div>
    </div>
  );
}

// A settings row: label (with a small hint) on the left, a control on the right.
export const Row = ({ children, label, hint, hintTitle, small, idFor }) => (
  <div className="setting">
    <span id={idFor}>{label}{hint ? <small title={hintTitle ?? hint} className={hint.length > 52 ? 'wrap' : ''}>{hint}</small> : null}{small}</span>
    {children}
  </div>
);

export function ToggleRow({ label, hint, on, flip, k }) {
  const idFor = `lbl-${k}`;
  return (
    <div className="setting">
      <span id={idFor}>{label}{hint ? <small className={hint.length > 52 ? 'wrap' : ''}>{hint}</small> : null}</span>
      <button type="button" role="switch" aria-checked={String(!!on)} aria-labelledby={idFor} data-k={k}
        className={`px switch${on ? ' on' : ''}`} onClick={flip} />
    </div>
  );
}

// Rows of a long list: as many as fit in the box (measured after drawing), the rest a page away.
export function PagedList({ pageKey, id, items, label, empty = 'Nothing yet…', row, pagerAria }) {
  const u = S.store.ui;
  const boxRef = useRef(null);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const rows = [...box.querySelectorAll('.list > li')].filter((r) => r.offsetHeight > 0);
    if (!rows.length || !box.clientHeight) return;
    const open = (r) => r.classList.contains('open');
    const shut = rows.filter((r) => !open(r));
    const unit = Math.min(...(shut.length ? shut : rows).map((r) => r.offsetHeight));
    const over = (list) => list.reduce((n, r) => n + Math.max(0, r.offsetHeight - unit), 0);
    const h = box.clientHeight, seen = u.base[pageKey];
    let base = Math.floor((h - over(shut)) / unit);
    if (seen?.h === h && seen.unit === unit) base = Math.min(base, seen.n);
    u.base[pageKey] = { h, unit, n: base };
    const per = Math.max(3, base - Math.ceil(over(rows.filter(open)) / unit));
    if (per !== u.per[pageKey]) { u.per[pageKey] = per; S.refresh(); }
  });
  const per = u.per[pageKey] ?? 8, pages = Math.max(1, Math.ceil(items.length / per));
  const pg = (u.pg[pageKey] = Math.min(Math.max(0, u.pg[pageKey] ?? 0), pages - 1));
  const shown = items.slice(pg * per, pg * per + per);
  const go = (d) => {
    u.pg[pageKey] = pg + d; S.disarm(); S.refresh();
  };
  return (
    <>
      <div className="pagebox" ref={boxRef} data-pager={pageKey} id={id}>
        {shown.length
          ? <ul className="list" aria-label={label}>{shown.map(row)}</ul>
          : <p className="empty">{typeof empty === 'function' ? empty() : empty}</p>}
      </div>
      {pages > 1
        ? <div className="pfoot"><div className="pfoot-l" /> <FootPager pageKey={pageKey} pg={pg} pages={pages} label={pagerAria ?? label} go={go} /></div>
        : null}
    </>
  );
}

const FootPager = ({ pageKey, pg, pages, label, go }) => (
  <div className="pager" role="group" aria-label={`${label}: page ${pg + 1} of ${pages}`}>
    <Button variant="ghost" size="mini" data-k={`${pageKey}:prev`} disabled={pg === 0} aria-label="Previous page" onClick={() => go(-1)}>‹</Button>
    <span className="pnum" aria-hidden="true">{`${pg + 1} / ${pages}`}</span>
    <Button variant="ghost" size="mini" data-k={`${pageKey}:next`} disabled={pg === pages - 1} aria-label="Next page" onClick={() => go(1)}>›</Button>
  </div>
);

// A radio group of chip choices: one value picked (roles so arrows and readers follow it).
export function Picks({ label, list, value, pick, k, tips = null }) {
  return (
    <div className="picks" role="radiogroup" aria-label={label}>
      {list.map(([v, text]) => (
        <button
          key={v} type="button" role="radio"
          aria-checked={String(v === value)} aria-describedby={tips?.[v] ? `tip-${k}-${v}` : null}
          tabIndex={v === value ? 0 : -1} data-k={`${k}:${v}`} data-tip={tips?.[v] ?? null}
          title={tips?.[v] ?? null}
          className={`px chord${v === value ? ' on' : ''}`}
          onClick={() => { if (v !== value) pick(v); }}
        >
          <span className="px cap">{text}</span>
          {tips?.[v] ? <span className="vh" id={`tip-${k}-${v}`}>{tips[v]}</span> : null}
        </button>
      ))}
    </div>
  );
}

// A native select in the .px field (optgroups: the model lists group by provider).
export const SelectField = ({ aria, k, value, first, onChange, children, optgroups }) => (
  <span className="px field select">
    <select aria-label={aria} data-k={k} value={value ?? ''} onChange={(e) => onChange?.(e.target)}>
      {first ? <option value="" selected={!value}>{first}</option> : null}
      {children}
      {(optgroups ?? []).map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.models.map((m) => <option key={m.id} value={`${g.id}:${m.id}`}>{m.name}</option>)}
        </optgroup>
      ))}
    </select>
  </span>
);
