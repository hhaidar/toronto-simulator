/**
 * Metropolitan United Church in McGill Square, 1870-72 by Henry Langley, rebuilt behind its south front by J. Gibb Morton after the fire of 1928. Yellow brick, cleaned of its soot by 2019, with pale stone:
 * the great south tower with eight-sided corner towers, black courses and green copper spirelets, a screen wall to both sides of it, a high nave with clerestory between flat-roofed aisles with an openwork stone parapet, transepts, a wide chancel.
 * Model axes: x east, z south, origin on the middle line of the nave. Walls, eaves, ridge, tower and its tips come from the City's survey of 2026, windows and order of the bays from the by-law and photographs, heights on the south front out of a photograph with the tower's surveyed tips as the scale.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, buttress, coping, corbels, door, facet, gablet, gabled, hood, hoop, knob, lancet, oct, openwork, pierced, pinnacle, plinth, rose, slope, win, type Dress, type Hole } from './church-kit.ts';
import { Face, beam, ccw, clean, lerp, lookFrom, rect, ringRect, sheet, shift, slab, sweep } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 553.5, OZ = -640;
const T: Dress = { wall: CH.buff, trim: CH.stone, roof: CH.slate, metal: CH.stone }, FRONT: Dress = { ...T, wall: CH.stone };
/** Half widths: nave, aisles, transepts; the south front; eaves and ridge of the nave; top of the aisle walls; tower: half width, its south face, top. */
const N = 8.1, A = 11.35, X = 16.8, Z = 31.4, EAVE = 18, RIDGE = 22.7, LOW = 12.8, B = 4.05, F = 38.7, TOP = 41.9;
const BODY = ccw([-A, Z, A, Z, A, 1.5, X, 1.5, X, -6.9, 12.2, -6.9, 12.2, -23.8, 10.3, -23.8, 10.3, -31.8, 4.6, -31.8, 4.6, -33.4, -4.6, -33.4, -4.6, -31.8, -10.3, -31.8, -10.3, -23.8, -12.2, -23.8, -12.2, -6.9, -X, -6.9, -X, 1.5, -A, 1.5]);

/** Eight-sided stone turret with a stone cap. */
const turret = (g: Geo, hi: boolean, x: number, z: number, a: number, y0: number, y1: number, tip: number, wall: number): void => { g.use(wall); if (!hi) { g.cylinder([x, y0, z], [x, y1, z], a, a, 5, false); g.use(CH.stone); g.cylinder([x, y1, z], [x, tip, z], a + 0.1, 0, 5, false); return; } oct(g, x, z, [[a, y0], [a, y1]]); g.use(CH.stone); oct(g, x, z, [[a, y1 - 0.25], [a + 0.18, y1 + 0.15], [0.01, tip]]); };

/** Poppy head on the point of a gable. */
const finial = (g: Geo, f: Face, u: number, v: number, hi: boolean): void => { if (!hi) return; const p = f.p(u, 0, -0.2); g.use(CH.stone); knob(g, p[0], p[2], v, 1.5); };

function build(hi: boolean): Geo {
  const g = new Geo();
  for (const f of Face.ring(BODY)) { // aisles, transepts, chancel: walls with their windows, buttresses between them, the parapet on top
    const m = f.p(f.len / 2, 0, 0), side = Math.abs(f.nx) > 0.5, trans = side && Math.abs(m[0]) > 15, north = m[2] < -7, holes: Hole[] = [], piers: number[] = [];
    if (trans) holes.push(win(f.len / 2, 4.2, 4.6, 8.8, { k: 0.8, lights: 4, depth: 0.5, label: 0.3, bars: 4, head: 'wheel' })); // the monumental window of the transept
    else if (side && !north) { const S = f.p(0, 0, 0)[2] > f.p(1, 0, 0)[2], u = (z: number): number => (S ? Z - z : z - 1.5); for (let i = 0; i < 5; i++) holes.push(win(u(lerp(1.5, 25.5, (i + 0.5) / 5)), 2.9, 3.2, 8.1, { k: 0.62, lights: 3, depth: 0.45, label: 0.22, bars: 2, head: 'none' })); for (let i = 1; i < 5; i++) piers.push(u(lerp(1.5, 25.5, i / 5))); holes.push(win(u(28.5), 1.3, 3.4, 6.2, { lights: 1, bars: 2, label: 0.2 })); }
    else if (north && f.len > 5) { const n = Math.round(f.len / 5.2); for (let i = 0; i < n; i++) { const c = ((i + 0.5) * f.len) / n; holes.push(win(c, 1.7, 1.6, 9.4, { k: 0.72, lights: 2, label: 0.24, bars: 1, head: 'none', sill: false })); } for (let i = 0; i <= n; i++) piers.push(Math.min(f.len - 0.7, Math.max(0.7, (i * f.len) / n))); }
    else if (m[2] > Z - 1) { front(g, hi, f); continue; }
    pierced(g, f, hi, T, trans ? gabled(0, f.len, 0, LOW, 16.6) : rect(0, 0, f.len, LOW), holes); if (hi) { plinth(g, f, 0, f.len, 1.1, CH.stone, 0.2); g.use(CH.stone); if (!trans) slab(g, f, 0, LOW - 0.3, f.len, LOW, 0, 0.16); }
    if (north && hi && !trans) for (const w of holes) if (w.is === 'win') { g.use(CH.stone); slab(g, f, w.c - w.w / 2, 4.7, w.c + w.w / 2, 6.3, -w.depth, 0.1 - w.depth, 'lr'); } // two storeys in one opening, a stone panel between them
    if (trans) { coping(g, f, -0.1, LOW, f.len / 2, 16.75, f.len + 0.1, CH.stone, { w: 0.6, caps: hi }); for (const u of [0.9, f.len - 0.9]) { buttress(g, f, u - 0.6, u + 0.6, 0, [{ y: 5.2, p: 1.1, slope: 0.6 }, { y: 11.4, p: 0.7, slope: 0.5 }], T, hi); const p = f.p(u, 0, -0.35); turret(g, hi, p[0], p[2], 0.72, 11, 14.6, 16.8, CH.stone); } g.use(CH.buff); { const b = f.back(-0.45); g.face3(b.p(0, LOW), b.p(f.len, LOW), b.p(f.len / 2, 16.6)); } finial(g, f, f.len / 2, 16.7, hi); }
    else if (f.len > 1.7) openwork(g, f, 0, f.len, LOW, 1.15, CH.stone, hi, { step: 2.4 });
    for (const u of piers) { buttress(g, f, u - 0.5, u + 0.5, 0, [{ y: 3.6, p: 1.15, slope: 0.4 }, { y: 8.4, p: 0.8, slope: 0.7 }], T, hi); const p = f.p(u, 0, 0); g.use(CH.stone); if (hi) g.box(p[0], 11.65, p[2], 0.72, 5.3, 0.72, 'y'); else slab(g, f, u - 0.36, 9, u + 0.36, 14.3, 0, 0.36, 'lrtb'); }
  }
  g.use(CH.lead); const flat = LOW + 0.1; for (const [x0, z0, x1, z1] of [[-A, 1.5, A, Z], [-12.2, -23.8, 12.2, 1.5], [-10.3, -31.8, 10.3, -23.8], [-4.6, -33.4, 4.6, -31.8]] as const) g.quad([x0, flat, z0], [x0, flat, z1], [x1, flat, z1], [x1, flat, z0]);
  for (const s of [-1, 1]) for (const [z0, z1] of [[1.5, -2.7], [-6.9, -2.7]] as const) { g.use(CH.slate); facet(g, null, [s * X - s * 0.2, LOW, z0], [s * N, LOW, z0], [s * N, 15.9, z1], [s * X - s * 0.2, 15.9, z1]); }
  // the high nave and the narrower chancel behind it
  for (const [h, z0, z1, eave] of [[N, -8.9, Z, EAVE], [5.4, -23.5, -8.9, 19.57]] as const) for (const s of [-1, 1] as const) {
    const f = s > 0 ? Face.from(h, z1, h, z0) : Face.from(-h, z0, -h, z1), n = Math.round((z1 - z0) / 4.8), w = f.len / n; pierced(g, f, hi, T, rect(0, LOW, f.len, eave), Array.from({ length: n }, (_, i) => win((i + 0.5) * w, 1.9, LOW + 1.4, eave - 1.7, { k: 0.72, lights: 2, label: 0, bars: 0, head: 'none' }))); g.use(CH.stone); for (let i = 1; i < n; i++) slab(g, f, i * w - 0.3, LOW, i * w + 0.3, eave - 0.4, 0, 0.25, 'b');
    const e = 0.3, y = eave - (e * (RIDGE - EAVE)) / N; slope(g, hi, [s * (h + e), y, z0], [s * (h + e), y, z1 - 0.4], [0, RIDGE, z1 - 0.4], [0, RIDGE, z0], CH.slate, { gutter: CH.copper });
  }
  const rise = (x: number): number => RIDGE - (Math.abs(x) * (RIDGE - EAVE)) / N;
  for (const [z, h] of [[-8.9, N], [-23.5, 5.4]] as const) { // gable walls, the last with eight-sided turrets
    const f = Face.from(h, z, -h, z), last = z < -20; pierced(g, f, hi, T, gabled(0, 2 * h, LOW, rise(h) + 0.4, RIDGE + 0.7), last ? [win(h, 0.9, 18.6, 20.2, { fill: 'blind', label: 0.16, depth: 0.3 })] : []); const b = f.back(-0.45); g.use(CH.buff); { const o = gabled(0, 2 * h, LOW, rise(h) + 0.4, RIDGE + 0.7).map(([u, v]) => b.p(u, v)) as V3[]; g.face3(o[2]!, o[3]!, o[4]!); }
    coping(g, f, -0.1, rise(h) + 0.4, h, RIDGE + 0.85, 2 * h + 0.1, CH.stone, { w: 0.65, caps: hi }); if (z === -8.9) continue; for (const s of [-1, 1]) turret(g, hi, s * (h - 0.1), z + 0.35, 0.8, LOW, 20, 23, CH.stone); if (last) finial(g, f, h, RIDGE + 0.8, hi);
  }
  // two-storey porches at the south end of both sides
  for (const s of [-1, 1] as const) {
    const x0 = A - 0.2, x1 = 16, z0 = 25.5, z1 = Z, r = ringRect(s > 0 ? x0 : -x1, z0, s > 0 ? x1 : -x0, z1); for (const f of Face.ring(r)) { if (f.nx * s < -0.5) continue; const front = f.nx * s > 0.5, c = f.len / 2; pierced(g, f, hi, T, front ? gabled(0, f.len, 0, 11.5, 14.2) : rect(0, 0, f.len, 11.5), front ? [door(c, 2, 2.9, { orders: 1, sill: 0.47, k: 0.8, label: 0.24 }), win(c, 1.7, 6.2, 8.8, { k: 1, lights: 2, label: 0.22, bars: 2 })] : []); if (!front) continue; coping(g, f, -0.1, 11.5, c, 14.35, f.len + 0.1, CH.stone, { w: 0.55, caps: hi }); finial(g, f, c, 14.3, hi); if (hi) { g.use(CH.stone); slab(g, f, 1.1, 5.4, f.len - 1.1, 5.65, 0, 0.14); } for (const u of [0.55, f.len - 0.55]) { buttress(g, f, u - 0.5, u + 0.5, 0, [{ y: 4.6, p: 0.9, slope: 0.5 }, { y: 9.8, p: 0.5, slope: 0.5 }], T, hi); const p = f.p(u, 0, -0.4); pinnacle(g, false, p[0], p[2], 0.42, 11.3, 12.6, 14.9, CH.stone, CH.stone); } }
    g.use(CH.slate); for (const [a, b] of [[z0, 28.45], [z1, 28.45]] as const) facet(g, null, [s * x0, 11.5, a], [s * (x1 - 0.2), 11.5, a], [s * (x1 - 0.2), 13.4, b], [s * x0, 13.4, b]);
  }
  tower(g, hi); return clean(g);
}

/** The south front beside the tower: one screen wall that follows the nave's roof down, then runs level to an eight-sided turret at either corner; a wide window low down. */
function front(g: Geo, hi: boolean, f: Face): void {
  const c = f.len / 2, y = (u: number): number => RIDGE + 0.7 - (Math.abs(u) * (RIDGE - EAVE)) / N, e = 8.55, L = 16.2, half: V2[] = [[c, L], [e, L], [e, y(e)]], o: V2[] = [[0, 0], [f.len, 0], ...half.map(([u, v]): V2 => [c + u, v]), [c, y(0)], ...[...half].reverse().map(([u, v]): V2 => [c - u, v])];
  pierced(g, f, hi, T, o, [-1, 1].map((s) => win(c + s * 7.05, 2, 1.8, 4, { k: 0.9, lights: 3, head: 'none', label: 0.34, depth: 0.45, bars: 2 })));
  for (const [a, b] of [[0, c], [c, f.len]] as const) { const q = f.back(-0.5), l = f.len - b, m = f.len - a, p: V2[] = a === 0 ? [[l, LOW], [m, LOW], [m, L], [c + e, L], [c + e, y(e)], [l, y(0)]] : [[l, LOW], [m, LOW], [m, y(0)], [c - e, y(e)], [c - e, L], [l, L]]; g.use(CH.buff); sheet(g, q, p); }
  coping(g, f, c - e, y(e) + 0.1, c, y(0) + 0.1, c + e, CH.stone, { w: 0.7, d: 0.1, caps: hi }); g.use(CH.stone); for (const s of [-1, 1]) { const a = c + s * e, b = c + s * c; slab(g, f, Math.min(a, b), L, Math.max(a, b), L + 0.24, -0.6, 0.12); const q = f.p(a, y(e) - 0.3, -0.24); g.box(q[0], q[1], q[2], 0.64, 1.3, 0.72); g.use(CH.buff); g.quad2(f.p(a, L, -0.5), f.p(a, L, 0), f.p(a, y(e), 0), f.p(a, y(e), -0.5)); g.use(CH.stone); }
  for (const s of [-1, 1]) { const p = f.p(c + s * 10.75, 0, -0.25), a = 0.92, x = p[0], z = p[2]; g.use(CH.buff); if (!hi) { g.cylinder([x, 0, z], [x, 17.3, z], a, a, 5, false); g.use(CH.stone); g.cylinder([x, 17.3, z], [x, 20.8, z], 0.66, 0.4, 5, 'top'); continue; } oct(g, x, z, [[a, 0], [a, 16.9]]); g.use(CH.stone); oct(g, x, z, [[a, 16.75], [a + 0.14, 17.1], [0.66, 17.7], [0.66, 19.3], [0.78, 19.5], [0.5, 20.1], [0.45, 20.5], [0.01, 20.9]]); g.use(CH.iron); oct(g, x, z, [[a, 7], [a + 0.12, 7.15], [a, 7.4]]); }
  if (hi) { plinth(g, f, 0, f.len, 1.1, CH.soot, 0.2); g.use(CH.iron); slab(g, f, 0, 7.05, f.len, 7.3, 0, 0.14, 'lr'); }
}

function tower(g: Geo, hi: boolean): void {
  const cz = (Z + F) / 2, h = (F - Z) / 2, r = ringRect(-B, Z - 0.1, B, F);
  for (const f of Face.ring(r)) {
    const c = f.len / 2, south = f.nz > 0.5, north = f.nz < -0.5, v0 = north ? 17 : 0, holes: Hole[] = [-1, 1].map((s) => win(c + s * 1.28, 1.7, 26.8, 37.9, { k: 1, fill: 'louvres', label: 0.18, depth: 0.45, sill: false }));
    if (south) holes.push(win(c, 3.35, 9.4, 13.9, { k: 1, lights: 4, depth: 0.8, label: 0.26, bars: 4 })); else if (!north) holes.push(win(c, 1.5, 9.4, 14, { k: 1.1, lights: 2, label: 0.24, bars: 3 }));
    pierced(g, f, hi, T, rect(0, v0, f.len, TOP), holes); g.use(CH.iron); if (!hi) for (const y of [21, 26.2]) sheet(g, f, rect(0, y, f.len, y + 0.4), [], 0.35); if (hi) for (const y of [21, 26.2]) if (!north || y > 22.8) slab(g, f, 0.8, y, f.len - 0.8, y + 0.34, 0, 0.2, 'lr');
    if (hi) { // the brick orders round the great window, the row of niches at half height, gables over the belfry lights, the parapet with its small spirelet
      if (south) { hood(g.use(CH.buff), f, c, 3.35, 13.9, 1, 0.26, 0.85, 0.2, 0, 4); hood(g.use(CH.iron), f, c, 3.35, 13.9, 1, 0.84, 1, 0.23, 0, 4); for (const e of [-1, 1]) slab(g.use(CH.buff), f, c + e * 2.23 - 0.3, 8.6, c + e * 2.23 + 0.3, 13.9, 0, 0.2, 'b'); }
      const n = 5, w = (f.len - 1.9) / n; if (!north) { for (let i = 0; i < n; i++) { const u = 0.95 + (i + 0.5) * w; if (i % 2 === 0) { g.use(CH.dark); sheet(g, f, lancet(u, 0.34, 22.1, 24.2, 1.3, 2), [], 0.02); } hood(g.use(CH.buff), f, u, w * 0.72, 24.3, 1.1, 0, w * 0.14, 0.09, 0, 2); for (const e of [-1, 1]) slab(g, f, u + e * w * 0.43 - w * 0.07, 21.6, u + e * w * 0.43 + w * 0.07, 24.3, 0, 0.09, 'tb'); } corbels(g, f, 0.9, f.len - 0.9, 20.8, 0.55, CH.buff, { d: 0.14, h: 0.5 }); }
      for (const s of [-1, 1]) { gablet(g, f, c + s * 1.28 - 1.2, c + s * 1.28 + 1.2, 39.1, 3.9, 0.16, -0.25, CH.buff, CH.stone, true, 0.06); hoop(g, f, c + s * 1.28, 41, 0.26, 0.42, 0.19, 8, 0.16); g.use(CH.stone); slab(g, f, c + s * 1.28 - 0.05, 26.9, c + s * 1.28 + 0.05, 37.9, -0.3, -0.05, 'tb'); }
    }
    openwork(g, f, 0.9, f.len - 0.9, TOP, 1.3, CH.copper, hi); const p = f.p(c, 0, 0.02); g.use(CH.copper); oct(g, p[0], p[2], hi ? [[0.3, 40.6], [0.3, 43.6], [0.42, 43.95], [0.26, 44.4], [0.01, 47.6]] : [[0.3, 40.6], [0.01, 47.6]]);
  }
  g.use(CH.lead); g.quad([-B, TOP + 0.05, cz - h], [-B, TOP + 0.05, cz + h], [B, TOP + 0.05, cz + h], [B, TOP + 0.05, cz - h]);
  for (const i of [-1, 1]) for (const j of [-1, 1]) { // corner towers, eight-sided from the ground to the copper tips
    const x = i * (B - 0.45), z = cz + j * (h - 0.4), a = 0.94, y0 = j < 0 ? 14 : 0; g.use(CH.buff); if (!hi) { g.cylinder([x, y0, z], [x, 40.9, z], a, a, 6, false); g.use(CH.copper); g.cylinder([x, 40.9, z], [x, 49.6, z], a, 0.72, 6, false); g.cylinder([x, 49.6, z], [x, 55.4, z], 0.72, 0, 6, false); continue; } oct(g, x, z, j > 0 ? [[a + 0.2, y0], [a + 0.2, 14.4], [a + 0.12, 14.8], [a + 0.12, 21], [a + 0.05, 21.4], [a + 0.05, 26.3], [a, 26.7], [a, 41]] : [[a, y0], [a, 41]]);
    g.use(CH.iron); for (const [y, b] of j > 0 ? [[14.4, 0.2], [21.1, 0.12], [26.3, 0.05], [37, 0], [40.75, 0]] as const : [[26.3, 0], [37, 0], [40.75, 0]] as const) oct(g, x, z, [[a + b, y - 0.14], [a + b + 0.19, y + 0.12], [a, y + 0.42]]);
    g.use(CH.copper); oct(g, x, z, [[a + 0.16, 41.05], [0.8, 42], [0.76, 46.6], [0.66, 46.9], [0.62, 49.2], [0.76, 49.5], [0.5, 49.9], [0.01, 55.4]]); for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 2, q = Math.cos(t), w = Math.sin(t); g.cylinder([x + q * 0.8, 42.4, z + w * 0.8], [x + q * 0.7, 47.8, z + w * 0.7], 0.1, 0, 3, false); }
  }
  portico(g, hi);
}

/** Porch before the tower: a brick block with copper roofs behind its shoulders, in front of it the stone gable over a deep arch on shafts; two doors, a round window and two quatrefoils, seven steps with bevelled corners. */
function portico(g: Geo, hi: boolean): void {
  const p = 1.7, W = 4.5, H = 7.1, SILL = 1.1, w = 5.7, f = Face.from(-w / 2, F + p, w / 2, F + p), q = Face.from(-W, F + p - 0.35, W, F + p - 0.35), o: V2[] = [[0, 0], [w, 0], [w, 3.7], [w / 2, 10.8], [0, 3.7]], cut = (v: number): number => ((10.8 - v) / 7.1) * (w / 2);
  g.use(CH.buff); for (const s of [-1, 1]) { const O: V2[] = [[2.8, 0], [W, 0], [W, H], [cut(H) - 0.05, H], [2.8, 3.75]]; sheet(g, q, s > 0 ? O.map(([u, v]): V2 => [W + u, v]) : [...O].reverse().map(([u, v]): V2 => [W - u, v])); sheet(g, s > 0 ? Face.from(W, F + p - 0.35, W, Z) : Face.from(-W, Z, -W, F + p - 0.35), rect(0, 0, F + p - 0.35 - Z, H)); }
  g.use(CH.copper); for (const s of [-1, 1]) { facet(g, null, [s * W, H + 0.1, F + p - 0.35], [s * 0.6, H + 0.1, F + p - 0.35], [s * 0.6, H + 1.5, F - 0.1], [s * W, H + 1.5, F - 0.1]); facet(g, [0, H, F], [s * W, H + 0.1, F + p - 0.35], [s * W, H + 0.1, F - 0.1], [s * W, H + 1.5, F - 0.1]); facet(g, null, [s * W, H + 0.1, Z], [s * W, H + 0.1, F - 0.1], [s * 3.6, H + 0.1, F - 0.1], [s * 3.6, H + 0.1, Z]); facet(g, [0, H, F + 3], [s * W, H + 0.1, F - 0.1], [s * W, H + 1.5, F - 0.1], [s * 3.6, H + 1.5, F - 0.1], [s * 3.6, H + 0.1, F - 0.1]); }
  pierced(g, f, hi, FRONT, o, [door(w / 2, 3, 3.7, { orders: 3, sill: SILL, k: 0.84, label: 0.42, leaves: 2, head: 'stone', door: CH.plum, panes: false, tread: 0.02 })]); g.use(CH.stone); for (const s of [Face.from(w / 2, F + p, w / 2, F + p - 0.4), Face.from(-w / 2, F + p - 0.4, -w / 2, F + p)]) sheet(g, s, rect(0, 0, s.len, 3.7)); coping(g, f, -0.2, 3.4, w / 2, 10.95, w + 0.2, CH.stone, { w: 0.75, t: 0.3, d: 0.2, caps: hi }); { const b = f.back(-0.5); g.face3(b.p(w / 2 - cut(H + 0.1), H + 0.1), b.p(w / 2 + cut(H + 0.1), H + 0.1), b.p(w / 2, 10.8)); }
  // the steps
  const R = [-3.2, F + p - 0.35, -3.2, F + p + 0.6, -2.6, F + p + 1.2, 2.6, F + p + 1.2, 3.2, F + p + 0.6, 3.2, F + p - 0.35], n = 7, t = 0.32; g.use(CH.stone); g.cap(R, SILL); if (!hi) { sweep(g, R, false, [[n * t, 0], [0, SILL]], 0, false); return; }
  sweep(g, R, false, Array.from({ length: n * 2 }, (_, i): V2 => [(n - 1 - Math.floor(i / 2)) * t, (Math.floor((i + 1) / 2) * SILL) / n]), 0, false);
  g.use(CH.iron); for (const u of [-1.6, 1.6]) { const a: V3 = [u, SILL, F + p + 1.05], b: V3 = [u, 0.16, F + p + 1.2 + (n - 1) * t]; for (const e of [a, b]) g.cylinder(e, [e[0], e[1] + 0.92, e[2]], 0.022, 0.022, 4, false); beam(g, [a[0], a[1] + 0.92, a[2] - 0.2], [b[0], b[1] + 0.92, b[2] + 0.1], 0.05, 0.05); }
  slab(g, q, 0, H - 0.05, W - cut(H) + 0.1, H + 0.14, 0, 0.14); slab(g, q, W + cut(H) - 0.1, H - 0.05, 2 * W, H + 0.14, 0, 0.14); for (const e of [Face.from(W, F + p - 0.35, W, Z), Face.from(-W, Z, -W, F + p - 0.35)]) slab(g, e, 0, H - 0.05, e.len, H + 0.14, 0, 0.14); for (const s of [-1, 1]) g.cylinder([s * (W - 0.3), H + 0.1, F + p - 0.65], [s * (W - 0.3), 8.95, F + p - 0.65], 0.42, 0.02, 4, false);
  const B2 = -(3 * 0.26 + 0.26), back = f.sub(0, w, 0, B2 + 0.03), G: Dress = FRONT; g.use(CH.stone); slab(g, back, w / 2 - 0.16, SILL, w / 2 + 0.16, 3.6, -0.03, 0.22, 'tb'); pierced(g, back, true, G, [], [rose(w / 2, 5.15, 0.78, { spokes: 0, depth: 0, ring: 0.12, glass: CH.amber }), ...[-1, 1].map((s) => rose(w / 2 + s * 1.06, 4.3, 0.2, { spokes: 0, depth: 0, ring: 0.08, glass: CH.soot }))]);
  const s2 = f.sub(0, w, 0, 0.02); pierced(g, s2, true, G, [], [rose(w / 2, 8.55, 0.42, { spokes: 0, depth: 0, ring: 0.12, glass: CH.soot })]); g.use(CH.stone); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) { const v = lerp(3.7, 10.8, i / 5) + 0.35, c = f.p(w / 2 + s * cut(v - 0.45), v, 0.02); g.cylinder(c, [c[0] + s * 0.16, c[1] + 0.3, c[2]], 0.07, 0.17, 4, 'top'); } finial(g, f, w / 2, 10.9, hi);
}

const at = (r: number[]): number[] => shift(ccw(r), OX, OZ);
export const metropolitan: LandmarkDef = {
  id: 'metropolitan-united', name: 'Metropolitan United Church', x: OX, z: OZ, yaw: 0,
  blurb: 'Once called the Cathedral of Methodism: opened in 1872 to plans by Henry Langley, burnt out in 1928 and rebuilt behind the surviving south front and tower, which carries the first tuned carillon of North America.',
  clear: [at([-X - 0.4, Z + 0.6, -5, Z + 0.6, -5, F + 1, 5, F + 1, 5, Z + 0.6, X + 0.4, Z + 0.6, X + 0.4, -34, -X - 0.4, -34])],
  view: lookFrom(538, -556, 553, -604),
  build: () => ({
    geo: build(true), far: build(false), solid: [BODY, ringRect(-4.6, Z - 0.5, 4.6, F + 0.4), ringRect(-4.5, F, -2.4, F + 1.7), ringRect(2.4, F, 4.5, F + 1.7), ringRect(A - 0.5, 25.5, 16, Z), ringRect(-16, 25.5, -A + 0.5, Z)].map(at),
    lights: [{ pos: [0, 4, F + 2.4], color: [1, 0.78, 0.5], intensity: 18, range: 12 }, { pos: [17.4, 3.4, 28.4], color: [1, 0.78, 0.5], intensity: 12, range: 9 }, { pos: [-17.4, 3.4, 28.4], color: [1, 0.78, 0.5], intensity: 12, range: 9 }],
  }),
};
