/** Toronto's sky-blue Spider, roof up. The stripes run in one piece from each door around to the middle of the bumper. */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { type Body, buildBody, type Look, pair, type Side } from './kit/body.ts';
import { blink, circle, grille, lamp, trimmings, wheels } from './kit/features.ts';
import { FINE } from './kit/fine.ts';
import { VM } from './kit/mats.ts';
import { stopLamp, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { ramp } from './kit/math.ts';
import { SUPERCAR_LOOK } from './supercar.ts';

const vinyl = (name: string, color: [number, number, number]) => defineMaterial('vehicle.purrari.' + name, { color, rough: 0.05, body: true });
const pink = vinyl('pink', [1, 0.35, 0.63]), ink = vinyl('ink', [0.055, 0.025, 0.13]), snow = vinyl('white', [0.98, 0.99, 1]);
const rainbow = [vinyl('red', [0.97, 0.06, 0.17]), VM.orange, VM.yellow, vinyl('green', [0.06, 0.77, 0.29]), VM.blue, vinyl('violet', [0.39, 0.08, 0.66])];

/** A white kitten in pink headphones. Each outline is cut into the door skin so it follows the curve without a second surface. */
function kitten(b: Body, p: Patch): void {
  const draw = (mat: number, points: V2[]) => p.region({ mat, poly: b.side(points.map(([x, y]) => [-0.48 + x * 0.034, 0.78 - y * 0.034])) });
  const box = (m: number, x: number, y: number, w: number, h: number) => draw(m, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  if (b.lod) {
    box(ink, 0, 4, 18, 9); box(pink, 1, 5, 16, 7); draw(snow, [[3, 1], [6, 4], [12, 4], [15, 1], [15, 14], [3, 14]]);
    box(ink, 5, 8, 2, 2); box(ink, 11, 8, 2, 2); return;
  }
  draw(ink, [[0, 6], [1, 6], [1, 4], [2, 4], [2, 0], [5, 0], [5, 1], [6, 1], [6, 2], [12, 2], [12, 1], [13, 1], [13, 0], [16, 0], [16, 4], [17, 4], [17, 6], [18, 6], [18, 12], [17, 12], [17, 13], [15, 13], [15, 14], [13, 14], [13, 15], [5, 15], [5, 14], [3, 14], [3, 13], [1, 13], [1, 12], [0, 12]]);
  draw(snow, [[3, 1], [5, 1], [5, 2], [6, 2], [6, 3], [12, 3], [12, 2], [13, 2], [13, 1], [15, 1], [15, 6], [14, 6], [14, 13], [13, 13], [13, 14], [5, 14], [5, 13], [4, 13], [4, 6], [3, 6]]);
  box(pink, 6, 3, 6, 1);
  for (const x of [1, 15]) box(pink, x, 7, 2, 5);
  for (const x of [4, 12]) { box(pink, x, 3, 2, 2); box(pink, x, 10, 2, 1); }
  for (const x of [6, 11]) box(ink, x, 7, 1, 2);
  box(pink, 8, 9, 2, 1); box(ink, 8, 10, 2, 1); box(ink, 6, 10, 1, 1); box(ink, 11, 10, 1, 1); box(ink, 7, 11, 1, 1); box(ink, 10, 11, 1, 1);
}

function star(p: Patch, x: number, y: number, r: number): void {
  p.region({ mat: snow, poly: [[-1, 0], [0, 0], [0, -1], [1, -1], [1, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2], [0, 1], [-1, 1]].map(([a, c]) => [x + (a! - 0.5) * r, y + (c! - 0.5) * r]) });
}

function wrap(b: Body, p: Patch): void {
  if (b.lod === 2) return;
  const s = b.s;
  // Skip the part hidden by the rear wheel. At street distance the six bands merge into three.
  const colours = b.lod ? [rainbow[0]!, VM.yellow, rainbow[4]!] : rainbow;
  for (const [start, end] of [[s.uz(0.04), s.uz(1.22)], [s.uz(1.62), s.uEnd + 0.04]] as const) {
    const edge = (i: number): V2[] => {
      const y = 0.695 - i * 0.309 / colours.length, line: V2[] = [[start, y]];
      if (!b.lod) for (let u = start + 0.15, step = 1; u < end - 0.02; u += 0.15, step++) line.push([u, line.at(-1)![1]], [u, y - (step % 2) * 0.025]);
      line.push([end, line.at(-1)![1]]); return line;
    };
    colours.forEach((mat, i) => p.region({ mat, on: VM.paint, poly: [...edge(i), ...edge(i + 1).reverse()] }));
  }
  kitten(b, p);
  if (b.lod) return;
  for (const [z, y, r] of [[-1.97, 0.29, 0.022], [-0.76, 0.58, 0.023], [-0.6, 0.325, 0.015], [0.28, 0.79, 0.018], [0.39, 0.31, 0.021], [0.84, 0.79, 0.023], [1.22, 0.84, 0.014], [1.89, 0.75, 0.017], [1.91, 0.275, 0.016]] as const) star(p, s.uz(z, y), y, r);
  star(p, s.uEnd - 0.27, 0.8, 0.021);
}

function nose(b: Body, p: Patch, side: Side): void {
  if (b.lod < 2) grille(b, p, [[0, 0.19], [0.64, 0.19], [0.73, 0.28], [0.64, 0.35], [0, 0.35]], [{ y: 0.23, h: 0.018, x: 0.66, rise: 0.035, mat: VM.gloss, in: 0.012 }]);
  lamp(b, p, side, {
    u0: b.s.ux(0.52, 0.52), u1: b.s.uz(-1.44), base: VM.housing, top: (u) => b.crestU(u) - 0.02, h: (t) => 0.105 - 0.076 * t,
    glow: [{ t: [0.08, 0.95], f: [0.69, 0.92], mat: VM.head, n: 9 }, { t: [0.46, 0.65], f: [0.12, 0.38], mat: 'blink' }],
    eyes: [[0.18, 0.4, 0.028]], block: { t: [0.02, 0.75], f: [0.2, 0.9], mat: VM.head },
  });
  if (!b.lod) p.region({ poly: b.side([[-1.94, 0.415], [-1.75, 0.415], [-1.75, 0.44], [-1.94, 0.44]]), mat: VM.orange });
}

function tail(b: Body, p: Patch, side: Side): void {
  const near = !b.lod, n = near ? (FINE.on ? 20 : 12) : b.lod === 1 ? 7 : 4;
  if (b.lod < 2) p.region({ poly: b.rear([[0.36, 0.875], [0.84, 0.84], [0.83, 0.735], [0.54, 0.73], [0.46, 0.755]]), mat: VM.gap, inset: near ? 0.023 : 0 });
  const disc = (x: number, y: number, r: number, mat: number, inset = 0) => p.region({ poly: b.rear(circle(x, y, r, n)), mat, inset, wall: VM.gloss });
  disc(0.755, 0.812, 0.088, VM.tail, near ? -0.015 : 0);
  if (b.lod === 2) return;
  disc(0.755, 0.812, 0.053, VM.lens, -0.016);
  if (near) { disc(0.755, 0.812, 0.035, blink(side), -0.016); disc(0.755, 0.812, 0.021, VM.back, -0.016); }
  p.region({ poly: b.rear([[-0.03, 0.2], [0.21, 0.2], [0.29, 0.13], [0.76, 0.13], [0.7, 0.41], [0.29, 0.36], [0.18, 0.37], [-0.03, 0.37]]), mat: VM.trim });
  for (const x of [0, 0.124]) {
    disc(x, 0.287, x ? 0.057 : 0.05, VM.steel);
    disc(x, 0.287, x ? 0.049 : 0.042, VM.gap, near ? 0.055 : 0);
  }
  if (near) { // silver cat badge, in two halves
    p.region({ poly: b.rear([[-0.01, 0.76], [0.035, 0.778], [0.046, 0.837], [0.02, 0.819], [-0.01, 0.819]]), mat: VM.chrome, inset: -0.005 });
  }
}

const SPIDER: Look = {
  ...SUPERCAR_LOOK, ends: 0.09, upper: 0.08, pitch: 0.22, pitchTop: 0.21,
  // A short rear window between the two raised shoulders, then the flat engine lid.
  def: {
    ...SUPERCAR_LOOK.def,
    roof: [[-0.4, 1.115], [-0.1, 1.17], [0.25, 1.196], [0.63, 1.19], [0.98, 1.1]],
    back: { a: [0.58, 1.19], b: [0.92, 0.955], sag: 0.006, bow: 0.04, soft: 0.065 },
    relief: { top: (x, z) => 0.18 * ramp(0.55, 0.93, z) * ramp(1.86, 0.9, z) * ramp(0.36, 0.57, x) },
  },
  backlight: { pillar: 0.22, z0: 0.606, z1: 0.92, frit: 0.019 },
  belt(b, p, side) {
    wrap(b, p); nose(b, p, side); tail(b, p, side);
    if (!b.lod) p.region({ poly: b.side([[0.39, 0.737], [0.52, 0.748], [0.52, 0.77], [0.39, 0.76]]), mat: VM.seam, inset: 0.01 });
  },
  over(b, p) {
    if (b.lod) return;
    for (const [x, z, r] of [[0.12, -1.42, 0.022], [0.41, -1.75, 0.021], [0.54, -1.14, 0.014], [0.36, 0.1, 0.024], [0.29, 1.7, 0.017]] as const) star(p, x, z, r);
    for (const z of [1.32, 1.43, 1.54]) p.region({ poly: [[0.48, z], [0.63, z - 0.03], [0.63, z + 0.01], [0.48, z + 0.04]], mat: VM.gap, inset: 0.018 });
  },
};

export function purrari(lod: number): Geo {
  const g = new Geo(), b = buildBody(SPIDER, lod, g), wheel = (r: number, w: number): WheelStyle => ({ r, w, rim: r - 0.082, kind: 'five', dark: true, polished: false, centre: VM.yellow });
  const front = wheel(0.336, 0.25), rear = wheel(0.352, 0.315);
  if (!lod) g.use(VM.trim).box(0, 0.285, -2.268, 0.28, 0.119, 0.052); // plate bracket in the grille
  // The calipers stay still behind the turning spokes. The finest wheels already have their own.
  if (!lod && !FINE.on) pair(g, (q) => {
    q.use(pink).box(b.d.track + 0.035, front.r + 0.15, b.d.zF + 0.035, 0.035, 0.064, 0.16);
    q.box(0.85, rear.r, b.d.zR - 0.15, 0.035, 0.18, 0.064);
  });
  wheels(b, g, front, rear, 0.812, pink);
  trimmings(b, g, { body: VM.paint, reg: 'PURRARI', mirror: { z: -0.45, y: 0.9, size: [0.2, 0.108, 0.115], mat: snow }, handles: { z: [], up: 0 }, plateF: 0.285, plateR: 0.54, sink: -0.008, wipers: { z0: -0.98, bow: 0.4, x: [[-0.5, 0.31], [0, 0.65]], blade: [0.6, 0.5] } });
  const foot = b.s.over(0, 2.04); stopLamp(g, foot.p, foot.n, 0.42, lod); return g;
}
