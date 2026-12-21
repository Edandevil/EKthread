  // The card look shared by the Sidekick's own UI (bubbles, the thinking tag, task tags, the step list): the same
  // stepped corners, white paper, purple edge, glint and Martian Mono as the drawings' cards (ink.js) and the reminders.
  // Canvas can't read var(), so the chrome constants hold the light-theme values of the tokens on :root in
  // desktop.html (shadcn core + extension on .frame in panel.css): GLASS/TEXT/DIM ← card/foreground/muted,
  // ACC/HOT/MID/DEEP ← primary/primary-hi/success/muted-ink, CORAL/NOTE ← destructive/warning. The pen's underlay
  // stays a dark edge so its teal strokes read on the light cards and on the user's own windows.
  (() => {
  const R = window.Orvix;
  if (!R || typeof document === 'undefined') return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ACC = '#6d5ce6', HOT = '#8a7cf2', MID = '#237040', DEEP = '#6f7484', EDGE = 'rgba(28,30,38,0.20)';
  const PEN_EDGE = 'rgba(4,12,20,0.65)';
  const GLASS = 'rgba(255,255,255,0.94)', TEXT = '#1c1e28', DIM = '#8b8f9e', CORAL = '#b42318', NOTE = '#a26106';
  const MONO = '"Martian Mono", "Orvix Arabic", ui-monospace, monospace';
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgba = (h, a) => `rgba(${hex(h).join(',')},${a})`;

  // Smooth rounded glass outline, clockwise from top-left; tail: { side: 'top'|'right'|'bottom'|'left', at, to: [x, y] }
  // adds a smooth curved pointer along that side toward `to`.
  function stepped(x, y, w, h, c = 8, tail = null) {
    const r = clamp(c * 1.4, 2, Math.max(2, Math.min(w, h) / 2 - 0.5));
    const b = y + h, right = x + w;
    return [[x + r, y], [right - r, y], [right, y + r], [right, b - r], [right - r, b], [x + r, b], [x, b - r], [x, y + r]];
  }
  function steppedPath(x, y, w, h, c = 8, tail = null) {
    const p = new Path2D();
    const r = clamp(c * 1.45, 2, Math.max(2, Math.min(w, h) / 2 - 0.5));
    const b = y + h, right = x + w;
    if (!tail) {
      p.moveTo(x + r, y);
      p.lineTo(right - r, y); p.quadraticCurveTo(right, y, right, y + r);
      p.lineTo(right, b - r); p.quadraticCurveTo(right, b, right - r, b);
      p.lineTo(x + r, b); p.quadraticCurveTo(x, b, x, b - r);
      p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
      p.closePath();
      return p;
    }
    const SIDE = { top: [[x, y], [1, 0], [0, -1], 0], right: [[right, y], [0, 1], [1, 0], 1], bottom: [[right, b], [-1, 0], [0, 1], 2], left: [[x, b], [0, -1], [-1, 0], 3] }[tail.side];
    if (!SIDE) return steppedPath(x, y, w, h, c, null);
    const [o, e, n, idx] = SIDE, len = Math.abs(e[0]) ? w : h;
    const w0 = tail.w ?? 14, along = clamp(Math.abs(e[0]) ? (tail.at - o[0]) * e[0] : (tail.at - o[1]) * e[1], r + w0 / 2 + 2, Math.max(r + w0 / 2 + 2, len - r - w0 / 2 - 2));
    const base = [o[0] + e[0] * along, o[1] + e[1] * along];
    const to = tail.to ?? [base[0] + n[0] * 12, base[1] + n[1] * 12];
    const depth = clamp((to[0] - base[0]) * n[0] + (to[1] - base[1]) * n[1], 6, tail.max ?? 16);
    const shift = clamp((to[0] - base[0]) * e[0] + (to[1] - base[1]) * e[1], -16, 16);
    const P = (a, d) => [base[0] + e[0] * a + n[0] * d, base[1] + e[1] * a + n[1] * d];
    const s1 = P(-w0 / 2, 0), s2 = P(w0 / 2, 0), tip = P(shift * 0.72, depth);
    const c1 = P(-w0 * 0.16, depth * 0.45), c2 = P(w0 * 0.16 + shift * 0.35, depth * 0.45);
    const drawTail = () => {
      p.lineTo(s1[0], s1[1]);
      p.quadraticCurveTo(c1[0], c1[1], tip[0], tip[1]);
      p.quadraticCurveTo(c2[0], c2[1], s2[0], s2[1]);
    };
    p.moveTo(x + r, y);
    if (idx === 0) drawTail();
    p.lineTo(right - r, y); p.quadraticCurveTo(right, y, right, y + r);
    if (idx === 1) drawTail();
    p.lineTo(right, b - r); p.quadraticCurveTo(right, b, right - r, b);
    if (idx === 2) drawTail();
    p.lineTo(x + r, b); p.quadraticCurveTo(x, b, x, b - r);
    if (idx === 3) drawTail();
    p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
    p.closePath();
    return p;
  }

  // White paper glass with soft slate shadow, hairline edge, and top specular highlight.
  function chrome(c, x, y, w, h, o = {}) {
    const path = o.path || steppedPath(x, y, w, h, o.corner ?? 9, o.tail);
    c.save();
    const grad = c.createLinearGradient(x, y, x, y + Math.max(20, h));
    grad.addColorStop(0, 'rgba(255,255,255,0.97)');
    grad.addColorStop(1, 'rgba(246,247,250,0.94)');
    c.fillStyle = o.fill || grad;
    c.shadowColor = 'rgba(28,30,38,0.26)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fill(path);
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    // Quiet elevation on white (design.md §2): a slate hairline by default; an explicit edge is the tinted one
    // (the thinking tag's purple, a failed tag's red), still without a colored glow.
    c.strokeStyle = o.edge ? rgba(o.edge, 0.55) : EDGE; c.lineWidth = 1.2; c.stroke(path);
    if (o.glint !== false && w > 28) {
      c.globalAlpha *= 0.55; c.shadowBlur = 0; c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1;
      const r = clamp((o.corner ?? 9) * 1.45, 2, w / 2 - 2);
      c.beginPath(); c.moveTo(x + r + 2, y + 1.2); c.lineTo(x + Math.min(w - r - 2, Math.max(r + 12, w * 0.55)), y + 1.2); c.stroke();
    }
    c.restore();
  }

  const meas = document.createElement('canvas').getContext('2d');
  const textW = (s, font) => { meas.font = font; return meas.measureText(String(s ?? '')).width; };
  // Words typing themselves in; the last couple land in the accent. Returns the full width.
  function typed(c, str, x, y, font, color, u = 1, o = {}) {
    str = String(str ?? '');
    c.save(); c.font = R.rtlFont ? R.rtlFont(str, font) : font; c.textBaseline = o.baseline || 'middle'; c.textAlign = 'left';
    const full = c.measureText(str).width, x0 = o.anchor === 'middle' ? x - full / 2 : o.anchor === 'end' ? x - full : x;
    const n = Math.floor(str.length * clamp(u, 0, 1));
    if (n >= str.length) { c.fillStyle = color; c.fillText(str, x0, y); }
    else if (n > 0) { const head = str.slice(0, Math.max(0, n - 2)); c.fillStyle = color; c.fillText(head, x0, y); c.fillStyle = HOT; c.fillText(str.slice(head.length, n), x0 + c.measureText(head).width, y); }
    c.restore();
    return full;
  }
  // Lines of at most w px (a word wider than a line is broken); past max rows the last one ends in an ellipsis.
  function wrapRows(str, w, font, max = Infinity) {
    meas.font = font;
    const fits = (t) => meas.measureText(t).width <= w, rows = [];
    for (const para of String(str ?? '').split('\n')) {
      let row = '';
      for (let wd of para.split(/\s+/).filter(Boolean)) {
        const tr = row ? `${row} ${wd}` : wd;
        if (fits(tr)) { row = tr; continue; }
        if (row) { rows.push(row); row = ''; }
        while (!fits(wd)) { let k = wd.length - 1; while (k > 1 && !fits(wd.slice(0, k))) k--; rows.push(wd.slice(0, k)); wd = wd.slice(k); }
        row = wd;
      }
      rows.push(row);
    }
    if (rows.length > max) {
      const rest = rows.splice(max), full = `${rows[max - 1]} ${rest.join(' ')}`;
      let last = full;
      while (last && !fits(`${last}…`)) last = last.slice(0, -1);
      // End on a whole word when one is close, rather than mid-word.
      const sp = last.lastIndexOf(' ');
      if (full[last.length] !== ' ' && sp > last.length * 0.6) last = last.slice(0, sp);
      rows[max - 1] = `${last.trimEnd()}…`;
    }
    return rows;
  }
  // A hand-drawn ring: a slightly wobbly circle that overshoots where it closes, the same each time for one seed.
  const ringPts = (cx, cy, r, seed = 0) => Array.from({ length: 34 }, (_, i) => {
    const a = -2.2 + (i / 30) * Math.PI * 2, k = 1 + 0.06 * Math.sin(i * 1.7 + seed) + (i > 28 ? 0.08 : 0);
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  });
  // The pen's stroke (a dark edge so it reads on white, then the colour with a soft glow), drawn up to u of its length.
  function pen(c, pts, color, w = 2.2, u = 1) {
    const n = Math.max(2, Math.ceil(pts.length * clamp(u, 0, 1)));
    if (u <= 0) return;
    const path = new Path2D(); pts.slice(0, n).forEach((q, i) => (i ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1])));
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = PEN_EDGE; c.lineWidth = w + 2; c.stroke(path);
    c.shadowColor = rgba(color, 0.7); c.shadowBlur = 6; c.strokeStyle = color; c.lineWidth = w; c.stroke(path);
    c.restore();
  }

  // Sleek rounded pill button: filled is the purple primary with white ink, otherwise white paper with a purple edge.
  const CHIP_F = `700 11px ${MONO}`, ON_ACCENT = '#ffffff';
  const mix = (a, b, k) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k)).join(',')})`;
  const chipW = (label) => Math.round(textW(label, CHIP_F) + 24);
  function chip(c, x, y, w, h, label, o = {}) {
    c.save();
    const r = Math.min(8, h / 2);
    if (o.focus) { c.strokeStyle = HOT; c.lineWidth = 2; c.stroke(steppedPath(x - 3, y - 3, w + 6, h + 6, r + 2)); }
    if (o.down) c.translate(0, 1.5);
    const face = steppedPath(x, y, w, h, r);
    c.shadowColor = o.filled ? rgba(ACC, 0.30) : 'rgba(28,30,38,0.14)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    if (o.filled) {
      c.fillStyle = o.hover ? mix(ACC, '#ffffff', 0.18) : ACC; c.fill(face);
      c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.strokeStyle = 'rgba(255,255,255,0.30)'; c.lineWidth = 1; c.stroke(face);
    } else {
      c.fillStyle = GLASS; c.fill(face);
      c.shadowBlur = 0; c.shadowOffsetY = 0;
      if (o.hover) { c.fillStyle = rgba(ACC, 0.16); c.fill(face); }
      c.strokeStyle = rgba(ACC, 0.60); c.lineWidth = 1.25; c.stroke(face);
    }
    c.font = CHIP_F; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = o.filled ? ON_ACCENT : TEXT;
    c.fillText(String(label ?? ''), x + w / 2, y + h / 2 + 0.5);
    c.restore();
  }

  R.glass = { ACC, HOT, MID, DEEP, EDGE, PEN_EDGE, GLASS, TEXT, DIM, CORAL, NOTE, MONO, rgba, stepped, steppedPath, chrome, textW, typed, wrapRows, ringPts, pen, chip, chipW, CHIP_H: 23 };
})();
