/**
 * Harbour Terrace, 401 Queens Quay West, on the east side of the Spadina slip (Li Architect, 1987): five storeys of concrete panels and mirror glass on round columns, bay after bay stepping
 * out towards the water, balconies with round corners, and a roof like a saw, whose teeth are terraces between slanting walls.
 *
 * The outline comes from OpenStreetMap (way 35980714) and the City's massing model (18.75 and 24.86 m), the order of windows and balconies of the west front from photographs, storey by
 * storey. The south and east fronts follow the same order where no openly licensed picture shows them; the north front is known only from the pavement.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { clean, Face, lerp, lookFrom, rail, rect, ringCircle, sheet, shift, slab, sweep, text } from './kit.ts';
import { hall } from './halls.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef, Piece, PropLight } from './types.ts';

const OX = -1072, OZ = 790;
/** Panels of pale concrete, 95 by 47 cm (stone.ts); raw concrete of columns and soffits; the brown brick of the plant room. */
const PANEL = defineMaterial('lm.ht.panel', { color: [0.7, 0.685, 0.645], rough: 0.85, tex: 'concrete_wall' }), RAW = defineMaterial('lm.ht.raw', { color: [0.56, 0.545, 0.505], rough: 0.9, tex: 'concrete' }), BRICK = defineMaterial('lm.ht.brick', { color: [0.42, 0.355, 0.285], rough: 0.92, tex: 'brick_dark' });
/** Mirror glass; after dark some of the rooms behind it are lit. */
const mirror = (n: string, emit: number, e: V3): number => defineMaterial(`lm.ht.mirror${n}`, { color: [0.4, 0.455, 0.52], rough: 0.05, metal: 1, noSnow: true, ...(emit ? { emissive: e, emit, channel: Emit.Interior } : {}) });
/** 0 dark, 1 a drawn curtain, 2 a lit room seen from afar, 3 a screen in a dark room. */ const GLASS = [mirror('', 0, [0, 0, 0]), mirror('.dim', 0.034, [1, 0.8, 0.57]), mirror('.warm', 0.1, [1, 0.78, 0.53]), mirror('.cool', 0.04, [0.7, 0.82, 1])] as const;
/** The rooms behind the columns. */ const HALL = defineMaterial('lm.ht.hall', { color: [0.08, 0.085, 0.085], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.8, 0.55], emit: 0.16, channel: Emit.Interior });
const ROOFING = M.concrete, WHITE = L.steelWhite, BAR = defineMaterial('lm.ht.bar', { color: [0.44, 0.42, 0.4], rough: 0.5, metal: 0.4 }), HEDGE = defineMaterial('lm.hterrace.hedge', { color: [0.13, 0.2, 0.08], rough: 1, tex: 'grass' });

/** First floor above the columns, storeys, height of the bands of concrete; how far the bays step out; west and east front, north and south end. */
const F0 = 4.6, H = 2.83, B = 0.8, OUT = 0.75, W0 = -14.1, E0 = 8, N0 = -37, S0 = 38.2, BAY = 12.2, FIRST = 13.6, TOP = 25;
const floor = (j: number): number => F0 + H * j;
/** The outer side of a balcony lies two millimetres before its line, or the ends of the sweep have no width there. */
const EDGE = 0.002;

interface Ctx { g: Geo; hi: boolean; rnd: () => number; bars: [number, number, number, number][]; /** what a lit window shows: near by the rooms of its storey (halls.ts) */ lit: number }
/** The rooms behind the windows of a front from here on. */
const rooms = (c: Ctx, front: 'W' | 'N' | 'S' | '', j: number): void => { c.lit = c.hi && front ? hall(`ht${front}${j as 0 | 1 | 2 | 3 | 4 | 5 | 6}`) : GLASS[2]; };

const pick = (c: Ctx): number => { const r = c.rnd(); return r < 0.52 ? GLASS[0] : r < 0.57 ? GLASS[1] : r < 0.95 ? c.lit : GLASS[3]; };
/** What one pane of a lit window shows: the lamp, or a curtain before it. The same for the same place, however many panes are drawn. */
const pane = (m: number, u: number, y: number): number => { if (m === GLASS[0]) return m; const v = Math.sin(u * 12.9 + y * 78.2) * 43758.5; return v - Math.floor(v) < 0.25 ? GLASS[1] : m; };
/** Panes between two bands. `grid`: a window with small panes. */
function glass(c: Ctx, f: Face, u0: number, u1: number, y: number, n: number, d: number, grid = false, h = H - B): void {
  const { g, hi } = c, m = pick(c), k = hi ? n : 1; for (let i = 0; i < k; i++) { const a = lerp(u0, u1, i / k), b = lerp(u0, u1, (i + 1) / k); g.use(hi ? pane(m, a, y) : m); g.quad(f.p(a, y, d - 0.07), f.p(b, y, d - 0.07), f.p(b, y + h, d - 0.07), f.p(a, y + h, d - 0.07)); } if (!hi) return;
  g.use(L.alu); for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); slab(g, f, u - 0.03, y, u + 0.03, y + h, d - 0.07, d - 0.035, 'tb'); }
  for (const u of [u0, u1 - 0.05]) slab(g, f, u, y, u + 0.05, y + h, d - 0.07, d - 0.005, 'tb');
  if (grid) for (let i = 1; i < 4; i++) { const v = y + (h * i) / 4; slab(g, f, u0, v - 0.022, u1, v + 0.022, d - 0.07, d - 0.04, 'lr'); }
}
const band = (c: Ctx, f: Face, u0: number, u1: number, j: number, d: number, skip = ''): void => { c.g.use(PANEL); slab(c.g, f, u0, floor(j), u1, floor(j) + B, -0.4, d, skip); };
/** Pickets every 14 cm in pieces of a metre, a rail above and one below. */
function railing(c: Ctx, path: V3[], h = 1.05): void {
  const { g } = c; for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]!, b = path[i + 1]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l)), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); g.use(BAR);
    for (const [v, s] of [[h, 0.05], [0.12, 0.03]] as const) { const dx = ((b[2] - a[2]) / l) * 0.02, dz = (-(b[0] - a[0]) / l) * 0.02; g.quad2([a[0] - dx, a[1] + v - s, a[2] - dz], [b[0] - dx, b[1] + v - s, b[2] - dz], [b[0] - dx, b[1] + v, b[2] - dz], [a[0] - dx, a[1] + v, a[2] - dz]); }
    if (c.hi) for (let k = 0; k < n; k++) c.bars.push([lerp(a[0], b[0], (k + 0.5) / n), a[1], lerp(a[2], b[2], (k + 0.5) / n), yaw]);
  }
}
/** A balcony let into the front, 1.7 m deep: floor, ceiling, cheeks, sliding doors, railing. */
function recess(c: Ctx, f: Face, u0: number, u1: number, j: number, d: number, open: '' | 'r' = ''): void {
  const { g } = c, y = floor(j) + B - 0.08, t = floor(j + 1), b = d - 1.7;
  g.use(RAW); g.quad(f.p(u0, y, d), f.p(u1, y, d), f.p(u1, y, b), f.p(u0, y, b)); g.quad(f.p(u0, t, b), f.p(u1, t, b), f.p(u1, t, d), f.p(u0, t, d)); g.use(PANEL); g.quad(f.p(u0, y, d), f.p(u0, y, b), f.p(u0, t, b), f.p(u0, t, d)); { const o = open ? 0 : d; g.quad(f.p(u1, y, b), f.p(u1, y, o), f.p(u1, t, o), f.p(u1, t, b)); }
  g.use(c.rnd() < 0.35 ? c.lit : GL.dark); g.quad(f.p(u0, y, b), f.p(u1, y, b), f.p(u1, t, b), f.p(u0, t, b)); if (c.hi) { g.use(L.alu); const n = Math.round((u1 - u0) / 1.3); for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); slab(g, f, u - 0.03, y, u + 0.03, t, b, b + 0.04, 'tb'); } }
  railing(c, [f.p(u0, y, d - 0.08), f.p(u1, y, d - 0.08)]);
}
/** One storey of a bay that begins at s: three lower storeys, and two above them. */
function bay(c: Ctx, f: Face, s: number, j: number): void {
  const y = floor(j) + B, e = s + BAY; c.g.use(PANEL); slab(c.g, f, s, floor(j), s + 0.7, floor(j + 1), -0.4, 0.05, 'tb');
  if (j < 3) {
    band(c, f, s + 0.7, s + 5.6, j, 0, 'l'); recess(c, f, s + 0.7, s + 3.5, j, 0); glass(c, f, s + 3.5, s + 5.6, y, 2, 0, true);
    band(c, f, s + 5.6, e, j, OUT); glass(c, f, s + 5.6, e - 0.06, y, 3, OUT); side(c, f, s + 5.6, e, j);
  } else {
    band(c, f, s + 0.7, s + 3.7, j, 0, 'l'); glass(c, f, s + 0.7, s + 3.7, y, 2, 0); band(c, f, s + 3.7, e, j, OUT); glass(c, f, s + 3.7, s + 8.1, y, 2, OUT); side(c, f, s + 3.7, e, j, false); recess(c, f, s + 8.1, e, j, OUT, 'r');
    railing(c, [f.p(e - 0.06, y - 0.08, OUT - 0.08), f.p(e - 0.06, y - 0.08, 0.05)]);
  }
}
/** Narrow panes where a bay steps out and back. */
function side(c: Ctx, f: Face, u0: number, u1: number, j: number, last = true): void {
  const { g } = c, y = floor(j) + B, t = floor(j + 1); g.use(PANEL); g.quad(f.p(u0, y, -0.1), f.p(u0, y, OUT), f.p(u0, t, OUT), f.p(u0, t, -0.1)); if (last) { g.use(GLASS[0]); g.quad(f.p(u1 - 0.06, y, OUT - 0.07), f.p(u1 - 0.06, y, -0.1), f.p(u1 - 0.06, t, -0.1), f.p(u1 - 0.06, t, OUT - 0.07)); }
}
/** Balconies round a corner: `path` is the outer edge, `wall` the line of the rooms behind. */
function round(c: Ctx, path: number[], wall: number[], j: number, roof: boolean): void {
  const { g } = c, y = floor(j), p3 = (h: number): V3[] => Array.from({ length: path.length / 2 }, (_, i): V3 => [path[i * 2]!, h, path[i * 2 + 1]!]);
  g.use(PANEL); sweep(g, path, false, [[-1.9, 0], [EDGE, 0], [EDGE, B], [-0.18, B], [-0.18, B - 0.08], [-1.9, B - 0.08]], y, true); if (roof) sweep(g, path, false, [[-1.9, 0], [EDGE, 0], [EDGE, B + 0.25], [-0.25, B + 0.25], [-0.25, 0.28]], floor(j + 1), true);
  for (const w of Face.ring(wall).slice(0, -1)) { const n = Math.max(1, Math.round(w.len / 1.5)); for (let i = 0; i < n; i++) { const a = (w.len * i) / n, b = (w.len * (i + 1)) / n, z = c.rnd(); g.use(z < 0.24 ? PANEL : z < 0.4 ? c.lit : z < 0.5 ? GLASS[1] : GL.dark); g.quad(w.p(a, y), w.p(b, y), w.p(b, y + H), w.p(a, y + H)); } }
  // where the balcony ends, the wall of the next room stands: 1.5 m deep, seen from inside
  const e = path.length, w = wall.length; for (const [px, pz, qx, qz, tx, tz] of [[path[0]!, path[1]!, wall[0]!, wall[1]!, path[2]! - path[0]!, path[3]! - path[1]!], [path[e - 2]!, path[e - 1]!, wall[w - 2]!, wall[w - 1]!, path[e - 4]! - path[e - 2]!, path[e - 3]! - path[e - 1]!]] as const) {
    const l = Math.hypot(qx - px, qz - pz), k = Math.min(1, 1.5 / l), ax = qx + (px - qx) * k, az = qz + (pz - qz) * k, a: V3 = [ax, y, az], b: V3 = [qx, y, qz], up = (v: V3): V3 => [v[0], y + H, v[2]]; g.use(PANEL); const left = -(qz - az) * tx + (qx - ax) * tz > 0; if (left) g.quad(a, b, up(b), up(a)); else g.quad(b, a, up(a), up(b));
    // the end of the parapet, where it stands out from the wall
    const ex = px + ((qx - px) / l) * 0.62, ez = pz + ((qz - pz) / l) * 0.62; for (const [v, h] of roof ? [[y, B], [y + H, B + 0.25]] as const : [[y, B]] as const) { const o: V3 = [px, v, pz], i: V3 = [ex, v, ez], O: V3 = [px, v + h, pz], I: V3 = [ex, v + h, ez]; if (left) g.quad(i, o, O, I); else g.quad(o, i, I, O); }
  }
  railing(c, p3(y + B - 0.08));
}
/** The inner side of a parapet of the highest roof. */
const inner = (g: Geo, w: Face, deep: number): void => { const b = w.back(-deep), y = floor(7), t = y + B + 0.25; g.quad(b.p(0, y), b.p(b.len, y), b.p(b.len, t), b.p(0, t)); };
/** Panes set back in the openings of a wall, with the thickness of the wall around them. */
function square(c: Ctx, f: Face, holes: V2[][], back: number, front: 'N' | '' = ''): void {
  const { g } = c; for (const h of holes) { rooms(c, front, Math.floor((h[0]![1] - F0) / H)); g.use(PANEL); if (c.hi) h.forEach((p, k) => { const q = h[(k + 1) % h.length]!; g.quad(f.p(p[0], p[1], 0), f.p(q[0], q[1], 0), f.p(q[0], q[1], -back), f.p(p[0], p[1], -back)); }); g.use(pick(c)); sheet(g, f, h, [], c.hi ? -back : -0.02); }
}
/** Quarter of a circle in ring order from angle a, in steps. */
const arc = (x: number, z: number, r: number, a: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const t = a - (Math.PI / 2) * (i / n); return [x + Math.cos(t) * r, z + Math.sin(t) * r]; }).flat();

/** Teeth of the roof on the west side: from each bay's beginning a glass wall slants back to the south, a wall of concrete comes forward again to the next one. */
const TEETH: V2[] = [0, 1, 2, 3, 4].map((i) => [W0, N0 + FIRST + i * BAY]); const BACK = 5.2, LOW = 23.3;

function west(c: Ctx): void {
  const { g, hi } = c, f = Face.from(W0, N0, W0, S0);
  // the northern bay, seven storeys high
  for (let j = 0; j < 7; j++) {
    rooms(c, 'W', j); const y = floor(j) + B, low = j < 3, r = low ? 3.3 : 2.9, k = low ? 6.2 : 4.3, cx = W0 + r - (low ? 0.55 : 0.2), cz = N0 + r - (low ? 0.55 : 0.2), n = hi ? 7 : 2;
    const path = [W0 + 6.4, cz - r, ...arc(cx, cz, r, -Math.PI / 2, n), cx - r, N0 + k]; round(c, path, [W0 + 6.4, N0 + 1.5, W0 + 1.5, N0 + 1.5, W0 + 1.5, N0 + k], j, j === 6);
    if (low) { band(c, f, k, FIRST, j, OUT); glass(c, f, k, FIRST - 0.06, y, 3, OUT); side(c, f, k, FIRST, j); }
    else { band(c, f, k, k + 4.7, j, 0.05); glass(c, f, k, k + 4.7, y, 2, 0.05); band(c, f, k + 4.7, FIRST, j, OUT); side(c, f, k + 4.7, FIRST, j, false); recess(c, f, k + 4.7, FIRST, j, OUT, 'r'); railing(c, [f.p(FIRST - 0.06, y - 0.08, OUT - 0.08), f.p(FIRST - 0.06, y - 0.08, 0.05)]); }
  }
  // the fourth storey steps back at the corner: ceiling of the balcony below it, sill over the panes that stand further out
  { const y = floor(3); g.use(RAW); g.quad(f.p(4.2, y, -1.5), f.p(6.3, y, -1.5), f.p(6.3, y, 0.55), f.p(4.2, y, 0.55)); g.use(PANEL); g.quad(f.p(4.2, y + 0.01, 0.55), f.p(6.2, y + 0.01, 0.55), f.p(6.2, y + 0.01, 0), f.p(4.2, y + 0.01, 0)); g.quad(f.p(6.2, y + 0.01, OUT), f.p(9, y + 0.01, OUT), f.p(9, y + 0.01, 0), f.p(6.2, y + 0.01, 0)); }
  // the northern block stands two storeys higher than the terraces: its wall towards them
  { const z = N0 + FIRST + 0.05, w = Face.from(W0 - OUT, z, E0, z); g.use(PANEL); g.quad(w.p(0, floor(5)), w.p(w.len, floor(5)), w.p(w.len, floor(7) + B + 0.25), w.p(0, floor(7) + B + 0.25)); inner(g, w, 0.05); }
  g.use(PANEL); slab(g, f, 4.3, floor(7), FIRST, floor(7) + B + 0.25, -0.4, OUT); slab(g, f, FIRST - 0.05, floor(5), FIRST + 0.05, floor(7) + B + 0.25, -4, OUT, 'rb');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { rooms(c, 'W', j); bay(c, f, FIRST + i * BAY, j); }
  // the southern bay: four panes and a round corner
  const s = FIRST + 4 * BAY, k = s + 9.1; for (let j = 0; j < 5; j++) { rooms(c, 'W', j); const y = floor(j) + B; g.use(PANEL); slab(g, f, s, floor(j), s + 0.7, floor(j + 1), -0.4, 0.05, 'tb'); band(c, f, s + 0.7, k, j, 0.12, 'l'); glass(c, f, s + 0.7, k, y, 4, 0.12); const r = 3.2, cx = W0 + r - 0.5, cz = S0 - r + 0.5; round(c, [cx - r, N0 + k, ...arc(cx, cz, r, Math.PI, hi ? 7 : 2), W0 + 6.4, cz + r], [W0 + 1.5, N0 + k, W0 + 1.5, S0 - 1.5, W0 + 6.4, S0 - 1.5], j, j === 4); }
  g.use(PANEL); slab(g, f, s, floor(5), k, floor(5) + B, -0.4, 0.12);
  // the fifth roof is a row of terraces: bands and railings run on in front of them
  for (let i = 0; i < 4; i++) { const a = FIRST + i * BAY; band(c, f, a, a + 3.7, 5, 0.05); band(c, f, a + 3.7, a + BAY, 5, OUT); const y = floor(5) + B - 0.08; railing(c, [f.p(a + 3.7, y, 0), f.p(a + 3.7, y, OUT - 0.08), f.p(a + BAY - 0.06, y, OUT - 0.08), f.p(a + BAY - 0.06, y, 0)]); }
}

/** The two storeys above: saw teeth to the west, plain towards the courtyard. */
function crown(c: Ctx): void {
  rooms(c, '', 0);
  const { g, hi } = c, y = floor(5) + B - 0.08, ring: number[] = [], tops: number[] = [], EAST = E0 - 5.5;
  TEETH.forEach(([x, z], i) => { ring.push(x, z); tops.push(TOP); if (i < 4) { ring.push(x + BACK, z + 5.4); tops.push(LOW); } }); const end = N0 + FIRST + 4 * BAY + 6.2; ring.push(W0 + 1.2, end); tops.push(TOP - 0.6); ring.push(EAST, end, EAST, N0 + FIRST); tops.push(TOP - 0.6, TOP);
  const faces = Face.ring(ring); faces.forEach((f, i) => {
    const a = tops[i]!, b = tops[(i + 1) % tops.length]!; if (i === faces.length - 1) return; const wall: V2[] = [[0, y], [f.len, y], [f.len, b], [0, a]], up = (u: number): number => lerp(a, b, u / f.len) - 0.55;
    const tooth = i < 8 && i % 2 === 0, holes: V2[][] = tooth ? [rect(0.5, y + 0.35, 3.1, y + 2.4), rect(3.4, y + 0.05, f.len - 0.6, y + 2.4), [[0.5, y + 3.2], [f.len - 0.9, y + 3.2], [f.len - 0.9, up(f.len - 0.9)], [0.5, up(0.5)]]] : i < 8 ? [] : [0, 1].flatMap((q) => Array.from({ length: Math.floor((f.len - 1) / 4.1) }, (_, k): V2[] => rect(1 + k * 4.1, y + 0.5 + q * H, 3.9 + k * 4.1, y + 2.35 + q * H)));
    g.use(PANEL); sheet(g, f, wall, holes); if (hi) { g.use(PANEL); for (const h of holes) h.forEach((p, k) => { const q = h[(k + 1) % h.length]!; g.quad(f.p(p[0], p[1], 0), f.p(q[0], q[1], 0), f.p(q[0], q[1], -0.12), f.p(p[0], p[1], -0.12)); }); }
    for (const h of holes) { g.use(pick(c)); sheet(g, f, h, [], -0.12); if (hi) { g.use(L.alu); const u0 = h[0]![0], u1 = h[1]![0], n = Math.max(2, Math.round((u1 - u0) / 1.4)); for (let k = 1; k < n; k++) { const u = lerp(u0, u1, k / n), t = lerp(h[3]![1], h[2]![1], k / n); slab(g, f, u - 0.03, h[0]![1], u + 0.03, t, -0.12, -0.08, 'tb'); } } }
    g.use(PANEL); g.quad(f.p(0, a, 0.05), f.p(f.len, b, 0.05), f.p(f.len, b, -0.4), f.p(0, a, -0.4)); g.quad(f.p(f.len, b - 0.3, -0.4), f.p(0, a - 0.3, -0.4), f.p(0, a, -0.4), f.p(f.len, b, -0.4));
  });
  // roof: ruled between the teeth and the straight side; terraces in front of the teeth
  g.use(ROOFING); const n = tops.length; g.cap(ring, (x, z) => { for (let i = 0; i < n; i++) if (Math.abs(ring[i * 2]! - x) < 1e-6 && Math.abs(ring[i * 2 + 1]! - z) < 1e-6) return tops[i]! - 0.15; return TOP - 0.3; }); g.cap([...[0, 1, 2, 3].flatMap((i) => { const z = N0 + FIRST + i * BAY; return [W0, z, W0, z + 3.7, W0 - OUT + 0.02, z + 3.7, W0 - OUT + 0.02, z + BAY]; }), W0, N0 + FIRST + 4 * BAY, ...arc(W0 + 2.7, S0 - 2.7, 2.7, Math.PI, hi ? 7 : 2), E0 + 0.3, S0, E0 + 0.3, N0 + FIRST], y - 0.02);
  // northern block: roof, the brick room for the plant, flues
  g.cap([...arc(W0 + 2.7, N0 + 2.7, 2.7, -Math.PI / 2, hi ? 7 : 2), W0, N0 + FIRST, 15.4, N0 + FIRST, 15.4, N0 + 0.28], floor(7) + 0.3); g.use(BRICK); g.extrude([W0 + 5.2, N0 + 5, W0 + 5.2, N0 + 19, 2.5, N0 + 19, 2.5, N0 + 5], 22.6, 28.1, { bottom: false, topMat: M.concreteDark }); if (!hi) return;
  g.use(M.galvanised); for (const [x, z] of [...TEETH.slice(1).map(([a, b]): V2 => [a + 1.6, b - 1.2]), [W0 + 4, N0 + 8]] as V2[]) for (const k of [0, 0.45, 0.9]) g.cylinder([x + k, TOP - 1, z + k * 0.6], [x + k, TOP + 1.3 - k * 0.3, z + k * 0.6], 0.13, 0.13, 8, 'top');
}

/** South and east fronts, the wing that points east, and the street front. */
function others(c: Ctx): void {
  const { g } = c;
  // south: windows and a stack of balconies
  { const f = Face.from(W0 + 6.4, S0, E0, S0); for (let j = 0; j < 5; j++) { rooms(c, 'S', j); const y = floor(j) + B; g.use(PANEL); slab(g, f, 0, floor(j), 0.8, floor(j + 1), -0.4, 0.05, 'tb'); band(c, f, 0.8, 5, j, 0); glass(c, f, 0.8, 5, y, 2, 0); band(c, f, 5, 10, j, 0.35); glass(c, f, 5, 10, y, 2, 0.35); g.use(PANEL); for (const u of [5, 9.9]) slab(g, f, u, y, u + 0.1, y + H - B, -0.1, 0.35, 'tb'); g.use(PANEL); slab(g, f, 10, floor(j), 10.7, floor(j + 1), -0.4, 0.05, 'tb'); band(c, f, 10.7, f.len, j, 0); recess(c, f, 10.7, f.len - 0.4, j, 0); slab(g.use(PANEL), f, f.len - 0.4, floor(j), f.len, floor(j + 1), -0.4, 0.02, 'tb'); } band(c, f, 0, f.len, 5, 0.05); railing(c, [f.p(0, floor(5) + B - 0.08, -0.1), f.p(f.len, floor(5) + B - 0.08, -0.1)]); }
  // east, towards the garden court: three bays like those in the west
  { rooms(c, '', 0); const f = Face.from(E0, S0, E0, -4); const s0 = f.len - 3 * BAY; for (let j = 0; j < 5; j++) { const y = floor(j) + B; g.use(PANEL); slab(g, f, 0, floor(j), 0.6, floor(j + 1), -0.4, 0.05, 'tb'); band(c, f, 0.6, s0, j, 0); glass(c, f, 0.6, s0, y, 3, 0); for (let i = 0; i < 3; i++) bay(c, f, s0 + i * BAY, j); } band(c, f, 0, f.len, 5, OUT); railing(c, [f.p(0, floor(5) + B - 0.08, OUT - 0.1), f.p(f.len, floor(5) + B - 0.08, OUT - 0.1)]); }
  // the wing: windows towards the garden, a blank wall with square windows towards the north-east
  const A: V2 = [E0, -4], P: V2 = [25, -20.8], N: V2 = [16.4, -29.7], R: V2 = [16.3, N0 + 0.3];
  { const f = Face.from(...A, ...P); for (let j = 0; j < 7; j++) { const y = floor(j) + B; band(c, f, 0, f.len, j, 0); for (let i = 0; i < 4; i++) { const a = (f.len * i) / 4; g.use(PANEL); slab(g, f, a, y, a + 0.5, y + H - B, -0.4, 0.02, 'tb'); if (i % 2) recess(c, f, a + 0.5, a + f.len / 4, j, 0); else glass(c, f, a + 0.5, a + f.len / 4, y, 3, 0); } } }
  { const f = Face.from(...P, ...N), wins = [1.8, 7.6]; g.use(PANEL); const holes = Array.from({ length: 7 }, (_, j) => wins.map((u): V2[] => rect(u, floor(j) + 0.55, u + 1.45, floor(j) + 2.25))).flat(); sheet(g, f, rect(0, F0, f.len, floor(7)), holes); square(c, f, holes, 0.15); for (const u of [0, f.len - 1.1]) { g.use(PANEL); const ring = [[u, 0], [u + 1.1, 0], [u + 1.1, -1], [u, -1]].flatMap(([a, b]) => { const p = f.p(a!, 0, b); return [p[0], p[2]]; }); g.extrude(ring, 0.15, F0, { bottom: false, top: false }); } g.use(RAW); }
  { const f = Face.from(...N, ...R); g.use(PANEL); sheet(g, f, rect(0, F0, f.len, floor(7))); }
  // street front: blank walls with square windows on both sides of a stack of round balconies
  const f = Face.from(...R, W0 + 6.4, N0), m = 8.6; const wins = [2, 5.2, 15.2, 18.2, 21.2]; g.use(PANEL);
  for (const [a, b] of [[0, m], [m + 4.6, f.len]] as const) { const holes = Array.from({ length: 7 }, (_, j) => wins.filter((u) => u > a && u < b - 1.4).map((u): V2[] => rect(u, floor(j) + 0.55, u + 1.45, floor(j) + 2.25))).flat(); g.use(PANEL); sheet(g, f, rect(a, F0, b, floor(7)), holes); square(c, f, holes, 0.15, 'N'); }
  for (let j = 0; j < 7; j++) { const y = floor(j), bow = Array.from({ length: c.hi ? 9 : 3 }, (_, i, l = c.hi ? 8 : 2) => { const u = m + (4.6 * i) / l, p = f.p(u, 0, 0.1 + Math.sin((Math.PI * i) / l) ** 0.6 * 1.3); return [p[0], p[2]]; }).flat(), q = f.sub(m, m + 4.6, 0, -1.6); g.use(PANEL); sweep(g, bow, false, [[-1.5, 0], [EDGE, 0], [EDGE, B], [-0.18, B], [-0.18, B - 0.08], [-1.5, B - 0.08]], y, true); rooms(c, 'N', j); g.use(j % 3 ? GL.dark : c.lit); g.quad(q.p(0, y), q.p(4.6, y), q.p(4.6, y + H), q.p(0, y + H)); g.use(PANEL); for (const [u, s] of [[m, 1], [m + 4.6, -1]] as const) { const a = f.p(u, y, 0), b = f.p(u, y, -1.6), t = f.p(u, y + H, -1.6), w = f.p(u, y + H, 0); if (s > 0) g.quad(a, b, t, w); else g.quad(b, a, w, t); } if (c.hi) railing(c, Array.from({ length: bow.length / 2 }, (_, i): V3 => [bow[i * 2]!, y + B - 0.08, bow[i * 2 + 1]!])); }
  { const y = floor(7); g.use(RAW); g.quad(f.p(m, y, -1.6), f.p(m + 4.6, y, -1.6), f.p(m + 4.6, y, 0), f.p(m, y, 0)); } // ceiling of the highest of them
  g.use(PANEL); for (const w of [Face.from(...A, ...P), Face.from(...P, ...N), Face.from(...N, ...R), f]) { slab(g, w, 0, floor(7), w.len, floor(7) + B + 0.25, -0.35, 0.02); inner(g, w, 0.35); }
  // the wing towards the terraces, two storeys above them
  { const w = Face.from(E0, N0 + FIRST, ...A), top = floor(7) + B + 0.25, holes = [0, 1].flatMap((q) => [2, 7.5, 13].map((u): V2[] => rect(u, floor(5 + q) + B + 0.3, u + 2.6, floor(6 + q) - 0.1))); g.use(PANEL); sheet(g, w, rect(0, floor(5), w.len, top), holes); inner(g, w, 0.12); square(c, w, holes, 0.15); }
  g.use(ROOFING); g.cap([15, N0 + FIRST, E0, N0 + FIRST, ...A, ...P, ...N, ...R], floor(7) + 0.28);
}

/** Between the ground and the first floor: soffit, round columns, rooms set back behind glass, the raised terrace with its white railings along the slip. */
function below(c: Ctx): void {
  const { g, hi } = c, A: V2[] = [[E0, -4], [25, -20.8], [16.4, -29.7], [16.3, N0 + 0.3]], n = hi ? 7 : 2, s = N0 + FIRST + 4 * BAY, k = N0 + 6.2, four = [0, 1, 2, 3];
  // the underside follows the front: round corners in the north and south, a step at every bay
  const all = [
    ...arc(W0 + 2.75, N0 + 2.75, 3.3, -Math.PI / 2, n), W0 - 0.55, k, W0 - OUT, k, W0 - OUT, N0 + FIRST, ...four.flatMap((i) => { const z = N0 + FIRST + i * BAY; return [W0, z, W0, z + 5.6, W0 - OUT, z + 5.6, W0 - OUT, z + BAY]; }), W0 - 0.12, s, W0 - 0.12, s + 9.1, W0 - 0.5, s + 9.1, ...arc(W0 + 2.7, S0 - 2.7, 3.2, Math.PI, n),
    W0 + 6.4, S0 + 0.5, W0 + 6.4, S0, W0 + 11.4, S0, W0 + 11.4, S0 + 0.35, W0 + 16.4, S0 + 0.35, W0 + 16.4, S0, E0, S0, ...four.slice(1).flatMap((i) => { const z = -4 + (4 - i) * BAY; return [E0, z, E0, z - 5.6, E0 + OUT, z - 5.6, E0 + OUT, z - BAY]; }), ...A.flat(), W0 + 6.4, N0, W0 + 6.4, N0 - 0.55,
  ]; g.use(RAW); g.cap(all, F0 + 0.02, false);
  const col = (x: number, z: number, y0 = 0.15): void => { g.cylinder([x, y0, z], [x, F0, z], 0.38, 0.38, hi ? 16 : 6, false); };
  for (let u = 1.6; u < S0 - N0; u += 6.1) col(W0 + 0.1, N0 + u); for (const x of [W0 + 5.6, W0 + 11, W0 + 16.4, E0 - 0.6]) { col(x, N0 + 0.9); col(x, S0 - 0.9); } for (let z = 32; z > 0; z -= 6.1) col(E0 - 0.4, z); for (const [x, z] of [[13.4, -10.5], [19, -16.2], [13.8, -30], [11, -22]]) col(x!, z!);
  // rooms
  const X0 = W0 + 3.3, X1 = E0 - 3, Z0 = N0 + 7, Z1 = S0 - 8, inside = [X0, Z0, X0, Z1, X1, Z1, X1, Z0]; for (const [i, f] of Face.ring(inside).entries()) for (let u = 0; u < f.len - 0.5; u += 4.07) { const e = Math.min(f.len, u + 4.07); g.use(PANEL); slab(g, f, u, 0.15, u + 0.9, F0, -0.1, 0.06, 'tb'); g.use(hi && (i === 0 || i === 3) ? hall(i ? 'htGN' : 'htG') : c.rnd() < 0.4 ? HALL : GL.dark); g.quad(f.p(u + 0.9, 1.1, -0.05), f.p(e, 1.1, -0.05), f.p(e, F0, -0.05), f.p(u + 0.9, F0, -0.05)); if (hi) { g.use(L.frameDark); for (let k = 1; k < 3; k++) { const q = lerp(u + 0.9, e, k / 3); slab(g, f, q - 0.03, 1.1, q + 0.03, F0, -0.05, 0, 'tb'); } } g.use(RAW); g.quad(f.p(u, 0.1, 0), f.p(e, 0.1, 0), f.p(e, 1.1, 0), f.p(u, 1.1, 0)); }
  // terrace along the slip, a planted trough before it, steps up to it from the street
  const T = 1.15, X = W0 - 2.4, a = N0 + 6.4, b = S0 - 1.4; g.use(RAW); g.extrude([X, a, X, b, X0 + 0.1, b, X0 + 0.1, a], 0.05, T, { bottom: false, topMat: M.concrete });
  g.use(M.concrete); for (let i = 0; i < 6; i++) g.box((X + X0) / 2 + 0.8, (0.15 + T - (i * 1) / 6) / 2, a - 0.15 - i * 0.3, X0 - X - 1.6, T - i / 6 - 0.15, 0.3, i ? 'yZ' : 'yZ');
  for (let z = a + 6; z < b - 6; z += 12.2) { g.use(RAW); g.extrude([X - 0.95, z, X - 0.95, z + 7.2, X + 0.02, z + 7.2, X + 0.02, z], 0.05, 0.75, { bottom: false, topMat: M.soil }); g.use(HEDGE); g.extrude([X - 0.8, z + 0.2, X - 0.8, z + 7, X - 0.1, z + 7, X - 0.1, z + 0.2], 0.7, 1.35, { bottom: false }); }
  const path: V3[] = [[X + 1.6, T, a + 0.05], [X + 0.12, T, a + 0.05], [X + 0.12, T, b - 0.1], [X0, T, b - 0.1]]; if (hi) { rail(g, path, 1.02, { every: 2.03, r: 0.022, bars: 2, metal: WHITE }); for (const x of [X + 1.6, X0 - 0.9]) { g.use(WHITE); const l: V3[] = [[x, T, a], [x, T + 1, a], [x, 1.15, a - 1.85], [x, 0.15, a - 1.85]]; for (let i = 0; i < 3; i++) g.cylinder(l[i]!, l[i + 1]!, 0.024, 0.024, 6, false); } }
  // the low wall with the number, seats of concrete behind it
  g.use(RAW); g.box(6.5, 0.6, N0 - 0.6, 10.5, 0.95, 0.35, 'y'); if (hi) { g.use(L.frameDark); text(g, Face.from(11.6, N0 - 0.775, 1, N0 - 0.775), '401', 0.7, 0.42, 0.42, { weight: 0.2, depth: 0.03 }); }
}

const LIGHTS: PropLight[] = [[W0 + 1.6, -26], [W0 + 1.6, -8], [W0 + 1.6, 12], [W0 + 1.6, 30], [2, N0 + 3]].map(([x, z]) => ({ pos: [x!, F0 - 0.15, z!], color: [1, 0.8, 0.55], intensity: 5, range: 9, dir: [0, -1, 0], cone: 0.2 }));

function make(hi: boolean): { geo: Geo; bars: Ctx['bars'] } { const c: Ctx = { g: new Geo(), hi, rnd: rng(401), bars: [], lit: GLASS[2] }; west(c); crown(c); others(c); below(c); return { geo: clean(c.g), bars: c.bars }; }
/** Everything as it looks from afar: bands and rows of glass, no panes, no pickets. */
function pickets(): Geo { const g = new Geo(); g.use(BAR); for (let i = 0; i < 7; i++) { const x = -0.43 + i * 0.143; g.box(x, 0.57, 0, 0.016, 0.9, 0.016, 'yY'); } return g; }

const RING = [W0 - 2.4, N0 + 6.4, W0 - 2.4, S0 - 1.4, E0, S0 - 1.4, E0, -4, E0 + 0.5, -7, W0 + 3.3, -12, W0 + 3.3, N0 + 6.4];
export const harbourTerrace: LandmarkDef = {
  id: 'harbour-terrace', name: 'Harbour Terrace', blurb: 'Mirror glass and pale concrete at the edge of the Spadina slip: bay after bay steps out towards the water, and the roof ends in a row of slanting teeth with terraces between them. Li Architect, 1987.',
  x: OX, z: OZ, yaw: 0, clear: [shift([W0 - 3, N0 - 3, W0 - 3, S0 + 5, E0 + 4, S0 + 5, 27, -21, 18, N0 - 3], OX, OZ)], bare: [shift([W0 - 2.4, N0 - 1, W0 - 2.4, S0, E0, S0, E0, -4, 25, -20.8, 16.4, N0 - 1], OX, OZ)], view: lookFrom(-1152, 772, OX, OZ),
  build() { const near = make(true), at = near.bars, pieces: Piece[] = [{ id: 'harbour-terrace.pickets', lods: [pickets()], maxDist: 95, at }]; return { geo: near.geo, far: make(false).geo, pieces, lights: LIGHTS, solid: [shift(RING, OX, OZ), shift([11.75, N0 - 0.8, 1.25, N0 - 0.8, 1.25, N0 - 0.4, 11.75, N0 - 0.4], OX, OZ), ...[[W0 + 0.1, N0 + 1.6], [W0 + 5.6, N0 + 0.9], [W0 + 11, N0 + 0.9], [W0 + 16.4, N0 + 0.9]].map(([x, z]) => shift(ringCircle(x!, z!, 0.4, 8), OX, OZ))] }; },
};
