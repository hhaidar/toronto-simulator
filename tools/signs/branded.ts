/**
 * Builds the signs of brands.ts. A board per look and proportion, a piece of lettering per look and width:
 * the thirty branches of a coffee chain share their pictures in the atlas.
 */
import type { Body } from '../../src/world/signs.ts';
import { isBody, type Look } from './brands.ts';
import * as D from './designs.ts';
import { acrylic, age, at, clamp, covers, fit, lockup, luma, panel, put, rgb, rr, setCase, tone, vgrad, type Face, type Fx, type G, type Lock, type Rand, type Run } from './draw.ts';

/** px per metre of the layout; the packer scales the result. */
const M = 100;
const PLAIN: Body[] = ['black', 'charcoal', 'white', 'cream', 'grey', 'red', 'oxblood', 'green', 'forest', 'navy', 'blue', 'teal', 'yellow', 'orange', 'pink', 'plum', 'sage'];
/** CIE L*a*b*: distances there are distances to the eye. */
function lab(c: string): [number, number, number] {
  const [r, g, b] = rgb(c).map((v) => (v / 255) ** 2.2) as [number, number, number], f = (t: number) => (t > 0.0089 ? Math.cbrt(t) : 7.787 * t + 0.138), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  return [116 * y - 16, 500 * (f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505) - y), 200 * (y - f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))];
}
/** The finish that comes closest to a colour, hue before brightness: for the edges of boards and boxes. */
function nearest(c: string): Body {
  const p = lab(c); let best: Body = 'black', d = Infinity;
  for (const b of PLAIN) { const q = lab(D.bodyHex(b)), e = 0.6 * (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < d) { d = e; best = b; } }
  return best;
}
const colour = (c: string): string => (isBody(c) ? D.bodyHex(c) : c);
const SERIF = /^(cinzel|caslon|playfair|dmserif|abril)$/;
/** What goes with the big letters on the second line. */
function second(f: Face): Face {
  if (SERIF.test(f.f)) return { f: 'cinzel', w: 700, up: true, ls: 0.1 };
  if (f.script || f.f === 'jost' || f.f === 'righteous') return { f: 'jost', w: 600, up: true, ls: 0.14 };
  if (f.f === 'mont') return { f: 'mont', w: 600, up: true, ls: 0.12 };
  if (f.f === 'fredoka') return { f: 'fredoka', w: 600, ls: 0.02 };
  return { f: 'archivo', w: 700, st: 'condensed', up: true, ls: 0.07 };
}
/** Letters in one colour, or some words in others: a gradient with hard edges, set by the type itself. */
const lettering = (k: Look, base: string, lit: boolean): Fx['fill'] => (k.ink ? (r: Run, g: G) => {
  const all = g.measureText(r.t).width || 1, q = g.createLinearGradient(0, 0, all, 0), t = r.t.toLowerCase(); let from = 0; q.addColorStop(0, base);
  for (const [word, c] of k.ink!) {
    const i = t.indexOf(word.toLowerCase(), from); if (i < 0) continue; from = i + word.length;
    const a = clamp(g.measureText(r.t.slice(0, i)).width / all, 0, 1), b = clamp(g.measureText(r.t.slice(0, from)).width / all, 0, 1);
    q.addColorStop(a, base); q.addColorStop(a, c); q.addColorStop(b, c); q.addColorStop(b, base);
  }
  q.addColorStop(1, base); return q;
} : lit ? vgrad([[0, tone(base, 0.1)], [0.55, base], [1, tone(base, -0.05)]]) : base);

const ASPECTS = [1.7, 2.3, 3.2, 4.4, 6.1, 8.6, 13], NOM = 0.85;
/** The board itself: colour, stripes, border. Shared by every branch, stretched a little to fit. */
function plate(k: Look, w: number, h: number, lamp: boolean): D.Sprite {
  const bg = colour(k.bg), marked = !!(k.bar || k.top || k.rim || k.check), a = Math.log(w / h), ppm = marked ? 60 : 34; let n = 0; ASPECTS.forEach((v, i) => { if (Math.abs(Math.log(v) - a) < Math.abs(Math.log(ASPECTS[n]!) - a)) n = i; });
  return D.spr(ASPECTS[n]! * NOM, NOM, ppm, false, bg, (g, W, H, q) => {
    if (lamp && luma(bg) > 0.06) acrylic(g, W, H, bg, ppm, q, 0.12); else panel(g, W, H, bg, ppm, q, 0.35);
    const t = H * ((k.bar?.length ?? 1) > 1 ? 0.052 : 0.085); (k.bar ?? []).forEach((c, i) => { g.fillStyle = c; g.fillRect(0, H * 0.965 - t * (k.bar!.length - i) * 1.04, W, t); });
    if (k.top) { g.fillStyle = k.top; g.fillRect(0, H * 0.035, W, H * 0.085); }
    if (k.check) { const c = H * 0.075, m = Math.round(W / c); g.fillStyle = k.check; for (let y = 0; y < 2; y++) for (let x = 0; x < m; x++) if ((x + y) % 2) g.fillRect((x * W) / m, H - c * (y + 1), W / m, c); }
    if (k.rim) { g.strokeStyle = k.rim; g.lineWidth = 0.026 * ppm; rr(g, 0.045 * ppm, 0.045 * ppm, W - 0.09 * ppm, H - 0.09 * ppm, 0.05 * ppm); g.stroke(); }
    age(g, W, H, ppm, lamp ? 0.12 : 0.2, q);
  }, `plate|${lamp ? 'l' : 'p'}|${bg}|${k.bar ?? ''}|${k.top ?? ''}|${k.rim ?? ''}|${k.check ?? ''}|${n}`);
}

interface Words { L: Lock; han?: Run; box: [number, number, number, number] }
const union = (a: readonly number[], b: readonly number[]): [number, number, number, number] => { const x = Math.min(a[0]!, b[0]!), y = Math.min(a[1]!, b[1]!); return [x, y, Math.max(a[0]! + a[2]!, b[0]! + b[2]!) - x, Math.max(a[1]! + a[3]!, b[1]! + b[3]!) - y]; };
const boxOf = (r: Run): [number, number, number, number] => [r.x, r.y - r.a, r.w, r.a + r.d];
/** Sets the name, with its second line and its Chinese name, in the middle of x, y, w, h (px). Two scripts one above the other may be `tall`. */
function set(main: string, sub: string | undefined, mf: Face, zh: string, X: number, Y: number, W: number, H: number, tall: number): Words {
  const sf0 = second(mf), sf = sub && !covers(sf0.f, setCase(sub, sf0)) ? second({ f: 'archivo' }) : sf0;
  const lay = (w: number, h: number, y: number, s: string | undefined): Lock => {
    const spec = { main, ...(s ? { sub: s } : {}), mf, sf, minPx: 8.5, subH: 0.19 }, two = lockup({ ...spec, mode: 'stack' }, X + (W - w) / 2, y, w, h), one = lockup({ ...spec, mode: s ? 'under' : 'line' }, X + (W - w) / 2, y, w, h), L = two.main.length > 1 && two.size > one.size * 1.12 ? two : one;
    return { ...L, rules: [] };
  };
  const L = lay(W, H, Y, sub); if (!zh) return { L, box: L.box };
  const zf: Face = SERIF.test(mf.f) ? { f: 'tcserif', w: 900 } : { f: 'tcsans', w: 800 }, f = covers(zf.f, zh) ? zf : ({ f: 'tcsans', w: 800 } as Face), size = L.main[0]!.cap * L.main.length;
  // beside the name while both stay large, above it otherwise
  const gap = H * 0.32, high = Math.min(H * 0.92, Math.max(size * 1.15, H * 0.5)), one = fit(zh, f, W, high, 0.9), all = L.box[2] + gap + one.w, q = Math.min(1, W / all);
  if (q > 0.66) {
    const a = q < 1 ? lay((W - gap) * (L.box[2] / (L.box[2] + one.w)), H, Y, sub) : L, z = fit(zh, f, W - gap - a.box[2], high * q, 0.9), x0 = X + (W - a.box[2] - gap - z.w) / 2, m = D.moved(a, x0 - a.box[0], 0), han = at(z, x0 + a.box[2] + gap, Y + H / 2, -1); return { L: m, han, box: union(m.box, boxOf(han)) };
  }
  const han = at(fit(zh, f, W, tall * 0.48, 0.88), X + W / 2, Y + tall * 0.27), b = lay(W, tall * 0.31, Y + tall * 0.65, undefined); return { L: b, han, box: union(b.box, boxOf(han)) };
}

export interface Place { /** a tower or a bank hall: a small pan on the dark front instead of a coloured band */ quiet?: boolean }
export function branded(s: D.Shop, k: Look, r: Rand, u0: number, w: number, o: Place = {}): D.Made {
  const main = k.text || (s.parts.lead ? `${s.parts.lead} ${s.parts.main}` : s.parts.main), sub = k.sub, mf: Face = covers(k.face.f, setCase(main, k.face)) ? k.face : { f: 'archivo', w: 800 }, bg = colour(k.bg), known: D.Shop = { ...s, parts: { main } };
  if (k.make === 'board' || k.make === 'gilt' || k.make === 'neon' || k.make === 'bulb') {
    const ac = k.sc ?? (k.make === 'neon' ? '#ffd8a6' : D.readable(tone(k.fg, luma(bg) > 0.3 ? 0.25 : -0.22), bg, 2.4)), g: D.Given = { id: `${k.key}`, pal: { bg, fg: k.fg, ac, body: isBody(k.bg) ? k.bg : nearest(bg) }, mf, sf: second(mf), ...(sub ? { sub } : {}), ...(k.edge ? { edge: k.edge } : {}), ...(k.ink ? { fill: lettering(k, k.fg, false) } : {}) };
    return k.make === 'board' ? D.board(known, r, u0, w, g) : k.make === 'gilt' ? D.gilt(known, r, u0, w, g) : k.make === 'neon' ? D.neon(known, r, u0, w, g) : D.bulbSign(known, r, u0, w, g);
  }
  const band = s.y1 - s.y0, u = u0 + w / 2, items: D.Item[] = [], zh = k.zh && (k.zhAll || s.district === 'chinatown') ? k.zh : (s.parts.zh ?? '').split(' ')[0]!, wall = k.make === 'wall', lamp = k.make === 'box', pan = !wall && (lamp || !!o.quiet);
  const large = w > 9 && !o.quiet, h = clamp(band * (lamp ? 0.8 : o.quiet ? 0.66 : 0.88), 0.55, o.quiet ? 0.86 : 1.24), y = s.y0 + band * 0.49;
  /** Widest and tallest lettering worth its room in the atlas; big stores have big letters. */
  const reach = clamp(w * 0.66, 1.4, (large ? 6 : 3.7) * (zh ? 1.25 : 1)), H0 = Math.min(h * (k.bar || k.top || k.check ? 0.64 : 0.7), (large ? 0.82 : 0.56) * (sub ? 1.2 : 1));
  const below = k.check ? 0.15 : k.bar ? 0.045 + 0.055 * k.bar.length : 0, above = k.top ? 0.1 : 0;
  // the name first: the length of a pan follows from it
  const W0 = Math.min(w - 0.24, reach), high = h * (0.86 - above - below) * M, draft = set(main, sub, mf, zh, 0, 0, W0 * M, H0 * M, high), long = draft.box[2] / M, extra = k.end ? h * 0.75 : 0, pw = pan ? Math.min(w, o.quiet ? Math.max(1.5, long + 0.5 + extra) : large ? 9 : Math.max(Math.min(w, 6.8), long + 0.4)) : w, p: D.Panel = { u, y, w: pw, h, z: 0 };
  let z: number;
  if (wall) { const body = isBody(k.bg) ? k.bg : nearest(bg); if (!k.bare) items.push({ t: 'slab', u, y: s.y0 + band * 0.5, w, h: band * 0.88, z: 0.02, d: 0.06, body }); z = k.bare ? 0.02 : 0.085; if (k.bar) items.push({ t: 'slab', u, y: s.y0 + band * 0.12, w, h: 0.06, z: 0.02, d: 0.075, body: nearest(k.bar[0]!) }); }
  else {
    if (pw < w - 0.3) items.push({ t: 'slab', u, y, w, h: band * 0.88, z: 0.02, d: 0.05, body: s.heritage > 0.5 && !lamp ? 'black' : 'charcoal' });
    const z0 = pw < w - 0.3 ? 0.075 : 0.025, d = lamp ? 0.17 : 0.07; items.push({ t: 'box', s: plate(k, pw, h, lamp), u, y, w: pw, h, z: z0, d, face: lamp ? 'acrylic' : 'paint', body: lamp ? 'alu' : nearest(bg), frame: lamp ? 1 : 0 }); z = z0 + d + 0.004;
  }
  p.z = z;
  // a block of colour at the left end, where the emblem of the real sign is
  if (k.end) { const e = Math.min(h * 0.75, pw * 0.2) * M; items.push(D.ink(p, [0, 0, e, h * M], 0, k.end, lamp ? 'acrylic' : 'paint', (g) => { g.fillStyle = k.end!; g.fillRect(0, 0, e, h * M); }, { key: `end|${k.end}`, ppm: 8, d: 0.004 })); }
  const x0 = (k.end ? Math.min(h * 0.75, pw * 0.2) : 0) * M, cx = (x0 + pw * M) / 2, cy = (h * M * (1 + above - below)) / 2, fit1 = W0 * M > pw * M - x0 - 14 ? set(main, sub, mf, zh, 0, 0, pw * M - x0 - 14, H0 * M, high) : draft;
  const dx = cx - (fit1.box[0] + fit1.box[2] / 2), dy = cy - (fit1.box[1] + fit1.box[3] / 2), L = D.moved(fit1.L, dx, dy), han = fit1.han ? { ...fit1.han, x: fit1.han.x + dx, y: fit1.han.y + dy } : undefined, box = [fit1.box[0] + dx, fit1.box[1] + dy, fit1.box[2], fit1.box[3]];
  const fg = k.fg, sc = k.sc ?? fg, dark = luma(fg) < 0.1, lit = !lamp && !(dark && luma(bg) > 0.2), key = `br|${k.key}|${main}|${zh}|${Math.round(fit1.box[2] / 14)}|${Math.round(fit1.box[3] / 6)}`;
  const trim = k.line ?? (luma(fg) > 0.6 ? (luma(bg) > 0.03 ? tone(bg, -0.35) : '#3a3b3e') : tone(fg, -0.4)), edge = k.line ? 0.05 : 0.018, face = lamp ? 'acrylic' : lit ? 'led' : 'flat';
  const paint = (g: G): void => {
    const big: Fx = { fill: lettering(k, fg, lit), ...(k.line || lit ? { lines: [{ c: trim, w: edge }] } : {}) }, little: Fx = { fill: sc, ...(lit ? { lines: [{ c: sc, w: 0.012 }] } : {}) };
    D.drawLock(g, L, big, little, sc); if (han) put(g, han, { ...big, fill: fg });
  };
  items.push(D.ink(p, box, 3 + (k.line ? L.main[0]!.size * 0.05 : 0), k.line ?? (lit ? trim : fg), face, paint, { key, ...(lamp ? {} : lit ? { d: 0.08, n: 4, ret: luma(fg) > 0.6 && luma(bg) < 0.2 && r() < 0.3 ? ('light' as const) : ('dark' as const) } : { d: 0.04, n: 2, ret: 'dark' as const }) }));
  // a long front says it twice
  if (wall && w > 21) { const it = items.pop()! as D.Item & { u: number }; for (const e of [-0.25, 0.25]) items.push({ ...it, u: it.u + w * e } as D.Item); return { id: `brand-${k.make}`, items, font: mf.f, tint: bg }; }
  // dark letters do not shine themselves: a bar of light above them, or lamps on arms
  if (!lamp && !lit && s.rank > 0) { const lw = Math.max(1.4, fit1.box[2] / M), ly = Math.min(y + h / 2 - 0.02, p.y + p.h / 2 - box[1]! / M + 0.12); items.push(...(s.heritage > 0.5 ? D.goosenecks(s, u, lw, ly, 0.42, 'black') : [{ t: 'lamps', u: lw > 2.4 ? [u - lw / 4, u + lw / 4] : [u], y: ly, reach: 0.34, kind: 'bar', body: 'black' } as D.Item])); }
  return { id: `brand-${k.make}`, items, font: mf.f, tint: bg };
}

/** The projecting sign of a known name: the same colours, small. */
export function brandBlade(s: D.Shop, k: Look, r: Rand, u: number, y: number): D.BladeItem {
  const main = k.text || s.parts.main, mf: Face = covers(k.face.f, setCase(main, k.face)) ? k.face : { f: 'archivo', w: 800 }, [bg, fg] = k.disc ?? [colour(k.bg), k.fg], m = D.BPM, neon = k.make === 'neon', lit = k.make === 'box' || k.make === 'band' || k.make === 'wall', words = main.split(' ').length, bad = !k.disc && D.contrast(bg, fg) < 1.6;
  if (k.disc) { // round, in the colour of the emblem, with the plain name instead of it
    const R = 0.72; return { t: 'blade', s: D.spr(R, R, m, true, bg, (g, W, _H, q) => {
      const c = W / 2; g.save(); g.beginPath(); g.arc(c, c, c - 0.5, 0, 7); g.clip(); acrylic(g, W, W, bg, m, q, 0.1); g.strokeStyle = fg; g.lineWidth = 0.014 * m; g.beginPath(); g.arc(c, c, c - 0.04 * m, 0, 7); g.stroke();
      for (const l of D.shift(D.stackRuns(main, mf, W * 0.8, W * 0.3, 2), W * 0.1, W * (k.sub ? 0.28 : 0.35))) put(g, l, { fill: fg }); if (k.sub) put(g, at(fit(k.sub, second(mf), W * 0.5, W * 0.085, 0.7), c, W * 0.68), { fill: fg }); g.restore();
    }, `bd|${k.key}`), u, y, w: R, h: R, d: 0.14, shape: 'round', face: 'acrylic', body: 'black', hang: 'arm', gap: 0.1 };
  }
  const w = 0.76, h = Math.round(w * (words === 1 ? (main.length > 8 ? 0.52 : 0.62) : words === 2 ? 0.74 : 0.9) * 100) / 100;
  return { t: 'blade', s: D.spr(w, h, m * 0.95, false, bg, (g, W, H, q) => {
    const n = m * 0.95; if (lit) acrylic(g, W, H, bg, n, q, 0.15); else panel(g, W, H, bg, n, q); let y1 = H - 0.07 * n; const x = 0.07 * n;
    if (k.bar) { const t = H * 0.09; k.bar.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, H - t * (k.bar!.length - i), W, t); }); y1 -= t * k.bar.length - 0.02 * n; }
    if (!lit) { g.strokeStyle = k.sc ?? fg; g.lineWidth = 0.012 * n; g.strokeRect(0.03 * n, 0.03 * n, W - 0.06 * n, H - 0.06 * n); }
    for (const l of D.shift(D.stackRuns(main, mf, W - 2 * x, y1 - x), x, x)) put(g, l, { fill: lettering(k, bad ? D.readable(fg, bg) : fg, false), ...(k.line ? { lines: [{ c: k.line, w: 0.04 }] } : {}) });
    age(g, W, H, n, lit ? 0.12 : 0.35, q);
  }, `bb|${k.key}|${main}`), u, y, w, h, d: lit ? 0.16 : 0.05, shape: 'rect', face: lit ? 'acrylic' : neon ? 'neonback' : 'lamp', body: lit ? 'alu' : nearest(bg), hang: lit || r() < 0.5 ? 'arm' : 'scroll', gap: 0.1 };
}

/**
 * Towers whose landlord sets the letters of every tenant. The Toronto-Dominion Centre was built with one kind of sign:
 * white letters of one design on black metal. Only the bank itself steps out of line, with its green.
 */
export const HOUSE: [RegExp, RegExp, Look][] = [
  [/^(Toronto.Dominion Bank Tower|TD (North|South|West) Tower|TD Banking Pavilion|222 Bay)$/, /^TD\b/, { key: 'td-centre', make: 'wall', bg: 'black', fg: '#f4f3ee', face: { f: 'archivo', w: 600, ls: 0.02 }, text: '' }],
];
