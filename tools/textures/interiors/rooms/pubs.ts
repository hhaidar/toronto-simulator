/**
 * Bars that are known by name, built after photographs of their rooms: a large pub in an old office house on King Street West (`tavern`). Names of drinks, pictures on the screens and
 * everything on the shelves are invented.
 */
import type { Geo } from '../../../../src/core/geo.ts';
import type { LayerMeta } from '../layers.ts';
import { Room } from '../scene.ts';
import * as K from '../kit.ts';
import * as F from '../fit.ts';
import * as P from '../paint.ts';
import * as H from '../hall.ts';
import { exitSign } from '../offices.ts';
import { barFridge, barTools, hanging, pint, spirits, tapRail } from './night.ts';

type Meta = Record<string, LayerMeta>;
type M = number;
const PI = Math.PI, TAU = PI * 2, { again, lit } = H;

/** Stool with a square padded seat on four dark legs. */
function barStool(g: Geo, hide: M, wood: M, metal: M): void {
  const h = 0.72; g.use(hide); K.soft(g, 0, h + 0.045, 0, 0.4, 0.1, 0.4, 0.045, 0.016, 7); g.use(wood).box(0, h - 0.03, 0, 0.36, 0.06, 0.36);
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.rod(g, [x * 0.155, h - 0.03, z * 0.155], [x * 0.19, 0, z * 0.19], 0.019, 6); for (const z of [-1, 1]) K.rod(g, [-0.18, 0.3, z * 0.18], [0.18, 0.3, z * 0.18], 0.013, 6); g.use(metal); for (const x of [-1, 1]) K.rod(g, [x * 0.18, 0.3, -0.18], [x * 0.18, 0.3, 0.18], 0.013, 6);
}
/** Dark chair with a ladder back; one sits facing +Z. */
function chair(g: Geo, wood: M, hide: M): void {
  g.use(hide); K.soft(g, 0, 0.455, 0, 0.42, 0.06, 0.42, 0.028, 0.01, 5); g.use(wood).box(0, 0.41, 0, 0.42, 0.05, 0.42); for (const x of [-1, 1]) { K.rod(g, [x * 0.19, 0.41, 0.18], [x * 0.2, 0, 0.2], 0.018, 6); K.rod(g, [x * 0.19, 0, -0.21], [x * 0.19, 0.45, -0.19], 0.018, 6); K.rod(g, [x * 0.19, 0.45, -0.19], [x * 0.185, 0.92, -0.25], 0.018, 6); } for (let i = 0; i < 4; i++) g.box(0, 0.58 + i * 0.105, -0.208 - i * 0.013, 0.36, 0.055, 0.016);
}

/** The pub: a bar as long as the room with white tiles in riveted iron, tufted benches back to back, dark pressed tin overhead, old bricks, small warm lamps over the tables, screens over the bottles. */
export function tavern(meta: Meta): Room {
  const R = new Room(13, 4.7, 8.6, 2120, 3650, meta), W = R.w, D = R.d, Y = R.h, C = K.common(R), brass = C.brass; R.open = true;
  const oak = R.mat({ layer: 'oak_strip', c: '#6d4829', r: 0.32 }), top = R.mat({ layer: 'cherry', c: '#6e4327', r: 0.2 }), table = R.mat({ layer: 'oak_pale', c: '#7c4d2b', r: 0.28 }), dark = R.mat({ layer: 'oak_dark', c: '#2f190c', r: 0.5 }), beam = R.mat({ layer: 'wood_planks', c: '#25170d', r: 0.7 }), iron = R.mat({ c: '#1b1613', r: 0.48 }), stud = R.mat({ c: '#6d6e70', m: 1, r: 0.3 }), hide = R.mat({ layer: 'leather', c: '#3b2619', r: 0.34 }), tin = R.mat({ c: '#170f09', r: 0.62 }), old = R.mat({ layer: 'brick_buff', c: '#6a5442', r: 0.85 }), buff = R.mat({ layer: 'brick_buff', c: '#7a654e', r: 0.9 }), black = R.mat({ c: '#17171a', r: 0.55 }), crate = R.mat({ layer: 'wood_planks', c: '#6a4727', r: 0.75 });
  // penny tiles: round white ones in grey joints
  const penny = R.mat({ r: 0.18, art: P.draw(R, 256, 160, (c, w, h) => { P.tools.fill(c, '#8d8c88', w, h); c.fillStyle = '#efeee9'; const p = 9.15; for (let j = -1; j < h / (p * 0.866) + 1; j++) for (let i = -1; i < w / p + 1; i++) { c.beginPath(); c.arc((i + (j & 1) * 0.5) * p, j * p * 0.866, p * 0.45, 0, TAU); c.fill(); } }) });
  const SCREENS = [-3.95, -1.45, 1.45, 3.95], show = (['sport', 'film', 'sport', 'news'] as const).map((k) => P.screen(R, k, 320, 180)); for (const x of SCREENS) R.shows.push([6.65 + x, 3.45, D - 0.38, 1.62]);
  R.fixed(() => again(R, D, (g) => {
    g.use(oak).quad([0, 0, 0], [W, 0, 0], [W, 0, -D], [0, 0, -D]);
    // pressed tin, every plate a flat pyramid
    g.use(tin).quad([0, Y, -D], [W, Y, -D], [W, Y, 0], [0, Y, 0]); const nx = 26, nz = 17, a = W / nx, b = D / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i + 0.5) * a, z = -(j + 0.5) * b; g.bevelBox(x, Y - 0.006, z, a - 0.03, 0.022, b - 0.03, 0.01); g.bevelBox(x, Y - 0.024, z, a * 0.56, 0.022, b * 0.56, 0.01); }
    // wall behind the bar: black boards, over them old bricks; the shelves
    const z = -D + 0.02; H.boards(g, black, 0, W, 0, 2.75, z, 0.16, 0.02); g.use(old).quad([0, 2.75, z], [W, 2.75, z], [W, Y, z], [0, Y, z], [[0, 0], [W, 0], [W, Y - 2.75], [0, Y - 2.75]]); g.use(beam).box(W / 2, 2.78, z + 0.09, W, 0.16, 0.18, 'xX'); g.box(W / 2, Y - 0.12, z + 0.06, W, 0.24, 0.12, 'xX');
  }));
  // posts and beams, a pier of old brick between two stretches of the bar
  R.fixed(() => again(R, D, (g) => { g.use(beam); for (const x of [0.05, 6.5]) g.box(x, Y - 0.16, -D / 2, 0.24, 0.3, D, 'zZ'); }));
  again(R, 9, (g) => {
    g.use(beam).bevelBox(0.05, Y / 2, -3.0, 0.24, Y, 0.24, 0.012); g.use(iron).box(0.05, 0.2, -3.0, 0.3, 0.4, 0.3); g.use(buff).box(0.05, Y / 2, -D + 0.62, 0.62, Y, 1.24); for (const s of [-1, 1]) for (const zz of [-3.0]) R.at(0.05 + s * 0.121, 2.1, zz, (s * PI) / 2, () => cone(R, table));
    R.at(0.05, 2.35, -D + 1.245, 0, (q) => { q.use(iron).box(0, 0, 0.01, 0.52, 0.7, 0.02); q.use(lit(R, P.chalk(R, 'ON TAP', [['Bitter', '9'], ['Stout', '10'], ['Cider', '9'], ['Pale ale', '9'], ['Lager', '8']], 230, 310), 5)); K.card(q, 0, 0, 0.022, 0.46, 0.63); });
  });
  again(R, 9, (g) => {
    // counter: iron frame with rivets round panels of tiles, a thick board on top, a rail for the feet
    const x0 = 1.35, x1 = 11.95, L = x1 - x0, zf = -6.02; R.at((x0 + x1) / 2, 0, zf, 0, (q) => {
      q.use(black).box(0, 0.52, -0.28, L, 1.0, 0.5); const n = 8, w = L / n; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w; q.use(penny).quad([x - w / 2 + 0.05, 0.22, 0.012], [x + w / 2 - 0.05, 0.22, 0.012], [x + w / 2 - 0.05, 0.92, 0.012], [x - w / 2 + 0.05, 0.92, 0.012], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
      q.use(iron); for (let i = 0; i <= n; i++) q.box(-L / 2 + i * w, 0.52, 0.012, 0.11, 1.0, 0.045); q.box(0, 0.12, 0.014, L, 0.2, 0.05); q.box(0, 0.98, 0.014, L, 0.12, 0.05); q.use(stud); for (let i = 0; i <= n; i++) for (const y of [0.32, 0.5, 0.68, 0.86]) q.ellipsoid([-L / 2 + i * w, y, 0.036], [0.014, 0.014, 0.008], 7, 4); for (let i = 0; i < 44; i++) q.ellipsoid([-L / 2 + ((i + 0.5) * L) / 44, 0.98, 0.04], [0.012, 0.012, 0.008], 6, 4);
      q.use(top).bevelBox(0, 1.09, -0.2, L + 0.12, 0.085, 0.86, 0.014); q.use(brass); K.rod(q, [-L / 2, 0.2, 0.2], [L / 2, 0.2, 0.2], 0.022, 10); for (let i = 0; i <= n; i++) K.rod(q, [-L / 2 + i * w, 0.2, 0.03], [-L / 2 + i * w, 0.2, 0.2], 0.012, 7);
      const y = 1.135; R.at(-2.9, y, -0.22, 0, () => tapRail(R, 12)); R.at(2.3, y, -0.22, 0, () => tapRail(R, 10)); R.at(-0.3, y, -0.42, PI + 0.2, () => F.till(R, P.screen(R, 'dash', 160, 110))); barTools(R, 0.55, y, -0.42);
      for (const [x, c, f] of [[-4.75, '#d98a2a', 0.9], [-4.2, '#2a1408', 0.6], [-1.55, '#b8501c', 0.85], [-0.95, '#e8b84a', 0.35], [0.95, '#2a1408', 0.95], [1.35, '#d98a2a', 0.7], [3.5, '#e8b84a', 0.9], [4.1, '#b8501c', 0.5], [4.7, '#d98a2a', 0.95]] as const) pint(R, x, y, 0.06, c, f);
      for (const x of [-4.45, -1.2, 1.15, 3.8]) caddy(R, crate, x, y, 0.0); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) K.tumbler(q, C.glass, 3.4 + i * 0.085, y, -0.5 + j * 0.09);
    });
    for (let i = 0; i < 15; i++) R.at(x0 + 0.35 + i * 0.71, 0, -5.4, R.rand(-0.12, 0.12), (q) => barStool(q, hide, dark, stud));
    // back bar: fridges, a board with bottles, two shelves of bottles over it, wine lying in a rack in the middle
    R.at((x0 + x1) / 2, 0, -D + 0.04, 0, (q) => {
      for (let i = 0; i < 12; i++) barFridge(R, -L / 2 + (i + 0.5) * (L / 12), L / 12 - 0.03, 0.9, 0.52, 3000, 55); q.use(top).bevelBox(0, 0.94, 0.28, L + 0.06, 0.06, 0.6, 0.01); spirits(R, -L / 2 + 0.1, -0.8, 0.972, 0.2, 0.36, { rows: 2 }); spirits(R, 0.8, L / 2 - 0.1, 0.972, 0.2, 0.36, { rows: 2 });
      for (const [a, b] of [[-L / 2 + 0.05, -0.72], [0.72, L / 2 - 0.05]] as const) for (const yy of [1.46, 1.94]) { q.use(top).bevelBox((a + b) / 2, yy, 0.17, b - a, 0.035, 0.3, 0.006); q.use(iron); for (let i = 0; i <= 4; i++) q.box(a + ((b - a) * i) / 4, yy - 0.1, 0.1, 0.022, 0.18, 0.2); spirits(R, a + 0.05, b - 0.05, yy + 0.02, 0.2, 0.4, { full: 0.93 }); K.led(R, [a, yy - 0.024, 0.3], [b, yy - 0.024, 0.3], { w: 0.014, lm: 170, k: 2250, n: [0, -1, 0] }); }
      q.use(beam); for (const s of [-0.66, 0.66]) q.box(s, 1.86, 0.16, 0.05, 1.8, 0.3); for (let j = 0; j < 9; j++) { q.use(beam).box(0, 1.0 + j * 0.2, 0.16, 1.28, 0.02, 0.28); if (j < 8) for (let i = 0; i < 11; i++) if (R.r() < 0.86) { const x = -0.56 + i * 0.112, y = 1.055 + j * 0.2; q.use(R.mat({ c: R.pick(['#16241a', '#1d1412', '#23301c', '#2b1a12']), r: 0.12 })).cylinder([x, y, 0.02], [x, y, 0.3], 0.038, 0.038, 10); q.use(R.mat({ c: R.pick(['#7a1f22', '#c9a24f', '#20242c', '#5a1a30']), r: 0.4 })).cylinder([x, y, 0.3], [x, y, 0.36], 0.015, 0.015, 8); } }
      hanging(R, -4.9, -2.4, 2.42, 0.24, 14); hanging(R, 2.4, 4.9, 2.42, 0.24, 14);
      // cones of light on the bricks between the screens
      for (const x of [-5.05, -2.7, 0, 2.7, 5.05]) R.at(x, 3.5, 0.02, 0, () => cone(R, table));
      // screens, tipped towards the room
      for (let i = 0; i < 4; i++) R.tilt(SCREENS[i]!, 3.45, 0.34, 0, 0.14, 0, () => F.tv(R, show[i]!, 1.62, { nits: 15 }));
    });
  });
  // benches back to back, tables on both sides of them; globes in bunches over the tables
  const bench = (x: number, w: number): void => {
    R.at(x, 0, -3.0, 0, (q) => { q.use(dark).box(0, 0.56, 0, w, 1.12, 0.12); q.use(iron).bevelBox(0, 1.14, 0, w + 0.06, 0.05, 0.2, 0.006); for (const s of [-1, 1]) q.box(s * (w / 2), 0.57, 0, 0.05, 1.14, 0.18); q.use(stud); for (let i = 0; i < Math.round(w / 0.3); i++) for (const s of [-1, 1]) q.ellipsoid([-w / 2 + 0.15 + i * 0.3, 1.14, s * 0.1], [0.011, 0.011, 0.006], 6, 4); for (const s of [0, PI]) R.at(0, 0, 0, s, (p) => R.at(0, 0, 0.36, 0, () => tufted(p, hide, dark, w - 0.08))); });
    for (const s of [-1, 1]) for (const k of [-0.25, 0.25]) R.at(x + k * w, 0, -3.0 + s * 1.05, 0, (q) => { oakTable(q, table, iron, 1.25, 0.72); caddy(R, crate, 0.05, 0.765, s * 0.05); if (R.r() < 0.75) pint(R, -0.38, 0.765, s * 0.18, R.pick(['#d98a2a', '#2a1408', '#e8b84a', '#b8501c']), R.rand(0.3, 0.95)); if (R.r() < 0.75) { K.plate(q, C.porcelain, 0.38, 0.765, -s * 0.12, 0.14); q.use(R.mat({ c: '#c08a3e', r: 0.8 })); for (let i = 0; i < 9; i++) R.at(0.38 + R.rand(-0.07, 0.07), 0.785 + i * 0.003, -s * 0.12 + R.rand(-0.06, 0.06), R.rand(0, 3), (e) => e.box(0, 0, 0, 0.07, 0.012, 0.012)); } });
  };
  // over every table a small lamp of dark metal, brass inside, low enough to light the board and little else
  const lamp = (x: number, z: number): void => K.pendant(R, x, 1.94, z, { r: 0.15, h: 0.17, k: 2150, lm: 210, outer: iron, inner: brass, shape: 'bell' });
  again(R, 5, () => { bench(3.05, 4.6); bench(9.95, 4.6); for (const x of [1.9, 4.2, 8.8, 11.1]) for (const z of [-1.95, -4.05]) lamp(x, z); });
  R.front(() => again(R, 4, (g) => {
    for (const x of [1.9, 4.2, 8.8, 11.1]) for (const k of [-0.3, 0.3]) R.at(x + k, 0, -1.28, PI + R.rand(-0.15, 0.15), () => chair(g === R.g ? g : R.g, dark, hide));
    R.at(6.55, 0, -2.35, 0, (q) => { q.use(dark).box(0, 0.55, 0, 0.62, 1.1, 0.42); q.use(top).bevelBox(0, 1.12, 0.02, 0.7, 0.05, 0.5, 0.01); K.papers(R, -0.1, 1.146, 0, 3); q.use(brass); R.at(0.22, 1.145, -0.06, 0, () => K.deskLamp(R, { m: brass, lm: 160, k: 2600 })); });
  }));
  // small lamps in the tin, loudspeakers, a way out
  R.fixed(() => again(R, 9, () => { for (const x of [1.1, 3.3, 5.4, 7.7, 9.8, 11.9]) for (const z of [-0.8, -2.6, -4.75, -6.45]) K.downlight(R, x, z, { lm: z < -6 ? 230 : 120, k: 2300, r: 0.03, beam: [14, 32], trim: C.steel }); for (const [x, z] of [[2.2, -5.2], [8.7, -5.2]] as const) { R.g.use(black).cylinder([x, Y - 0.05, z], [x, Y, z], 0.13, 0.13, 20, 'bottom'); } exitSign(R, 6.5, -0.5 - 6.4, 3.9); }));
  for (const [x, z, y] of [[2.0, 1.95 + 0.73, 0], [4.35, 2.62, 0], [8.7, 2.62, 0], [11.2, 2.62, 0]] as const) R.spot('table', x, z, y); R.spot('table', 1.6, 1.28, PI); R.spot('table', 4.5, 1.28, PI); R.spot('table', 11.4, 1.28, PI); for (const x of [1.7, 2.3, 4.4, 9.1, 10.8, 11.4]) R.spot('table', x, 3.36, PI);
  for (const i of [1, 2, 4, 7, 8, 10, 12, 13]) R.spot('stool', 1.35 + 0.35 + i * 0.71, 5.4, PI); R.spot('counter', 3.4, 6.95, 0, { staff: true }); R.spot('counter', 8.6, 6.95, 0.1, { staff: true }); R.spot('drink', 7.1, 4.6, 0.4); R.spot('talk', 6.2, 4.75, PI / 2); R.spot('talk', 6.95, 5.0, -PI / 2);
  R.walk([[6.55, 0, 0.25], [7.3, 0, 1.6], [7.3, 0, 3.6], [6.6, 0, 4.4], [6.2, 0, 4.55, 1.2, 12, 0], [5.0, 0, 4.65], [-99, 0, 4.65]]); R.walk([[99, 0, 4.7], [7.2, 0, 4.6], [5.85, 0, 3.4], [5.85, 0, 1.6], [6.55, 0, 0.25]]); R.walk([[1.0, 0, 7.0], [0.75, 0, 5.4], [0.75, 0, 4.7], [5.9, 0, 4.6], [5.8, 0, 2.2, 1.1, 8, 1], [5.9, 0, 4.6], [0.75, 0, 4.7], [0.75, 0, 5.4], [1.0, 0, 7.0]], { staff: true });
  R.ambient = [0.0026, 0.0018, 0.0012]; R.ev = -1.85; R.mirror = false; R.way = 6.55; return R;
}
/** Long slender cone of turned wood on the wall that glows down the bricks and up to the ceiling. */
function cone(R: Room, wood: M): void { const g = R.g; g.use(wood); K.turn(g, 0, -0.26, 0.075, [[0.052, 0], [0.047, 0.12], [0.032, 0.34], [0.017, 0.52]], 18); g.box(0, -0.06, 0.025, 0.03, 0.05, 0.05); for (const [y, r, d, lm] of [[-0.262, 0.044, -1, 90], [0.263, 0.015, 1, 34]] as const) { g.use(R.mat({ c: '#000000', glow: R.lumens(lm, Math.PI * r * r, 2200, [26, 58]), beam: [26, 58], lamp: true })); g.disc([0, y, 0.075], [0, d, 0], r, 14); } }
/** Wooden box with two sauce bottles and napkins. */
function caddy(R: Room, m: M, x: number, y: number, z: number): void { R.at(x, y, z, R.rand(-0.3, 0.3), (g) => { g.use(m); g.box(0, 0.01, 0, 0.24, 0.02, 0.12); for (const s of [-1, 1]) { g.box(0, 0.05, s * 0.055, 0.24, 0.1, 0.012); g.box(s * 0.114, 0.05, 0, 0.012, 0.1, 0.1); } for (const [q, c] of [[-0.07, '#8e1b14'], [-0.02, '#c98a1c'], [0.03, '#2a1a12']] as const) { g.use(R.mat({ c, r: 0.25 })); K.turn(g, q, 0.02, 0, [[0.022, 0], [0.024, 0.09], [0.011, 0.125], [0.011, 0.15], [0, 0.155]], 10); } g.use(R.mat({ c: '#e9e6de', r: 0.9 })).box(0.08, 0.085, 0, 0.05, 0.13, 0.08); }); }
/** Oak board on an iron foot. */
function oakTable(g: Geo, board: M, foot: M, w: number, d: number): void { g.use(board).bevelBox(0, 0.74, 0, w, 0.045, d, 0.006); g.use(foot); for (const s of [-1, 1]) { g.box(s * (w / 2 - 0.22), 0.36, 0, 0.06, 0.7, 0.06); g.box(s * (w / 2 - 0.22), 0.015, 0, 0.07, 0.03, d - 0.12); } }
/** Bench whose back is quilted with buttons; its back to z = -0.28. */
function tufted(g: Geo, hide: M, foot: M, w: number): void {
  g.use(foot).box(0, 0.14, 0, w, 0.28, 0.44); g.use(hide); const n = Math.max(1, Math.round(w / 0.78)), s = w / n; for (let i = 0; i < n; i++) K.soft(g, -w / 2 + s * (i + 0.5), 0.38, 0.02, s - 0.006, 0.17, 0.54, 0.045, 0.018, 7);
  const m = Math.round(w / 0.19), a = w / m, rows = 3, h = 0.6 / rows; for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) K.soft(g, -w / 2 + a * (i + 0.5), 0.5 + h * (j + 0.5), -0.2, a, h, 0.13, 0.04, 0.012, 5);
}

export const ROOMS: Record<string, (meta: Meta) => Room> = { tavern };
