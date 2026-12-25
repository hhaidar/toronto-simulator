/**
 * Trinity Bellwoods Park, what stands in it: the gates of Trinity College at Queen Street (the college itself went in the 1950s), the stairs into the
 * dog bowl, eight tennis courts, three ball diamonds, the playgrounds, picnic tables. Places come from OpenStreetMap; the shape of the gates, the
 * colours of the courts and the play equipment are guessed, not taken from a survey. The hollow itself is in src/shared/land.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { BOWL_STAIRS, landAt } from '../../shared/land.ts';
import { Face, PROFILE, TAU, beam, ccw, clean, lerp, lookFrom, m4, ringCircle, ringRect, slab, sweep, v3 } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkDef, WireRun } from './types.ts';

const Y = 0.15, IRON = M.paintBlack, STONE = defineMaterial('bellwoods.stone', { color: [0.69, 0.64, 0.54], rough: 0.86, tex: 'limestone' }), TRIM = defineMaterial('bellwoods.trim', { color: [0.78, 0.75, 0.67], rough: 0.8, tex: 'limestone' });
const COURT = defineMaterial('bellwoods.court', { color: [0.2, 0.36, 0.3], rough: 0.9, tex: 'asphalt' }), APRON = defineMaterial('bellwoods.apron', { color: [0.3, 0.4, 0.27], rough: 0.92, tex: 'asphalt' }), LINE = defineMaterial('bellwoods.line', { color: [0.86, 0.86, 0.83], rough: 0.8 });
const SCREEN = defineMaterial('bellwoods.windscreen', { color: [0.06, 0.16, 0.1], rough: 0.95, translucent: 0.3 }), GRIT = defineMaterial('bellwoods.grit', { color: [0.55, 0.43, 0.32], rough: 1, tex: 'soil' }), CHIPS = defineMaterial('bellwoods.chips', { color: [0.5, 0.37, 0.25], rough: 1, tex: 'soil' });
const GREEN = defineMaterial('bellwoods.play.green', { color: [0.08, 0.3, 0.17], rough: 0.5 }), YELLOW = defineMaterial('bellwoods.play.yellow', { color: [0.85, 0.62, 0.1], rough: 0.45 }), RED = defineMaterial('bellwoods.play.red', { color: [0.62, 0.09, 0.07], rough: 0.45 }), BLUE = defineMaterial('bellwoods.play.blue', { color: [0.08, 0.2, 0.5], rough: 0.45 });

type Work = { g: Geo; lo: boolean; solid: number[][]; loose: [number, number, number][]; wires: WireRun[] };
/** One place of the park: everything is written in world metres and moved to the origin at the end. */
function site(d: Omit<LandmarkDef, 'build' | 'yaw' | 'clear'>, draw: (w: Work) => void): LandmarkDef {
  return { yaw: 0, clear: [], ...d, build: () => { const make = (lo: boolean): Work => { const w: Work = { g: new Geo(), lo, solid: [], loose: [], wires: [] }; draw(w); w.g = clean(w.g).transformed(m4.translate(-d.x, 0, -d.z)); return w; }, near = make(false); return { geo: near.g, far: make(true).g, solid: near.solid.map(ccw), loose: near.loose, wires: near.wires }; } };
}
/** A thin wall people cannot walk through. */
const bar = (ax: number, az: number, bx: number, bz: number, t = 0.12): number[] => { const L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * t, nz = ((bx - ax) / L) * t; return [ax - nx, az - nz, ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz]; };
const post = (g: Geo, x: number, y0: number, z: number, y1: number, r = 0.03, n = 6): void => { g.cylinder([x, y0, z], [x, y1, z], r, r, n, 'top'); };

// ---------------------------------------------------------------- the gates

/** Pier of banded stone with a moulded cap and a ball. */
function pier({ g, lo, solid }: Work, x: number, z: number, s: number, h: number, ball = true): void {
  g.use(STONE).box(x, Y + 0.24, z, s + 0.18, 0.48, s + 0.18, 'y'); solid.push(ringRect(x - s / 2 - 0.09, z - s / 2 - 0.09, x + s / 2 + 0.09, z + s / 2 + 0.09));
  const top = h - 0.62, n = Math.max(1, Math.round((top - 0.48) / 0.36)), c = (top - 0.48) / n; if (lo) g.box(x, Y + (0.48 + top) / 2, z, s, top - 0.48, s, 'yY');
  else for (let i = 0; i < n; i++) { const y = Y + 0.48 + i * c; g.use(i & 1 ? TRIM : STONE).bevelBox(x, y + c / 2 - 0.012, z, s, c - 0.025, s, 0.018); g.use(STONE).box(x, y + c - 0.012, z, s - 0.05, 0.026, s - 0.05, 'yY'); }
  const r = s / 2, ring = ringRect(x - r, z - r, x + r, z + r); g.use(TRIM); if (lo) g.box(x, Y + top + 0.17, z, s + 0.26, 0.34, s + 0.26); else { sweep(g, ring, true, PROFILE.cornice(0.17, 0.34), Y + top); g.box(x, Y + top + 0.17, z, s, 0.34, s, 'y'); }
  const q = r + 0.1, y0 = Y + top + 0.35, y1 = y0 + s * 0.24, e = s * 0.2, C: V2[] = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let k = 0; k < 4; k++) { const a = C[k]!, b = C[(k + 1) % 4]!; g.quad([x + a[0] * q, y0, z + a[1] * q], [x + b[0] * q, y0, z + b[1] * q], [x + b[0] * e, y1, z + b[1] * e], [x + a[0] * e, y1, z + a[1] * e]); }
  g.quad([x - e, y1, z + e], [x + e, y1, z + e], [x + e, y1, z - e], [x - e, y1, z - e]); if (ball) { const R = s * 0.25, p: V2[] = [[R * 0.5, y1], [R * 0.42, y1 + 0.06]], m = lo ? 4 : 9; for (let i = 0; i <= m; i++) { const a = lerp(-1.1, Math.PI / 2, i / m); p.push([Math.max(0.001, Math.cos(a) * R), y1 + 0.06 + R * 0.89 + Math.sin(a) * R]); } g.lathe(x, z, p, lo ? 8 : 16); }
}
/** Iron railing between two points: rails, spears, short bars in the lower half, a frieze of rings; `rise` lifts the top line. */
function railing({ g, lo }: Work, a: V2, b: V2, y0: number, h: number, rise: (t: number) => number = () => 0, gap = 0.125): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / gap)), at = (t: number, y: number): V3 => [lerp(a[0], b[0], t), y, lerp(a[1], b[1], t)]; g.use(IRON); for (const v of [0.1, h * 0.46, h - 0.26]) beam(g, at(0, y0 + v), at(1, y0 + v), 0.018, 0.045, [0, 1, 0], false);
  if (lo) { for (let i = 0; i <= n; i += 3) { const t = i / n; beam(g, at(t, y0), at(t, y0 + h + rise(t)), 0.03, 0.03, [0, 1, 0], false); } return; }
  for (let i = 0; i <= n; i++) { const t = i / n, y1 = y0 + h + rise(t), p = at(t, 0); g.box(p[0], (y0 + y1) / 2, p[2], 0.02, y1 - y0, 0.02, 'yY'); g.cylinder([p[0], y1, p[2]], [p[0], y1 + 0.11, p[2]], 0.026, 0.001, 4, false); if (i < n) { const q = at((i + 0.5) / n, 0); g.box(q[0], y0 + h * 0.28, q[2], 0.014, h * 0.46, 0.014, 'yY'); g.cylinder([q[0], y0 + h * 0.51, q[2]], [q[0], y0 + h * 0.51 + 0.07, q[2]], 0.018, 0.001, 4, false); } }
  const m = Math.max(1, Math.round(L / 0.36)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let i = 0; i < m; i++) { const c = at((i + 0.5) / m, y0 + h - 0.13), ring: V3[] = []; for (let k = 0; k <= 10; k++) { const w = (k / 10) * TAU; ring.push([c[0] + ux * Math.cos(w) * 0.1, c[1] + Math.sin(w) * 0.1, c[2] + uz * Math.cos(w) * 0.1]); } g.tube(ring, 0.009, 4, false); }
}
const GX = -2540.4, GZ = -582;
const gates = site({ id: 'trinity-bellwoods', name: 'Trinity Bellwoods Park', blurb: 'The gates of Trinity College still stand at Queen Street; behind them lie old trees, white squirrels and the dog bowl, a piece of the buried Garrison Creek ravine', x: GX, z: GZ, bare: [ringRect(GX - 15, -588.5, GX + 15, -577.2)], view: lookFrom(GX + 5, -563.5, GX - 0.5, -584) }, (w) => {
  for (const s of [-1, 1]) {
    pier(w, GX + s * 2.95, GZ, 1.05, 4.3); pier(w, GX + s * 5.45, GZ, 0.85, 3.5); const h = GX + s * 2.35, p = GX + s * 4.95;
    railing(w, [h, GZ - 0.5], [h + s * 0.12, GZ - 2.7], Y + 0.06, 2.35, (t) => 0.55 * (1 - Math.cos(t * Math.PI)) / 2); w.solid.push(bar(h, GZ - 0.5, h + s * 0.12, GZ - 2.7, 0.07)); // the wide leaves stand open into the park
    railing(w, [p, GZ - 0.4], [p + s * 0.05, GZ - 1.5], Y + 0.06, 2.05, (t) => 0.25 * t); w.solid.push(bar(p, GZ - 0.4, p + s * 0.05, GZ - 1.5, 0.07));
    // a low wall swings forward to the street and carries the railing
    const path: number[] = [], N = 7; for (let i = 0; i <= N; i++) { const a = (i / N) * (Math.PI / 2); path.push(GX + s * (5.9 + 7.4 * Math.sin(a)), GZ + 3.4 * (1 - Math.cos(a))); } pier(w, path.at(-2)! + s * 0.36, path.at(-1)!, 0.72, 2.6, false);
    for (let i = 0; i < N; i++) { const a: V2 = [path[i * 2]!, path[i * 2 + 1]!], b: V2 = [path[i * 2 + 2]!, path[i * 2 + 3]!], f = Face.from(a[0], a[1], b[0], b[1], Y), back = (v0: number, v1: number, d: number) => w.g.quad(f.p(f.len + 0.03, v0, -d), f.p(-0.03, v0, -d), f.p(-0.03, v1, -d), f.p(f.len + 0.03, v1, -d)); w.g.use(STONE); slab(w.g, f, -0.03, 0, f.len + 0.03, 0.52, -0.2, 0.2, 'lrb'); back(0, 0.52, 0.2); w.g.use(TRIM); slab(w.g, f, -0.03, 0.52, f.len + 0.03, 0.64, -0.25, 0.25, 'lr'); back(0.52, 0.64, 0.25); railing(w, a, b, Y + 0.64, 1.25); w.solid.push(bar(a[0], a[1], b[0], b[1], 0.25)); }
  }
});

// ---------------------------------------------------------------- fences, courts, diamonds

/** Posts and rails of a wire fence along a line, with openings where people go in; `cloth` hangs a windscreen on the lower part. The wire between them is handed on in `wires`. */
function fence({ g, lo, solid, wires }: Work, line: readonly number[], h: number, o: { gaps?: readonly V2[]; cloth?: number; id?: WireRun[0] } = {}): void {
  for (let i = 0; i + 3 < line.length; i += 2) {
    const a: V2 = [line[i]!, line[i + 1]!], b: V2 = [line[i + 2]!, line[i + 3]!], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), at = (u: number, y: number): V3 => [a[0] + (dx * u) / L, Y + y, a[1] + (dz * u) / L];
    const cuts = (o.gaps ?? []).map(([x, z]) => [((x - a[0]) * dx + (z - a[1]) * dz) / L, Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / L] as const).filter(([u, d]) => d < 0.6 && u > 1 && u < L - 1).map(([u]) => u).sort((p, q) => p - q), runs: V2[] = []; let from = 0; for (const c of cuts) { runs.push([from, c - 0.6]); from = c + 0.6; } runs.push([from, L]);
    for (const [s, e] of runs) { const n = Math.max(1, Math.round((e - s) / 3)); g.use(M.galvanised); for (let k = 0; k <= n; k++) { const p = at(lerp(s, e, k / n), 0); if (lo) g.box(p[0], Y + h / 2, p[2], 0.06, h, 0.06, 'yY'); else post(g, p[0], Y, p[2], Y + h + 0.04); } for (const v of h > 2.4 ? [0.06, h / 2, h] : [0.06, h]) beam(g, at(s, v), at(e, v), 0.035, 0.035, [0, 1, 0], false); if (o.cloth) g.use(SCREEN).quad2(at(s, 0.2), at(e, 0.2), at(e, 0.2 + o.cloth), at(s, 0.2 + o.cloth)); const p = at(s, 0), q = at(e, 0); solid.push(bar(p[0], p[2], q[0], q[2], 0.06)); wires.push([o.id ?? 'wire', h, p, q]); }
    g.use(M.galvanised); if (h > 2.4) for (const c of cuts) beam(g, at(c - 0.6, 2.15), at(c + 0.6, 2.15), 0.035, 0.035, [0, 1, 0], false);
  }
}
/** Tennis court, long side north to south, lines 5 cm wide. */
function court({ g, lo, solid, wires }: Work, x: number, z: number): void {
  const A = 5.485, B = 11.885, S = 4.115, T = 6.4, y = Y + 0.032, e = 0.025, flat = (x0: number, z0: number, x1: number, z1: number, h: number) => g.quad([x + x0, h, z + z1], [x + x1, h, z + z1], [x + x1, h, z + z0], [x + x0, h, z + z0]); g.use(COURT); flat(-A - 0.4, -B - 0.6, A + 0.4, B + 0.6, Y + 0.024); g.use(LINE);
  for (const s of [-1, 1]) { for (const u of [A, S]) flat(s * u - e, -B, s * u + e, B, y); flat(-A, s * B - e, A, s * B + e, y); flat(-S, s * T - e, S, s * T + e, y); } flat(-e, -T, e, T, y);
  g.use(GREEN); for (const s of [-1, 1]) if (lo) g.box(x + s * T, Y + 0.54, z, 0.09, 1.08, 0.09, 'y'); else post(g, x + s * T, Y, z, Y + 1.08, 0.045, 8); const sag = (u: number) => Y + 0.914 + 0.156 * (u / T) ** 2, n = 6;
  g.use(LINE); for (let i = 0; i < n; i++) { const a = lerp(-T, T, i / n), b = lerp(-T, T, (i + 1) / n); g.quad2([x + a, sag(a) - 0.06, z], [x + b, sag(b) - 0.06, z], [x + b, sag(b), z], [x + a, sag(a), z]); }
  wires.push(['wire-black', 0.9, [x - T, Y, z], [x + T, Y, z]]); solid.push(ringRect(x - 6.45, z - 0.08, x + 6.45, z + 0.08));
}
const NORTH = [-2417.7, -674, -2417.1, -710.5, -2475.4, -711.6, -2476, -675], SOUTH = [-2470.4, -674.9, -2471, -638.6, -2415.1, -637.7, -2414.6, -674.2];
const tennis = site({ id: 'bellwoods-tennis', name: 'Trinity Bellwoods tennis courts', blurb: 'Eight public courts beside Gore Vale Avenue', x: -2445, z: -675, bare: [NORTH, SOUTH], view: lookFrom(-2480.5, -690, -2450, -688) }, (w) => {
  for (const ring of [NORTH, SOUTH]) w.g.use(APRON).extrude(ring, Y, Y + 0.012, { bottom: false });
  for (const x of [-2466.1, -2452.6, -2439, -2425.7]) court(w, x, -693.1); for (const x of [-2463.7, -2450.3, -2436.7, -2423.5]) court(w, x, -656.7);
  fence(w, NORTH, 3.6, { gaps: [[-2475.7, -690], [-2446, -711.05]], cloth: 1.8, id: 'wire-black' }); fence(w, [-2476, -675, -2470.4, -674.9, -2417.7, -674], 3.6, { gaps: [[-2445, -674.47]], id: 'wire-black' }); fence(w, SOUTH, 3.6, { gaps: [[-2470.7, -657], [-2441, -638.1]], cloth: 1.8, id: 'wire-black' });
});
/** Ball diamond: grit from home plate to just behind the bases, bases, backstop with side fences and players' benches. `a` looks from home plate to second base. */
function diamond(w: Work, hx: number, hz: number, a: number, lit: readonly V2[]): void {
  const { g, lo, solid, loose } = w, dx = Math.cos(a), dz = Math.sin(a), at = (u: number, v: number, y = 0): V3 => [hx + dx * u - dz * v, Y + y, hz + dz * u + dx * v], B = 18.3 * Math.SQRT1_2, R = 27.5, q = Math.PI / 4 + 0.05, n = lo ? 8 : 20, fan: V3[] = [at(-2.4, 0, 0.02), at(-1.6, 2.6, 0.02)];
  for (let i = 0; i <= n; i++) { const t = lerp(q, -q, i / n); fan.push(at(Math.cos(t) * R, Math.sin(t) * R, 0.02)); } fan.push(at(-1.6, -2.6, 0.02)); g.use(GRIT); const mid = at(9, 0, 0.022); for (let i = 0; i < fan.length; i++) g.face3(mid, fan[i]!, fan[(i + 1) % fan.length]!);
  g.use(LINE); for (const s of [-1, 1]) { const f = (r: number, o: number) => at((r + o * s) * Math.SQRT1_2, (r * s - o) * Math.SQRT1_2, 0.032); g.quad(f(0.5, -0.04), f(52, -0.04), f(52, 0.04), f(0.5, 0.04)); } for (const [u, v] of [[0, 0], [B, B], [2 * B, 0], [B, -B], [12.8, 0]] as const) { const p = at(u, v); g.box(p[0], Y + 0.045, p[2], 0.4, 0.05, 0.4, 'y'); }
  const line = (...p: V2[]) => p.flatMap(([u, v]) => { const c = at(u, v); return [c[0], c[2]]; }); fence(w, line([-2.6, -4.6], [-4.6, 0], [-2.6, 4.6]), 5.6);
  for (const s of [-1, 1]) { fence(w, line([-2.6, s * 4.6], [4.5, s * 9]), 3); fence(w, line([4.5, s * 9], [15.5, s * 19.5]), 2.4); const c = at(9, s * 15.6), k: V2 = [dx * 0.72 - dz * s * 0.69, dz * 0.72 + dx * s * 0.69]; g.use(M.wood); beam(g, [c[0] - k[0] * 2.4, Y + 0.45, c[2] - k[1] * 2.4], [c[0] + k[0] * 2.4, Y + 0.45, c[2] + k[1] * 2.4], 0.3, 0.05); g.use(M.galvanised); for (const t of [-1.9, 0, 1.9]) g.box(c[0] + k[0] * t, Y + 0.21, c[2] + k[1] * t, 0.12, 0.42, 0.12, 'yY'); solid.push(bar(c[0] - k[0] * 2.4, c[2] - k[1] * 2.4, c[0] + k[0] * 2.4, c[2] + k[1] * 2.4, 0.18)); }
  for (const [x, z] of lit) { const t = Math.atan2(hz + dz * 16 - z, hx + dx * 16 - x), f = new Face([x, Y + 17.2, z], Math.sin(t), -Math.cos(t), 1); g.use(M.galvanised).cylinder([x, Y, z], [x, Y + 18.4, z], 0.17, 0.09, lo ? 5 : 10, false); for (const v of [0, 0.75]) slab(g, f, -1.3, v, 1.3, v + 0.08, -0.04, 0.12); for (const v of [0.12, 0.87]) for (const u of [-1, -0.33, 0.33, 1]) { g.use(M.steelDark); slab(g, f, u - 0.24, v, u + 0.24, v + 0.5, 0.1, 0.32); g.use(M.lampWhite); g.quad(f.p(u - 0.2, v + 0.04, 0.325), f.p(u + 0.2, v + 0.04, 0.325), f.p(u + 0.2, v + 0.46, 0.325), f.p(u - 0.2, v + 0.46, 0.325)); } loose.push([x, z, 0.3]); }
}
const field = (id: string, name: string, blurb: string, x: number, z: number, a: number, lit: readonly V2[] = []): LandmarkDef => { const c = Math.cos(a), s = Math.sin(a); return site({ id, name, blurb, x: x + c * 12, z: z + s * 12, bare: [ringCircle(x + c * 12, z + s * 12, 21, 12), ...lit.map(([X, Z]) => ringCircle(X, Z, 1, 6))], view: lookFrom(x - c * 11, z - s * 11, x + c * 14, z + s * 14) }, (w) => diamond(w, x, z, a, lit)); }, SW = Math.PI * 0.75, NW = Math.PI * 1.25;
const diamonds = [
  field('bellwoods-skydome', 'Trinity Bellwoods ball diamond', 'The lit diamond on the edge of the ravine; on the map it is called the Skydome', -2470, -1074.5, SW, [[-2539, -1029], [-2551, -1055], [-2458, -1038], [-2457, -1064], [-2477, -1085], [-2504, -1085]]),
  field('bellwoods-diamond-2', 'Trinity Bellwoods diamond 2', 'Softball beside Gore Vale Avenue', -2412.5, -861.5, SW), field('bellwoods-diamond-3', 'Trinity Bellwoods diamond 3', 'Softball beside Gore Vale Avenue', -2413.5, -733, NW),
];

// ---------------------------------------------------------------- playgrounds and tables

/** Climbing house: decks between posts, a roof, a slide, a ladder, bars to hang from. */
function climber({ g, lo, loose }: Work, x: number, z: number, a: number, deck: number, big: boolean): void {
  const c = Math.cos(a), s = Math.sin(a), at = (u: number, y: number, v: number): V3 => [x + c * u - s * v, Y + y, z + s * u + c * v], P = 1.25, H = P / 2, decks: [number, number, number][] = big ? [[0, 0, deck], [P, 0, deck + 0.3], [P, P, deck], [0, -P, deck - 0.4]] : [[0, 0, deck], [P, 0, deck]], seen = new Set<string>(), leg = (u: number, v: number, h: number): void => { const p = at(u, 0, v); g.use(GREEN); post(g, p[0], Y, p[2], Y + h, 0.045, lo ? 4 : 8); loose.push([p[0], p[2], 0.06]); };
  for (const [u, v, h] of decks) {
    const q = (i: number, j: number, y: number) => at(u + i * H, y, v + j * H); g.use(M.plasticBlack).quad(q(-1, 1, h), q(1, 1, h), q(1, -1, h), q(-1, -1, h)); g.quad(q(-1, -1, h - 0.06), q(1, -1, h - 0.06), q(1, 1, h - 0.06), q(-1, 1, h - 0.06)); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const k = `${(u + i * H).toFixed(1)},${(v + j * H).toFixed(1)}`; if (!seen.has(k)) { seen.add(k); leg(u + i * H, v + j * H, deck + 1.45); } }
    if (!lo) for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { if (decks.some(([U, V]) => Math.abs(U - u - i * P) < 0.1 && Math.abs(V - v - j * P) < 0.1) || (!u && !v && (j === 1 || i === -1)) || (big && u > 0 && !v && i === 1)) continue; g.use(YELLOW); const e = (o: number, y: number) => (i ? at(u + i * H, y, v + o) : at(u + o, y, v + j * H)); for (let k = 0; k < 7; k++) { const p = e((k / 6 - 0.5) * P * 0.94, 0); g.box(p[0], Y + h + 0.45, p[2], 0.022, 0.8, 0.022, 'yY'); } for (const y of [0.05, 0.86]) beam(g, e(-H, h + y), e(H, h + y), 0.04); }
  }
  g.use(RED); const r = (i: number, j: number, y: number) => at(P + i * 0.85, y, j * 0.85), top = deck + 1.45; for (const [i, j, k, l] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) g.face3(r(i, j, top), r(k, l, top), at(P, top + 0.6, 0)); g.quad(r(-1, -1, top), r(1, -1, top), r(1, 1, top), r(-1, 1, top));
  const L = deck * 1.75, m = lo ? 3 : 8, prof = (t: number) => (t < 0.82 ? lerp(deck, 0.3, t / 0.82) : lerp(0.3, 0.26, (t - 0.82) / 0.18)), o = (t: number, w: number, y = 0) => at(w, prof(t) + y, H + t * L); g.use(BLUE); for (let i = 0; i < m; i++) { const t = i / m, T = (i + 1) / m; g.quad2(o(t, -0.26), o(t, 0.26), o(T, 0.26), o(T, -0.26)); for (const e of [-0.26, 0.26]) g.quad2(o(t, e), o(T, e), o(T, e, 0.2), o(t, e, 0.2)); }
  for (const t of [0.5, 0.95]) { const p = o(t, 0); g.use(GREEN).box(p[0], (Y + p[1]) / 2, p[2], 0.06, p[1] - Y, 0.06, 'yY'); } g.use(YELLOW); const foot = (y: number) => -H - 0.5 * (1 - y / (deck + 0.7)); for (const e of [-0.24, 0.24]) beam(g, at(foot(0), 0, e), at(-H, deck + 0.7, e), 0.035); for (let y = 0.28; y < deck; y += 0.28) beam(g, at(foot(y), y, -0.24), at(foot(y), y, 0.24), 0.03, 0.03, [0, 1, 0], false);
  if (big) { const e0 = P * 1.5; for (const e of [-0.45, 0.45]) { g.use(GREEN); beam(g, at(e0, 2.15, e), at(e0 + 2.6, 2.15, e), 0.05); leg(e0 + 2.6, e, 2.2); } g.use(YELLOW); for (let i = 0; i < 8; i++) beam(g, at(e0 + 0.2 + i * 0.32, 2.15, -0.45), at(e0 + 0.2 + i * 0.32, 2.15, 0.45), 0.03, 0.03, [0, 1, 0], false); }
}
/** Swings: a bar on two pairs of legs, buckets for the small ones, belts for the others. */
function swings({ g, lo, loose, solid }: Work, x: number, z: number, a: number, seats: number): void {
  const c = Math.cos(a), s = Math.sin(a), at = (u: number, y: number, v = 0): V3 => [x + c * u - s * v, Y + y, z + s * u + c * v], W = (seats * 0.95 + 0.7) / 2, H = 2.5; g.use(M.galvanised); beam(g, at(-W, H), at(W, H), 0.075); for (const e of [-1, 1]) for (const v of [-0.95, 0.95]) { const p = at(e * (W + 0.12), 0, v); beam(g, p, at(e * W, H), 0.06); loose.push([p[0], p[2], 0.07]); }
  for (let i = 0; i < seats; i++) { const u = (i - (seats - 1) / 2) * 0.95, small = i < seats / 2, y = small ? 0.72 : 0.5, p = at(u, 0); g.use(M.steelDark); if (!lo) for (const e of [-0.17, 0.17]) beam(g, at(u + e, H), at(u + e, y), 0.012, 0.012, [0, 1, 0], false); g.use(M.rubber).box(p[0], Y + y, p[2], 0.34, small ? 0.24 : 0.03, small ? 0.3 : 0.18); } const p = at(-W, 0), q = at(W, 0); solid.push(bar(p[0], p[2], q[0], q[2], 0.5));
}
/** Picnic table of planks on a steel frame. */
function table({ g, lo, solid }: Work, x: number, z: number, a: number): void {
  const c = Math.cos(a), s = Math.sin(a), f = new Face([x, Y + landAt(x, z), z], c, s, 1); g.use(M.wood); for (const [d, h, wide] of [[0, 0.74, 0.72], [-0.7, 0.44, 0.26], [0.7, 0.44, 0.26]] as const) { const n = lo ? 1 : Math.round(wide / 0.14), k = wide / n / 2; for (let i = 0; i < n; i++) { const e = d - wide / 2 + (2 * i + 1) * k, r = lo ? k : k - 0.006; slab(g, f, -0.92, h - 0.045, 0.92, h, e - r, e + r); g.quad(f.p(0.92, h - 0.045, e - r), f.p(-0.92, h - 0.045, e - r), f.p(-0.92, h, e - r), f.p(0.92, h, e - r)); } }
  g.use(M.steelDark); for (const u of [-0.65, 0.65]) for (const e of [-1, 1]) { beam(g, f.p(u, 0, e * 0.68), f.p(u, 0.7, e * 0.2), 0.05); beam(g, f.p(u, 0.37, 0), f.p(u, 0.37, e * 0.8), 0.045); } solid.push(bar(x - c * 0.9, z - s * 0.9, x + c * 0.9, z + s * 0.9, 0.8));
}
const BIG = [-2629.4, -813.6, -2630.6, -794.4, -2607.7, -792.9, -2606.4, -812.1], SMALL = ringRect(-2634.5, -784.6, -2615.8, -767.4), SWINGS = ringRect(-2642.5, -801.5, -2633.5, -794.5);
const playground = site({ id: 'bellwoods-playground', name: 'Trinity Bellwoods playground', blurb: 'Swings, slides and a round wading pool beside the recreation centre', x: -2619, z: -790, bare: [BIG, SMALL, SWINGS, ringCircle(-2607.7, -769.5, 8.2, 14)], view: lookFrom(-2603.5, -806, -2617, -802) }, (w) => {
  const { g } = w; for (const ring of [BIG, SMALL, SWINGS]) { g.use(CHIPS).extrude(ring, Y, Y + 0.03, { bottom: false }); g.use(M.concrete); for (const f of Face.ring(ring, Y)) { slab(g, f, -0.07, 0, f.len + 0.07, 0.09, -0.07, 0.07); g.quad(f.p(f.len, 0.03, -0.07), f.p(0, 0.03, -0.07), f.p(0, 0.09, -0.07), f.p(f.len, 0.09, -0.07)); } }
  climber(w, -2620, -804, 0.35, 1.8, true); climber(w, -2625, -777, 1.9, 1.1, false); swings(w, -2638, -798, 0.06, 4); g.use(M.concrete).lathe(-2607.7, -769.5, [[6.95, Y], [6.95, Y + 0.1], [6.55, Y + 0.1], [6.55, Y]], w.lo ? 20 : 48); g.use(M.galvanised); post(g, -2607.7, Y, -769.5, Y + 1.5, 0.06, 8); w.loose.push([-2607.7, -769.5, 0.15]);
});
const TABLES: readonly V2[] = [[-2491, -603], [-2652, -770], [-2662, -781], [-2560, -843], [-2501, -688], [-2541, -704], [-2558, -679], [-2568, -670], [-2549, -671], [-2498, -811], [-2600.5, -803], [-2602, -831], [-2603, -900], [-2461, -916]];
const tables = site({ id: 'bellwoods-lawns', name: 'Trinity Bellwoods lawns', blurb: 'On warm afternoons half of Queen West sits here on blankets', x: -2538, z: -760, bare: TABLES.map(([x, z]) => ringCircle(x, z, 1.7, 8)), view: lookFrom(-2538, -735, -2538, -690) }, (w) => { TABLES.forEach(([x, z], i) => table(w, x, z, i * 1.9)); });

// ---------------------------------------------------------------- the stairs into the bowl

const bowl = site({ id: 'bellwoods-dog-bowl', name: 'The dog bowl', blurb: 'The last open piece of the Garrison Creek ravine. Dogs run free on its floor, people sit on the slopes, sleds go down them in winter', x: -2558, z: -990, bare: [bar(-2558, -1008.4, -2531, -1018.6, 2.2), ringRect(-2587, -991, -2578, -959)], view: lookFrom(-2529.5, -1012, -2540, -985) }, ({ g, lo, solid }) => {
  BOWL_STAIRS.forEach((S, wooden) => { // concrete with handrails in the east, planks set into the earth in the west
    const P: V3[] = []; for (let i = 0; i < S.length; i += 3) P.push([S[i]!, S[i + 2]!, S[i + 1]!]); P.sort((a, b) => a[1] - b[1]); const at = (y: number): V3 => { let i = 0; while (i + 2 < P.length && y > P[i + 1]![1]) i++; const a = P[i]!, b = P[i + 1]!; return v3.lerp(a, b, (y - a[1]) / (b[1] - a[1] || 1)); };
    const low = P[0]![1], high = P.at(-1)![1], n = Math.round((high - low) / 0.155), r = (high - low) / n, W = wooden ? 0.8 : 1.2, rails: [V3[], V3[]] = [[], []];
    for (let i = 0; i < n; i++) { const a = at(low + i * r), b = at(low + (i + 1) * r), dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, y = Y + low + (i + 0.5) * r, q = (p: V3, s: number, h: number): V3 => [p[0] - (dz / L) * s * W, h, p[2] + (dx / L) * s * W]; g.use(wooden ? CHIPS : M.concrete).quad(q(a, 1, y), q(b, 1, y), q(b, -1, y), q(a, -1, y)); g.use(wooden ? M.wood : M.concrete).quad(q(a, 1, y - r), q(a, 1, y), q(a, -1, y), q(a, -1, y - r)); for (const s of [-1, 1]) g.quad2(q(a, s, y - 0.7), q(b, s, y - 0.7), q(b, s, y), q(a, s, y)); if (!wooden && (i % 4 === 0 || i === n - 1)) for (const s of [0, 1] as const) rails[s].push(q(a, s ? 1.02 : -1.02, y)); }
    g.use(M.galvanised); for (const line of rails) line.forEach((a, i) => { if (!lo) post(g, a[0], a[1], a[2], a[1] + 1.05, 0.022); const b = line[i + 1]; if (!b) return; for (const h of [1.05, 0.58]) beam(g, [a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.042, 0.042, [0, 1, 0], false); solid.push(bar(a[0], a[2], b[0], b[2], 0.05)); });
  });
});

export const BELLWOODS: LandmarkDef[] = [gates, bowl, playground, tennis, ...diamonds, tables];
