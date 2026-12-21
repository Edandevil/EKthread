# Orvix Design System (white theme)

The single source of truth for color, elevation, shape, type and motion across the app:
the tray panel, the setup guide (onboarding) and the desktop overlay widgets.

The token block is one architecture in three scopes, kept byte-for-byte in step on the same
values: `.frame` at the top of [`panel.css`](panel.css) (the panel window), `:root` in
[`onboarding.css`](../onboarding/onboarding.css) (the onboarding window, whose aliases the
panel's `.frame` mirrors) and `:root` in [`desktop.html`](../desktop.html) (the overlay
windows, where the widgets float). This document explains what each token means, when to
reach for it, and the rules that keep the UI consistent.

As of the React pilot the panel itself is a Vite + React (shadcn/ui) app in `../panel-app` — its tokens live in `panel-app/src/theme.css` (triplets + the same aliases) and its structure classes in `panel-app/src/layout.css` ported from the sheet below; this document stays the design-system source of truth.

The white theme covers **every** surface: the radial hub, task list, task detail (including the
Chat-to-edit column), Message, Learning, Doc/Note and Settings; the setup-guide steps and its
shared primitives (`.px` surfaces, `.btn`, `.field`, `.switch`, `.cap/.chord`, `.led`); and the
desktop widgets — research card, agents home, ask bar, speech bubbles and drawn cards. The only
dark chrome left is physical: the notch capsule (`.nc`, the window's one `.dark` scope) and the
game-mode scrim behind the canvas cards. The Orvix character itself (its teal LED look and pen)
is identity, not theme, and keeps its teal.

---

## 1. Color tokens — shadcn/ui architecture

The token system follows **shadcn/ui's variable convention** and is built in three layers, all in
one block per scope (`.frame` in `panel.css`, `:root` in `onboarding.css` and `desktop.html`):

**Layer 1 — shadcn/ui core** (HSL space-separated triplets, consumed as `hsl(var(--x))`):
`--background`, `--foreground`, `--card(-foreground)`, `--popover(-foreground)`, `--primary(-foreground)`
(the Orvix purple), `--secondary(-foreground)`, `--muted(-foreground)`, `--accent(-foreground)` (accent
tints), `--destructive(-foreground)`, `--border`, `--input`, `--ring`, `--radius` (px-based here:
12px, with `--radius-sm/md/lg/xl` derived the shadcn way). Any shadcn-style component pattern maps
straight onto these names.

**Layer 2 — Orvix extension** (same naming spirit, what shadcn's presets do for extras):
`--foreground-secondary` (the 3rd text level, completing `foreground`/`muted-foreground`),
`--border-strong`, `--success` / `--warning` / `--info` / `--live` (HSL triplets), the tone tint pairs
`--ok-soft/-line`, `--warn-soft/-line`, `--info-soft/-line`, `--danger-soft/-line` (full colors),
`--accent-line-tok`, `--accent-hi`, `--edge-hi` (the 1px top highlight white on cards, consumed as
`hsl(var(--edge-hi) / α)`), `--btn-dark`/`--btn-dark-hi` (the one near-black button style and its
hover), and the elevation scale `--shadow-card/-pop/-frame` + `--ring-halo` written as `hsl(… / α)`.

**Layer 3 — semantic aliases** (what existing rules consume; each computed from the
layers above, never re-declared): `--ink/-2/-3` → `foreground`/`foreground-secondary`/`muted-foreground`,
`--bg` → `background`, `--surface/-2/-3` → `card`/`muted`/`secondary`, `--line/-hi/-hot` →
`border`/`border-strong`/`primary`, `--accent-soft/-lo/-ink` → `accent`/`accent-foreground`/
`primary-foreground`, `--ok/-warn/-danger` → `success`/`warning`/`destructive` (**no `--info`
alias**: the name is taken by the `--info` triplet, so info ink is written `hsl(var(--info))`),
`--panel(-hi)` → `card`/`secondary`, `--btn-dark-ink` → `primary-foreground`,
`--accent-hi/-line` → lighter purple hover / purple soft border (full-color, like the tone tints).

| Legacy alias | shadcn home | Visual role |
| --- | --- | --- |
| `--ink` / `--ink-2` / `--ink-3` | `--foreground` / `--foreground-secondary` / `--muted-foreground` | primary / secondary / muted text |
| `--bg` | `--background` | frame paper background `#f5f6fa` |
| `--surface` / `--surface-2` / `--surface-3` | `--card` / `--muted` / `--secondary` | cards / inset wells / softest wells |
| `--line` / `--line-hi` / `--line-hot` | `--border` / `--border-strong` / `--primary` | resting / hover / accent borders |
| `--accent` (soft) / `--accent-ink` / `--accent-hi` | `--accent` / `--primary-foreground` / `hsl(252 84% 71%)` | selected & hover fills (purple tint) / text on purple / purple hover |
| `--primary` | — (is the core) | buttons, active states, progress, links `#6d5ce6` |
| `--ok/-warn/-danger` | `--success/-warning/-destructive` | status text & filled badges (`--info` ink = `hsl(var(--info))`) |
| `--*-soft / --*-line` | Orvix extension | tone pill background / border |
| `--live` | Orvix extension | the running/live badge teal |
| `--btn-dark(-ink)` | Orvix extension | the near-black Pause / Send buttons |

The desktop scope adds two floating-surface tweaks, documented on `:root` in `desktop.html`:
`--panel` is `hsl(var(--card) / 0.95)` (translucent white for cards that hover over the user's
screen) and `--hover` is `hsl(var(--muted) / 0.8)`; `--shadow-*` run slightly stronger there for
the same reason. Onboarding's `:root` additionally carries the font stacks (`--sans/--display/
--mono`) and `--ease`, which every scope copies.

### Rules

1. **New components use the shadcn names** (`--primary`, `--muted`, `--card`, `--border`, `--ring`,
   `--radius-md`…) — the aliases exist only so the existing stylesheet keeps working; prefer the core
   in anything you add.
2. **One accent.** Purple (`--primary`) carries selection, focus and progress. Teal (`--info`) is only
   informational; `--live` is only the running badge. Don't mix them as general accents.
3. **Text sits on the right surface.** `--foreground*` on `--card`/`--background`; `--primary-foreground`
   (white) on `--primary`/`--destructive` fills; `--accent-foreground` as purple text on `--accent` fills.
4. **Tones come in threes.** Every status tone has ink, soft background and line border — use all three
   together (pill: soft bg + line border + ink text).
5. **Never hardcode a color in a new rule if a token exists.**

## 2. Elevation and shape

| Token | Value | Used for |
| --- | --- | --- |
| `--shadow-card` | `0 8px 22px rgba(28, 30, 38, .05)` | `.px` cards, task cards |
| `--shadow-pop` | `0 12px 30px rgba(28, 30, 38, .12)` | The `.tip` tooltip |
| `--shadow-frame` | `0 24px 60px rgba(28, 30, 38, .16)` | The panel window itself |
| `--ring-halo` | `0 0 0 2px hsl(var(--primary) / 0.28)` | Focus halos (e.g. the Ask bar) |
| `--r-card` / `--r-tile` | `13px` / `12px` | Cards / tiles & the clock face |
| `--r-btn` | `10px` | Buttons and inputs |
| `--r-pill` | `999px` | Badges, pills, the Ask bar |

Elevation on white is quiet: no colored glows, no dark drop shadows. Depth comes from hairlines
plus the soft `--shadow-card`. The only loud shadow is the frame's own.

## 3. Typography

Fonts inherit from onboarding.css: `--display` (headings), `--sans` (UI text), `--mono`
(`Martian Mono` — meta lines, ids, timings, inputs in the chat). Sizes:

| Scale | Value | Used for |
| --- | --- | --- |
| `--t-head` | `13.5px` | Page/section headings |
| `--t-body` | `12.5px` | Body text, list rows, buttons |
| `--t-small` | `11.5px` | Secondary text, pills, table cells |

Fixed pairings worth copying: card titles `700 12px var(--display)`; the timer `700 21px var(--mono)`
with `tabular-nums`; chat text `500 11.5px/1.5 var(--sans)`; caps labels `600 9.5–10px` uppercase
with `0.04–0.06em` tracking (`--ink-3`).

## 4. Spacing and motion

`--gut: 16px` (page gutter) · `--step: 10px` (inside a group) · `--group: 20px` (between groups).
Motion: open `--open: 240ms`, close `--shut: 150ms`, easing `var(--ease)`. `prefers-reduced-motion`
kills every animation (already handled at the bottom of the file).

## 5. Component inventory

**Building new UI: use shadcn/ui patterns with these tokens.** A new control should be one of the
familiar shapes — Button (primary/ghost/destructive), Card, Input, Select, Badge (the status pills),
Tabs, Dialog, Switch, Table — styled from Layer-1 tokens (`--primary`, `--card`, `--muted`,
`--border`, `--ring`, `--radius-md`) and marked up with the existing `el()` helper; no component
library is installed, the tokens and naming are what we adopt.

- **Frame** — the window: `--background` + faint purple radial veils, hairline border, `--shadow-frame`.
- **Header** — brand + version + actions; ghost buttons follow `.frame .btn.ghost` (slate fill,
  purple border on hover).
- **`.px` surfaces** — shared card primitive from onboarding.css; re-themed here (`--panel` white,
  `--shadow-card`, light inset highlight).
- **Buttons** — `ghost` (slate), `primary` (solid `--primary`, white text, hover/active by opacity
  `0.92/0.85`), `.text`/`.link`, and the dark `--btn-dark` pair used only by Pause and Chat Send.
- **Pills** — `.tpill.branch` (slate branch name) and `.tpill.status.<tone>` (soft bg + tone text).
- **Radial hub** — orb nodes use accent-tinted radial fills over white; the Ask bar is a white pill
  with `--line-hot` border and `--ring` focus.
- **Task cards** — 36px tone icon tile + meta (`--mono`) + title + pills; hover lifts with
  accent border. Tone = `amber | cyan | green | purple | red` mapped to the status tokens.
- **Task detail** — three columns: Review Progress (steps, `--accent-soft` selected), Chat to edit
  (middle), Timelogs + Rating table (right). Step states: done `--ok`, active `--accent`, locked
  48% opacity.
- **Chat to edit** — AI bubbles `--surface-2` + `--line` (left), user bubbles `--accent-soft` (right);
  caps name; `--mono` input; dark Send button. See `taskDetailView` in `panel.js`.
- **Rating table** — starred requirements use `--ok`; the active row gets `hsl(var(--accent))`.

**Desktop overlay widgets** (CSS lives as templates in the `showcase/orvix/*.js` modules, consuming
the `:root` tokens from `desktop.html`):

- **Research card** (`agent-panel.js` `.rp`) — Card pattern: translucent white surface, `--line-hot`
  border, `--shadow-frame`; markdown body from `--foreground/-2/-3`, tables/pre from `--muted`
  wells, code chips on `--accent-soft`; `.rp-x` is a ghost IconButton.
- **Agents home** (`agent-home.js` `.ah/.ahs`) — Card + list rows; `.ah-chip` is the Button pair
  (default = slate ghost, `.yes` = primary purple gradient); the armed Stop pill maps to
  `--destructive/--destructive-foreground`; failed status = `--danger`, "needs you" = `--warn`;
  the header dot is `--live`.
- **Ask bar** (`ask-bar.js` `.ab`) — Input pattern: white translucent pill, `--line-hot` border,
  `--primary` caret, `::selection` on `--accent-line`.
- **Research/step dots and waveform canvases** see the canvas section below.

**Onboarding** (`onboarding.css`) — the same patterns at source: `.px` cards, `.btn.primary` purple
gradient / `.btn.ghost` slate, `.field` white fill + `--ring-halo` focus, `.switch` purple when on,
`.cap/.chord` keycaps on `#f4f5fa`-family wells with `#dfe2ee` borders, `.prov` tiles with the
`.looktile`-style purple selected ring, `.quip` speech bubble on `--shadow-pop`, provider/progress
glow in purple alphas. The character's ambient pad and `--live` meters keep teal.

## 6. Theming notes — scopes, dark chrome, canvas

- **Scopes.** `.frame` (panel), `:root` (onboarding window) and `:root` (desktop overlay windows)
  each hold the same block; the panel's `.frame` keeps its own copy so the panel is unaffected by
  the shared file. Keep the three in step when values change (grep for `--primary:` across the
  three files).
- **The one dark scope** (`shadcn .dark`, by hand): the notch capsule `.nc` in `notch.js` and the
  game-mode scrim in `sidebar.js` are physical chrome — black glass glued to the screen's edge —
  so they keep dark alias values (white ink on black, the character's teal as their accent, light
  amber as `--warn`) and literal `#000` where the shape itself is the notch.
- **Canvas can't read `var()`** — its paint constants hold the tokens' light values and keep in
  step with them: `glass.js` (bubbles, thinking tag, task tags, step list: GLASS/TEXT/DIM = card/
  foreground/muted-ink, ACC/HOT = purple primary/hover, MID = success green, CORAL/NOTE =
  destructive/warning) and `ink.js` (drawn cards/diagrams/reminders: same GLASS/TEXT/DIM/EDGE, plus
  `INKHOT`, a darker teal for hovers that must read on paper), with `PEN_EDGE` = the pen's dark
  underlay so teal strokes read on cards and over the user's windows. If a token value changes,
  update those constants in the same change. SVG built in JS reads the token directly instead:
  `hubOrbit()` in `panel.js` composes its purple from `getComputedStyle(.frame).getPropertyValue('--primary')`.
  The same limit applies to inline SVG data-URIs (the select chevron's `#8b8fa0` stroke is the one
  such literal of its kind — it equals `--muted-foreground`).
- **Character identity stays teal.** The creature's LED palettes (`12-sidekick.js`, `minis.js`,
  `orvix.js`, `core.js`, `people.js`, `10-dither.js`), the pen marks and ink.js's `TONES` map are
  art, not theme. Teal on white still appears as `--live`/`--info` semantics only.

## 7. Responsive behavior

The panel runs at three widths — the compact tray (≈560px), detail (≈980px) and full (1920px) —
plus whatever a browser gives it. The rules above hold at all of them:

- **Hub**: the cluster has fixed geometry, so `.pane.is-orbit` contains itself (`container-type`),
  caps at `max-width: 1000px`, centers, and the whole stage scales with
  `scale(clamp(0.72, 100cqw / 560px, 1.12))` (1.3 in full mode). The hub block also caps vertically
  (`max-height: min(600px, 100%)`, centered) so wide windows get breathing room, not a stretched void.
- **The hub SVG must be created with `createElementNS`** (see `hubOrbit()` in panel.js): an
  HTML-namespace `<svg>` parses its innerHTML as HTML, where stroke/fill attributes do nothing and
  the rings/spokes silently never render. It is sized to its natural 528×384 box, centered, so rings
  line up with the orbs (which position in raw px) at every width.
- **Ask bar**: capped at `min(680px, 100%)` and centered — never the full frame width.
- **Tooltips on hub nodes** center under the orb (`.tip.on-hub`, max-width 230px) so they don't
  sprawl across the cluster; other tooltips keep left-edge alignment.
- **Hairlines on white**: the hub's rings/spokes/glow need ~45–50% purple alpha to read on `--bg`;
  the dark theme's 16–22% values were tuned for dark glass and vanish on paper.

## 8. Adding a component (checklist)

1. Colors: use tokens only (§1). New recurring color? Add a token row first, then a `design.md` line.
2. Elevation: `var(--shadow-card)`; popovers `--shadow-pop`; radius per §2.
3. Text: sizes from §3; caps labels only for card captions.
4. Statuses: pick a tone triple and use all three parts.
5. Dark button? Only Pause/Send-style confirmations; prefer ghost.
6. Verify in both compact and full-size windows, and with an Arabic/RTL string if the component
   shows user text (RTL font stack: `"Orvix Arabic RTL"`). If it renders SVG, build it with
   `createElementNS` (see §7).

---
Owner: `showcase/panel/panel.css` (tokens at the top of the file), with `showcase/onboarding/onboarding.css`
and `showcase/desktop.html` holding the same block. Last reviewed 2026-12-21.
