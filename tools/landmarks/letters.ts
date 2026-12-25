/**
 * Bakes the letters that landmarks wear on their walls out of our own open-licence typefaces (public/fonts, OFL 1.1) into
 * plain outlines: `bun tools/landmarks/letters.ts` writes src/models/landmarks/letters-data.ts. No logo artwork: every name is
 * set in ordinary type. Curves are flattened to 0.6 % of the cap height, which stays round on letters two metres high.
 */
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '../..');
const CAPS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', LOW = 'abcdefghijklmnopqrstuvwxyz', FIG = '0123456789', PT = "&.'-";
/** name, file, variation axes, characters */
const CUTS: [string, string, Record<string, number>, string][] = [
  ['roman', 'Cinzel[wght].ttf', { wght: 600 }, CAPS + FIG + PT],
  ['caslon', 'LibreCaslonDisplay-Regular.ttf', {}, CAPS + PT],
  ['slab', 'AlfaSlabOne-Regular.ttf', {}, CAPS + PT],
  ['sans', 'Archivo[wdth,wght].ttf', { wght: 600, wdth: 100 }, CAPS + LOW + FIG + PT],
  ['black', 'Archivo[wdth,wght].ttf', { wght: 850, wdth: 105 }, CAPS + LOW + FIG + PT],
  ['light', 'Jost[wght].ttf', { wght: 380 }, CAPS + LOW + FIG + PT],
  ['geo', 'Jost[wght].ttf', { wght: 640 }, CAPS + LOW + FIG + PT],
  ['narrow', 'Oswald[wght].ttf', { wght: 560 }, CAPS + FIG + PT],
  ['script', 'Playball-Regular.ttf', {}, 'FairmontThecsMl'], // only the letters of the signs that are written, not set: a hotel's roof, a theatre, a shop for crafts
];
const TOL = 0.006;

type P = [number, number];
interface Pt { x: number; y: number; on: boolean }

export class Font {
  d: DataView; t = new Map<string, number>(); long: boolean; nH: number; glyphs = new Map<number, number>(); axes: { tag: string; min: number; def: number; max: number }[] = []; coord: number[] = []; cap: number;
  constructor(buf: ArrayBuffer, want: Record<string, number>) {
    const d = (this.d = new DataView(buf)), n = d.getUint16(4), tag = (o: number) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
    for (let i = 0; i < n; i++) { const o = 12 + i * 16; this.t.set(tag(o), d.getUint32(o + 8)); }
    this.long = d.getInt16(this.at('head') + 50) === 1; this.nH = d.getUint16(this.at('hhea') + 34);
    const c = this.at('cmap'), k = d.getUint16(c + 2);
    for (let i = 0; i < k; i++) {
      const s = c + d.getUint32(c + 4 + i * 8 + 4), f = d.getUint16(s);
      if (f === 4) {
        const x2 = d.getUint16(s + 6);
        for (let j = 0; j < x2; j += 2) {
          const e = d.getUint16(s + 14 + j), b = d.getUint16(s + 16 + x2 + j), dl = d.getUint16(s + 16 + x2 * 2 + j), ra = s + 16 + x2 * 3 + j, ro = d.getUint16(ra);
          for (let ch = b; ch <= e && ch < 0xffff; ch++) { let g = ro ? d.getUint16(ra + ro + (ch - b) * 2) : ch; if (ro && !g) continue; g = (g + dl) & 0xffff; if (g) this.glyphs.set(ch, g); }
        }
      } else if (f === 12) { const m = d.getUint32(s + 12); for (let j = 0; j < m; j++) { const a = d.getUint32(s + 16 + j * 12), b = d.getUint32(s + 20 + j * 12), g = d.getUint32(s + 24 + j * 12); for (let ch = a; ch <= b && ch < 0x20000; ch++) this.glyphs.set(ch, g + ch - a); } }
    }
    if (this.t.has('fvar')) {
      const f = this.at('fvar'), o = f + d.getUint16(f + 4), m = d.getUint16(f + 8), sz = d.getUint16(f + 10), fx = (q: number) => d.getInt32(q) / 65536;
      for (let i = 0; i < m; i++) { const a = o + i * sz; this.axes.push({ tag: tag(a), min: fx(a + 4), def: fx(a + 8), max: fx(a + 12) }); }
      this.coord = this.axes.map((a) => { const v = Math.min(a.max, Math.max(a.min, want[a.tag] ?? a.def)); return v === a.def ? 0 : v > a.def ? (v - a.def) / (a.max - a.def) : (v - a.def) / (a.def - a.min); });
      if (this.t.has('avar')) {
        let q = this.at('avar') + 8;
        this.coord = this.coord.map((v) => {
          const m2 = d.getUint16(q); q += 2; const map: P[] = []; for (let i = 0; i < m2; i++, q += 4) map.push([d.getInt16(q) / 16384, d.getInt16(q + 2) / 16384]);
          for (let i = 0; i + 1 < map.length; i++) { const [a, b] = map[i]!, [x, y] = map[i + 1]!; if (v >= a && v <= x) return x === a ? b : b + ((v - a) / (x - a)) * (y - b); } return v;
        });
      }
    }
    this.cap = Math.max(...this.outline('H').pts.map((p) => p.y));
  }
  at(t: string): number { const o = this.t.get(t); if (o === undefined) throw new Error(`no table ${t}`); return o; }
  id(ch: string): number { const g = this.glyphs.get(ch.codePointAt(0)!); if (g === undefined) throw new Error(`no glyph ${ch}`); return g; }
  private loca(g: number): [number, number] { const l = this.at('loca'), y = this.at('glyf'), d = this.d; return this.long ? [y + d.getUint32(l + g * 4), y + d.getUint32(l + g * 4 + 4)] : [y + d.getUint16(l + g * 2) * 2, y + d.getUint16(l + g * 2 + 2) * 2]; }
  /** Points of a simple glyph in font units with the variation applied; ends = last point of every contour. */
  outline(ch: string): { pts: Pt[]; ends: number[]; adv: number } {
    const d = this.d, g = this.id(ch), adv0 = d.getUint16(this.at('hmtx') + Math.min(g, this.nH - 1) * 4), [o, e] = this.loca(g); if (e <= o) return { pts: [], ends: [], adv: adv0 };
    const nc = d.getInt16(o); if (nc < 0) throw new Error(`composite glyph ${ch}`);
    const ends: number[] = []; let q = o + 10; for (let i = 0; i < nc; i++, q += 2) ends.push(d.getUint16(q)); const n = ends[nc - 1]! + 1; q += 2 + d.getUint16(q);
    const fl: number[] = []; while (fl.length < n) { const f = d.getUint8(q++); fl.push(f); if (f & 8) { let r = d.getUint8(q++); while (r-- > 0) fl.push(f); } }
    const co = (s: number, same: number): number[] => { const r: number[] = []; let v = 0; for (const f of fl) { if (f & s) { const b = d.getUint8(q++); v += f & same ? b : -b; } else if (!(f & same)) { v += d.getInt16(q); q += 2; } r.push(v); } return r; };
    const xs = co(2, 16), ys = co(4, 32), dx = new Array<number>(n + 4).fill(0), dy = new Array<number>(n + 4).fill(0); this.vary(g, xs, ys, ends, dx, dy);
    return { pts: xs.map((x, i) => ({ x: x + dx[i]!, y: ys[i]! + dy[i]!, on: !!(fl[i]! & 1) })), ends, adv: adv0 + dx[n + 1]! - dx[n]! };
  }
  /** Adds the glyph's `gvar` deltas for the wanted weight. */
  private vary(g: number, xs: number[], ys: number[], ends: number[], dx: number[], dy: number[]): void {
    if (!this.t.has('gvar') || this.coord.every((v) => !v)) return;
    const d = this.d, G = this.at('gvar'), ax = d.getUint16(G + 4), sh = G + d.getUint32(G + 8), lg = d.getUint16(G + 14) & 1, arr = G + d.getUint32(G + 16), off = (i: number) => (lg ? d.getUint32(G + 20 + i * 4) : d.getUint16(G + 20 + i * 2) * 2), o = arr + off(g); if (off(g + 1) <= off(g)) return;
    const N = xs.length, cnt = d.getUint16(o), nt = cnt & 0xfff, tuple = (q: number) => Array.from({ length: ax }, (_, i) => d.getInt16(q + i * 2) / 16384); let h = o + 4, s = o + d.getUint16(o + 2);
    const points = (q: number): [number[] | null, number] => { let c = d.getUint8(q++); if (!c) return [null, q]; if (c & 0x80) c = ((c & 0x7f) << 8) | d.getUint8(q++); const r: number[] = []; let v = 0; while (r.length < c) { const k = d.getUint8(q++), m = (k & 0x7f) + 1; for (let i = 0; i < m; i++) { if (k & 0x80) { v += d.getUint16(q); q += 2; } else v += d.getUint8(q++); r.push(v); } } return [r, q]; };
    const deltas = (q: number, c: number): [number[], number] => { const r: number[] = []; while (r.length < c) { const k = d.getUint8(q++), m = (k & 0x3f) + 1; for (let i = 0; i < m; i++) { if (k & 0x80) r.push(0); else if (k & 0x40) { r.push(d.getInt16(q)); q += 2; } else r.push(d.getInt8(q++)); } } return [r, q]; };
    let shared: number[] | null = null; if (cnt & 0x8000) [shared, s] = points(s);
    for (let t = 0; t < nt; t++) {
      const size = d.getUint16(h), ti = d.getUint16(h + 2); h += 4; let pk: number[]; if (ti & 0x8000) { pk = tuple(h); h += ax * 2; } else pk = tuple(sh + (ti & 0xfff) * ax * 2);
      let a: number[] | null = null, b: number[] | null = null; if (ti & 0x4000) { a = tuple(h); b = tuple(h + ax * 2); h += ax * 4; }
      let k = 1; for (let i = 0; i < ax && k; i++) { const p = pk[i]!, v = this.coord[i]!, lo = a ? a[i]! : Math.min(0, p), hi = b ? b[i]! : Math.max(0, p); if (!p || v === p) continue; if (!v || v < lo || v > hi || (a && (v === lo || v === hi))) k = 0; else k *= v < p ? (v - lo) / (p - lo) : (hi - v) / (hi - p); }
      let q = s; s += size; if (!k) continue; let pts = shared; if (ti & 0x2000) [pts, q] = points(q); const c = pts ? pts.length : N + 4; let X: number[], Y: number[]; [X, q] = deltas(q, c); [Y, q] = deltas(q, c);
      if (!pts) { for (let i = 0; i < N + 4; i++) { dx[i]! += X[i]! * k; dy[i]! += Y[i]! * k; } continue; }
      this.iup(xs, pts, X, ends, dx, k, N); this.iup(ys, pts, Y, ends, dy, k, N);
    }
  }
  /** Points a tuple does not name move with their neighbours on the contour. */
  private iup(o: number[], pts: number[], del: number[], ends: number[], out: number[], k: number, N: number): void {
    const e = new Array<number | null>(N + 4).fill(null); pts.forEach((p, i) => { e[p] = del[i]!; }); let st = 0;
    for (const en of ends) {
      const has: number[] = []; for (let i = st; i <= en; i++) if (e[i] !== null) has.push(i);
      if (has.length) for (let i = st; i <= en; i++) {
        if (e[i] !== null) { out[i]! += e[i]! * k; continue; }
        const p = has.filter((w) => w < i).pop() ?? has[has.length - 1]!, n = has.find((w) => w > i) ?? has[0]!, up = o[p]! <= o[n]!, a = up ? p : n, b = up ? n : p, c = o[i]!; let v: number;
        if (o[a] === o[b]) v = e[a] === e[b] ? e[a]! : 0; else v = c <= o[a]! ? e[a]! : c >= o[b]! ? e[b]! : e[a]! + ((c - o[a]!) / (o[b]! - o[a]!)) * (e[b]! - e[a]!); out[i]! += v * k;
      }
      st = en + 1;
    }
    for (let i = N; i < N + 4; i++) if (e[i] !== null) out[i]! += e[i]! * k;
  }
  /** Pair kerning from GPOS in font units, 0 when there is none. */
  kern(a: string, b: string): number {
    if (!this.t.has('GPOS')) return 0; const d = this.d, G = this.at('GPOS'), fl = G + d.getUint16(G + 6), ll = G + d.getUint16(G + 8), g0 = this.id(a), g1 = this.id(b), use = new Set<number>();
    for (let i = 0, n = d.getUint16(fl); i < n; i++) { const r = fl + 2 + i * 6; if (d.getUint32(r) !== 0x6b65726e) continue; const f = fl + d.getUint16(r + 4); for (let j = 0, m = d.getUint16(f + 2); j < m; j++) use.add(d.getUint16(f + 4 + j * 2)); }
    const cover = (o: number, g: number): number => { const n = d.getUint16(o + 2); if (d.getUint16(o) === 1) { for (let i = 0; i < n; i++) if (d.getUint16(o + 4 + i * 2) === g) return i; return -1; } for (let i = 0; i < n; i++) { const r = o + 4 + i * 6, s = d.getUint16(r); if (g >= s && g <= d.getUint16(r + 2)) return d.getUint16(r + 4) + g - s; } return -1; };
    const cls = (o: number, g: number): number => { if (d.getUint16(o) === 1) { const s = d.getUint16(o + 2), n = d.getUint16(o + 4); return g >= s && g < s + n ? d.getUint16(o + 6 + (g - s) * 2) : 0; } for (let i = 0, n = d.getUint16(o + 2); i < n; i++) { const r = o + 4 + i * 6; if (g >= d.getUint16(r) && g <= d.getUint16(r + 2)) return d.getUint16(r + 4); } return 0; };
    const bits = (v: number) => { let c = 0; for (; v; v >>= 1) c += v & 1; return c; }, adv = (o: number, f: number) => (f & 4 ? d.getInt16(o + 2 * bits(f & 3)) : 0);
    for (const l of [...use].sort((x, y) => x - y)) {
      const L = ll + d.getUint16(ll + 2 + l * 2), ty = d.getUint16(L);
      for (let i = 0, n = d.getUint16(L + 4); i < n; i++) {
        let o = L + d.getUint16(L + 6 + i * 2), t = ty; if (t === 9) { t = d.getUint16(o + 2); o += d.getUint32(o + 4); } if (t !== 2) continue;
        const c = cover(o + d.getUint16(o + 2), g0); if (c < 0) continue; const f1 = d.getUint16(o + 4), sz = 2 * (bits(f1) + bits(d.getUint16(o + 6)));
        if (d.getUint16(o) === 1) { const s = o + d.getUint16(o + 10 + c * 2); for (let j = 0, m = d.getUint16(s); j < m; j++) { const r = s + 2 + j * (2 + sz); if (d.getUint16(r) === g1) return adv(r + 2, f1); } } else return adv(o + 16 + (cls(o + d.getUint16(o + 8), g0) * d.getUint16(o + 14) + cls(o + d.getUint16(o + 10), g1)) * sz, f1);
      }
    }
    return 0;
  }
  /** Contours as polylines, 1 = cap height. */
  loops(ch: string): P[][] {
    const { pts, ends } = this.outline(ch), out: P[][] = [], k = 1 / this.cap; let s = 0;
    for (const e of ends) {
      const c = pts.slice(s, e + 1), full: Pt[] = []; s = e + 1; if (c.length < 3) continue;
      c.forEach((p, i) => { const q = c[(i + 1) % c.length]!; full.push(p); if (!p.on && !q.on) full.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, on: true }); });
      const f0 = full.findIndex((p) => p.on), r = [...full.slice(f0), ...full.slice(0, f0)], l: P[] = [];
      r.forEach((p, i) => {
        if (p.on) { l.push([p.x * k, p.y * k]); return; }
        const a = r[i - 1]!, b = r[(i + 1) % r.length]!, n = Math.max(1, Math.min(8, Math.ceil(Math.sqrt((Math.hypot(a.x - 2 * p.x + b.x, a.y - 2 * p.y + b.y) * k) / 4 / TOL)))); for (let j = 1; j < n; j++) { const t = j / n, u = 1 - t; l.push([(u * u * a.x + 2 * u * t * p.x + t * t * b.x) * k, (u * u * a.y + 2 * u * t * p.y + t * t * b.y) * k]); }
      });
      // points on a straight line carry nothing
      const m = l.filter((p, i) => { const a = l[(i + l.length - 1) % l.length]!, b = l[(i + 1) % l.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L > TOL * 0.25; }); if (m.length > 2) out.push(m);
    }
    return out;
  }
}

const U = 400;
/** A glyph as it stands in the data files. */ export const glyph = (f: Font, ch: string): string => { const q = (v: number) => Math.round(v * U); return `${JSON.stringify(ch)}: [${q(f.outline(ch).adv / f.cap)}, '${f.loops(ch).map((c) => c.map((p) => `${q(p[0])},${q(p[1])}`).join(' ')).join('|')}']`; };
if (import.meta.main) {
const out: string[] = []; let pairs = 0, points = 0;
for (const [name, file, axes, chars] of CUTS) {
  const f = new Font(await Bun.file(join(ROOT, 'public/fonts', file)).arrayBuffer(), axes), g: string[] = [], kern: string[] = [], q = (v: number) => Math.round(v * U);
  for (const ch of chars) { const l = f.loops(ch); points += l.reduce((a, b) => a + b.length, 0); g.push(`${JSON.stringify(ch)}: [${q(f.outline(ch).adv / f.cap)}, '${l.map((c) => c.map((p) => `${q(p[0])},${q(p[1])}`).join(' ')).join('|')}']`); }
  for (const a of chars) for (const b of chars) { const v = q(f.kern(a, b) / f.cap); if (Math.abs(v) >= 6) { kern.push(`${JSON.stringify(a + b)}: ${v}`); pairs++; } }
  out.push(`  ${name}: { space: ${q(f.outline(' ').adv / f.cap)}, g: { ${g.join(', ')} }, k: { ${kern.join(', ')} } },`);
}
const text = `/**\n * Written by tools/landmarks/letters.ts, do not edit. Letter outlines of Cinzel, Libre Caslon Display, Alfa Slab One, Archivo, Jost\n * and Oswald (SIL Open Font License 1.1, see docs/credits/signs.md); ${U} units = cap height: [advance, 'x,y x,y …|next loop'].\n */\nexport interface Cut { space: number; g: Record<string, [number, string]>; /** Pair kerning. */ k: Record<string, number> }\nexport const UNIT = ${U};\nexport const CUTS = {\n${out.join('\n')}\n} satisfies Record<string, Cut>;\nexport type CutName = keyof typeof CUTS;\n`;
await Bun.write(join(ROOT, 'src/models/landmarks/letters-data.ts'), text);
console.log(`${CUTS.length} cuts, ${points} points, ${pairs} kerning pairs, ${(text.length / 1024).toFixed(0)} KB`);
}
