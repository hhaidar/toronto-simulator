/**
 * What a restaurant or bar puts out in the warm months: tables with chairs, high tables with stools, umbrellas without any brand, the wooden deck
 * and planters of a curb-lane café, an outdoor bar, a menu on a stand. Sizes are those of the seated clips (people-assets.ts): seat 0.45 with the
 * table edge 0.22 m before the hips, stool 0.75 with a top at 1.05. Placed by tools/data/patios.ts, shown by src/world/patios.ts.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { m4, type V2 } from '../../core/geo.ts';
import { Kit, type PropSpec } from './kit.ts';
import { patio_box, patio_heater, patio_rail } from './kerbside.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';
import { SHADE_PROPS } from './patio-shades.ts';
import { bistroChair, parasol } from './vendors.ts';
import { picnic_table } from './waterfront.ts';

const CANDLE = defineMaterial('patio.candle', { color: [0.9, 0.7, 0.45], rough: 0.3, emissive: [1, 0.55, 0.18], emit: 6, channel: Emit.Night, noSnow: true });
const BLOOM = defineMaterial('patio.bloom', { color: [0.78, 0.12, 0.26], rough: 0.8 }), TAU = Math.PI * 2;
/** Chairs of a table: how far from its middle. */ export const CHAIR = 0.6, STOOL = 0.53;

const foot = (k: Kit, top: number): void => { k.mat(P.charcoal).turn(0, 0, [[0.23, 0], [0.22, 0.015], [0.03, 0.05], [0.028, top - 0.04], [0.09, top - 0.02]], k.pick(14, 8, 5)); };
/** Plates, glasses and the little light of the evening on a top at height y. */
function laid(k: Kit, y: number, spots: V2[]): void {
  if (k.mid) k.mat(CANDLE).cyl([0, y, 0], [0, y + 0.07, 0], 0.028, 0.026, 8);
  if (!k.near) return;
  spots.forEach(([x, z], i) => {
    k.mat(P.white).turn(x, z, [[0.085, y + 0.001], [0.105, y + 0.012], [0.08, y + 0.008], [0, y + 0.008]], 10);
    if (i % 2) k.mat(P.frost).turn(x + 0.12, z + 0.03, [[0.026, y], [0.031, y + 0.12]], 8).mat(P.orange).turn(x + 0.12, z + 0.03, [[0.023, y + 0.003], [0.027, y + 0.08], [0, y + 0.081]], 8);
    else k.mat(P.frost).turn(x - 0.11, z + 0.04, [[0.022, y], [0.004, y + 0.008], [0.004, y + 0.08], [0.034, y + 0.115], [0.03, y + 0.165]], 8);
  });
}
const chairAt = (k: Kit, x: number, z: number, turn = 0): void => { k.move(x, 0, z, (q) => bistroChair(q, P.slat), Math.atan2(x, z) + turn); };
const spec = (build: PropSpec['build'], solid = 0.6, lodDist = [11, 32], maxDist = 150): PropSpec => ({ lodDist, maxDist, solid, build });

/** Two across from each other (along x). */
const two = spec((k) => {
  foot(k, 0.735); k.mat(P.greyWood).turn(0, 0, [[0.33, 0.71], [0.345, 0.725], [0.34, 0.74], [0, 0.74]], k.pick(20, 12, 7));
  for (const s of [-1, 1]) chairAt(k, s * CHAIR, 0); laid(k, 0.741, [[-0.17, 0], [0.17, 0]]);
});
const four = spec((k) => {
  foot(k, 0.73); k.mat(P.slat).box(0, 0.725, 0, 0.7, 0.03, 0.7, 0.008);
  for (const [x, z] of [[CHAIR, 0], [-CHAIR, 0], [0, CHAIR], [0, -CHAIR]] as const) chairAt(k, x, z); laid(k, 0.741, [[0.19, 0.02], [-0.19, -0.02], [0.02, 0.19], [-0.02, -0.19]]);
}, 0.9);
const stool = (q: Kit): void => {
  q.mat(P.charcoal).turn(0, 0, [[0.16, 0.72], [0.17, 0.74], [0, 0.75]], q.pick(14, 8, 6));
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4); q.tube([[Math.cos(a) * 0.12, 0.72, Math.sin(a) * 0.12], [Math.cos(a) * 0.23, 0, Math.sin(a) * 0.23]], 0.012, q.pick(5, 4, 3)); }
  if (q.mid) q.torus([0, 0.3, 0], [0, 1, 0], 0.2, 0.009, q.pick(18, 10, 8), 4);
};
const high = spec((k) => {
  foot(k, 1.04); k.mat(P.greyWood).turn(0, 0, [[0.29, 1.02], [0.3, 1.04], [0.29, 1.05], [0, 1.05]], k.pick(20, 12, 7));
  for (const s of [-1, 1]) k.move(s * STOOL, 0, 0, stool);
  laid(k, 1.051, [[-0.12, 0.05], [0.12, -0.05]]);
}, 0.75);

/** Out of use: the bare top and the chairs one on another under a cover. */
const stacked = (seats: number, round: boolean): PropSpec => spec((k) => {
  foot(k, 0.73); if (round) k.mat(P.greyWood).turn(0, 0, [[0.34, 0.72], [0.34, 0.74], [0, 0.74]], k.pick(18, 10, 6)); else k.mat(P.slat).box(0, 0.725, 0, 0.7, 0.03, 0.7, 0.008);
  k.move(CHAIR, 0, 0, (q) => { for (let i = 0; i < (q.near ? seats : 1); i++) q.move(0, i * 0.085, i * 0.012, (c) => bistroChair(c, P.slat)); q.mat(P.charcoal).prism('y', q.rr(0.47, 0.5, 0.1, 2), 0.5, 0.86 + seats * 0.085, { scale: 0.8 }); });
}, 0.8);

const umbrella = (cloth: number): PropSpec => spec((k) => {
  k.mat(P.charcoal).cyl([0, 0.74, 0], [0, 2.5, 0], 0.02, 0.02, k.pick(8, 6, 4), false); parasol(k, { r: 1.05, y0: 2.12, y1: 2.5, n: 8, cloth: [cloth], frill: 0.1, vent: 0.22 }); k.mat(P.slat).ball([0, 2.61, 0], [0.025, 0.04, 0.025], 7, 5);
}, 0, [16, 50], 220);
const furled = spec((k) => { k.mat(P.charcoal).cyl([0, 0.74, 0], [0, 2.45, 0], 0.02, 0.02, k.pick(8, 6, 4), false); k.mat(P.clothCream).turn(0, 0, [[0.03, 1.35], [0.13, 1.6], [0.09, 2.0], [0.02, 2.42]], k.pick(12, 8, 5)); k.mat(P.charcoal).torus([0, 1.75, 0], [0, 1, 0], 0.115, 0.012, 12, 4); }, 0, [16, 50], 160);

/** What stands on a picnic table while guests are served. */
const picnicLaid = spec((k) => { k.move(0.2, 0, 0, (q) => laid(q, 0.765, [[0.22, 0.2], [0.22, -0.2], [-0.62, 0.2], [-0.62, -0.2]])); }, 0, [11, 32], 60);

/** 1.9 m of the wooden floor of a curb-lane café, its top level with the sidewalk (at y = 0). Local x along the kerb. */
export const DECK = { long: 1.9, wide: 2.1 };
const deck = spec((k) => {
  if (!k.near) { k.mat(P.greyWood).slab(0, -0.145, 0, 0, DECK.long, DECK.wide, 0); return; }
  k.mat(P.charcoal).slab(0, -0.145, -0.04, 0, DECK.long - 0.04, DECK.wide - 0.04, 0);
  k.mat(P.greyWood); for (let i = 0; i < 14; i++) k.plank(0, -0.02, -DECK.wide / 2 + (i + 0.5) * (DECK.wide / 14), DECK.long, 0.04, DECK.wide / 14 - 0.012, i);
}, 0, [20, 60], 200);
/** Planter that keeps the cars off: timber box on a black plinth, grasses on top. */
const planter = spec((k) => {
  k.mat(P.charcoal).slab(0, 0, 0.1, 0, 0.92, 0.34, 0.01); k.mat(P.slat).slab(0, 0.1, 0.62, 0, 0.9, 0.32, 0.012); k.mat(P.mulch).slab(0, 0.6, 0.63, 0, 0.84, 0.26, 0, 'y');
  if (k.near) for (let i = 0; i < 3; i++) k.plant(i % 2 ? 'boxwood' : 'grass', -0.28 + i * 0.28, 0.62, 0, 0.36, 3, i + 2, 0.05); else k.mat(P.plant).slab(0, 0.62, 0.86, 0, 0.82, 0.24, 0);
}, 0);
/** Tall square tub with flowers, as pubs put them along a rail. */
const tub = spec((k) => {
  k.mat(P.charcoal).slab(0, 0, 0.7, 0, 0.36, 0.36, 0.012); k.mat(P.mulch).slab(0, 0.68, 0.705, 0, 0.31, 0.31, 0, 'y'); if (!k.near) { k.mat(P.plant).slab(0, 0.7, 0.95, 0, 0.3, 0.3, 0); return; }
  k.plant('boxwood', 0, 0.69, 0, 0.3, 3, 1, 0.05).plant('accent', 0.06, 0.69, 0.05, 0.26, 3, 2, 0.1).plant('trailing', -0.1, 0.45, 0.17, 0.2, 1, 0, 0.05); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.05 + (i % 3) * 0.045; k.mat(i % 3 ? BLOOM : P.orange).ball([Math.cos(a) * q, 0.98 + ((i * 5) % 4) * 0.03, Math.sin(a) * q], [0.03, 0.02, 0.03], 6, 4); }
}, 0.2, [12, 40]);
/** Post that holds the strings of bulbs. */
const post = spec((k) => { k.mat(P.charcoal).slab(0, 0, 0.05, 0, 0.26, 0.26, 0.008).cyl([0, 0.04, 0], [0, 2.75, 0], 0.028, 0.022, k.pick(8, 5, 4)); }, 0.12, [20, 60], 160);
const menu = spec((k) => {
  k.mat(P.charcoal).turn(0, 0, [[0.18, 0], [0.17, 0.02], [0.02, 0.04], [0.018, 1.02]], k.pick(10, 7, 5));
  k.at(m4.mul(m4.translate(0, 1.15, 0), m4.rotX(0.3)), (q) => {
    q.mat(P.charcoal).box(0, 0, 0, 0.42, 0.34, 0.03, 0.006); if (!q.near) return;
    q.front(0, 0, -0.017, (c) => { c.mat(P.cream).rect(-0.185, -0.145, 0.37, 0.29); c.mat(P.ink); text(c, 'MENU', 0, 0.07, 0.055, { align: 'c', weight: 1.4 }); for (let i = 0; i < 5; i++) c.rect(-0.14, 0.02 - i * 0.033, 0.2 + (i % 2) * 0.04, 0.007).rect(0.11, 0.02 - i * 0.033, 0.035, 0.007); });
  });
}, 0.2, [9, 28], 80);
/** Outdoor bar: a counter with taps and bottles; staff stand behind it at +z. */
const bar = spec((k) => {
  k.mat(P.slat).slab(0, 0.06, 1.0, 0, 2.0, 0.5, 0.015); k.mat(P.charcoal).slab(0, 0, 0.06, 0, 1.94, 0.44, 0); k.mat(P.greyWood).slab(0, 1.0, 1.05, 0, 2.12, 0.6, 0.01);
  if (!k.mid) return;
  for (let i = 0; i < 3; i++) { k.mat(P.stainless).cyl([-0.55 + i * 0.13, 1.05, 0.05], [-0.55 + i * 0.13, 1.36, 0.05], 0.018, 0.018, 7); k.mat(P.black).box(-0.55 + i * 0.13, 1.4, 0.05, 0.035, 0.1, 0.035, 0.004); }
  for (let i = 0; i < 8; i++) k.mat([P.green, P.frost, P.orange, P.blue][i % 4]!).turn(0.1 + i * 0.11, 0.13, [[0.036, 1.05], [0.036, 1.24], [0.013, 1.3], [0.013, 1.36], [0, 1.362]], k.pick(9, 6, 5));
  for (const x of [-0.7, 0.7]) k.mat(CANDLE).cyl([x, 1.05, -0.18], [x, 1.12, -0.18], 0.028, 0.026, 8);
}, 0);

/** What a set table falls apart into when a car runs into it (src/world/knocked.ts): its pieces, and where they stand in it. */
export const PATIO_PIECES: Record<string, PropSpec> = {
  two: spec((k) => { foot(k, 0.735); k.mat(P.greyWood).turn(0, 0, [[0.33, 0.71], [0.345, 0.725], [0.34, 0.74], [0, 0.74]], k.pick(20, 12, 7)); }), four: spec((k) => { foot(k, 0.73); k.mat(P.slat).box(0, 0.725, 0, 0.7, 0.03, 0.7, 0.008); }),
  high: spec((k) => { foot(k, 1.04); k.mat(P.greyWood).turn(0, 0, [[0.29, 1.02], [0.3, 1.04], [0.29, 1.05], [0, 1.05]], k.pick(20, 12, 7)); }), chair: spec((k) => bistroChair(k, P.slat)), stool: spec(stool),
};
const round = (list: readonly (readonly [number, number])[]) => list.map(([x, z]) => ({ look: 'chair', x, z, yaw: Math.atan2(x, z) })), CENTRE = { x: 0, z: 0, yaw: 0 };
export const PATIO_SETS: Record<string, readonly { look: string; x: number; z: number; yaw: number }[]> = {
  two: [{ look: 'two', ...CENTRE }, ...round([[CHAIR, 0], [-CHAIR, 0]])], four: [{ look: 'four', ...CENTRE }, ...round([[CHAIR, 0], [-CHAIR, 0], [0, CHAIR], [0, -CHAIR]])], high: [{ look: 'high', ...CENTRE }, { look: 'stool', x: STOOL, z: 0, yaw: 0 }, { look: 'stool', x: -STOOL, z: 0, yaw: 0 }],
};

/** Models by the name they have in patios.json. */
export const PATIO_PROPS: Record<string, PropSpec> = {
  two, four, high, two_shut: stacked(2, true), four_shut: stacked(4, false), high_shut: stacked(0, true),
  um_cream: umbrella(P.clothCream), um_navy: umbrella(P.clothNavy), um_red: umbrella(P.clothRed), um_yellow: umbrella(P.clothYellow), um_shut: furled,
  deck, planter, tub, post, menu, bar, rail: patio_rail, box: patio_box, heater: patio_heater, picnic: picnic_table, picnic_laid: picnicLaid, ...SHADE_PROPS,
};
