/**
 * Knox College, 1911-15, Chapman and McGiffin: grey rubble with limestone dressings about two courts between St. George Street and the circle. To the street a great gate tower with an oriel,
 * to the circle a low front with a deep pointed arch between the chapel, whose bell tower rises over its south end, and the library. An open cloister joins the two sides across the middle.
 * Plan after OpenStreetMap, heights after its building parts and photographs. Model axes: x east, z south.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { CH, battlement, buttress, door, hood, lancet, pierced, win, type Hole } from './church-kit.ts';
import { Face, clean, lookFrom, rect, reveal, ringRect, sheet, slab, steps } from './kit.ts';
import { GL } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { HALL } from './uoft-brick.ts';
import { GO, KNOX as T, dormers, flat, flatRoof, gable, heads, ridge, string, turret, walled } from './uoft-gothic.ts';

const OX = -432, OZ = 721, EAVE = 12.4, TOP = 17.7, ROWS = [0.6, 3.1, 6.3, 9.5];
const F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz, 0);
/** Rooms: four rows of windows at these places, two lights and one in turn. */
const rooms = (us: readonly (readonly [number, number])[], rows: readonly number[] = ROWS): Hole[] => rows.flatMap((v, r) => us.map(([u, n]) => flat(u, v, n, r || rows.length < 4 ? 1.75 : 1.2)));

function range(g: Geo, hi: boolean, f: Face, holes: readonly Hole[], low = 0): void { walled(g, f, hi, T, rect(0, low, f.len, EAVE), holes); if (!hi) return; string(g, f, 0, f.len, EAVE - 0.75, T.trim); string(g, f, 0, f.len, 2.55, T.trim, 0.24, 0.12); }

/** The gate tower on St. George Street. */
function gate(g: Geo, hi: boolean): void {
  const x0 = -32.3, x1 = -19.5, z0 = -6.4, z1 = 5.4, H = 21, c = (z1 - z0) / 2, R = ringRect(x0, z0, x1, z1), faces = Face.ring(R);
  for (const f of faces) {
    const west = f.nx < -0.5, east = f.nx > 0.5, m = f.len / 2, hole: Hole[] = [win(m, 2.05, 14.9, 16.6, { k: 0.5, lights: 3, head: 'none', depth: 0.3, label: 0.16, bars: 0, glass: GL.warm })];
    if (east) hole.push(...rooms([[m, 2]], [6.3, 9.5]), win(m, 2.4, 0.15, 2.6, { k: 0.7, glass: CH.dark, depth: 0.8, bars: 0, sill: false }));
    const arch = lancet(m, 3.3, 1.3, 3.3, 0.72, hi ? 6 : 2); g.use(T.wall);
    if (west) { for (const s of [-1, 1]) for (const v of [9.4, 14.4]) hole.push(win(m + s * 4.45, 0.55, v, v + 1.6, { k: v > 12 ? 0.5 : 0, label: v > 12 ? 0.12 : 0, bars: 0, depth: 0.25, glass: GL.dim })); }
    if (west && hi) { // the gate: an arch of many mouldings, an iron grille before warm glass
      const T2 = { ...T }, out = rect(0, 0, f.len, H), parts: V2[][] = [arch, ...hole.map((q) => (q.is === 'win' ? lancet(q.c, q.w, q.v0, q.vs, q.k, q.w < 0.8 ? 2 : q.w < 2 ? 3 : 4) : arch))]; g.use(T.wall); sheet(g, f, out, parts); pierced(g, f, hi, T2, [], hole);
      for (let i = 0; i < 4; i++) { const w = 3.3 - i * 0.24, d = -i * 0.2; g.use(T.trim); reveal(g, f, lancet(m, w, 1.3, 3.3, (3.3 * 0.72 - i * 0.12) / w, 6), d, d - 0.2, true); hood(g, f, m, w - 0.24, 3.3, (3.3 * 0.72 - (i + 1) * 0.12) / (w - 0.24), 0, 0.12, d - 0.2, d - 0.2, 6); for (const s of [-1, 1]) slab(g, f, m + s * (w / 2 - 0.06) - 0.06, 1.3, m + s * (w / 2 - 0.06) + 0.06, 3.3, d - 0.4, d - 0.2, 'tb'); }
      hood(g, f, m, 3.3, 3.3, 0.72, 0.02, 0.24, 0.14, 0, 6); const w = 2.34, k = (3.3 * 0.72 - 0.48) / w; g.use(GL.lobby); sheet(g, f, lancet(m, w, 1.3, 3.3, k, 6), [], -0.95); g.use(HALL.iron); for (let i = 1; i < 9; i++) slab(g, f, m - w / 2 + (i * w) / 9 - 0.018, 1.3, m - w / 2 + (i * w) / 9 + 0.018, 4.1, -0.94, -0.88, 'tb'); for (const v of [1.5, 2.2, 2.9, 3.5]) slab(g, f, m - w / 2, v, m + w / 2, v + 0.05, -0.94, -0.87, 'lr'); g.use(T.trim); g.quad(f.p(m - 1.65, 1.3, 0), f.p(m + 1.65, 1.3, 0), f.p(m + 1.65, 1.3, -0.95), f.p(m - 1.65, 1.3, -0.95));
    } else { walled(g, f, hi, T, rect(0, 0, f.len, H), hole); if (west) { g.use(GL.lobby); sheet(g, f, arch, [], 0.05); } }
    if (hi) heads(g, f, 3.1, f.len - 3.1, 18.3, 1.5, T.trim); if (hi && west) { string(g, f, 3.1, f.len - 3.1, 12.7, T.trim); string(g, f, 3.1, f.len - 3.1, 7.6, T.trim); }
    // two deep buttresses at every corner, panelled in pale stone above
    if (west || !east) for (const u of west ? [0.45, 2.45, f.len - 2.45, f.len - 0.45] : f.nz < 0 ? [f.len - 0.45, f.len - 2.45, 0.6] : [0.45, 2.45, f.len - 0.6]) { buttress(g, f, u - 0.42, u + 0.42, west ? 0 : 11, [{ y: west ? 10.6 : 11.2, p: 0.95, slope: 0.7 }, { y: 16, p: 0.6, slope: 0.6 }], T, hi); g.use(T.trim); slab(g, f, u - 0.3, 16.5, u + 0.3, 19.7, 0, 0.32, 'b'); }
    if (west) { // the oriel: shield, four lights, a little battlement
      const w = 1.95, D = 0.95, P = [[m - w, 0], [m - w + 0.62, D], [m + w - 0.62, D], [m + w, 0]] as const; for (let i = 0; i < 3; i++) { const [a, d0] = P[i]!, [b, d1] = P[i + 1]!, A = f.p(a, 0, d0), B = f.p(b, 0, d1), q = F(A[0], A[2], B[0], B[2]), S = { ...T, wall: T.trim }; pierced(g, q, hi, S, rect(0, 7.6, q.len, 14.5), [win(q.len / 2, i === 1 ? 2.45 : 0.72, 10.2, 12.2, { k: 0.5, lights: i === 1 ? 4 : 1, head: 'none', label: 0, bars: 0, depth: 0.16, glass: GL.warm, sill: false })]); if (hi) { string(g, q, 0, q.len, 9.8, HALL.soot, 0.2, 0.12); string(g, q, 0, q.len, 12.75, HALL.soot, 0.2, 0.12); g.use(T.trim); for (const e of i === 1 ? [0, q.len / 2 - 0.35, q.len - 0.7] : [0.02]) slab(g, q, e, 14.5, e + 0.7, 14.85, -0.2, 0); } }
      g.use(T.trim); const Y = (v: number, up: boolean): void => { const r = P.map(([u, d]) => f.p(u, v, d)); if (up) g.quad(r[0]!, r[1]!, r[2]!, r[3]!); else g.quad(r[3]!, r[2]!, r[1]!, r[0]!); }; Y(14.5, true); Y(7.6, false); if (hi) { slab(g, f, m - 0.42, 8.15, m + 0.42, 9.45, D, D + 0.07); g.use(HALL.soot); slab(g, f, m - 0.28, 8.3, m + 0.28, 9.3, D + 0.07, D + 0.12); g.use(HALL.iron); for (const s of [-1, 1]) slab(g, f, m + s * 2.15 - 0.13, 3.0, m + s * 2.15 + 0.13, 3.7, 0.06, 0.34, ''); }
      // terrace and steps
      g.use(HALL.stone); slab(g, f, m - 3, 0.1, m + 3, 1.28, 0, 2.4, 'b'); steps(g, f, m - 2.4, m + 2.4, 0.15, 6, 0.19, 0.36, 2.4); for (const s of [-1, 1]) slab(g, f, m + s * 2.7 - 0.3, 0.1, m + s * 2.7 + 0.3, 1.5, 2.4, 4.7, 'b');
    }
  }
  g.use(HALL.roof); g.cap(R, H - 0.6); battlement(g, R, H, T, { low: 0.35, h: 0.6, w: 1.9, t: 0.45, hi }); for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) { const r = ringRect(x < -25 ? x - 0.05 : x - 2.85, z < 0 ? z - 0.05 : z - 2.85, x < -25 ? x + 2.85 : x + 0.05, z < 0 ? z + 2.85 : z + 0.05); g.use(T.wall); g.extrude(r, H - 0.6, 22.2, { bottom: false }); battlement(g, r, 22.2, T, { low: 0.2, h: 0.55, w: 0.8, t: 0.35, hi }); }
}

/** Bell tower: four stone turrets, two louvred openings on every side. */
function belfry(g: Geo, hi: boolean): void {
  const x0 = 19.5, x1 = 27.3, z0 = 27.2, z1 = 35, H = 24, R = ringRect(x0, z0, x1, z1);
  for (const f of Face.ring(R)) { const m = f.len / 2; walled(g, f, hi, T, rect(0, 10, f.len, H), [-1, 1].map((s) => win(m + s * 0.98, 1.4, 18.7, 21.3, { k: 0.8, fill: 'louvres', lights: 2, depth: 0.45, label: 0.16 }))); g.use(T.trim); if (hi) { slab(g, f, m - 2.05, 18.1, m + 2.05, 18.35, 0, 0.16); slab(g, f, m - 0.12, 18.35, m + 0.12, 22.9, 0, 0.12); for (const s of [-1, 1]) slab(g, f, m + s * 1.95 - 0.12, 18.35, m + s * 1.95 + 0.12, 22.9, 0, 0.12); string(g, f, 1, f.len - 1, 22.95, T.trim); } }
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) { g.use(T.wall); const q = 0.98; g.box(x, 17.2, z, q * 2, 14.4, q * 2, hi ? 'yY' : 'y'); if (hi) { g.use(T.trim); for (const f of Face.ring(ringRect(x - q, z - q, x + q, z + q))) { g.quad(f.p(0, 19.1, 0.02), f.p(q * 2, 19.1, 0.02), f.p(q * 2, 19.35, 0.02), f.p(0, 19.35, 0.02)); } } battlement(g, ringRect(x - q, z - q, x + q, z + q), 24.4, T, { low: 0.35, h: 0.45, w: 0.62, t: 0.3, hi }); g.use(HALL.lead); if (hi) g.cap(ringRect(x - q, z - q, x + q, z + q), 24.42); }
  g.use(HALL.roof); g.cap(R, H - 0.4); battlement(g, R, H, T, { low: 0.3, h: 0.5, w: 1.1, t: 0.4, hi });
}

/** Chapel or library: a tall hall with buttresses, a pointed window in every bay, a gable between turrets at both ends. */
function hall(g: Geo, hi: boolean, x0: number, x1: number, z0: number, z1: number, chapel: boolean): void {
  const mid = (x0 + x1) / 2, bays = 6;
  for (const f of [F(x1, z1, x1, z0), F(x0, z0, x0, z1)]) { const east = f.nx > 0, p = (f.len - 2.6) / bays, holes: Hole[] = []; for (let i = 0; i < bays; i++) { const u = 1.3 + (i + 0.5) * p; if (east) { holes.push(win(u, 2.3, 5.2, 8.6, { k: 0.8, lights: 3, depth: 0.4, label: 0.24, bars: 4 }), flat(u, 1.3, 3, 1.5)); } else if (chapel ? i < 2 : i > 2) holes.push(win(u, 2.3, 8.1, 9.6, { k: 0.72, lights: 3, depth: 0.35, label: 0.2, bars: 2, head: 'none' })); }
    walled(g, f, hi, T, rect(0, 0, f.len, EAVE), holes); heads(g, f, 0, f.len, EAVE - 1.25, 1.6, T.trim); if (hi) string(g, f, 0, f.len, EAVE - 0.1, T.trim, 0.24, 0.12); if (hi && east) string(g, f, 0, f.len, 4.1, T.trim, 0.34, 0.2); g.use(T.trim); slab(g, f, 0, EAVE - 0.4, f.len, EAVE + 0.32, -0.5, 0.06, 'lr'); { const b = f.back(-0.5); g.quad(b.p(0, EAVE - 0.4), b.p(b.len, EAVE - 0.4), b.p(b.len, EAVE + 0.32), b.p(0, EAVE + 0.32)); }
    for (let i = 1; i < bays; i++) { const u = 1.3 + i * p; if (east || (chapel ? i < 3 : i > 2)) buttress(g, f, u - 0.42, u + 0.42, east ? 0 : 7, [{ y: 7.2, p: 0.95, slope: 0.7 }, { y: 10.4, p: 0.6, slope: 0.7 }], T, hi); } }
  for (const f of [F(x1, z0, x0, z0), F(x0, z1, x1, z1)]) {
    const north = f.nz < 0, m = f.len / 2, inner = chapel === north;
    if (inner || !chapel) { gable(g, hi, f, 0, f.len, EAVE, TOP + 0.6, T, [win(m, chapel ? 4 : 3.6, chapel ? 8.2 : inner ? 9.6 : 5, chapel ? 10.4 : inner ? 10.5 : 9, { k: 0.66, lights: 5, depth: 0.5, label: 0.3, bars: 3 })]); }
    else { // the great window towards the south: an arch of pale stone from turret to turret, three groups of lights in it
      const W = 8.6, k = 0.62, big = lancet(m, W, 3.9, 9.2, k, hi ? 8 : 3); g.use(T.wall); gable(g, hi, f, 0, f.len, EAVE, TOP + 0.6, T, []); const S = { ...T, wall: T.trim }, q = f.sub(0, f.len, 0, 0.36);
      pierced(g, q, hi, S, big, [win(m, 2.75, 4.3, 10.7, { k: 0.86, lights: 3, depth: 0.3, label: 0.12, bars: 7, sill: false }), ...[-1, 1].map((s) => win(m + s * 2.35, 1.72, 4.3, 8.4, { k: 1.05, lights: 2, depth: 0.3, label: 0.1, bars: 5, sill: false }))]);
      if (hi) { g.use(T.trim); hood(g, f, m, W, 9.2, k, -0.02, 0.3, 0.42, 0, 8); for (const s of [-1, 1]) slab(g, f, m + s * (W / 2 + 0.14) - 0.16, 3.6, m + s * (W / 2 + 0.14) + 0.16, 9.2, 0, 0.42); for (const v of [7.1, 9.6]) slab(g, q, m - 1.36, v, m + 1.36, v + 0.16, -0.3, -0.12); for (const s of [-1, 1]) hood(g, q, m + s * 3.7, 0.5, 7.2, 1.2, 0, 0.09, 0.05, 0, 3); slab(g, f, m - W / 2 - 0.3, 3.55, m + W / 2 + 0.3, 3.9, 0, 0.3); }
    }
  }
  ridge(g, hi, false, mid, (x1 - x0) / 2, z0 + 0.4, z1 - 0.4, EAVE + 0.1, TOP, T, -0.35); for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) turret(g, hi, x, z, 0.95, 15.2, 9.4, T);
}

/** The low front between chapel and library, and the hall behind it. */
function front(g: Geo, hi: boolean): void {
  const x = 28.9, H = 7.3, f = F(x, 9.9, x, -10.8), at = (z: number): number => 9.9 - z; for (const [z, u0, u1] of [[6.7, 0, at(3.6)], [-7.4, at(-4.1), f.len]] as const) { walled(g, f, hi, T, rect(u0, 0, u1, H), [win(at(z), 2.5, 2.3, 4.7, { k: 0.74, lights: 4, depth: 0.45, label: 0.26, bars: 4 })]); heads(g, f, u0, u1, H - 1.15, 1.55, T.trim); if (hi) string(g, f, u0, u1, 1.5, T.trim, 0.3, 0.16); } // the porch between them is open to its own depth
  const p = F(x + 0.75, 3.6, x + 0.75, -4.1), m = p.len / 2, big = lancet(m, 3.5, 1.2, 4.3, 0.68, hi ? 6 : 2), side = 0.75; g.use(T.wall); sheet(g, p, [[0, 0], [p.len, 0], [p.len, 8.1], [m + 1.75, 8.1], [m + 1.75, 9.1], [m - 1.75, 9.1], [m - 1.75, 8.1], [0, 8.1]], [big]); for (const [a, b] of [[F(x, 3.6, x + side, 3.6), 0], [F(x + side, -4.1, x, -4.1), 0]] as const) { void b; sheet(g, a, rect(0, 0, a.len, 8.1)); } { const b = p.back(-0.5); g.quad(b.p(0, H - 0.4, 0), b.p(b.len, H - 0.4, 0), b.p(b.len, 8.1, 0), b.p(0, 8.1, 0)); g.quad(b.p(m - 1.75, 8.1, 0), b.p(m + 1.75, 8.1, 0), b.p(m + 1.75, 9.1, 0), b.p(m - 1.75, 9.1, 0)); }
  g.use(T.trim); for (const [u0, u1, v] of [[0, m - 1.75, 8.1], [m - 1.85, m + 1.85, 9.1], [m + 1.75, p.len, 8.1]] as const) slab(g, p, u0, v, u1, v + 0.15, -0.58, 0.1); reveal(g, p, big, 0, -1.1, true); if (hi) { hood(g, p, m, 3.5, 4.3, 0.68, 0.02, 0.26, 0.14, 0, 6); heads(g, p, 1, p.len - 1, 6.95, 1.4, T.trim); slab(g, p, m - 1.2, 7.55, m + 1.2, 8.85, 0, 0.08); g.use(HALL.soot); slab(g, p, m - 0.36, 7.7, m + 0.36, 8.7, 0.08, 0.17); for (const s of [-1, 1]) slab(g, p, m + s * 0.78 - 0.26, 7.8, m + s * 0.78 + 0.26, 8.5, 0.08, 0.13); }
  pierced(g, p.sub(0, p.len, 0, -1.1), hi, T, big, [win(m, 3.1, 3.5, 4.35, { k: 0.66, lights: 5, depth: 0.16, label: 0, bars: 2, sill: false, glass: CH.amber })]);
  { const s = p.sub(0, p.len, 1.05, -0.15), S = { ...T, wall: T.trim }; pierced(g, s, hi, S, rect(m - 1.74, -0.05, m + 1.74, 2.55), [door(m, 1.35, 1.75, { sill: 0.2, orders: 1, k: 0.6, head: 'oak', door: GO.oak, panes: false, label: 0.1 })]); g.use(T.trim); g.quad(s.p(m - 1.74, 2.55, 0), s.p(m + 1.74, 2.55, 0), s.p(m + 1.74, 2.55, -0.95), s.p(m - 1.74, 2.55, -0.95)); if (hi) { slab(g, s, m - 1.74, 2.45, m + 1.74, 2.62, 0, 0.1); slab(g, s, m - 0.9, 2.62, m + 0.9, 2.95, -0.12, 0); for (const e of [-1.5, 1.5]) slab(g, s, m + e - 0.2, 0.15, m + e + 0.2, 3.2, 0, 0.16, 'b'); } }
  for (const u of [0.1, p.len - 0.1]) { const q = p.p(u, 0, -0.3); turret(g, hi, q[0], q[2], 0.92, 9.6, 5.6, T); }
  g.use(HALL.stone); slab(g, p, m - 2.7, 0.1, m + 2.7, 1.19, 0, 1.3, 'b'); steps(g, p, m - 2.4, m + 2.4, 0.15, 6, 0.173, 0.34, 1.3); for (const s of [-1, 1]) slab(g, p, m + s * 2.68 - 0.27, 0.1, m + s * 2.68 + 0.27, 1.32, 0, 3.6, 'b');
}

function build(hi: boolean): Geo {
  const g = new Geo();
  // St. George Street, north of the gate: the dining hall; south of it rooms
  { const f = F(-31.7, -28.5, -31.7, -6.4), us = [2.6, 6.8, 11, 15.2, 19.4]; range(g, hi, f, [...us.map((u) => win(u, 2.5, 6.2, 8.9, { k: 0.62, lights: 3, depth: 0.35, label: 0.22, bars: 3, head: 'none' })), ...rooms(us.map((u): [number, number] => [u, 3]), [0.6, 3.1])]); if (hi) for (const u of [0.5, 4.7, 8.9, 13.1, 17.3]) buttress(g, f, u - 0.38, u + 0.38, 0, [{ y: 5.6, p: 0.7, slope: 0.5 }, { y: 9.8, p: 0.45, slope: 0.6 }], T, hi); }
  gable(g, hi, F(-20.1, -28.5, -31.7, -28.5), 0, 11.6, EAVE, TOP + 0.5, T, [win(5.8, 3, 7.5, 10.2, { k: 0.66, lights: 4, depth: 0.4, label: 0.26, bars: 3 }), ...rooms([[2.6, 2], [9, 2]], [0.6, 3.1])]); range(g, hi, F(-20.1, -6.4, -20.1, -28.5), rooms([[2.4, 2], [6.2, 2], [10, 2], [13.8, 2], [17.6, 2], [20.6, 1]], [6.3, 9.5]));
  { const f = F(-31.8, 5.4, -31.8, 28.3); range(g, hi, f, rooms([[2, 2], [5.4, 1], [8.2, 2], [11.8, 2], [15.2, 1], [18, 2], [21.2, 2]])); dormers(g, hi, f.sub(0, f.len, 0, -0.35), [5, 11.5, 18], EAVE + 0.35, (TOP - EAVE) / 5.9, T); }
  range(g, hi, F(-19.9, 28.1, -19.9, 5.4), rooms([[2.4, 2], [5.6, 1], [8.6, 2], [12.2, 2], [15.6, 1], [18.6, 2]]));
  // the corner: a gable to each street
  gable(g, hi, F(-32.4, 28.2, -32.4, 39.7), 0, 11.5, EAVE, TOP + 0.5, T, [...rooms([[2.2, 2], [9.2, 2]]), flat(5.7, 13, 2, 1.7)]); { const f = F(-32.4, 28.2, -32.4, 39.7), S = { ...T, wall: T.trim }; for (const [a, d0, b, d1] of [[4.2, 0, 4.7, 0.8], [4.7, 0.8, 6.7, 0.8], [6.7, 0.8, 7.2, 0]] as const) { const A = f.p(a, 0, d0), B = f.p(b, 0, d1), q = F(A[0], A[2], B[0], B[2]); pierced(g, q, hi, S, rect(0, 0, q.len, 11.8), [3.2, 6.4, 9.6].map((v) => win(q.len / 2, q.len > 1.5 ? 1.7 : 0.55, v, v + 1.7, { k: 0, lights: q.len > 1.5 ? 3 : 1, head: 'none', depth: 0.14, label: 0, bars: 0, glass: GL.dim, sill: false }))); } g.use(T.trim); const r = ([[4.2, 0], [4.7, 0.8], [6.7, 0.8], [7.2, 0]] as const).map(([u, d]) => f.p(u, 11.8, d)); g.quad(r[0]!, r[1]!, r[2]!, r[3]!); }
  gable(g, hi, F(-32.4, 39.7, -20.2, 39.7), 0, 12.2, EAVE, TOP + 0.5, T, [...rooms([[2.4, 2], [6.1, 2], [9.8, 2]]), flat(5.1, 13, 2, 1.7), flat(7.1, 13, 2, 1.7)]); sheet(g.use(T.wall), F(-20.2, 39.7, -20.2, 39.4), rect(0, 0, 0.3, EAVE));
  // south side with its stair tower
  { const f = F(-20.2, 39.4, 17.2, 39.4); range(g, hi, f, rooms([[2, 3], [7, 2], [9.8, 2], [12.2, 1], [21.4, 1], [25, 3], [28.4, 1], [31.6, 2], [35.2, 1]])); dormers(g, hi, f.sub(0, f.len, 0, -0.35), [3, 9, 23.5, 31.5], EAVE + 0.35, (TOP - EAVE) / 5.7, T); const x0 = -7.2, x1 = -0.9, z = 40.5, R = ringRect(x0, 33, x1, z); for (const q of Face.ring(R)) { if (q.nz < -0.5) continue; walled(g, q, hi, T, rect(0, 0, q.len, 18.4), q.nz > 0.5 ? [...rooms([[2, 2], [4.4, 2]]), flat(3.1, 14, 2, 1.8)] : []); if (hi) { string(g, q, 0, q.len, EAVE - 0.75, T.trim); string(g, q, 0, q.len, 17.6, T.trim); } } g.use(HALL.roof); g.cap(R, 18.3); battlement(g, R, 18.4, T, { low: 0.4, h: 0.7, w: 1.1, hi }); turret(g, hi, x0 + 0.5, z - 0.5, 0.85, 22.4, 16, T); }
  range(g, hi, F(17.2, 28.1, -19.9, 28.1), rooms([[2.5, 2], [6, 1], [9.4, 2], [13, 2], [16.4, 1], [19.8, 2], [23.4, 2], [27, 1], [30.4, 2], [34, 2]]));
  ridge(g, hi, false, -25.95, 5.85, -28.1, 39.3, EAVE + 0.05, TOP, T); ridge(g, hi, true, 33.8, 5.65, -32, 23.3, EAVE + 0.05, TOP, T);
  gate(g, hi); hall(g, hi, 17.2, 30.1, 9.9, 39.9, true); belfry(g, hi); hall(g, hi, 17.4, 30.2, -42.8, -10.8, false); front(g, hi);
  // low wings about the northern court, the cloister with its open tracery across the middle
  for (const [ax, az, bx, bz, h, at, rows] of [[11.2, -28.2, 11.2, -3.1, 7.3, [3, 7, 11, 15, 19, 23], [1.2, 4.2]], [11.2, 1.4, 11.2, 26.8, 7.3, [3, 7, 11, 15, 19, 23], [1.2, 4.2]], [7.6, -43, 7.6, -28.2, 11.4, [2.6, 7.2, 11.8], [1.2, 4.6, 8]], [17.6, -43, 7.6, -43, 11.4, [2.6, 7.4], [1.2, 4.6, 8]], [7.6, -28.2, 17.4, -28.2, 11.4, [2.6], [1.2, 4.6, 8]], [11.2, 26.8, 17.2, 26.8, 7.3, [], []], [-16.4, -3.1, -16.4, -21.9, 5, [3, 7, 11, 15], [1.2]], [-16.4, 5.3, -16.4, 1.6, 5, [], []], [-16.4, -21.9, -20.1, -21.9, 5, [], []], [-20.1, 5.3, -16.4, 5.3, 5, [], []]] as const) { const f = F(ax, az, bx, bz); walled(g, f, hi, T, rect(0, 0, f.len, h), rows.flatMap((v) => at.map((u) => flat(u, v, 3, 1.9)))); if (hi) string(g, f, 0, f.len, h - 0.75, T.trim); }
  flatRoof(g, ringRect(11.2, -28.2, 28.9, 26.8), 6.9, 0.4, T, HALL.roof); flatRoof(g, ringRect(7.6, -43, 17.7, -28.2), 11, 0.4, T, HALL.roof); flatRoof(g, ringRect(-20.1, -21.9, -16.4, 5.3), 4.6, 0.4, T, HALL.roof); flatRoof(g, ringRect(-16.5, -3.1, 11.2, 1.5), 4.5, 0.4, T, HALL.roof);
  for (const f of [F(11.2, -3.1, -16.4, -3.1), F(-16.4, 1.5, 11.2, 1.5)]) { const n = 6, w = f.len - 6, H: Hole[] = [1.55, f.len - 1.55].map((u) => win(u, 2, 0.15, 2.1, { k: 0.66, glass: CH.dark, depth: 0.7, bars: 0, label: 0.2, sill: false })); for (let i = 0; i < n; i++) H.push(win(3 + ((i + 0.5) * w) / n, 2.5, 1.15, 2.5, { k: 0.6, lights: 5, depth: 0.4, glass: CH.dark, bars: 0, label: 0.2 })); walled(g, f, hi, T, rect(0, 0, f.len, 4.9), H); if (hi) { string(g, f, 0, f.len, 4.0, T.trim); for (let i = 0; i <= n; i++) buttress(g, f, 3 + (i * w) / n - 0.3, 3 + (i * w) / n + 0.3, 0, [{ y: 2.4, p: 0.6, slope: 0.35 }, { y: 3.4, p: 0.4, slope: 0.4 }], T, hi); } }
  // chimneys
  for (const [x, z, y] of [[-22.6, 12, 19.4], [-22.6, 22, 19.4], [6, 31, 19.6], [-14, 31, 19.6], [19, -20, 20.4]] as const) { g.use(T.wall); g.box(x, y - 5, z, 1.1, 10, 1.7, 'y'); g.use(T.trim); g.box(x, y + 0.08, z, 1.3, 0.24, 1.9, ''); if (hi) { g.use(HALL.dark); for (const s of [-0.4, 0.4]) g.cylinder([x, y + 0.2, z + s], [x, y + 0.8, z + s], 0.2, 0.17, 8, 'top'); } }
  return clean(g);
}

const w = (r: number[]): number[] => r.map((v, i) => v + (i % 2 ? OZ : OX));
export const knoxCollege: LandmarkDef = {
  id: 'uoft-knox', name: 'Knox College',
  blurb: 'A piece of Oxford between St. George Street and the circle, 1915. Its cloister has stood in for so many old universities in films that it may be the best known corner of the campus.',
  x: OX, z: OZ, yaw: 0, clear: [w(ringRect(-34, -44, 31.5, 42))], view: lookFrom(-385, 700, -404, 722),
  build() {
    const lights: PropLight[] = [{ pos: [-34.2, 3.4, -2.6], color: [1, 0.78, 0.5], intensity: 9, range: 9 }, { pos: [-34.2, 3.4, 1.7], color: [1, 0.78, 0.5], intensity: 9, range: 9 }, { pos: [31, 4.2, -0.2], color: [1, 0.8, 0.55], intensity: 10, range: 9 }];
    return { geo: build(true), far: build(false), lights, solid: [ringRect(-32.5, -28.6, -19.8, 39.8), ringRect(-20, 28, 30.2, 40), ringRect(17.1, 9.8, 30.2, 28.2), ringRect(11.1, -28.3, 29.8, 26.9), ringRect(7.5, -43.1, 30.3, -10.7), ringRect(-20, -22, -16.3, 5.4), ringRect(-16.5, -3.2, 11.3, 1.6), ringRect(29, -4.4, 31, -2.6), ringRect(29, 2.1, 31, 3.9)].map(w) };
  },
};
