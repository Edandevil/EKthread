// The header: Orvix's canvas (on subpages; the hub shows it centered instead), brand, version,
// the updates button, and the view switchers. Quit asks first; the update button is updated in
// place so it keeps focus.
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/ui/button.jsx';
import * as S from '@/lib/store.js';
import { Orvix } from '@/Orvix.jsx';
import { Ico, WINSVG } from '@/lib/icons.jsx';

// The pointerdown that decided the two-step quit just happened (the re-render that follows swaps
// the button under the mouse, so a node-local flag would die with it — a module timestamp lives).
let quitDown = 0;

const FRESH = 6000;

// One button for updates, updated in place: Check for updates, then Update to x (it downloads,
// installs and restarts), then Done. "Up to date" shows for a few seconds after a check.
function updateLabel(u, version) {
  const v = u.available;
  const fresh = u.result?.ok && Date.now() - (u.result.at ?? 0) < FRESH;
  if (u.done) return { label: 'Done', aria: `Orvix ${u.done} is installed. Restarting`, off: true };
  if (u.installing) return { label: 'Updating…', aria: `Installing Orvix ${v}`, off: true };
  if (v) return u.page ? { label: `Get ${v}`, aria: `Open the download page for Orvix ${v}` }
    : { label: `Update to ${v}`, aria: `Install Orvix ${v} and restart` };
  if (u.checking) return { label: 'Checking…', aria: 'Checking for updates', off: true };
  if (u.result?.off) return { label: 'Updates off', aria: 'Updates are off in this build', off: true };
  if (fresh) return { label: 'Up to date', aria: `Orvix ${version} is up to date`, off: true };
  if (u.result) return { label: 'Check again', aria: "Couldn't check for updates. Check again" };
  return { label: 'Check for updates', aria: 'Check for updates', off: false };
}

export function Header({ s, tab }) {
  const u = S.store.ui;
  const st = s.status;
  const isHub = tab === 'home' && !u.hubView;
  const isSub = tab === 'home' && !!u.hubView;
  const isDetail = tab === 'home' && u.hubView === 'task' && !!u.taskDetail;
  const isSettings = tab !== 'home';
  const s0 = s.status;
  const pose = s.busy ? 'think' : s0.state === 'off' ? 'concerned' : null;

  // The header's Orvix: your look, reacting to what's going on (wave on look changes, a quip line).
  const [quip, setQuip] = useState(null);
  const seen = useRef({ look: null, update: null, quipTimer: 0 });
  const avatarRef = useRef(null);
  useEffect(() => {
    const a = avatarRef.current?.raw;
    if (a) {
      a.pose = pose;
      if (seen.current.look && s.look !== seen.current.look) { a.setLook(s.look); a.act('wave'); }
      else a.setLook(s.look);
      a.setForm(s.size);
    }
    if (seen.current.look && s.look !== seen.current.look) {
      const text = S.QUIPS[s.look] ?? 'Hi!';
      setQuip(text);
      clearTimeout(seen.current.quipTimer);
      seen.current.quipTimer = setTimeout(() => setQuip(null), 2600);
    }
    if (s.update.available && s.update.available !== seen.current.update && seen.current.look) {
      const text = `Orvix ${s.update.available} is here!`;
      setQuip(text);
      clearTimeout(seen.current.quipTimer);
      seen.current.quipTimer = setTimeout(() => setQuip(null), 2600);
    }
    seen.current.look = s.look; seen.current.update = s.update.available;
  }, [s.look, s.update.available, s.busy, s.size, pose, s.update.checking]);
  // "Up to date" shows for a few seconds after a check, then goes back.
  const [, bump] = useState(0);
  useEffect(() => {
    const t = setInterval(() => bump((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const { label, aria, off } = updateLabel(s.update, s.version);
  // On the compact tray the titlebar cluster takes the right side: the update button shrinks to an icon.
  const compact = !!S.TAURI() && !u.full;

  return (
    <header className="head">
      <Orvix ref={avatarRef} w={100} h={74} y={0.55} look={s.look} form={s.size} pose={pose} className="avatar" />
      <div className="head-text">
        <div className="who">
          <span className="brand-badge">
            <img className="brand-logo" src="orvix-logo.png" alt="" aria-hidden="true" />
            <span className={`led${st.state === 'ready' ? ' on' : st.state === 'busy' ? ' busy' : ''}`} aria-hidden="true" />
          </span>
          <h1 id="title">{s.name ?? 'Orvix'}</h1>
          {compact ? null : <span className="ver">v{s.version}</span>}
          <Button id="head-update" variant={s.update.available && !s.update.installing && !s.update.done ? 'default' : 'ghost'} size={compact ? 'iconSm' : 'mini'}
            disabled={off}
            title={compact ? `${label}${s.update.result && !s.update.result.ok && !s.update.available && !s.update.checking ? `. ${s.update.result.error ?? "Couldn't check for updates."}` : ''}` : s.update.result && !s.update.result.ok && !s.update.available && !s.update.checking ? s.update.result.error ?? "Couldn't check for updates." : ''}
            aria-label={aria} data-k="head-update"
            onClick={() => S.act(s.update.available ? 'install_update' : 'update')}>{compact ? <Ico m={WINSVG.refresh} /> : label}</Button>
          <div className="head-right">
            {!isHub && !isSub ? (
              <Button variant="ghost" size="mini" className="head-nav" data-k="head-hub" aria-label="Back to Radial Hub"
                onClick={() => { u.hubView = null; u.taskDetail = null; if (tab !== 'home') S.show('home'); else S.refresh(); }}>← Hub</Button>
            ) : null}
            {isSettings ? (
              <Button variant="ghost" size="mini" className={`head-nav${st.state === 'off' ? ' flag' : ''}`} data-k="head-settings" aria-label="Open Settings"
                onClick={() => { u.hubView = null; u.taskDetail = null; S.show(u.lastSettings || 'model'); }}>Settings</Button>
            ) : null}
            {/* The desktop titlebar cluster: sidebar toggle, minimize, restore/maximize, close.
                Minimize needs the real window, so the whole group is desktop-only (the preview
                keeps the ← Hub / Settings / Full text buttons instead). Desktop replaces the
                ⤢ Full text button with the restore glyph. */}
            {S.TAURI() ? (
              <div className="winbtns" role="group" aria-label="Window controls">
                {!isHub && !isSub ? (
                  <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-side" aria-pressed={String(u.side !== false)}
                    aria-label={u.side === false ? 'Show the settings sidebar' : 'Hide the settings sidebar'}
                    title={u.side === false ? 'Show the settings sidebar' : 'Hide the settings sidebar'}
                    onClick={() => S.toggleSide()}><Ico m={WINSVG.side} /></Button>
                ) : null}
                <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-min" aria-label="Hide to tray — reopen from the Orvix tray icon" title="Hide to tray"
                  onClick={() => S.hidePanel()}><Ico m={WINSVG.min} /></Button>
                <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-full"
                  aria-pressed={String(!!u.full)} aria-label={u.full ? 'Return to compact size' : 'View in full size'}
                  title={u.full ? 'Return to compact size' : 'View in full size'}
                  onClick={() => { u.full = !u.full; S.refresh(); }}><Ico m={u.full ? WINSVG.restore : WINSVG.max} /></Button>
                {/* The ✕ asks first — decided on pointerdown, because the disarm re-render would otherwise
                    swap the pill under the mouse and the second click would never land: pressed once, the ✕
                    becomes a red Quit pill for 4 s (Esc or an outside click cancels); pressed again, it quits.
                    The click that follows each pointerdown is swallowed by the __pd flag (keyboard Enter
                    reaches the click alone). */}
                {u.arm === 'win-quit' ? (
                  <Button variant="destructive" size="sm" className="winbtn-armed" data-k="win-quit"
                    aria-pressed="true" aria-label="Confirm: quit Orvix" title="Press again to quit"
                    onPointerDown={(e) => { quitDown = Date.now(); S.disarm(); S.act('quit'); }}
                    onClick={() => { if (Date.now() - quitDown < 600) return; S.act('quit'); }}>Quit</Button>
                ) : (
                  <Button variant="ghost" size="iconSm" className="winbtn winbtn-close" data-k="win-close"
                    aria-label="Quit Orvix" title="Quit"
                    onPointerDown={(e) => { quitDown = Date.now(); if (u.arm === 'win-quit') { S.disarm(); S.act('quit'); } else { S.disarm(); S.arm('win-quit'); } }}
                    onClick={() => { if (Date.now() - quitDown < 600) return; S.arm('win-quit'); }}><Ico m={WINSVG.close} /></Button>
                )}
              </div>
            ) : null}
            {!S.TAURI() ? (
              <Button variant="ghost" size="mini" className="head-nav head-full" data-k="head-full"
                aria-pressed={String(!!u.full)} aria-label={u.full ? 'Return to compact size' : 'View in full size'}
                title={u.full ? 'Return to compact size' : 'View in full size'}
                onClick={() => { u.full = !u.full; S.refresh(); }}>{u.full ? '⤡ Exit full' : '⤢ Full'}</Button>
            ) : null}
          </div>
        </div>
        <p className={`by${quip ? ' quiet' : ''}`} />
        <p className="vh" role="status" aria-live="polite">
          {st.text}{s.model ? ` · ${s.model.name}` : st.state === 'off' ? ' · Sign in on the Model page' : ''}
        </p>
        <p className={`saying${quip ? ' on' : ''}`} aria-hidden="true">{quip}</p>
      </div>
    </header>
  );
}
