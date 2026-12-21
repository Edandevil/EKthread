// The panel's shell: the frame the shell shows/hides, the header, the sidebar of pages, and
// the one active pane. main.rs drives the window: __panelOpen / __panelShut / __panel push.
import React, { useEffect, useSyncExternalStore } from 'react';
import * as S from '@/lib/store.js';
import { startBridge } from '@/lib/bridge.js';
import { VIEWS } from '@/lib/routes.jsx';
import { Header } from '@/pages/header.jsx';
import { Sidebar } from '@/pages/sidebar.jsx';

// Keyboard: Escape unwinds (key → arm → task detail → hub view → full → hide), shortcut
// recording captures the next key, and arrows walk tabs and radio groups.
function keys() {
  const KEY_CODE = /^(Key[A-Z]|Digit\d|F\d{1,2}|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash)$/;
  const onEsc = (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    // A dialog (the quit confirm) owns Escape while it's open.
    if (document.querySelector('[role="dialog"]')) return;
    const u = S.store.ui;
    if (S.disarm()) return;
    if (u.key) { S.closeKey(); return; }
    if (S.store.tab === 'home' && u.hubView === 'task' && u.taskDetail) { u.taskDetail = null; S.refresh(); return; }
    if (S.store.tab === 'home' && u.hubView) { u.hubView = null; S.refresh(); return; }
    if (u.full) { u.full = false; S.refresh(); return; }
    S.hidePanel();
  };
  const rec = (e) => {
    const which = S.store.ui.rec;
    if (!which) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === 'Escape') { S.store.ui.rec = null; S.refresh(); return; }
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key) || !KEY_CODE.test(e.code)) return;
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Command'].filter(Boolean);
    if (!mods.some((x) => x !== 'Shift')) { S.note('Hold Ctrl or Alt too.', true); return; }
    S.store.ui.rec = null;
    S.act(`shortcut:${which}:${[...mods, e.code].join('+')}`);
    S.refresh();
  };
  const walk = (e) => {
    const tl = e.target.closest?.('[role="tablist"]');
    if (tl && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      const all = [...tl.querySelectorAll('[role="tab"]')], i = all.indexOf(e.target);
      all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]?.click();
      return;
    }
    const g = e.target.closest?.('[role="radiogroup"]');
    if (!g || !['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const all = [...g.querySelectorAll('[role="radio"]')], i = all.indexOf(e.target);
    const next = all[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length];
    next?.click();
    if (next) next.focus();
  };
  const disarmOnBlur = () => {
    // A click anywhere else puts an armed Confirm back — except the ✕ itself, which runs its
    // own two-step quit on pointerdown (the disarm's re-render would swap it under the mouse).
    if (e.target.closest?.('[data-k="win-quit"], [data-k="win-close"]')) return;
    S.disarm(); S.disarmQuit();
  };
  return [
    ['keydown', onEsc], ['keydown', rec], ['keydown', walk], ['pointerdown', disarmOnBlur],
  ];
}

function usePanel() {
  return useSyncExternalStore(S.subscribe, S.getVersion, S.getVersion);
}

export default function App() {
  usePanel();
  const s = S.store.state, u = S.store.ui;
  const tab = S.store.tab;

  useEffect(() => { startBridge(); }, []);
  // The window resizes with the page it's on: compact / task detail / full.
  useEffect(() => { if (s) S.trackMode(S.modeFor(tab, u)); }, [s, tab, u?.full, u?.hubView, u?.taskDetail]);
  // Global keys, once.
  useEffect(() => {
    const pairs = keys();
    pairs.forEach(([ev, fn]) => document.addEventListener(ev, fn, ev === 'keydown' ? true : true));
    // The recent list's "2m ago" stays true while it's open.
    const tick = setInterval(() => { if (S.store.tab === 'home' && !document.hidden) S.refresh(); }, 30000);
    return () => pairs.forEach(([ev, fn]) => document.removeEventListener(ev, fn)) || clearInterval(tick);
  }, []);
  // The sidecar's next state drops the rows being removed; when it doesn't, they show again.
  useEffect(() => { if (!s) return; for (const [k, until] of u.gone) if (Date.now() > until) { u.gone.delete(k); S.refresh(); } }, [s]);

  if (!s) return <div className="frame shut" />;

  const isHub = tab === 'home' && !u.hubView;
  const isDetail = tab === 'home' && u.hubView === 'task' && !!u.taskDetail;
  const isSub = tab === 'home' && !!u.hubView;
  const isSettings = tab !== 'home';
  if (isSettings) u.lastSettings = tab;
  const cls = [
    'frame',
    isHub ? 'is-home' : '', isSub ? 'is-sub' : '', isDetail ? 'is-detail' : '', isSettings ? 'is-settings' : '',
    u.full ? 'is-full' : '',
    u.side === false ? 'is-noside' : '',
    // The open/close animation, played by the shell's signals.
    S.store.open?.fromBottom != null && !(S.store.open?.shut) ? 'opening' : '',
    S.store.open?.shutting ? 'shutting' : '',
    S.store.open?.shut ? 'shut' : '',
    S.store.open?.fromBottom ? 'from-bottom' : '',
  ].filter(Boolean).join(' ');

  const View = VIEWS[tab] ?? VIEWS.home;
  return (
    <div className={cls}>
      <Header s={s} tab={tab} />
      <div className="split">
        <Sidebar />
        <main className="body">
          <section
            className={`pane pane-${tab}${isHub ? ' is-orbit' : ''}${isDetail ? ' is-tdetail' : ''}`}
            id={`pane-${tab}`}
            onAnimationEnd={(e) => {
              if (e.target !== e.currentTarget) return;
              if (S.store.open?.shutting) { S.shutDone(); }
            }}
          >
            <View s={s} />
          </section>
        </main>
      </div>
      {/* The note banner: a word about what just happened, with Copy details when it failed save */}
      {S.store.note ? (
        <div className={`note${S.store.note.bad ? ' bad' : ''}`} role="status" style={{ position: 'absolute', left: S.store.note.at, bottom: 12 }}>
          <span title={S.store.note.text}>{S.store.note.text}</span>
          {S.store.note.copy ? <a className="link" data-k="note-copy" onClick={S.copyProblem} role="button" tabIndex={0}>Copy details</a> : null}
        </div>
      ) : null}
    </div>
  );
}
