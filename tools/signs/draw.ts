/**
 * Canvas toolbox for sign painting: type setting from true ink bounds, painterly effects, surfaces, ornaments, icons.
 * Runs in headless Chrome (see build.ts). All sizes are pixels of the sprite being painted.
 */
import type { FontDef } from './fonts.ts';

export type G = CanvasRenderingContext2D;
export type Rand = () => number;
export type Paint = string | CanvasGradient | CanvasPattern;

export function canvas(w: number, h: number): G {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c.getContext('2d', { willReadFrequently: true })!;
}
export const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))]!;
export const range = (r: Rand, a: number, b: number) => a + (b - a) * r();
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ---- colour ----------------------------------------------------------------------------------------------------------
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return hex.length === 4 ? [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export const hex = (c: readonly number[]) => `#${c.slice(0, 3).map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i]! - v) * t)); };
/** Positive lightens towards white, negative darkens towards black. */
export const tone = (c: string, t: number) => (t >= 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t));
export const alpha = (c: string, a: number) => { const p = rgb(c); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; };
export const luma = (c: string) => { const [r, g, b] = rgb(c).map((v) => (v / 255) ** 2.2) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// ---- fonts -------------------------------------------------------------------------------------------------------------
const cover = new Map<string, (cp: number) => boolean>();

function readCmap(buf: ArrayBuffer): (cp: number) => boolean {
  const d = new DataView(buf), n = d.getUint16(4);
  let at = 0;
  for (let i = 0; i < n; i++) { const o = 12 + i * 16; if (d.getUint32(o) === 0x636d6170) at = d.getUint32(o + 8); }
  let f4 = 0, f12 = 0;
  for (let i = 0, m = d.getUint16(at + 2); i < m; i++) {
    const o = at + d.getUint32(at + 4 + i * 8 + 4), f = d.getUint16(o);
    if (f === 12) f12 = o; else if (f === 4) f4 = o;
  }
  if (f12) {
    const g = d.getUint32(f12 + 12), lo: number[] = [], hi: number[] = [];
    for (let i = 0; i < g; i++) { lo.push(d.getUint32(f12 + 16 + i * 12)); hi.push(d.getUint32(f12 + 20 + i * 12)); }
    return (cp) => { let a = 0, b = g - 1; while (a <= b) { const m = (a + b) >> 1; if (cp < lo[m]!) b = m - 1; else if (cp > hi[m]!) a = m + 1; else return true; } return false; };
  }
  const seg = d.getUint16(f4 + 6) / 2, E = f4 + 14, S = E + seg * 2 + 2, D = S + seg * 2, R = D + seg * 2;
  return (cp) => {
    if (cp > 0xffff) return false;
    for (let i = 0; i < seg; i++) {
      if (cp > d.getUint16(E + i * 2)) continue;
      const s = d.getUint16(S + i * 2); if (cp < s) return false;
      const ro = d.getUint16(R + i * 2), dl = d.getInt16(D + i * 2);
      const gid = ro ? d.getUint16(R + i * 2 + ro + (cp - s) * 2) : (cp + dl) & 0xffff;
      return gid !== 0;
    }
    return false;
  };
}
export async function loadFonts(list: FontDef[], url: (f: FontDef) => string): Promise<void> {
  await Promise.all(list.map(async (f) => {
    const buf = await (await fetch(url(f))).arrayBuffer();
    cover.set(f.key, readCmap(buf));
    const face = new FontFace(f.key, buf, { weight: f.weight, ...(f.stretch ? { stretch: f.stretch } : {}) });
    await face.load(); document.fonts.add(face);
  }));
  await document.fonts.ready;
}
/** True when the font really has every glyph, so no sign ever shows a fallback face or a box. */
export function covers(font: string, text: string): boolean {
  const has = cover.get(font);
  if (!has) throw new Error(`font ${font} is not loaded`);
  for (const ch of text) { const cp = ch.codePointAt(0)!; if (cp > 32 && cp !== 0xa0 && !has(cp)) return false; }
  return true;
}

// ---- type --------------------------------------------------------------------------------------------------------------
export interface Face {
  /** Font key. */ f: string;
  w?: number; st?: CanvasFontStretch;
  /** Tracking in em. */ ls?: number;
  up?: boolean;
  /** Joined script: never track, never set in capitals. */ script?: boolean;
  /** Slanted by the browser: none of the families has a true italic. */ it?: boolean;
}
export interface Run { t: string; face: Face; size: number; /** horizontal condensing */ sx: number; /** left edge of the ink */ x: number; /** baseline */ y: number; w: number; a: number; d: number; l: number; cap: number }

const probe = canvas(8, 8), inkCache = new Map<string, { l: number; r: number; a: number; d: number; cap: number }>();
export function setFont(g: G, f: Face, size: number): void {
  g.font = `${f.it ? 'italic ' : ''}${f.w ?? 400} ${size}px ${f.f}`;
  g.fontStretch = f.st ?? 'normal'; g.fontKerning = 'normal'; g.textRendering = 'geometricPrecision';
  g.letterSpacing = `${(f.ls ?? 0) * size}px`;
}
/** Ink extents for one pixel of font size. */
export function inkOf(t: string, f: Face) {
  const k = `${f.f}|${f.w}|${f.st}|${f.ls}|${f.it}|${t}`;
  let v = inkCache.get(k);
  if (!v) {
    const S = 200; setFont(probe, f, S);
    const m = probe.measureText(t), H = probe.measureText('H');
    inkCache.set(k, (v = { l: m.actualBoundingBoxLeft / S, r: m.actualBoundingBoxRight / S, a: m.actualBoundingBoxAscent / S, d: m.actualBoundingBoxDescent / S, cap: H.actualBoundingBoxAscent / S }));
  }
  return v;
}
const isCaps = (s: string) => !/[a-zß-öø-ÿ\u1ea1-\u1ef9]/.test(s);
export const setCase = (t: string, f: Face) => (f.up ? t.toUpperCase() : t);

/** Largest setting of `t` that fits w × h (h = cap height for capitals, ink height otherwise), condensing slightly before shrinking. */
export function fit(t: string, face: Face, w: number, h: number, minSx = 0.86): Run {
  const s = setCase(t, face), k = inkOf(s, face), caps = isCaps(s);
  const tall = caps ? Math.max(k.cap, (k.a + k.d) * 0.84) : Math.max(k.a + k.d * 0.8, k.cap);
  let size = h / Math.max(tall, 0.05), sx = 1;
  const need = w / Math.max(1e-6, (k.l + k.r) * size);
  if (need < 1) { if (need >= minSx) sx = need; else { sx = minSx; size *= need / minSx; } }
  return { t: s, face, size, sx, x: 0, y: 0, w: (k.l + k.r) * size * sx, a: k.a * size, d: k.d * size, l: k.l * size * sx, cap: k.cap * size };
}
export function resize(r: Run, size: number): Run {
  const q = size / r.size;
  return { ...r, size, w: r.w * q, a: r.a * q, d: r.d * q, l: r.l * q, cap: r.cap * q };
}
/** Track out a run so its ink is `w` wide (at most `max` em). */
export function trackTo(r: Run, w: number, max = 0.42): Run {
  const n = [...r.t].length - 1;
  if (n < 1 || r.face.script || w <= r.w) return r;
  const ls = Math.min(max, (r.face.ls ?? 0) + (w - r.w) / (n * r.size * r.sx));
  const f = { ...r.face, ls }, k = inkOf(r.t, f);
  return { ...r, face: f, w: (k.l + k.r) * r.size * r.sx, l: k.l * r.size * r.sx };
}
/** Centre a run optically on (cx, cy). align -1 = cx is the left edge, 1 = the right edge. */
export function at(r: Run, cx: number, cy: number, align: -1 | 0 | 1 = 0): Run {
  const x = align < 0 ? cx : align > 0 ? cx - r.w : cx - r.w / 2;
  const y = isCaps(r.t) ? cy + r.cap / 2 + clamp((r.a - r.cap) * 0.35 - r.d * 0.25, -r.cap * 0.08, r.cap * 0.1) : cy + (r.a - r.d * 0.62) / 2;
  return { ...r, x, y };
}

export interface Fx {
  fill: Paint | ((r: Run, g: G) => Paint);
  /** Outlines, widest first; w is a fraction of the font size. */ lines?: { c: Paint; w: number }[];
  /** Solid block shade in pixels. */ shade?: { c: Paint; dx: number; dy: number };
  soft?: { c: string; blur: number; dx?: number; dy?: number };
  /** Engraved line inside the strokes: c, gap from the edge and width as fractions of size. */ inline?: { c: Paint; gap: number; w: number };
}
export function put(g: G, r: Run, fx: Fx): void {
  g.save();
  setFont(g, r.face, r.size); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineCap = 'round';
  const base = () => { g.translate(r.x + r.l, r.y); g.scale(r.sx, 1); };
  const at = (dx: number, dy: number, f: () => void) => { g.save(); g.translate(dx, dy); base(); f(); g.restore(); };
  const widest = Math.max(0, ...(fx.lines ?? []).map((l) => l.w)) * r.size * 2;
  if (fx.soft) {
    g.save(); g.shadowColor = fx.soft.c; g.shadowBlur = fx.soft.blur; g.shadowOffsetX = (fx.soft.dx ?? 0) + 20000; g.shadowOffsetY = fx.soft.dy ?? 0;
    at(-20000, 0, () => { g.fillStyle = '#000'; g.fillText(r.t, 0, 0); if (widest) { g.lineWidth = widest; g.strokeStyle = '#000'; g.strokeText(r.t, 0, 0); } }); g.restore();
  }
  if (fx.shade) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(fx.shade.dx), Math.abs(fx.shade.dy)) * 1.5));
    g.fillStyle = fx.shade.c; g.strokeStyle = fx.shade.c; g.lineWidth = widest;
    for (let i = n; i >= 1; i--) at((fx.shade.dx * i) / n, (fx.shade.dy * i) / n, () => { if (widest) g.strokeText(r.t, 0, 0); g.fillText(r.t, 0, 0); });
  }
  for (const l of fx.lines ?? []) { g.strokeStyle = l.c; g.lineWidth = l.w * r.size * 2; at(0, 0, () => g.strokeText(r.t, 0, 0)); }
  g.fillStyle = typeof fx.fill === 'function' ? fx.fill(r, g) : fx.fill;
  at(0, 0, () => {
    // gradients are given in sprite space, so undo the local transform for the fill
    g.fillText(r.t, 0, 0);
  });
  if (fx.inline) {
    const pad = 4, W = r.w + pad * 2, H = r.a + r.d + pad * 2, o = canvas(W, H);
    const local: Run = { ...r, x: pad, y: r.a + pad };
    const carve = (inset: number) => { o.save(); setFont(o, r.face, r.size); o.lineJoin = 'round'; o.translate(local.x + r.l, local.y); o.scale(r.sx, 1); o.lineWidth = inset * 2; o.globalCompositeOperation = 'destination-out'; o.strokeText(r.t, 0, 0); o.restore(); };
    o.fillStyle = fx.inline.c; o.save(); setFont(o, r.face, r.size); o.translate(local.x + r.l, local.y); o.scale(r.sx, 1); o.fillText(r.t, 0, 0); o.restore();
    carve(fx.inline.gap * r.size);
    const q = canvas(W, H); q.fillStyle = '#000'; q.save(); setFont(q, r.face, r.size); q.translate(local.x + r.l, local.y); q.scale(r.sx, 1); q.fillText(r.t, 0, 0);
    q.globalCompositeOperation = 'destination-out'; q.lineJoin = 'round'; q.lineWidth = (fx.inline.gap + fx.inline.w) * r.size * 2; q.strokeText(r.t, 0, 0); q.restore();
    o.globalCompositeOperation = 'destination-out'; o.drawImage(q.canvas, 0, 0);
    g.drawImage(o.canvas, r.x - pad, r.y - r.a - pad);
  }
  g.restore();
}
/** Vertical gradient spanning the capital height of a run, in the run's own space (the fill is drawn under its transform). */
export const vgrad = (stops: [number, string][]) => (r: Run, g: G): Paint => {
  const q = g.createLinearGradient(0, -Math.max(r.cap, r.a * 0.8), 0, r.d * 0.4);
  for (const [t, c] of stops) q.addColorStop(t, c);
  return q;
};

/** Letters along a circle. `mid` = angle of the text centre (radians, 0 = right, -PI/2 = top). */
export function arcText(g: G, t: string, face: Face, size: number, cx: number, cy: number, R: number, mid: number, under: boolean, fill: Paint): void {
  const s = setCase(t, face);
  g.save(); setFont(g, face, size); g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const adv = (n: number) => g.measureText(s.slice(0, n)).width, chars = [...s], total = adv(s.length) - (face.ls ?? 0) * size;
  let n = 0;
  for (const ch of chars) {
    const a0 = adv(n); n += ch.length; const c = (a0 + adv(n) - (face.ls ?? 0) * size) / 2 - total / 2, a = mid + ((under ? -1 : 1) * c) / R;
    g.save(); g.translate(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.rotate(under ? a - Math.PI / 2 : a + Math.PI / 2); g.letterSpacing = '0px'; g.fillText(ch, 0, 0); g.restore();
  }
  g.restore();
}
export function arcFit(t: string, face: Face, R: number, maxAngle: number, size: number): number {
  const k = inkOf(setCase(t, face), face), len = (k.l + k.r) * size;
  return len > R * maxAngle ? (size * R * maxAngle) / len : size;
}

// ---- arranging lines -------------------------------------------------------------------------------------------------------
export interface LockSpec { main: string; lead?: string; sub?: string; mf: Face; sf: Face; minSx?: number; /** force an arrangement */ mode?: 'line' | 'under' | 'stack' | 'side'; align?: -1 | 0; /** share of the height given to the small line */ subH?: number; minPx?: number }
export interface Lock { main: Run[]; small: Run[]; rules: [number, number, number, number][]; mode: string; size: number; box: [number, number, number, number] }

/** Best two-line break: the one whose longer line is shortest. */
export function breakLines(t: string, f: Face): [string, string] | null {
  const w = t.split(' ');
  if (w.length < 2) return null;
  let best: [string, string] | null = null, bw = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    const wa = inkOf(setCase(a, f), f), wb = inkOf(setCase(b, f), f), m = Math.max(wa.l + wa.r, wb.l + wb.r) * (/^(&|and|of|the|on|de|du|la|'n'|\+)$/i.test(w[i - 1]!) ? 1.12 : 1);
    if (m < bw) { bw = m; best = [a, b]; }
  }
  return best;
}

export function lockup(s: LockSpec, X: number, Y: number, W: number, H: number): Lock {
  const minSx = s.minSx ?? 0.84, minPx = s.minPx ?? 8, al = s.align ?? 0, ax = al < 0 ? X : X + W / 2, sf = s.sf;
  const out: Lock[] = [];
  const small = (t: string, w: number, h: number) => fit(t, sf, w, sf.script ? h * 1.4 : h, 0.8); // scripts have small lower-case letters
  const leadGap = 0.3;
  const withLead = (w: number, h: number, t: string): { r: Run; l?: Run; tot: number } => {
    if (!s.lead) { const r = fit(t, s.mf, w, h, minSx); return { r, tot: r.w }; }
    let r = fit(t, s.mf, w, h, minSx), l = small(s.lead, w, Math.max(minPx, h * 0.27));
    const gap = r.cap * leadGap, tot = r.w + l.w + gap;
    if (tot > w) r = fit(t, s.mf, w - l.w - gap, h, minSx);
    return { r, l, tot: r.w + l.w + r.cap * leadGap };
  };
  const row = (o: Lock, t: string, cy: number, h: number, lead: boolean) => {
    const p = lead ? withLead(W, h, t) : (() => { const r = fit(t, s.mf, W, h, minSx); return { r, l: undefined, tot: r.w }; })();
    const x0 = al < 0 ? ax : ax - p.tot / 2;
    let r = at(p.r, x0 + p.tot - p.r.w, cy, -1);
    if (r.y - r.a < Y - H * 0.04) r = { ...r, y: Y - H * 0.04 + r.a };
    if (r.y + r.d > Y + H * 1.04) r = { ...r, y: Y + H * 1.04 - r.d };
    o.main.push(r);
    if (p.l) o.small.push(at(p.l, x0, r.y - r.cap * 0.62, -1));
    return p.tot;
  };
  const blank = (mode: string): Lock => ({ main: [], small: [], rules: [], mode, size: 0, box: [X, Y, W, H] });
  const subFits = !!s.sub;

  { // one line, nothing else
    const o = blank('line'); row(o, s.main, Y + H / 2, H * (s.sub ? 0.8 : 0.86), true);
    o.size = o.main[0]!.size * (s.sub ? 0.62 : 1); out.push(o);
  }
  if (subFits) { // small line below
    const o = blank('under'), hs = Math.max(minPx, H * (s.subH ?? 0.17)), hm = H - hs - H * (s.mf.script ? 0.13 : 0.17);
    if (hm > hs * 1.6) {
      const tot = row(o, s.main, Y + hm / 2, hm, true), m = o.main[0]!, script = !!s.mf.script;
      let r = small(s.sub!, W, hs);
      const wide = clamp(tot * (script ? 0.62 : 1), 0, W);
      if (r.w < wide && r.w > wide * 0.52) r = trackTo(r, wide, script ? 0.3 : 0.5);
      const cy = Math.min(Y + H - hs / 2, Math.max(m.y + (script ? m.d * 0.75 : m.d * 0.9) + H * 0.1 + hs / 2, Y + H - hs * 0.9)), rr = at(r, al < 0 ? ax : ax, cy, al);
      o.small.push(rr);
      if (al === 0 && r.w < wide * 0.62) { const g = hs * 1.1, len = (wide - r.w) / 2 - g; if (len > hs) o.rules.push([ax - r.w / 2 - g - len, cy, ax - r.w / 2 - g, cy], [ax + r.w / 2 + g, cy, ax + r.w / 2 + g + len, cy]); }
      o.size = m.size; out.push(o);
    }
  }
  const br = breakLines(s.main, s.mf);
  if (br) {
    const o = blank('stack'), hs = s.sub ? Math.max(minPx, H * 0.13) : 0, room = H - (hs ? hs + H * 0.09 : 0), h1 = room * 0.44;
    row(o, br[0], Y + h1 / 2, h1, false); row(o, br[1], Y + room - h1 / 2, h1, false);
    // equal sizes read as one name
    const sz = Math.min(o.main[0]!.size, o.main[1]!.size);
    o.main = o.main.map((r, i) => at(resize(r, sz), ax, i ? Y + room - h1 / 2 : Y + h1 / 2, al));
    if (s.lead && al === 0) { const l = small(s.lead, W, Math.max(minPx * 0.9, h1 * 0.3)), m = o.main[0]!; if (m.x - l.w * 1.4 > X) o.small.push(at(l, m.x - l.w * 0.35, m.y - m.cap * 0.55, 1)); }
    if (hs) { const r = at(small(s.sub!, W, hs), ax, Y + H - hs / 2, al); o.small.push(r); }
    o.size = sz * 1.02; out.push(o);
  }
  if (subFits && W / H > 5.2) { // name left, two small lines right of a rule
    const o = blank('side'), parts = (breakLines(s.sub!, sf) ?? [s.sub!]).map((t) => t.replace(/^[\s·•|]+|[\s·•|]+$/g, '')), hs = Math.max(minPx, H * (parts.length > 1 ? 0.24 : 0.3)), runs = parts.map((t) => small(t, W * 0.36, hs)), ws = Math.max(...runs.map((r) => r.w)), gap = H * 0.42;
    const m = withLead(W - ws - gap * 2, H * 0.82, s.main), tot = m.tot + ws + gap * 2, x0 = al < 0 ? X : X + (W - tot) / 2;
    const r = at(m.r, x0 + m.tot - m.r.w, Y + H / 2, -1); o.main.push(r);
    if (m.l) o.small.push(at(m.l, x0, r.y - r.cap * 0.62, -1));
    runs.forEach((q, i) => o.small.push(at(q, x0 + m.tot + gap * 2, Y + H / 2 + (runs.length > 1 ? (i ? 1 : -1) * hs * 0.78 : 0), -1)));
    o.rules.push([x0 + m.tot + gap, Y + H * 0.14, x0 + m.tot + gap, Y + H * 0.86]);
    o.size = r.size * 0.9; out.push(o);
  }
  if (s.mode) { const f = out.find((o) => o.mode === s.mode); if (f) return done(f); }
  return done(out.reduce((a, b) => (b.size > a.size ? b : a)));

  function done(o: Lock): Lock {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const r of [...o.main, ...o.small]) { x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x + r.w); y0 = Math.min(y0, r.y - r.a); y1 = Math.max(y1, r.y + r.d); }
    for (const [a, b, c, d] of o.rules) { x0 = Math.min(x0, a); x1 = Math.max(x1, c); y0 = Math.min(y0, b); y1 = Math.max(y1, d); }
    o.box = [x0, y0, x1 - x0, y1 - y0];
    return o;
  }
}
/** Shift every element of a lockup. */
export function moveLock(l: Lock, dx: number, dy: number): Lock {
  const m = (r: Run): Run => ({ ...r, x: r.x + dx, y: r.y + dy });
  return { ...l, main: l.main.map(m), small: l.small.map(m), rules: l.rules.map(([a, b, c, d]) => [a + dx, b + dy, c + dx, d + dy]), box: [l.box[0] + dx, l.box[1] + dy, l.box[2], l.box[3]] };
}

// ---- noise and wear ----------------------------------------------------------------------------------------------------------
function noiseTile(size: number, cells: [number, number, number][], seed: number, map: (v: number) => number): HTMLCanvasElement {
  let a = seed | 0; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sum = new Float32Array(size * size);
  for (const [cx, cy, amp] of cells) {
    const L = new Float32Array(cx * cy).map(() => rnd()), s = (x: number) => x * x * (3 - 2 * x);
    for (let y = 0; y < size; y++) {
      const v = (y / size) * cy, j = Math.floor(v), fy = s(v - j);
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cx, i = Math.floor(u), fx = s(u - i), i1 = (i + 1) % cx, j1 = (j + 1) % cy;
        sum[y * size + x]! += amp * ((L[j * cx + i]! * (1 - fx) + L[j * cx + i1]! * fx) * (1 - fy) + (L[j1 * cx + i]! * (1 - fx) + L[j1 * cx + i1]! * fx) * fy);
      }
    }
  }
  const tot = cells.reduce((q, c) => q + c[2], 0), g = canvas(size, size), im = g.createImageData(size, size);
  for (let i = 0; i < sum.length; i++) { const v = clamp(map(sum[i]! / tot), 0, 1); im.data[i * 4 + 3] = v * 255; }
  g.putImageData(im, 0, 0);
  return g.canvas;
}
let tiles: { grain: HTMLCanvasElement; blotch: HTMLCanvasElement; streak: HTMLCanvasElement; wood: HTMLCanvasElement; chalk: HTMLCanvasElement; brush: HTMLCanvasElement } | null = null;
const T = () => (tiles ??= {
  grain: noiseTile(256, [[128, 128, 1], [64, 64, 0.5]], 11, (v) => v),
  blotch: noiseTile(512, [[5, 5, 1], [11, 11, 0.6], [27, 27, 0.35], [64, 64, 0.2]], 23, (v) => (v - 0.36) * 2.6),
  streak: noiseTile(512, [[64, 3, 1], [128, 5, 0.7], [200, 8, 0.4]], 37, (v) => (v - 0.5) * 3.2),
  wood: noiseTile(512, [[3, 96, 1], [6, 190, 0.8], [14, 256, 0.45]], 41, (v) => (v - 0.33) * 2.4),
  chalk: noiseTile(512, [[7, 9, 1], [19, 23, 0.7], [90, 110, 0.5], [256, 256, 0.6]], 53, (v) => (v - 0.42) * 2.2),
  brush: noiseTile(512, [[4, 256, 1], [9, 512, 0.7]], 67, (v) => (v - 0.4) * 2.2),
});
/** Paint an alpha noise tile in a colour. */
export function noise(g: G, kind: keyof ReturnType<typeof T>, c: string, a: number, x: number, y: number, w: number, h: number, scale: number, r: Rand, op: GlobalCompositeOperation = 'source-over'): void {
  const tile = T()[kind], ox = r() * tile.width, oy = r() * tile.height;
  const o = canvas(w, h), p = o.createPattern(tile, 'repeat')!;
  p.setTransform(new DOMMatrix([scale, 0, 0, scale, -ox * scale, -oy * scale]));
  o.fillStyle = p; o.fillRect(0, 0, w, h); o.globalCompositeOperation = 'source-in'; o.fillStyle = c; o.fillRect(0, 0, w, h);
  g.save(); g.globalAlpha = a; g.globalCompositeOperation = op; g.drawImage(o.canvas, x, y); g.restore();
}
/** Weathering of an outdoor face: sun fade, runs of dirt under the top edge, grime at the bottom, chips. m = px per metre. */
export function age(g: G, w: number, h: number, m: number, amt: number, r: Rand): void {
  if (amt <= 0) return;
  noise(g, 'blotch', '#ffffff', 0.1 * amt, 0, 0, w, h, m / 90, r, 'soft-light');
  noise(g, 'blotch', '#2a2118', 0.12 * amt, 0, 0, w, h, m / 60, r, 'multiply');
  noise(g, 'streak', '#241c14', 0.075 * amt, 0, 0, w, h, m / 210, r, 'multiply');
  const e = g.createLinearGradient(0, 0, 0, h);
  e.addColorStop(0, `rgba(20,16,12,${0.2 * amt})`); e.addColorStop(0.1, 'rgba(20,16,12,0)'); e.addColorStop(0.86, 'rgba(20,16,12,0)'); e.addColorStop(1, `rgba(26,20,14,${0.26 * amt})`);
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = e; g.fillRect(0, 0, w, h); g.restore();
}
export function screws(g: G, w: number, h: number, m: number, inset: number, n = 2): void {
  const R = Math.max(1.2, 0.011 * m);
  for (let i = 0; i < n; i++) for (const y of [inset, h - inset]) {
    const x = inset + ((w - 2 * inset) * i) / Math.max(1, n - 1);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x + 0.5, y + 0.8, R * 1.15, 0, 7); g.fill();
    g.fillStyle = '#a9a7a0'; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
  }
}

// ---- surfaces -------------------------------------------------------------------------------------------------------------------
export function panel(g: G, w: number, h: number, c: string, m: number, r: Rand, rough = 1): void {
  const q = g.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, tone(c, 0.05)); q.addColorStop(0.5, c); q.addColorStop(1, tone(c, -0.07));
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  noise(g, 'grain', '#000000', 0.05 * rough, 0, 0, w, h, Math.max(0.5, m / 140), r); noise(g, 'grain', '#ffffff', 0.04 * rough, 0, 0, w, h, Math.max(0.5, m / 140), r);
}
export function wood(g: G, w: number, h: number, c: string, m: number, r: Rand, plank = 0): void {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  const n = plank ? Math.max(1, Math.round(h / (plank * m))) : 1, ph = h / n;
  for (let i = 0; i < n; i++) {
    g.save(); g.beginPath(); g.rect(0, i * ph, w, ph); g.clip();
    g.fillStyle = r() > 0.5 ? `rgba(0,0,0,${r() * 0.14})` : `rgba(255,235,205,${r() * 0.09})`; g.fillRect(0, i * ph, w, ph);
    noise(g, 'wood', tone(c, -0.62), 0.34, 0, i * ph, w, ph, m / 150, r); noise(g, 'wood', tone(c, 0.45), 0.13, 0, i * ph, w, ph, m / 230, r);
    g.restore();
    if (i) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, i * ph - 0.7, w, Math.max(1.2, 0.008 * m)); g.fillStyle = 'rgba(255,240,220,.12)'; g.fillRect(0, i * ph + Math.max(1.2, 0.008 * m) - 0.7, w, 1); }
  }
}
export function brushed(g: G, w: number, h: number, c: string, m: number, r: Rand): void {
  const q = g.createLinearGradient(0, 0, w, h * 0.7);
  [0, 0.3, 0.55, 0.8, 1].forEach((t, i) => q.addColorStop(t, tone(c, [0.1, -0.1, 0.16, -0.06, 0.08][i]!)));
  g.fillStyle = q; g.fillRect(0, 0, w, h);
  noise(g, 'brush', '#000000', 0.16, 0, 0, w, h, m / 200, r); noise(g, 'brush', '#ffffff', 0.2, 0, 0, w, h, m / 200, r);
}
/** Backlit acrylic face: tubes behind give soft bands, light falls off towards the frame. */
export function acrylic(g: G, w: number, h: number, c: string, m: number, r: Rand, old = 0): void {
  g.fillStyle = old > 0.4 ? mix(c, '#e8d9a8', 0.12 * old) : c; g.fillRect(0, 0, w, h);
  const n = Math.max(1, Math.round(h / (0.32 * m))), rib = (0.12 * Math.min(1, luma(c) / 0.16)).toFixed(3); // the tubes behind show as soft bands; no light comes through a dark sheet
  for (let i = 0; i < n; i++) {
    const y = ((i + 0.5) / n) * h, q = g.createLinearGradient(0, y - h / n / 2, 0, y + h / n / 2);
    q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${rib})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, y - h / n / 2, w, h / n);
  }
  const e = 0.07 * m;
  for (const [x0, y0, x1, y1] of [[0, 0, 0, e], [0, h, 0, h - e], [0, 0, e, 0], [w, 0, w - e, 0]] as const) {
    const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(30,20,10,.22)'); q.addColorStop(1, 'rgba(30,20,10,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  }
  if (w > 2.9 * m) { const k = Math.round(w / (2.4 * m)); for (let i = 1; i < k; i++) { g.fillStyle = 'rgba(40,40,45,.2)'; g.fillRect((w * i) / k - 0.5, 0, 1.1, h); } }
  if (old > 0) age(g, w, h, m, old * 0.7, r);
}
export function slate(g: G, w: number, h: number, c: string, m: number, r: Rand): void {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  noise(g, 'chalk', '#ffffff', 0.13, 0, 0, w, h, m / 60, r); noise(g, 'chalk', '#ffffff', 0.07, 0, 0, w, h, m / 24, r); noise(g, 'blotch', '#000000', 0.3, 0, 0, w, h, m / 70, r);
}

// ---- shapes ------------------------------------------------------------------------------------------------------------------------
export function rr(g: G, x: number, y: number, w: number, h: number, rad: number): void { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(rad, w / 2, h / 2))); }
/** Rectangle with concave "ticket" corners. */
export function ticket(g: G, x: number, y: number, w: number, h: number, c: number): void {
  g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.arc(x + w, y, c, Math.PI, Math.PI / 2, true); g.lineTo(x + w, y + h - c); g.arc(x + w, y + h, c, -Math.PI / 2, Math.PI, true);
  g.lineTo(x + c, y + h); g.arc(x, y + h, c, 0, -Math.PI / 2, true); g.lineTo(x, y + c); g.arc(x, y, c, Math.PI / 2, 0, true); g.closePath();
}
/** Rectangle with stepped corners. */
export function notched(g: G, x: number, y: number, w: number, h: number, c: number): void {
  g.beginPath(); const p = [[x + c, y], [x + w - c, y], [x + w - c, y + c], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h - c], [x + w - c, y + h], [x + c, y + h], [x + c, y + h - c], [x, y + h - c], [x, y + c], [x + c, y + c]];
  p.forEach(([a, b], i) => (i ? g.lineTo(a!, b!) : g.moveTo(a!, b!))); g.closePath();
}
export type BorderKind = 'none' | 'pin' | 'double' | 'ticket' | 'notch' | 'band' | 'round';
export function border(g: G, w: number, h: number, m: number, kind: BorderKind, c: string): number {
  const i = Math.max(4, 0.045 * m), t = Math.max(1.4, 0.013 * m);
  g.save(); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = t; let used = i + t;
  switch (kind) {
    case 'none': used = 0.03 * m; break;
    case 'pin': g.strokeRect(i, i, w - 2 * i, h - 2 * i); break;
    case 'double': g.lineWidth = t * 1.5; g.strokeRect(i * 0.8, i * 0.8, w - 1.6 * i, h - 1.6 * i); g.lineWidth = Math.max(1, t * 0.6); g.strokeRect(i * 1.6, i * 1.6, w - 3.2 * i, h - 3.2 * i); used = i * 1.6 + t; break;
    case 'ticket': ticket(g, i, i, w - 2 * i, h - 2 * i, Math.min(h * 0.16, 0.12 * m)); g.stroke(); used = i * 1.1 + t; break;
    case 'notch': notched(g, i, i, w - 2 * i, h - 2 * i, Math.min(h * 0.1, 0.06 * m)); g.stroke(); break;
    case 'band': g.fillRect(0, 0, w, i * 0.9); g.fillRect(0, h - i * 0.9, w, i * 0.9); used = i * 0.9; break;
    case 'round': rr(g, i, i, w - 2 * i, h - 2 * i, h * 0.24); g.stroke(); break;
  }
  g.restore();
  return used;
}
export function star(g: G, x: number, y: number, R: number, n = 5, k = 0.4, rot = -Math.PI / 2): void {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? R * k : R; if (i) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}
export function diamond(g: G, x: number, y: number, R: number): void { g.beginPath(); g.moveTo(x - R * 1.35, y); g.lineTo(x, y - R); g.lineTo(x + R * 1.35, y); g.lineTo(x, y + R); g.closePath(); }
/** Tapered curl used left and right of heritage lettering. dir 1 = curls to the right. */
export function flourish(g: G, x: number, y: number, len: number, dir: 1 | -1, c: Paint, kind = 0): void {
  g.save(); g.translate(x, y); g.scale(dir, 1); g.fillStyle = c;
  const curve = (P: (t: number) => [number, number], w: (t: number) => number, n = 40) => {
    const L: [number, number][] = [], R: [number, number][] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = P(Math.max(0, t - 0.01)), b = P(Math.min(1, t + 0.01)), p = P(t), dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, h = w(t) / 2; L.push([p[0] - (dy / q) * h, p[1] + (dx / q) * h]); R.push([p[0] + (dy / q) * h, p[1] - (dx / q) * h]); }
    g.beginPath(); [...L, ...R.reverse()].forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill();
  };
  const fat = Math.max(1.3, len * 0.05);
  if (kind % 3 === 0) {
    curve((t) => [t * len * 0.86, Math.sin(t * Math.PI * 1.1) * -len * 0.1], (t) => fat * (0.35 + Math.sin(t * Math.PI) * 0.9));
    curve((t) => { const a = -0.4 + t * 5.2, R = len * 0.13 * (1 - t * 0.72); return [len * 0.86 + Math.sin(a) * R, len * 0.09 - Math.cos(a) * R + len * 0.02]; }, (t) => fat * (0.9 - t * 0.5));
    g.beginPath(); g.arc(len * 0.3, len * 0.07, fat * 0.85, 0, 7); g.fill();
  } else if (kind % 3 === 1) {
    g.fillRect(0, -fat * 0.28, len * 0.72, fat * 0.56); diamond(g, len * 0.84, 0, fat * 1.25); g.fill(); g.beginPath(); g.arc(len * 0.97, 0, fat * 0.6, 0, 7); g.fill();
  } else {
    for (const s of [1, -1]) curve((t) => [t * len * 0.9, s * Math.sin(t * Math.PI) * len * 0.085], (t) => fat * 0.75 * (0.3 + Math.sin(t * Math.PI)));
    diamond(g, len * 0.45, 0, fat * 0.9); g.fill();
  }
  g.restore();
}
export function rays(g: G, x: number, y: number, R: number, n: number, c: Paint, rot = 0): void {
  g.fillStyle = c;
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2, b = a + Math.PI / n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R); g.closePath(); g.fill(); }
}

// ---- light ----------------------------------------------------------------------------------------------------------------------------
/** Strokes that read as glass tube: coloured glow, saturated wall, pale core. `tube` = diameter in px. */
export function neonText(g: G, r: Run, c: string, tube: number, glow: number, outline = false): void {
  const go = (w: number, style: Paint, blur = 0, a = 1) => {
    g.save(); g.globalAlpha = a; if (blur) { g.shadowColor = c; g.shadowBlur = blur; }
    setFont(g, r.face, r.size); g.lineJoin = 'round'; g.lineCap = 'round'; g.translate(r.x + r.l, r.y); g.scale(r.sx, 1); g.strokeStyle = style; g.fillStyle = style; g.lineWidth = w; g.strokeText(r.t, 0, 0); if (!outline) g.fillText(r.t, 0, 0); g.restore();
  };
  if (glow > 0) { go(tube, c, glow * 2.2, 0.55); go(tube, c, glow, 0.8); }
  go(tube, tone(c, -0.12)); go(tube * 0.66, tone(c, 0.3)); go(Math.max(0.6, tube * 0.3), tone(c, 0.78));
}
export function neonPath(g: G, path: Path2D, c: string, tube: number, glow: number): void {
  const go = (w: number, s: string, blur = 0, a = 1) => { g.save(); g.globalAlpha = a; if (blur) { g.shadowColor = c; g.shadowBlur = blur; } g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = s; g.lineWidth = w; g.stroke(path); g.restore(); };
  if (glow > 0) { go(tube, c, glow * 2.2, 0.55); go(tube, c, glow, 0.8); }
  go(tube, tone(c, -0.12)); go(tube * 0.66, tone(c, 0.3)); go(Math.max(0.6, tube * 0.3), tone(c, 0.78));
}
/** Lamp bulbs inside bold letters (theatre and fairground signs). */
export function bulbs(g: G, r: Run, step: number, rad: number, c = '#fff1c9'): void {
  const W = Math.ceil(r.w + 4), H = Math.ceil(r.a + r.d + 4), o = canvas(W, H);
  setFont(o, r.face, r.size); o.translate(2 + r.l, r.a + 2); o.scale(r.sx, 1); o.fillText(r.t, 0, 0); o.globalCompositeOperation = 'destination-out'; o.lineWidth = rad * 2.4; o.lineJoin = 'round'; o.strokeText(r.t, 0, 0);
  const d = o.getImageData(0, 0, W, H).data, ins = (x: number, y: number) => d[(Math.round(y) * W + Math.round(x)) * 4 + 3]! > 100, used: [number, number][] = [];
  for (let y = 1; y < H - 1; y += 1) for (let x = 1; x < W - 1; x += 1) {
    if (!ins(x, y)) continue;
    // keep near the medial line: equal clearance on both sides in x or y
    let l = 0, q = 0, u = 0, b = 0; while (l < 60 && x - l > 0 && ins(x - l, y)) l++; while (q < 60 && x + q < W - 1 && ins(x + q, y)) q++; while (u < 60 && y - u > 0 && ins(x, y - u)) u++; while (b < 60 && y + b < H - 1 && ins(x, y + b)) b++;
    if (!((Math.abs(l - q) <= 1 && l + q <= u + b) || (Math.abs(u - b) <= 1 && u + b <= l + q))) continue;
    if (used.some(([a, e]) => (a - x) ** 2 + (e - y) ** 2 < step * step)) continue;
    used.push([x, y]);
  }
  for (const [x, y] of used) bulb(g, r.x - 2 + x, r.y - r.a - 2 + y, rad, c);
}
export function bulb(g: G, x: number, y: number, rad: number, c = '#fff1c9'): void {
  g.fillStyle = 'rgba(60,30,0,.35)'; g.beginPath(); g.arc(x + rad * 0.2, y + rad * 0.35, rad * 1.15, 0, 7); g.fill();
  const q = g.createRadialGradient(x - rad * 0.3, y - rad * 0.35, 0, x, y, rad); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, c); q.addColorStop(1, mix(c, '#b8762a', 0.45)); g.fillStyle = q; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
}
export const GOLD: [number, string][] = [[0, '#f6e2a0'], [0.34, '#d9ad4c'], [0.52, '#b27f28'], [0.68, '#e4bd62'], [1, '#c08f35']];
export const goldFill = vgrad(GOLD);

// ---- icons (100 × 100 box) ---------------------------------------------------------------------------------------------------------------
type Stroke = [path: string, width: number];
interface Icon { fill?: string[]; line?: Stroke[]; cut?: Stroke[]; hole?: string[] }
const circ = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (x: number, y: number, a: number, b: number) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
const poly = (p: number[]) => `M${p.reduce((s, v, i) => s + (i ? (i % 2 ? ' ' : 'L') : '') + v, '')}Z`;
const leafShape = (() => { const h = [0, -48, 8, -33, 17, -38, 14, -19, 25, -30, 28, -24, 40, -27, 36, -15, 45, -10, 27, 7, 29, 15, 4, 12]; const p: number[] = []; for (let i = 0; i < h.length; i += 2) p.push(50 + h[i]!, 54 + h[i + 1]!); p.push(53, 90, 47, 90); for (let i = h.length - 2; i > 0; i -= 2) p.push(50 - h[i]!, 54 + h[i + 1]!); return poly(p); })();
export const ICONS: Record<string, Icon> = {
  cup: { fill: ['M16 38H72V58C72 75 62 82 44 82C26 82 16 75 16 58Z'], line: [['M71 45C90 42 90 67 69 67', 7], ['M10 90H80', 6], ['M34 29C27 21 41 17 34 8', 5], ['M53 29C46 21 60 17 53 8', 5]] },
  wheat: { line: [['M50 94V30', 5]], fill: [18, 34, 50, 66].flatMap((y) => [`M50 ${y + 16}C34 ${y + 16} 28 ${y + 4} 28 ${y - 4}C42 ${y - 4} 50 ${y + 4} 50 ${y + 16}Z`, `M50 ${y + 16}C66 ${y + 16} 72 ${y + 4} 72 ${y - 4}C58 ${y - 4} 50 ${y + 4} 50 ${y + 16}Z`]).concat('M50 26C42 18 44 8 50 2C56 8 58 18 50 26Z') },
  pizza: { fill: ['M50 95L15 30C36 19 64 19 85 30Z'], line: [['M12 24C36 8 64 8 88 24', 10]], hole: [circ(42, 42, 7), circ(61, 46, 7), circ(50, 65, 6)] },
  burger: { fill: ['M14 44C14 16 86 16 86 44Z', 'M15 61H85V72H15Z', 'M16 77H84C84 88 78 91 70 91H30C22 91 16 88 16 77Z'], line: [['M14 53Q23 60 32 53T50 53T68 53T86 53', 6]] },
  bowl: { fill: ['M10 50H90C90 70 76 82 64 84V91H36V84C24 82 10 70 10 50Z'], line: [['M56 45L86 8', 4.5], ['M65 46L95 16', 4.5], ['M30 42C23 34 37 29 30 20', 5]] },
  fish: { fill: ['M8 50C26 24 56 26 72 46L93 28C88 43 88 57 93 72L72 54C56 74 26 76 8 50Z'], hole: [circ(27, 46, 4.5)], cut: [['M40 34C46 44 46 56 40 66', 3]] },
  mug: { fill: ['M18 34H66V90H18Z', circ(27, 28, 11), circ(43, 22, 13), circ(59, 28, 11)], line: [['M66 46H81V74H66', 8]], cut: [['M31 48V78', 5], ['M42 48V78', 5], ['M53 48V78', 5]] },
  wine: { fill: ['M30 8H70C75 38 67 54 50 54C33 54 25 38 30 8Z'], line: [['M50 52V88', 6], ['M31 91H69', 6]], cut: [['M30 24H70', 3]] },
  martini: { fill: ['M10 16H90L50 58Z'], line: [['M50 54V88', 6], ['M29 91H71', 6]], hole: [circ(58, 28, 6)] },
  scissors: { line: [[circ(27, 78, 13), 7], [circ(73, 78, 13), 7]], fill: ['M34 68L69 6C75 20 71 34 43 72Z', 'M66 68L31 6C25 20 29 34 57 72Z'], hole: [circ(50, 52, 3.5)] },
  tooth: { fill: ['M50 20C40 6 14 9 14 36C14 57 25 63 29 86C31 97 40 97 42 86L46 64C48 57 52 57 54 64L58 86C60 97 69 97 71 86C75 63 86 57 86 36C86 9 60 6 50 20Z'] },
  glasses: { line: [[circ(27, 54, 19), 8], [circ(73, 54, 19), 8], ['M46 50C48 45 52 45 54 50', 7], ['M8 50L4 36', 7], ['M92 50L96 36', 7]] },
  cross: { fill: ['M36 8H64V36H92V64H64V92H36V64H8V36H36Z'] },
  mortar: { fill: ['M18 48H82C82 68 72 79 62 81V87H72V94H28V87H38V81C28 79 18 68 18 48Z'], line: [['M12 43H88', 8], ['M54 38L78 8', 10]] },
  book: { fill: ['M47 28C37 18 21 18 6 22V80C21 76 37 76 47 85Z', 'M53 28C63 18 79 18 94 22V80C79 76 63 76 53 85Z'] },
  gem: { fill: ['M25 16H75L96 42L50 92L4 42Z'], cut: [['M4 42H96', 3], ['M25 16L36 42L50 92L64 42L75 16', 3], ['M36 42L50 16L64 42', 3]] },
  key: { line: [[circ(25, 50, 17), 10]], fill: ['M42 45H96V55H42Z', 'M74 54H82V68H74Z', 'M87 54H94V65H87Z'] },
  hanger: { line: [['M50 38C50 28 62 28 62 19C62 7 42 7 42 18', 6], ['M50 38L8 74H92Z', 8]] },
  dress: { fill: ['M37 6L50 18L63 6L71 11L64 40L86 94H14L36 40L29 11Z'], cut: [['M35 42H65', 4]] },
  boot: { fill: ['M28 8H60V52C68 62 90 64 92 80V84H28Z', 'M26 87H93V94H26Z'], cut: [['M44 26H60', 3], ['M44 36H60', 3], ['M44 46H60', 3]] },
  flower: { fill: [0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3; return circ(50 + Math.cos(a) * 19, 34 + Math.sin(a) * 19, 12.5); }).concat('M48 86C30 88 22 78 22 70C36 68 46 74 48 86Z', 'M52 80C70 82 78 72 78 64C64 62 54 68 52 80Z'), line: [['M50 54V97', 5]], hole: [circ(50, 34, 8)] },
  paw: { fill: [oval(50, 68, 23, 18), oval(20, 46, 9, 12), oval(39, 26, 9, 13), oval(61, 26, 9, 13), oval(80, 46, 9, 12)] },
  bike: { line: [[circ(23, 64, 18), 6], [circ(77, 64, 18), 6], ['M23 64L40 34H66L50 64H23M50 64L40 34M66 34L77 64', 5.5], ['M66 36L62 23H74', 5.5], ['M32 30H47', 7]] },
  disc: { fill: [circ(50, 50, 45)], cut: [[circ(50, 50, 37), 1.6], [circ(50, 50, 31), 1.6], [circ(50, 50, 25), 1.6], [circ(50, 50, 17), 4]], hole: [circ(50, 50, 4)] },
  crown: { fill: ['M8 28L30 52L50 14L70 52L92 28L83 76H17Z', 'M17 81H83V90H17Z'] },
  leaf: { fill: [leafShape] },
  sprig: { fill: [-1.25, -0.82, -0.4, 0, 0.4, 0.82, 1.25].map((a, i) => { const L = [34, 52, 66, 74, 66, 52, 34][i]!, dx = Math.sin(a), dy = -Math.cos(a), nx = -dy, ny = dx, m = L * 0.52, q = L * 0.13; return `M50 78Q${50 + dx * m + nx * q} ${78 + dy * m + ny * q} ${50 + dx * L} ${78 + dy * L}Q${50 + dx * m - nx * q} ${78 + dy * m - ny * q} 50 78Z`; }), line: [['M50 76V97', 4]] },
  lantern: { fill: [oval(50, 47, 36, 27), 'M36 14H64V22H36Z', 'M36 72H64V80H36Z'], line: [['M50 14V3', 4], ['M50 80V98', 4], ['M43 80V92', 3], ['M57 80V92', 3]], cut: [['M50 21V73', 2.6], ['M36 24C27 38 27 56 36 70', 2.6], ['M64 24C73 38 73 56 64 70', 2.6]] },
  tea: { fill: ['M27 32H73L67 94H33Z', 'M22 20H78V29H22Z'], line: [['M55 20L63 2', 7]], hole: [circ(41, 84, 4.5), circ(51, 86, 4.5), circ(60, 83, 4.5), circ(46, 75, 4.5), circ(56, 75, 4.5)] },
  cone: { fill: ['M30 50H70L50 98Z', circ(36, 34, 15), circ(64, 34, 15), circ(50, 21, 16)], cut: [['M28 47H72', 3], ['M40 52L56 82', 2.4], ['M60 52L44 82', 2.4]] },
  weights: { fill: ['M2 38H11V62H2Z', 'M14 25H29V75H14Z', 'M29 44H71V56H29Z', 'M71 25H86V75H71Z', 'M89 38H98V62H89Z'] },
  phone: { fill: ['M36 6H64Q72 6 72 14V86Q72 94 64 94H36Q28 94 28 86V14Q28 6 36 6Z'], hole: ['M34 16H66V76H34Z', circ(50, 85, 4)] },
  camera: { fill: ['M14 28H30L37 17H63L70 28H86Q93 28 93 35V77Q93 84 86 84H14Q7 84 7 77V35Q7 28 14 28Z'], cut: [[circ(50, 55, 18), 5]], hole: [circ(81, 39, 4)] },
  lamp: { fill: ['M33 8H67L84 48H16Z'], line: [['M50 48V88', 6], ['M30 91H70', 8]] },
  moon: { fill: ['M66 8A44 44 0 1 0 92 70A36 36 0 0 1 66 8Z'] },
  anchor: { line: [[circ(50, 15, 8), 6], ['M50 24V88', 8], ['M31 38H69', 8], ['M12 58C16 80 34 90 50 90C66 90 84 80 88 58', 8]], fill: ['M4 64L12 48L24 60Z', 'M96 64L88 48L76 60Z'] },
  globe: { line: [[circ(50, 50, 42), 6], [oval(50, 50, 19, 42), 4], ['M8 50H92', 4], ['M14 30H86', 4], ['M14 70H86', 4]] },
  gift: { fill: ['M10 34H46V48H10Z', 'M54 34H90V48H54Z', 'M15 53H46V92H15Z', 'M54 53H85V92H54Z'], line: [['M50 32C30 34 24 10 40 11C48 12 50 24 50 32C50 24 52 12 60 11C76 10 70 34 50 32', 6]] },
  house: { fill: ['M50 10L94 48H82V90H58V62H42V90H18V48H6Z'] },
  comb: { fill: ['M8 26H92V42H8Z', ...Array.from({ length: 12 }, (_, i) => `M${8 + i * 7.3} 42H${11.6 + i * 7.3}V78H${8 + i * 7.3}Z`)] },
  needle: { line: [['M14 86L70 30', 5], ['M70 30C80 20 90 28 82 36C74 44 60 34 66 22C72 10 50 6 42 18C34 30 46 44 30 50', 4]] },
  noodle: { fill: ['M10 50H90C90 74 74 88 50 88C26 88 10 74 10 50Z'], line: [['M28 46C28 30 40 34 40 20', 5], ['M44 46C44 30 56 34 56 18', 5], ['M60 46C60 32 72 34 72 20', 5]] },
  sun: { fill: [circ(50, 50, 20), ...Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, p = (q: number, R: number) => `${50 + Math.cos(a + q) * R} ${50 + Math.sin(a + q) * R}`; return `M${p(-0.12, 27)}L${p(0, 46)}L${p(0.12, 27)}Z`; })] },
  guitar: { fill: [circ(36, 66, 22), circ(54, 48, 15)], line: [['M56 46L88 14', 6], ['M80 8L94 22', 6]], hole: [circ(42, 60, 7)] },
  chair: { fill: ['M24 8H70L66 50H28Z'], line: [['M22 56H78', 10], ['M28 60L20 94', 6], ['M72 60L80 94', 6]] },
  palette: { fill: ['M50 10C22 10 6 30 6 52C6 76 28 92 50 90C62 89 56 76 62 70C70 62 94 72 94 48C94 24 74 10 50 10Z'], hole: [circ(28, 42, 7), circ(44, 27, 7), circ(64, 28, 7), circ(78, 44, 7)] },
};
export function icon(g: G, name: string, cx: number, cy: number, size: number, c: Paint): void {
  const d = ICONS[name]; if (!d) return;
  const k = size / 100, o = canvas(size + 4, size + 4);
  o.translate(2, 2); o.scale(k, k); o.fillStyle = c; o.strokeStyle = c; o.lineCap = 'round'; o.lineJoin = 'round';
  for (const p of d.fill ?? []) o.fill(new Path2D(p));
  for (const [p, w] of d.line ?? []) { o.lineWidth = w; o.stroke(new Path2D(p)); }
  o.globalCompositeOperation = 'destination-out'; o.fillStyle = '#000'; o.strokeStyle = '#000';
  for (const p of d.hole ?? []) o.fill(new Path2D(p));
  for (const [p, w] of d.cut ?? []) { o.lineWidth = w; o.stroke(new Path2D(p)); }
  g.drawImage(o.canvas, cx - size / 2 - 2, cy - size / 2 - 2);
}
