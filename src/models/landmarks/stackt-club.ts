/**
 * STACKT market, the clubhouse at the west end: an old shed with a gabled roof, pale corrugated walls and a deep porch towards the yard, and inside one big room with a bar, long tables,
 * a stage and old arcade games, under trusses hung with leaves and globe lamps.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, Face, rect, reveal, ringRect, sheet, slab } from './kit.ts';
import { L } from './mats.ts';
import { pane } from './panes.ts';
import { name } from './signage.ts';
import { ART } from './stackt-art.ts';
import { PLAIN } from './stackt-box.ts';
import { CLOTH, dice, Fit, IN, PAINTED } from './stackt-goods.ts';
import { swag } from './stackt-green.ts';
import { CLUB, G } from './stackt-plan.ts';
import type { Piece, PropLight } from './types.ts';

const CLAD = defineMaterial('lm.st.clad', { color: [0.62, 0.63, 0.62], rough: 0.6, tex: 'metal_corrugated' }), TIN = defineMaterial('lm.st.tin', { color: [0.6, 0.61, 0.62], rough: 0.55, tex: 'metal_corrugated' }), INSIDE = defineMaterial('lm.st.shed', { color: [0.5, 0.505, 0.5], rough: 0.7, tex: 'metal_corrugated', noSnow: true }), UNDER = defineMaterial('lm.st.under', { color: [0.2, 0.2, 0.2], rough: 0.9, noSnow: true }), FLOOR = defineMaterial('lm.st.clubfloor', { color: [0.27, 0.268, 0.262], rough: 0.42, tex: 'plaster', noSnow: true });
/** The roof from below as rays see it: with the light of the lamps under it, which would be too small to find. */
const GLOW = defineMaterial('lm.st.underglow', { color: [0.3, 0.29, 0.27], rough: 0.9, emissive: [1, 0.84, 0.64], emit: 0.85, channel: Emit.Always, noSnow: true });
const GLOBE = defineMaterial('lm.st.globe', { color: [0.95, 0.9, 0.78], rough: 0.3, emissive: [1, 0.82, 0.55], emit: 4, channel: Emit.Always, noSnow: true }), PLAY = [0, 1, 2].map((i) => defineMaterial(`lm.st.play${i}`, { color: [0.1, 0.12, 0.16], rough: 0.2, emissive: [[0.3, 0.7, 1], [1, 0.45, 0.6], [0.6, 1, 0.55]][i]! as [number, number, number], emit: 1.6, channel: Emit.Always, noSnow: true }));
const ROLL = pane({ size: [0.95, 0.62], joint: [0.03, 0.03], metal: [0.1, 0.1, 0.105], tint: [0.92, 0.95, 0.94], mirror: 0.1, clear: 0.78, tilt: 0.003 });
const C = CLUB, F = 0.182, MID = (C.z0 + C.z1) / 2, HALF = (C.z1 - C.z0) / 2, IX = C.x1 - C.porch, OVER = 0.45;
/** Height of the roof at z; the inner room; what stands open to the porch: a roller door, two leaves, a roller door that is shut. */
const roof = (z: number): number => C.ridge - ((C.ridge - C.eave) * Math.abs(z - MID)) / HALF;
export const DOORS: readonly { z0: number; z1: number; h: number; open: boolean }[] = [{ z0: 2, z1: 5.9, h: 3.05, open: true }, { z0: -2.9, z1: -0.7, h: 2.4, open: true }, { z0: -8.9, z1: -5, h: 3.05, open: false }];
export const ROOM = { x0: C.x0 + 0.2, x1: IX - 0.2, z0: C.z0 + 0.2, z1: C.z1 - 0.2 } as const;

function shed(g: Geo, glass: Geo | null, hi: boolean): void {
  const wall = (f: Face, line: V2[], holes: V2[][], m: number): void => { g.use(m); sheet(g, f, line, holes); };
  const s = Face.from(C.x0, C.z1, C.x1, C.z1, 0), n = Face.from(C.x1, C.z0, C.x0, C.z0, 0), w = Face.from(C.x0, C.z0, C.x0, C.z1, 0), e = Face.from(IX, C.z1, IX, C.z0, 0), gable = (f: Face): V2[] => [[0, G], [f.len, G], [f.len, C.eave], [f.len / 2, C.ridge], [0, C.eave]];
  wall(s, rect(0, G, s.len - C.porch, C.eave), [], CLAD); wall(n, rect(C.porch, G, n.len, C.eave), [], CLAD); wall(w, gable(w), [], CLAD);
  const cut = DOORS.map((o) => ({ a: C.z1 - o.z1, b: C.z1 - o.z0, ...o })), doors: V2[] = [[0, G]]; for (const o of cut) doors.push([o.a, G], [o.a, o.h], [o.b, o.h], [o.b, G]); doors.push([e.len, G], [e.len, C.eave], [e.len / 2, C.ridge], [0, C.eave]); wall(e, doors, [], CLAD);
  // inside: the same walls from the other side, floor, underside of the roof
  const R = ROOM, top = C.eave - 0.12; g.use(INSIDE); for (const [ax, az, bx, bz] of [[R.x0, R.z0, R.x1, R.z0], [R.x1, R.z1, R.x0, R.z1]] as const) sheet(g, Face.from(ax, az, bx, bz, 0), rect(0, G, R.x1 - R.x0, top)); sheet(g, Face.from(R.x0, R.z1, R.x0, R.z0, 0), [[0, G], [R.z1 - R.z0, G], [R.z1 - R.z0, top], [(R.z1 - R.z0) / 2, C.ridge - 0.12], [0, top]]);
  { const f = Face.from(R.x1, R.z0, R.x1, R.z1, 0), l: V2[] = [[0, G]]; for (const o of [...DOORS].reverse()) l.push([o.z0 - R.z0, G], [o.z0 - R.z0, o.h], [o.z1 - R.z0, o.h], [o.z1 - R.z0, G]); l.push([f.len, G], [f.len, top], [f.len / 2, C.ridge - 0.12], [0, top]); g.use(IN.dark); sheet(g, f, l); }
  g.use(PLAIN.black); for (const o of cut) reveal(g, e, rect(o.a, G, o.b, o.h), 0, -0.2, true);
  g.use(FLOOR); g.cap(ringRect(C.x0, C.z0, IX, C.z1), F); g.use(hi ? UNDER : GLOW); for (const q of [-1, 1]) { const z = MID + q * HALF, a: V3 = [C.x0, C.eave - 0.12, z], b: V3 = [C.x1, C.eave - 0.12, z], c: V3 = [C.x1, C.ridge - 0.12, MID], d: V3 = [C.x0, C.ridge - 0.12, MID]; if (q > 0) g.quad(d, c, b, a); else g.quad(a, b, c, d); }
  // roof with its edges
  g.use(TIN); const y = C.eave - ((C.ridge - C.eave) * OVER) / HALF, X0 = C.x0 - 0.3, X1 = C.x1 + 0.3; for (const q of [-1, 1]) { const z = MID + q * (HALF + OVER), a: V3 = [X0, y, z], b: V3 = [X1, y, z], c: V3 = [X1, C.ridge + 0.02, MID], d: V3 = [X0, C.ridge + 0.02, MID], uv: [V2, V2, V2, V2] = [[X0, 0], [X1, 0], [X1, 10], [X0, 10]]; if (q > 0) g.quad(a, b, c, d, uv); else g.quad(b, a, d, c, [uv[1], uv[0], uv[3], uv[2]]); }
  g.use(L.panelGrey); for (const x of [X0, X1]) for (const q of [-1, 1]) beam(g, [x, y - 0.1, MID + q * (HALF + OVER)], [x, C.ridge - 0.08, MID], 0.06, 0.24); for (const q of [-1, 1]) g.box((X0 + X1) / 2, y - 0.07, MID + q * (HALF + OVER), X1 - X0, 0.16, 0.12);
  // porch: posts, a beam, side walls half its depth
  g.use(PLAIN.black); for (const z of [C.z0 + 0.12, -5.6, 1.9, C.z1 - 0.12]) g.box(C.x1 - 0.12, (G + roof(z) - 0.15) / 2, z, 0.2, roof(z) - 0.15 - G, 0.2, 'yY'); beam(g, [C.x1 - 0.12, C.eave - 0.2, C.z0], [C.x1 - 0.12, C.eave - 0.2, C.z1], 0.18, 0.26); g.use(CLAD); for (const z of [C.z0, C.z1]) { const f = z === C.z1 ? Face.from(IX, z, IX + 2.2, z, 0) : Face.from(IX + 2.2, z, IX, z, 0); sheet(g, f, rect(0, G, f.len, C.eave)); g.use(INSIDE); sheet(g, f.back(-0.12), rect(0, G, f.len, C.eave - 0.12)); g.use(CLAD); }
  // lean-to on the north side: washrooms
  { const r = [-129.2, -13.4, -118.4, -11.2] as const; g.use(CLAD); for (const f of Face.ring(ringRect(r[0], r[1], r[2], r[3])).filter((_, i) => i !== 1)) sheet(g, f, rect(0, G, f.len, 2.7)); g.use(TIN); g.quad([r[0] - 0.1, 3.15, r[3]], [r[2] + 0.1, 3.15, r[3]], [r[2] + 0.1, 2.68, r[1] - 0.2], [r[0] - 0.1, 2.68, r[1] - 0.2]); if (hi) { const f = Face.from(r[2], r[1], r[0], r[1], 0); g.use(PLAIN.black); for (const u of [1.2, 3.4, 7]) slab(g, f, u, G, u + 0.95, 2.25, 0, 0.05); } }
  if (!hi) { g.use(L.panelGrey); return; }
  // roller doors: the open one hangs under the roof, the shut one is glass in lights
  for (const o of cut) { if (!o.open && glass) { glass.use(ROLL); const u0 = o.a, u1 = o.b; glass.quad(e.p(u0, G, -0.1), e.p(u1, G, -0.1), e.p(u1, o.h, -0.1), e.p(u0, o.h, -0.1), [[0, 0], [4, 0], [4, 5], [0, 5]]); } else if (o.h > 3 && glass) { glass.use(ROLL); const z0 = o.z0, z1 = o.z1; glass.quad([R.x1, 3.25, z1], [R.x1, 3.25, z0], [R.x1 - 2.9, 3.3, z0], [R.x1 - 2.9, 3.3, z1], [[0, 0], [4, 0], [4, 5], [0, 5]]); g.use(IN.steel); for (const z of [z0 - 0.05, z1 + 0.05]) beam(g, [R.x1, 3.24, z], [R.x1 - 3, 3.29, z], 0.05, 0.06); } }
  // round sign in the gable, name in plain letters
  const u = e.len / 2, disc = (r: number, d: number, m: number): void => { g.use(m); const l = Array.from({ length: 24 }, (_, i): V2 => [u + Math.cos((i / 24) * 6.2832) * r, 5.35 + Math.sin((i / 24) * 6.2832) * r]); sheet(g, e, l, [], d); }; disc(0.98, 0.04, IN.black); disc(0.9, 0.05, ART.chalk); name(g, true, e, 'sans', 'CLUBHOUSE', u, 5.25, 0.22, ART.coal, { depth: 0.006, d: 0.052, center: true });
}

/** Trusses of angle steel across the room. */
function trusses(g: Geo): void { g.use(IN.black); for (let x = C.x0 + 4.2; x < IX - 1; x += 4.6) { const e = C.eave - 0.22; beam(g, [x, e, ROOM.z0], [x, e, ROOM.z1], 0.08, 0.1, [0, 1, 0], false); for (const q of [-1, 1]) { beam(g, [x, e, MID + q * (HALF - 0.2)], [x, C.ridge - 0.25, MID], 0.08, 0.1, [0, 1, 0], false); for (const t of [0.34, 0.67]) { const z = MID + q * HALF * t; g.box(x, (e + roof(z) - 0.2) / 2, z, 0.05, roof(z) - 0.2 - e, 0.05, 'yY'); } } } }

function furnish(f: Fit): [number, number, number, number][] {
  const seats: [number, number, number, number][] = [];
  const R = ROOM; // bar on the far side with its canopy and the name over it
  f.box(PLAIN.black, R.x0 + 2.6, 0, -8.6, R.x0 + 3.2, 1.06, -1.2); f.fine.use(IN.oak).box(R.x0 + 2.85, f.y + 1.08, -4.9, 0.85, 0.05, 7.6); f.shelves(f.w, 9.2, 16.2, [1.15, 1.55, 1.95], 0.26, (u, v, w) => { f.bottle(w.p(u, v, 0.13), f.pick([IN.amber, IN.glassware, IN.white, IN.amber])); }, 0.15); f.on(f.w, IN.steel, 9.2, 0, 16.2, 0.92, 0.6); f.box(PLAIN.black, R.x0 + 0.02, 2.72, -9.4, R.x0 + 3.1, 3.32, -0.4); name(f.fine, true, Face.from(R.x0 + 3.1, -0.4, R.x0 + 3.1, -9.4, f.y), 'sans', 'CLUBHOUSE', 4.5, 2.84, 0.5, ART.chalk, { depth: 0.05, d: 0.012, center: true });
  for (const z of [-7, -4.9, -2.8]) { f.pole(IN.brass, [R.x0 + 2.9, 1.1, z], [R.x0 + 2.9, 1.5, z], 0.03); for (const o of [-0.1, 0, 0.1]) f.pole(IN.black, [R.x0 + 2.9, 1.45, z + o], [R.x0 + 2.78, 1.62, z + o], 0.012); }
  // long tables with black chairs
  for (const x of [-120.5, -116.2, -111.9, -107.6]) for (const [z0, z1] of [[-8.6, -3.8], [-0.4, 4.4]] as const) {
    f.core.use(IN.oak).box(x, f.y + 0.73, (z0 + z1) / 2, 0.86, 0.04, z1 - z0 - 0.02); f.bit(IN.oak, x, 0.71, (z0 + z1) / 2, 0.88, 0.045, z1 - z0); for (const z of [z0 + 0.5, z1 - 0.5]) { for (const s of [-1, 1]) f.pole(IN.oak, [x + s * 0.4, 0, z], [x + s * 0.26, 0.71, z], 0.035); f.bit(IN.oak, x, 0.3, z, 0.6, 0.07, 0.05); }
    for (let z = z0 + 0.35; z < z1; z += 0.62) for (const s of [-1, 1]) seats.push([x + s * 0.78, f.y, z, s > 0 ? 0 : Math.PI]);
  }
  // stage in the north-west with its wall of dark tiles, a piano; games along the south wall
  f.box(IN.oak, -127.6, 0, 2.6, -122.6, 0.36, 7.1); f.on(f.s, CLOTH[1]!, R.x1 + 127.6, 0.36, R.x1 + 122.6 + 0.0, 2.9, 0.06, 0, false); for (let i = 0; i < 10; i++) for (let k = 0; k < 5; k++) if ((i + k) % 2) { f.fine.use(CLOTH[0]!); const u = R.x1 + 127.6 - 5 + i * 0.5; slab(f.fine, f.s, -u + 2 * (R.x1 + 125.1) - 0.5, 0.4 + k * 0.5, -u + 2 * (R.x1 + 125.1), 0.9 + k * 0.5, 0.06, 0.1); }
  f.box(IN.leather, -127.2, 0.36, 6.3, -125.8, 1.55, 6.8); f.fine.use(IN.white).box(-126.5, f.y + 1.08, 6.2, 1.25, 0.03, 0.2); f.pole(IN.black, [-124.2, 0.36, 4.6], [-124.2, 1.9, 4.6], 0.012); f.box(IN.black, -123.2, 0.36, 6.2, -122.7, 1.4, 6.8);
  for (let i = 0; i < 6; i++) { const x = -119.4 + i * 1.25, z = R.z1, g = f.fine, y = f.y, m = PAINTED[[1, 0, 2, 3, 0, 2][i]!]!; f.core.use(m).box(x, y + 0.85, z - 0.42, 0.62, 1.68, 0.72); const P: V2[] = [[0.8, 0], [0.8, 0.85], [0.6, 0.98], [0.42, 1.0], [0.3, 1.5], [0.55, 1.62], [0.55, 1.82], [0, 1.82]]; g.use(m); for (let k = 0; k + 1 < P.length; k++) { const [a, b] = P[k]!, [c, d] = P[k + 1]!; if (k === 3) g.use(PLAY[i % 3]!); g.quad([x + 0.33, y + b, z - a], [x - 0.33, y + b, z - a], [x - 0.33, y + d, z - c], [x + 0.33, y + d, z - c]); g.use(m); } for (const s of [-1, 1]) for (const [a, b, c, d] of [[0, 0, 0.8, 0.9], [0, 0.9, 0.42, 1.82]] as const) { const v: [V3, V3, V3, V3] = [[x + s * 0.335, y + b, z - a], [x + s * 0.335, y + b, z - c], [x + s * 0.335, y + d, z - c], [x + s * 0.335, y + d, z - a]]; g.quad2(...v); } }
  // leaves along the trusses, globes between them
  for (let x = C.x0 + 4.2; x < IX - 1; x += 4.6) swag(f.fine, x, C.eave - 0.24, R.z0 + 0.3, R.z1 - 0.3, x);
  for (let x = C.x0 + 6.5; x < IX - 2; x += 4.6) for (const z of [-7.8, -3.9, 0.2, 4.1]) { const y = 2.75 + 0.35 * dice(x + z); f.pole(IN.black, [x, y, z], [x, roof(z) - 0.4, z], 0.005); f.fine.use(GLOBE).ellipsoid([x, f.y + y, z], [0.14, 0.14, 0.14], 10, 7); }
  return seats;
}
/** A chair with its back to the east: a round-cornered seat on four splayed legs, of which those behind carry a curved back; from afar only boards. */
function chair(hi: boolean): Geo {
  const g = new Geo().use(IN.black); if (!hi) { g.box(0, 0.45, 0, 0.4, 0.03, 0.4); g.box(0.19, 0.74, 0, 0.03, 0.18, 0.36); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * 0.17, a > 0 ? 0.33 : 0.22, b * 0.17, 0.028, a > 0 ? 0.66 : 0.44, 0.028, 'yY'); return g; }
  const ring: number[] = [], n = 16; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + 0.196, c = Math.cos(a), s = Math.sin(a), q = 0.208 / (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** 0.25; ring.push(c * q, s * q); }
  g.cap(ring, 0.462); g.cap(ring, 0.44, false); for (let i = 0; i < n; i++) { const j = (i + 1) % n, [a, b, c, d] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!]; g.quad([c, 0.44, d], [a, 0.44, b], [a, 0.462, b], [c, 0.462, d]); }
  for (const s of [-1, 1]) { g.tube([[-0.205, 0, s * 0.205], [-0.15, 0.445, s * 0.16]], 0.013, 6, false); g.tube([[0.225, 0, s * 0.2], [0.172, 0.45, s * 0.172], [0.186, 0.6, s * 0.15], [0.2, 0.76, s * 0.125]], 0.013, 6, false); }
  const at = (k: number, r: number, top: boolean): V3 => { const a = -0.98 + (k / 8) * 1.96, e = Math.abs(k / 4 - 1) ** 3; return [0.015 + r * Math.cos(a) + (top ? 0.018 : 0), top ? 0.835 - 0.05 * e : 0.655 + 0.035 * e, r * Math.sin(a)]; }, O = 0.222, I = 0.206;
  g.quad(at(0, O, false), at(0, I, false), at(0, I, true), at(0, O, true)); g.quad(at(8, I, false), at(8, O, false), at(8, O, true), at(8, I, true));
  for (let k = 0; k < 8; k++) { g.quad(at(k + 1, O, false), at(k, O, false), at(k, O, true), at(k + 1, O, true)); g.quad(at(k, I, false), at(k + 1, I, false), at(k + 1, I, true), at(k, I, true)); g.quad(at(k, O, true), at(k, I, true), at(k + 1, I, true), at(k + 1, O, true)); g.quad(at(k + 1, O, false), at(k + 1, I, false), at(k, I, false), at(k, O, false)); }
  return g.smooth(44);
}

export function club(g: Geo, glass: Geo | null, hi: boolean, pieces?: Piece[]): void {
  shed(g, glass, hi); if (hi) trusses(g); const R = ROOM, f = new Fit(hi ? g : new Geo(), R.x0, R.z0, R.x1, R.z1, F), seats = furnish(f); if (!pieces) return; const x = (R.x0 + R.x1) / 2, z = (R.z0 + R.z1) / 2, p = new Geo(); p.append(f.fine, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, 0, -z, 1]); pieces.push({ id: 'st-room-club', lods: [p], maxDist: 60, at: [[x, 0, z, 0]] }, { id: 'st-chair', lods: [chair(true), chair(false)], lodDist: [11], maxDist: 55, at: seats });
}
export const clubLights = (): PropLight[] => [-125, -118.5, -112, -105.5].flatMap((x) => [-5.5, 2].map((z): PropLight => ({ pos: [x, 3.3, z], color: [1, 0.82, 0.6], intensity: 95, range: 11 }))).concat([{ pos: [-98, 3.2, -1.8], color: [1, 0.86, 0.66], intensity: 24, range: 9 }]);
