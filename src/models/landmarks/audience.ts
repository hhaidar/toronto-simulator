/**
 * The golden spectators in the two north corners of the stadium, after "The Audience" by Michael Snow (1989), with the concrete they lean out of:
 * the slab's heavy head, two trays with raised ends, dark recesses behind. The people are own sculptures, made from volumes by
 * tools/landmarks/audience.ts and packed into audience-data.ts; here they are only unpacked and set down.
 * Metres. x to the viewer's right (0 = outer edge of the slab), y up from the head's lower edge, z out of the wall.
 */
import { defineMaterial } from '../../core/materials.ts';
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { boss, reveal, sheet, slab, type Face } from './kit.ts';
import { PEOPLE, STEP, type Packed } from './audience-data.ts';

/**
 * Gold paint on fibreglass, decades outside: eight steps from the soot in the folds to the pale worn tops. Every triangle has one of them.
 * The open, lighter paint mirrors sky and street in its own colour: that is what makes it gold, by day, in the shade and at night. Soot is dull and costs no reflection.
 */
const PAINT: readonly [number, number, number][] = [[0.309, 0.233, 0.11], [0.387, 0.299, 0.155], [0.462, 0.365, 0.201], [0.544, 0.437, 0.252], [0.633, 0.518, 0.31], [0.732, 0.608, 0.376], [0.842, 0.709, 0.451], [0.964, 0.823, 0.536]];
const GOLD = PAINT.map((color, i) => defineMaterial(`lm.audience.gold${i}`, { color, rough: i < 2 ? 0.8 : i < 3 ? 0.5 : 0.3, metal: i < 2 ? 0.05 : i < 3 ? 0.4 : 0.72 }));

/** hw, ht: width below and height of the head; hp: how far head and trays stand out; k: rake (x per y); th, te: raked and upright end walls. Trays: xi, xo = inner and outer corner below, yb, yp = foot and top of the front wall, ye = top of the end walls. */
const SLAB = { hw: 14.8, ht: 12, hp: 3.415, k: 0.594, th: 0.477, te: 0.429, U: { xi: -12.81, xo: -3.527, yp: -3.718, yb: -4.827, ye: -2.008 }, L: { xi: -15.137, xo: -3.561, yp: -7.707, yb: -8.815, ye: -6.323 } } as const;
const FLOOR = 0.5, DEEP = 1.6;
type Tray = typeof SLAB.U | typeof SLAB.L;
/** Inner side of a tray's raked end wall at the height y. */
const raked = (t: Tray, y: number): number => t.xi + SLAB.k * (y - t.yb);
/** Opening in the wall behind a tray, from its floor up to what hangs over it. */
const recess = (t: Tray, top: number): V2[] => { const y = t.yp - FLOOR, e = t.ye; return [[raked(t, y) + SLAB.th, y], [t.xo - SLAB.te, y], [t.xo - SLAB.te, top], [raked(t, e) + SLAB.th + (top - e) * SLAB.k, top]]; };
const mirror = (p: V2[], ne: boolean, u0: number): V2[] => (ne ? p.map(([x, y]) => [-x, y] as V2).reverse() : p.map(([x, y]) => [u0 + x, y] as V2));

/** The two openings in the wall, in the (u, v) of the face; the outer edge of the slab is at u0, the head's lower edge at v0. */
export const nooks = (ne: boolean, u0: number, v0: number): V2[][] => [recess(SLAB.U, 0), recess(SLAB.L, SLAB.U.yb)].map((q) => mirror(q, ne, u0).map(([u, v]) => [u, v + v0] as V2));

/** One bit after the other out of a base64 text. */
function reader(text: string): (n: number) => number {
  const s = atob(text); let at = 0, have = 0, buf = 0; return (n) => { while (have < n) { buf = ((buf & 0xffffff) << 8) | s.charCodeAt(at++); have += 8; } have -= n; return (buf >>> have) & ((1 << n) - 1); };
}
/** Corners in the order of their first use, then triangles that each hang on an edge of one of the last fifteen (see pack in tools/landmarks/audience.ts). */
function unpack(g: Geo, [nv, nt, text]: Packed, o: Readonly<V3>, set: (x: number, y: number, z: number) => V3): void {
  const bit = reader(text), P: V3[] = [], N: V3[] = [], F = 1 / 63.5; for (let i = 0; i < nv; i++) {
    const p = set(o[0] + bit(11) * STEP, o[1] + bit(11) * STEP, o[2] + bit(11) * STEP), a = bit(7) * F - 1, b = bit(7) * F - 1, c = 1 - Math.abs(a) - Math.abs(b), q = Math.max(0, -c), x = a + (a < 0 ? q : -q), y = b + (b < 0 ? q : -q), l = Math.hypot(x, y, c) || 1, z0 = set(0, 0, 0), n = set(x / l, y / l, c / l); P.push(p); N.push([n[0] - z0[0], n[1] - z0[1], n[2] - z0[2]]);
  }
  const edges: [number, number][] = [], seen: number[] = [], made = new Map<number, number>(); let next = 0, at = 0;
  const corner = (code: number): number => { const v = code === 0 ? next++ : code < 15 ? seen[seen.length - code]! : bit(11); if (code === 0 || code === 15) seen.push(v); return v; };
  const point = (i: number, m: number): number => { const k = i * 8 + m; let v = made.get(k); if (v === undefined) { v = g.use(GOLD[m]!).v(P[i]!, N[i]!, 0, 0); made.set(k, v); } return v; };
  while (at < nt) {
    const e = bit(4); let a: number, b: number; if (e === 15) { a = corner(bit(4)); b = corner(bit(4)); } else [a, b] = edges[edges.length - 1 - e]!; const c = corner(bit(4)), m = bit(3);
    if (e === 15) edges.push([b, a]); edges.push([a, c], [c, b]); g.tri(point(a, m), point(b, m), point(c, m)); at++;
  }
}

/**
 * Everything that stands out of the slab. `f` is the plane of the wall, u0 and v0 as in `nooks`; `mats`: the building's own concrete.
 * The far level carries the shadows of the near one, so its people stay inside the skin of the near ones.
 */
export function audience(g: Geo, hi: boolean, f: Face, ne: boolean, u0: number, v0: number, mats: { wall: number; light: number; shade: number; joint: number }): void {
  const S = SLAB, on = (...p: V2[]): V2[] => mirror(p, ne, u0).map(([u, v]) => [u, v + v0] as V2), z = S.hp;
  g.use(mats.wall); boss(g, f, on([-S.hw, 0], [0, 0], [0, S.ht], [-8.3, S.ht], [-8.3, S.ht - 0.4]), 0, z);
  for (const t of [S.U, S.L]) {
    const { xi, xo, yb, yp, ye } = t, fl = yp - FLOOR, x = (y: number) => raked(t, y);
    g.use(mats.light); boss(g, f, on([xi, yb], [x(yb) + S.th, yb], [x(ye) + S.th, ye], [x(ye), ye]), 0, z); boss(g, f, on([xo - S.te, yb], [xo, yb], [xo, ye], [xo - S.te, ye]), 0, z);
    boss(g, f, on([x(yb) + S.th, yb], [xo - S.te, yb], [xo - S.te, yp], [x(yp) + S.th, yp]), z - 0.45, z); g.use(mats.shade); boss(g, f, on([x(yb) + S.th, yb], [xo - S.te, yb], [xo - S.te, fl], [x(fl) + S.th, fl]), 0, z - 0.45, [], false);
  }
  g.use(mats.shade); for (const n of nooks(ne, u0, v0)) { reveal(g, f, n, 0, -DEEP); sheet(g, f, n, [], -DEEP); }
  if (hi) { // joints of the formwork on the head
    g.use(mats.joint); const line = (a: V2, b: V2): void => { const [p, q] = on(a, b) as [V2, V2]; if (Math.abs(p[1] - q[1]) < 0.01) slab(g, f, Math.min(p[0], q[0]), p[1], Math.max(p[0], q[0]), p[1] + 0.045, z, z + 0.012, 'lrtb'); else sheet(g, f, on(a, [a[0] + 0.055, a[1]], [b[0] + 0.055, b[1]], b), [], z + 0.012); };
    line([-8.1, 1.8], [-1.6, 1.8]); line([-8.1, 1.8], [-3.6, 9.4]); line([-1.655, 1.8], [-1.655, 9.4]); line([-14.55, 0.42], [0, 0.42]);
  }
  for (const p of PEOPLE) if (p.ne === ne) unpack(g, hi ? p.near : p.far, p.at, (x, y, d) => f.p((ne ? 0 : u0) + x, v0 + y, d));
}
