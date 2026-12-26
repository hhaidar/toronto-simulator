/**
 * The Pint at Front and John Street from inside and on its terrace, in the measure of its plan (shared/eateries.ts): glass wall towards the terrace, black panelled bar with stools, tables along the glass, coffered
 * ceiling, screens with games on them, corner with machines; outside the tables, closed umbrellas and the fence of frosted glass. Materials after pictures of the place, the lay-out is only roughly known.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { PINT, type Tab } from '../../shared/eateries.ts';
import { chamber, cooler, counter, dining, EH, panels, shelves, wallOf, within } from './eatery-house.ts';
import type { FJ as Fj } from './front-john.ts';
import { beam, Face, lerp, rect, sheet, slab } from './kit.ts';
import { letters } from './letters.ts';
import { GL } from './mats.ts';
import { at, bottles, glazed, pendant, SF } from './storefront.ts';

type Mats = typeof Fj;
const m = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.pint.${id}`, { color, rough, noSnow: true, ...o }), lit = (id: string, color: V3, emissive: V3, emit: number): number => m(id, color, 0.4, { emissive, emit, channel: Emit.Always });
const P = {
  wood: m('panel', [0.06, 0.054, 0.05], 0.72), wall: m('wall', [0.16, 0.13, 0.12], 0.85), slate: m('slate', [0.2, 0.2, 0.21], 0.55, { tex: 'limestone' }), stone: m('stone', [0.42, 0.39, 0.35], 0.9, { tex: 'limestone' }), amber: lit('coffer', [0.3, 0.135, 0.075], [1, 0.42, 0.18], 0.11), whisky: m('whisky', [0.33, 0.15, 0.045], 0.25), gin: m('gin', [0.5, 0.56, 0.55], 0.2), shade: lit('shade', [0.92, 0.86, 0.74], [1, 0.78, 0.5], 2.4), top: m('table', [0.2, 0.12, 0.075], 0.55), leather: m('leather', [0.05, 0.045, 0.045], 0.45),
  field: lit('screen.field', [0.1, 0.3, 0.12], [0.16, 0.62, 0.22], 1.5), ice: lit('screen.ice', [0.7, 0.78, 0.85], [0.72, 0.86, 1], 1.5), court: lit('screen.court', [0.6, 0.4, 0.2], [0.95, 0.6, 0.3], 1.4), line: lit('screen.line', [0.95, 0.95, 0.95], [1, 1, 1], 2.2), bezel: m('bezel', [0.02, 0.02, 0.022], 0.35), frost: m('frost', [0.74, 0.79, 0.79], 0.35), cloth: m('cloth.black', [0.035, 0.035, 0.038], 0.92), cloth2: m('cloth.red', [0.42, 0.045, 0.04], 0.9), play: lit('play', [0.5, 0.12, 0.5], [0.95, 0.3, 0.9], 1.6), play2: lit('play.blue', [0.1, 0.3, 0.6], [0.25, 0.6, 1], 1.6),
} as const;
const Y = PINT.floor, W = 24, CEIL = 3.65, TOP = 7.55, D = PINT.room[2], DOOR = [0.85, 2.15] as const, BAR = [7.4, 15.4] as const;

/** Glass wall, walls, floor and ceiling. */
export function pubShell(g: Geo, glass: Geo | null, hi: boolean, clear: number, F: Mats): void {
  const f = wallOf(PINT); g.use(GL.dim); sheet(g, f, rect(0, CEIL, W, TOP)); g.use(F.shade); { const b = Face.from(0, -3.9, W, -3.9); sheet(g, b, rect(0, CEIL, W, 11.5)); g.cap([0, -3.9, 0, 0, W, 0, W, -3.9], CEIL + 0.02); }
  if (!glass) { g.use(GL.lobby); sheet(g, f, rect(0, Y, W, CEIL)); return; }
  g.use(F.frame); slab(g, f, 0, CEIL - 0.12, W, CEIL + 0.12, -0.2, 0.09); slab(g, f, 0, Y - 0.05, DOOR[0], Y + 0.12, -0.1, 0.06); slab(g, f, DOOR[1], Y - 0.05, W, Y + 0.12, -0.1, 0.06); for (let i = 0; i <= 15; i++) slab(g, f, (i * W) / 15 - 0.035, CEIL + 0.12, (i * W) / 15 + 0.035, TOP, 0, 0.09, 'tb'); slab(g, f, 0, 5.6, W, 5.68, 0, 0.08, 'lr');
  const cols = (w: number): number[] => { const n = Math.max(1, Math.round(w / 1.6)); return Array.from({ length: n - 1 }, (_, i) => ((i + 1) * w) / n); }; glazed(g, glass, f, 0, Y + 0.12, DOOR[0], CEIL - 0.12, { frame: F.frame, kind: clear }); glazed(g, glass, f, DOOR[1], Y + 0.12, W, CEIL - 0.12, { cols: cols(W - DOOR[1]), rows: [2.25], frame: F.frame, kind: clear }); glazed(g, glass, f, DOOR[0], 2.4, DOOR[1], CEIL - 0.12, { frame: F.frame, kind: clear });
  { const l = Face.from(DOOR[0] + 0.05, 0.02, DOOR[0] + 0.3, 1.15); glazed(g, glass, l, 0, Y + 0.02, l.len, 2.36, { frame: P.wood, kind: clear, w: 0.09 }); } // the door stands open towards the terrace
  chamber(g, 0.2, W - 0.2, D, Y, CEIL, { floor: SF.floor, side: P.wall, back: P.wall, ceil: P.amber, dado: P.wood, high: 1.1, foot: SF.dark }, -0.12); g.use(P.slate); g.cap([0.25, -3.95, 0.25, -0.2, 2.85, -0.2, 2.85, -3.95], Y + 0.006); g.cap([BAR[0] - 0.8, -11.3, BAR[0] - 0.8, -7.2, BAR[1] + 0.8, -7.2, BAR[1] + 0.8, -11.3], Y + 0.006);
  g.use(P.wood); for (let u = 0.2; u <= W - 0.1; u += 2.36) g.box(u, CEIL - 0.13, -D / 2, 0.34, 0.26, D - 0.2, 'Y'); for (let d = -0.4; d > -D; d -= 2.2) g.box(W / 2, CEIL - 0.13, d, W - 0.4, 0.26, 0.34, 'Y');
}

/** Screen on a wall or a beam with a game on it. */
function screen(g: Geo, f: Face, u: number, v: number, w: number, kind: number, d: number): void { const h = w * 0.5625; g.use(P.bezel); slab(g, f, u - w / 2 - 0.02, v - 0.02, u + w / 2 + 0.02, v + h + 0.02, d, d + 0.06); g.use(kind); sheet(g, f, rect(u - w / 2, v, u + w / 2, v + h), [], d + 0.062); g.use(P.line); for (const [a, b, c, e] of kind === P.ice ? [[0.49, 0, 0.51, 1], [0.3, 0, 0.312, 1], [0.69, 0, 0.702, 1]] : [[0.49, 0.1, 0.5, 0.9], [0.08, 0.1, 0.09, 0.9], [0.91, 0.1, 0.92, 0.9]]) slab(g, f, u + w * (a! - 0.5), v + h * b!, u + w * (c! - 0.5), v + h * e!, d + 0.062, d + 0.064, 'lrtb'); slab(g, f, u - w * 0.44, v + h * 0.86, u - w * 0.2, v + h * 0.94, d + 0.062, d + 0.065, 'lrtb'); }
/** What stands on a table: beer, a basket of wings, sauce. */
const beer = (g: Geo, t: Tab, fine: boolean, i: number): void => { const y = 0.741; if (i % 4 === 3) return; for (const [x, z] of i % 2 ? [[-0.36, 0.14], [0.3, -0.16]] : [[-0.28, -0.15], [0.38, 0.12], [0.12, 0.2]]) { g.use(SF.amber); g.cylinder([x!, y, z!], [x!, y + 0.115, z!], 0.029, 0.036, fine ? 10 : 6); g.use(EH.linen); g.cylinder([x!, y + 0.115, z!], [x!, y + 0.13, z!], 0.036, 0.037, fine ? 10 : 6, 'top'); } g.use(P.cloth2).cylinder([0, y, -0.02], [0, y + 0.15, -0.02], 0.022, 0.018, 7); g.use(SF.dark).box(0.07, y + 0.05, -0.02, 0.09, 0.1, 0.06); void t; };

export function pub(fine: boolean, F: Mats): Geo {
  const g = new Geo(), back = within(0.2, W - 0.2, D, 'b'), left = within(0.2, W - 0.2, D, 'l'), right = within(0.2, W - 0.2, D, 'r'); dining(g, PINT, { chair: 'vinyl', seat: P.leather, legs: SF.dark, top: P.top, foot: SF.cast, stool: P.leather, set: beer }, fine, (t) => !t.out);
  // the bar: panels, brass rail, taps, bottles on lit shelves, coolers
  const bar = Face.from(BAR[0], -8.1, BAR[1], -8.1), L = bar.len; counter(g, bar, 0, L, Y, 1.1, 0.75, P.wood, P.top, 0.5); g.use(F.pipe); g.cylinder(bar.p(0.1, Y + 0.2, 0.16), bar.p(L - 0.1, Y + 0.2, 0.16), 0.022, 0.022, 8); const u0 = BAR[0] - 0.2, u1 = BAR[1] - 0.2; g.use(P.wood); slab(g, back, u0, Y, u1, Y + 0.95, 0, 0.5); g.use(P.top); slab(g, back, u0, Y + 0.95, u1, Y + 0.99, 0, 0.53); shelves(g, back, u0 + 1.4, u1 - 1.4, [1.55, 1.95, 2.35], 0.26, P.top); g.use(SF.tube); if (fine) for (const v of [1.5, 1.9]) slab(g, back, u0 + 1.4, v - 0.004, u1 - 1.4, v + 0.004, 0.03, 0.05);
  const glassy = [SF.leads, SF.green, P.whisky, SF.walnut, SF.dark, P.whisky, P.gin]; [1.55, 1.95, 2.35].forEach((v, k) => at(g, ...back.p((u0 + u1) / 2, v, 0.13), 0, (q) => bottles(q, -(u1 - u0) / 2 + 1.5, (u1 - u0) / 2 - 1.5, 0, 0, 0.29, glassy, 11 + k, fine ? 0.04 : 0.06, fine))); for (const u of [u0 + 0.05, u1 - 1.3]) cooler(g, back, u, Y + 0.99, 1.25, 1.5, [SF.green, SF.amber, SF.red, SF.steel], fine, 5);
  for (const u of [2.4, 5.4]) { g.use(F.pipe); g.cylinder(bar.p(u - 0.7, Y + 1.36, -0.5), bar.p(u + 0.7, Y + 1.36, -0.5), 0.05, 0.05, 10); for (const s of [-0.5, 0.5]) g.cylinder(bar.p(u + s, Y + 1.1, -0.5), bar.p(u + s, Y + 1.36, -0.5), 0.035, 0.035, 8); for (let i = 0; i < 8; i++) { const x = u - 0.6 + i * 0.171; g.use([SF.red, SF.gold, SF.green, SF.white][i % 4]!); beam(g, bar.p(x, Y + 1.4, -0.49), bar.p(x, Y + 1.62, -0.46), 0.03, 0.022); } }
  // beam over the bar with its row of screens
  g.use(P.wood); slab(g, bar, -0.4, 2.62, L + 0.4, CEIL - 0.26, -0.5, -0.2); const S = [P.ice, P.field, P.court, P.field, P.ice]; S.forEach((k, i) => screen(g, bar, 0.8 + i * 1.6, 2.72, 1.12, k, -0.2)); screen(g, left, 6.2, 1.6, 2.1, P.field, 0.02); screen(g, right, 3.1, 1.75, 2.1, P.ice, 0.02); screen(g, back, 3.4, 1.6, 2.4, P.court, 0.02);
  for (const [u, d] of [[5.1, -5], [10.7, -5], [16.3, -5]] as const) { g.use(P.wood); g.box(u, (Y + CEIL) / 2, d, 0.46, CEIL - Y, 0.46, 'yY'); g.box(u, Y + 0.12, d, 0.54, 0.24, 0.54, 'y'); g.box(u, 2.3, d, 0.52, 0.06, 0.52); const f = Face.from(u - 0.23, d + 0.23, u + 0.23, d + 0.23); if (u === 10.7) screen(g, f, 0.23, 2.45, 0.95, P.court, 0.06); }
  g.use(P.stone); slab(g, back, 16.4, Y, 18.0, CEIL - 0.26, 0, 0.4); letters(g, back.sub(0, back.len, 0, 0.41), 'geo', 'GAME DAY', 17.2, 2.35, 0.2, { center: true, face: P.line, d: 0.004, tol: 0.03 });
  for (let i = 0; i < 6; i++) { pendant(g, 3.7 + i * 2.8, 2.35, -1.7, CEIL - 0.26, 'cone', P.shade); pendant(g, 3.7 + i * 2.8, 2.35, -5, CEIL - 0.26, 'cone', P.shade); } if (fine) panels(g, [[21.4, -4], [21.4, -8.4], [4, -9.6]], CEIL - 0.02, 0.4);
  if (fine) for (const [f, l] of [[left, [2, 3.6, 8.6, 10]], [right, [5.4, 6.6]]] as const) l.forEach((u, i) => { g.use(P.bezel); slab(g, f, u - 0.36, 1.55, u + 0.36, 2.15, 0, 0.03); g.use(i % 2 ? EH.linen : F.sett); slab(g, f, u - 0.3, 1.6, u + 0.3, 2.1, 0.03, 0.033, 'lrtb'); g.use(i % 2 ? F.ink : SF.red); slab(g, f, u - 0.17, 1.67, u + 0.13, 1.98, 0.033, 0.035, 'lrtb'); });
  // desk by the door
  g.use(P.wood); g.box(3.05, Y + 0.55, -4.15, 0.6, 1.1, 0.42); g.use(P.top); g.box(3.05, Y + 1.12, -4.15, 0.68, 0.04, 0.5);
  // machines along the south wall: pinball, two cabinets, a hoop; table football
  for (const [i, u] of [4.9, 6.1].entries()) at(g, ...right.p(u + 3, Y, 0.75), -Math.PI / 2, (q) => { q.use(P.bezel); q.box(0, 0.78, 0, 0.62, 0.28, 1.28); for (const x of [-0.26, 0.26]) for (const z of [-0.55, 0.55]) q.box(x, 0.33, z, 0.05, 0.66, 0.05); q.use(i ? P.play2 : P.play); q.box(0, 0.925, 0.02, 0.52, 0.012, 1.14); q.use(P.bezel); q.box(0, 1.35, -0.56, 0.66, 0.68, 0.18); q.use(i ? P.play : P.play2); q.box(0, 1.36, -0.465, 0.58, 0.54, 0.012); });
  at(g, 22.9, Y, -10.3, -Math.PI / 2, (q) => { q.use(P.bezel); q.box(0, 0.45, 0, 0.72, 0.9, 0.7); q.box(0, 1.45, -0.24, 0.72, 1.1, 0.2); q.box(0, 1.95, 0, 0.72, 0.22, 0.62); q.use(P.play2); q.box(0, 1.45, -0.135, 0.56, 0.5, 0.012); q.use(P.play); q.box(0, 1.95, 0.312, 0.6, 0.15, 0.012); });
  at(g, 20.7, Y, -9.4, 0, (q) => { q.use(P.top); q.box(0, 0.8, 0, 1.4, 0.24, 0.76); q.use(P.field); q.box(0, 0.922, 0, 1.2, 0.006, 0.62); for (const x of [-0.58, 0.58]) for (const z of [-0.28, 0.28]) { q.use(SF.dark); q.box(x, 0.34, z, 0.1, 0.68, 0.1); } if (fine) for (let i = 0; i < 6; i++) { q.use(F.pipe); q.cylinder([-0.5 + i * 0.2, 0.96, -0.62], [-0.5 + i * 0.2, 0.96, 0.62], 0.008, 0.008, 5); q.use(i % 2 ? SF.red : EH.china); for (const z of [-0.18, 0, 0.18]) q.box(-0.5 + i * 0.2, 0.95, z, 0.03, 0.1, 0.025); } });
  return g;
}

/** Tables, umbrellas and the fence outside. */
export function patio(fine: boolean, F: Mats): Geo {
  const g = new Geo(), y = 0.15; dining(g, PINT, { chair: 'vinyl', seat: P.leather, legs: SF.dark, top: P.top, foot: SF.cast, out: { top: SF.dark, foot: SF.iron, seat: SF.iron }, set: beer }, fine, (t) => !!t.out);
  PINT.tabs.filter((t) => t.out).forEach((t, i) => { const n = fine ? 12 : 7; g.use(SF.iron); g.cylinder([t.u, y, t.d], [t.u, y + 2.75, t.d], 0.024, 0.024, 8, false); g.cylinder([t.u, y, t.d], [t.u, y + 0.07, t.d], 0.27, 0.25, 12, 'top'); g.use((i * 5) % 3 === 1 ? P.cloth2 : P.cloth); g.lathe(t.u, t.d, [[0.05, y + 1.32], [0.125, y + 1.42], [0.105, y + 1.75], [0.12, y + 2.02], [0.075, y + 2.5], [0.015, y + 2.74]], n); });
  // frosted panes between black posts, with a way in at the north end
  const run = (u0: number, d0: number, u1: number, d1: number): void => { const l = Math.hypot(u1 - u0, d1 - d0), n = Math.max(1, Math.round(l / 1.8)), p = (t: number, v: number): V3 => [lerp(u0, u1, t), y + v, lerp(d0, d1, t)]; for (let i = 0; i <= n; i++) { g.use(SF.iron); beam(g, p(i / n, 0), p(i / n, 1.75), 0.07, 0.07); if (i === n) break; const a = i / n + 0.05 / l, b = (i + 1) / n - 0.05 / l; for (const v of [0.12, 1.68]) beam(g, p(a, v), p(b, v), 0.045, 0.045, [0, 1, 0], false); g.use(P.frost); g.quad2(p(a, 0.15), p(b, 0.15), p(b, 1.65), p(a, 1.65)); } };
  run(-8.3, 5.78, 24.9, 5.78); run(24.9, 5.78, 24.9, 0.1); run(-8.3, 5.78, -8.3, 3.8); run(-8.3, 1.5, -8.3, 0.1); void F; return g;
}
