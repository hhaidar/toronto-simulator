/**
 * Paradise Theatre, 1006 Bloor Street West, 1937, by Benjamin Brown, restored and opened again in December 2019: a front of pale brick with ribbed stone uprights and a stepped parapet, a marquee like the
 * bow of a ship with bulbs along its edges, and above the bow the tall dark sign that bends back to the wall. To the east the low corner house with its round corner and terrace, once the Rialto. Plan after
 * OpenStreetMap, heights after the City's survey and photographs (docs/credits/north-west.md). What the boards announce is nobody's in particular.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { CH } from './church-kit.ts';
import { Face, TAU, beam, clean, lerp, lookFrom, rect, reveal, sheet, slab, text } from './kit.ts';
import { GL, L } from './mats.ts';
import { BULB, DARK, GLOW, OPAL, ROOF, bill, leaves } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -3392.5, OZ = -2638.3;
const BRICK = CH.buff, SIDE = CH.dusk, STONE = CH.stone, PANEL = M.concreteWhite, BLACK = M.paintBlack;
/** Front, 10.6 m from west to east; its middle; cornice of the ground floor, parapet; soffit and top of the marquee; height of the hall and of the corner house. */
const f = Face.from(-5.3, 0, 5.3, 0), N = 10.6, C = 5.3, BASE = 4.75, TOP = 9.1, LOW = 3.25, HIGH = 4.95, HALL = 8.5, CORNER = 4.7;
const EDGE = 5.3, EAST = 9.3, IN = 1.9, LA = 2.1, LB = 8.5;

function front(g: Geo, hi: boolean): void {
  const up: V2[] = [[0, BASE], [N, BASE], [N, TOP - 0.35], [N - 1.7, TOP - 0.35], [N - 1.7, TOP], [C + 1.5, TOP], [C + 1.5, TOP + 0.4], [C - 1.5, TOP + 0.4], [C - 1.5, TOP], [1.7, TOP], [1.7, TOP - 0.35], [0, TOP - 0.35]], wins = [1.05, 3.55, C, 7.05, N - 1.05].map((c, i) => rect(c - (i === 2 ? 0.5 : 0.44), 5.5, c + (i === 2 ? 0.5 : 0.44), 7.45));
  g.use(BRICK); sheet(g, f, up, hi ? wins : []); for (const [i, w] of wins.entries()) { const [a, b] = [w[0]![0], w[1]![0]]; if (!hi) { g.use(GL.warm); sheet(g, f, w, [], 0.04); continue; } g.use(BRICK); reveal(g, f, w, 0, -0.18); g.use(i % 2 ? GL.warm : GL.dim); sheet(g, f, w, [], -0.18); g.use(L.frameDark); for (const v of [5.5, 6.1, 6.75, 7.39]) slab(g, f, a, v, b, v + 0.05, -0.18, -0.12, 'lr'); for (const u of [a, (a + b) / 2 - 0.025, b - 0.05]) slab(g, f, u, 5.5, u + 0.05, 7.45, -0.18, -0.12, 'tb'); g.use(STONE); slab(g, f, a - 0.1, 5.36, b + 0.1, 5.5, 0, 0.1); }
  // coping, stone band, uprights of three ribs that rise above the parapet
  g.use(STONE); for (const [a, b, v] of [[0, 1.7, TOP - 0.35], [1.7, C - 1.5, TOP], [C - 1.5, C + 1.5, TOP + 0.4], [C + 1.5, N - 1.7, TOP], [N - 1.7, N, TOP - 0.35]] as const) slab(g, f, a, v - 0.02, b, v + 0.12, -0.35, 0.07, ''); slab(g, f, 0, BASE - 0.1, N, BASE + 0.16, 0, 0.12, hi ? 'lr' : 'lrb'); if (hi) slab(g, f, 0, 7.95, N, 8.1, 0, 0.06, 'lr');
  for (const [u, v0, v1] of [[2.3, BASE + 0.16, TOP + 0.55], [C, 7.7, TOP + 1.05], [N - 2.3, BASE + 0.16, TOP + 0.55]] as const) { if (!hi) { slab(g, f, u - 0.3, v0, u + 0.3, v1, 0, 0.2, 'b'); continue; } for (const [e, d, t] of [[-0.21, 0.16, 0.18], [0, 0.24, 0], [0.21, 0.16, 0.18]] as const) slab(g, f, u + e - 0.09, v0, u + e + 0.09, v1 - t, e ? -0.3 : -0.3, d, 'b'); }
  if (hi) { g.use(BRICK); for (const c of [1.05, N - 1.05]) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) slab(g, f, c + s * 0.66 - 0.14, 5.6 + k * 0.21, c + s * 0.66 + 0.14, 5.7 + k * 0.21, 0, 0.05, 'lr'); for (const [a, b] of [[2.7, 3.02], [4.12, 4.7], [5.9, 6.48], [7.58, 7.9]] as const) for (let k = 0; k < 9; k++) slab(g, f, a, 5.6 + k * 0.21, b, 5.7 + k * 0.21, 0, 0.05, 'lr'); }
  const b = f.back(-0.35); g.use(SIDE); sheet(g, b, up.map(([u, v]): V2 => [N - u, Math.max(v, HALL - 0.1)]).reverse());
  // ground floor: cream panels with fine joints over a dark base, a case with bills on either side, the lobby between
  g.use(PANEL); sheet(g, f, rect(0, 0, LA, BASE)); sheet(g, f, rect(LB, 0, N, BASE)); sheet(g, f, rect(LA, LOW, LB, BASE)); g.use(L.graniteDark); slab(g, f, 0, 0, LA, 0.6, 0, 0.05, 'b'); slab(g, f, LB, 0, N, 0.6, 0, 0.05, 'b'); if (!hi) { g.use(GL.lobby); sheet(g, f, rect(LA, 0.15, LB, LOW), [], -0.6); return; }
  g.use(L.stoneDark); for (let v = 0.95; v < LOW; v += 0.3) for (const [a, c] of [[0, LA], [LB, N]] as const) sheet(g, f, rect(a, v, c, v + 0.018), [], 0.01); bill(g, f, 0.45, 1.05, 'sea', 'ochre', ['MUSIC', 'AND FILM'], 1.15, 1.7, L.brass); bill(g, f, N - 1.6, 1.05, 'red', 'paper', ['COMING', 'SOON'], 1.15, 1.7, L.brass);
  const k = f.sub(LA, LB, 0, -IN), n = k.len; for (const [x, s] of [[LA, 1], [LB, -1]] as const) { const p = f.p(x, 0, s > 0 ? 0 : -IN), q = f.p(x, 0, s > 0 ? -IN : 0); g.use(PANEL); sheet(g, Face.from(p[0], p[2], q[0], q[2]), rect(0, 0, IN, LOW)); } g.use(DARK); sheet(g, k, rect(0, 0, n, LOW), [rect(0.15, 0.15, 2.3, 2.75), rect(n - 2.3, 0.15, n - 0.15, 2.75)]); for (const u of [0.15, n - 2.3]) { g.use(GL.lobby); sheet(g, k, rect(u, 0.15, u + 2.15, 2.75), [], -0.05); leaves(g, k, u + 0.03, 2, { w: 1.045, h: 2.6, d: -0.05, mat: L.brass, foot: 0.17 }); }
  g.use(GLOW); g.quad(f.p(LA, LOW - 0.02, 0), f.p(LB, LOW - 0.02, 0), f.p(LB, LOW - 0.02, -IN), f.p(LA, LOW - 0.02, -IN)); g.use(M.concrete); g.quad(f.p(LA, 0.165, 0.02), f.p(LB, 0.165, 0.02), f.p(LB, 0.165, -IN), f.p(LA, 0.165, -IN));
  // the old ticket booth
  const c = n / 2; g.use(L.graniteDark); slab(g, k, c - 0.6, 0.15, c + 0.6, 1.05, 0, 1.15, 'tb'); g.use(GL.warm); slab(g, k, c - 0.56, 1.05, c + 0.56, 2.45, 0, 1.1, 'tb'); g.use(L.brass); slab(g, k, c - 0.66, 1.05, c + 0.66, 1.11, 0, 1.22, ''); slab(g, k, c - 0.66, 2.45, c + 0.66, 2.65, 0, 1.22, ''); for (const u of [-0.6, 0.54]) slab(g, k, c + u, 1.11, c + u + 0.06, 2.45, 1.08, 1.15, 'tb');
}

/** Marquee like a bow: lit boards on both slanting sides, bulbs over and under them, white bars at the stem and at the wall. */
function marquee(g: Geo, hi: boolean): void {
  const plan: V2[] = [[1.55, 0], [1.55, 0.55], [C - 0.28, 2.95], [C + 0.28, 2.95], [N - 1.55, 0.55], [N - 1.55, 0]], fan = (y: number, up: boolean): void => { const c = f.p(C, y, 0.1); for (let i = 0; i + 1 < plan.length; i++) { const p = f.p(plan[i]![0], y, plan[i]![1]), q = f.p(plan[i + 1]![0], y, plan[i + 1]![1]); if (up) g.face3(c, p, q); else g.face3(c, q, p); } }; g.use(GLOW); fan(LOW, false); g.use(DARK); fan(HIGH, true);
  const dots = (k: Face, v: number, d: number): void => { g.use(BULB); const m = Math.round(k.len / 0.24); for (let i = 0; i < m; i++) { const u = ((i + 0.5) * k.len) / m; g.quad(k.p(u - 0.045, v - 0.045, d), k.p(u + 0.045, v - 0.045, d), k.p(u + 0.045, v + 0.045, d), k.p(u - 0.045, v + 0.045, d)); } };
  for (let i = 0; i + 1 < plan.length; i++) {
    const p = f.p(plan[i]![0], 0, plan[i]![1]), q = f.p(plan[i + 1]![0], 0, plan[i + 1]![1]), k = Face.from(p[0], p[2], q[0], q[2]); g.use(BLACK); sheet(g, k, rect(0, LOW, k.len, HIGH)); if (k.len < 1) { g.use(OPAL); if (hi) for (let j = 0; j < 3; j++) slab(g, k, 0.04 + (j * (k.len - 0.06)) / 3, LOW, 0.04 + ((j + 0.7) * (k.len - 0.06)) / 3, HIGH + 0.25 + (j === 1 ? 0.12 : 0), 0, 0.09, 'b'); else sheet(g, k, rect(0, LOW, k.len, HIGH), [], 0.03); continue; }
    g.use(OPAL); sheet(g, k, rect(0.12, LOW + 0.28, k.len - 0.12, HIGH - 0.28), [], 0.03); if (!hi) { g.use(BULB); for (const v of [LOW + 0.13, HIGH - 0.13]) sheet(g, k, rect(0.05, v - 0.035, k.len - 0.05, v + 0.035), [], 0.03); continue; }
    for (const v of [LOW + 0.09, LOW + 0.2, HIGH - 0.09, HIGH - 0.2]) dots(k, v, 0.03); g.use(DARK); for (const v of [3.88, 4.28]) slab(g, k, 0.12, v, k.len - 0.12, v + 0.016, 0.03, 0.045, 'lr'); ['WELCOME TO', 'PARADISE'].forEach((t, j) => text(g, k, t, k.len / 2, 4.33 - j * 0.42, 0.28, { center: true, weight: 0.18, track: 0.24, depth: 0, d: 0.045, face: BLACK, side: BLACK }));
    // scrolls along the upper edge
    for (let j = 0; j < 3; j++) { const u = k.len * (i === 1 ? 0.2 + j * 0.27 : 0.26 + j * 0.27); g.use(BLACK); sheet(g, k, spiral(u, HIGH + 0.16, 0.2, i === 1 ? 1 : -1, true), [], 0.01); g.use(OPAL); coil(g, k, u, HIGH + 0.18, 0.14, i === 1 ? 1 : -1, 0.03); }
  }
  if (!hi) return; g.use(BULB); for (let r = 0; r < 4; r++) { const d = 0.4 + r * 0.6, w = lerp(3.3, 0.5, r / 3.6); for (let i = 0; i <= 8 - r * 2; i++) { const p = f.p(C - w + (2 * w * i) / Math.max(1, 8 - r * 2), LOW - 0.03, d); g.box(p[0], p[1], p[2], 0.09, 0.05, 0.09, 'Y'); } }
}
/** Rounded field under a scroll, and the scroll itself. */
function spiral(u: number, v: number, r: number, s: number, base: boolean): V2[] { const o: V2[] = base ? [[u - s * r * 1.9, v - r * 0.8], [u + s * r, v - r * 0.8]] : []; for (let i = 0; i <= 5; i++) { const t = (i / 5) * Math.PI * 0.75; o.push([u + s * Math.cos(t) * r, v + Math.sin(t) * r]); } return s > 0 ? o : o.reverse(); }
function coil(g: Geo, k: Face, u: number, v: number, r: number, s: number, d: number, n = 9): void { let p: V2 | null = null; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU * 1.15, q = r * (1 - (i / n) * 0.72), e: V2 = [u + s * Math.cos(t) * q, v + Math.sin(t) * q]; if (p) { const l = Math.hypot(e[0] - p[0], e[1] - p[1]), x = (-(e[1] - p[1]) / l) * r * 0.13, y = ((e[0] - p[0]) / l) * r * 0.13; g.quad(k.p(p[0] - x, p[1] - y, d), k.p(e[0] - x, e[1] - y, d), k.p(e[0] + x, e[1] + y, d), k.p(p[0] + x, p[1] + y, d)); } p = e; } }

/** The sign over the bow. Its outline is drawn from the side: how far from the wall, how high. It widens upwards, and its head bends back to the wall. */
function sign(g: Geo, hi: boolean): void {
  const Y0 = 5.3, Y1 = 11.6, HEAD = 10.85, near = 2.05, far = 2.6, wide = 1.62, out = 2.95, plate = (o: V2[], w: number, mat: number, draw?: (k: Face, X: (d: number) => number, s: number) => void): void => {
    for (const s of [1, -1]) { const a = f.p(C + s * w, 0, s > 0 ? 3.5 : 0), b = f.p(C + s * w, 0, s > 0 ? 0 : 3.5), k = Face.from(a[0], a[2], b[0], b[2]), X = (d: number): number => (s > 0 ? 3.5 - d : d), q = o.map(([d, v]): V2 => [X(d), v]); g.use(mat); sheet(g, k, s > 0 ? [...q].reverse() : q); if (draw) draw(k, X, s); }
    g.use(mat); for (let i = 0; i < o.length; i++) { const p = o[i]!, q = o[(i + 1) % o.length]!; g.quad(f.p(C - w, p[1], p[0]), f.p(C + w, p[1], p[0]), f.p(C + w, q[1], q[0]), f.p(C - w, q[1], q[0])); }
  };
  // counter-clockwise when u grows with the distance from the wall
  const body: V2[] = [[near, Y0], [far, Y0], [out, HEAD - 0.3], [out - 0.05, Y1 - 0.3], [out - 0.45, Y1], [0.25, Y1 - 0.05], [0.25, HEAD + 0.1], [wide - 0.05, HEAD], [wide, HEAD - 0.35]], w = 0.24;
  plate(body, w, BLACK, (k, X) => {
    if (!hi) { g.use(OPAL); sheet(g, k, rect(X(2.33) - 0.18, 5.8, X(2.33) + 0.18, 10.8), [], 0.03); return; }
    'PARADISE'.split('').forEach((t, i) => { const v = 10.42 - i * 0.665, h = lerp(0.52, 0.42, i / 7); text(g, k, t, X(lerp(2.3, 2.33, i / 7)), v, h, { center: true, weight: 0.22, depth: 0.03, d: 0, face: OPAL, side: OPAL, sx: 0.92 }); }); g.use(OPAL); const a = X(0.55), b = X(1.9); slab(g, k, Math.min(a, b), 11.2, Math.max(a, b), 11.25, 0, 0.04); g.use(BULB);
    for (let i = 0; i < body.length; i++) { const p = body[i]!, q = body[(i + 1) % body.length]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 0.21)); for (let j = 0; j < n; j++) { const d = lerp(p[0], q[0], (j + 0.5) / n), v = lerp(p[1], q[1], (j + 0.5) / n), nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, u = X(d + nx * 0.09), y = v + ny * 0.09; g.quad(k.p(u - 0.04, y - 0.04, 0.02), k.p(u + 0.04, y - 0.04, 0.02), k.p(u + 0.04, y + 0.04, 0.02), k.p(u - 0.04, y + 0.04, 0.02)); } }
  });
  // stepped wings with scrolls on both edges, stays to the wall
  plate([[2.95, 7.1], [3.22, 7.45], [3.42, 8.1], [3.46, 8.95], [3.28, 9.3], [3, 9.2], [2.7, 8.8], [2.6, 7.2]], 0.13, BLACK, (k, X, s) => { if (hi) { g.use(OPAL); coil(g, k, X(3.2), 9, 0.19, s, 0.02); coil(g, k, X(3.13), 8.35, 0.17, s, 0.02); coil(g, k, X(2.98), 7.75, 0.14, s, 0.02); } }); plate([[1.75, 7.1], [2.1, 7.2], [1.95, 8.8], [1.55, 9.2], [1.3, 9.3], [1.12, 8.95], [1.16, 8.1], [1.42, 7.45]], 0.13, BLACK, (k, X, s) => { if (hi) { g.use(OPAL); coil(g, k, X(1.36), 9, 0.19, -s, 0.02); coil(g, k, X(1.43), 8.35, 0.17, -s, 0.02); coil(g, k, X(1.6), 7.75, 0.14, -s, 0.02); } });
  g.use(DARK); for (const [v, d] of [[6.5, 2.15], [8.5, 1.2]] as const) beam(g, f.p(C, v, 0), f.p(C, v, d), 0.08); g.use(OPAL); if (hi) for (const u of [-0.16, 0, 0.16]) slab(g, f, C + u - 0.05, HIGH, C + u + 0.05, Y0 + 0.1, 2.3, 2.66, '');
}

/** Corner house with a round corner: glazed brick over dark shop windows, a terrace on its roof. */
function corner(g: Geo, hi: boolean): void {
  const r = 2.3, n = hi ? 8 : 3, zb = -17.5, ring = [EDGE, zb, EDGE, 0, EAST - r, 0]; for (let i = 1; i < n; i++) { const t = (i / n) * (Math.PI / 2); ring.push(EAST - r + Math.sin(t) * r, -r + Math.cos(t) * r); } ring.push(EAST, -r, EAST, zb); const fs = Face.ring(ring), m = fs.length;
  fs.forEach((k, i) => { if (i === 0 || i === m - 1) return; const v0 = 3.35; g.use(BRICK); sheet(g, k, rect(0, v0, k.len, CORNER)); g.use(L.graniteDark); sheet(g, k, rect(0, 0, k.len, 0.55)); if (k.len < 5) { g.use(GL.lobby); sheet(g, k, rect(0, 0.55, k.len, v0), [], hi ? -0.08 : 0); if (hi) { g.use(DARK); slab(g, k, 0, 0.5, k.len, 0.6, -0.08, 0.05, 'lr'); slab(g, k, 0, v0 - 0.08, k.len, v0 + 0.02, -0.08, 0.05, 'lr'); slab(g, k, 0, 0.6, 0.06, v0 - 0.08, -0.08, 0.03, 'tb'); slab(g, k, k.len - 0.06, 0.6, k.len, v0 - 0.08, -0.08, 0.03, 'tb'); } }
    else { const w = [[1, 4.2], [5.2, 8.4], [11.4, 14.2]].map(([a, b]) => rect(a!, 0.95, b!, 3)), dr = rect(9.3, 0.15, 10.4, 2.6); g.use(BRICK); sheet(g, k, rect(0, 0.55, k.len, v0), hi ? [...w] : []); for (const q of w) { g.use(GL.lobby); sheet(g, k, q, [], hi ? -0.14 : 0.03); if (hi) { g.use(BRICK); reveal(g, k, q, 0, -0.14); g.use(DARK); const u = (q[0]![0] + q[1]![0]) / 2; slab(g, k, u - 0.03, 0.95, u + 0.03, 3, -0.14, -0.08, 'tb'); } } g.use(DARK); boxDoor(g, k, dr); }
    g.use(STONE); slab(g, k, 0, CORNER - 0.02, k.len, CORNER + 0.12, -0.3, 0.05, 'lr'); if (!hi) return; g.use(BRICK); slab(g, k, 0, 4.38, k.len, 4.46, 0, 0.04, 'lr'); slab(g, k, 0, 3.5, k.len, 3.58, 0, 0.04, 'lr'); g.use(GL.rail); sheet(g, k, rect(0.02, CORNER + 0.2, k.len - 0.02, CORNER + 1.05), [], -0.15); sheet(g, k.back(-0.17), rect(0.02, CORNER + 0.2, k.len - 0.02, CORNER + 1.05)); g.use(L.frameDark); slab(g, k, 0, CORNER + 1.05, k.len, CORNER + 1.1, -0.19, -0.13, 'lr'); slab(g, k, 0, CORNER + 0.12, 0.05, CORNER + 1.05, -0.19, -0.13, 'tb'); g.use(BULB); const c = Math.max(1, Math.round(k.len / 0.6)); for (let j = 0; j < c; j++) { const p = k.p(((j + 0.5) * k.len) / c, CORNER + 1.2, -0.16); g.box(p[0], p[1], p[2], 0.09, 0.09, 0.09); } });
  if (hi) { g.use(L.frameDark); 'RIALTO'.split('').forEach((t, i) => { const k = fs[2 + i]!; if (k && k.len < 1) text(g, k, t, k.len / 2, 3.68, 0.6, { center: true, weight: 0.17, depth: 0.07, d: 0.02, face: L.frameDark, side: L.frameDark, sx: 0.8 }); }); }
  g.use(M.wood); g.cap(ring, CORNER + 0.03);
}
function boxDoor(g: Geo, k: Face, q: V2[]): void { slab(g, k, q[0]![0], q[0]![1], q[1]![0], q[2]![1], 0, 0.06, 'b'); }
/** The hall: brown brick, blind but for a few windows to the terrace, a chimney. */
function hall(g: Geo, hi: boolean): void {
  const ring = [-5.32, -36.92, -5.3, -0.35, EDGE, -0.35, EDGE, -17.5, EAST, -17.5, EAST, -36.93]; Face.ring(ring).forEach((k, i) => { if (i === 1) return; const y = i === 2 ? CORNER - 0.3 : 0; g.use(SIDE); const wins = i === 2 ? [2.6, 5.6, 11.5].map((u) => rect(u, 5.5, u + (u > 5 && u < 6 ? 0.5 : 0.95), 6.9)) : []; sheet(g, k, rect(0, y, k.len, HALL), hi ? wins : []); for (const w of wins) { g.use(GL.dim); sheet(g, k, w, [], hi ? -0.14 : 0.03); if (hi) { g.use(SIDE); reveal(g, k, w, 0, -0.14); g.use(L.frameDark); slab(g, k, w[0]![0], 6.17, w[1]![0], 6.23, -0.14, -0.08, 'lr'); } } g.use(STONE); slab(g, k, -0.03, HALL, k.len + 0.03, HALL + 0.14, -0.3, 0.05, ''); if (hi && k.len > 25) { g.use(SIDE); for (let u = 4; u < k.len - 1; u += 5.2) slab(g, k, u - 0.3, 0, u + 0.3, HALL - 0.6, 0, 0.14, 'b'); } if (hi && i === 4) { g.use(DARK); slab(g, k, 3, 0.15, 4.9, 2.5, 0, 0.06, 'b'); slab(g, k, 11, 0.15, 12, 2.4, 0, 0.06, 'b'); } });
  for (const [a, b] of [[Face.from(-5.3, -0.35, -5.3, 0), 0], [Face.from(5.3, 0, 5.3, -0.35), CORNER]] as const) { g.use(BRICK); sheet(g, a, rect(0, b, a.len, TOP - 0.35)); }
  g.use(ROOF); g.cap(ring, HALL + 0.02); g.use(SIDE); g.box(EDGE - 1, (HALL + 11.9) / 2, -16.6, 1.5, 11.9 - HALL + 0.4, 1.3, 'yY'); g.use(STONE); g.box(EDGE - 1, 12.15, -16.6, 1.7, 0.16, 1.5); if (!hi) return; g.use(L.panelGrey); g.box(-1.5, HALL + 0.85, -20, 3.2, 1.6, 2.2, 'y'); g.box(2, HALL + 0.6, -27, 1.8, 1.1, 1.8, 'y');
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); marquee(g, hi); sign(g, hi); corner(g, hi); hall(g, hi); return clean(g); }
const lights: PropLight[] = [[-2, 1], [2, 1], [0, -0.9]].map(([x, z]) => ({ pos: [x!, 3.05, z!], color: [1, 0.83, 0.58], intensity: 11, range: 9, dir: [0, -1, 0], cone: 1.3 }));

export const paradiseTheatre: LandmarkDef = {
  id: 'paradise-theatre', name: 'Paradise Theatre', blurb: 'Bloor Street went to the pictures here from 1937 on. After thirteen dark years its bulbs were lit again in December 2019.', x: OX, z: OZ, yaw: 0,
  clear: [[-3397.9, -2675.3, -3397.9, -2638.2, -3395.5, -2635.1, -3389.5, -2635.1, -3383.1, -2638.2, -3383.1, -2675.3]], view: lookFrom(-3385, -2614, -3392, -2638),
  build: () => ({ geo: build(true), far: build(false), lights, solid: [[-5.32, -36.92, -5.3, 0, LA - C, 0, LA - C, -IN, LB - C, -IN, LB - C, 0, EAST - 2.3, 0, EAST - 0.67, -0.67, EAST, -2.3, EAST, -36.93].map((v, i) => v + (i % 2 ? OZ : OX))] }),
};
