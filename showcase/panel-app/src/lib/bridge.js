// The bridge between the React app and the Rust shell: the only place that touches
// window.__TAURI__ or the three globals main.rs evals into the page
// (window.__panelOpen / window.__panel / window.__panelShut, see main.rs 51-53, 118-122,
// 738, 770, 823). Without a real shell (a plain browser), preview() provides sample data.
'use strict';
import { onPanelMessage, panelOpen, panelShut, hidePanel } from './store.js';
import { setPreviewInvoke } from './store.js';

let started = false;

export function startBridge() {
  if (started) return;
  started = true;
  if (!window.__TAURI__?.core?.invoke) {
    // The preview needs its own event wiring before any state can arrive.
    import('./preview.js').then(({ install }) => {
      const fake = install();
      setPreviewInvoke(fake);
    });
  }
  // One listener per channel, acting only on the animation playing now: a close cut short
  // (the window hides on the last frame) must never finish later and blank the panel.
  window.__panelOpen = (fromBottom = false) => panelOpen(fromBottom);
  window.__panelShut = () => panelShut();
  window.__panel = (m) => {
    if (typeof m !== 'object' || m === null || m.kind == null) return; // (a boolean open signal arrives pre-main.rs 823)
    onPanelMessage(m);
  };
  send('panel_open');
}

const send = (id) => {
  try {
    window.__TAURI__?.core?.invoke('sidecar_send', { msg: { type: id } });
  } catch { /* the preview's invoke replaces this path; nothing to send with no shell */ }
};

export const goHidden = () => { hidePanel(); };
