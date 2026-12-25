/**
 * The bar Dundas Video as visitors photographed it while it was open: a narrow deep room, dark blue walls, black ceiling with a silver duct, a long black bar on the right under a wheel of
 * candles, old tube televisions with grey controllers on the left wall, high tables, sofas before a projection screen, a low stage and a wall of video tapes in red and green light. Titles,
 * covers and pictures on the screens are our own patterns.
 */
import type { V3 } from '../../../../src/core/geo.ts';
import type { LayerMeta } from '../layers.ts';
import { Room } from '../scene.ts';
import * as K from '../kit.ts';
import * as F from '../fit.ts';
import * as P from '../paint.ts';
import { lit } from './daily.ts';
import { barTools, spirits, strip } from './night.ts';
import { arcade } from './stages.ts';

type Meta = Record<string, LayerMeta>; const { PI } = Math, TAU = PI * 2, T = P.tools;
type Rgb = [number, number, number];
const MAGENTA: Rgb = [1, 0.03, 0.34], CRIMSON: Rgb = [1, 0.02, 0.06], VIOLET: Rgb = [0.3, 0.05, 1], BLUE: Rgb = [0.05, 0.13, 1], GREEN: Rgb = [0.03, 1, 0.3];
const TITLES = ['MOONRISE', 'NIGHT BUS', 'LAKE 9', 'THE DOOR', 'ORBIT', 'SNOWFALL', 'TURBO', 'ECHO', 'RED ROAD', 'HOTEL X', 'STATIC', 'VOLTAGE', 'THE FOG', 'PARADE', 'DELTA', 'SUNSET', 'CARBON', 'MIRAGE', 'JUNCTION', 'WOLVES'];

/** What an old game shows: blocks on black, or a track towards the horizon. */
const game = (R: Room, k: number) => P.draw(R, 160, 120, (c, w, h) => {
  T.fill(c, ['#04040c', '#0b1c46', '#06180c'][k % 3]!, w, h); const col = ['#5af2ff', '#ff5ad0', '#ffe45a', '#6aff8a', '#ffffff'];
  if (k % 3 === 1) { c.fillStyle = '#3aa04a'; c.fillRect(0, h * 0.5, w, h * 0.5); c.fillStyle = '#585c66'; c.beginPath(); c.moveTo(w * 0.44, h * 0.5); c.lineTo(w * 0.56, h * 0.5); c.lineTo(w * 0.95, h); c.lineTo(w * 0.05, h); c.fill(); c.fillStyle = '#e03048'; c.fillRect(w * 0.42, h * 0.76, 26, 13); c.fillStyle = '#e8d8a0'; c.fillRect(w * 0.7, h * 0.18, 18, 18); }
  else for (let i = 0; i < 9; i++) { c.fillStyle = col[(i + k) % 5]!; const y = 12 + i * 11; for (let j = 0; j < 7; j++) if (R.r() < 0.62) c.fillRect(8 + j * 21, y, 17, 5); }
  c.fillStyle = '#ffffff'; c.fillRect(6, 4, 30, 4); c.fillRect(w - 36, 4, 30, 4);
});
/** Television with a tube, about half a metre wide, looks to +z. */
function tube(R: Room, k: number, w = 0.5): void {
  const g = R.g, h = w * 0.82, box = R.mat({ c: '#1b1b1e', r: 0.55 }); g.use(box).bevelBox(0, h / 2, -0.02, w, h, 0.1, 0.02); g.bevelBox(0, h / 2, -0.2, w * 0.78, h * 0.78, 0.3, 0.04); g.use(R.mat({ c: '#0c0c0e', r: 0.3 })).box(0, h * 0.56, 0.031, w * 0.86, h * 0.74, 0.004); const e = lit(R, game(R, k), 230);
  g.use(e).surface(8, 6, (u, v) => [(u - 0.5) * w * 0.78, h * 0.56 + (v - 0.5) * h * 0.66, 0.036 + 0.014 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)] as V3); g.use(R.mat({ c: '#6a6c70', r: 0.4 })); for (let i = 0; i < 4; i++) g.box(w * 0.2 + i * 0.035, h * 0.09, 0.034, 0.018, 0.01, 0.006);
}
/** Grey controller with a cable that hangs down. */
function pad(R: Room, x: number, y: number, z: number, yaw: number): void {
  R.at(x, y, z, yaw, (q) => { const grey = R.mat({ c: '#8d8f94', r: 0.45 }); q.use(grey).bevelBox(0, 0.022, 0, 0.15, 0.03, 0.06, 0.012); for (const s of [-0.055, 0, 0.055]) q.ellipsoid([s, 0.018, 0.045], [0.018, 0.015, 0.045], 10, 6); q.use(R.mat({ c: '#c8322a', r: 0.4 })).ellipsoid([0, 0.04, 0], [0.007, 0.004, 0.007], 8, 4); q.use(R.mat({ c: '#e0b12a', r: 0.4 })); for (const a of [0.045, 0.058]) q.ellipsoid([a, 0.039, -0.006], [0.006, 0.004, 0.006], 8, 4); q.use(R.mat({ c: '#1c1c1e', r: 0.6 })); K.bent(q, [[0, 0.02, -0.03], [0.02, 0.012, -0.09], [-0.03, 0.01, -0.14]], 0.003, 5, 4); });
}
/** Stool of pressed steel. */
const steelStool = (R: Room, x: number, z: number, h = 0.75): void => { const s = R.mat({ c: '#55585e', m: 1, r: 0.36 }); R.at(x, 0, z, R.rand(-0.5, 0.5), (q) => K.stool(q, s, s, { h, r: 0.155 })); };
const can = (R: Room, x: number, y: number, z: number): void => { const g = R.g; g.use(R.mat({ c: R.pick(['#c9ccd0', '#c23a4a', '#2a6fd0', '#d9902b', '#e6e2d8']), m: 0.4, r: 0.35 })).cylinder([x, y, z], [x, y + 0.15, z], 0.033, 0.033, 14); g.use(R.mat({ c: '#c9ccd0', m: 1, r: 0.3 })).cylinder([x, y + 0.15, z], [x, y + 0.157, z], 0.033, 0.027, 14); };

export function videobar(meta: Meta): Room {
  const R = new Room(7.05, 3.3, 11.6, 831, 3300, meta), W = R.w, H = R.h, D = R.d, g = R.g, C = K.common(R); R.mirror = false; R.way = 1.85; R.ev = -3.4; R.ambient = [0.006, 0.006, 0.012];
  const navy = R.mat({ c: '#1d2950', r: 0.75 }), black = R.mat({ c: '#101013', r: 0.5 }), gloss = R.mat({ layer: 'oak_dark', c: '#1a1412', r: 0.14 }), wood = R.mat({ layer: 'wood_planks', c: '#3a241a', r: 0.7 }), floor = R.mat({ layer: 'oak_dark', c: '#4a3024', r: 0.32 }), steel = R.mat({ c: '#a8abb0', m: 1, r: 0.32 }), white = R.mat({ c: '#d8d8d6', r: 0.5 }), hide = R.mat({ layer: 'leather', c: '#1c191a', r: 0.36 }), velvet = R.mat({ layer: 'velvet', c: '#8a1220', r: 0.85 }), gold = R.mat({ c: '#a8843c', m: 1, r: 0.35 });
  R.shell({ floor, ceil: R.mat({ c: '#070608', r: 0.95 }), left: navy, right: navy, back: navy });
  // way in: the wall beside the recess of the door; window board; red curtains drawn to the sides
  R.front(() => { g.use(black).box(2.66, H / 2, -0.47, 0.09, H, 0.94); g.box(0.66, H / 2, -0.94, 1.32, H, 0.06); g.use(wood).bevelBox(4.85, 0.545, -0.17, 4.3, 0.045, 0.32, 0.006); g.use(black).box(4.85, 0.26, -0.05, 4.3, 0.52, 0.08);
  R.at(0, 0, -0.24, 0, (q) => { for (const [a, b] of [[2.76, 3.12], [4.58, 5.2], [6.56, 6.95]] as const) K.curtain(q, velvet, a, b, 0.58, 2.5); q.use(gold); K.rod(q, [2.7, 2.53, 0], [6.98, 2.53, 0], 0.014, 8); }); R.at(4.2, 0.57, -0.17, 0, () => K.potted(R, 'palm', 0.72, { r: 0.1, ph: 0.18, pot: R.mat({ c: '#1f4f8a', r: 0.4 }) })); });

  // left wall: a ledge with three old televisions in dark alcoves, controllers, pictures, lamps with candles
  R.fixed(() => R.at(0.03, 0, -4.6, PI / 2, (q) => {
    q.use(black).box(0, 0.98, 0.2, 5.4, 0.05, 0.4); for (const s of [-2.6, -0.87, 0.87, 2.6]) q.box(s, 0.48, 0.14, 0.05, 0.96, 0.26); q.use(R.mat({ c: '#0a0b10', r: 0.8 })); for (const s of [-1.8, 0, 1.8]) q.box(s, 1.36, 0.01, 0.82, 0.66, 0.02);
    [-1.8, 0, 1.8].forEach((s, i) => { R.at(s, 1.1, 0.24, 0, () => tube(R, i, 0.56)); for (const e of [-0.32, 0.3]) pad(R, s + e, 1.005, 0.31, R.rand(-0.5, 0.5)); });
    ([[-2.4, 2.0, 0.34, 0.44, 'type'], [-1.75, 2.2, 0.5, 0.62, 'suns'], [-1.1, 1.95, 0.32, 0.4, 'city'], [-0.5, 2.3, 0.36, 0.46, 'lines'], [0.1, 2.12, 0.46, 0.6, 'blocks'], [1.25, 2.25, 0.4, 0.52, 'strokes'], [1.8, 1.98, 0.3, 0.38, 'hills'], [2.35, 2.2, 0.42, 0.56, 'ink']] as [number, number, number, number, P.ArtKind][]).forEach(([s, y, w, h, k], i) => R.at(s, y, 0.015, 0, () => K.frame(R, P.art(R, k, 200, 260, ['#c8443c', '#e0a23a', '#2f5d82', '#d8d0c0', '#171a26', '#7a3a6a']), w, h, { frame: i % 2 ? gold : black })));
    for (const s of [-0.86, 0.72]) R.at(s, 2.02, 0, 0, () => K.sconce(R, { kind: 'globe', metal: gold, k: 2300, lm: 130 })); strip(R, [-2.7, 0.94, 0.38], [2.7, 0.94, 0.38], [0, -1, 0.2], 0.02, BLUE, 5);
  }));
  for (const z of [-3.0, -4.35, -4.95, -6.2]) steelStool(R, 0.78, z, 0.62);

  // right: the bar, black and long, turned towards the window at its near end; post and beam over it
  const bx = 4.62, z0 = -2.15, z1 = -7.4, zm = (z0 + z1) / 2, len = z0 - z1; g.use(black).box(bx + 0.2, 0.52, zm, 0.34, 1.04, len); g.box(bx + 0.72, 0.52, z0 - 0.15, 0.9, 1.04, 0.3); g.use(wood); for (let i = 0; i < 7; i++) g.box(bx + 0.022, 0.52, z0 - 0.4 - i * 0.74, 0.016, 0.8, 0.6); g.use(gloss).bevelBox(bx + 0.2, 1.075, zm, 0.66, 0.07, len + 0.1, 0.012); g.bevelBox(bx + 0.82, 1.075, z0 - 0.12, 0.72, 0.07, 0.5, 0.012); g.use(steel); K.rod(g, [bx - 0.12, 0.2, z0], [bx - 0.12, 0.2, z1], 0.02, 8); strip(R, [bx - 0.08, 1.03, z0], [bx - 0.08, 1.03, z1], [-0.3, -1, 0], 0.018, MAGENTA, 6);
  g.use(wood).bevelBox(bx + 0.12, H / 2, -7.1, 0.24, H, 0.24, 0.012); g.bevelBox(bx + 0.12, H - 0.2, -5.8, 0.26, 0.3, 11.4, 0.012); K.duct(R, 5.5, 2.86, -0.42, -10.2, 0.17, steel); g.use(black).cylinder([5.5, 2.86, -0.4], [5.5, 2.86, -0.425], 0.15, 0.15, 26, true); g.use(steel); for (const z of [-2.4, -4.9, -7.6]) g.box(5.5, 2.68, z, 0.3, 0.08, 0.42);
  for (let i = 0; i < 7; i++) steelStool(R, bx - 0.36, z0 - 0.45 - i * 0.74); for (const [z, k] of [[-2.7, 0], [-3.5, 1], [-5.6, 0], [-6.5, 1]] as const) k ? can(R, bx + 0.05, 1.11, z) : K.tumbler(g, C.glass, bx + 0.05, 1.11, z); R.at(bx + 0.28, 1.11, -4.6, -PI / 2, () => barTools(R, 0, 0, 0));
  // behind it: white shelves with bottles in blue and violet light, a board in a white frame, a dark cupboard with glasses, masks, the wheel of candles
  R.fixed(() => { R.at(W - 0.02, 0, -3.2, -PI / 2, (q) => {
    q.use(R.mat({ c: '#22409a', r: 0.6 })).box(0, 1.62, 0.012, 2.1, 1.44, 0.02); q.use(white); for (const s of [-1.05, 0, 1.05]) q.box(s, 1.6, 0.17, 0.035, 1.5, 0.3); for (const y of [0.98, 1.34, 1.7, 2.06]) { q.use(white).box(0, y, 0.17, 2.1, 0.025, 0.3); for (const [a, b] of [[-1.02, -0.04], [0.04, 1.02]] as const) spirits(R, a, b, y + 0.013, 0.17, 0.3, { full: 0.94, rows: 2 }); strip(R, [-1.03, y + 0.012, 0.035], [1.03, y + 0.012, 0.035], [0, 0.6, 1], 0.016, y > 1.6 ? VIOLET : BLUE, 9); } q.use(black).box(0, 0.45, 0.24, 2.3, 0.9, 0.46);
  });
  R.at(W - 0.02, 0, -5.1, -PI / 2, (q) => { q.use(white).box(0, 1.72, 0.02, 0.86, 1.16, 0.03); q.use(lit(R, P.chalk(R, 'TALL CANS', [['Lager', '7'], ['Stout', '8'], ['Cider', '8'], ['Pale ale', '8'], ['Whisky', '9'], ['Gin', '9']], 300, 420), 26)); K.card(q, 0, 1.72, 0.037, 0.76, 1.06); q.use(black).box(0, 0.45, 0.24, 1.4, 0.9, 0.46); });
  R.at(W - 0.02, 0, -6.55, -PI / 2, (q) => { q.use(wood); for (const s of [-0.72, 0, 0.72]) q.box(s, 1.55, 0.17, 0.05, 1.2, 0.32); for (const y of [0.96, 1.34, 1.74, 2.15]) { q.use(wood).box(0, y, 0.17, 1.48, 0.035, 0.32); if (y < 2) for (let i = 0; i < 12; i++) K.tumbler(q, C.glass, -0.64 + i * 0.116, y + 0.018, 0.16 + (i % 2) * 0.09); } q.use(black).box(0, 0.45, 0.24, 1.5, 0.9, 0.46); });
  R.at(W - 0.02, 2.5, -4.2, -PI / 2, (q) => { for (let i = 0; i < 11; i++) { const s = -2.4 + i * 0.44, c = R.pick(['#d8d2c4', '#b8643a', '#c8a24a', '#7a94a0', '#c0c0bc', '#8a3a3a']); R.tilt(s, R.rand(-0.04, 0.05), 0.06, 0, 0, R.rand(-0.15, 0.15), (m) => { m.use(R.mat({ c, r: 0.45 })).ellipsoid([0, 0, 0], [0.105, 0.145, 0.06], 16, 12); m.use(black); for (const e of [-0.04, 0.04]) m.ellipsoid([e, 0.03, 0.05], [0.02, 0.011, 0.014], 8, 6); m.ellipsoid([0, -0.06, 0.047], [0.034, 0.009, 0.014], 8, 5); m.ellipsoid([0, -0.012, 0.062], [0.012, 0.024, 0.012], 8, 6); }); } });
  });
  R.at(5.75, 2.18, -3.0, 0, (q) => { q.use(R.mat({ c: '#17150f', m: 0.6, r: 0.5 })); for (const y of [0, 0.07]) { const ring: V3[] = Array.from({ length: 29 }, (_, i) => [Math.cos((i / 28) * TAU) * 0.44, y, Math.sin((i / 28) * TAU) * 0.44]); K.bent(q, ring, 0.013, 6, 1); } for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.rod(q, [Math.cos(a) * 0.44, 0, Math.sin(a) * 0.44], [Math.cos(a) * 0.44, 0.07, Math.sin(a) * 0.44], 0.006, 5); } for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; K.rod(q, [Math.cos(a) * 0.44, 0.07, Math.sin(a) * 0.44], [0, H - 2.2, 0], 0.005, 5); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, x = Math.cos(a) * 0.47, z = Math.sin(a) * 0.47; q.use(R.mat({ c: '#efe6d0', r: 0.6 })).cylinder([x, 0.07, z], [x, 0.17, z], 0.012, 0.012, 8); q.use(R.mat({ c: '#000000', glow: R.lumens(75, 0.0035, 2300) })).ellipsoid([x, 0.198, z], [0.011, 0.028, 0.011], 8, 7); } });
  // flat screen hanging over the far end of the bar
  R.at(5.75, 2.36, -7.0, 0, () => F.tv(R, P.screen(R, 'film', 320, 180), 0.98, { nits: 60 })); R.shows.push([5.75, 2.36, 6.95, 0.98]); g.use(black); K.rod(g, [5.75, 2.6, -7.03], [5.75, H, -7.03], 0.014, 6);

  // the middle: high tables, two arcade games by the window
  for (const [x, z] of [[2.55, -3.1], [2.2, -5.6], [3.0, -7.3]] as const) { R.at(x, 0, z, 0, (q) => K.roundTable(q, gloss, black, { r: 0.33, h: 1.06, foot: 'disc' })); for (const a of [0.4, 2.3, 4.3]) steelStool(R, x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55); can(R, x + 0.1, 1.06, z - 0.05); if (x < 2.6) { can(R, x - 0.13, 1.06, z + 0.09); F.candle(R, x - 0.02, 1.06, z - 0.12, 22); } }
  for (const [i, z] of [[0, -0.78], [3, -1.54]] as const) R.at(W - 0.45, 0, z, -PI / 2, () => arcade(R, i, 0.4));
  R.fixed(() => ([[-8.0, 1.9, 'suns'], [-8.7, 1.8, 'type'], [-1.15, 2.45, 'lines']] as [number, number, P.ArtKind][]).forEach(([z, y, k]) => R.at(W - 0.02, y, z, -PI / 2, () => K.frame(R, P.art(R, k, 200, 260, ['#c8443c', '#e0a23a', '#2f5d82', '#d8d0c0', '#171a26', '#7a3a6a']), 0.46, 0.6, { frame: gold }))));

  // back: sofas before the projection screen, a low stage with the wall of tapes
  const back = -D + 0.02; R.at(1.55, 0, -8.7, PI, (q) => K.sofa(q, hide, black, 1.9, { seats: 2 })); R.at(1.5, 0, -10.0, 0, (q) => { K.boxTable(q, gloss, black, 1.0, 0.5, { h: 0.42 }); can(R, 0.2, 0.42, 0.05); pad(R, -0.25, 0.425, 0.05, 0.3); }); g.use(black).box(1.7, 1.78, back + 0.02, 2.62, 1.52, 0.03); g.use(lit(R, P.screen(R, 'film', 384, 216), 62)); K.card(g, 1.7, 1.78, back + 0.04, 2.48, 1.395); R.shows.push([1.7, 1.78, D - 0.06, 2.48]);
  g.use(floor).box(5.05, 0.1, -10.45, 4.0, 0.2, 2.3); g.use(black).box(5.05, 0.09, -9.29, 4.02, 0.18, 0.03); strip(R, [3.1, 0.17, -9.26], [7.0, 0.17, -9.26], [0, -0.4, 1], 0.018, CRIMSON, 6);
  const covers = F.sheet(R, P.packaging(R, 8, 5, 64, 112, P.BOLD, TITLES, { light: 0.25 }), 8, 5, 0.35), side = R.mat({ c: '#15151a', r: 0.5 }), sx = 5.15, sw = 3.3; R.at(sx, 0, back, 0, (q) => {
    q.use(black); for (const s of [-sw / 2, sw / 2]) q.box(s, 1.62, 0.13, 0.05, 2.85, 0.26); q.box(0, 1.62, 0.005, sw, 2.85, 0.01); const rows = [0.42, 0.86, 1.3, 1.74, 2.18, 2.62]; rows.forEach((y, j) => { q.use(black).box(0, y, 0.13, sw, 0.035, 0.26); let x = -sw / 2 + 0.1; while (x < sw / 2 - 0.09) { const mid = Math.abs(x) < 0.62 && (j === 1 || j === 2); if (j === 5) { q.use(R.mat({ c: R.pick(['#e4e2da', '#c8443c', '#2b2f3a', '#d8b04a', '#3a6a8a']), r: 0.4 })).box(x - 0.03, y + 0.115, 0.15, 0.026, 0.19, 0.105); x += 0.029; continue; } if (!mid && R.r() < 0.93) R.tilt(x, y + 0.018, 0.17, R.rand(-0.12, 0.12), -0.06, 0, (e) => K.carton(e, covers, side, R.int(0, 39), 0, 0, 0, 0.108, 0.192, 0.028)); x += 0.119 + R.rand(0, 0.012); } });
    strip(R, [-sw / 2 + 0.05, 2.98, 0.3], [sw / 2 - 0.05, 2.98, 0.3], [0, -1, -0.5], 0.03, GREEN, 5); for (const y of [2.15, 1.71, 0.83]) strip(R, [-sw / 2 + 0.05, y - 0.012, 0.25], [sw / 2 - 0.05, y - 0.012, 0.25], [0, -1, -0.5], 0.014, CRIMSON, 9);
    R.at(0, 1.27, 0.2, 0, () => F.tv(R, P.screen(R, 'film', 320, 180), 1.0, { nits: 70 }));
  }); R.shows.push([sx, 1.27, D - 0.26, 1.0]);
  R.at(3.28, 0.2, -11.0, 0, () => K.potted(R, 'monstera', 1.35, { r: 0.17, ph: 0.3, pot: black })); R.at(6.75, 0.2, -10.9, 0, () => K.potted(R, 'palm', 1.3, { r: 0.16, ph: 0.3, pot: black })); R.at(4.3, 0.2, -10.4, 0.5, (q) => K.tub(q, hide, black)); R.at(6.0, 0.2, -10.4, -0.5, (q) => K.tub(q, hide, black));
  // coloured light over everything
  for (const [x, a, b, c, L] of [[1.4, -7.4, -10.6, MAGENTA, 7], [3.6, -5.0, -9.8, MAGENTA, 6], [3.6, -1.2, -4.2, VIOLET, 3], [6.6, -2.4, -7.6, VIOLET, 2.5]] as [number, number, number, Rgb, number][]) { g.use(black).box(x, H - 0.03, (a + b) / 2, 0.08, 0.05, Math.abs(a - b)); strip(R, [x, H - 0.058, a], [x, H - 0.058, b], [0, -1, 0], 0.045, c, L); }
  for (const [x, z] of [[3.0, -1.5], [2.0, -4.4]] as const) K.bulb(R, x, 2.5, z, { lm: 40, k: 2100, r: 0.034 });

  // who is there
  R.spot('counter', 5.75, 3.6, -PI / 2, { staff: true }); R.spot('counter', 5.75, 6.1, -PI / 2, { staff: true }); for (const i of [0, 1, 3, 5, 6]) R.spot('stool', bx - 0.36, -z0 + 0.45 + i * 0.74, PI / 2);
  for (const [x, z] of [[2.55, 3.1], [2.2, 5.6], [3.0, 7.3]] as const) for (const a of [0.4, 2.3, 4.3]) if (!(x === 3 && a === 0.4)) R.spot('stool', x + Math.cos(a) * 0.55, z - Math.sin(a) * 0.55, Math.atan2(-Math.cos(a), -Math.sin(a)));
  for (const z of [3.0, 4.35, 4.95]) R.spot('stool', 0.78, z, -PI / 2); R.spot('sit', 1.15, 8.75, PI); R.spot('sit', 1.95, 8.75, PI); for (const z of [0.8, 1.56]) R.spot('play', W - 1.15, z, PI / 2); R.spot('sit', 4.3, 10.35, 0.5, { y: 0.2 }); R.spot('talk', 3.75, 4.3, 0.8); R.spot('talk', 4.05, 1.55, -PI / 2); R.spot('talk', 3.35, 1.6, PI / 2);
  R.walk([[1.85, 0, 0.3], [2.0, 0, 2.2], [3.72, 0, 4.4, 1.2, 14, 0], [2.0, 0, 2.2], [1.85, 0, 0.3]]);
  return R;
}
export const ROOMS: Record<string, (meta: Meta) => Room> = { videobar };
