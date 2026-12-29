/** People far away: a few faces each, from two to four in a group as they walk at the fair. Nearby the figures of the city take their places (world/fair.ts). Front to -z, feet on y = 0. */
import { defineMaterial } from '../../core/materials.ts';
import { Geo, m4 } from '../../core/geo.ts';
import { F } from './mats.ts';

const top = defineMaterial('fair.top', { color: [1, 1, 1], rough: 0.8, tint: true }), denim = defineMaterial('fair.folk.denim', { color: [0.1, 0.14, 0.24], rough: 0.85 });
/** What most of them wear, and now and then something bright. */
export const TOPS: readonly number[] = [0x1d1d20, 0xd9d8d2, 0x2a3142, 0x8b8d90, 0xc9b999, 0x1a1a1c, 0xe4e3de, 0x55585e, 0x39424f, 0xb3aa98, 0x23262e, 0x6f8aa6, 0xf0efea, 0x43403c, 0xa33a38, 0xd68ba0];
const other = [F.shirt[0]!, F.shirt[5]!, F.shirt[1]!, F.grey, F.cream, F.black], legs = [denim, F.black, F.straw, F.grey];
/** Tapering box without a bottom. */
function post(g: Geo, y0: number, y1: number, w0: number, d0: number, w1: number, d1: number, lid: boolean): void {
  const a = [[-w0, -d0], [w0, -d0], [w0, d0], [-w0, d0]] as const, b = [[-w1, -d1], [w1, -d1], [w1, d1], [-w1, d1]] as const; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad([a[j]![0], y0, a[j]![1]], [a[i]![0], y0, a[i]![1]], [b[i]![0], y1, b[i]![1]], [b[j]![0], y1, b[j]![1]]); }
  if (lid) g.quad([b[0]![0], y1, b[0]![1]], [b[3]![0], y1, b[3]![1]], [b[2]![0], y1, b[2]![1]], [b[1]![0], y1, b[1]![1]]);
}
function one(g: Geo, k: number, hi: boolean, small: number): void {
  const h = small; if (hi) for (const s of [-1, 1]) { const o = new Geo(); o.use(legs[(k * 3 + 1) % 4]!); post(o, 0, 0.84 * h, 0.05, 0.06, 0.085, 0.085, false); g.append(o, m4.translate(s * 0.095, 0, s * (k % 2 ? 0.16 : -0.14) * h)); } else { g.use(legs[(k * 3 + 1) % 4]!); post(g, 0, 0.86 * h, 0.12, 0.1, 0.16, 0.1, false); }
  g.use(k === 0 ? top : other[(k * 5 + 1) % 6]!); post(g, 0.82 * h, 1.45 * h, 0.17, 0.11, 0.215, 0.1, true); if (hi) { g.use(F.skin[(k * 7 + 2) % 4]!); for (const s of [-1, 1]) { const o = new Geo(); o.use(F.skin[(k * 7 + 2) % 4]!); post(o, 0, 0.36 * h, 0.03, 0.035, 0.04, 0.04, false); g.append(o, m4.translate(s * 0.25, 0.8 * h, 0)); } }
  g.use(F.skin[(k * 7 + 2) % 4]!); post(g, 1.45 * h, 1.66 * h, 0.06, 0.07, 0.085, 0.1, false); g.use(F.hair[(k * 2 + 1) % 3]!); post(g, 1.62 * h, 1.74 * h, 0.095, 0.11, 0.06, 0.07, true);
}
/** `many` of them, 1 to 4, `look` 0 or 1. From three on a child may be among them. */
export function folk(many: number, look: number, hi: boolean): Geo { const g = new Geo(); for (let m = 0; m < many; m++) { const o = new Geo(), wide = many < 4; one(o, look * 4 + m, hi, m === 2 && look ? 0.72 : 0.93 + 0.05 * ((m * 5 + look * 3) % 3)); g.append(o, m4.translate(wide ? (m - (many - 1) / 2) * 0.62 : ((m % 2) - 0.5) * 0.72, 0, wide ? 0.12 * m : Math.floor(m / 2) * 0.85)); } return g; }
