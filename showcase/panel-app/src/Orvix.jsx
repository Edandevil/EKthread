// The same LED renderer as on the desktop and in the setup guide, drawn small: the header's
// Orvix, the hub's core and the look tiles on Appearance. The vanilla engine files still load
// beside the panel (index.html, ../orvix/*.js) and this component mounts them into a canvas at
// half scale (the app's unit, so every size shows its own art at its real size next to the others).
import React, { useEffect, useImperativeHandle, useRef } from 'react';

const LED = [[4, 16, 18], [14, 92, 96], [40, 196, 184], [120, 255, 226], [230, 255, 250]];
const ACT_SECS = { hype: 2.8, upset: 3.4, wave: 3.1, remind: 3.1, motivate: 3.1 };
const POSES = {
  think: (t) => ({ arms: 1, tl: [-0.08, 0.5 + Math.sin(t * 2) * 0.03], tr: [0.98, 0.34], mouth: Math.sin(t * 0.9) > 0.6 ? 'o' : 'flat', brow: 'raised' }),
  concerned: () => ({ arms: 0.7, tl: [-0.45, 0.95], tr: [0.45, 0.95], mouth: 'frown', brow: 'raised' }),
};
const ZOOM = 0.5, UNIT = 340;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// One shared loop draws all live canvases, only while the panel is up and each is on screen.
const live = new Set();
let pointer = null, lastFrame = 0, loopOn = false;
addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; }, { passive: true });
document.addEventListener('mouseleave', () => { pointer = null; });
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(1 / 30, (now - (lastFrame || now)) / 1000); lastFrame = now;
  const frame = document.querySelector('.frame');
  if (document.hidden || (frame && frame.classList.contains('shut'))) return;
  for (const v of live) if (v.canvas.isConnected && v.canvas.offsetParent) v.me.step(dt);
}
export function ensureLoop() {
  if (!loopOn) { loopOn = true; requestAnimationFrame(loop); }
}

export const Orvix = React.forwardRef(function Orvix({ w, h, look = 'orvix', y = 0.56, form = 'default', pose, className, hidden, ...rest }, ref) {
  const cvRef = useRef(null);
  const me = useRef(null);
  useImperativeHandle(ref, () => ({
    get raw() { return me.current; },
    act: (name) => me.current?.act(name),
    appear: (v) => me.current?.appear(v),
  }), []);
  useEffect(() => {
    ensureLoop();
    if (!window.Orvix?.ditherKit) return; // the vanilla files load beside the bundle
    if (hidden) { me.current = null; return; }
    const canvas = cvRef.current;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    const z = ZOOM, unit = UNIT;
    let tw = w / z, th = h / z;
    const env = {
      w: tw, h: th, dpr, t: 0, unit, transparent: true, spawn: { x: tw / 2, y: th * y },
      safe: { left: 0, right: 0, top: 0, bottom: 0 }, mouse: { x: tw / 2, y: th * y, inside: false, active: false }, sleepy: 0, reduced: reduced(),
    };
    let K = null, clock = 0, actUntil = 0;
    const meObj = {
      pose: null, look, form,
      kit: window.Orvix.ditherKit({
        id: 'panel', label: 'Panel', matrix: true, pixel: 1.3, glow: 0.55, speed: 80, pal: LED,
        // busy: no acts of its own; pose: whatever's going on, except while it's acting something out.
        plugin: (kit) => { K = kit; return { busy: () => true, pose: () => (clock < actUntil ? null : POSES[meObj.pose]?.(clock) ?? null) }; },
      }).create(env),
      act(name) { if (!K || reduced()) return; K.startAct(name); actUntil = clock + (ACT_SECS[name] ?? 3); },
      setLook(l) { if (l === meObj.look) return; meObj.look = l; meObj.kit.setLook(l); },
      setForm(f) { if (f === meObj.form) return; meObj.form = f; meObj.kit.setForm(f); },
      appear(v = 'materialize') { meObj.kit.appear(reduced() ? 'crt' : v, tw / 2, th * y); },
      step(dt) {
        clock += dt; env.t += dt; env.reduced = reduced();
        // Eyes on the cursor, wherever it is in the panel; looking ahead when it's away.
        const r = canvas.getBoundingClientRect();
        if (pointer) Object.assign(env.mouse, { x: (pointer[0] - r.left) / z, y: (pointer[1] - r.top) / z, inside: true, active: true });
        else Object.assign(env.mouse, { x: tw * 1.6, y: th * y, inside: true, active: true });
        meObj.kit.update(dt, env);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr * z, 0, 0, dpr * z, 0, 0);
        ctx.save(); meObj.kit.draw(ctx, env); ctx.restore();
      },
    };
    meObj.kit.setLook(look); meObj.kit.setForm(form); meObj.kit.resize(env);
    meObj.kit.mover.anchor = { x: tw / 2, y: th * y, r: 1.5 };
    meObj.kit.vanish(null, true);
    me.current = meObj;
    const entry = { me: meObj, canvas };
    live.add(entry);
    meObj.appear('crt');
    return () => { live.delete(entry); me.current = null; };
  }, [w, h, look, y, form, hidden]);
  useEffect(() => { if (me.current) me.current.pose = pose ?? null; }, [pose]);
  return <canvas ref={cvRef} className={className} aria-hidden="true" {...rest} />;
});
