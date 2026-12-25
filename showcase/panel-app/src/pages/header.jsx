// The header: brand + status + the updates button, the view switchers, and the desktop
// titlebar cluster (window controls). Quit asks in a dialog; the update button is updated
// in place so it keeps focus. (Orvix itself lives on the hub now, not in the header.)
import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/ui/button.jsx';
import * as S from '@/lib/store.js';
import { Ico, WINSVG } from '@/lib/icons.jsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/ui/dialog.jsx';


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

  // The header quip: a short line when the look changes or an update lands (Orvix lives on the hub).
  const [quip, setQuip] = useState(null);
  const [quitAsk, setQuitAsk] = useState(false);
  const seen = useRef({ look: null, update: null, quipTimer: 0 });
  useEffect(() => {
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
  }, [s.look, s.update.available, s.busy, s.size, s.update.checking]);
  // "Up to date" shows for a few seconds after a check, then goes back.
  const [, bump] = useState(0);
  useEffect(() => {
    const t = setInterval(() => bump((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const { label, aria, off } = updateLabel(s.update, s.version);
  // On the compact tray the titlebar cluster takes the right side: the update button shrinks to an icon.
  const compact = !!S.TAURI() && !u.full;
  // The header doubles as the titlebar (the window has no native frame): drag the window from
  // anywhere that isn't a button or field. Full size fills the screen, so it stays put.
  const onHeadMouseDown = (e) => {
    if (!S.TAURI() || u.full || e.button !== 0 || e.detail > 1) return;
    if (e.target.closest?.('button, a, input, textarea, select, [role="button"], [contenteditable="true"], [data-no-drag]')) return;
    e.preventDefault();
    S.dragPanel();
  };

  return (
    <header className="head" onMouseDown={onHeadMouseDown}>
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
            <Button variant="ghost" size="iconSm" className={`winbtn head-gear${isSettings ? ' on' : ''}${st.state === 'off' ? ' flag' : ''}`} data-k="head-settings"
              aria-label={st.state === 'off' ? 'Open Settings — sign in needed' : 'Open Settings'} aria-current={isSettings ? 'page' : null}
              title={st.state === 'off' ? 'Settings — sign in needed' : 'Settings'}
              onClick={() => { u.hubView = null; u.taskDetail = null; S.show(u.lastSettings || 'model'); }}><Ico m={WINSVG.gear} /></Button>
            {/* The desktop titlebar cluster: sidebar toggle, minimize, restore/maximize, close.
                Minimize needs the real window, so the whole group is desktop-only (the preview
                keeps the Full text button instead). Desktop replaces the ⤢ Full text button
                with the restore glyph. */}
            {S.TAURI() ? (
              <div className="winbtns" role="group" aria-label="Window controls">
                {!isHub && !isSub ? (
                  <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-side" aria-pressed={String(u.side !== false)}
                    aria-label={u.side === false ? 'Show the settings sidebar' : 'Hide the settings sidebar'}
                    title={u.side === false ? 'Show the settings sidebar' : 'Hide the settings sidebar'}
                    onClick={() => S.toggleSide()}><Ico m={WINSVG.side} /></Button>
                ) : null}
                <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-min"
                  aria-label={u.full ? 'Minimize' : 'Hide to tray — reopen from the Orvix tray icon'}
                  title={u.full ? 'Minimize' : 'Hide to tray'}
                  onClick={() => { if (u.full) S.minimizePanel(); else S.hidePanel(); }}><Ico m={WINSVG.min} /></Button>
                <Button variant="ghost" size="iconSm" className="winbtn" data-k="win-full"
                  aria-pressed={String(!!u.full)} aria-label={u.full ? 'Return to compact size' : 'View in full size'}
                  title={u.full ? 'Return to compact size' : 'View in full size'}
                  onClick={() => { u.full = !u.full; S.refresh(); }}><Ico m={u.full ? WINSVG.restore : WINSVG.max} /></Button>
                <Button variant="ghost" size="iconSm" className="winbtn winbtn-close" data-k="win-close" aria-label="Quit Orvix" title="Quit"
                  onClick={() => setQuitAsk(true)}><Ico m={WINSVG.close} /></Button>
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
      {/* The close confirm: a real dialog, so the decision is explicit. Quitting takes the whole
          app with the panel (tray, overlays, sidecar) — Cancel keeps it running. */}
      <Dialog open={quitAsk} onOpenChange={setQuitAsk}>
        <DialogContent className="w-[320px]" data-k="win-quit-dialog">
          <DialogHeader>
            <DialogTitle>Quit Orvix?</DialogTitle>
            <DialogDescription>This closes the panel and quits the whole app — the overlays and the tray go with it.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setQuitAsk(false)}>Cancel</Button>
            <Button variant="destructive" size="sm" onClick={() => { setQuitAsk(false); S.act('quit'); }}>Quit</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
