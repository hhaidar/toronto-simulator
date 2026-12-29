/**
 * The names on top of the towers, as one mesh for the whole city: plain letters in our own typefaces and in the colours of the real signs, lit after
 * dark. No emblems: where a bank shows one there is a plain disc or a plain board. The walls are looked up in the baked city, so a name moves with its
 * tower; letters on a curved front turn one by one.
 */
import { DOWNTOWN } from '../../shared/sheets.ts';
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { BuildingsFile } from '../../shared/city-types.ts';
import { letters, lettersWidth, peaks, Plane, type CutName } from './letters.ts';
import { L } from './mats.ts';

const lamp = (id: string, color: [number, number, number], emissive: [number, number, number], emit: number) => defineMaterial(`lm.name.${id}`, { color, rough: 0.42, emissive, emit, channel: Emit.Night });
const INK = {
  white: L.letterWhite, red: lamp('red', [0.72, 0.02, 0.04], [1, 0.045, 0.05], 3.4), blue: lamp('blue', [0.01, 0.14, 0.5], [0.1, 0.38, 1], 3.2), azure: lamp('azure', [0.02, 0.47, 0.77], [0.08, 0.55, 1], 3), navy: lamp('navy', [0.04, 0.045, 0.16], [0.42, 0.5, 1], 1.7),
  green: lamp('green', [0.01, 0.36, 0.13], [0.03, 0.72, 0.22], 1.5), gold: lamp('gold', [0.86, 0.52, 0.07], [1, 0.62, 0.14], 2.6), cream: lamp('cream', [0.93, 0.88, 0.74], [1, 0.86, 0.56], 3),
  /** Edges of letters and boards. */ side: defineMaterial('lm.name.side', { color: [0.3, 0.31, 0.32], rough: 0.5, metal: 0.5 }),
};
type Ink = keyof typeof INK;
const BEARING = { N: 0, E: 90, S: 180, W: 270 } as const;

export interface TowerName {
  /** OpenStreetMap id of the building, as in buildings.json. */ of: string;
  t: string; cut: CutName; ink: Ink; /** Height of the capitals, metres. */ h: number;
  /** Which way the walls look: compass points of the street grid, or degrees clockwise from its north. */ on: (keyof typeof BEARING | number)[];
  /** Along the wall: -1 = at its left end as you read it, 0 = in the middle, 1 = at its right end. */ u?: number;
  /** Metres from the top of the wall down to the top of the letters. */ drop?: number;
  /** The wall must reach at least this high; for towers with a lower and a higher roof. */ top?: number;
  /** Several walls look that way: the one nearest to this place. */ by?: V2;
  /** Hung by hand, where a wall leans or a screen of glass carries the letters: middle of the line, foot of the letters, bearing. */ spots?: readonly (readonly [x: number, y: number, z: number, deg: number])[];
  track?: number; sx?: number;
  /** A plain disc: colour, radius and place of its middle, in cap heights from the left end (or, with `after`, the right end) of the line and up from its foot. */ disc?: { ink: Ink; r: number; x: number; y: number; after?: boolean; /** with two peaks over a bar in white */ peaks?: true };
  /** A last letter in another colour. */ tail?: [string, Ink];
  /** Board behind the letters, this much larger than them on every side, in cap heights. */ board?: readonly [Ink, number];
  /** Thickness, metres. */ deep?: number;
}

const TD = { t: 'TD', cut: 'black', ink: 'white', board: ['green', 0.42], track: 0.02 } as const;
export const TOWER_NAMES: TowerName[] = [
  { of: 'w27767627', t: 'BMO', cut: 'roman', ink: 'azure', h: 4, on: ['S', 'W', 'E', 'N'], u: -1, drop: 2.6, disc: { ink: 'red', r: 0.68, x: 0.92, y: 0.5, after: true, peaks: true } },
  { of: 'w366234303', t: 'S', cut: 'black', ink: 'white', h: 6, on: [], spots: [[201.4, 266, -269.8, 0], [181.8, 266, -192.3, 180]] }, { of: 'w366234303', t: 'Scotiabank', cut: 'sans', ink: 'white', h: 1.1, on: [], spots: [[201.4, 262.9, -269.8, 0], [181.8, 262.9, -192.3, 180]] },
  { of: 'w176969075', t: 'Scotiabank', cut: 'black', ink: 'red', h: 2.6, on: ['N', 'W'], u: -1 },
  { of: 'w680567507', t: 'CIBC', cut: 'black', ink: 'red', h: 3.4, on: ['S', 'E'], u: 0.8, drop: 3.6, top: 236 },
  { of: 'w27767634', ...TD, h: 3.5, on: ['S'], u: -0.96, drop: 2.6 }, { of: 'w141693951', ...TD, h: 3.5, on: ['N'], u: 0.96, drop: 2.6 }, { of: 'w686163960', ...TD, h: 4.4, on: [], spots: [[-353, 222.5, 130.4, 180], [-353, 222.5, 90.5, 0], [-363.1, 222.5, 108, 270], [-304.6, 176, 110.4, 90]] },
  { of: 'w44076453', t: 'RBC', cut: 'black', ink: 'white', h: 3, on: ['S', 'N'], u: -0.92, drop: 3, top: 175, board: ['blue', 0.5] }, { of: 'w231268036', t: 'RBC', cut: 'black', ink: 'white', h: 2.6, on: ['S', 'N'], u: -0.92, drop: 2.6, board: ['blue', 0.5] },
  { of: 'w25108215', t: 'KPMG', cut: 'black', ink: 'white', h: 3.4, on: ['N', 'S', 'W'], u: -0.7, drop: 2.6 }, { of: 'w300884213', t: 'Deloitte', cut: 'sans', ink: 'white', h: 3, on: ['N', 'S', 'E'], u: -0.7, drop: 2.6, tail: ['.', 'green'] },
  { of: 'w367347131', t: 'EY', cut: 'black', ink: 'gold', h: 4, on: ['E', 'S'], u: 0.7, drop: 3, top: 180 },
  { of: 'w301418957', t: 'Sun Life', cut: 'sans', ink: 'cream', h: 2.8, on: ['S', 'N'], u: -0.75, drop: 6.4, top: 150, by: [-134, 612], disc: { ink: 'gold', r: 0.62, x: 1.5, y: 1.9 } },
  { of: 'w34320502', t: 'pwc', cut: 'black', ink: 'white', h: 3, on: ['S'], u: -0.95, drop: 2, top: 113 }, { of: 'w34320500', t: 'TELUS', cut: 'sans', ink: 'white', h: 2.8, on: [], spots: [[-85, 127.8, 360.5, 0], [-127, 127.8, 400.1, 180]] },
  { of: 'w231284912', t: 'Marsh McLennan', cut: 'sans', ink: 'white', h: 1.5, on: ['W'], u: 0.9, drop: 1.6, by: [-309, 386] }, { of: 'w231284913', t: 'DELTA', cut: 'roman', ink: 'white', h: 2.6, on: ['W', 'E'], u: 0.45, drop: 7, track: 0.06 },
  { of: 'w179297875', t: 'INTERCONTINENTAL', cut: 'roman', ink: 'navy', h: 1.3, on: [225], drop: 3.2, top: 80, sx: 0.92, disc: { ink: 'gold', r: 0.85, x: 7.6, y: 2.1 } }, { of: 'w32742071', t: 'citi', cut: 'sans', ink: 'blue', h: 2.6, on: ['S'], drop: 2.4 },
  { of: 'w25823475', t: 'Bell', cut: 'black', ink: 'white', h: 2.6, on: ['W'], u: -0.8, drop: 1.6 }, { of: 'w219070851', t: 'Sheraton', cut: 'sans', ink: 'white', h: 2.8, on: ['N', 'S'], u: -0.92, drop: 2.2 },
  { of: 'w27767640', t: 'Hilton', cut: 'sans', ink: 'white', h: 2.6, on: ['E', 'W'], drop: 2.2 }, { of: 'w27778414', t: 'Chelsea', cut: 'sans', ink: 'white', h: 2.6, on: ['S', 'N'], drop: 1.2 }, { of: 'w27778689', t: 'DoubleTree', cut: 'sans', ink: 'white', h: 1.7, on: ['E', 'W'], drop: 1, top: 79 },
  { of: 'w61429677', t: 'HYATT REGENCY', cut: 'sans', ink: 'white', h: 1.8, on: ['N'], drop: 1.4, top: 66 }, { of: 'w1364949525', t: 'RIU', cut: 'black', ink: 'red', h: 3.4, on: ['S', 'N'], drop: 1.6, top: 155 },
  { of: 'w34545829', t: 'Marriott', cut: 'sans', ink: 'red', h: 2.6, on: ['S', 'N'], drop: 1.6, top: 47 }, { of: 'w59259573', t: 'NOVOTEL', cut: 'sans', ink: 'white', h: 1.6, on: ['S', 'N'], drop: 0.8, top: 30 },
  { of: 'w62255451', t: 'NOBU', cut: 'light', ink: 'white', h: 2.4, on: ['N', 'S'], drop: 1.6, top: 150, track: 0.12 },
];

/** A stretch of wall that looks one way, from its left end to its right as you stand in front of it. */
interface Run { pts: V2[]; len: number; out: number; top: number }
const dist = (a: V2, b: V2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Every run of an outline that looks towards the bearing `deg`, within 35 degrees. */
function runs(o: number[], deg: number, top: number): Run[] {
  const n = o.length / 2, p = (i: number): V2 => [o[2 * (i % n)]!, o[2 * (i % n) + 1]!], a = (deg * Math.PI) / 180, sx = Math.sin(a), sz = -Math.cos(a); let area = 0; for (let i = 0; i < n; i++) { const q = p(i), r = p(i + 1); area += q[0] * r[1] - r[0] * q[1]; }
  const s = area > 0 ? 1 : -1, ok = Array.from({ length: n }, (_, i) => { const q = p(i), r = p(i + 1), l = dist(q, r) || 1; return (((r[1] - q[1]) * sx - (r[0] - q[0]) * sz) / l) * s > 0.82; }), out: Run[] = [];
  const first = ok.indexOf(false); for (let k = 0; k < n; k++) { const i = (Math.max(0, first) + k) % n; if (!ok[i] || (k > 0 && ok[(i + n - 1) % n])) continue; const pts = [p(i)]; let j = i; do { j = (j + 1) % n; pts.push(p(j)); } while (ok[j] && j !== i);
    // the reader's right is up x outward = (sz, -sx) on the plan
    if ((pts.at(-1)![0] - pts[0]![0]) * sz - (pts.at(-1)![1] - pts[0]![1]) * sx < 0) pts.reverse(); let len = 0, far = 0; for (let m = 1; m < pts.length; m++) { const l = dist(pts[m - 1]!, pts[m]!); len += l; far += (l * ((pts[m - 1]![0] + pts[m]![0]) * sx + (pts[m - 1]![1] + pts[m]![1]) * sz)) / 2; } out.push({ pts, len, out: far / (len || 1), top }); }
  return out;
}
const along = (r: Run, s: number): V2 => { let k = 1, left = Math.max(0, Math.min(r.len, s)); for (; k < r.pts.length - 1; k++) { const l = dist(r.pts[k - 1]!, r.pts[k]!); if (left <= l) break; left -= l; } const a = r.pts[k - 1]!, b = r.pts[k]!, t = left / (dist(a, b) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
/** Flat sheet over the wall between s0 and s1 of a run, standing clear of whatever bulges out in between. */
function sheet(r: Run, s0: number, s1: number, y: number): Plane {
  const a = along(r, s0), b = along(r, s1), l = dist(a, b) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let clear = 0; for (let k = 1; k < 8; k++) { const q = along(r, s0 + ((s1 - s0) * k) / 8); clear = Math.max(clear, (q[0] - a[0]) * -uz + (q[1] - a[1]) * ux); }
  return new Plane([a[0] - uz * clear, y, a[1] + ux * clear], [ux, 0, uz], [0, 1, 0]);
}
const far = (r: Run, p: V2): number => dist(along(r, r.len / 2), p);
/** The bit of wall behind a line hung by hand. */
const spot = ([x, y, z, deg]: readonly [number, number, number, number], n: TowerName, wide: number): Run => { const a = (deg * Math.PI) / 180, h = wide / 2, rx = -Math.cos(a) * h, rz = -Math.sin(a) * h; return { pts: [[x - rx, z - rz], [x + rx, z + rz]], len: wide, out: 0, top: y + n.h + (n.drop ?? 2.4) }; };
/** The wall a name hangs on: of all that are high and wide enough, the one that stands furthest out (a long one may lie a little deeper). */
function wall(parts: BuildingsFile['buildings'], n: TowerName, deg: number, width: number): Run | null {
  const high = Math.max(...parts.map((b) => b.y1)), fit = (min: number) => parts.filter((b) => !b.crest && b.y1 >= min && b.y1 - b.y0 > n.h + (n.drop ?? 2.4)).flatMap((b) => runs(b.outer, deg, b.y1)).filter((r) => r.len >= width + 0.6);
  return (n.top ? fit(n.top) : [0.97, 0.9, 0.7].map((q) => fit(high * q)).find((l) => l.length) ?? []).sort((a, b) => (n.by ? far(a, n.by) - far(b, n.by) : b.out + Math.min(b.len, 50) * 0.08 - a.out - Math.min(a.len, 50) * 0.08))[0] ?? null;
}

/** All names as one mesh in world coordinates. Tells which signs found no wall in `lost`. */
export function buildTowerNames(city: BuildingsFile, lost: string[] = []): Geo {
  const g = new Geo(), of = new Map<string, BuildingsFile['buildings']>(); for (const b of city.buildings) if (b.osm) { const l = of.get(b.osm); if (l) l.push(b); else of.set(b.osm, [b]); }
  for (const n of TOWER_NAMES) for (const side of [...n.on, ...(n.spots ?? [])]) {
    const W = lettersWidth(n.cut, n.t, n.h, n.track, n.sx), pad = n.board ? n.board[1] * n.h : 0, disc = n.disc && n.disc.after ? (n.disc.x + n.disc.r) * n.h : 0, wide = W + 2 * pad + disc, parts = of.get(n.of), r = parts && (typeof side === 'object' ? spot(side, n, wide) : wall(parts, n, typeof side === 'number' ? side : BEARING[side], wide)); if (!r) { lost.push(`${n.t} ${String(side)}`); continue; }
    const m = Math.min(1.2, (r.len - wide) / 2), s0 = m + (((n.u ?? 0) + 1) / 2) * (r.len - 2 * m - wide) + pad, y = r.top - (n.drop ?? 2.4) - n.h, deep = n.deep ?? 0.42, d = n.board ? 0.5 : 0, o = { depth: deep, d, track: n.track, side: INK.side, face: INK[n.ink], sx: n.sx, tol: 0.018 }, bent = r.pts.length > 2;
    const f = sheet(r, s0 - pad, s0 + W + pad + disc, y); let x = 0;
    if (n.board) { const a = -pad, b = W + pad, lo = -pad, hi = n.h + pad, c = (u: number, v: number, e: number) => f.p(u + pad, v, e); g.use(INK[n.board[0]]).quad(c(a, lo, d), c(b, lo, d), c(b, hi, d), c(a, hi, d)); g.use(INK.side); for (const [p, q] of [[[a, lo], [b, lo]], [[b, lo], [b, hi]], [[b, hi], [a, hi]], [[a, hi], [a, lo]]] as [V2, V2][]) g.quad(c(p[0], p[1], 0), c(q[0], q[1], 0), c(q[0], q[1], d), c(p[0], p[1], d)); letters(g, f, n.cut, n.t, pad, 0, n.h, { ...o, depth: 0.12 }); continue; }
    if (!bent) letters(g, f, n.cut, n.t, 0, 0, n.h, o);
    else for (let i = 0; i < n.t.length; i++) { const to = lettersWidth(n.cut, n.t.slice(0, i + 1), n.h, n.track, n.sx); if (n.t[i] !== ' ') letters(g, sheet(r, s0 + x, s0 + to, y), n.cut, n.t[i]!, 0, 0, n.h, o); x = to + (n.track ?? 0) * n.h; }
    if (n.tail) { const e = sheet(r, s0 + W, s0 + W + n.h * 0.4, y); letters(g, e, n.cut, n.tail[0], n.h * 0.04, 0, n.h * 1.35, { ...o, face: INK[n.tail[1]] }); }
    if (n.disc) { const q = n.disc, u = (q.after ? W : 0) + q.x * n.h, R = q.r * n.h, e = sheet(r, s0 + u - R, s0 + u + R, y), c = (a: number, d_: number) => e.p(R + Math.cos(a) * R, q.y * n.h + Math.sin(a) * R, d_), N = 28; g.use(INK[q.ink]); const mid = g.v(e.p(R, q.y * n.h, deep), e.n), rim = Array.from({ length: N }, (_, k) => g.v(c((k / N) * Math.PI * 2, deep), e.n)); for (let k = 0; k < N; k++) g.tri(mid, rim[k]!, rim[(k + 1) % N]!); g.use(INK.side); for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2, b = ((k + 1) / N) * Math.PI * 2; g.quad(c(a, 0), c(b, 0), c(b, deep), c(a, deep)); } if (q.peaks) peaks(g, INK.white, (px, py) => e.p(R + px * R, q.y * n.h + py * R, deep + 0.03)); }
  }
  if (DOWNTOWN) spire(g, 159.2, 105.7, 249.6, 4.8); return g;
}
/** The four lit boards round the mast of the TD Canada Trust Tower. */
function spire(g: Geo, x: number, z: number, y: number, w: number): void {
  g.use(INK.side).box(x, y + w / 2, z, w - 0.1, w, w - 0.1);
  for (const [ux, uz] of [[1, 0], [0, -1], [-1, 0], [0, 1]] as V2[]) { const f = new Plane([x - uz * (w / 2) - (ux * w) / 2, y, z + ux * (w / 2) - (uz * w) / 2], [ux, 0, uz], [0, 1, 0]); g.use(INK.green).quad(f.p(0, 0), f.p(w, 0), f.p(w, w), f.p(0, w)); letters(g, f, 'black', 'TD', w / 2, w * 0.27, w * 0.46, { depth: 0.1, d: 0, center: true, face: INK.white, side: INK.side, tol: 0.018 }); }
}
