/**
 * What the churches of Toronto have in common: walls with pointed windows, tracery, rose windows, louvres and doorways, buttresses, pinnacles, battlements,
 * steep roofs with dormers, spires, crosses. Every church is put together from these after photographs and the City's survey (see docs/credits/landmarks.md).
 * `hi` = the model from nearby; without it the same shape in few triangles, openings only as panes on the wall. Units metres, faces as in kit.ts: u to the right,
 * v up, d outwards.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { D2R, Face, TAU, beam, doors, lerp, rect, reveal, ringRect, sheet, slab, steps, v3 } from './kit.ts';
import { GL } from './mats.ts';

const glass = (n: string, e: V3, emit = 0.6): number => defineMaterial(`church.glass.${n}`, { color: [0.07, 0.08, 0.1], rough: 0.17, glass: true, noSnow: true, emissive: e, emit, channel: Emit.Interior });
/** The one set of materials of all churches. */
export const CH = {
  /** yellow-white brick of Toronto, cleaned */ buff: defineMaterial('church.brick.buff', { color: [0.68, 0.61, 0.485], rough: 0.9, tex: 'brick_buff' }),
  /** the same with a hundred years of soot */ dusk: defineMaterial('church.brick.dusk', { color: [0.46, 0.41, 0.34], rough: 0.92, tex: 'brick_buff' }),
  /** the same, burnt darker and warmer */ tan: defineMaterial('church.brick.tan', { color: [0.54, 0.395, 0.265], rough: 0.9, tex: 'brick_buff' }),
  red: defineMaterial('church.brick.red', { color: [0.46, 0.305, 0.25], rough: 0.9, tex: 'brick_red' }),
  /** brown-pink sandstone from the Credit Valley */ sand: defineMaterial('church.sandstone', { color: [0.5, 0.36, 0.28], rough: 0.9, tex: 'limestone' }),
  /** pale dressed stone, mouldings and tracery */ stone: defineMaterial('church.stone', { color: [0.66, 0.625, 0.545], rough: 0.88, tex: 'limestone' }),
  /** mottled brownstone, rock-faced */ rubble: defineMaterial('church.rubble', { color: [0.375, 0.285, 0.235], rough: 0.93, tex: 'brick_buff', texSize: 7.5 }),
  /** stone in the shade, finials, soot */ soot: defineMaterial('church.stone.dark', { color: [0.3, 0.275, 0.24], rough: 0.92, tex: 'limestone' }),
  /** tawny, rock-faced sandstone from Georgetown */ tawny: defineMaterial('church.stone.tawny', { color: [0.54, 0.47, 0.36], rough: 0.93, tex: 'brick_buff', texSize: 7 }),
  /** pale limestone, rock-faced */ grey: defineMaterial('church.stone.grey', { color: [0.6, 0.58, 0.53], rough: 0.93, tex: 'brick_buff', texSize: 7.6 }),
  /** smooth yellow sandstone round doors and windows */ honeystone: defineMaterial('church.stone.honey', { color: [0.66, 0.55, 0.38], rough: 0.87, tex: 'limestone' }),
  /** dark red-brown arch stones */ plum: defineMaterial('church.stone.plum', { color: [0.36, 0.215, 0.2], rough: 0.92, tex: 'limestone' }),
  /** polished red granite shafts */ porphyry: defineMaterial('church.granite.red', { color: [0.45, 0.21, 0.175], rough: 0.28, tex: 'granite' }),
  slate: defineMaterial('church.slate', { color: [0.15, 0.155, 0.165], rough: 0.68 }),
  copper: defineMaterial('church.copper', { color: [0.44, 0.58, 0.5], rough: 0.66, tex: 'copper_patina' }),
  /** lead, zinc, grey painted wood */ lead: defineMaterial('church.lead', { color: [0.5, 0.52, 0.52], rough: 0.6 }),
  /** louvres, and iron: rails, bars, crosses */ iron: defineMaterial('church.iron', { color: [0.1, 0.1, 0.1], rough: 0.6, metal: 0.3 }),
  dark: defineMaterial('church.void', { color: [0.02, 0.02, 0.022], rough: 0.95, noSnow: true }),
  /** doors */ oak: defineMaterial('church.oak', { color: [0.23, 0.115, 0.07], rough: 0.6 }),
  /** varnished doors */ pine: defineMaterial('church.pine', { color: [0.56, 0.28, 0.08], rough: 0.45, tex: 'wood_planks' }),
  /** painted doors */ scarlet: defineMaterial('church.door.red', { color: [0.52, 0.055, 0.06], rough: 0.5 }),
  /** rendered walls: tan and pale grey */ stucco: defineMaterial('church.stucco', { color: [0.55, 0.445, 0.35], rough: 0.94 }), cement: defineMaterial('church.cement', { color: [0.55, 0.54, 0.505], rough: 0.94 }),
  /** brown sheet metal */ tin: defineMaterial('church.tin', { color: [0.17, 0.135, 0.12], rough: 0.55, metal: 0.2 }), russet: defineMaterial('church.metal.russet', { color: [0.35, 0.235, 0.205], rough: 0.5, metal: 0.15 }), brass: defineMaterial('church.brass', { color: [0.78, 0.55, 0.17], rough: 0.35, metal: 0.7 }),
  amber: glass('amber', [1, 0.62, 0.28]), ruby: glass('ruby', [0.95, 0.33, 0.27]), blue: glass('blue', [0.3, 0.42, 0.9], 0.13),
} as const;
export const STAINED = [CH.blue, CH.amber, CH.ruby] as const;

/** What a church is made of. */
export interface Dress { wall: number; trim: number; roof: number; /** flashings, copings, dormers */ metal: number; /** tracery and mullions, where they are not of the trim's stone */ frame?: number }

// ---- small tools ------------------------------------------------------------------------------------------------------------------
/** Facets that look away from `from`, or upwards. */
export function facet(g: Geo, from: V3 | null, ...p: V3[]): void { const n = v3.cross(v3.sub(p[1]!, p[0]!), v3.sub(p[2]!, p[0]!)), ok = from ? v3.dot(n, v3.sub(p[0]!, from)) > 0 : n[1] > 0, q = ok ? p : [...p].reverse(); if (q.length === 3) g.face3(q[0]!, q[1]!, q[2]!); else g.quad(q[0]!, q[1]!, q[2]!, q[3]!); }
/** Outline of a pointed opening: foot v0, springing vs, both arcs struck with k times the width (1 = equilateral, 0.5 = a round arch, more = a sharp lancet, 0 = no arch but a flat head). */
export function lancet(c: number, w: number, v0: number, vs: number, k = 1, n = 4): V2[] {
  if (!k) return rect(c - w / 2, v0, c + w / 2, vs); const a = c - w / 2, b = c + w / 2, r = k * w, p = Math.acos((r - w / 2) / r), out: V2[] = [[a, v0], [b, v0]];
  for (let i = 0; i <= n; i++) out.push([b - r + r * Math.cos((p * i) / n), vs + r * Math.sin((p * i) / n)]);
  for (let i = n - 1; i >= 0; i--) out.push([a + r - r * Math.cos((p * i) / n), vs + r * Math.sin((p * i) / n)]);
  return out;
}
/** How far the point of such an opening is above its springing. */
export const crown = (w: number, k = 1): number => Math.sqrt(Math.max(0, w * w * (k - 0.25)));
/** Moulding round the head between two offsets, standing proud from d0 to d. */
export function hood(g: Geo, f: Face, c: number, w: number, vs: number, k: number, o0: number, o1: number, d: number, d0 = 0, n = 4): void {
  if (!k) return; const r = k * w, P = (s: number, o: number, t: number): V2 => { const a = Math.acos((r - w / 2) / (r + o)) * t, x = (r + o) * Math.cos(a) - r; return [c + s * (w / 2 + x), vs + (r + o) * Math.sin(a)]; };
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const [i0, i1, e0, e1] = [P(s, o0, i / n), P(s, o0, (i + 1) / n), P(s, o1, i / n), P(s, o1, (i + 1) / n)], q = (p: V2, z: number) => f.p(p[0], p[1], z);
    if (s > 0) { g.quad(q(i0, d), q(e0, d), q(e1, d), q(i1, d)); if (d - d0 > 0.001) g.quad(q(e0, d), q(e0, d0), q(e1, d0), q(e1, d)); } else { g.quad(q(e0, d), q(i0, d), q(i1, d), q(e1, d)); if (d - d0 > 0.001) g.quad(q(e0, d0), q(e0, d), q(e1, d), q(e1, d0)); }
  }
}
/** The same as one sloping face, proud at the opening and flush at its outer edge: half the triangles. */
export function drip(g: Geo, f: Face, c: number, w: number, vs: number, k: number, o0: number, o1: number, d: number, n = 4): void {
  if (!k) return; const r = k * w, P = (s: number, o: number, t: number, z: number): V3 => { const a = Math.acos((r - w / 2) / (r + o)) * t; return f.p(c + s * (w / 2 + (r + o) * Math.cos(a) - r), vs + (r + o) * Math.sin(a), z); };
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = P(s, o0, i / n, d), b = P(s, o1, i / n, 0), c1 = P(s, o1, (i + 1) / n, 0), e = P(s, o0, (i + 1) / n, d); if (s > 0) g.quad(a, b, c1, e); else g.quad(b, a, e, c1); }
}
/** Flat ring in the wall, its rims d - d0 deep if there is a d0. */
export function hoop(g: Geo, f: Face, c: number, v: number, r0: number, r1: number, d: number, n = 12, d0 = d, a0 = 0, a1 = TAU, inner = true): void {
  const P = (r: number, t: number, z: number): V3 => f.p(c + Math.cos(t) * r, v + Math.sin(t) * r, z);
  for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n); g.quad(P(r0, a, d), P(r1, a, d), P(r1, b, d), P(r0, b, d)); if (d - d0 > 0.001) { g.quad(P(r1, a, d), P(r1, a, d0), P(r1, b, d0), P(r1, b, d)); if (inner) g.quad(P(r0, a, d0), P(r0, a, d), P(r0, b, d), P(r0, b, d0)); } }
}
const C8 = Math.cos(22.5 * D2R);
/** Corners of an octagon with a face in every main direction; a = from the middle to a face. */
export const octa = (x: number, z: number, a: number, y: number): V3[] => Array.from({ length: 8 }, (_, i) => { const t = (22.5 + 45 * i) * D2R; return [x + (Math.cos(t) * a) / C8, y, z - (Math.sin(t) * a) / C8]; });
/** Eight-sided shaft with sharp arrises; profile of [middle to face, y], going up. */
export function oct(g: Geo, x: number, z: number, p: V2[]): void { for (let j = 0; j + 1 < p.length; j++) { if (p[j]![0] === p[j + 1]![0] && p[j]![1] === p[j + 1]![1]) continue; const a = octa(x, z, p[j]![0], p[j]![1]), b = octa(x, z, p[j + 1]![0], p[j + 1]![1]); for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; if (p[j + 1]![0] < 0.02) g.face3(a[i]!, a[k]!, b[k]!); else g.quad(a[i]!, a[k]!, b[k]!, b[i]!); } } }
/** The knob of leaves on top of a gable or a pinnacle. */
export const knob = (g: Geo, x: number, z: number, y: number, s: number): void => { g.lathe(x, z, [[0.06 * s, y - 0.1 * s], [0.2 * s, y + 0.42 * s], [0.09 * s, y + 0.7 * s], [0, y + s]], 4); };
/** Cross of height h, its arms along the face's u. `celtic` puts a ring round the middle. */
export function cross(g: Geo, f: Face, u: number, v: number, d: number, h: number, mat: number, o: { t?: number; celtic?: boolean } = {}): void {
  const t = o.t ?? h * 0.09, m = v + h * 0.68, w = h * 0.31, b = (u0: number, v0: number, u1: number, v1: number): void => { slab(g, f, u0, v0, u1, v1, d - t / 2, d + t / 2); g.quad(f.p(u1, v0, d - t / 2), f.p(u0, v0, d - t / 2), f.p(u0, v1, d - t / 2), f.p(u1, v1, d - t / 2)); }; g.use(mat); b(u - t / 2, v, u + t / 2, v + h); b(u - w, m - t / 2, u - t / 2, m + t / 2); b(u + t / 2, m - t / 2, u + w, m + t / 2);
  if (o.celtic) for (const [q, s] of [[f, 1], [f.back(), -1]] as const) hoop(g, q, s > 0 ? u : f.len - u, m, w * 0.55, w * 0.72, s > 0 ? d + t * 0.3 : t * 0.3 - d, 8);
}

// ---- openings ---------------------------------------------------------------------------------------------------------------------
/** A pointed or round-arched opening: middle, width, foot, springing. */
export interface Win {
  is: 'win'; c: number; w: number; v0: number; vs: number; /** see `lancet` */ k: number; /** how far behind the wall the glass is */ depth: number;
  /** what fills it */ fill: 'glass' | 'louvres' | 'blind'; /** lights side by side */ lights: number; /** what the tracery in the head is: circles in rows, one wheel, or nothing */ head: 'foils' | 'wheel' | 'none';
  /** width of the moulding round the head, 0 = none */ label: number; /** saddle bars; without them the glass is plain, too */ bars: number; glass: number; /** projecting sill */ sill: boolean;
}
export const win = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => ({ is: 'win', c, w, v0, vs, k: 1, depth: 0.32, fill: 'glass', lights: 1, head: 'foils', label: 0.14, bars: 3, glass: CH.blue, sill: true, ...o });
/** A round window: with spokes a wheel, without them a ring of foils. */
export interface Rose { is: 'rose'; c: number; v: number; r: number; spokes: number; depth: number; ring: number; glass: number }
export const rose = (c: number, v: number, r: number, o: Partial<Rose> = {}): Rose => ({ is: 'rose', c, v, r, spokes: 12, depth: 0.35, ring: 0.3, glass: CH.blue, ...o });
/** A doorway: clear width, springing, height of the sill above the street, recessed orders with shafts, what is in the head. The steps stand in front of the wall. */
export interface Door { is: 'door'; c: number; w: number; vs: number; k: number; sill: number; orders: number; head: 'glass' | 'stone' | 'oak'; leaves: number; tread: number; /** the wall stands so far in front of the plane from where the steps begin */ out: number; label: number; door: number; /** the leaves have panes in their upper half */ panes: boolean }
export const door = (c: number, w: number, vs: number, o: Partial<Door> = {}): Door => ({ is: 'door', c, w, vs, k: 1, sill: 0.31, orders: 1, head: 'glass', leaves: 2, tread: 0.32, out: 0, label: 0.18, door: CH.oak, panes: true, ...o });
export type Hole = Win | Rose | Door;

const ORDER = 0.22, BACK = 0.26;
/** Pieces of one arc of an arch so wide. */
const arc = (w: number): number => (w < 0.8 ? 2 : w < 2 ? 3 : w < 3.3 ? 4 : 6);
/** The arcs of a doorway's orders have one centre: sharpness of the arch that is o narrower on both sides. */
const within = (w: number, k: number, o: number): number => (k ? (w * k - o) / (w - 2 * o) : 0);
const loopOf = (q: Hole, hi: boolean): V2[] => q.is === 'win' ? lancet(q.c, q.w, q.v0, q.vs, q.k, hi ? arc(q.w) : 1) : q.is === 'rose' ? Array.from({ length: hi && q.r > 0.8 ? 18 : hi ? 10 : 8 }, (_, i): V2 => { const a = (i / (hi && q.r > 0.8 ? 18 : hi ? 10 : 8)) * TAU; return [q.c + Math.cos(a) * q.r, q.v + Math.sin(a) * q.r]; }) : lancet(q.c, q.w + q.orders * 2 * ORDER, 0.12, q.vs, q.k, hi ? arc(q.w + 0.8) : 2);

/** A wall with its openings cut out and filled. The wall's outline may be any polygon in (u, v): a gable, a tower stage, the side of an aisle. */
export function pierced(g: Geo, f: Face, hi: boolean, T: Dress, outline: V2[], holes: readonly Hole[] = []): void {
  g.use(T.wall); sheet(g, f, outline, hi ? holes.map((q) => loopOf(q, true)) : []);
  for (const q of holes) if (q.is === 'win') pane(g, f, hi, T, q); else if (q.is === 'rose') wheel(g, f, hi, T, q); else portal(g, f, hi, T, q);
}
function pane(g: Geo, f: Face, hi: boolean, T: Dress, q: Win): void {
  const { c, w, v0, vs, k } = q, loop = loopOf(q, hi), a = c - w / 2, b = c + w / 2; if (!hi) { g.use(q.fill === 'blind' ? CH.soot : q.fill === 'louvres' ? CH.dark : q.glass); sheet(g, f, loop, [], 0.05); return; }
  const D = -q.depth, n = q.lights, lw = w / n; g.use(q.fill === 'blind' ? T.wall : T.trim); reveal(g, f, loop, 0, D); if (q.label) { g.use(T.trim); if (w > 3.3) hood(g, f, c, w, vs, k, 0.01, q.label, 0.07, 0, arc(w)); else drip(g, f, c, w, vs, k, 0, q.label, 0.09, arc(w)); } if (q.sill) { g.use(T.trim); slab(g, f, a - 0.1, v0 - 0.17, b + 0.1, v0, 0, 0.1, w < 2 ? 'lrb' : ''); }
  if (q.fill === 'blind') { g.use(T.wall); sheet(g, f, loop, [], D); return; }
  if (q.fill === 'louvres') { g.use(CH.dark); sheet(g, f, loop, [], D); g.use(T.metal); const big = w > 1.4, H = (big ? vs : vs + crown(w, k) * 0.6) - v0, m = Math.max(3, Math.round(H / (H > 9 ? 0.9 : 0.7))), h = H / m; for (let i = 0; i < m; i++) { const v = v0 + i * h + 0.05, x = Math.max(0.05, v < vs ? w / 2 : w / 2 - (v - vs) * 0.45); g.quad(f.p(c - x, v, -0.1), f.p(c + x, v, -0.1), f.p(c + x, v + h * 0.62, D + 0.06), f.p(c - x, v + h * 0.62, D + 0.06)); } if (big) { g.use(T.frame ?? T.trim); const z = -0.12, e = vs + crown(w, k) * 0.34; hoop(g, f, c, e, w * 0.24, w * 0.36, z, 8); hood(g, f, c, w - 0.02, vs, k, -0.1, 0, z, z, arc(w)); g.quad(f.p(a, vs - 0.05, z), f.p(b, vs - 0.05, z), f.p(b, vs + 0.1, z), f.p(a, vs + 0.1, z)); } }
  else {
    g.use(q.glass); sheet(g, f, loop, [], D); if (T.frame && w < 2) { g.use(T.frame); const e = 0.07, z = D + 0.05; for (const [x0, x1] of [[a, a + e], [b - e, b]] as const) g.quad(f.p(x0, v0, z), f.p(x1, v0, z), f.p(x1, vs, z), f.p(x0, vs, z)); g.quad(f.p(a, v0, z), f.p(b, v0, z), f.p(b, v0 + e, z), f.p(a, v0 + e, z)); if (k) hood(g, f, c, w, vs, k, -e, 0, z, z, arc(w)); else g.quad(f.p(a, vs - e, z), f.p(b, vs - e, z), f.p(b, vs, z), f.p(a, vs, z)); } g.use(CH.iron); for (let i = 1; i <= q.bars; i++) { const v = lerp(v0, vs, i / (q.bars + 0.4)); g.quad(f.p(a, v, D + 0.02), f.p(b, v, D + 0.02), f.p(b, v + 0.04, D + 0.02), f.p(a, v + 0.04, D + 0.02)); }
    // medallions in other colours, which only show when there is light behind them
    const m = !q.bars || q.glass === CH.dark || (lw < 0.65 && n < 2) ? 0 : Math.min(2, Math.max(1, Math.round((vs - v0) / 1.7))); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = a + (i + 0.5) * lw, v = lerp(v0, vs, (j + 0.5) / m), s = lw * 0.3, t = ((vs - v0) / m) * 0.36; g.use(STAINED[(i + j * 2 + 1) % 3]!); g.quad(f.p(u, v - t, D + 0.008), f.p(u + s, v, D + 0.008), f.p(u, v + t, D + 0.008), f.p(u - s, v, D + 0.008)); }
  }
  if (n < 2) return; const s = f.sub(0, f.len, 0, D), t = Math.min(0.09, lw * 0.13), d = 0.13; g.use(T.frame ?? T.trim); // mullions, a pointed head on every light, circles in the space above
  const spring = q.head === 'none' ? vs : q.head === 'wheel' ? vs - lw * 0.55 : vs - lw * 0.12; for (let i = 1; i < n; i++) slab(g, s, a + i * lw - t / 2, v0, a + i * lw + t / 2, spring + (q.head === 'none' ? crown(w, k) * 0.6 : lw * 0.2), 0, d, 'tb');
  if (q.head !== 'none') for (let i = 0; i < n; i++) hood(g, s, a + (i + 0.5) * lw, lw - t, spring, 1, -0.01, t * 0.9, d, d, lw < 0.95 ? 2 : 3);
  if (q.head === 'wheel') { const h = w * 0.43 * Math.sqrt(k), R = w * 0.25, m = w > 2.5 ? 8 : 4; hoop(g, s, c, vs + h, R, R + t * 1.3, d, m * 2 + (m > 4 ? 0 : 2)); if (m > 4) hoop(g, s, c, vs + h, R * 0.24, R * 0.36, d, 8); for (let i = 0; i < m; i++) { const e = ((i + (m > 4 ? 0 : 0.5)) / m) * TAU, x = Math.cos(e), y = Math.sin(e), p = t * 0.38, L = (r: number, o: number): V3 => s.p(c + x * r - y * o, vs + h + y * r + x * o, d), i0 = m > 4 ? R * 0.34 : 0; g.quad(L(i0, -p), L(R, -p), L(R, p), L(i0, p)); } }
  else if (q.head === 'foils') for (let j = 1; j < n; j++) for (let i = 0; i < n - j; i++) hoop(g, s, a + lw * (i + (j + 1) / 2), vs + lw * (0.55 + 0.8 * j) * Math.sqrt(k), lw * 0.4 - t, lw * 0.4, d, 6);
}
function wheel(g: Geo, f: Face, hi: boolean, T: Dress, q: Rose): void {
  const { c, v, r } = q, D = -q.depth; g.use(q.glass); if (!hi) { sheet(g, f, loopOf(q, false), [], 0.05); return; }
  sheet(g, f, loopOf(q, true), [], D); g.use(T.trim); reveal(g, f, loopOf(q, true), 0, D); hoop(g, f, c, v, r + 0.01, r + q.ring, 0.1, r > 0.8 ? 18 : 10, 0, 0, TAU, false); const s = f.sub(0, f.len, 0, D), n = q.spokes, d = 0.14, t = Math.max(0.05, r * 0.055);
  if (!n) { const m = r < 0.8 ? 4 : 6, a = m > 4 ? 0.66 : 0.52, b = m > 4 ? 0.32 : 0.36; if (m > 4) hoop(g, s, c, v, r * 0.3, r * 0.38, d, 10); for (let i = 0; i < m; i++) { const e = ((i + 0.5) / m) * TAU; hoop(g, s, c + Math.cos(e) * r * a, v + Math.sin(e) * r * a, r * (b - 0.08), r * b, d, m > 4 ? 8 : 6); } return; }
  hoop(g, s, c, v, r * 0.2, r * 0.29, d, 10); hoop(g, s, c, v, r * 0.93, r, d, 18);
  for (let i = 0; i < n; i++) { const e = ((i + 0.5) / n) * TAU, x = Math.cos(e), y = Math.sin(e), L = (a: number, o: number): V3 => s.p(c + x * a - y * o, v + y * a + x * o, d), b = (i / n) * TAU, R = r * 0.74, w = R * Math.sin(Math.PI / n); g.quad(L(r * 0.27, -t / 2), L(R, -t / 2), L(R, t / 2), L(r * 0.27, t / 2)); hoop(g, s, c + Math.cos(b) * R, v + Math.sin(b) * R, w - t * 0.4, w + t * 0.5, d, 3, d, b - Math.PI / 2, b + Math.PI / 2); g.use(STAINED[(i % 2) + 1]!); const M = (a: number, o: number): V3 => s.p(c + Math.cos(b) * a - Math.sin(b) * o, v + Math.sin(b) * a + Math.cos(b) * o, 0.008); g.quad(M(r * 0.34, 0), M(r * 0.56, -w * 0.45), M(r * 0.8, 0), M(r * 0.56, w * 0.45)); g.use(T.trim); }
}
function portal(g: Geo, f: Face, hi: boolean, T: Dress, q: Door): void {
  const { c, w, vs, k, sill, orders } = q, W0 = w + orders * 2 * ORDER; if (!hi) { g.use(q.door); sheet(g, f, lancet(c, w + 0.3, sill, vs, k, 2), [], 0.05); return; }
  const m = arc(w + 0.8), K = within(W0, k, orders * ORDER); let d = 0; for (let j = 0; j < orders; j++) { // every order stands a little further back, with a shaft in the corner
    const wo = W0 - j * 2 * ORDER, wi = wo - 2 * ORDER; g.use(T.trim); reveal(g, f, lancet(c, wo, 0.12, vs, within(W0, k, j * ORDER), m), d, d - BACK, true); hood(g, f, c, wi, vs, within(W0, k, (j + 1) * ORDER), 0, ORDER, d - BACK, d - BACK, m);
    for (const s of [-1, 1]) { const u = c + s * (wi / 2 + ORDER / 2); g.quad(f.p(u - ORDER / 2, 0.12, d - BACK), f.p(u + ORDER / 2, 0.12, d - BACK), f.p(u + ORDER / 2, vs, d - BACK), f.p(u - ORDER / 2, vs, d - BACK)); const x = f.p(c + s * (wo / 2 - 0.09), 0, d - 0.17); g.cylinder([x[0], sill, x[2]], [x[0], vs - 0.18, x[2]], 0.065, 0.065, 4, false); g.cylinder([x[0], vs - 0.2, x[2]], [x[0], vs + 0.02, x[2]], 0.07, 0.13, 4, 'top'); } d -= BACK;
  }
  const back = d - BACK, L = (v0: number): V2[] => lancet(c, w, v0, vs, K, m), H = vs - 0.18 - sill; g.use(T.trim); reveal(g, f, L(0.12), d, back, true); g.use(q.head === 'glass' ? CH.amber : q.head === 'oak' ? q.door : T.trim); sheet(g, f, L(sill + H), [], back + 0.01); g.use(T.trim); slab(g, f, c - w / 2, sill + H - 0.08, c + w / 2, sill + H + 0.12, back, back + 0.1, 'lr'); if (q.head === 'glass') hoop(g, f, c, vs + crown(w, k) * 0.36, w * 0.17, w * 0.22, back + 0.06, 10);
  g.use(q.door); g.quad(f.p(c - w / 2, sill, back), f.p(c + w / 2, sill, back), f.p(c + w / 2, sill + H, back), f.p(c - w / 2, sill + H, back)); doors(g, f.sub(0, f.len, sill, back + 0.03), c - w / 2 + 0.04, c + w / 2 - 0.04, H - 0.08, q.leaves, { frame: q.door, glass: GL.warm, pull: CH.iron, d: 0, panel: q.panes ? 0.75 : H - 0.4, rail: 0.13, lite: true });
  g.use(T.trim); if (q.label) hood(g, f, c, W0, vs, k, 0.02, q.label, 0.1, 0, m); g.quad(f.p(c - W0 / 2, sill, q.out), f.p(c + W0 / 2, sill, q.out), f.p(c + W0 / 2, sill, back), f.p(c - W0 / 2, sill, back)); const n = Math.max(1, Math.round((sill - 0.15) / 0.165)); steps(g, f, c - W0 / 2 - 0.25, c + W0 / 2 + 0.25, 0.15, n, (sill - 0.15) / n, q.tread, q.out);
}

// ---- masonry ----------------------------------------------------------------------------------------------------------------------
/** Little gable on a face: its triangle in `front`, and two slopes back to depth d1, open at the back. */
export function gablet(g: Geo, f: Face, u0: number, u1: number, v: number, rise: number, d: number, d1: number, front: number, cap: number, hi: boolean, o = 0.1): void {
  const m = (u0 + u1) / 2, q = hi ? 0.1 : 0, z = hi ? 0.12 : 0.01; if (!hi) o = 0; g.use(front); g.face3(f.p(u0, v, d), f.p(u1, v, d), f.p(m, v + rise, d)); g.use(cap); const e = d + (hi ? 0.1 : 0.005), lo = v - (o * rise) / (m - u0);
  g.quad(f.p(u0 - o, lo + q, d1), f.p(u0 - o, lo + q, e), f.p(m, v + rise + z, e), f.p(m, v + rise + z, d1)); g.quad(f.p(u1 + o, lo + q, e), f.p(u1 + o, lo + q, d1), f.p(m, v + rise + z, d1), f.p(m, v + rise + z, e));
  if (hi) { const t = 0.2; g.quad(f.p(u0 - o, lo - t, e), f.p(m, v + rise + 0.12 - t * 1.5, e), f.p(m, v + rise + 0.12, e), f.p(u0 - o, lo + 0.1, e)); g.quad(f.p(m, v + rise + 0.12 - t * 1.5, e), f.p(u1 + o, lo - t, e), f.p(u1 + o, lo + 0.1, e), f.p(m, v + rise + 0.12, e)); }
}
export interface Stage { /** top */ y: number; /** how far it stands out */ p: number; gable?: number; slope?: number }
/** Stepped buttress; every stage ends in a gable or a weathered slope. */
export function buttress(g: Geo, f: Face, u0: number, u1: number, y0: number, st: readonly Stage[], T: Dress, hi: boolean): void {
  if (!hi) { const e = st[st.length - 1]!, P = st[0]!.p * 0.8, y = e.y + (e.slope ?? 0) * 0.5; g.use(T.wall); slab(g, f, u0, y0, u1, y, 0, P, 'tb'); g.quad(f.p(u0, y, P), f.p(u1, y, P), f.p(u1, y + 0.5, 0), f.p(u0, y + 0.5, 0)); return; }
  let v = y0; st.forEach((s, i) => {
    const q = st[i + 1]?.p ?? 0; g.use(T.wall); slab(g, f, u0, v, u1, s.y, 0, s.p, 'tb'); v = s.y;
    if (s.gable) gablet(g, f, u0, u1, s.y, s.gable, s.p, q - 0.05, T.wall, T.trim, hi);
    else if (s.slope) { g.use(T.trim); const h = s.y + s.slope; if (hi && s.p > 0.85) slab(g, f, u0 - 0.06, s.y - 0.2, u1 + 0.06, s.y, 0, s.p + 0.08, 'tb'); g.quad(f.p(u0, s.y, s.p), f.p(u1, s.y, s.p), f.p(u1, h, q), f.p(u0, h, q)); g.face3(f.p(u0, s.y, q), f.p(u0, s.y, s.p), f.p(u0, h, q)); g.face3(f.p(u1, s.y, s.p), f.p(u1, s.y, q), f.p(u1, h, q)); }
  });
}
/** Square pinnacle: shaft of half width h from y0 to y1, four gablets, a steep cap up to the tip. `face` turns it with a wall. */
export function pinnacle(g: Geo, hi: boolean, x: number, z: number, h: number, y0: number, y1: number, tip: number, shaft: number, cap: number, yaw = 0): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, y: number, b: number): V3 => [x + a * c + b * s, y, z - a * s + b * c]; if (!hi) { g.use(shaft); if (y1 - y0 > 2.4) g.cylinder([x, y0, z], [x, y1 + h, z], h * 1.2, h * 1.2, 4, false); g.use(cap); g.cylinder([x, y1 - y0 > 2.4 ? y1 + h : y0, z], [x, tip, z], h * 1.1, 0, 4, false); return; }
  for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2, a = Math.cos(t), b = Math.sin(t), A = P(a * h + b * h, 0, b * h - a * h), B = P(a * h - b * h, 0, b * h + a * h), f = Face.from(B[0], B[2], A[0], A[2]); g.use(shaft); slab(g, f, 0, y0, f.len, y1, -h, 0, 'lrtb'); gablet(g, f, 0, f.len, y1, h * 2, 0.02, -h, shaft, cap, false, 0.04); }
  const k = h * 0.78, y = y1 + h * 0.9, q = [P(-k, y, -k), P(-k, y, k), P(k, y, k), P(k, y, -k)]; g.use(cap); for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!, T: V3 = [x, tip - 0.2, z]; g.face3(a, b, T); const m = Math.max(1, Math.round((tip - y) / 0.9)); for (let j = 1; j < m; j++) { const p = v3.lerp(a, T, j / m), r = 0.24 * (1 - (j / m) * 0.5), l = Math.hypot(p[0] - x, p[2] - z), o: V3 = [p[0] + ((p[0] - x) / l) * r, p[1] + r, p[2] + ((p[2] - z) / l) * r], u: V3 = [p[0], p[1] + r * 1.5, p[2]]; g.face3(p, o, u); g.face3(p, u, o); } } knob(g, x, z, tip - 0.45, 0.55);
}
/** Little gable of two mouldings over an opening, t wide, standing out d. */
export function chevron(g: Geo, f: Face, c: number, w: number, v0: number, v1: number, t: number, d: number, mat: number): void {
  g.use(mat); const y = t * Math.hypot(1, (v1 - v0) / (w / 2)) * 0.9; for (const s of [-1, 1]) { const a = c + (s * w) / 2, P = (u: number, v: number, z: number): V3 => f.p(u, v, z), q: V3[] = [P(a, v0, d), P(c, v1, d), P(c, v1 - y, d), P(a - s * t, v0, d)], o: V3[] = [P(a, v0, 0), P(c, v1, 0), P(c, v1 - y, 0), P(a - s * t, v0, 0)]; if (s > 0) { g.quad(q[0]!, q[1]!, q[2]!, q[3]!); g.quad(o[0]!, o[1]!, q[1]!, q[0]!); g.quad(q[3]!, q[2]!, o[2]!, o[3]!); g.quad(o[3]!, o[0]!, q[0]!, q[3]!); } else { g.quad(q[1]!, q[0]!, q[3]!, q[2]!); g.quad(o[1]!, o[0]!, q[0]!, q[1]!); g.quad(q[2]!, q[3]!, o[3]!, o[2]!); g.quad(o[0]!, o[3]!, q[3]!, q[0]!); } }
}
/** Row of small corbels under an eave, with the course they carry. `arched` = little pointed arches between them, `round` = round ones. */
export function corbels(g: Geo, f: Face, u0: number, u1: number, v: number, step: number, mat: number, o: { d?: number; h?: number; arched?: boolean; round?: boolean } = {}): void {
  const { d = 0.16, h = 0.42, arched = false, round = false } = o, n = Math.max(1, Math.round((u1 - u0) / step)), w = (u1 - u0) / n; g.use(mat); slab(g, f, u0, v, u1, v + 0.2, 0, d + 0.06);
  for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * w; if (round) { const r = Math.min(w * 0.36, h * 0.8), P = (t: number): V3 => f.p(c + Math.cos(t) * r, v - h + 0.12 + Math.sin(t) * r, d); for (const s of [1, -1]) { const e = f.p(c + (s * w) / 2, v, d), q = [f.p(c + (s * w) / 2, v - h, d), f.p(c + s * r, v - h, d), P(s > 0 ? 0 : Math.PI), P(s > 0 ? Math.PI / 4 : Math.PI * 0.75), P(Math.PI / 2), f.p(c, v, d)]; for (let j = 0; j + 1 < q.length; j++) if (s > 0) g.face3(e, q[j + 1]!, q[j]!); else g.face3(e, q[j]!, q[j + 1]!); } continue; } if (!arched) { g.quad(f.p(c - 0.11, v - h, 0), f.p(c + 0.11, v - h, 0), f.p(c + 0.11, v, d), f.p(c - 0.11, v, d)); g.face3(f.p(c - 0.11, v - h, 0), f.p(c - 0.11, v, d), f.p(c - 0.11, v, 0)); g.face3(f.p(c + 0.11, v - h, 0), f.p(c + 0.11, v, 0), f.p(c + 0.11, v, d)); continue; } g.quad(f.p(c - w / 2, v - h, d), f.p(c - w * 0.32, v - h, d), f.p(c, v - h * 0.25, d), f.p(c - w / 2, v, d)); g.quad(f.p(c + w * 0.32, v - h, d), f.p(c + w / 2, v - h, d), f.p(c + w / 2, v, d), f.p(c, v - h * 0.25, d)); g.face3(f.p(c - w / 2, v, d), f.p(c, v - h * 0.25, d), f.p(c + w / 2, v, d)); }
}
// ---- brick in two colours -----------------------------------------------------------------------------------------------------------
/** Arch of alternating stones over an opening, r wide, flat on the wall at d; n stones on each side. */
export function voussoirs(g: Geo, f: Face, c: number, w: number, vs: number, k: number, r: number, n: number, a: number, b: number, d = 0.016): void {
  const R = k * w, P = (s: number, o: number, t: number): V3 => { const e = Math.acos((R - w / 2) / (R + o)) * t; return f.p(c + s * (w / 2 + (R + o) * Math.cos(e) - R), vs + (R + o) * Math.sin(e), d); };
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { g.use(i % 2 ? b : a); const p = P(s, 0, i / n), q = P(s, r, i / n), u = P(s, r, (i + 1) / n), v = P(s, 0, (i + 1) / n); if (s > 0) g.quad(p, q, u, v); else g.quad(q, p, v, u); }
}
/** Courses of another brick along a wall from v0 to v1, leaving out the openings; `span` = from where to where the wall goes at a height. */
export function bands(g: Geo, f: Face, mat: number, rows: readonly (readonly [number, number])[], span: (v: number) => readonly [number, number], holes: readonly Hole[] = [], ring = 0, d = 0.01): void {
  g.use(mat); for (const [v0, v1] of rows) {
    const [a, b] = span(v1), cut = holes.flatMap((q): [number, number][] => { if (q.is === 'rose') { const h = Math.max(0, v0 > q.v ? v0 - q.v : q.v - v1), r = q.r + q.ring; return h < r ? [[q.c - Math.sqrt(r * r - h * h), q.c + Math.sqrt(r * r - h * h)]] : []; }
      const w = q.is === 'door' ? q.w + q.orders * 2 * ORDER : q.w, r = q.k * w, h = Math.max(0, v0 - q.vs), o = v1 > q.vs ? ring : 0, x = (r + o) ** 2 - h * h; if (v1 < (q.is === 'door' ? 0 : q.v0 - 0.17) || h >= crown(w, q.k) + o || x <= 0) return []; const e = Math.max(0, Math.sqrt(x) - r + w / 2); return [[q.c - e, q.c + e]]; }).sort((p, q) => p[0] - q[0]);
    let u = a; const put = (e: number): void => { if (e > u + 0.02) g.quad(f.p(u, v0, d), f.p(e, v0, d), f.p(e, v1, d), f.p(u, v1, d)); }; for (const [p, q] of cut) { put(Math.min(p, b)); u = Math.max(u, q); } put(b);
  }
}
/** Frieze of zigzag brick between two courses. */
export function zigzag(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, step: number, mat: number, o: { t?: number; d?: number; cross?: boolean } = {}): void {
  const { t = 0.13, d = 0.01, cross: x = false } = o, n = Math.max(2, Math.round((u1 - u0) / step)), w = (u1 - u0) / n; g.use(mat); for (const [a, b] of [[v0 - t, v0], [v1, v1 + t]] as const) g.quad(f.p(u0, a, d), f.p(u1, a, d), f.p(u1, b, d), f.p(u0, b, d));
  for (let i = 0; i < n; i++) { const a = u0 + i * w, b = a + w, e = Math.min(t * 0.7, w * 0.3); for (const up of x ? [true, false] : [i % 2 === 0]) if (up) g.quad(f.p(a, v0, d), f.p(a + e, v0, d), f.p(b, v1, d), f.p(b - e, v1, d)); else g.quad(f.p(b - e, v0, d + 0.004), f.p(b, v0, d + 0.004), f.p(a + e, v1, d + 0.004), f.p(a, v1, d + 0.004)); }
}
/** Battlement along a ring of walls: a low parapet of thickness t with merlons on it. */
export function battlement(g: Geo, ring: number[], y: number, T: Dress, o: { low?: number; h?: number; w?: number; t?: number; hi?: boolean } = {}): void {
  const { low = 0.6, h = 0.8, w = 0.9, t = 0.4, hi = true } = o; for (const f of Face.ring(ring)) {
    g.use(T.wall); slab(g, f, 0, y, f.len, y + low, -t, 0, 'lrb'); g.quad(f.p(f.len, y, -t), f.p(0, y, -t), f.p(0, y + low, -t), f.p(f.len, y + low, -t)); const n = Math.max(2, Math.round((f.len + w * 0.7) / (w * 1.7))), p = (f.len - w) / (n - 1); if (!hi) continue;
    for (let i = 0; i < n; i++) { const a = i * p; g.use(T.wall); slab(g, f, a, y + low, a + w, y + low + h, -t, 0, 'tb'); g.quad(f.p(a + w, y + low, -t), f.p(a, y + low, -t), f.p(a, y + low + h, -t), f.p(a + w, y + low + h, -t)); g.use(T.trim); slab(g, f, a - 0.05, y + low + h, a + w + 0.05, y + low + h + 0.13, -t - 0.05, 0.06); }
  }
}
/** Openwork parapet along a face from u0 to u1, foot at v0, h high: two rails and a lattice of stone you see through, both sides. */
export function openwork(g: Geo, f: Face, u0: number, u1: number, v0: number, h: number, mat: number, hi: boolean, o: { step?: number; d?: number; t?: number } = {}): void {
  const { step = 1.5, d = 0, t = 0.26 } = o; g.use(mat); if (!hi) { slab(g, f, u0, v0, u1, v0 + h, d - t, d, 'b'); return; }
  for (const [a, b] of [[v0, v0 + h * 0.2], [v0 + h * 0.82, v0 + h]] as const) { slab(g, f, u0, a, u1, b, d - t, d, 'lr'); g.quad(f.p(u1, a, d - t), f.p(u0, a, d - t), f.p(u0, b, d - t), f.p(u1, b, d - t)); }
  const n = Math.max(1, Math.round((u1 - u0) / step)), w = (u1 - u0) / n, a = v0 + h * 0.2, b = v0 + h * 0.82, e = 0.11, m = d - t / 2; for (let i = 0; i < n; i++) { const l = u0 + i * w, r = l + w; for (const [p, q] of [[l, r - e], [r - e, l]] as const) { const A = f.p(p, a, m), B = f.p(p + e, a, m), C = f.p(q + e, b, m), D = f.p(q, b, m); g.quad(A, B, C, D); g.quad(B, A, D, C); } }
}
/** Coping stones up a gable: from the eave (u0, v0) over the top (um, v1) down to (u1, v0), t thick, lying from d - w to d. */
export function coping(g: Geo, f: Face, u0: number, v0: number, um: number, v1: number, u1: number, mat: number, o: { w?: number; t?: number; d?: number; caps?: boolean } = {}): void { const { w = 0.5, t = 0.24, d = 0.12, caps = true } = o; g.use(mat); for (const u of [u0, u1]) beam(g, f.p(u, v0, d - w / 2), f.p(um, v1, d - w / 2), w, t, [f.nx * 0.001, 1, f.nz * 0.001], caps); }
/** Outline of a wall under a gable. */
export const gabled = (u0: number, u1: number, v0: number, eave: number, ridge: number): V2[] => [[u0, v0], [u1, v0], [u1, eave], [(u0 + u1) / 2, ridge], [u0, eave]];
/** Plinth along a face: its slope sheds the rain. */
export function plinth(g: Geo, f: Face, u0: number, u1: number, h: number, mat: number, p = 0.16): void { g.use(mat); slab(g, f, u0, 0, u1, h, 0, p, 'tb'); g.quad(f.p(u0, h, p), f.p(u1, h, p), f.p(u1, h + p * 0.8, 0), f.p(u0, h + p * 0.8, 0)); }

// ---- roofs ------------------------------------------------------------------------------------------------------------------------
/** A roof slope a-b along the eave, c-d along the ridge (d above a), with a gutter; `seams` = metres between standing seams, `bands` = rows of paler slates by their place between eave (0) and ridge (1). */
export function slope(g: Geo, hi: boolean, a: V3, b: V3, c: V3, d: V3, mat: number, o: { seams?: number; seam?: number; bands?: readonly number[]; band?: number; gutter?: number } = {}): void {
  g.use(mat); facet(g, null, a, b, c, d); const up = v3.norm(v3.cross(v3.sub(b, a), v3.sub(d, a))), k = up[1] < 0 ? -1 : 1, U = (p: V3, h: number): V3 => [p[0] + up[0] * k * h, p[1] + up[1] * k * h, p[2] + up[2] * k * h], at = (s: number, t: number, h: number): V3 => U(v3.lerp(v3.lerp(a, b, s), v3.lerp(d, c, s), t), h); if (!hi) return;
  if (o.seams) { const L = v3.len(v3.sub(b, a)), n = Math.floor(L / o.seams), e = 0.022 / L; g.use(o.seam ?? CH.lead); for (let i = 0; i <= n; i++) { const s = Math.min(1 - e, Math.max(e, i / n)); facet(g, null, at(s - e, 0, 0.03), at(s + e, 0, 0.03), at(s + e, 1, 0.03), at(s - e, 1, 0.03)); } }
  if (o.bands) { const L = v3.len(v3.sub(b, a)), H = v3.len(v3.sub(d, a)), n = Math.round(L / 1.6); g.use(o.band ?? CH.copper); for (const t of o.bands) for (let i = 0; i < n; i++) { const s = (i + 0.5) / n, e = 0.36 / n, q = 0.17 / H; facet(g, null, at(s - e, t, 0.012), at(s, t - q, 0.012), at(s + e, t, 0.012), at(s, t + q, 0.012)); } }
  if (o.gutter) { g.use(o.gutter); const m = v3.norm(v3.sub(a, d)), G = (p: V3): V3 => [p[0] + m[0] * 0.06, p[1] - 0.06, p[2] + m[2] * 0.06]; beam(g, G(a), G(b), 0.16, 0.14); }
}
/** Dormer with a gable (`posts`: and a pinnacle on either side of it), standing on a roof: its front in the face's plane from u = c - w/2 to c + w/2, foot v0, eave v1, tip v2; the roof meets the front's plane at height `v0` and rises by `pitch` going back. */
export function dormer(g: Geo, hi: boolean, f: Face, T: Dress, c: number, w: number, v0: number, v1: number, v2: number, pitch: number, holes: readonly Hole[], o: { posts?: boolean } = {}): void {
  const a = c - w / 2, b = c + w / 2, D = (v: number): number => -(v - v0) / pitch; pierced(g, f, hi, T, gabled(a, b, v0, v1, v2), holes); g.use(T.metal); g.face3(f.p(a, v0, 0), f.p(a, v1, 0), f.p(a, v1, D(v1))); g.face3(f.p(b, v1, 0), f.p(b, v0, 0), f.p(b, v1, D(v1))); const e = hi ? 0.14 : 0, q = v1 - ((v2 - v1) / (w / 2)) * e, n = hi ? 0.12 : 0;
  g.use(T.roof); g.quad(f.p(a - e, q + 0.05, D(q)), f.p(a - e, q + 0.05, n), f.p(c, v2 + 0.05, n), f.p(c, v2 + 0.05, D(v2))); g.quad(f.p(b + e, q + 0.05, n), f.p(b + e, q + 0.05, D(q)), f.p(c, v2 + 0.05, D(v2)), f.p(c, v2 + 0.05, n));
  if (!hi) return; coping(g, f, a - e, q, c, v2, b + e, T.metal, { w: 0.24, t: 0.17, d: 0.16, caps: false }); if (!o.posts) return; const p = f.p(c, 0, 0.04); g.use(T.metal); g.cylinder([p[0], v2, p[2]], [p[0], v2 + 0.8, p[2]], 0.05, 0.02, 4, false); for (const u of [a - 0.12, b + 0.12]) { const s = f.p(u, 0, 0.02), y = lerp(v1, v2, 0.45); g.use(T.metal); g.cylinder([s[0], v0 - 0.2, s[2]], [s[0], y, s[2]], 0.13, 0.11, 4, false); g.cylinder([s[0], y, s[2]], [s[0], y + 1, s[2]], 0.15, 0, 4, false); }
}

// ---- spires -----------------------------------------------------------------------------------------------------------------------
export interface Spire {
  x: number; z: number; /** from the middle to a face at the foot */ a: number; y0: number; /** tip of the masonry or the metal, without the cross */ y1: number; mat: number; trim: number;
  /** moulded rings at these heights */ rings?: readonly number[]; /** metres between the crockets up the arrises */ crockets?: number;
  /** little gabled windows on the four main faces: foot, width, height up to the gable, height of the gable */ lucarnes?: readonly (readonly [number, number, number, number])[];
  /** half the width of the square tower: slopes from its corners up to the octagon, the broach, so high */ broach?: readonly [number, number]; /** height of the cross on top */ cross?: number; crossMat?: number;
}
/** Eight-sided spire. */
export function spire(g: Geo, hi: boolean, s: Spire): void {
  const { x, z, a, y0, y1 } = s, A = (y: number): number => (a * (y1 + 0.4 - y)) / (y1 + 0.4 - y0), p: V2[] = [[a, y0]]; for (const r of s.rings ?? []) { const q = A(r), t = hi ? 0.2 : 0.15; if (hi) p.push([q, r - 0.25], [q, r - 0.25], [q + t, r - 0.1], [q + t, r + 0.18], [A(r + 0.45), r + 0.45], [A(r + 0.45), r + 0.45]); } p.push([A(y1), y1]); g.use(s.mat); oct(g, x, z, p);
  if (s.broach) { const [h, up] = s.broach, O = octa(x, z, A(y0 + up), y0 + up), Q: V3[] = [[x + h, y0, z - h], [x - h, y0, z - h], [x - h, y0, z + h], [x + h, y0, z + h]], F = octa(x, z, a, y0); for (let i = 0; i < 4; i++) { const c = Q[i]!, k = (i * 2 + 1) % 8, m = v3.lerp(O[i * 2]!, O[k]!, 0.5); facet(g, [x, y0, z], c, F[i * 2]!, m); facet(g, [x, y0, z], c, F[k]!, m); } }
  if (hi && s.crockets) { g.use(s.trim); for (let e = 0; e < 8; e++) { const t = (22.5 + 45 * e) * D2R, c = Math.cos(t), n = -Math.sin(t), m = Math.floor((y1 - y0) / s.crockets); for (let i = 1; i < m; i++) { const y = lerp(y0, y1, i / m), r = A(y) / C8 - 0.03, q = 0.22 + 0.16 * (1 - i / m), P = (o: number, h: number, w: number): V3 => [x + c * (r + o) - n * w, y + h, z + n * (r + o) + c * w]; g.face3(P(0, 0, 0), P(q, q * 1.1, 0), P(0, q * 1.4, 0)); g.face3(P(0, 0, 0), P(0, q * 1.4, 0), P(q, q * 1.1, 0)); } } }
  if (hi) for (const [y, w, h, gab] of s.lucarnes ?? []) for (const [nx, nz] of [[-1, 0], [0, 1], [1, 0], [0, -1]] as const) {
    const r = A(y) + 0.06, f = new Face([x + nx * r - (nz * w) / 2, 0, z + nz * r + (nx * w) / 2], nz, -nx, w), c = w / 2, pitch = (y1 - y0) / a, D = (v: number): number => -(v - y) / pitch - 0.1, e = 0.02; g.use(s.trim); slab(g, f, 0, y, w, y + h, D(y + h), 0, 'tb'); g.face3(f.p(0, y + h, 0), f.p(w, y + h, 0), f.p(c, y + h + gab, 0));
    g.use(s.mat); g.quad(f.p(-e, y + h - 0.03, D(y + h)), f.p(-e, y + h - 0.03, 0.02), f.p(c, y + h + gab + 0.02, 0.02), f.p(c, y + h + gab + 0.02, D(y + h + gab))); g.quad(f.p(w + e, y + h - 0.03, 0.02), f.p(w + e, y + h - 0.03, D(y + h)), f.p(c, y + h + gab + 0.02, D(y + h + gab)), f.p(c, y + h + gab + 0.02, 0.02)); g.use(CH.dark); sheet(g, f, lancet(c, w * 0.55, y + 0.2, y + h * 0.75, 1, hi ? 3 : 1), [], 0.025); if (hi) knob(g, f.p(c, 0, 0.05)[0], f.p(c, 0, 0.05)[2], y + h + gab, 0.4);
  }
  if (!s.cross) return; g.use(s.crossMat ?? CH.iron); g.cylinder([x, y1 - 0.3, z], [x, y1 + s.cross, z], 0.07, 0.04, 5, false); g.ellipsoid([x, y1 + 0.12, z], [0.2, 0.2, 0.2], 6, 4); const m = y1 + s.cross * 0.68, w = s.cross * 0.27; for (const [i, j] of [[1, 0], [0, 1]] as const) if (hi || i) beam(g, [x - i * w, m, z - j * w], [x + i * w, m, z + j * w], 0.08, 0.08);
}
/** Square of half width h round (x, z), as a ring. */
export const square = (x: number, z: number, h: number): number[] => ringRect(x - h, z - h, x + h, z + h);
export { rect };
/** Dome on a ring of radius r at height y, h high, with standing seams. */
export function dome(g: Geo, hi: boolean, x: number, z: number, y: number, r: number, h: number, mat: number, seams = 20): void {
  const n = hi ? 6 : 3, P = (i: number): V2 => { const t = ((i / n) * Math.PI) / 2; return [i === n ? 0 : Math.cos(t) * r, y + Math.sin(t) * h]; }, p = Array.from({ length: n + 1 }, (_, i) => P(i)); g.use(mat); g.lathe(x, z, p, hi ? 24 : 10); if (!hi) return;
  for (let s = 0; s < seams; s++) { const a = (s / seams) * TAU, c = Math.cos(a), e = Math.sin(a), Q = (q: V2, o: number): V3 => [x + c * (q[0] + o), q[1] + o * 0.6, z + e * (q[0] + o)]; for (let i = 0; i < n - 1; i++) { const A = Q(p[i]!, -0.03), B = Q(p[i + 1]!, -0.03), C = Q(p[i + 1]!, 0.05), D = Q(p[i]!, 0.05); g.quad(A, B, C, D); g.quad(B, A, D, C); } }
}
