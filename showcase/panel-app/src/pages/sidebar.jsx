// The settings sidebar: all configuration tabs consolidated (hidden on the Radial Hub).
// Keyboard: Up/Down/End/Head walk the pages like the sheet's nav did.
import * as S from '@/lib/store.js';
import * as React from 'react';

const NAV = [
  ['home', '← Hub'],
  ['memory', 'Memory'],
  ['abilities', 'Abilities'],
  ['model', 'Model'],
  ['appearance', 'Appearance'],
  ['speaking', 'Speaking'],
  ['listening', 'Listening'],
  ['shortcuts', 'Shortcuts'],
  ['general', 'General'],
  ['secondbrain', 'Second brain'],
  ['whatsnew', "What's new"],
];

export function Sidebar() {
  const tab = S.store.tab;
  const s = S.store.state;
  const onKeyDown = (e) => {
    const page = e.target.dataset?.page;
    const i = S.PAGE_KEYS.indexOf(page);
    if (i < 0) return;
    const n = S.PAGE_KEYS.length;
    const j = e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (j >= 0) { e.preventDefault(); S.show(S.PAGE_KEYS[j], true); }
  };
  return (
    <nav className="side" aria-label="Settings" onKeyDown={onKeyDown}>
      <ul className="nav">
        {NAV.map(([id, label]) => (
          <li key={id}>
            <button
              type="button" className="px navi" id={`nav-${id}`} data-page={id}
              aria-controls={`pane-${id}`}
              aria-current={tab === id ? 'page' : null}
              data-k={`nav-${id}`}
              onClick={() => S.show(id)}
            >
              {label}
              {id === 'model' && s?.status?.state === 'off'
                ? <><span className="vh"> (not signed in)</span><span className="dot" aria-hidden="true" /></>
                : <span className="dot" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
