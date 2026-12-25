/**
 * Old City Hall: a square Romanesque quadrangle of buff and brown sandstone with four steep-roofed corner pavilions,
 * gabled centres and an off-centre clock tower on the axis of Bay Street. Heights follow the City's 3-D survey.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { Face, hands, PROFILE, TAU, arch, band, beam, boss, circle, clean, doors, gableSlopes, lerp, lookFrom, rail, rect, reveal, ringRect, sheet, shift, skirt, slab, steps, sweep, text, v3, window } from './kit.ts';
import { Emit, GL, L, M, litGlass } from './mats.ts';
import { defineMaterial } from '../../core/materials.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef } from './types.ts';

const OX = 121.2, OZ = -615, S = (r: number[]) => shift(r, -OX, -OZ), RR = (x0: number, z0: number, x1: number, z1: number) => S(ringRect(x0, z0, x1, z1));
const BUFF = defineMaterial('lm.oc.sandstone', { color: [0.515, 0.457, 0.42], rough: 0.93, tex: 'limestone' });
const RED = defineMaterial('lm.oc.brownstone', { color: [0.375, 0.283, 0.25], rough: 0.93, tex: 'limestone' });
const TRIM = defineMaterial('lm.oc.trim', { color: [0.49, 0.43, 0.385], rough: 0.85, tex: 'plaster' });
const RTRIM = defineMaterial('lm.oc.trim.brown', { color: [0.355, 0.262, 0.23], rough: 0.85, tex: 'plaster' });
/** Sheets of dull grey metal, renewed all over: the green copper of old pictures is gone. */
const ROOF = defineMaterial('lm.oc.roof', { color: [0.43, 0.45, 0.462], rough: 0.52, metal: 0.3, tex: 'metal_corrugated', texSize: 3.85 });
const SEAM = defineMaterial('lm.oc.roof.seam', { color: [0.33, 0.345, 0.355], rough: 0.5, metal: 0.3 });
const FLASH = defineMaterial('lm.oc.flashing', { color: [0.55, 0.57, 0.58], rough: 0.45, metal: 0.6 });
const DIAL = defineMaterial('lm.oc.dial', { color: [0.66, 0.7, 0.66], rough: 0.35, emissive: [0.92, 1, 0.86], emit: 2.6, channel: Emit.Night, noSnow: true });
const INK = defineMaterial('lm.oc.dial.iron', { color: [0.05, 0.085, 0.08], rough: 0.5, metal: 0.3, noSnow: true });
const VOID = defineMaterial('lm.oc.void', { color: [0.035, 0.03, 0.028], rough: 1, noSnow: true });
const MEMORIAL = defineMaterial('lm.oc.memorial', { color: [0.6, 0.585, 0.55], rough: 0.8, tex: 'granite' });
const DOOR = defineMaterial('lm.oc.door', { color: [0.3, 0.1, 0.07], rough: 0.5, coat: 0.3 });
const FRAME = defineMaterial('lm.oc.frame', { color: [0.16, 0.1, 0.08], rough: 0.6 });

/** One opening: arched or square, u centre, width, sill, springing or head. */
interface Op { a: boolean; u: number; w: number; v: number; t: number; m?: number; x?: number[]; /** voussoirs */ r?: number; fill?: number; deep?: number; sill?: boolean }
const A = (u: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => ({ a: true, u, w, v, t, ...o });
const R = (u: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => ({ a: false, u, w, v, t, ...o });
const each = (us: number[], f: (u: number) => Op) => us.map(f);

function voussoirs(g: Geo, f: Face, u: number, vs: number, r: number, t: number, d: number, n: number): void {
  const P = (q: number, i: number, k: number): V3 => { const a = Math.PI * (1 - i / n); return f.p(u + Math.cos(a) * q, vs + Math.sin(a) * q, k); };
  for (let i = 0; i < n; i++) { g.quad(P(r, i, d), P(r, i + 1, d), P(r + t, i + 1, d), P(r + t, i, d)); if (r > 0.7) g.quad(P(r + t, i, d), P(r + t, i + 1, d), P(r + t, i + 1, 0), P(r + t, i, 0)); if (r > 1.2 && r < 1.8) g.quad(P(r, i + 1, d), P(r, i, d), P(r, i, -0.05), P(r, i + 1, -0.05)); }
}

/** Wall between v0 and v1 (or a gable outline) with real openings, brownstone bands and arches. */
function front(g: Geo, hi: boolean, f: Face, v0: number, v1: number, ops: Op[], bands: V2[], seed: number, o: { mat?: number; apex?: number; w?: number; /** painted-on openings for walls nobody can walk up to */ flat?: boolean } = {}): void {
  const w = o.w ?? f.len, mat = o.mat ?? BUFF, r = rng(seed), out: V2[] = o.apex ? [[0, v0], [w, v0], [w, v1], [w / 2, o.apex], [0, v1]] : rect(0, v0, w, v1), loop = (p: Op, n: number) => (p.a ? arch(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t, p.w / 2, n) : rect(p.u - p.w / 2, p.v, p.u + p.w / 2, p.t));
  if (!hi) {
    g.use(mat); sheet(g, f, out); g.use(RED); for (const [a, b] of bands) g.quad(f.p(0, a, 0.12), f.p(w, a, 0.12), f.p(w, b, 0.12), f.p(0, b, 0.12));
    for (const p of ops) { if (p.w < 0.7) continue; g.use(p.fill ?? GL.dim); sheet(g, f, loop(p, 3), [], 0.2); } return;
  }
  const flat = o.flat ?? false, loops = ops.map((p) => loop(p, p.w > 2 ? 8 : p.w > 1.45 ? 6 : 4)); g.use(mat); sheet(g, f, out, flat ? [] : loops);
  g.use(RED); for (const [a, b] of bands) { // stop the band at every opening it meets
    const cut = ops.filter((p) => p.v < b - 0.02 && (p.a ? p.t + p.w / 2 + (p.r ?? 0) : p.t) > a + 0.02).map((p) => { const e = p.w / 2 + (p.a && b > p.t ? (p.r ?? 0) : 0); return [p.u - e, p.u + e] as V2; }).sort((p, q) => p[0] - q[0]), k = o.apex && a > v1 ? ((a - v1) / (o.apex - v1)) * (w / 2) : 0; let u = k;
    for (const [c, d] of [...cut, [w - k, w] as V2]) { if (c - u > 0.12) g.quad(f.p(u, a, 0.02), f.p(c, a, 0.02), f.p(c, b, 0.02), f.p(u, b, 0.02)); u = Math.max(u, d); }
  }
  ops.forEach((p, i) => {
    const big = p.w > 1.9, L0 = loops[i]!, D = p.deep ?? (big ? 0.5 : 0.32);
    if (flat) { g.use(p.fill ?? litGlass(r())); sheet(g, f, L0, [], 0.02); }
    else if (big && p.fill === undefined) { window(g, f, L0, { glass: litGlass(r()), frame: TRIM, depth: D, t: 0, mullions: p.m ?? 0, bar: 0.2 }, TRIM); for (const x of p.x ?? [0.52]) { const v = lerp(p.v, p.t, x), e = 0.09, a = p.u - p.w / 2, b = p.u + p.w / 2; g.quad(f.p(a, v - e, 0.05 - D), f.p(b, v - e, 0.05 - D), f.p(b, v + e, 0.05 - D), f.p(a, v + e, 0.05 - D)); } }
    else { g.use(TRIM); reveal(g, f, L0, 0, -D, p.v > 9); g.use(p.fill ?? litGlass(r())); sheet(g, f, L0, [], -D); if (p.fill === undefined && !p.a) { g.use(p.m ? TRIM : FRAME); const e = p.m ? 0.08 : 0.04; for (const x of p.x ?? [0.52]) { const v = lerp(p.v, p.t, x); g.quad(f.p(p.u - p.w / 2, v - e, 0.05 - D), f.p(p.u + p.w / 2, v - e, 0.05 - D), f.p(p.u + p.w / 2, v + e, 0.05 - D), f.p(p.u - p.w / 2, v + e, 0.05 - D)); } for (let k = 1; k <= (p.m ?? 0); k++) slab(g, f, p.u - p.w / 2 + (p.w * k) / (p.m! + 1) - 0.08, p.v, p.u - p.w / 2 + (p.w * k) / (p.m! + 1) + 0.08, p.t, -D, 0.1 - D, 'tb'); } }
    if (p.r) { g.use(RED); voussoirs(g, f, p.u, p.t, p.w / 2, p.r, flat || p.w < 1.4 ? 0.035 : 0.1, p.w > 2 ? 8 : p.w > 1.45 ? 6 : 4); }
    if (p.sill !== false && p.v > 1 && !flat && p.w > 1.3) { g.use(RTRIM); slab(g, f, p.u - p.w / 2 - 0.12, p.v - 0.2, p.u + p.w / 2 + 0.12, p.v, 0, 0.12, 'lrb'); }
  });
}
/** Engaged colonnette with block base and capital. */
const colon = (g: Geo, f: Face, u: number, v0: number, v1: number, r: number, d = 0.08) => {
  g.use(TRIM); const P = (k: number, v: number): V3 => { const a = (k / 3) * Math.PI; return f.p(u - Math.cos(a) * r, v, d + Math.sin(a) * r); }; const N = (k: number): V3 => { const a = (k / 3) * Math.PI, c = -Math.cos(a), q = Math.sin(a); return [f.ux * c + f.nx * q, 0, f.uz * c + f.nz * q]; };
  const b = g.vertexCount; for (let k = 0; k <= 3; k++) { g.v(P(k, v0 + r), N(k), k * r, v0); g.v(P(k, v1 - r * 1.5), N(k), k * r, v1); } for (let k = 0; k < 3; k++) { const q = b + k * 2; g.tri(q, q + 2, q + 3).tri(q, q + 3, q + 1); }
  g.use(RTRIM); slab(g, f, u - r * 1.35, v1 - r * 1.6, u + r * 1.35, v1, 0, d + r * 1.4, 'tb'); slab(g, f, u - r * 1.25, v0, u + r * 1.25, v0 + r, 0, d + r * 1.3, 'lrtb');
};

/** Sloping roof plane, eave a→b, ridge d→c above it: grey sheets with a standing seam every sixty centimetres, all of them straight up the slope. */
const plane = (g: Geo, a: V3, b: V3, c: V3, d: V3) => {
  const e = v3.norm(v3.sub(b, a)), on = (p: V3) => v3.dot(v3.sub(p, a), e), up = (p: V3) => v3.len(v3.sub(p, v3.add(a, v3.scale(e, on(p))))), at = (p: V3): V2 => [on(p), up(p)]; g.use(ROOF);
  if (v3.len(v3.sub(c, d)) < 0.01) { const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))), [i, j, k] = [a, b, c].map((p) => g.v(p, n, ...at(p))); g.tri(i!, j!, k!); } else g.quad(a, b, c, d, [at(a), at(b), at(c), at(d)]);
};

/** Hipped roof with a short ridge along z (or x). */
function hipped(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, y: number, top: number, ridge: [number, number, number, number]): void {
  const [ax, az, bx, bz] = ridge, P: V3 = [ax, top, az], Q: V3 = [bx, top, bz], NW: V3 = [x0, y, z0], SW: V3 = [x0, y, z1], SE: V3 = [x1, y, z1], NE: V3 = [x1, y, z0], alongX = Math.abs(bx - ax) > Math.abs(bz - az);
  if (alongX) { plane(g, SW, SE, Q, P); plane(g, NE, NW, P, Q); plane(g, NW, SW, P, P); plane(g, SE, NE, Q, Q); } else { plane(g, NW, SW, Q, P); plane(g, SE, NE, P, Q); plane(g, SW, SE, Q, Q); plane(g, NE, NW, P, P); }
  if (!hi) return; g.use(SEAM); beam(g, [ax, top + 0.05, az], [bx, top + 0.05, bz], 0.34, 0.3); for (const p of [P, Q]) g.lathe(p[0], p[2], [[0.36, top - 0.1], [0.42, top + 0.35], [0.16, top + 0.7], [0.02, top + 1.3]], 5);
  for (const [c, r] of [[NW, P], [SW, alongX ? P : Q], [SE, Q], [NE, alongX ? Q : P]] as [V3, V3][]) beam(g, c, r, 0.2, 0.16, [0, 1, 0], false);
}

/** Gabled stone dormer flush with the wall below, colonnettes with pinnacles either side. */
function dormer(g: Geo, hi: boolean, f: Face, u: number, w: number, v0: number, ve: number, va: number, back: number, op: Op[]): void {
  const h = w / 2, q = f.sub(u - h, u + h, 0, 0.22); front(g, hi, q, v0, ve, op, [], Math.round(u * 7 + v0), { apex: va }); g.use(BUFF);
  for (const [a, b] of [[0, 1], [1, 0]] as const) { const U = a ? w : 0; if (b) g.quad(q.p(U, v0, -back), q.p(U, v0, 0), q.p(U, ve, 0), q.p(U, ve, -back)); else g.quad(q.p(U, v0, 0), q.p(U, v0, -back), q.p(U, ve, -back), q.p(U, ve, 0)); }
  g.use(ROOF); gableSlopes(g, q, 0, w, ve, va - ve, -back, 0.05, 0.2); if (!hi) return;
  g.use(FLASH); for (const [a, b] of [[0, h], [h, w]] as const) { const A = (u: number, k: number, d: number): V3 => q.p(u, (u === h ? va : ve) + k, d); g.quad(A(a, -0.12, 0.12), A(b, -0.12, 0.12), A(b, 0.16, 0.12), A(a, 0.16, 0.12)); g.quad(A(a, 0.16, 0.12), A(b, 0.16, 0.12), A(b, 0.16, -0.3), A(a, 0.16, -0.3)); }
  g.use(RTRIM); const T = q.p(h, 0, 0); g.lathe(T[0], T[2], [[0.22, va], [0.22, va + 0.5], [0.02, va + 1.25]], 5);
  if (w > 3.5) { const cv = ve + (va - ve) * 0.36, P = (i: number, r: number): V3 => q.p(h + Math.cos((i / 12) * TAU) * r, cv + Math.sin((i / 12) * TAU) * r, 0.03); band(g, q, circle(h, cv, 0.88, 12), circle(h, cv, 0.7, 12), 0.03); for (let i = 0; i < 12; i += 2) g.face3(P(i, 0.12), P(i + 1, 0.6), P(i + 2, 0.12)); }
  for (const e of [-0.12, w + 0.12]) { const p = q.p(e, 0, 0.02), r = w > 3.5 ? 0.3 : 0.2; g.use(RTRIM); g.lathe(p[0], p[2], [[r, v0 - 0.2], [r, ve + 0.7], [r, ve + 0.7], [r * 1.35, ve + 0.9], [0.03, ve + 2.7]], 5); }
}

/** Corner pavilion. Walls in ring order W S E N: 'A' three grouped arches, 'B' two single ones, 'r' plain return, '-' buried. */
function pavilion(g: Geo, near: boolean, box: [number, number, number, number], kinds: string, ridge: [number, number, number, number], seed: number): void {
  const hi = near;
  const [x0, z0, x1, z1] = box, r = RR(x0, z0, x1, z1), EAVE = 27.7, F = Face.ring(r), up: V2[] = [[6.3, 6.7], [8.7, 9.3], [12.7, 13.05], [14.35, 14.75], [15.75, 16.15], [19.2, 19.55], [22.2, 22.6]];
  F.forEach((f, i) => {
    const k = kinds[i]!, c = f.len / 2; if (k === '-') { g.use(BUFF); sheet(g, f, rect(0, 15, f.len, EAVE)); return; }
    if (k === 'r') { front(g, hi, f, 0.1, 3.9, [], [], 0, { mat: RED }); const e = [c - 6.6, c + 6.6]; front(g, hi, f, 3.9, EAVE, e.flatMap((u) => [R(u, 1.2, 5.2, 8.3), A(u, 1.2, 11.4, 15.2, { r: 0.6 }), A(u, 0.95, 21, 22.9, { r: 0.45 })]), [up[1]!, up[4]!, up[6]!], seed + i, { flat: true }); return; }
    const b = k === 'B', off = b ? [-6.1, 0, 6.1] : [-5, 0, 5]; const flat = i === 3, high = flat || i === 2; front(g, hi, f, 0.1, 3.9, each(off, (o) => R(c + o, 2.3, 1.4, 3.3, { m: 1, x: [] })), [], seed + i * 3, { mat: RED, flat });
    front(g, hi, f, 3.9, EAVE, [...off.flatMap((o) => [R(c + o - 0.72, 1.12, 5.0, 8.35, { x: [0.64] }), R(c + o + 0.72, 1.12, 5.0, 8.35, { x: [0.64] })]), ...(b ? each([-5.1, 5.1], (o) => A(c + o, 2.7, 11.3, 15.9, { r: 1.15, m: 1, x: [0.62, 1] })) : each([-4.75, 0, 4.75], (o) => A(c + o, 3.1, 11.3, 15.9, { r: 0.8, m: 1, x: [0.62, 1] }))), ...each(b ? [-7.6, -6.15, -4.7, -0.8, 0.8, 4.7, 6.15, 7.6] : [-6.3, -4.8, -0.8, 0.8, 4.8, 6.3], (o) => A(c + o, 0.98, 21, 22.9, { r: 0.44, sill: false }))], up, seed + i * 5 + 1, { flat: high });
    if (!hi || flat) return; if (high) { g.use(TRIM); boss(g, f, rect(c - 1.7, 12.9, c + 1.7, 14.6), 0, 0.09); return; }
    if (b) { g.use(TRIM); boss(g, f, rect(c - 1.7, 12.9, c + 1.7, 14.6), 0, 0.09); g.use(RTRIM); boss(g, f, inset4(c - 1.45, 13.1, c + 1.45, 14.4), 0.09, 0.14); } else for (const o of [-6.75, -2.37, 2.37, 6.75]) colon(g, f, c + o, 11.1, 15.9, 0.27);
    for (const o of b ? [-6.88, -5.42, 5.42, 6.88, 0] : [-5.55, 5.55, 0]) colon(g, f, c + o, 20.95, 22.95, 0.15, 0.06);
    // chequer course
    g.use(TRIM); const n = Math.floor(f.len / 0.78); for (let q = 0; q < n; q++) { const u = ((q + 0.5) * f.len) / n, v = q % 2 ? 9.38 : 9.74; g.quad(f.p(u - 0.2, v, 0.035), f.p(u + 0.2, v, 0.035), f.p(u + 0.2, v + 0.32, 0.035), f.p(u - 0.2, v + 0.32, 0.035)); }
    g.use(RTRIM); const m = Math.floor(f.len / 1.25); for (let q = 0; q < m; q++) { const u = ((q + 0.5) * f.len) / m; if (Math.abs(u - c) > 2.7) slab(g, f, u - 0.18, 25.25, u + 0.18, 25.75, 0, 0.42, 'tb'); }
  });
  g.use(RED); sweep(g, r, true, hi ? PROFILE.plinth(0.32, 1.25) : [[0.3, 0], [0.3, 1.1], [0, 1.25]], 0.1); if (hi) { sweep(g, r, true, PROFILE.string(0.18, 0.3), 3.85); sweep(g, r, true, [[0, 9.3], [0.02, 9.3], [0.02, 10.1], [0, 10.1]]); }
  g.use(RTRIM); sweep(g, r, true, hi ? PROFILE.string(0.3, 0.55) : [[0, 0], [0.3, 0.3], [0, 0.55]], 20.35); sweep(g, r, true, hi ? [[0, 25.2], [0.2, 25.25], [0.2, 25.7], [0.62, 25.8], [0.66, 26.25], [0, 26.35]] : [[0, 25.2], [0.6, 25.7], [0, 26.35]]); g.use(FLASH); if (hi) sweep(g, r, true, [[0.0, 26.36], [0.68, 26.26], [0.68, 26.3], [0, 26.44]]);
  g.use(SEAM); const E = sweep(g, r, true, [[0, 27.4], [0.34, 27.5], [0.42, 27.85], [0.05, 27.9]]); void E;
  const [ax, az, bx, bz] = ridge; hipped(g, hi, x0 - OX - 0.12, z0 - OZ - 0.12, x1 - OX + 0.12, z1 - OZ + 0.12, 27.88, 42.3, [ax - OX, az - OZ, bx - OX, bz - OZ]);
  F.forEach((f, i) => { if ('AB'.includes(kinds[i]!)) dormer(g, hi && i !== 3, f, f.len / 2, 4.7, 26.4, 30.9, 34.5, 5.5, [R(2.35, 2.9, 26.9, 30.7, { m: 2, x: [0.36, 0.7], sill: false })]); });
}
const inset4 = (a: number, b: number, c: number, d: number): V2[] => rect(a, b, c, d);

/** Lower wing between pavilion and centre. */
function link(g: Geo, hi: boolean, ax: number, az: number, bx: number, bz: number, seed: number, plain = false): void {
  const f = Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), c = f.len / 2, n = Math.max(2, Math.round(f.len / 3)), us = Array.from({ length: n }, (_, i) => (f.len * (i + 0.5)) / n), EAVE = 21.2;
  front(g, hi, f, 0.1, 3.9, each(us, (u) => R(u, 1.3, 1.4, 3.3, { x: [] })), [], seed, { mat: RED });
  front(g, hi, f, 3.9, EAVE, us.flatMap((u, i) => [R(u, 1.5, 5, 8.35, { x: [0.64] }), ...(plain && i % 2 ? [] : [A(u - 0.62, 0.95, 10.6, 12.6, { r: 0.42 }), A(u + 0.62, 0.95, 10.6, 12.6, { r: 0.42 })]), R(u, 2.15, 16, 18.1, { m: 1, x: [], sill: false })]), [[6.3, 6.7], [8.7, 9.3], [14.2, 14.6], [18.2, 19.5]], seed + 1, { flat: plain || ax > 160 });
  g.use(RTRIM); const path = [f.p(0, 0), f.p(f.len, 0)].flatMap((p) => [p[0], p[2]]); sweep(g, path, false, PROFILE.string(0.2, 0.35), 15.55, false); sweep(g, path, false, hi ? [[0, 19.5], [0.16, 19.55], [0.2, 19.95], [0.5, 20.05], [0.52, 20.35], [0, 20.45]] : [[0, 19.5], [0.5, 20], [0, 20.45]], 0, false); g.use(SEAM); sweep(g, path, false, [[0, 21], [0.3, 21.1], [0.36, 21.4], [0, 21.45]], 0, false);
  if (hi && !plain) for (const u of us) colon(g, f, u + f.len / n / 2 - (u > f.len * 0.8 ? 0.24 : 0), 15.95, 18.15, 0.2, 0.05);
  if (!plain) dormer(g, hi && ax < 160, f, c, 2.7, 20.5, 24.7, 27.2, 4.4, [A(1.35, 1.25, 21.3, 23.7, { r: 0.35, m: 1, x: [0.5], sill: false })]);
}

/** Gabled frontispiece between two square turrets (Bay and James Street sides). */
function sideCentre(g: Geo, hi: boolean, west: boolean): void {
  const x = west ? 77.6 : 164.7, f = west ? Face.from(x - OX, -624.9 - OZ, x - OX, -613 - OZ) : Face.from(x - OX, -613 - OZ, x - OX, -624.9 - OZ), c = f.len / 2, s = west ? 11 : 12;
  front(g, hi, f, 0.1, 9.2, [A(c, 3.5, 0.15, 5.4, { r: 1.35, fill: GL.dim, deep: 1.5 }), A(c - 4.3, 1.5, 1.5, 4.2, { r: 0.7, x: [0.62] }), A(c + 4.3, 1.5, 1.5, 4.2, { r: 0.7, x: [0.62] })], [[0.1, 0.9], [3.4, 3.9]], s + 2);
  front(g, hi, f, 9.2, 25.6, [...each([-4.35, -1.45, 1.45, 4.35], (o) => R(c + o, 1.75, 11, 16.9, { m: 1, x: [0.36, 0.7] })), ...each([-3.9, -2, 2, 3.9], (o) => A(c + o, 1.05, 22.5, 24.6, { r: 0.42, sill: false })), A(c, 1.5, 22.5, 25, { r: 0.42, sill: false }), R(c, 1.5, 29.6, 31.8, { m: 1, x: [0.5] })], [[9.2, 10.4], [13.7, 14.2], [19.2, 21.7], [27.6, 28.4]], s, { apex: 36.4, flat: !west });
  if (hi) {
    g.use(TRIM); for (const o of [-4.35, -1.45, 1.45, 4.35]) boss(g, f, arch(c + o - 0.8, 17.5, c + o + 0.8, 17.6, 0.8, 6), 0, 0.05); g.use(RED); for (const o of [-4.35, -1.45, 1.45, 4.35]) voussoirs(g, f, c + o, 17.6, 0.85, 0.5, 0.1, 6);
    if (west) for (const o of [-5.6, -2.9, 0, 2.9, 5.6]) colon(g, f, c + o, 10.95, 17.3, 0.22); if (west) for (const o of [-4.75, -2.95, -1.12, 1.12, 2.95, 4.75]) colon(g, f, c + o, 22.4, 24.65, 0.17, 0.06);
    g.use(TRIM); for (let i = 0; i < 14; i++) slab(g, f, ((i + 0.5) * f.len) / 14 - 0.24, 19.75 + (i % 2) * 0.8, ((i + 0.5) * f.len) / 14 + 0.24, 20.25 + (i % 2) * 0.8, 0.03, 0.08, 'lr');
    for (const o of [-5.2, -3.4, 3.4, 5.2]) colon(g, f, c + o, 1.5, 4.25, 0.14, 0.06); // narrow windows between small columns on either side of the way in
    const dr = f.sub(c - 1.55, c + 1.55, 0.15, -1.45); doors(g, dr, 0.05, 3.05, 4.4, 2, { frame: DOOR, glass: GL.lobby, pull: L.brass, panel: 0.7, rail: 0.14, transom: 1.3, lite: true }); g.use(FLASH); beam(g, f.p(0, 25.6, 0.05), f.p(c, 36.5, 0.05), 0.5, 0.28, f.n, false); beam(g, f.p(c, 36.5, 0.05), f.p(f.len, 25.6, 0.05), 0.5, 0.28, f.n, false);
  }
  const a = f.p(-0.2, 25.4, 0), b = f.p(f.len + 0.2, 25.4, 0), k = f.p(c, 36.3, 0), D = -17, a2 = f.p(-0.2, 25.4, D), b2 = f.p(f.len + 0.2, 25.4, D), k2 = f.p(c, 36.3, D); plane(g, a2, a, k, k2); plane(g, b, b2, k2, k);
  for (const [z0, z1] of [[-630.9, -624.8], [-613.1, -607]] as const) {
    const X0 = west ? 76.9 : 158.9, X1 = X0 + 6, r = RR(X0, z0, X1, z1);
    Face.ring(r).forEach((q, i) => { const m = q.len / 2, face = i === (west ? 0 : 2), side = i % 2 === 1; if (!face && !side) { g.use(BUFF); sheet(g, q, rect(0, 19, q.len, 29.3)); return; }
      front(g, hi, q, 0.1, 29.3, [...(face ? [R(m, 1.3, 5.2, 8.2), A(m, 1.4, 10.6, 12.9, { r: 0.6 }), A(m - 0.62, 0.86, 15.6, 17.3, { r: 0.4 }), A(m + 0.62, 0.86, 15.6, 17.3, { r: 0.4 })] : []), R(m, 3.3, 22, 26.3, { m: 3, x: [0.34, 0.67] })], [[0.1, 3.9], [6.3, 6.7], [8.7, 9.8], [13.8, 14.2], [18.8, 19.2], [26.6, 28.9]], Math.round(z0) + i + 900, { flat: !west || !face }); });
    g.use(RTRIM); sweep(g, r, true, PROFILE.string(0.28, 0.5), 20.6); sweep(g, r, true, [[0, 28.7], [0.4, 29.2], [0.42, 29.5], [-0.15, 29.6]]); g.use(TRIM); const t = RR(X0 + 0.25, z0 + 0.25, X1 - 0.25, z1 - 0.25); g.extrude(t, 29.5, 31.4, { top: false });
    if (hi && west) { g.use(VOID); Face.ring(t).forEach((q, i) => { if (i === (west ? 2 : 0)) return; for (let u = 0.5; u < q.len - 0.3; u += 0.56) g.quad(q.p(u, 29.75, 0.02), q.p(u + 0.24, 29.75, 0.02), q.p(u + 0.24, 30.95, 0.02), q.p(u, 30.95, 0.02)); }); }
    g.use(SEAM); sweep(g, r, true, [[-0.2, 31.2], [0.12, 31.35], [0.2, 31.65], [0, 31.7]]); const cx = X0 + 3 - OX, cz = (z0 + z1) / 2 - OZ, q = RR(X0 - 0.1, z0 - 0.1, X1 + 0.1, z1 + 0.1), T: V3 = [cx, 39.7, cz]; for (let i = 0; i < 4; i++) plane(g, [q[i * 2]!, 31.68, q[i * 2 + 1]!], [q[((i + 1) % 4) * 2]!, 31.68, q[((i + 1) % 4) * 2 + 1]!], T, T);
    if (hi) { g.use(SEAM); g.lathe(cx, cz, [[0.36, 39.4], [0.12, 40], [0.26, 40.4], [0.02, 41.2]], 5); for (let i = 0; i < 4; i++) beam(g, [q[i * 2]!, 31.7, q[i * 2 + 1]!], T, 0.16, 0.14, [0, 1, 0], false); }
  }
}

function tower(g: Geo, hi: boolean): void {
  const cx = 110.5 - OX, cz = -578.95 - OZ, sq = (h: number) => ringRect(cx - h, cz - h, cx + h, cz + h), H = 4.2, base = sq(5.1), shaft = sq(H);
  Face.ring(base).forEach((f, i) => { const m = f.len / 2; if (i === 3) { g.use(BUFF); sheet(g, f, rect(0, 18, f.len, 22.4)); return; } front(g, hi, f, 0.1, 9.2, i === 1 ? [R(m, 1.6, 1.4, 3.4, { m: 1, x: [] }), R(m, 2.4, 5.2, 8.2, { m: 1 })] : [], [[4.4, 4.9]], i + 70, { mat: RED }); front(g, hi, f, 9.2, 22.4, i === 1 ? [A(m - 0.8, 1.15, 11, 13.2, { r: 0.5 }), A(m + 0.8, 1.15, 11, 13.2, { r: 0.5 }), R(m - 1.1, 0.75, 17, 19.4, { x: [] }), R(m + 1.1, 0.75, 17, 19.4, { x: [] })] : i === 0 ? [R(m, 0.8, 17, 19.4, { x: [] })] : [], [[10.1, 10.5], [14.8, 15.5], [20.2, 20.9]], i + 80); });
  g.use(RED); sweep(g, base, true, PROFILE.plinth(0.4, 1.4), 0.1); skirt(g, base, 22.4, shaft, 24.6); g.use(RTRIM); sweep(g, base, true, PROFILE.string(0.16, 0.35), 9.05); if (hi) sweep(g, base, true, PROFILE.string(0.16, 0.35), 16.2);
  // slit windows between the pilaster strips
  const bel = (m: number): Op[] => [...each([-2.12, 0, 2.12], (o) => A(m + o, 1.34, 52.9, 58.5, { fill: VOID, deep: 1.1, sill: false })), ...each([-2.58, -0.86, 0.86, 2.58], (o) => A(m + o, 1.1, 62.1, 64.1, { r: 0.33, fill: VOID, deep: 0.8, sill: false }))];
  for (const f of Face.ring(shaft)) {
    const m = f.len / 2; front(g, hi, f, 24.5, 66.4, bel(m), [[29.6, 29.95], [35.1, 35.45], [40.6, 40.95], [46.1, 46.45], [51.6, 52.4], [60.9, 61.3], [61.5, 64.9], [65, 66.4]], 31, { flat: f.nx > 0.5 || f.nz < -0.5 }); if (!hi) continue;
    g.use(VOID); for (const v of [27.4, 32.9, 38.4, 43.9]) for (const o of [-2.5, 0, 2.5]) g.quad(f.p(m + o - 0.2, v, 0.015), f.p(m + o + 0.2, v, 0.015), f.p(m + o + 0.2, v + 1.7, 0.015), f.p(m + o - 0.2, v + 1.7, 0.015));
    g.use(RTRIM); for (const o of [-1.28, 1.28]) { const p = f.p(m + o, 0, 0.06); g.cylinder([p[0], 24.4, p[2]], [p[0], 51.6, p[2]], 0.2, 0.2, 6, false); } for (const v of [29.75, 40.75, 46.3]) slab(g, f, 0.6, v, f.len - 0.6, v + 0.2, 0.02, 0.14, 'lr');
    slab(g, f, 0.7, 52.2, f.len - 0.7, 52.75, 0, 0.32, 'lr'); slab(g, f, 0.7, 61.2, f.len - 0.7, 61.55, 0, 0.26, 'lr'); for (const o of [-1.06, 1.06]) colon(g, f, m + o, 52.8, 58.55, 0.24, 0.05); for (const o of [-1.72, 0, 1.72]) colon(g, f, m + o, 61.6, 64.15, 0.17, 0.04);
    g.use(TRIM); { const back = f.nx > 0.5 || f.nz < -0.5; for (const o of [-2.12, 0, 2.12]) for (const v of [54.3, 55.8, 57.3]) g.quad(f.p(m + o - 0.67, v, back ? 0.03 : -0.5), f.p(m + o + 0.67, v, back ? 0.03 : -0.5), f.p(m + o + 0.67, v + 0.2, back ? 0.03 : -0.5), f.p(m + o - 0.67, v + 0.2, back ? 0.03 : -0.5)); }
  }
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { // corner shafts, gargoyles, tourelles
    const x = cx + a * H, z = cz + b * H; g.use(BUFF); g.lathe(x, z, [[0.25, 21.6], [0.98, 23.6], [0.98, 23.6], [0.98, 66.3]], hi ? 11 : 5); g.use(BUFF); g.lathe(x, z, [[0.88, 67.2], [0.88, 71]], hi ? 12 : 5); g.use(FLASH); g.lathe(x, z, [[1.02, 71], [0.55, 72.25], [0.02, 73]], hi ? 10 : 5); if (!hi) continue;
    g.use(RTRIM); for (const v of [40.6, 52, 61.1]) g.lathe(x, z, [[1.0, v], [1.12, v + 0.25], [1.0, v + 0.5]], 7);
    g.use(INK); const d = Math.SQRT1_2; g.tube([[x + a * d * 0.4, 66.5, z + b * d * 0.4], [x + a * d * 1.5, 66.75, z + b * d * 1.5], [x + a * d * 2.5, 66.95, z + b * d * 2.5], [x + a * d * 2.95, 67.15, z + b * d * 2.95], [x + a * d * 3.35, 66.8, z + b * d * 3.35]], (t) => lerp(0.42, t > 0.8 ? 0.24 : 0.3, t), 5);
  }
  g.use(RTRIM); sweep(g, shaft, true, hi ? PROFILE.cornice(0.85, 1.05) : [[0, 0], [0.85, 0.8], [0, 1.05]], 66.3); if (hi) for (const f of Face.ring(shaft)) for (let u = 1.2; u < f.len - 0.9; u += 1.05) slab(g, f, u - 0.18, 65.75, u + 0.18, 66.4, 0, 0.36, 'tb');
  const cs = sq(4.05); for (const f of Face.ring(cs)) {
    const m = f.len / 2, y = 71.6, n = hi ? 22 : 12; g.use(BUFF); g.quad(f.p(0, 67.2), f.p(f.len, 67.2), f.p(f.len, 74.4), f.p(0, 74.4)); g.use(DIAL); const o = hi ? 0.04 : 0.14; sheet(g, f, circle(m, y, 2.92, n), [], o); if (!hi) { g.use(INK); sheet(g, f, circle(m, y, 3.1, n), [circle(m, y, 2.6, n)], 0.18); continue; }
    g.use(INK); band(g, f, circle(m, y, 3.12, n), circle(m, y, 2.86, n), 0.15); reveal(g, f, circle(m, y, 2.86, n), 0.15, 0.04); band(g, f, circle(m, y, 1.74, n), circle(m, y, 1.62, n), 0.07);
    const bar = (a: number, r0: number, r1: number, w0: number, w1: number, d: number) => { const s = Math.sin(a), c = Math.cos(a), P = (r: number, e: number): V3 => f.p(m + s * r + c * e, y + c * r - s * e, d); g.quad(P(r0, -w0), P(r0, w0), P(r1, w1), P(r1, -w1)); };
    for (let i = 0; i < 12; i++) { bar((i / 12) * TAU, 1.72, 2.62, i % 3 ? 0.1 : 0.17, i % 3 ? 0.13 : 0.2, 0.075); if (i % 3 === 0) bar((i / 12) * TAU, 0.3, 1.62, 0.025, 0.025, 0.07); } hands(g, f, m, y, () => bar(0, -0.4, 1.75, 0.14, 0.07, 0.12), () => bar(0, -0.5, 2.5, 0.1, 0.05, 0.15)); g.disc(f.p(m, y, 0.16), f.n, 0.22, 10);
    g.use(TRIM); band(g, f, circle(m, y, 3.5, n), circle(m, y, 3.1, n), 0.12); voussoirs(g, f, m, y, 3.5, 0.34, 0.2, 11); g.use(RTRIM); for (let i = 0; i < 24; i++) { const a = Math.PI * (1 - (i + 0.5) / 24), c = Math.cos(a), q = Math.sin(a), P = (o: number, e: number): V3 => f.p(m + c * o - q * e, y + q * o + c * e, 0.205); g.quad(P(3.64, 0.1), P(3.64, -0.1), P(3.8, -0.1), P(3.8, 0.1)); }
  }
  g.use(RTRIM); sweep(g, cs, true, [[0, 74.3], [0.18, 74.35], [0.2, 74.75], [0.6, 74.85], [0.62, 75.1], [0, 75.15]]); if (hi) for (const f of Face.ring(cs)) for (let u = 0.3; u < f.len; u += 0.8) slab(g, f, u - 0.16, 74.4, u + 0.16, 74.82, 0.1, 0.5, 'tlr');
  const e = sq(4.8), T: V3 = [cx, 89.2, cz]; for (let i = 0; i < 4; i++) plane(g, [e[i * 2]!, 75.08, e[i * 2 + 1]!], [e[((i + 1) % 4) * 2]!, 75.08, e[((i + 1) % 4) * 2 + 1]!], T, T); g.use(SEAM); g.cap(e, 75.06, false); if (hi) for (let i = 0; i < 4; i++) beam(g, [e[i * 2]!, 75.1, e[i * 2 + 1]!], T, 0.16, 0.14, [0, 1, 0], false);
  g.use(INK); g.lathe(cx, cz, [[0.45, 88], [0.5, 88.7], [0.22, 89.3], [0.22, 89.9], [0.5, 90.1], [0.5, 90.3], [0.12, 90.6], [0.12, 91.3], [0.02, 92]], hi ? 8 : 4); if (hi) for (const a of [0, 1]) g.box(cx, 90.95, cz, a ? 1.05 : 0.12, 0.12, a ? 0.12 : 1.05);
}

function southCentre(g: Geo, hi: boolean): void {
  // gable wall behind the porch
  const f = Face.from(115.6 - OX, -576.1 - OZ, 131 - OX, -576.1 - OZ), c = 7.7; front(g, hi, f, 9.6, 24.3, [...each([-5.4, -2.7, 0, 2.7, 5.4], (o) => R(c + o, 1.7, 10.7, 13.1, { x: [0.62] })), ...each([-5.4, -2.7, 0, 2.7, 5.4], (o) => A(c + o, 1.7, 14.6, 17.2, { r: 0.5, m: 1, x: [1] })), ...each([-4.4, -2.3, 2.3, 4.4], (o) => A(c + o, 1.2, 21, 22.9, { r: 0.45, sill: false })), A(c, 1.6, 21, 23.2, { r: 0.45, sill: false }), ...each([-1.75, 0, 1.75], (o) => A(c + o, 1.1, 26.6, 28.4 + (o ? 0 : 0.5), { r: 0.42, sill: false })), R(c, 0.5, 31.6, 33, { x: [] })], [[13.5, 14.2], [18.7, 20.6], [24.6, 25.6]], 41, { apex: 38 });
  if (hi) { for (const o of [-6.75, -4.05, -1.35, 1.35, 4.05]) colon(g, f, c + o, 14.5, 17.2, 0.22); for (const o of [-5.3, -3.35, -1.2, 1.2, 3.35, 5.3]) colon(g, f, c + o, 20.95, 23, 0.17, 0.05); g.use(TRIM); for (let i = 0; i < 9; i++) { const u = 1 + i * 1.68; band(g, f, circle(u, 19.65, 0.64, 10), circle(u, 19.65, 0.36, 10), 0.04); } g.use(FLASH); beam(g, f.p(0, 24.3, 0.05), f.p(c, 38.1, 0.05), 0.5, 0.28, f.n, false); beam(g, f.p(c, 38.1, 0.05), f.p(f.len, 24.3, 0.05), 0.5, 0.28, f.n, false); }
  const D = -15, a = f.p(-0.2, 24.1, 0), b = f.p(f.len + 0.2, 24.1, 0), k = f.p(c, 37.9, 0); plane(g, f.p(-0.2, 24.1, D), a, k, f.p(c, 37.9, D)); plane(g, b, f.p(f.len + 0.2, 24.1, D), f.p(c, 37.9, D), k);
  // triple-arched porch on its landing
  const P = Face.from(115.5 - OX, -573.4 - OZ, 131.6 - OX, -573.4 - OZ), w = P.len, y = 3, ops = each([-4.75, 0, 4.75], (o) => A(w / 2 + o, o ? 2.9 : 3.8, y, o ? 5.95 : 6, {})), loops = ops.map((o) => arch(o.u - o.w / 2, o.v, o.u + o.w / 2, o.t, o.w / 2, hi ? 12 : 4)); /* the middle arch is the widest */ g.use(RED); sheet(g, P, rect(0, 0.1, w, 9.7), loops);
  for (const l of loops) { g.use(RTRIM); reveal(g, P, l, 0, -0.95, true); } if (hi) for (const o of ops) { g.use(TRIM); voussoirs(g, P, o.u, o.t, o.w / 2, 0.35, 0.14, 12); g.use(RED); voussoirs(g, P, o.u, o.t, o.w / 2 + 0.37, 0.52, 0.2, 9); }
  const back = P.sub(0, w, 0, -4.4); g.use(RTRIM); const bl = ops.map((o) => arch(o.u - 1.2, y, o.u + 1.2, 6, 1.2, hi ? 8 : 4)); sheet(g, back, rect(0, y, w, 8.8), hi ? bl : []); if (hi) bl.forEach((l, i) => { reveal(g, back, l, 0, -0.3, true); g.use(pane('oldCityHall')); sheet(g, back, l, [], -0.3); doors(g, back.sub(ops[i]!.u - 1.2, ops[i]!.u + 1.2, y, -0.28), 0, 2.4, 2.9, 2, { frame: DOOR, glass: pane('oldCityHall'), pull: L.brass, panel: 0.8, rail: 0.13, lite: true }); g.use(RTRIM); });
  g.use(M.granite); g.quad(P.p(0, y, 0), P.p(w, y, 0), P.p(w, y, -4.4), P.p(0, y, -4.4)); g.use(RTRIM); g.quad(P.p(0, 8.8, -4.4), P.p(w, 8.8, -4.4), P.p(w, 8.8, -0.95), P.p(0, 8.8, -0.95)); const inn = P.sub(0, w, 0, -0.95).back(); sheet(g, inn, rect(0, y, w, 8.8), loops.map((l) => l.map(([u, v]) => [w - u, v] as V2).reverse()));
  g.quad(P.p(0, y, -0.95), P.p(0, y, -4.4), P.p(0, 8.8, -4.4), P.p(0, 8.8, -0.95)); g.quad(P.p(w, y, -4.4), P.p(w, y, -0.95), P.p(w, 8.8, -0.95), P.p(w, 8.8, -4.4)); g.use(RED); g.quad(P.p(0, 0.1, -4.4), P.p(0, 0.1, 0), P.p(0, 9.7, 0), P.p(0, 9.7, -4.4)); g.quad(P.p(w, 0.1, 0), P.p(w, 0.1, -4.4), P.p(w, 9.7, -4.4), P.p(w, 9.7, 0));
  g.use(M.concrete); g.quad(P.p(0, 9.7, 0), P.p(w, 9.7, 0), P.p(w, 9.7, -2.8), P.p(0, 9.7, -2.8)); g.use(RTRIM); const path = [P.p(0, 0, -2.6), P.p(0, 0, 0), P.p(w, 0, 0), P.p(w, 0, -2.6)].flatMap((p) => [p[0], p[2]]); sweep(g, path, false, hi ? [[0, 8.75], [0.2, 8.8], [0.24, 9.2], [0.5, 9.3], [0.52, 9.65], [0.1, 9.72], [0.1, 10.5], [-0.35, 10.5], [-0.35, 9.7]] : [[0.1, 9.2], [0.45, 9.5], [0.1, 10.5], [-0.35, 10.5]], 0, true);
  if (hi) for (const u of [0.15, w - 0.15]) { const p = P.p(u, 0, 0.02); g.use(RED); g.box(p[0], 9.9, p[2], 0.95, 3.2, 0.95, 'y'); g.use(RTRIM); g.box(p[0], 11.6, p[2], 1.15, 0.25, 1.15); g.lathe(p[0], p[2], [[0.5, 11.72], [0.42, 12.1], [0.12, 12.5], [0.02, 12.7]], 8); }
  if (hi) for (const o of [-6.55, -2.98, -2.26, 2.26, 2.98, 6.55]) { const p = P.p(w / 2 + o, 0, -0.05); g.use(TRIM); g.cylinder([p[0], y + 0.3, p[2]], [p[0], 5.7, p[2]], 0.23, 0.2, 10, false); g.use(RTRIM); g.box(p[0], y + 0.15, p[2], 0.58, 0.3, 0.58, 'y'); g.cylinder([p[0], 5.62, p[2]], [p[0], 6.05, p[2]], 0.2, 0.36, 8, false); g.box(p[0], 6.12, p[2], 0.66, 0.14, 0.66, 'Y'); }
  // granite steps between low walls
  g.use(M.granite); const sf = P.sub(0.3, w + 1.9, 0.12, 0.95); steps(g, sf, 0, sf.len, 0, hi ? 16 : 4, 2.88 / (hi ? 16 : 4), hi ? 0.3 : 1.2, 0, false); g.quad(P.p(0.3, y, 0.95), P.p(w + 1.9, y, 0.95), P.p(w + 1.9, y, 0), P.p(0.3, y, 0)); g.use(RED); for (const u of [0.1, sf.len - 0.1]) { const q = sf.p(u, 0, 2.6); g.box(q[0], 0.95, q[2], 0.7, 1.9, 5.3, 'y'); const e = sf.p(u, 0, 0.4); g.box(e[0], 2, e[2], 0.8, 2.9, 0.9, 'y'); }
  // and a flight up to each end of the landing, with handrails (OpenStreetMap)
  for (const [x, a, b, w] of [[115.8, -573.4, -571.8, -1], [133.5, -571.8, -573.4, 1]] as const) {
    const e = Face.from(x - OX, a - OZ, x - OX, b - OZ, 0.12), L = e.len, D = 0.35, side = (u: number) => rail(g, [e.p(u, 2.88, 0.1), e.p(u, 2.88, D + 0.15), e.p(u, 0.18, D + 4.65)], 0.95, { metal: M.steelDark, bars: 1, every: 1.5 });
    g.use(M.granite); steps(g, e, 0, L, 0, hi ? 16 : 4, 2.88 / (hi ? 16 : 4), hi ? 0.3 : 1.2, D); g.quad(e.p(0, 2.88, D), e.p(L, 2.88, D), e.p(L, 2.88, 0), e.p(0, 2.88, 0)); for (const u of [0, L]) g.quad2(e.p(u, 0, 0), e.p(u, 0, D), e.p(u, 2.88, D), e.p(u, 2.88, 0));
    if (hi) { side(w < 0 ? L - 0.05 : 0.05); if (w > 0) side(L - 0.05); } // in the west the wall stands beside it
  }
  if (hi) { g.use(M.steelDark); for (const k of [0.5]) { const u = sf.len * k; g.tube([sf.p(u, 0.95, 5.05), sf.p(u, 3.85, 0.1)], 0.03, 6); for (let i = 0; i <= 3; i++) { const p = sf.p(u, lerp(0.95, 3.85, i / 3) - 0.45, lerp(5.05, 0.1, i / 3)); g.box(p[0], p[1], p[2], 0.04, 0.95, 0.04, 'yY'); } } }
  // round stair turret
  const tx = 134.1 - OX, tz = -577.7 - OZ, n = hi ? 18 : 9; g.use(RED); g.lathe(tx, tz, [[4.02, 0.1], [3.98, 1.3], [3.74, 1.5], [3.74, 1.5], [3.72, 9]], n); g.use(BUFF); g.lathe(tx, tz, [[3.72, 9], [3.62, 21.5]], n); g.lathe(tx, tz, [[3.85, 22.3], [3.85, 26.3]], n); g.use(RTRIM); g.lathe(tx, tz, [[3.62, 21.2], [3.95, 21.6], [4.05, 22.1], [3.85, 22.3]], n); g.lathe(tx, tz, [[3.85, 25.9], [4.1, 26.2], [4.2, 26.7], [3.9, 26.8]], n); g.lathe(tx, tz, [[3.7, 9], [3.86, 9.3], [3.68, 9.6]], n); g.lathe(tx, tz, [[3.64, 17.4], [3.82, 17.7], [3.64, 18]], n);
  g.use(ROOF); g.lathe(tx, tz, [[4.15, 26.75], [2.05, 31], [0.08, 34.6]], n); g.use(SEAM); g.lathe(tx, tz, [[0.2, 34.2], [0.34, 34.7], [0.1, 35], [0.22, 35.4], [0.02, 36.4]], 6);
  for (let i = 0; i < 5; i++) { const an = Math.PI / 2 + (i - 2) * 0.62, nx = Math.cos(an), nz = Math.sin(an), T = (r: number) => new Face([tx + nx * r - nz * 0.8, 0, tz + nz * r + nx * 0.8], nz, -nx, 1.6), q = T(3.63), q2 = T(3.88); g.use(RTRIM); const lp = arch(0.3, 14.9, 1.3, 16.4, 0.5, hi ? 5 : 3), d = 0.1; if (hi) { boss(g, q, arch(0.08, 14.7, 1.52, 16.4, 0.72, 5), -0.1, d, [lp]); g.use(GL.dim); sheet(g, q, lp, [], 0.02); } else { g.use(GL.dim); sheet(g, q, lp, [], 0.14); }
    g.use(RTRIM); if (hi) boss(g, q2, rect(0.05, 22.9, 1.55, 25.6), -0.1, 0.09, [rect(0.2, 23.1, 1.4, 25.4)]); g.use(litGlass(((i * 7) % 5) / 5)); sheet(g, q2, rect(0.2, 23.1, 1.4, 25.4), [], hi ? 0.02 : 0.14); if (hi) { g.use(TRIM); g.quad(q2.p(0.73, 23.1, 0.05), q2.p(0.87, 23.1, 0.05), q2.p(0.87, 25.4, 0.05), q2.p(0.73, 25.4, 0.05)); g.quad(q2.p(0.2, 24.3, 0.05), q2.p(1.4, 24.3, 0.05), q2.p(1.4, 24.44, 0.05), q2.p(0.2, 24.44, 0.05)); g.use(GL.dim); g.quad(q.p(0.2, 10.4, 0.06), q.p(1.4, 10.4, 0.06), q.p(1.4, 12.8, 0.06), q.p(0.2, 12.8, 0.06)); g.use(TRIM); slab(g, q, 0.05, 12.8, 1.55, 13.15, -0.1, 0.16, 'tlr'); slab(g, q, 0.05, 10.15, 1.55, 10.4, -0.1, 0.16, 'blr'); } }
}

function build(hi: boolean): Geo {
  const g = new Geo();
  pavilion(g, hi, [77, -596.2, 94, -576.6], 'BArr', [85.4, -589, 85.4, -583.6], 100); pavilion(g, hi, [149.2, -595.4, 165.8, -576.2], 'rABr', [157.7, -588.2, 157.7, -582.6], 200);
  pavilion(g, hi, [77.2, -662.7, 93.7, -643.6], 'BrrA', [85.2, -656, 85.2, -650.6], 300); pavilion(g, hi, [148.8, -662.2, 165.4, -643], 'rrBA', [157.2, -655.2, 157.2, -650], 400);
  // wings in ring order: Bay Street, Queen Street, James Street, Albert Street
  link(g, hi, 80.7, -643.6, 80.7, -630.9, 1); link(g, hi, 80.7, -607, 80.7, -596.2, 2); link(g, hi, 94, -580.2, 105.4, -580.2, 3); link(g, hi, 137.7, -580.2, 149.2, -580.2, 4); link(g, hi, 161.6, -595.4, 161.6, -607, 5); link(g, hi, 161.6, -630.9, 161.6, -643, 6); link(g, hi, 148.8, -660, 129.8, -660, 7, true); link(g, hi, 111.8, -660, 93.7, -660, 8, true);
  sideCentre(g, hi, true); sideCentre(g, hi, false); southCentre(g, hi); tower(g, hi);
  const n = Face.from(129.8 - OX, -663 - OZ, 111.8 - OX, -663 - OZ); front(g, hi, n, 0.1, 25.6, [A(9, 2.5, 0.15, 3, { r: 0.9, fill: GL.dim, deep: 1 }), ...each([-6, -2, 2, 6], (o) => R(9 + o, 2, 5.2, 8.4, { m: 1 })), ...each([-5.4, 0, 5.4], (o) => A(9 + o, 2.6, 11.2, 15.6, { r: 0.8, m: 1, x: [0.6, 1] })), ...each([-5.2, -2.6, 0, 2.6, 5.2], (o) => A(9 + o, 1.1, 21, 23, { r: 0.45 }))], [[0.1, 0.9], [8.8, 9.6], [18.6, 19.6]], 55, { apex: 35.4, flat: true });
  if (hi) doors(g, n.sub(9 - 1.25, 9 + 1.25, 0.15, 0.05), 0.03, 2.47, 2.85, 2, { frame: DOOR, glass: GL.lobby, pull: L.brass, panel: 0.7, rail: 0.14, transom: 0.55, lite: true });
  for (const [a, b] of [[0, 1], [18, 0]] as const) { g.use(BUFF); if (b) g.quad(n.p(a, 0.1, -4), n.p(a, 0.1, 0), n.p(a, 25.6, 0), n.p(a, 25.6, -4)); else g.quad(n.p(a, 0.1, 0), n.p(a, 0.1, -4), n.p(a, 25.6, -4), n.p(a, 25.6, 0)); } plane(g, n.p(-0.2, 25.4, -13), n.p(-0.2, 25.4, 0.1), n.p(9, 35.4, 0.1), n.p(9, 35.4, -13)); plane(g, n.p(18.2, 25.4, 0.1), n.p(18.2, 25.4, -13), n.p(9, 35.4, -13), n.p(9, 35.4, 0.1));
  // main roofs round the courtyard
  const o = [80.5, -660.2, 161.8, -580], r = [93.4, -650.6, 149.3, -592.2], q = [105.4, -643.1, 136.8, -604.7], C = (b: number[], y: number): V3[] => [[b[0]! - OX, y, b[1]! - OZ], [b[0]! - OX, y, b[3]! - OZ], [b[2]! - OX, y, b[3]! - OZ], [b[2]! - OX, y, b[1]! - OZ]], O = C(o, 21.42), Rr = C(r, 34.9), I = C(q, 21.8);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; plane(g, O[i]!, O[j]!, Rr[j]!, Rr[i]!); plane(g, I[j]!, I[i]!, Rr[i]!, Rr[j]!); g.use(BUFF); const f = Face.from(I[j]![0], I[j]![2], I[i]![0], I[i]![2]); sheet(g, f, rect(0, 0.1, f.len, 21.8)); g.use(GL.dim); for (const v of hi ? [2, 6, 11, 16] : [6, 14]) for (let u = 2; u < f.len - 2; u += hi ? 5 : 7) g.quad(f.p(u, v, 0.12), f.p(u + (hi ? 2.8 : 4), v, 0.12), f.p(u + (hi ? 2.8 : 4), v + 2.6, 0.12), f.p(u, v + 2.6, 0.12)); }
  if (hi) { g.use(SEAM); for (let i = 0; i < 4; i++) beam(g, [Rr[i]![0], 34.95, Rr[i]![2]], [Rr[(i + 1) % 4]![0], 34.95, Rr[(i + 1) % 4]![2]], 0.35, 0.3, [0, 1, 0], false); }
  for (const [x, z] of [[107.2, -641], [134.6, -641]] as const) { const t = RR(x - 2.1, z - 2.1, x + 2.1, z + 2.1); g.use(BUFF); g.extrude(t, 18, 40.4, { top: false }); g.use(VOID); if (hi) for (const f of Face.ring(t)) for (let i = 0; i < 3; i++) g.quad(f.p(0.7 + i * 1.05, 36, 0.02), f.p(1.4 + i * 1.05, 36, 0.02), f.p(1.4 + i * 1.05, 38.6, 0.02), f.p(0.7 + i * 1.05, 38.6, 0.02)); g.use(RTRIM); sweep(g, t, true, [[0, 39.9], [0.3, 40.2], [0.3, 40.4]]); sweep(g, t, true, [[0, 34.6], [0.2, 34.8], [0, 35]]); g.use(RED); const T: V3 = [x - OX, 44.2, z - OZ]; const e = RR(x - 2.4, z - 2.4, x + 2.4, z + 2.4); for (let i = 0; i < 4; i++) g.face3([e[i * 2]!, 40.35, e[i * 2 + 1]!], [e[((i + 1) % 4) * 2]!, 40.35, e[((i + 1) % 4) * 2 + 1]!], T); }
  if (hi) { for (const [x, z] of [[93.4, -606], [93.4, -634], [149.3, -606], [149.3, -634], [100, -592.2], [140, -592.2]] as const) { g.use(BUFF); g.box(x - OX, 35.4, z - OZ, 1.7, 4.6, 1.7, 'yY'); g.use(FLASH); g.box(x - OX, 37.8, z - OZ, 2.0, 0.3, 2.0); } cenotaph(g); }
  return clean(g);
}

/** Granite war memorial in front of the steps. */
function cenotaph(g: Geo): void {
  const x = 122.7 - OX, z = -559.7 - OZ, G = MEMORIAL; g.use(M.granite); g.box(x, 0.3, z, 6.4, 0.4, 5, 'y'); g.box(x, 0.65, z, 5.4, 0.35, 4, 'y'); g.use(G); g.bevelBox(x, 1.35, z, 4.2, 1.1, 2.9, 0.06); skirt(g, ringRect(x - 1.75, z - 1.1, x + 1.75, z + 1.1), 1.9, ringRect(x - 1.45, z - 0.9, x + 1.45, z + 0.9), 5.9); g.bevelBox(x, 6.2, z, 3.3, 0.6, 2.2, 0.08); g.bevelBox(x, 6.75, z, 2.6, 0.5, 1.6, 0.08);
  const f = new Face([x - 1.6, 0, z + 1.0], 1, 0, 3.2); g.use(L.bronze); boss(g, f, rect(0.75, 3.5, 2.45, 4.7), 0, 0.06); text(g, f, '1914', 1.6, 2.95, 0.3, { center: true, d: 0.08, face: L.bronze });
}

const SODIUM: [number, number, number] = [1, 0.66, 0.34];

export const oldCityHall: LandmarkDef = {
  id: 'old-city-hall', name: 'Old City Hall',
  blurb: 'E. J. Lennox’s sandstone pile of 1899. Its clock tower was set off-centre to close the view up Bay Street, and gargoyles still lean from the corners.',
  x: OX, z: OZ, yaw: 0, clear: [[76, -664, 76, -566, 166.6, -566, 166.6, -664]], view: lookFrom(84, -538, 112, -590),
  build() {
    const c: [number, number, number] = [1, 0.8, 0.55]; return {
      geo: build(true), far: build(false), lights: [118.8, 123.5, 128.3].map((x) => ({ pos: [x - OX, 7.8, -575.6 - OZ] as V3, color: c, intensity: 14, range: 11, dir: [0, -1, 0.25] as V3, cone: 1.2 })).concat(
        // floodlights in the lawn, as warm as in the photographs: five wash the front, three narrow ones reach up the tower
        [[84, -566], [98, -565], [124, -563], [143, -566], [158, -566]].map(([x, z]) => ({ pos: [x! - OX, 0.5, z! - OZ] as V3, color: SODIUM, intensity: 230, range: 44, dir: [0, 0.8, -0.6] as V3, cone: 0.95 })),
        [[103.5, -561], [110.5, -559], [117.5, -561]].map(([x, z]) => ({ pos: [x! - OX, 0.5, z! - OZ] as V3, color: SODIUM, intensity: 2600, range: 92, dir: v3.norm([(110.5 - x!) * 0.05, 1, -0.26]), cone: 0.36 }))),
      solid: [[76.7, -663, 76.7, -576.4, 94, -576.4, 94, -580, 105.2, -580, 105.2, -573.7, 115.6, -573.7, 115.6, -577.7, 131.5, -577.7, 131.5, -574.7, 132.6, -574, 134.1, -573.7, 135.9, -574.2, 137.4, -575.5, 138, -577.7, 137.9, -580, 149, -580, 149, -576, 166, -576, 166, -663], ringRect(119.4, -562.3, 126, -557.1), ringRect(115.5, -572.5, 116.3, -567.2), ringRect(133, -572.5, 133.8, -567.2), ringRect(131.4, -573.8, 131.8, -572), ...[[115.5, 117.2], [120.4, 122], [125.1, 126.7], [129.9, 131.6]].map(([a, b]) => ringRect(a!, -574.4, b!, -573.4))], // the steps and the porch are free to walk
    };
  },
};
