/**
 * What makes some old houses of King Street West look like themselves, after photographs (docs/credits/places-king-west.md): the slate mansards and dark timbers of the
 * hotel at Spadina Avenue, the mansard of the Wheat Sheaf, the yellow piers of Gurney's foundry, the tiled pent roof of number 613, the
 * steel that holds up an old front at Bathurst Street, clock and banners of the house at Portland Street, painted door surrounds. Front to -Z; the origin is the
 * middle of the front on the pavement. Placed by tools/data/king-street.ts.
 */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { lamp_globe } from './street.ts';
import { arc, dormer, face, FLATROOF, GLASS, mansard, mansardOver, mat, PANES, slates, SLATES, TAU, TIMBER } from './oldroofs.ts';


const TILE = mat('tile', [0.24, 0.17, 0.2], 0.8), TILEDGE = mat('tile.edge', [0.15, 0.11, 0.13], 0.8), RENDER = mat('render', [0.8, 0.8, 0.77], 0.9, { tex: 'plaster', texSize: 2 });
const PAINT = mat('paint', [1, 1, 1], 0.6, { tint: true }), CLOTH = mat('banner', [1, 1, 1], 0.9, { tint: true, translucent: 0.3 }), FACE = mat('clock.face', [0.86, 0.82, 0.68], 0.6, { emissive: [1, 0.86, 0.6], emit: 0.5, channel: 1, noSnow: true }), RIM = mat('clock.rim', [0.16, 0.12, 0.08], 0.5, { metal: 0.6 });

/** The hotel at Spadina Avenue: a mansard with three dormers over the white house, timbers on its walls, a higher mansard over the brick house behind. */
export const kw_hotel: PropSpec = {
  lodDist: [45, 130], maxDist: 900, solid: 0,
  build(k) {
    const W = 11.7, D = 10.45, Y = 8.5, h = 4.05, lean = 1.05, s = lean / h; mansard(k, 0, 0, W, D, Y, h, lean, 11); for (const x of [-3.75, 0.05, 3.75]) dormer(k, x, Y + 0.42, -0.06, s);
    mansard(k, -1.29, D + 0.1, 9.55, 27.5, 12.6, 3.4, 1.0, 23); dormer(k, -1.29, 12.9, D - 0.02, 1.0 / 3.4);
    k.mat(TIMBER); const bands: [number, number][] = [[3.72, 0.26], [4.24, 0.1], [7.14, 0.12]], wall = (L: number, n: number, put: (u: number, y: number, w: number, hh: number) => void): void => { for (const [y, t] of bands) put(L / 2, y + t / 2, L, t); if (k.mid) for (let i = 0; i <= n; i++) for (const o of i === 0 ? [0.1] : i === n ? [-0.1] : [-0.42, 0.42]) put((i / n) * L + o, 6.1, 0.12, 4.2); };
    if (!k.mid) { k.slab(0, 3.72, 3.98, -0.02, W, 0.06, 0, 'yYxXZ').slab(0, 7.6, 8.3, -0.02, W, 0.06, 0, 'yYxXZ'); return; } wall(W, 5, (u, y, w, hh) => { k.box(u - W / 2, y, -0.02, w, hh, 0.06, 0); }); wall(D, 5, (u, y, w, hh) => { k.box(-W / 2 - 0.02, y, u, 0.06, hh, w, 0); }); k.slab(0, 0.0, 0.5, -0.02, W, 0.07, 0, 'yY');
  },
};
/** Pent roof of dark tiles on brackets between two white piers with round heads (number 613). */
export const kw_pent: PropSpec = {
  lodDist: [30, 90], maxDist: 450, solid: 0,
  build(k) {
    const W = 6.05, y0 = 6.85, y1 = 7.98, out = 0.95; k.mat(TILE); k.g.quad([W / 2 - 0.3, y0, -out], [-W / 2 + 0.3, y0, -out], [-W / 2 + 0.3, y1, 0.02], [W / 2 - 0.3, y1, 0.02]); k.mat(TILEDGE); k.g.quad([-W / 2 + 0.3, y0 - 0.02, -out], [W / 2 - 0.3, y0 - 0.02, -out], [W / 2 - 0.3, y1 - 0.12, 0], [-W / 2 + 0.3, y1 - 0.12, 0]); if (!k.mid) { for (const s of [-1, 1]) { k.mat(RENDER); face(k, s * (W / 2 - 0.2), y0 - 0.9, -0.42, 0.52, y1 - y0 + 1.65); } return; } k.box(0, y0 - 0.02, -out, W - 0.6, 0.09, 0.05, 0);
    { const n = k.pick(22, 11, 6); k.mat(TILE); for (let i = 0; i <= n; i++) { const x = -W / 2 + 0.36 + (i / n) * (W - 0.72); k.cyl([x, y0 + 0.02, -out - 0.02], [x, y1 + 0.02, 0.02], 0.055, 0.055, 6, true); } k.mat(TIMBER); for (const x of [-1.9, 0, 1.9]) k.slab(x, y0 - 0.12, y0 - 0.02, -out / 2, 0.1, out, 0).slab(x, y0 - 0.7, y0 - 0.05, -0.05, 0.1, 0.1, 0); }
    for (const s of [-1, 1]) { const x = s * (W / 2 - 0.2); k.mat(RENDER).slab(x, y0 - 0.9, y1 + 0.35, -0.2, 0.52, 0.44, 0.01); k.front(x, y1 + 0.42, -0.42, (f) => f.mat(RENDER).dot(0, 0, 0.36, 0, 18)); k.cyl([x, y1 + 0.42, -0.419], [x, y1 + 0.42, 0.02], 0.36, 0.36, 16, true); if (k.near) k.front(x, y1 + 0.42, -0.425, (f) => f.mat(TILEDGE).ring(0, 0, 0.21, 0.25, 0, 18)); }
  },
};
/** Round clock in a dark ring on the wall. */
export const kw_clock: PropSpec = {
  lodDist: [16, 50], maxDist: 160, solid: 0,
  build(k) {
    const r = 0.5; k.mat(RIM).cyl([0, 0, -0.16], [0, 0, 0.02], r + 0.07, r + 0.07, 28, true); k.front(0, 0, -0.165, (f) => { f.mat(FACE).dot(0, 0, r, 0, 28); f.mat(P.black); if (f.mid) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 3 ? 0.88 : 0.8; f.stroke([[Math.sin(a) * r * q, Math.cos(a) * r * q], [Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.95]], i % 3 ? 0.018 : 0.03, 0.002); } for (const [a, l, w] of [[(10.15 / 12) * TAU, 0.27, 0.045], [(9 / 60) * TAU, 0.4, 0.03]] as const) f.stroke([[-Math.sin(a) * 0.06, -Math.cos(a) * 0.06], [Math.sin(a) * l, Math.cos(a) * l]], w, 0.004); });
  },
};
/** Upright banner on two short arms, edge to the wall. Takes the colour of the instance. */
export const kw_banner: PropSpec = { lodDist: [20, 60], maxDist: 200, solid: 0, build(k) { k.mat(CLOTH).box(0, 0, -0.52, 0.012, 1.7, 0.78, 0); k.mat(P.black); for (const y of [-0.87, 0.87]) k.cyl([0, y, 0], [0, y, -0.95], 0.014, 0.014, 6, true); } };
/** Painted surround of a shop door with a board over it. Takes the colour of the instance. */
export const kw_portal: PropSpec = { lodDist: [20, 70], maxDist: 220, solid: 0, build(k) { k.mat(PAINT); for (const s of [-1, 1]) k.slab(s * 0.98, 0, 2.62, -0.12, 0.34, 0.3, 0.01); k.slab(0, 2.34, 2.62, -0.12, 2.3, 0.3, 0.01); } }; // the sign hangs above it

/** Outline of the Wheat Sheaf from the middle of its front on King Street, the street towards -Z. */
const SHEAF: V2[] = [[5.2, 0.03], [5.01, 28.9], [-5.7, 28.84], [-5.73, 33.37], [-10.3, 33.35], [-10.11, 1.93], [-5.22, 1.95], [-5.2, -0.03]];
/** The Wheat Sheaf Tavern: a slate roof with dormers on both streets over two storeys of brick. */
export const kw_sheaf: PropSpec = {
  lodDist: [45, 130], maxDist: 700, solid: 0,
  build(k) { const Y = 7.7, h = 3.3, lean = 0.9, s = lean / h; mansardOver(k, SHEAF, Y, h, lean, 41); for (const x of [-3.1, 0.1, 3.3]) dormer(k, x, Y + 0.3, -0.05, s); k.at(m4.trs([5.12, 0, 14.5], -Math.PI / 2), (f) => { for (const x of [-10.6, -5.3, 0, 5.3, 10.6]) dormer(f, x, Y + 0.3, -0.05, s); }); },
};

const YELLOW = mat('brick.yellow', [0.68, 0.55, 0.36], 0.9, { tex: 'brick_buff' }), PLINTH = mat('plinth', [0.6, 0.53, 0.42], 0.92, { tex: 'limestone' });
/** One bay of Gurney's foundry, 4.35 m wide: half a yellow brick pier on either side, above the windows a stepped band of the same brick. From the first floor up; the foot is a piece of its own, left out where there is a shop. */
const gurney = (H: number, floors: number[]): PropSpec => ({ lodDist: [40, 120], maxDist: 600, solid: 0, build(k) {
  const W = 4.35, w = 0.66; k.mat(YELLOW); if (!k.mid) { for (const q of [-1, 1]) face(k, q * (W / 2 - w / 4), 4.2, -0.09, w / 2, H - 4.9); face(k, 0, H - 0.75, -0.17, W, 0.87); return; }
  for (const q of [-1, 1]) k.slab(q * (W / 2 - w / 4), 4.2, H - 0.02, -0.03, w / 2, 0.12, 0); k.slab(0, H - 0.75, H + 0.12, -0.07, W, 0.2, 0); const n = k.pick(8, 4, 2); for (let i = 0; i < n; i++) k.slab(-W / 2 + ((i + 0.5) / n) * W, H - 1.05, H - 0.74, -0.04, (W / n) * 0.5, 0.13, 0);
  for (const y of floors) k.slab(0, y, y + 0.17, -0.02, W - w, 0.07, 0); } });
export const kw_gurney_a = gurney(15, [7.52, 10.73]), kw_gurney_b = gurney(11, [7.12]);
export const kw_gurney_foot: PropSpec = { lodDist: [30, 90], maxDist: 400, solid: 0, build(k) { const W = 4.35, w = 0.66; k.mat(YELLOW); if (!k.mid) { for (const q of [-1, 1]) face(k, q * (W / 2 - w / 4), 0.9, -0.09, w / 2, 3.3); k.mat(PLINTH); face(k, 0, 0, -0.15, W, 0.92); return; } for (const q of [-1, 1]) k.slab(q * (W / 2 - w / 4), 0.9, 4.2, -0.03, w / 2, 0.12, 0); k.mat(PLINTH).slab(0, 0, 0.92, -0.06, W, 0.18, 0); for (const q of [-1, 1]) k.slab(q * (W / 2 - w / 4 - 0.03), 0, 1.0, -0.1, w / 2 + 0.06, 0.26, 0); } };

const GREEN = mat('steel.green', [0.03, 0.15, 0.115], 0.6, { metal: 0.2 }), YELLOWBOARD = mat('board.yellow', [0.86, 0.7, 0.06], 0.72), BLACKBOARD = mat('board.black', [0.05, 0.05, 0.055], 0.75), PINK = mat('board.purple', [0.42, 0.12, 0.36], 0.75);
/** Bay of the green steel frame that keeps an old front from falling while the house behind it is gone: 4.4 m wide, 15 m high, 1.1 m deep. */
export const kw_brace: PropSpec = { lodDist: [35, 110], maxDist: 500, solid: 0, build(k) {
  const W = 4.4, D = 1.1, H = 15, s = 0.2; k.mat(GREEN); if (!k.mid) { for (const q of [-1, 1]) face(k, q * (W / 2 - s / 2), 0, -D, s, H); for (let i = 0; i <= 5; i++) face(k, 0, (i / 5) * (H - 0.2), -D, W, 0.2); return; } for (const z of [-0.18, -D]) for (const q of [-1, 1]) k.box(q * (W / 2 - s / 2), H / 2, z, s, H, s, 0); const n = 5; for (let i = 0; i <= n; i++) { const y = 0.12 + (i / n) * (H - 0.24); k.box(0, y, -D, W, 0.18, 0.18, 0).box(0, y, -0.18, W, 0.16, 0.16, 0).box(-W / 2, y, -D / 2 - 0.09, 0.14, 0.14, D - 0.2, 0); }
  for (let i = 0; i < n; i++) { const y0 = 0.12 + (i / n) * (H - 0.24), y1 = 0.12 + ((i + 1) / n) * (H - 0.24), f = i % 2 ? 1 : -1; k.cyl([f * W / 2, y0, -D], [-f * W / 2, y1, -D], 0.06, 0.06, 6, false).cyl([-W / 2, y0, i % 2 ? -0.18 : -D], [-W / 2, y1, i % 2 ? -D : -0.18], 0.05, 0.05, 6, false); } } };
/** Board of the fence round the station site: yellow under a black band, plain. 2.44 m wide. */
export const kw_board: PropSpec = { lodDist: [30, 90], maxDist: 350, solid: 0.7, build(k) { const W = 2.44; if (!k.mid) { k.mat(YELLOWBOARD); face(k, 0, 0, -0.03, W, 2.25); k.mat(BLACKBOARD); face(k, 0, 2.25, -0.03, W, 0.5); return; } k.mat(YELLOWBOARD).slab(0, 0.12, 2.25, 0, W, 0.06, 0); k.mat(BLACKBOARD).slab(0, 2.25, 2.75, 0, W, 0.07, 0).slab(0, 0, 0.13, 0, W, 0.09, 0); k.front(0, 0, -0.032, (f) => { f.mat(PINK).dot(0.55, 1.25, 0.42, 0, 20); f.mat(BLACKBOARD).rect(-1.0, 1.55, 0.86, 0.05).rect(-1.0, 1.42, 0.6, 0.05).rect(-1.0, 1.29, 0.72, 0.05); }); } };
/** The old lamp with a globe, as it stands along the north side between Charlotte and Brant Street among the tall ones. */
export const kw_lamp: PropSpec = lamp_globe;
/** Four short posts and a chain round the earth of a street tree, 1.9 x 1.3 m. */
export const kw_guard: PropSpec = { lodDist: [14, 45], maxDist: 130, solid: 0, build(k) {
  const X = 0.95, Z = 0.65, h = 0.78, C: V2[] = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]]; k.mat(P.black); for (const [x, z] of C) { k.cyl([x, 0, z], [x, h, z], 0.028, 0.026, 10, 'top'); if (k.near) k.ball([x, h + 0.02, z], 0.042, 10, 6); }
  if (k.mid) for (let i = 0; i < 4; i++) { const [ax, az] = C[i]!, [bx, bz] = C[(i + 1) % 4]!; k.tube(k.path(8, (t) => [ax + (bx - ax) * t, h - 0.08 - 0.34 * 4 * t * (1 - t) * 0.6, az + (bz - az) * t]), 0.011, 5); } } };
const ASHLAR = mat('ashlar', [0.36, 0.37, 0.375], 0.85, { tex: 'limestone' });
/** The two lower floors of number 545: grey stone piers, a band above them and another along the roof. 12.2 m wide; below, the middle pier stands between the two shops, above, two stand between the windows. */
export const kw_stone: PropSpec = { lodDist: [35, 100], maxDist: 500, solid: 0, build(k) { const W = 12.2, E = W / 2 - 0.42, low = [-E, 0.3, E], up = [-E, -2.035, 2.035, E]; k.mat(ASHLAR); if (!k.mid) { face(k, 0, 6.62, -0.2, W, 1.0); face(k, 0, 16.0, -0.14, W, 0.85); for (const x of low) face(k, x, 0, -0.16, 0.8, 3.9); for (const x of up) face(k, x, 3.9, -0.16, 0.76, 2.75); return; }
  k.slab(0, 6.62, 7.5, -0.08, W, 0.24, 0.015).slab(0, 7.5, 7.64, -0.13, W + 0.1, 0.34, 0.01).slab(0, 16.0, 16.85, -0.06, W, 0.16, 0).slab(0, 3.7, 3.98, -0.06, W, 0.18, 0); for (const x of low) k.slab(x, 0, 3.72, -0.06, 0.8, 0.2, 0.01).slab(x, 0, 0.7, -0.1, 0.94, 0.3, 0.015); for (const x of up) k.slab(x, 3.96, 6.63, -0.06, 0.76, 0.2, 0.01).slab(x, 6.38, 6.63, -0.1, 0.88, 0.28, 0.01); } };
const BRICKRED = mat('brick.603', [0.55, 0.3, 0.22], 0.9, { tex: 'brick_red' }), RUST = mat('rust', [0.3, 0.17, 0.115], 0.92);
/** Head of number 603: a dark cornice on stepped brick, 16.2 m wide, its lower edge 7.3 m up. */
export const kw_cornice: PropSpec = { lodDist: [30, 90], maxDist: 400, solid: 0, build(k) { const W = 16.2, y = 8.6; k.mat(TIMBER); if (!k.mid) { face(k, 0, y - 0.22, -0.34, W + 0.3, 0.4); k.mat(BRICKRED); face(k, 0, y - 0.85, -0.12, W, 0.63); return; } k.slab(0, y - 0.1, y + 0.18, -0.12, W + 0.36, 0.52, 0.015).slab(0, y - 0.22, y - 0.1, -0.08, W + 0.16, 0.34, 0.01);
  k.mat(BRICKRED).slab(0, y - 0.5, y - 0.22, -0.03, W, 0.18, 0); const n = k.pick(38, 19, 6); for (let i = 0; i < n; i++) { const x = -W / 2 + ((i + 0.5) / n) * W; k.slab(x, y - 0.86, y - 0.5, -0.03, (W / n) * 0.48, 0.16, 0); if (k.near) k.slab(x, y - 1.06, y - 0.86, -0.02, (W / n) * 0.26, 0.12, 0); } k.slab(0, 7.3, 7.42, -0.02, W, 0.1, 0); } };
/** Box of rusted steel with evergreen shrubs, 1.7 m long. */
export const kw_trough: PropSpec = { lodDist: [14, 45], maxDist: 220, solid: 0.6, build(k) { k.mat(RUST).slab(0, 0, 0.72, 0, 1.7, 0.5, 0.008); k.mat(P.mulch).slab(0, 0.7, 0.725, 0, 1.64, 0.44, 0, 'y'); const n = k.pick(5, 3, 2); for (let i = 0; i < n; i++) k.plant('boxwood', -0.85 + ((i + 0.5) / n) * 1.7, 0.7, 0, k.pick(0.5, 0.62, 0.85), k.pick(4, 3, 2), i * 0.7, 0.1); } };
const BOARDS = mat('boards.cream', [0.78, 0.75, 0.66], 0.85), LANCET = mat('lancet', [0.05, 0.06, 0.07], 0.2);
/** Steep wooden gable in the middle of a pair of narrow houses of the 1880s: boards with a scalloped edge, a pointed attic window, a post on the ridge. Origin on the eaves; the roof behind it climbs 0.8 per metre. */
const gable = (W: number, h: number, old: boolean): PropSpec => ({ lodDist: [28, 85], maxDist: 450, solid: 0, build(k) {
  const back = h / 0.8 + 0.15, o = 0.24, y0 = -o * (h / W), f = -0.32; k.mat(BOARDS); k.g.quad([W, -0.3, -0.07], [-W, -0.3, -0.07], [-0.02, h, -0.07], [0.02, h, -0.07]);
  slates(k, [W + o, y0, 0.05], [W + o, y0, f], [0, h + 0.05, f], [0, h + 0.05, back], 71); slates(k, [-W - o, y0, f], [-W - o, y0, 0.05], [0, h + 0.05, back], [0, h + 0.05, f], 72); if (!k.mid) return;
  k.front(0, 0, f, (q) => { q.mat(BOARDS); for (const s of [-1, 1]) { const at = (t: number, d: number): V2 => [s * (W + o) * (1 - t) - s * d * 0.8, y0 + (h + 0.05 - y0) * t - d * 0.6]; q.stroke(s < 0 ? [at(0, 0.09), at(1, 0.09)] : [at(1, 0.09), at(0, 0.09)], 0.2, 0.01); if (q.near && old) for (let i = 1; i < 9; i++) { const [x, y] = at(i / 9.5, 0.24); q.rect(x - 0.07, y - 0.07, 0.14, 0.14, 0.006); } }
    if (q.near && old) { const arch: V2[] = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; arch.push([Math.cos(a) * 0.62, 1.42 + Math.sin(a) * 0.5]); } q.stroke(arch, 0.07, 0.008); } });
  k.front(0, 0, -0.075, (q) => { if (!old) { for (const s of [-1, 1]) { q.mat(LANCET).rect(s * 0.36 - 0.3, 0.42, 0.6, 1.15, 0); q.mat(P.white); if (q.near) q.stroke([[s * 0.36 - 0.3, 0.42], [s * 0.36 + 0.3, 0.42], [s * 0.36 + 0.3, 1.57], [s * 0.36 - 0.3, 1.57]], 0.08, 0.012, true); q.rect(s * 0.36 - 0.3, 0.97, 0.6, 0.05, 0.01); } return; }
    const o2: V2[] = [[-0.3, 0.35], [0.3, 0.35], [0.3, 1.05], [0, 1.5], [-0.3, 1.05]]; q.mat(LANCET).poly(o2, 0); q.mat(BOARDS); if (q.near) q.stroke(o2, 0.08, 0.012, true); q.rect(-0.02, 0.35, 0.04, 1.1, 0.01); });
  if (old) k.mat(TIMBER).slab(0, h - 0.5, h + 0.75, f + 0.02, 0.075, 0.075, 0.01); } });
export const kw_gable = gable(1.95, 2.75, true);
/** The wide gable of cream shingles over 615 and 617, with a double window. */
export const kw_gable_wide = gable(2.55, 3.2, false);
const PRECAST = mat('precast', [0.8, 0.78, 0.74], 0.88, { tex: 'concrete' });
/** Pale concrete bands round 123 Portland Street, one for every two storeys, 6.2 m of them. */
export const kw_bands: PropSpec = { lodDist: [60, 180], maxDist: 900, solid: 0, build(k) { const F = 3.069, W = 6.26; k.mat(PRECAST); for (let i = 0; i < 8; i++) { const y = i === 7 ? 44.55 : 4.6 + F * 2 * i; if (k.near) k.slab(0, y - 0.28, y + 0.24, -0.05, W, 0.12, 0, 'xX'); else face(k, 0, y - 0.28, -0.11, W, 0.52); } } };
const EMBER = mat('brick.ember', [0.6, 0.31, 0.2], 0.9, { tex: 'brick_red' }), IMPOST = mat('impost', [0.62, 0.59, 0.5], 0.9, { tex: 'limestone' }), FASCIA = mat('fascia', [0.33, 0.15, 0.12], 0.6);
/** 519 to 529: two storeys of paired windows under flat arches between brick piers with blocks of stone. 4.28 m wide, from 4.2 to 12.13 m. */
export const kw_arches: PropSpec = { lodDist: [35, 110], maxDist: 500, solid: 0, build(k) { const W = 4.282; k.mat(EMBER); if (!k.mid) { for (const s of [-1, 1]) face(k, s * (W / 2 - 0.15), 4.2, -0.09, 0.3, 7.93); k.mat(IMPOST); for (const y of [7.2, 10.89]) face(k, W / 2 - 0.16, y, -0.12, 0.32, 0.36); return; }
  for (const s of [-1, 1]) k.slab(s * (W / 2 - 0.15), 4.2, 12.13, -0.03, 0.3, 0.12, 0, 'y'); k.slab(0, 11.78, 12.15, -0.03, W, 0.14, 0); k.front(0, 0, -0.05, (f) => { for (const y of [7.33, 11.02]) { arc(f, 0, y, 1.84, 0.56, 0.24, 0); if (f.near) arc(f, 0, y + 0.2, 1.84, 0.56, 0.1, 0.03); } });
  k.mat(IMPOST); for (const y of [7.2, 10.89]) for (const s of [-1, 1]) k.slab(s * (W / 2 - 0.16), y, y + 0.36, -0.04, 0.32, 0.18, 0); } };
/** Timber shop front of the 1900s, 4.28 m wide: panelled piers, a blank board for a name, a window and a door. Colour by tint. */
export const kw_front: PropSpec = { lodDist: [22, 70], maxDist: 320, solid: 0, build(k) { const W = 4.282, w = W - 0.72, door = 1.02; k.mat(PAINT); if (!k.mid) { face(k, 0, 0, -0.1, W, 0.55); face(k, 0, 3.15, -0.2, W, 0.95); for (const s of [-1, 1]) face(k, s * (W / 2 - 0.18), 0.55, -0.12, 0.36, 2.6); k.mat(GLASS); face(k, 0, 0.55, -0.08, w, 2.6); return; }
  k.slab(0, 0, 4.05, -0.02, W, 0.05, 0); for (const s of [-1, 1]) { k.slab(s * (W / 2 - 0.18), 0, 3.2, -0.09, 0.36, 0.16, 0.01).slab(s * (W / 2 - 0.18), 0, 0.42, -0.1, 0.4, 0.2, 0.01); if (k.near) k.slab(s * (W / 2 - 0.18), 0.7, 2.75, -0.16, 0.2, 0.03, 0.008); }
  k.slab(0, 3.2, 3.98, -0.1, W, 0.18, 0.01).slab(0, 3.98, 4.12, -0.17, W, 0.36, 0.01); if (k.near) k.slab(0, 3.3, 3.86, -0.2, W - 0.5, 0.03, 0.006); const a = -w / 2 + door, wide = w - door, mid = a + wide / 2; k.slab(mid, 0, 0.6, -0.08, wide, 0.12, 0.01); if (k.near) for (const s of [-1, 1]) k.slab(mid + (s * wide) / 4, 0.12, 0.48, -0.145, wide / 2 - 0.2, 0.02, 0.006);
  k.mat(GLASS); face(k, mid, 0.6, -0.055, wide, 2.6); face(k, -w / 2 + door / 2, 0.05, -0.05, door, 3.15); k.mat(PAINT); const bar = (x: number, y0: number, y1: number, ww: number): void => { k.slab(x, y0, y1, -0.075, ww, 0.06, 0); }; bar(a, 0, 3.2, 0.09); bar(-w / 2 + 0.05, 0, 3.2, 0.1); bar(w / 2 - 0.04, 0.6, 3.2, 0.08); bar(mid, 2.5, 2.57, wide); bar(-w / 2 + door / 2, 2.4, 2.5, door); bar(-w / 2 + door / 2, 0.05, 0.55, door); if (k.near) { bar(mid, 2.57, 3.2, 0.05); bar(mid - wide / 4, 2.57, 3.2, 0.04); bar(mid + wide / 4, 2.57, 3.2, 0.04); k.mat(P.black).cyl([a - 0.16, 1.0, -0.14], [a - 0.16, 1.35, -0.14], 0.014); } } };
/** What is yellow at 642: heads over the windows, toothed corners, a band under every storey; above it the red-brown metal of the roof edge. The whole front, 15.9 m. */
export const kw_yellow: PropSpec = { lodDist: [40, 130], maxDist: 700, solid: 0, build(k) { const W = 15.91, B = W / 6, G = 4.0, F = 3.707, q = [W / 2 - 0.23, W / 2 - 4 * B, -W / 2 + 0.23]; k.mat(FASCIA); if (k.mid) k.slab(0, 14.82, 15.75, -0.05, W + 0.1, 0.16, 0); else face(k, 0, 14.82, -0.13, W, 0.93);
  k.mat(YELLOW); for (let s = 0; s < 3; s++) { const y = G + F * s; if (k.mid) k.slab(0, y - 0.12, y + 0.14, -0.02, W, 0.06, 0, 'xX'); else face(k, 0, y - 0.12, -0.05, W, 0.26); }
  for (const x of q) if (k.near) for (let i = 0, y = 0.3; y < 14.75; i++, y += 0.34) k.slab(x, y, Math.min(14.82, y + 0.34), -0.022, i % 2 ? 0.44 : 0.3, 0.056, 0, 'yY'); else if (k.mid) k.slab(x, 0.3, 14.82, -0.02, 0.38, 0.05, 0, 'yY'); else face(k, x, 0.3, -0.045, 0.38, 14.5);
  k.front(0, 0, -0.035, (f) => { for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) { const x = (i - 2.5) * B, y = G + F * s + F - 0.5; if (!f.mid) { f.rect(x - 0.68, y - 0.06, 1.36, 0.36); continue; } arc(f, x, y + 0.02, 0.66, 0.19, 0.3, 0); if (f.near) for (const t of [-1, 1]) f.rect(x + t * 0.61 - 0.09, y - 0.32, 0.18, 0.28, 0.002); } }); } };
