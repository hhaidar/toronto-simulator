/**
 * Roy Thomson Hall, 1982: a bowl of mirror glass on a square concrete podium. The shell is a hyperboloid cut into 96 flat
 * bays; in every bay ten diamonds stand on their points between two sloping posts, with triangles filling the gaps.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { addScreen } from '../../world/screens.ts';
import { Face, TAU, beam, boss, clean, doors, lerp, lookFrom, rect, ringCircle, ringRect, sheet, slab, text, v3, window, worldRing } from './kit.ts';
import { GL, L, M } from './mats.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef } from './types.ts';

const OX = -427.6, OZ = -84.65, YAW = 0.00775, inWorld = worldRing(OX, OZ, YAW);
const mirror = (n: string, c: [number, number, number], emit: number) => defineMaterial(`lm.rt.glass.${n}`, { color: c, rough: 0.045, metal: 1, noSnow: true, emissive: [1, 0.76, 0.48], emit, channel: Emit.Interior });
const PANE = [mirror('a', [0.55, 0.6, 0.65], 0.05), mirror('b', [0.49, 0.55, 0.61], 0.07), mirror('c', [0.6, 0.64, 0.67], 0.04)], LIT = [mirror('lit.a', [0.52, 0.57, 0.62], 0.15), mirror('lit.b', [0.47, 0.53, 0.59], 0.21)];
const BAR = defineMaterial('lm.rt.bar', { color: [0.64, 0.61, 0.57], rough: 0.45, metal: 0.25 });
const CONC = defineMaterial('lm.rt.concrete', { color: [0.6, 0.575, 0.53], rough: 0.88, tex: 'concrete' });
const RING = defineMaterial('lm.rt.ring', { color: [0.66, 0.62, 0.56], rough: 0.85, tex: 'concrete' });
const JOINT = defineMaterial('lm.rt.joint', { color: [0.4, 0.38, 0.35], rough: 0.9 });
const DECK = defineMaterial('lm.rt.deck', { color: [0.55, 0.52, 0.48], rough: 0.92, tex: 'concrete' });
const FLASH = defineMaterial('lm.rt.flashing', { color: [0.82, 0.81, 0.78], rough: 0.6 });
const POSTER = defineMaterial('lm.rt.poster', { color: [0.05, 0.05, 0.07], rough: 0.35, noSnow: true }), RED = defineMaterial('lm.rt.poster.red', { color: [0.62, 0.05, 0.08], rough: 0.4, noSnow: true });
const PALE = defineMaterial('lm.rt.poster.type', { color: [0.9, 0.88, 0.82], rough: 0.5, noSnow: true });

/** Podium edge in model axes, height of its soffit and roof, and the shell above it. */
const X0 = -37.2, X1 = 39.4, Z0 = -37.2, Z1 = 36.9, SOFFIT = 3.35, ROOF = 4.7;
const N = 96, Y0 = ROOF + 0.2, Y1 = 24.1, H = Y1 - Y0, R1 = 25.6;
/** Radius of the shell, measured off photographs: it leans 17 degrees at the top and 36 at the foot. */
const rad = (y: number) => R1 + 0.3 * (Y1 - y) + (0.217 * (Y1 - y) ** 2) / H, lean = (y: number) => 0.3 + (0.434 * (Y1 - y)) / H;
/** Heights of the half rows, evenly spaced along the slope, top first. */
const ROW: number[] = (() => {
  const n = 600, s = [0]; for (let i = 1; i <= n; i++) { const a = lerp(Y1, Y0, (i - 1) / n), b = lerp(Y1, Y0, i / n); s.push(s[i - 1]! + Math.hypot(a - b, rad(b) - rad(a))); }
  return Array.from({ length: 21 }, (_, k) => { const t = (k / 20) * s[n]!; let i = 0; while (i < n && s[i]! < t) i++; return lerp(Y1, Y0, i / n); });
})();
const polar = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, -Math.sin(a) * r];

function shell(g: Geo, hi: boolean): void {
  if (!hi) { g.use(PANE[1]!); g.lathe(0, 0, [20, 15, 10, 6, 0].map((k): V2 => [rad(ROW[k]!), ROW[k]!]), 40); }
  else {
    const R = rng(1982), P = (i: number, k: number): V3 => polar((i / N) * TAU, rad(ROW[k]!), ROW[k]!), Q = (i: number, k: number): V3 => { const a = P(i, k), b = P(i + 1, k); return [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]; };
    // every pane sits a hair out of true, which is what breaks the reflected sky into tiles
    const pane = (k: number, ...p: V3[]) => { const lit = k > 7 && R() < 0.35 + 0.05 * k, set = lit ? LIT : PANE; g.use(set[Math.floor(R() * set.length)]!); const n = v3.norm(v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!))), j = (): number => (R() - 0.5) * 0.026, m = v3.norm([n[0] + j(), n[1] + j(), n[2] + j()]), i = g.vertexCount; for (const q of p) g.v(q, m, q[0], q[1]); g.tri(i, i + 1, i + 2); if (p.length > 3) g.tri(i, i + 2, i + 3); };
    const out = (a: number, y: number): V3 => v3.norm([Math.cos(a), lean(y), -Math.sin(a)]);
    const bar = (a: V3, b: V3, n: V3, w: number, o: number) => { const s = v3.norm(v3.cross(n, v3.sub(b, a))), c = (p: V3, e: number): V3 => [p[0] + (s[0] * e * w) / 2 + n[0] * o, p[1] + (s[1] * e * w) / 2 + n[1] * o, p[2] + (s[2] * e * w) / 2 + n[2] * o]; g.quad(c(a, 1), c(a, -1), c(b, -1), c(b, 1)); };
    for (let i = 0; i < N; i++) {
      const am = ((i + 0.5) / N) * TAU, a0 = (i / N) * TAU;
      for (let k = 1; k < 20; k += 2) {
        pane(k, Q(i, k + 1), P(i + 1, k), Q(i, k - 1), P(i, k));
        if (k < 19) { pane(k, P(i, k + 2), Q(i, k + 1), P(i, k)); pane(k, Q(i, k + 1), P(i + 1, k + 2), P(i + 1, k)); }
      }
      pane(1, P(i, 1), Q(i, 0), P(i, 0)); pane(1, Q(i, 0), P(i + 1, 1), P(i + 1, 0)); pane(19, P(i, 20), Q(i, 20), P(i, 19)); pane(19, Q(i, 20), P(i + 1, 20), P(i + 1, 19));
      g.use(BAR); for (let k = 1; k < 20; k += 2) { const n = out(am, ROW[k]!); bar(P(i, k), Q(i, k - 1), n, 0.1, 0.035); bar(Q(i, k - 1), P(i + 1, k), n, 0.1, 0.035); bar(P(i, k), Q(i, k + 1), n, 0.1, 0.035); bar(Q(i, k + 1), P(i + 1, k), n, 0.1, 0.035); }
      for (let k = -1; k < 20; k += 2) { const a = Math.max(k, 0), b = Math.min(k + 2, 20); bar(P(i, b), P(i, a), out(a0, (ROW[a]! + ROW[b]!) / 2), 0.12, 0.045); }
    }
  }
  // kerb, flashing, light trough and the concrete collar round the auditorium roof
  const n = hi ? 96 : 24; g.use(FLASH); if (hi) g.lathe(0, 0, [[rad(Y0) + 0.55, ROOF], [rad(Y0) + 0.5, ROOF + 0.24], [rad(Y0) + 0.5, ROOF + 0.24], [rad(Y0) - 0.1, ROOF + 0.32]], n);
  g.lathe(0, 0, [[R1 + 0.04, Y1 - 0.12], [R1 + 0.14, Y1 - 0.1], [R1 + 0.14, Y1 - 0.1], [R1 + 0.14, Y1 + 0.1], [R1 + 0.14, Y1 + 0.1], [R1 - 0.3, Y1 + 0.14]], n);
  g.use(RING); g.lathe(0, 0, [[R1 - 0.3, Y1 + 0.14], [24.75, Y1 + 0.2], [24.75, Y1 + 0.2], [24.2, Y1 + 0.1], [24.2, Y1 + 0.1], [22.45, 27.2], [22.45, 27.2], [22.2, 27.35], [22.2, 27.35], [21.8, 27.35], [21.8, 27.35], [21.8, 27.05]], n);
  g.use(DECK); g.disc([0, 27.05, 0], [0, 1, 0], 21.85, hi ? 48 : 20); if (!hi) return;
  g.use(JOINT); for (let i = 0; i < 96; i++) { const a = (i / 96) * TAU, e = 0.0011, q = (b: number, t: number): V3 => polar(b, lerp(24.2, 22.45, t) + 0.012, lerp(Y1 + 0.1, 27.2, t) + 0.01); g.quad(q(a - e, 0), q(a + e, 0), q(a + e, 1), q(a - e, 1)); }
  g.use(L.led); for (let i = 0; i < 48; i++) { const p = polar(((i + 0.5) / 48) * TAU, 25.0, Y1 + 0.21); g.box(p[0], p[1], p[2], 0.16, 0.1, 0.16, 'y'); }
}

function podium(g: Geo, hi: boolean): void {
  const wall = ringRect(X0 + 1.5, Z0 + 1.7, X1 - 2.5, Z1 - 1.4); g.use(CONC); g.extrude(ringRect(X0, Z0, X1, Z1), SOFFIT, ROOF, { top: true, bottom: true, topMat: DECK });
  const E = Face.ring(ringRect(X0, Z0, X1, Z1)); if (hi) { g.use(JOINT); for (const f of E) for (let i = 1; i < 8; i++) { const u = (f.len * i) / 8; g.quad(f.p(u - 0.012, SOFFIT, 0.006), f.p(u + 0.012, SOFFIT, 0.006), f.p(u + 0.012, ROOF, 0.006), f.p(u - 0.012, ROOF, 0.006)); } }
  g.use(FLASH); for (const f of E) slab(g, f, 1.3, ROOF, f.len - 1.3, ROOF + 0.28, -2.1, -1.3);
  Face.ring(wall).forEach((f, side) => { // west, south, east, north
    const n = 8, w = f.len / n, glass = pane((['thomsonWest', 'thomsonSouth', 'thomsonEast', 'thomsonNorth'] as const)[side]!), hole = (i: number): V2[] => rect(i * w + 0.62, side === 2 || (side === 3 && i < 3) ? 0.12 : 0.62, (i + 1) * w - 0.62, SOFFIT - 0.02), blank = (i: number) => side === 1 && (i === 6 || i === 5), open = [...Array(n).keys()].filter((i) => !blank(i)); g.use(CONC);
    if (!hi) { sheet(g, f, rect(0, 0, f.len, SOFFIT)); for (const i of open) { g.use(glass); g.quad(...(hole(i).map(([u, v]) => f.p(u, v, 0.13)) as [V3, V3, V3, V3])); } return; }
    sheet(g, f, rect(0, 0, f.len, SOFFIT), open.map(hole));
    for (const i of open) { const h = hole(i), u0 = h[0]![0], u1 = h[1]![0], way = (side === 2 && (i === 2 || i === 4)) || (side === 3 && i === 0); window(g, f, h, { glass, frame: L.frameDark, depth: 0.75, t: 0.09, mullions: way ? 3 : 4, transoms: way ? [0.76] : [], bar: 0.07 }, CONC); if (way) { const c = (u0 + u1) / 2; doors(g, f.sub(0, f.len, 0.13, -0.7), c - 3, c + 3, 2.18, 6, { frame: L.frameDark, glass, pull: L.alu, d: 0, rail: 0.08 }); } }
    if (side === 1) { // season posters on the blank wall over the car park
      const a = 5 * w + 0.9, b = 7 * w - 0.9; g.use(L.frameDark); slab(g, f, a - 0.08, 0.78, b + 0.08, 2.92, 0, 0.07); g.use(POSTER); g.quad(f.p(a, 0.86, 0.075), f.p(b, 0.86, 0.075), f.p(b, 2.84, 0.075), f.p(a, 2.84, 0.075)); g.use(RED); g.quad(f.p(a, 0.86, 0.082), f.p(a + 4.6, 0.86, 0.082), f.p(a + 6.2, 2.84, 0.082), f.p(a, 2.84, 0.082));
      g.use(PALE); text(g, f, 'SYMPHONY', a + 0.35, 2.0, 0.5, { d: 0.09, weight: 0.17 }); text(g, f, 'EVERY FRIDAY', a + 0.35, 1.42, 0.27, { d: 0.09, weight: 0.13 }); text(g, f, 'A SEASON OF SOUND', a + 6.7, 1.95, 0.52, { d: 0.09, weight: 0.12 }); text(g, f, 'ORCHESTRA - CHOIR - ORGAN', a + 6.7, 1.3, 0.28, { d: 0.09, weight: 0.12 });
    }
  });
}

/** Terrace frames on the King Street side. */
const RUNS: [number, number][] = [[-19.9, 1.7], [7.4, 27.2]], POSTS = RUNS.flatMap(([a, b]) => { const n = Math.round((b - a) / 4.3); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); }), PZ = Z0 - 4.6;
function pergola(g: Geo, hi: boolean): void {
  g.use(L.steelWhite); for (const x of POSTS) { g.box(x, 1.36, PZ, 0.14, 2.42, 0.14, hi ? '' : 'y'); beam(g, [x, 2.62, PZ - 0.3], [x, 3.55, Z0 + 0.02], 0.12, 0.2, [0, 1, 0], hi); }
  for (const [a, b] of RUNS) { const at = (x: number, t: number, o = 0): V3 => [x, lerp(2.62, 3.55, t) + o, lerp(PZ - 0.3, Z0, t)]; for (const t of hi ? [0.02, 0.34, 0.66, 0.97] : [0.02]) beam(g, at(a - 0.2, t, 0.13), at(b + 0.2, t, 0.13), 0.07, 0.07); g.use(GL.rail); g.quad2(at(a - 0.2, 0, 0.18), at(b + 0.2, 0, 0.18), at(b + 0.2, 1, 0.18), at(a - 0.2, 1, 0.18)); g.use(L.steelWhite); }
}

/** Street sign at King and Simcoe: drum column, two LED faces, the name on a grey band. */
const SX = 37.4, SZ = -47.6, SN: V2 = [0.374, -0.927];
function marquee(g: Geo, hi: boolean): void {
  const W = 6.4, D = 0.52, at = (e: number): Face => { const ux = e * SN[1], uz = -e * SN[0]; return new Face([SX + e * SN[0] * D - (ux * W) / 2, 0, SZ + e * SN[1] * D - (uz * W) / 2], ux, uz, W); };
  g.use(L.panelGrey); g.cylinder([SX, 0.15, SZ], [SX, 4.8, SZ], 0.52, 0.52, hi ? 24 : 8); if (hi) g.lathe(SX, SZ, [[0.74, 0.15], [0.74, 0.4], [0.74, 0.4], [0.52, 0.48]], 24);
  for (const e of [1, -1]) {
    const f = at(e), O: V2[] = [[0.12, 4.7], [W - 0.12, 4.7], [W, 5.45], [W, 8.3], [0, 8.3], [0, 5.45]]; g.use(L.panelGrey); boss(g, f, O, -D, 0, hi ? [rect(0.72, 5.52, W - 0.72, 8.2)] : [], true); slab(g, f, -0.22, 8.3, W + 0.22, 9.2, -D, 0.2); if (hi) { slab(g, f, -0.12, 5.3, W + 0.12, 5.46, -D, 0.1); slab(g, f, -0.3, 9.2, W + 0.3, 9.3, -D, 0.28); g.use(L.letterWhite); text(g, f, 'ROY THOMSON HALL', W / 2, 8.57, 0.38, { center: true, weight: 0.13, depth: 0.05, d: 0.205, side: L.panelGrey, face: L.letterWhite }); }
    const c = f.p(W / 2, 6.86, hi ? -0.05 : 0.13); addScreen(g, { x: c[0], y: c[1], z: c[2], yaw: Math.atan2(-f.nx, -f.nz), w: W - 1.44, h: 2.68, bare: true, list: 58 });
  }
  // flat glass canopy beside it
  const f = at(1), b = -1.4, y = 3.5; g.use(L.steelWhite); for (const u of [7.6, 13.8]) for (const d of [b, b - 2]) { const p = f.p(u, 0, d); g.cylinder([p[0], 0.15, p[2]], [p[0], y, p[2]], 0.07, 0.07, hi ? 10 : 4, false); } if (hi) for (const d of [b, b - 2]) beam(g, f.p(5.2, y + 0.08, d), f.p(14.8, y + 0.08, d), 0.1, 0.18); g.use(GL.rail); g.quad2(f.p(5, y + 0.2, b + 0.5), f.p(15, y + 0.2, b + 0.5), f.p(15, y + 0.2, b - 2.5), f.p(5, y + 0.2, b - 2.5));
}

function build(hi: boolean): Geo { const g = new Geo(); shell(g, hi); podium(g, hi); pergola(g, hi); marquee(g, hi); return clean(g); }

export const royThomsonHall: LandmarkDef = {
  id: 'roy-thomson-hall', name: 'Roy Thomson Hall', x: OX, z: OZ, yaw: YAW,
  blurb: 'Arthur Erickson\'s concert hall of 1982, home of the Toronto Symphony. By day the glass bowl mirrors the sky and the towers; after dark the foyers glow through it.',
  clear: [inWorld(ringRect(X0 - 0.5, Z0 - 0.5, X1 + 0.5, Z1 + 0.5))],
  view: lookFrom(-371, -168.5, -424, -88),
  build() {
    const wall = ringRect(X0 + 1.5, Z0 + 1.7, X1 - 2.5, Z1 - 1.4);
    return {
      geo: build(true), far: build(false), solid: [wall, ringCircle(SX, SZ, 0.72, 10), ...POSTS.map((x) => ringRect(x - 0.12, PZ - 0.12, x + 0.12, PZ + 0.12))].map(inWorld),
      lights: [{ pos: [X1 + 0.4, 2.8, -13.5], color: [1, 0.82, 0.6], intensity: 26, range: 15 }, { pos: [X1 + 0.4, 2.8, 5], color: [1, 0.82, 0.6], intensity: 26, range: 15 }, { pos: [31, 2.8, Z0 - 0.4], color: [1, 0.82, 0.6], intensity: 22, range: 14 }, { pos: [-9, 2.7, Z0 - 2.4], color: [1, 0.8, 0.56], intensity: 16, range: 12 }, { pos: [17, 2.7, Z0 - 2.4], color: [1, 0.8, 0.56], intensity: 16, range: 12 }, { pos: [SX + SN[0] * 2.4, 6.6, SZ + SN[1] * 2.4], color: [0.8, 0.55, 1], intensity: 16, range: 13 }],
    };
  },
};
