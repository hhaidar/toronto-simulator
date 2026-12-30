/** Toronto's sky-blue Spider, roof up: a body of its own, drawn after photos. The stripes run in one piece from each door around to the plate. */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { type Body, buildBody, type Look, pair, shut, type Side } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { circle, grille, skirt, trimmings, wheels } from './kit/features.ts';
import { FINE, turned } from './kit/fine.ts';
import { FM, VM } from './kit/mats.ts';
import { Curve, mix, ramp } from './kit/math.ts';
import { stopLamp, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';

const vinyl = (name: string, color: [number, number, number]) => defineMaterial('vehicle.purrari.' + name, { color, rough: 0.05, body: true });
const pink = vinyl('pink', [1, 0.35, 0.63]), ink = vinyl('ink', [0.055, 0.025, 0.13]), snow = vinyl('white', [0.98, 0.99, 1]);
const rainbow = [vinyl('red', [0.97, 0.06, 0.17]), VM.orange, VM.yellow, vinyl('green', [0.06, 0.77, 0.29]), VM.blue, vinyl('violet', [0.39, 0.08, 0.66])];
/** Indicators behind clear glass: they are only orange while they blink. */
const clear = (name: string, channel: typeof Emit.BlinkL | typeof Emit.BlinkR) => defineMaterial('vehicle.purrari.' + name, { color: [0.66, 0.67, 0.69], rough: 0.1, metal: 0.4, coat: 1, emissive: [1, 0.46, 0.04], emit: 12, channel, noSnow: true });
const flash = { [-1]: clear('left', Emit.BlinkL), [1]: clear('right', Emit.BlinkR) } as Record<Side, number>;

/** Height of the two humps behind the seats, from the roof down to the tail. */
const humps = new Curve([[0.2, 1.12], [0.5, 1.1], [0.75, 1.064], [1.0, 1.025], [1.3, 0.98], [1.6, 0.94], [1.95, 0.905], [2.29, 0.875]], 0.12), deck = new Curve([[0.2, 0.9], [0.9, 0.915], [1.4, 0.905], [1.9, 0.89], [2.15, 0.888], [2.29, 0.885]], 0.1);
/** How far the front wings rise above the lid between them. */
const wings = new Curve([[-2.29, 0], [-2.05, 0.02], [-1.8, 0.064], [-1.5, 0.108], [-1.22, 0.112], [-0.97, 0.06], [-0.78, 0.018], [-0.6, 0]], 0.12);
const DEF: CarDef = {
  len: 4.58, zF: -1.27, zR: 1.42, tyreR: 0.348, tyreW: 0.29, track: 0.815, archR: 0.37,
  half: [[-2.29, 0.86], [-1.95, 0.925], [-1.6, 0.96], [-1.27, 0.972], [-0.6, 0.938], [0.1, 0.94], [0.8, 0.976], [1.42, 0.992], [1.85, 0.975], [2.29, 0.93]],
  crease: [[-2.29, 0.5], [-1.95, 0.6], [-1.6, 0.69], [-1.27, 0.735], [-0.8, 0.745], [-0.2, 0.745], [0.4, 0.735], [0.9, 0.81], [1.42, 0.85], [1.9, 0.83], [2.29, 0.79]],
  // from the windscreen to behind the seats as wide and as high as the other mid-engined car: both have the same cabin
  belt: [[-2.29, 0.66], [-1.85, 0.78], [-1.6, 0.842], [-1.27, 0.878], [-0.85, 0.852], [0, 0.858], [0.6, 0.885], [1.3, 0.925], [1.8, 0.91], [2.29, 0.89]],
  sill: 0.135, tuck: 0.07, ledge: [[-1.3, 0], [-0.9, 0.02], [-0.5, 0.04], [0.3, 0.06], [0.7, 0.09], [1.1, 0.14], [1.5, 0.13], [2.0, 0.05], [2.29, 0.02]],
  ledgeSoft: [[-1.0, 0.03], [0.3, 0.04], [0.8, 0.08], [1.3, 0.12], [2.29, 0.12]],
  glass: [0.62, 0.5], flare: [0.026, 0.24], creaseSoft: 0.05, lean: 0.2, barrel: 0.14, hollow: 0.008,
  lower: [[-2.29, 0.47], [-2.12, 0.55], [-1.9, 0.612], [-1.6, 0.668], [-1.27, 0.715], [-0.95, 0.785], [-0.6, 0.815], [0.4, 0.85], [0.9, 0.915], [1.4, 0.905], [1.9, 0.89], [2.15, 0.888], [2.29, 0.885]],
  crown: [[-2.29, 0.16], [-1.95, 0.08], [-1.6, 0.03], [-1.27, 0], [-0.95, 0.02], [-0.7, 0.03], [0.4, 0.03], [1.42, 0.02], [2.29, 0.05]],
  screen: { a: [-1.03, 0.79], b: [-0.2, 1.125], sag: 0.028, bow: 0.4 },
  roof: [[-0.4, 1.115], [-0.1, 1.143], [0.12, 1.144], [0.4, 1.142], [0.8, 1.09], [1.2, 1.02]], roofCrown: 0.09,
  back: { a: [0.54, 1.13], b: [0.86, 0.925], sag: 0.006, bow: 0.1, soft: 0.05 },
  nose: [[0.1, -2.14], [0.17, -2.23], [0.25, -2.275], [0.34, -2.29], [0.42, -2.275], [0.49, -2.235], [0.56, -2.17], [0.64, -2.09], [0.75, -1.99], [0.9, -1.87], [1.1, -1.72]],
  tail: [[0.12, 2.0], [0.2, 2.11], [0.3, 2.19], [0.42, 2.235], [0.55, 2.252], [0.66, 2.256], [0.76, 2.254], [0.84, 2.262], [0.88, 2.275], [0.92, 2.28], [1.0, 2.24]],
  noseBow: [0.24, 0.34], tailBow: [0.13, 0.24], cornerF: [0.4, 0.46], cornerR: [0.26, 0.36],
  edgeIn: [[-2.29, 0.2], [-1.75, 0.15], [-1.27, 0.13], [-0.9, 0.1], [-0.5, 0.075], [0.3, 0.1], [0.8, 0.16], [1.4, 0.17], [1.9, 0.12], [2.29, 0.08], [3.4, 0.08]],
  edgeDown: [[-2.29, 0.09], [-1.75, 0.075], [-1.27, 0.065], [-0.9, 0.06], [-0.5, 0.06], [0.3, 0.08], [0.9, 0.1], [1.5, 0.09], [2.0, 0.06], [2.29, 0.045], [3.4, 0.045]],
  fan: { x: 0.52, zf: -1.86, zr: 1.86, rf: 0.5, rr: 0.44 },
  relief: {
    // between the lamps the tail is hollow under its lip and steps out again over the bumper
    rear: (x, y) => -0.034 * ramp(0.665, 0.715, y) * ramp(0.9, 0.79, y) * ramp(0.66, 0.4, x),
    top: (x, z) => (z < 0 ? wings.at(z) * Math.exp(-(((x - 0.73) / (x < 0.73 ? 0.2 : 0.42)) ** 2)) : (humps.at(z) - deck.at(z)) * ramp(0.22, 0.46, z) * ramp(mix(0.34, 0.26, ramp(1, 2, z)), 0.53, x)),
    // the hollow of the door: it begins low behind the front wheel and climbs towards the rear one
    side: (z, y) => -0.03 * ramp(-0.85, -0.2, z) * ramp(1.12, 0.6, z) * Math.exp(-(((y - 0.375 - 0.1 * (z + 0.4)) / 0.1) ** 2)),
  },
};

/** A turned part: rings of radius r at depth d along an axis (outwards positive), `up` lifts the ring; what lies between two rings has the material of the second. Its edges stay sharp. */
interface Turn { r: number; d: number; mat: number; up?: number }
function turnedPart(g: Geo, c: V3, axis: V3, rows: Turn[], n: number, shiny: boolean): void {
  const a = v3.norm(axis), x = v3.norm(v3.cross([0, 1, 0], a)), y = v3.cross(a, x), at = (q: Turn, t: number): V3 => v3.add(c, v3.add(v3.add(v3.scale(x, Math.cos(t) * q.r), v3.scale(y, Math.sin(t) * q.r + (q.up ?? 0))), v3.scale(a, q.d)));
  for (let j = 1; j < rows.length; j++) {
    const p = rows[j - 1]!, q = rows[j]!, dr = q.r - p.r, dd = q.d - p.d, l = Math.hypot(dr, dd) || 1, id: [number, number][] = []; g.use(q.mat);
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2, m = v3.norm(v3.add(v3.scale(v3.add(v3.scale(x, Math.cos(t)), v3.scale(y, Math.sin(t))), dd / l), v3.scale(a, -dr / l)));
      const u = shiny ? t * 0.08 : 0, v = shiny ? 96 : 0; id.push([g.v(at(p, t), m, u, v), g.v(at(q, t), m, u, v + 1)]);
    }
    for (let i = 0; i < n; i++) { turned(g, id[i]![0], id[i + 1]![0], id[i + 1]![1]); turned(g, id[i]![0], id[i + 1]![1], id[i]![1]); }
  }
}

/** Tail lamps: a thin red ring of light in a dark red lens around a small clear middle, in a housing of body colour that runs out into the shoulder. Whoever brakes lights up the whole lens, all but the middle. */
const LAMP = { x: 0.772, y: 0.828, r: 0.084 };
function tailLamp(g: Geo, b: Body, side: Side): void {
  if (b.lod === 2) return;
  const fine = FINE.on && !b.lod, near = !b.lod, { x, y, r } = LAMP, h = b.s.face(x, y, true), axis = v3.norm([0.3, 0.05, 1]), c: V3 = [x, y, h.p[2] - 0.004], T = fine ? FM.tail : VM.tail, lens = fine ? FM.red : VM.red2, brake = fine ? FM.stop : VM.stop;
  turnedPart(g, c, axis, near ? [{ r: r * 0.55, d: -0.26, up: -0.03, mat: VM.paint }, { r: r * 0.86, d: -0.15, up: -0.012, mat: VM.paint }, { r: r * 1.05, d: -0.04, mat: VM.paint }, { r: r * 1.07, d: 0.012, mat: VM.paint }, { r: r * 1.02, d: 0.018, mat: VM.paint }, { r, d: 0.008, mat: VM.gloss }] : [{ r: r * 0.86, d: -0.15, mat: VM.paint }, { r: r * 1.05, d: 0.014, mat: VM.paint }], near ? (fine ? 40 : 14) : 6, false);
  if (!near) { turnedPart(g, c, axis, [{ r: r * 1.05, d: 0.014, mat: lens }, { r: r * 0.86, d: 0.016, mat: brake }, { r: r * 0.55, d: 0.018, mat: T }, { r: 0.001, d: 0.014, mat: brake }], 6, false); return; } // (from afar nobody sees the clear middle)
  const n = fine ? 48 : 16;
  turnedPart(g, c, axis, [{ r, d: 0.008, mat: lens }, { r: r * 0.97, d: 0.0118, mat: lens }, { r: r * 0.9, d: 0.017, mat: brake }], n, false);
  turnedPart(g, c, axis, [{ r: r * 0.9, d: 0.017, mat: T }, { r: r * 0.76, d: 0.018, mat: T }], n, fine);
  turnedPart(g, c, axis, [{ r: r * 0.76, d: 0.018, mat: lens }, { r: r * 0.6, d: 0.0157, mat: brake }, { r: r * 0.48, d: 0.0138, mat: brake }, { r: r * 0.455, d: 0.006, mat: VM.gloss }, { r: r * 0.43, d: 0.01, mat: VM.chrome }, { r: r * 0.28, d: 0.006, mat: flash[side]! }, { r: r * 0.26, d: 0.008, mat: VM.chrome }, { r: r * 0.23, d: 0.001, mat: VM.gloss }, { r: r * 0.1, d: 0.004, mat: VM.back }, { r: 0.0005, d: 0.006, mat: VM.back }], n, false);
}

/** Three tailpipes side by side, each a tube with a rolled lip that one can look into. */
function pipes(g: Geo, b: Body): void {
  if (b.lod === 2) return;
  const near = !b.lod, n = near ? (FINE.on ? 36 : 12) : 6, soot = FINE.on && near ? FM.soot : VM.gap, y = 0.262, z = b.s.face(0, y, true).p[2];
  for (const x of [-0.128, 0, 0.128]) turnedPart(g, [x, y, z - Math.abs(x) * 0.1], [0, 0.03, 1], near && FINE.on ? [{ r: 0.056, d: -0.12, mat: VM.chrome }, { r: 0.0575, d: 0.026, mat: VM.chrome }, { r: 0.0555, d: 0.033, mat: VM.chrome }, { r: 0.051, d: 0.031, mat: VM.chrome }, { r: 0.049, d: 0.012, mat: VM.steel }, { r: 0.048, d: -0.16, mat: soot }, { r: 0.0005, d: -0.165, mat: VM.gap }] : near ? [{ r: 0.056, d: -0.04, mat: VM.chrome }, { r: 0.057, d: 0.031, mat: VM.chrome }, { r: 0.049, d: 0.028, mat: VM.chrome }, { r: 0.048, d: -0.1, mat: soot }, { r: 0.0005, d: -0.1, mat: VM.gap }] : [{ r: 0.056, d: -0.03, mat: VM.steel }, { r: 0.057, d: 0.03, mat: VM.steel }, { r: 0.048, d: 0.03, mat: VM.steel }, { r: 0.0005, d: 0.0, mat: VM.gap }], n, false);
}

/** One character is one pixel: # ink, W white, G grey, P pink. The kitten looks where the car goes; the rainbow comes out behind it. */
const KITTEN = [
  '...##......##...............',
  '..#PW#....#WP#..............',
  '..#PWW####WWP#..........##..',
  '.##WWPPPPPPWW##........#WW#.',
  '#PP#WWWWWWWW#PP#.......#WW#.',
  '#PP#WWWWWWWW#PP########WW#..',
  '#PP#W#WWWW#W#PP#WWWPPWWWW#..',
  '#PP#W#WWWW#W#PP#WWPPPPWWW#..',
  '.##WPPW##WPPW##WWWWPPWWWW#..',
  '..#WWW#WW#WWW#WWWWWWWWWWW#..',
  '..##WWWWWWWW##WWWWWWWWWGW#..',
  '...#########GGGGWWWWWGGG#...',
  '....#WW#.#WW#####WW##WW#....',
  '....#WW#.#WW#...#WW#.#WW#...',
  '.....##...##.....##...##....',
];
/** Outlines of everything that hangs together in a drawing, holes left out. `is` says what belongs to it. */
function outlines(art: readonly string[], is: (c: string) => boolean): { poly: V2[]; rim: boolean }[] {
  const w = art[0]!.length, h = art.length, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && is(art[y]![x]!), seen = new Set<number>(), all: { poly: V2[]; rim: boolean }[] = [];
  for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
    if (!on(x0, y0) || seen.has(y0 * w + x0)) continue;
    const own = new Set<number>(), todo = [[x0, y0]]; let rim = false;
    while (todo.length) { const [x, y] = todo.pop() as [number, number], k = y * w + x; if (own.has(k)) continue; own.add(k); seen.add(k); for (const [a, c] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) if (on(a, c)) todo.push([a, c]); else if (a < 0 || c < 0 || a >= w || c >= h || art[c]![a] === '.') rim = true; }
    // the first cell in reading order has its upper left corner on the outside: from there once round, with the cells to the right
    const has = (x: number, y: number) => x >= 0 && x < w && own.has(y * w + x), D: V2[] = [[1, 0], [0, 1], [-1, 0], [0, -1]], poly: V2[] = []; let x = x0, y = y0, d = 0;
    do {
      const right = (q: number) => { const [dx, dy] = D[q]!; return has(x + (dx - dy - 1) / 2, y + (dx + dy - 1) / 2); }, left = (q: number) => { const [dx, dy] = D[q]!; return has(x + (dx + dy - 1) / 2, y + (dy - dx - 1) / 2); };
      const q = [(d + 1) % 4, d, (d + 3) % 4].find((e) => right(e) && !left(e))!; if (q !== d || !poly.length) poly.push([x, y]); d = q; x += D[d]![0]; y += D[d]![1];
    } while (x !== x0 || y !== y0);
    all.push({ poly, rim });
  }
  return all;
}
const PIXEL = 0.027, drawn = [...outlines(KITTEN, (c) => c !== '.').map((o) => ({ ...o, mat: ink })), ...outlines(KITTEN, (c) => c === 'W').map((o) => ({ ...o, mat: snow })), ...outlines(KITTEN, (c) => c === 'G').map((o) => ({ ...o, mat: VM.silver })), ...outlines(KITTEN, (c) => c === 'P').map((o) => ({ ...o, mat: pink })), ...outlines(KITTEN, (c) => c === '#').filter((o) => !o.rim).map((o) => ({ ...o, mat: ink }))];
function kitten(b: Body, p: Patch): void {
  const put = (mat: number, poly: V2[]) => p.region({ mat, poly: b.side(poly.map(([x, y]) => [-0.62 + x * PIXEL, 0.705 - y * PIXEL])) });
  if (!b.lod) { for (const o of drawn) put(o.mat, o.poly); return; }
  put(ink, [[0, 4], [3, 0], [13, 0], [16, 5], [25, 5], [25, 14], [4, 14], [0, 8]]); put(snow, [[3, 3], [13, 3], [15, 6], [24, 6], [24, 11], [3, 11]]); put(pink, [[1, 4], [3, 4], [3, 8], [1, 8]]); put(pink, [[13, 4], [15, 4], [15, 8], [13, 8]]);
}

/** Sparkles: crosses, and rings of eight dots from close by. */
const cross = (x: number, y: number, r: number): V2[] => [[-1, 0], [0, 0], [0, -1], [1, -1], [1, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2], [0, 1], [-1, 1]].map(([a, c]) => [x + (a! - 0.5) * r, y + (c! - 0.5) * r]);
const dots = (x: number, y: number, r: number): V2[][] => [[0, 1], [0.72, 0.72], [1, 0], [0.72, -0.72], [0, -1], [-0.72, -0.72], [-1, 0], [-0.72, 0.72]].map(([a, c]) => { const X = x + a! * r, Y = y + c! * r, q = r * 0.17; return [[X - q, Y - q], [X + q, Y - q], [X + q, Y + q], [X - q, Y + q]]; });
const sparkle = (p: Patch, poly: V2[]) => p.region({ mat: snow, on: VM.paint, poly });

function wrap(b: Body, p: Patch): void {
  if (b.lod === 2) return;
  const s = b.s, near = !b.lod;
  // Skip the part hidden by the rear wheel. At street distance the six bands merge into three.
  const colours = b.lod ? [rainbow[0]!, VM.yellow, rainbow[4]!] : rainbow;
  for (const [start, end] of [[s.uz(0), s.uz(1.12)], [s.uz(1.72), s.uEnd + 0.04]] as const) {
    const edge = (i: number): V2[] => {
      const y = 0.655 - i * 0.294 / colours.length, line: V2[] = [[start, y]];
      if (near) for (let u = start + 0.15, step = 1; u < end - 0.02; u += 0.15, step++) line.push([u, line.at(-1)![1]], [u, y - (step % 2) * 0.024]);
      line.push([end, line.at(-1)![1]]); return line;
    };
    colours.forEach((mat, i) => p.region({ mat, on: VM.paint, poly: [...edge(i), ...edge(i + 1).reverse()] }));
  }
  kitten(b, p);
  if (!near) return;
  for (const [z, y, r] of [[-1.98, 0.36, 0.021], [-1.76, 0.62, 0.018], [-1.72, 0.25, 0.015], [-0.82, 0.62, 0.02], [-0.78, 0.33, 0.017], [-0.1, 0.755, 0.018], [0.36, 0.725, 0.022], [0.33, 0.29, 0.018], [0.8, 0.8, 0.02], [0.72, 0.28, 0.015], [1.24, 0.83, 0.018], [1.75, 0.74, 0.02], [1.92, 0.29, 0.016]] as const) sparkle(p, cross(s.uz(z, y), y, r));
  for (const [x, y, r] of [[0.2, 0.79, 0.02], [0.31, 0.835, 0.013], [0.74, 0.69, 0.016]] as const) sparkle(p, cross(s.ux(x, y, true), y, r));
  for (const [z, y, r] of [[-1.82, 0.36, 0.045], [-0.62, 0.79, 0.032], [0.12, 0.3, 0.042], [0.86, 0.71, 0.036], [1.88, 0.8, 0.036]] as const) if (FINE.on) for (const q of dots(s.uz(z, y), y, r)) sparkle(p, q);
  // a silver cat's head in the middle of the tail, in two halves
  p.region({ poly: b.rear([[-0.02, 0.75], [0.014, 0.752], [0.031, 0.766], [0.036, 0.79], [0.037, 0.829], [0.033, 0.831], [0.016, 0.812], [-0.02, 0.811]]), mat: snow, inset: -0.004, wall: VM.silver });
}

function nose(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, F = (l: V2[]) => b.front(l); void side;
  if (near) skirt(b, p, -0.05, b.s.uz(-1.68, 0.2), (u) => 0.142 + 0.008 * ramp(0.7, 1.1, u), VM.gloss);
  // one wide mouth, its corners drawn up, with two black winglets that bend at speed
  const mouth: V2[] = near ? [[0, 0.195], [0.46, 0.195], [0.58, 0.215], [0.67, 0.262], [0.715, 0.325], [0.69, 0.352], [0.6, 0.348], [0.42, 0.332], [0, 0.325]] : [[0, 0.195], [0.56, 0.205], [0.71, 0.325], [0.6, 0.348], [0, 0.325]];
  if (b.lod < 2) grille(b, p, mouth, near ? [{ y: 0.236, h: 0.014, x: 0.6, rise: 0.02, mat: VM.gloss, in: 0.016 }, { y: 0.28, h: 0.012, x: 0.66, rise: 0.02, mat: VM.gloss, in: 0.024 }] : [], { depth: 0.055 }); else p.region({ poly: F([[-0.1, 0.195], [0.56, 0.2], [0.7, 0.33], [-0.1, 0.33]]), mat: VM.gap });
  if (near) p.region({ poly: b.side([[-1.93, 0.455], [-1.755, 0.462], [-1.755, 0.488], [-1.93, 0.481]]), mat: FINE.on ? FM.amber : VM.orange });
}

function tail(b: Body, p: Patch): void {
  const near = !b.lod, R = (l: V2[]) => b.rear(l);
  if (near) for (const y of [0.7, 0.735, 0.77, 0.805, 0.835]) p.line(R([[0, y], [0.2, y], [0.4, y], [0.52, y], [0.62, y]]));
  // black mesh between lamp and lid, wide at the lamp and drawn to a point
  const mesh: V2[] = near ? [[0.37, 0.872], [0.55, 0.868], [0.72, 0.862], [0.8, 0.84], [0.79, 0.75], [0.7, 0.728], [0.6, 0.732], [0.51, 0.76], [0.43, 0.81]] : [[0.37, 0.87], [0.8, 0.86], [0.78, 0.74], [0.58, 0.735]];
  p.region({ poly: R(mesh), mat: VM.gap, inset: near ? 0.02 : 0, wall: VM.gap });
  if (b.lod === 2) { p.region({ poly: R(circle(LAMP.x, LAMP.y, LAMP.r, 5)), mat: VM.tail }); p.region({ poly: R([[-0.05, 0.16], [0.78, 0.16], [0.78, 0.33], [-0.05, 0.33]]), mat: VM.gap }); return; }
  if (near) for (const [y, x0, x1] of [[0.755, 0.55, 0.705], [0.778, 0.51, 0.69], [0.801, 0.47, 0.682], [0.824, 0.44, 0.679], [0.847, 0.41, 0.68]] as const) p.region({ poly: R([[x0, y], [x1, y], [x1, y + 0.005], [x0, y + 0.005]]), mat: VM.trim, inset: 0.014, wall: VM.gap, on: VM.gap });
  // under the bumper: a black opening on either side of the blue pod with the pipes, fins in it and a red lamp in its corner
  p.region({ poly: R([[-0.06, 0], [0.9, 0], [0.86, 0.17], [-0.06, 0.17]]), mat: VM.trim });
  const cave: V2[] = near ? [[0.215, 0.16], [0.235, 0.2], [0.262, 0.255], [0.31, 0.315], [0.38, 0.342], [0.5, 0.352], [0.64, 0.382], [0.765, 0.392], [0.81, 0.36], [0.83, 0.29], [0.82, 0.2], [0.79, 0.16]] : [[0.21, 0.16], [0.3, 0.325], [0.76, 0.39], [0.83, 0.3], [0.79, 0.16]];
  p.region({ poly: R(cave), mat: VM.gap, inset: near ? 0.06 : 0, wall: VM.trim });
  if (!near) return;
  p.region({ poly: R([[0.655, 0.305], [0.765, 0.312], [0.775, 0.37], [0.65, 0.362]]), mat: FINE.on ? FM.red : VM.red2, inset: 0.012, wall: VM.gloss });
  for (const x of [0.36, 0.48, 0.6]) p.region({ poly: R([[x, 0.13], [x + 0.013, 0.13], [x + 0.013, 0.24], [x, 0.255]]), mat: VM.gloss, inset: 0.01, wall: VM.trim });
  for (const x of [0, 0.128]) p.region({ poly: R(circle(x, 0.262, 0.055, 14)), mat: VM.gap, inset: 0.05, wall: VM.gap });
}

/** Headlamps: long and narrow, from the corner of the nose up along the wing. They lie in the upper surface: (x, z) seen from above. */
const outer: V2[] = [[0.6, -2.02], [0.684, -1.91], [0.73, -1.8], [0.765, -1.69], [0.788, -1.58], [0.794, -1.46], [0.78, -1.33]], inner: V2[] = [[0.525, -2.08], [0.568, -1.975], [0.608, -1.86], [0.648, -1.74], [0.684, -1.62], [0.72, -1.49], [0.755, -1.36]];
/** A place in the lamp: t from the nose back, f from its inner to its outer edge. */
const inLamp = (t: number, f: number): V2 => { const at = (l: V2[]): V2 => { const k = Math.min(l.length - 1.0001, t * (l.length - 1)), i = k | 0; return [mix(l[i]![0], l[i + 1]![0], k - i), mix(l[i]![1], l[i + 1]![1], k - i)]; }, a = at(inner), c = at(outer); return [mix(a[0], c[0], f), mix(a[1], c[1], f)]; };
function headLamp(b: Body, p: Patch, side: Side): void {
  const band = (t0: number, t1: number, f0: number, f1: number, n: number): V2[] => [...Array.from({ length: n + 1 }, (_, i) => inLamp(mix(t0, t1, i / n), f0)), ...Array.from({ length: n + 1 }, (_, i) => inLamp(mix(t1, t0, i / n), f1))];
  if (b.lod === 2) { p.region({ poly: band(0, 0.85, 0, 1, 1), mat: VM.head }); return; }
  const near = !b.lod;
  p.region({ poly: band(0, 1, 0, 1, near ? 10 : 3), mat: VM.housing, inset: near ? 0.006 : 0, wall: VM.gap });
  if (!near) { p.region({ poly: band(0.03, 0.8, 0.6, 0.9, 2), mat: VM.head }); p.region({ poly: band(0.06, 0.24, 0.15, 0.6, 1), mat: VM.head }); return; }
  // a line of light along the outer edge, the projector low in front, small lamps behind it, the indicator between
  p.region({ poly: band(0.02, 0.93, 0.8, 0.94, 12), mat: VM.head });
  const eye = (t: number, f: number, r: number, m: number, deep: number) => { const [x, z] = inLamp(t, f); p.region({ poly: circle(x, z, r, FINE.on ? 22 : 9, r * 1.25), mat: m, inset: 0.006 + deep, wall: VM.gloss }); };
  eye(0.15, 0.41, 0.043, VM.chrome, 0.002); eye(0.15, 0.41, 0.036, VM.gloss, 0.01); eye(0.15, 0.41, 0.029, VM.head, 0.004);
  for (const t of [0.36, 0.46, 0.555]) { eye(t, 0.42, 0.0165 - 0.006 * (t - 0.36), VM.chrome, 0.002); eye(t, 0.42, 0.012 - 0.006 * (t - 0.36), VM.lens, 0.003); }
  p.region({ poly: band(0.64, 0.86, 0.22, 0.62, 3), mat: flash[side]!, inset: 0.008 });
}

function top(b: Body, p: Patch, side: Side): void {
  headLamp(b, p, side);
  if (b.lod === 2) return;
  const near = !b.lod;
  // the slit at the foot of the lamp takes in air for the brakes; another one in the shoulder feeds the engine
  p.region({ poly: near ? [[0.36, -2.095], [0.43, -2.085], [0.512, -2.045], [0.553, -1.955], [0.54, -1.945], [0.49, -2.01], [0.42, -2.055]] : [[0.36, -2.095], [0.51, -2.045], [0.55, -1.95], [0.42, -2.055]], mat: VM.gap, inset: near ? 0.022 : 0, wall: VM.gloss });
  p.region({ poly: [[0.735, 1.0], [0.8, 1.06], [0.79, 1.17], [0.75, 1.13]], mat: VM.gap, inset: near ? 0.03 : 0, wall: VM.gloss });
  if (!near) return;
  for (const [x, z, r] of [[0.14, -1.8, 0.022], [0.44, -1.62, 0.02], [0.24, -1.36, 0.017], [0.5, -1.22, 0.018], [0.3, 0.02, 0.02], [0.1, 0.3, 0.017], [0.2, 1.25, 0.018], [0.18, 1.95, 0.02], [0.72, 1.55, 0.018]] as const) sparkle(p, cross(x, z, r));
  if (FINE.on) for (const [x, z, r] of [[0.34, -1.86, 0.036], [0.46, -1.3, 0.04], [0.42, 1.88, 0.036], [0.44, 0.2, 0.034]] as const) for (const q of dots(x, z, r)) sparkle(p, q);
  // the lid in front lies between the lamps; the one over the engine between the humps
  shut(p, [[-0.02, -2.13], [0.2, -2.12], [0.34, -2.1]]); shut(p, [[0.565, -1.935], [0.598, -1.84], [0.64, -1.72], [0.678, -1.595], [0.714, -1.46], [0.742, -1.33], [0.752, -1.2], [0.735, -1.08], [0.69, -0.985]]);
  shut(p, [[0.3, 0.93], [0.4, 1.02], [0.5, 1.3], [0.585, 1.7], [0.63, 2.05], [0.625, 2.12], [0.55, 2.15], [-0.02, 2.165]]);
  for (const z of [1.42, 1.53, 1.64]) p.region({ poly: [[0.3, z], [0.45, z - 0.035], [0.46, z + 0.005], [0.31, z + 0.042]], mat: VM.gap, inset: 0.018, wall: VM.gloss });
}

const LOOK: Look = {
  def: DEF, ends: 0.075, upper: 0.05, pitch: 0.2, pitchTop: 0.18, low: { chin: 0.115, tail: 0.15 }, paint: { body: VM.paint },
  window: { frame: 0.026, rear: [[0.6, 0.05], [0.5, 0.5], [0.36, 1]], pillars: [], trim: VM.gloss },
  doors: [[[-0.66, 0.848], [-0.71, 0.75], [-0.735, 0.6], [-0.72, 0.42], [-0.66, 0.29], [-0.52, 0.24], [-0.1, 0.235], [0.38, 0.24], [0.5, 0.28], [0.57, 0.4], [0.62, 0.55], [0.66, 0.7], [0.665, 0.81], [0.63, 0.885]]],
  screen: { pillar: 0.044, z0: -0.98, z1: -0.2, cowl: 0.06 },
  backlight: { pillar: 0.3, z0: 0.58, z1: 0.84, frit: 0.019 },
  belt(b, p, side) {
    wrap(b, p); nose(b, p, side); tail(b, p);
    if (b.lod) return;
    // black behind the side window, up to the hump; and where one takes hold of the door
    const at = (t: number, dz: number): V2 => { const z = mix(0.615, 0.375, t) + dz; return [z, mix(b.cs.beltY(z) + 0.012, b.crestY(z) - 0.03, t)]; };
    p.region({ poly: b.side([at(0.03, 0.012), at(0.35, 0.012), at(0.7, 0.012), at(0.97, 0.012), at(0.97, 0.06), at(0.7, 0.085), at(0.35, 0.1), at(0.03, 0.1)]), mat: VM.gloss });
    p.region({ poly: b.side([[0.44, 0.742], [0.47, 0.728], [0.55, 0.73], [0.585, 0.746], [0.55, 0.762], [0.47, 0.76]]), mat: VM.seam, inset: 0.012, wall: VM.seam });
  }, over(b, p, side) { top(b, p, side); },
};

export function purrari(lod: number): Geo {
  const g = new Geo(), b = buildBody(LOOK, lod, g), wheel = (r: number, w: number): WheelStyle => ({ r, w, rim: r - 0.082, kind: 'five', dark: true, polished: false, centre: VM.yellow });
  wheels(b, g, wheel(0.336, 0.25), wheel(0.352, 0.315), 0.812, pink);
  pair(g, (q, side) => tailLamp(q, b, side)); pipes(g, b);
  trimmings(b, g, { body: VM.paint, reg: 'PURRARI', mirror: { z: -0.45, y: 0.9, size: [0.2, 0.108, 0.115], mat: snow }, handles: { z: [], up: 0 }, plateF: 0.27, plateR: 0.475, sink: -0.008, wipers: { z0: -0.98, bow: 0.4, x: [[-0.5, 0.31], [0, 0.65]], blade: [0.6, 0.5] } });
  const lip = b.s.face(0, 0.882, true); stopLamp(g, lip.p, lip.n, 0.4, lod); return g;
}
