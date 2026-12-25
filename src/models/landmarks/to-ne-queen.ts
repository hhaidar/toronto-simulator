/**
 * 414 Queen Street West, the house of To-Ne Sushi: one narrow bay of brown brick, a white cornice on brackets, a steep roof with a white arched dormer over it, and the black board
 * with white writing that hangs far out over the sidewalk. After a photograph of 2015 taken from Cameron Street (docs/credits/places-queen-414.md); what stands at eye level is not
 * in it. The ground floor with its shop is a record of the city (grounds.ts). Plain letters only: the red figure on the board is left out.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { TO_NE_HOUSE as P } from './grounds.ts';
import { arch, band, beam, clean, Face, lerp, lookFrom, rect, reveal, sheet, shift, slab, window } from './kit.ts';
import { letters, lettersWidth, type CutName } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const OX = -1248, OZ = -560, RING = shift([...P.ring], -OX, -OZ), WALLS = Face.ring(RING), front = WALLS[P.front]!, W = front.len, C = W / 2;
const BRICK = defineMaterial('lm.tone.brick', { color: [0.34, 0.215, 0.165], rough: 0.92, tex: 'brick_red' }), SOOT = defineMaterial('lm.tone.side', { color: [0.13, 0.125, 0.135], rough: 0.92, tex: 'brick_dark' }), WOOD = defineMaterial('lm.tone.wood', { color: [0.78, 0.78, 0.75], rough: 0.6 });
const SLATE = defineMaterial('lm.tone.slate', { color: [0.17, 0.165, 0.175], rough: 0.85 }), STONE = defineMaterial('lm.tone.stone', { color: [0.5, 0.45, 0.39], rough: 0.88, tex: 'limestone' }), ROOF = defineMaterial('lm.tone.roof', { color: [0.3, 0.3, 0.3], rough: 0.95, tex: 'roof_gravel' });
const INK = defineMaterial('lm.tone.board', { color: [0.022, 0.022, 0.024], rough: 0.5 }), WHITE = defineMaterial('lm.tone.white', { color: [0.88, 0.88, 0.86], rough: 0.5, emissive: [1, 0.96, 0.9], emit: 0.7, channel: Emit.Night });

/** Foot of the brick, top of the brick and of the white cornice, top of the steep roof, top of the house. */
const G = P.groundH, EAVE = 11.55, LEDGE = 12.2, HIP = 15.2, TOP = P.y1, D = 0.12;

/** Handwriting as strokes: width of the letter, lines in a box one unit high. */
const HAND: Record<string, [number, ...V2[][]]> = {
  t: [0.56, [[0.25, 1], [0.22, 0.12], [0.35, 0], [0.5, 0.08]], [[0, 0.66], [0.5, 0.72]]], o: [0.64, [[0.3, 0.62], [0.09, 0.46], [0.08, 0.18], [0.28, 0], [0.5, 0.15], [0.52, 0.42], [0.3, 0.62]]], '-': [0.46, [[0.04, 0.32], [0.36, 0.36]]],
  n: [0.6, [[0.05, 0.6], [0.08, 0]], [[0.08, 0.36], [0.28, 0.62], [0.45, 0.5], [0.48, 0]]], e: [0.62, [[0.08, 0.32], [0.48, 0.37], [0.44, 0.56], [0.25, 0.62], [0.06, 0.4], [0.1, 0.1], [0.3, 0], [0.52, 0.1]]], ' ': [0.4],
  S: [0.72, [[0.6, 0.86], [0.36, 1], [0.1, 0.82], [0.2, 0.6], [0.5, 0.45], [0.58, 0.2], [0.34, 0], [0.04, 0.12]]], u: [0.62, [[0.05, 0.6], [0.06, 0.15], [0.22, 0], [0.42, 0.16], [0.46, 0.6]], [[0.46, 0.6], [0.52, 0]]],
  s: [0.52, [[0.42, 0.55], [0.24, 0.62], [0.08, 0.48], [0.2, 0.34], [0.4, 0.24], [0.36, 0.05], [0.18, 0], [0.02, 0.1]]], h: [0.6, [[0.09, 1], [0.08, 0]], [[0.08, 0.34], [0.28, 0.6], [0.45, 0.46], [0.48, 0]]], i: [0.24, [[0.1, 0.58], [0.12, 0]], [[0.09, 0.78], [0.14, 0.86]]],
};
/** Writes a line from `u` on, `rise` upwards for every metre. */
function write(g: Geo, f: Face, t: string, u: number, v: number, h: number, rise: number): void { let x = u; for (const c of t) { const [adv, ...lines] = HAND[c]!; for (const l of lines) for (let i = 0; i + 1 < l.length; i++) { const at = ([a, b]: V2) => f.p(x + a * h, v + b * h + (x + a * h - u) * rise, 0.006); beam(g, at(l[i]!), at(l[i + 1]!), h * 0.15, 0.008); } x += adv * h; } }

/** The board over the sidewalk: middle of the front, how far out it reaches, foot and head; written on both sides. */
const BOARD = { u: W - 0.75, d0: 0.42, d1: 3, v0: 2.95, v1: 4.12, bar: 4.4 } as const;
function board(g: Geo): void {
  const { u, d0, d1, v0, v1, bar } = BOARD, t = 0.05; g.use(L.frameDark); beam(g, front.p(u, bar, 0), front.p(u, bar, d1 + 0.12), 0.05); beam(g, front.p(u, bar + 0.75, 0.02), front.p(u, bar + 0.02, 1.9), 0.022); for (const d of [d0 + 0.25, d1 - 0.35]) beam(g, front.p(u, bar, d), front.p(u, v1, d), 0.03);
  const w = d1 - d0, faces = [new Face(front.p(u - t / 2, 0, d0), front.nx, front.nz, w), new Face(front.p(u + t / 2, 0, d1), -front.nx, -front.nz, w)]; g.use(INK); for (const f of faces) sheet(g, f, rect(0, v0, w, v1)); reveal(g, faces[0]!, [...rect(0, v0, w, v1)].reverse(), 0, -t);
  for (const f of faces) {
    g.use(WHITE); for (const v of [v0 + 0.06, v1 - 0.1]) slab(g, f, 0.03, v, w - 0.03, v + 0.03, 0, 0.004);
    const line = (cut: CutName, s: string, v: number, h: number, wide: number): void => { letters(g, f, cut, s, w / 2, v, h, { center: true, sx: wide / lettersWidth(cut, s, h), face: WHITE, side: WHITE, d: 0.002, depth: 0.006 }); };
    write(g, f, 'to-ne', 0.2, v0 + 0.54, 0.37, 0.05); write(g, f, 'Sushi', 1.42, v0 + 0.56, 0.38, 0.06); line('sans', 'Japanese Cuisine & Bar', v0 + 0.2, 0.1, 1.4);
  }
}

function build(hi: boolean): Geo {
  const g = new Geo();
  // side and back walls: plain brick, the upper part of the east wall painted dark; it stands over the lower neighbour
  WALLS.forEach((f, i) => { if (i === P.front) return; g.use(i === P.east ? SOOT : BRICK); const holes = i === P.back ? [5.6, 8.8].flatMap((v) => [rect(1, v, 1.9, v + 1.7), rect(f.len - 1.9, v, f.len - 1, v + 1.7)]) : []; sheet(g, f, rect(0, G - 0.05, f.len, HIP), holes); for (const h of holes) window(g, f, h, { glass: GL.dark, frame: L.frameDark, depth: 0.14, transoms: [0.5] }, BRICK, !hi); });
  // front: a pier at each side, the bay between them stands back; three narrow windows on each floor
  const a = 0.52, b = W - 0.52, wins = [[5.35, 7.6], [8.55, 10.75]].flatMap(([v0, v1]) => [0, 1, 2].map((k) => { const c = lerp(a, b, (k + 0.5) / 3), h = k === 1 ? 0.42 : 0.34; return rect(c - h, v0!, c + h, v1!); }));
  g.use(BRICK); sheet(g, front, rect(a, G, b, EAVE), wins, 0); for (const [u0, u1, s] of [[0, a, 'btl'], [b, W, 'btr']] as const) slab(g, front, u0, G, u1, EAVE, 0, D, s); for (const v of [7.95, 11.05]) slab(g, front, a, v, b, v + 0.12, 0, 0.05, 'lr');
  for (const [u, d0, d1] of [[0, 0, D], [W, D, 0]] as const) { const p = front.p(u, G, d0), q = front.p(u, G, d1), h = EAVE - G; g.quad(p, q, [q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]]); }
  for (const [n, h] of wins.entries()) window(g, front, h, { glass: n % 3 === 2 ? GL.dark : n < 3 ? GL.warm : GL.dim, frame: L.frameWhite, depth: 0.14, t: 0.05, transoms: [0.5] }, BRICK, !hi); g.use(STONE); for (const v of [5.35, 8.55]) { slab(g, front, a, v - 0.16, b, v, 0, 0.1); slab(g, front, a, v + 2.23, b, v + 2.41, 0, 0.045); }
  // black board over the shop in the same hand
  g.use(INK); slab(g, front, 0.06, 3.14, W - 0.06, 4.3, 0, D + 0.04); g.use(L.frameDark); slab(g, front, 0, 4.3, W, G, 0, D + 0.12); if (hi) { const f = front.sub(0, W, 0, D + 0.04); g.use(WHITE); write(g, f, 'to-ne', 0.62, 3.46, 0.44, 0); write(g, f, 'Sushi', 2.1, 3.46, 0.46, 0); }
  // white cornice on brackets
  g.use(WOOD); slab(g, front, 0, EAVE - 0.35, W, EAVE + 0.1, 0, D + 0.06); slab(g, front, -0.04, EAVE + 0.1, W + 0.04, LEDGE - 0.12, 0, 0.74); slab(g, front, -0.08, LEDGE - 0.12, W + 0.08, LEDGE, 0, 0.84); for (const u of [0.16, C - 0.62, C + 0.62, W - 0.16]) { slab(g, front, u - 0.09, EAVE - 0.55, u + 0.09, EAVE + 0.1, D, 0.34); if (hi) slab(g, front, u - 0.09, EAVE - 0.2, u + 0.09, EAVE + 0.1, 0.34, 0.62); }
  // steep roof with the arched dormer; white cornice at its top
  const back = -0.95; g.use(SLATE); { const p = front.p(0.12, LEDGE, 0.2), q = front.p(W - 0.12, LEDGE, 0.2), r = front.p(W - 0.12, HIP, back), s = front.p(0.12, HIP, back); g.quad2(p, q, r, s); }
  g.use(SOOT); for (const [u0, u1] of [[0, 0.14], [W - 0.14, W]] as const) { slab(g, front, u0, LEDGE, u1, HIP, -1.2, 0.12); } g.use(WOOD);
  const o = arch(C - 0.98, LEDGE + 0.02, C + 0.98, 13.95, 0.62, hi ? 12 : 5), i = arch(C - 0.62, LEDGE + 0.42, C + 0.62, 13.85, 0.5, hi ? 12 : 5); sheet(g, front, o, [i], 0.3); reveal(g, front, [...o].reverse(), 0.3, back); window(g, front.sub(0, W, 0, 0.3), i, { glass: GL.dark, frame: WOOD, depth: 0.12, mullions: 1, transoms: [0.55] }, WOOD, !hi); if (hi) band(g, front, arch(C - 0.98, LEDGE + 0.42, C + 0.98, 13.95, 0.62, 12), arch(C - 0.84, LEDGE + 0.42, C + 0.84, 13.92, 0.56, 12), 0.33);
  g.use(WOOD); slab(g, front, -0.05, HIP - 0.25, W + 0.05, HIP + 0.1, back - 0.1, 0.05); slab(g, front, -0.12, HIP + 0.1, W + 0.12, TOP - 0.16, back - 0.1, 0.34); slab(g, front, -0.18, TOP - 0.16, W + 0.18, TOP, back - 0.1, 0.46); for (const u of hi ? [0.2, W - 0.2] : []) slab(g, front, u - 0.1, HIP - 0.6, u + 0.1, HIP + 0.1, 0.02, 0.26);
  g.use(ROOF); g.cap([...RING], HIP); if (hi) board(g);
  return clean(g);
}

function make(): LandmarkBuild { return { geo: build(true), far: build(false), lights: [{ pos: front.p(BOARD.u - 0.9, BOARD.v1 + 0.2, 1.7), color: [1, 0.93, 0.84], intensity: 9, range: 4, dir: [front.ux * 0.8, -0.6, front.uz * 0.8], cone: 1 }], solid: [] }; }

export const toNeQueen: LandmarkDef = { id: 'to-ne-queen', name: 'To-Ne Sushi, 414 Queen Street West', blurb: 'A narrow Victorian house of Queen Street West with a sushi bar on the ground floor.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-1236, -536, -1247, -554), build: make };
