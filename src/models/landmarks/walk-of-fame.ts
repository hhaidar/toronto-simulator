/**
 * Canada's Walk of Fame, King Street West between John and Simcoe: black slabs three feet square in the pavement, each with a star of pale granite that is
 * half a maple leaf, and the name of an honouree. On the real ones the name is a copy of the signature; here it is set in plain capitals.
 */
import { Geo, m4, type V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { clean, Face, lookFrom, rect, sheet, slab, TAU, text, textWidth } from './kit.ts';
import { L } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const OX = -560, OZ = -158.7, S = 0.914, /** the slabs lie this high; the pavement is at 0.15 */ TOP = 0.157;
const SLAB = defineMaterial('lm.wf.slab', { color: [0.034, 0.035, 0.039], rough: 0.32 }), PALE = defineMaterial('lm.wf.pale', { color: [0.66, 0.645, 0.61], rough: 0.5 });

/** Rows of slabs: first x, step, z, which side of the street; [first line, second line], '' = the plaque in two languages. */
const ROWS: { x: number; step: number; z: number; south: boolean; names: [string, string][] }[] = [
  { x: -656, step: 4.1, z: -167.7, south: false, names: [['', ''], ['NORMAN', 'JEWISON'], ['KAREN', 'KAIN'], ['CHRISTOPHER', 'PLUMMER'], ['JOHN', 'CANDY'], ['JONI', 'MITCHELL'], ['GORDON', 'LIGHTFOOT'], ['ANNE', 'MURRAY'], ['MICHAEL J.', 'FOX'], ['LESLIE', 'NIELSEN']] },
  { x: -534.3, step: 5.55, z: -167.6, south: false, names: [['PIERRE', 'BERTON'], ['BARBARA ANN', 'SCOTT'], ['MAUREEN', 'FORRESTER'], ['WILLIAM', 'SHATNER'], ['MARGARET', 'ATWOOD'], ['MONTY', 'HALL'], ['ALEX', 'COLVILLE'], ['', '']] },
  { x: -668.6, step: 5.6, z: -149.9, south: true, names: [['', ''], ['BRYAN', 'ADAMS'], ['NEIL', 'YOUNG'], ['THE', 'GUESS WHO'], ['THE TRAGICALLY', 'HIP'], ['MICHAEL', 'BUBLÉ'], ['RACHEL', 'MCADAMS'], ['ALAN', 'THICKE'], ['BOB', 'EZRIN']] },
  { x: -457.5, step: 4.2, z: -149.4, south: true, names: [['', ''], ['WAYNE', 'GRETZKY'], ['BOBBY', 'ORR'], ['GORDIE', 'HOWE'], ['JACQUES', 'VILLENEUVE'], ['HAYLEY', 'WICKENHEISER'], ['CHRISTINE', 'SINCLAIR'], ['SCOTTY', 'BOWMAN']] },
];

/** Star of our own: five lobes with a tooth on either side, like the lobes of a maple leaf. */
const STAR: V2[] = Array.from({ length: 5 }, (_, k): V2[] => ([[-27, 0.5], [-15, 0.74], [-10.5, 0.66], [0, 1], [10.5, 0.66], [15, 0.74], [27, 0.5], [36, 0.37]] as V2[]).map(([a, r]): V2 => { const q = TAU / 4 + ((k * 72 + a) / 360) * TAU; return [Math.cos(q) * r * 0.3, Math.sin(q) * r * 0.3]; })).flat();

/** Line of capitals, centred; É keeps its accent. */
function line(g: Geo, f: Face, t: string, u: number, v: number, high: number, width: number, d: number): void {
  const bare = t.replaceAll('É', 'E'), W = 0.13, one = textWidth(bare, 1, W), h = Math.min(high, width / one), x = u - (one * h) / 2; text(g, f, bare, u, v, h, { center: true, d, weight: W, face: PALE });
  [...t].forEach((c, i) => { if (c !== 'É') return; const a = x + (textWidth(bare.slice(0, i + 1), 1, W) - textWidth('E', 1, W) * 0.62) * h; g.use(PALE); g.quad(f.p(a, v + h * 1.1, d), f.p(a + h * 0.14, v + h * 1.1, d), f.p(a + h * 0.34, v + h * 1.34, d), f.p(a + h * 0.18, v + h * 1.34, d)); });
}

function build(hi: boolean): Geo {
  const g = new Geo(), flat = m4.rotX(-Math.PI / 2), f = Face.from(-S / 2, 0, S / 2, 0), c = S / 2;
  for (const r of ROWS) r.names.forEach(([a, b], i) => {
    const p = new Geo(), plaque = !b; p.use(plaque ? L.bronze : SLAB); if (hi) slab(p, f, 0, -c, S, c, 0.1, TOP, ''); else sheet(p, f, rect(0, -c, S, c), [], TOP);
    if (hi && plaque) { sheet(p, f, STAR.map(([x, y]): V2 => [c + x * 0.72, 0.2 + y * 0.72]), [], TOP + 0.003); ["CANADA'S", 'WALK OF FAME'].forEach((t, k) => line(p, f, t, c, -0.075 - k * 0.1, 0.07, S - 0.12, TOP + 0.003)); ['ALLÉE DES', 'CÉLÉBRITÉS', 'CANADIENNES'].forEach((t, k) => line(p, f, t, c, -0.262 - k * 0.075, 0.046, S - 0.2, TOP + 0.003)); }
    else if (hi) { p.use(PALE); sheet(p, f, STAR.map(([x, y]): V2 => [c + x, 0.115 + y]), [], TOP + 0.003); line(p, f, a, c, -0.265, 0.075, S - 0.12, TOP + 0.003); line(p, f, b, c, -0.385, 0.075, S - 0.12, TOP + 0.003); }
    g.append(p, m4.mul(m4.translate(r.x + i * r.step - OX, 0, r.z - OZ), m4.mul(m4.rotY(r.south ? Math.PI : 0), flat)));
  });
  return clean(g);
}

export const walkOfFame: LandmarkDef = {
  id: 'walk-of-fame', name: "Canada's Walk of Fame", blurb: 'Stars of granite in the pavement of King Street for singers, actors, writers and hockey players, laid since 1998.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-640, -165.4, -636, -170),
  build: () => ({ geo: build(true), far: build(false), solid: [] }),
};
