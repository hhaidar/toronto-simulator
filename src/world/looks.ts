/**
 * Who appears on the street and in which colours, so that nobody meets their double: whoever is new gets a body that nobody nearby has, and where the same body is about
 * already, other hair, another skin and other clothes than all the others who have it. The colours of upper and lower garment, hair and skin travel as four numbers in the
 * word that the graphics chip gets for everybody anyway (`look` in crowd_types.wgsl); looks.wgsl paints them onto the picture with the help of wear.webp (tools/people/wear.ts).
 *
 * Everything follows from the id of a person and from who is there when they appear. From then on they stay as they are, also when they come out of a shop again.
 * Free of the engine, so that tools can count lookalikes with it (tools/people/doubles.ts).
 */
import { WHO } from '../sim/types.ts';
import { FAN_BLUE, tasteOf, wearsBlue } from './company.ts';
import { ALONE, GOTH, gothColours, gothsOf, rare, whichGoth, type Goth } from './goth.ts';
import { strips } from './shirtless.ts';
import type { PeopleAssets, PersonModel } from './people-assets.ts';

/** Which colours suit a garment. */
export type TopKind = 'suit' | 'blazer' | 'knit' | 'tee' | 'blouse' | 'shirt' | 'summer' | 'dress' | 'leather' | 'jacket' | 'denim' | 'robe' | 'none';
export type LegsKind = 'denim' | 'cloth' | 'chino' | 'scarf' | 'none';
/** What tools/people/wear.ts measured in a picture: mean colours in linear light. */
export interface Worn { top: { kind: TopKind; mean: [number, number, number] }; legs: { kind: LegsKind; mean: [number, number, number] }; /** null for somebody bald or under a hat */ hair: [number, number, number] | null; /** `hair` is the cloth of a dastar and takes its colour from DASTARS */ dastar?: true; skin: [number, number, number]; /** old enough to be grey */ grey: number; /** how much of the arms and of the legs is bare, 0..1 */ bare?: [arms: number, legs: number]; /** where the picture shows the face (left, top), how high a band around the neck lies, metres, and which small picture has lips and eyes, see tools/people/makeup.ts */ paint?: [left: number, top: number, neck: number, cell: number] }
type RGB = readonly [number, number, number];

const lin = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), rgb = (h: number): RGB => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
/** Colour; the garments it is worn as, `:her` where only women do; how often in the warm and in the cold season. */
type Dye = readonly [hex: number, worn: string, warm: number, cold: number];
/** Upper garments. Number 0 is the garment as it was photographed. */
export const TOPS: readonly Dye[] = [
  [0, 'suit blazer knit tee blouse shirt summer dress leather jacket denim robe', 1.6, 1.6],
  [0x1c1c1f, 'suit blazer knit tee blouse shirt summer dress leather jacket denim robe', 1, 1.7], [0x33363b, 'suit blazer knit tee blouse shirt summer dress jacket denim robe', 0.9, 1.4], [0x1f2a44, 'suit blazer knit tee blouse shirt summer dress jacket robe', 1, 1.4], [0x6a6d72, 'suit blazer knit tee blouse shirt summer dress leather jacket robe', 1, 1], [0xa2a5a8, 'suit blazer knit tee shirt jacket denim', 1, 0.7],
  [0xf1f0ec, 'tee blouse shirt summer dress knit denim blazer:her', 1.9, 0.6], [0xe6ddcc, 'knit blouse summer suit:her blazer:her tee', 1, 0.8], [0xc8b79a, 'knit blazer leather jacket suit:her robe', 0.8, 0.9], [0xb08a5c, 'knit blazer jacket suit:her', 0.4, 1.2], [0x8a4f2a, 'leather', 0.8, 1], [0x3e3029, 'suit knit leather blazer jacket', 0.4, 1], [0x5f4634, 'knit jacket robe dress', 0.4, 0.9],
  [0x5a1f2b, 'suit:her blazer:her knit leather blouse dress jacket robe', 0.5, 1.2], [0x8e2233, 'knit blouse dress tee', 0.6, 1.1], [0xb3262c, 'tee jacket summer dress knit blouse:her', 1, 0.8], [0xe5785f, 'tee summer dress blouse', 1.3, 0.2], [0xd9772b, 'tee jacket', 0.5, 0.4], [0xb85c3a, 'summer dress knit tee', 0.9, 0.7], [0xe8c34a, 'tee summer dress', 0.9, 0.2], [0xb98a2b, 'knit dress jacket', 0.4, 0.9],
  [0x5f6440, 'tee jacket shirt leather knit denim', 0.8, 1], [0x2f4a3a, 'knit suit:her jacket shirt dress', 0.5, 1], [0x9db59a, 'tee blouse summer knit shirt', 1, 0.4], [0x1f6b52, 'blouse dress summer tee', 0.9, 0.6], [0xa9d6c0, 'tee summer blouse', 1, 0.15], [0x2e9c9e, 'tee summer dress', 0.9, 0.2], [0x23505e, 'knit blouse blazer:her dress jacket', 0.6, 1],
  [0x8db7d8, 'tee summer dress blouse shirt', 1.2, 0.3], [0xb5cbe3, 'shirt blouse', 1.7, 1.2], [0x4c6c90, 'shirt denim blouse tee', 1.1, 0.8], [0x5f7690, 'blazer suit knit denim', 0.8, 0.7], [0x2c4fa0, 'tee jacket summer dress', 0.9, 0.6], [0x7f9cbb, 'denim shirt', 1.2, 0.6],
  [0xb6a6d4, 'tee summer blouse knit', 0.8, 0.4], [0x6d5a8c, 'blouse knit tee', 0.6, 0.6], [0x4a2c47, 'suit:her blouse knit dress', 0.4, 0.8], [0xe8bccb, 'blouse shirt tee summer blazer:her', 1, 0.4], [0xe39bb0, 'tee summer dress blouse', 0.9, 0.3], [0xd8607f, 'summer dress tee blouse', 0.8, 0.3], [0xc99a98, 'knit blazer:her blouse', 0.6, 0.8], [0xf0b592, 'summer dress blouse tee', 0.8, 0.1],
  [0xc3a27c, 'tee shirt robe jacket', 0.8, 0.6], [0x9a4a28, 'knit leather dress', 0.4, 0.9], [0xefe3b8, 'blouse shirt tee summer', 0.8, 0.2],
  [0x4b4e53, 'suit blazer knit tee blouse shirt summer dress jacket denim robe', 1, 1.2], [0x85888c, 'knit tee blouse summer dress jacket robe', 1, 0.8],
];
/** Lower garments, and scarves of those who wear one. */
export const LEGS: readonly Dye[] = [
  [0, 'denim cloth chino scarf', 1.8, 1.8], [0x1c1d20, 'denim cloth chino scarf', 1.3, 2], [0x26334a, 'denim cloth chino scarf', 1.2, 1.6], [0x4a6484, 'denim', 1.7, 1.3], [0x6c88a6, 'denim', 1.5, 0.7], [0x93adc6, 'denim', 1, 0.2], [0x6c6f74, 'denim cloth chino scarf', 0.9, 1], [0x3a3d42, 'cloth denim chino', 1, 1.4],
  [0xe9e6de, 'denim:her cloth:her chino scarf', 1.2, 0.2], [0xd2c5a8, 'chino cloth:her scarf', 1.2, 0.5], [0xb59c72, 'chino cloth', 1.2, 0.7], [0x5a4636, 'cloth chino', 0.6, 1], [0x565b3c, 'chino cloth denim:her', 0.8, 0.8], [0x5c2230, 'cloth:her chino scarf', 0.4, 0.7], [0x8a4634, 'chino scarf', 0.5, 0.3], [0x8fa3ad, 'chino cloth scarf', 0.25, 0.1],
  [0xcfa7a3, 'scarf', 1, 0.8], [0x2a5f66, 'scarf cloth:her', 0.5, 0.6], [0xa99bbd, 'scarf', 0.6, 0.6], [0x9cb8c9, 'scarf', 0.9, 0.5], [0xa38b5e, 'scarf', 0.5, 0.7], [0x2b2d31, 'denim cloth chino scarf', 1.2, 1.7], [0x55585d, 'denim cloth chino scarf', 0.9, 1],
];
/** In place of a lower garment: the same cloth as above, which turns a top and a skirt into a dress. */ export const DRESS = 31;
/** Hair: 0 as it is, then from black to light, red, grey, and a few that nobody is born with. */
export const HAIRS: readonly (readonly [hex: number, dark: number, fair: number, grey: number])[] = [
  [0, 2.4, 2.4, 3], [0x15110f, 3, 0.4, 0.2], [0x2e1f18, 3, 2.2, 0.3], [0x463023, 1.8, 2.3, 0.4], [0x5a3b29, 0.9, 1.6, 0.2], [0x7d5a3a, 0.5, 1.8, 0.3], [0xa07a4c, 0.35, 1.6, 0.2], [0xc9a56b, 0.3, 1.5, 0.2], [0xe2cda0, 0.12, 0.7, 0.2], [0x57301f, 0.25, 0.4, 0.1], [0x86543a, 0.03, 0.3, 0.05], [0x8d8a86, 0.02, 0.02, 3], [0xc9c7c2, 0, 0, 2.6], [0x431823, 0.1, 0.1, 0], [0xb87890, 0.04, 0.05, 0], [0x32566a, 0.04, 0.04, 0],
];
/** The cloth of a dastar, chosen by the four bits that are the hair of others: navy, black, maroon, white, saffron, bottle green, grey, royal blue, slate, cream, sky blue, red, brown, purple, mustard, silver; how often. */
export const DASTARS: readonly (readonly [hex: number, share: number])[] = [
  [0x1c2747, 3], [0x17171a, 3], [0x5b1722, 1.7], [0xeeece6, 1.2], [0xe07a1c, 1.3], [0x17402f, 1], [0x6b6e73, 1.1], [0x24479c, 1.2], [0x44566e, 0.8], [0xdccfae, 0.6], [0x86abcc, 0.5], [0x8c1f2a, 0.8], [0x4b3426, 0.4], [0x43285a, 0.4], [0xd9a52c, 0.5], [0xa9adb1, 0.5],
];
/** Row of `paintTable` with the colour of the hair, or of the dastar. */
export const hairRow = (w: Worn | undefined, hair: number): number => (w?.dastar ? DASTAR_ROW : 96) + hair;
/** The dastars lie behind the upper garments, which leave the last quarter of their rows free. */ export const DASTAR_ROW = 48;
/** For some who go to a game. */ const BLUE = TOPS.findIndex((d) => d[0] === FAN_BLUE);
/** How bright skin becomes: 0 as it is. */
export const SKINS: readonly number[] = [1, 1.3, 1.14, 0.86, 0.73, 0.6, 0.46, 0.35];
/** Darker skin loses blue first and red last. */
export const tone = (k: number): RGB => { const t = SKINS[k]!; return [t ** 0.84, t ** 1.06, t ** 1.24]; };
const topRGB = TOPS.map((d) => rgb(d[0])), legsRGB = LEGS.map((d) => rgb(d[0])), hairRGB = HAIRS.map((d) => rgb(d[0])), dastarRGB = DASTARS.map((d) => rgb(d[0]));

/** The four numbers and two more in the word that goes to the graphics chip; bits 8 to 14 and 31 are the crowd's own. */
export interface Colours { skin: number; hair: number; top: number; legs: number; /** 0 none, 1 flowers, 2 dots, 3 small leaves, 4 tights, 5 at work behind a counter (only in crowd.wgsl), 6 and 7 goth */ print: number; /** a little lighter or darker, 0..7 */ shade: number }
export const packLook = (c: Colours): number => (c.skin | (c.hair << 3) | ((c.print & 1) << 7) | (c.top << 15) | (c.legs << 21) | (c.shade << 26) | ((c.print >> 1) << 29)) >>> 0;
export const openLook = (w: number): Colours => ({ skin: w & 7, hair: (w >>> 3) & 15, top: (w >>> 15) & 63, legs: (w >>> 21) & 31, shade: (w >>> 26) & 7, print: ((w >>> 7) & 1) | (((w >>> 29) & 3) << 1) });

/** What everybody needs to be painted: the four palettes, then five colours per picture. Four numbers each, for a small texture; looks.wgsl reads it in the same order. */
export const LAYER_ROWS = 5, PALETTE_ROWS = 64 + 32 + 16 + 8;
export function paintTable(worn: readonly (Worn | undefined)[]): Float32Array {
  const t = new Float32Array((PALETTE_ROWS + worn.length * LAYER_ROWS) * 4), put = (row: number, c: RGB, w: number) => t.set([c[0], c[1], c[2], w], row * 4);
  topRGB.forEach((c, i) => put(i, c, i ? 1 : 0)); if (LEGS.length > DRESS || TOPS.length > DASTAR_ROW) throw new Error('too many colours'); legsRGB.forEach((c, i) => put(64 + i, c, i ? 1 : 0)); hairRGB.forEach((c, i) => put(96 + i, c, i ? 1 : 0)); dastarRGB.forEach((c, i) => put(DASTAR_ROW + i, c, 1)); SKINS.forEach((_, i) => put(112 + i, tone(i), i ? 1 : 0));
  worn.forEach((q, i) => { const o = PALETTE_ROWS + i * LAYER_ROWS; if (!q) return; put(o, q.top.mean, q.top.kind === 'none' ? 0 : 1); put(o + 1, q.legs.mean, q.legs.kind === 'none' ? 0 : 1); put(o + 2, q.hair ?? [0, 0, 0], q.dastar ? 2 : q.hair ? 1 : 0); put(o + 3, q.skin, 1); if (q.paint) put(o + 4, [q.paint[0], q.paint[1], q.paint[2]], q.paint[3]); }); return t;
}
const Y = (c: RGB): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** A colour of the picture in the colour `to`, where the whole garment was `mean`: its folds stay, and a little of its pattern. The same as `dyed` in looks.wgsl. */
export function dyed(c: RGB, mean: RGB, to: RGB): [number, number, number] {
  const m = Math.max(Y(mean), 0.004), l = Math.max(Y(c), 0.0005), g = (l / m) ** (0.5 + 0.38 * Math.max(0, Math.min(1, (m - 0.015) / 0.12))); return [0, 1, 2].map((k) => Math.min(0.86, to[k]! * g * Math.max(0.6, Math.min(1.7, (c[k]! + 0.002) / l / ((mean[k]! + 0.002) / m))) ** 0.35)) as [number, number, number];
}

// ---- who looks like whom
/** A colour the way eyes tell colours apart: lightness 0..100 and two axes of hue (CIE L*a*b*). */
function lab(c: RGB): [number, number, number] { const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.9505), y = f(Y(c)), z = f((0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; }
const apart = (a: ArrayLike<number>, b: ArrayLike<number>, o: number, enough: number): number => Math.min(1, Math.hypot(a[o]! - b[o]!, a[o + 1]! - b[o + 1]!, a[o + 2]! - b[o + 2]!) / enough);
/** Long sleeves of something thick: will do in the cold where there are not enough coats. */ const WARM = new Set<TopKind>(['knit', 'leather', 'jacket', 'denim']);
/** Below so many degrees: the share of those who go out with bare arms and with bare legs all the same. Under a skirt there are tights then, see `TIGHTS`. */
const CHILL: readonly (readonly [below: number, share: readonly [arms: number, legs: number]])[] = [[9, [0, 0]], [13, [0.006, 0.004]], [18, [0.2, 0.08]], [Infinity, [1, 1]]];
/** In place of a print: dark tights on legs that would be bare. */ export const TIGHTS = 4;
/** Hair closer than this to the skin beside it, by `lab`, cannot be told from it. */ const BARE = 17;
/** Whoever is farther away than this does not matter, metres. */ const FAR = 70;
/** Two with the same picture count as clearly different from here on: for instance another colour above and other hair, or everything a little. */
export const CLEAR = 1.45;

/**
 * What people here put on: mostly neutral colours, and many are in grey and black from head to toe. By season, warm and cold: the share of those in grey and black only, and of those in
 * neutral colours (black, grey, white, navy, beige, brown, olive, blue jeans); the others wear one thing in colour. Children are dressed more brightly.
 */
const SOMBRE = [0.26, 0.34] as const, NEUTRAL = [0.87, 0.91] as const;
/** By `lab`, distance from grey: nothing but grey up to here, and still a neutral colour. */ const GREY = 7, QUIET = 24;

const hash = (a: number, b: number): number => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x165667b1, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const draw = (w: ArrayLike<number>, r: number): number => { let sum = 0; for (let i = 0; i < w.length; i++) sum += w[i]!; let t = r * sum, last = 0; for (let i = 0; i < w.length; i++) if (w[i]! > 0) { last = i; t -= w[i]!; if (t <= 0) return i; } return last; };

/** The part of the simulation's list that is needed here. */
export interface Folk { count: number; id: ArrayLike<number>; x: ArrayLike<number>; z: ArrayLike<number>; who: ArrayLike<number>; /** three or four who are out together, see company.ts */ band?: ArrayLike<number> }

const lums = (l: readonly RGB[], dark: number, deep: number, pale: number): number[] => l.map((c, i) => { const y = Y(c), strong = (Math.max(...c) - Math.min(...c)) / Math.max(...c, 0.01) > 0.6; return !i ? 1 : y < 0.035 ? dark : y < 0.12 && strong ? deep : y > 0.3 && y < 0.8 ? pale : 1; });
/** In the evening more black and deep colours, fewer pastels. */ const EVE_TOP = lums(topRGB, 2.4, 1.6, 0.45), EVE_LEGS = lums(legsRGB, 2, 1, 0.4);
/** In the cold darker and heavier ones. */ const COLD_TOP = lums(topRGB, 1.6, 1.4, 0.4), COLD_LEGS = lums(legsRGB, 1.5, 1.2, 0.35);
/** Out for the evening? By WHO in sim/types.ts, some of which may not exist yet. */ const EVENING = new Set(['Night', 'Date', 'DateHer', 'Dinner'].map((k) => (WHO as Record<string, number | undefined>)[k]));
/** How far from grey, and how light. */ const strength = (c: RGB): number => { const q = lab(c), g = Math.hypot(q[1], q[2]); return q[1] < -8 ? g * 2 : g; }; // green and teal catch the eye sooner
/** For each mood which colours are possible: 0 grey and black, 1 neutral, 2 a colour. White alone is no grey, but a pale grey is. */
const moods = (l: readonly RGB[]): number[][] => { const f = l.map(strength), y = l.map((c) => lab(c)[0]); return [f.map((v, i) => (v < GREY && y[i]! < 74 ? 1 : 0)), f.map((v, i) => (v < GREY && y[i]! < 74 ? 0.5 : v < QUIET ? 1 : v < 32 ? 0.12 : 0)), f.map((v) => (v < QUIET ? 0.08 : 1))]; };
const TOP_MOOD = moods(topRGB), LEGS_MOOD = moods(legsRGB);
/** 0 grey … 1 like a road sign */ const loud = (c: RGB): number => ((Math.max(...c) - Math.min(...c)) / Math.max(...c, 0.01)) * Math.min(1, Y(c) * 25);

export class Looks {
  /** By person: what may be chosen for each part, in the warm and in the cold season. */ private readonly tops: Float32Array[][] = []; private readonly legs: Float32Array[][] = []; private readonly hairs: Float32Array[] = []; private readonly skins: Float32Array[] = [];
  /** Everybody who was here, by id: the body in the upper byte, the colours below, see `known`. */ private readonly all = new Map<number, { person: number; look: number; lab: Float32Array; /** asked for with `dress` */ fixed?: boolean }>();
  private readonly near: Float32Array; private readonly face = new Float32Array(256); private readonly pull: Float64Array;
  private cold = false; private mild = false; /** How seldom somebody goes out with bare arms or legs, by how warm it is. */ private chill: readonly [arms: number, legs: number] = [1, 1]; readonly worn: (Worn | undefined)[]; private readonly goths: Goth[]; private readonly bare: number[]; /** May men run without a shirt now? See shirtless.ts. */ sun = false;
  constructor(readonly people: readonly PersonModel[], worn: (Worn | undefined)[]) {
    this.worn = worn; this.goths = gothsOf(people, (l) => !!worn[l]?.paint); this.bare = people.map((p) => (p.tags.includes('bare') ? 1 : 0)); this.near = new Float32Array(people.length); this.pull = new Float64Array(people.length);
    for (const p of people) {
      const w = worn[p.layer], /* no shirt, no cap */ topless = p.tags.includes('bare') && !p.tags.includes('cap'), her = p.tags.includes('female'), child = p.tags.includes('child'), fit = (dyes: readonly Dye[], kind: string, warm: boolean) => Float32Array.from(dyes, (d, i) => (kind === 'none' ? (i ? 0 : 1) : /* a man's leather jacket is black or dark brown */ kind === 'leather' && !her && i && (Y(topRGB[i]!) > 0.04 || loud(topRGB[i]!) > 0.5) ? 0 : d[1].split(' ').some((k) => k === kind || (her && k === `${kind}:her`)) ? (warm ? d[2] : d[3] * (dyes === TOPS ? COLD_TOP : COLD_LEGS)[i]!) : 0));
      const top = topless ? 'none' : w?.top.kind ?? 'none'; this.tops.push([fit(TOPS, top, true), fit(TOPS, top, false)]); this.legs.push([fit(LEGS, w?.legs.kind ?? 'none', true), fit(LEGS, w?.legs.kind ?? 'none', false)]);
      const l = w ? Y(w.skin) : 0.3, dark = w?.hair ? Y(w.hair) < 0.035 : true, grey = !!w?.grey || p.tags.includes('older');
      /* hair of the colour of the face looks like none at all */ const face = w ? lab(w.skin) : [0, 0, 0], plain = (i: number) => { const q = lab(hairRGB[i]!); return i > 0 && Math.hypot(q[0] - face[0]!, q[1] - face[1]!, q[2] - face[2]!) < BARE; };
      const has = (t: string) => p.tags.includes(t), brown = has('sikh') || has('mideast') || has('southasian'); this.hairs.push(w?.dastar ? Float32Array.from(DASTARS, (d) => d[1]) : Float32Array.from(HAIRS, (h, i) => (((has('mideast') || has('southasian')) && !(i < 3 || (i === 11 && has('older')))) || (has('eastasian') && i > 3) || (has('easteuro') && i && i !== 11 && i !== 12) ? 0 : 1) * (plain(i) ? 0.02 : 1) * (!w?.hair || child || p.tags.includes('staff') ? (i ? 0 : 1) : grey ? h[3] : (l < 0.13 && i > 4 && i < 13 ? 0.15 : i > 12 && (p.tags.includes('business') || !her) ? 0.1 : 1) * (p.tags.includes('bare') && Y(hairRGB[i]!) > 0.12 ? 0 : 1) /* their brows are dark */ * (dark ? h[1] : h[2]))));
      // a fair face with fair hair stays fair; with dark hair it may belong anywhere between the Mediterranean and India; a dark one becomes a little lighter or darker
      this.skins.push(Float32Array.from(SKINS, (t, i) => { const y = l * t; if (!w || child) return i ? 0 : 1; if (i === 0) return 2; if (brown) return t < 1.2 && t > 0.7 ? 0.8 : 0; if (has('eastasian') && t < 0.8) return 0; if (y > 0.5 || y < 0.035) return 0; return t > 1 ? (l < 0.2 ? 1.2 : 0.5) : dark ? (t > 0.7 ? 1.1 : t > 0.5 ? 0.7 : y > 0.12 ? 0.25 : 0.06) : t > 0.8 ? 1 : 0; }));
    }
  }
  /** Below five degrees nobody goes out in a dress, a blouse or a shirt; a suit or a blazer without a coat is seen now and then, on the way to the next door. */ private frost = false;
  /** How warm it is decides about the clothes of whoever comes from now on. */
  air(celsius: number): boolean { const cold = celsius < 9, mild = !cold && celsius < 18, chill = CHILL.find((q) => celsius < q[0])![1], frost = celsius < 5, change = cold !== this.cold || mild !== this.mild || chill !== this.chill || frost !== this.frost; this.cold = cold; this.frost = frost; this.mild = mild; this.chill = chill; return change; }
  /** Another season: everybody dresses anew. */ clear(): void { this.all.clear(); this.inside.clear(); }

  /** How often each body turns up, made from what the world asks for (`base`: 0 = never): as many women as men, about half of the younger women with a full figure, light clothes when it is warm. */
  weigh(base: readonly number[]): number[] {
    const P = this.people, w = base.map((v, i) => { const has = (t: string) => P[i]!.tags.includes(t); if (v <= 0 || has('child') || has('staff')) return v; const [arms, legs] = this.worn[P[i]!.layer]?.bare ?? [0, 0]; if (arms > 0.05) v *= this.chill[0]; if (legs > 0.05 && !(has('skirt') && this.cold)) v *= this.chill[1]; if (this.frost && !has('winter') && !has('worker')) { const top = this.worn[P[i]!.layer]?.top.kind ?? 'none'; if (top === 'suit' || top === 'blazer') v *= 0.3; else if (!WARM.has(top)) return 0; if (has('skirt')) return 0; } if (v <= 0) return 0; if (!this.cold) { if (has('summer') && !this.mild) v *= 1.5; if (has('shorts') && !this.mild) v *= 1.2; if (has('winter') && !this.mild) v *= has('hijab') || has('robe') ? 2 : 0.35; } else if (has('skirt')) v *= 0.6; else if (!has('winter') && WARM.has(this.worn[P[i]!.layer]?.top.kind ?? 'none')) v *= 4; return v; });
    /** (never so much that the few who fit are met again and again) */ const share = (a: (t: string[]) => boolean, b: (t: string[]) => boolean, want: number) => { let x = 0, y = 0, n = 0, m = 0; w.forEach((v, i) => { const t = P[i]!.tags; if (v <= 0 || t.includes('child') || t.includes('staff')) return; if (a(t)) { x += v; n++; } else if (b(t)) { y += v; m++; } }); if (x <= 0 || y <= 0) return; want = Math.min(want, (1.5 * n) / (n + m)); const k = (want / (1 - want)) * (y / x); w.forEach((v, i) => { const t = P[i]!.tags; if (!t.includes('child') && !t.includes('staff') && a(t)) w[i] = v * k; }); };
    share((t) => t.includes('curvy'), (t) => t.includes('female') && !t.includes('curvy') && !t.includes('older') && !t.includes('hijab'), 0.62); share((t) => t.includes('female'), (t) => t.includes('male'), 0.57); return w;
  }

  /** Body and colours for somebody new. `old`: the ids that the first `n` of the list had a moment ago, `body`: their bodies; whoever is not in there yet does not count. */
  cast(s: Folk, i: number, n: number, old: ArrayLike<number>, body: ArrayLike<number>, w: readonly number[], fixed = -1): number {
    const id = s.id[i]!, had = this.all.get(id); if (had && (had.fixed || w[had.person]! > 0)) return had.person; const bare = this.sun && fixed < 0 && strips(id, s.x[i]!, s.z[i]!, s.who[i]!, this.friend(s, i)); if (bare) w = this.bare; else if (fixed < 0 && !s.band?.[i] && rare(id, s.x[i]!, s.z[i]!, s.who[i]!) && !this.another(s, i)) { const g = whichGoth(this.goths, this.people, id, w, this.cold || this.mild); if (g) { this.dressed(id, g.person, packLook(gothColours(g, id, this.cold || this.mild))); return g.person; } } const out = EVENING.has(s.who[i]! & 63); const P = this.people, x = s.x[i]!, z = s.z[i]!, near = this.near.fill(FAR), face = this.face.fill(FAR), same: { p: number; d: number; q: { look: number; lab: Float32Array } }[] = [];
    for (let j = 0; j < n; j++) { const dx = s.x[j]! - x, dz = s.z[j]! - z, d = Math.sqrt(dx * dx + dz * dz); if (d >= FAR || j === i || old[j] !== s.id[j]) continue; const q = this.all.get(s.id[j]!); if (!q) continue; const p = body[j]!, l = P[p]!.layer; if (d < near[p]!) near[p] = d; if (d < face[l]!) face[l] = d; same.push({ p, d, q }); }
    // the same face with another figure is nearly as bad as the same body
    let person = fixed; if (person < 0) { const v = this.pull; for (let k = 0; k < v.length; k++) { const d = Math.min(near[k]!, face[P[k]!.layer]! * 1.15), t = Math.min(1, d / 55); v[k] = w[k]! <= 0 ? 0 : w[k]! * (d < 9 ? 1e-5 : d < 22 ? 0.004 * t : t * t * t * t); } person = draw(v, hash(id, 1)); }
    const layer = P[person]!.layer, others = same.filter((q) => P[q.p]!.layer === layer).sort((a, b) => a.d - b.d).slice(0, 14); let best: { look: number; lab: Float32Array } | null = null, most = -1;
    for (let k = 0; k < 16; k++) { // the first that is clearly different from all of them, otherwise the one that is most so from those nearby
      const look = this.colours(person, id, k, out, s.band?.[i]), l = this.seen(person, look); let least = 9; for (const o of others) least = Math.min(least, this.unlike(l, o.q.lab, person !== o.p) * (0.75 + 0.25 * Math.min(4, o.d / 25))); if (least > most) { most = least; best = { look, lab: l }; } if (least >= CLEAR) break;
    }
    this.all.set(id, { person, ...best!, ...(bare && { fixed: true }) }); if (this.all.size > 6000) { const here = new Set<number>(); for (let j = 0; j < s.count; j++) here.add(s.id[j]!); for (const k of this.all.keys()) if (!here.has(k)) { this.all.delete(k); if (this.all.size <= 4000) break; } } return person;
  }
  /** Does a goth walk within `ALONE` metres of i already? (Whoever has colours by id has been here, whatever their place in the list.) */
  private another(s: Folk, i: number): boolean { for (let j = 0; j < s.count; j++) if (j !== i && Math.hypot(s.x[j]! - s.x[i]!, s.z[j]! - s.z[i]!) < ALONE && openLook(this.of(s.id[j]!)).print >= GOTH) return true; return false; }
  /** Does the one who came with i, and so has the number before, run without a shirt? */
  private friend(s: Folk, i: number): boolean { const q = this.all.get(s.id[i]! - 1); if (!q || !this.bare[q.person]) return false; for (let j = 0; j < s.count; j++) if (s.id[j] === s.id[i]! - 1) return Math.hypot(s.x[j]! - s.x[i]!, s.z[j]! - s.z[i]!) < 3; return false; }
  private dressed(id: number, person: number, look: number): void { this.all.set(id, { person, look, lab: this.seen(person, look), fixed: true }); }
  /** Gives somebody a certain body and, if they are named, colours for upper and lower garment, hair and skin (0xrrggbb, the nearest there is; skin 0..7 as in SKINS). Holds until `clear` and for as long as they are here. */
  dress(id: number, person: number, wear: { top?: number; legs?: number; hair?: number; skin?: number } = {}): void {
    const near = (l: readonly RGB[], hex: number | undefined, or: number) => { if (hex === undefined) return or; const a = lab(rgb(hex)); let best = 1, d = Infinity; l.forEach((c, k) => { if (!k) return; const b = lab(c), e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (e < d) { d = e; best = k; } }); return best; };
    const c = openLook(this.colours(person, id, 0)), look = packLook({ ...c, top: near(topRGB, wear.top, c.top), legs: near(legsRGB, wear.legs, c.legs), hair: near(this.worn[this.people[person]!.layer]?.dastar ? dastarRGB : hairRGB, wear.hair, c.hair), skin: wear.skin ?? c.skin, print: wear.top === undefined ? c.print : 0 }); this.dressed(id, person, look);
  }
  /** The word for the graphics chip, without what the crowd adds. */ of(id: number): number { return this.all.get(id)?.look ?? 0; }
  /** The same for somebody behind a shop window, from any number. */ guest(person: number, seed: number): number { const k = person + ':' + seed; let l = this.inside.get(k); if (l === undefined) { if (this.inside.size > 2000) this.inside.clear(); this.inside.set(k, (l = this.colours(person, seed, 0))); } return l; }
  private readonly inside = new Map<string, number>();

  private colours(person: number, id: number, k: number, evening = false, band = 0): number {
    const c = this.cold ? 1 : 0, r = (q: number) => hash(id, 17 + q + k * 31), w = this.worn[this.people[person]!.layer], kind = w?.top.kind;
    const taste = band ? tasteOf(band, hash(id, 5), NEUTRAL[c]!) : hash(id, 5), kid = this.people[person]!.tags.includes('child'), mood = kid ? (taste < 0.6 ? 1 : 2) : taste < SOMBRE[c]! && k < 8 ? 0 : taste < NEUTRAL[c]! ? 1 : 2; // stays the same however often colours are drawn, unless too many in grey with this body are about
    const pick = (l: Float32Array, by: readonly number[] | null, moods: readonly number[][], own: RGB | undefined, m: number): Float32Array => { const g = own ? strength(own) : 0, mine = !own || m > 1 ? 1 : m ? (g < QUIET ? 1 : 0) : g < GREY && lab(own)[0] < 74 ? 1 : 0, o = l.map((v, i) => v * (by ? by[i]! : 1) * (i ? moods[m]![i]! : mine)); return o.some((v) => v > 0) ? o : m === 0 ? pick(l, by, moods, own, 1) : l; };
    const blue = band && !kid && wearsBlue(band, id) ? BLUE : 0, top = blue && this.tops[person]![c]![blue]! > 0 ? blue : draw(pick(this.tops[person]![c]!, evening ? EVE_TOP : null, TOP_MOOD, w?.top.mean, mood), r(0)), skin = draw(this.skins[person]!, r(3)); let hair = draw(this.hairs[person]!, r(2)); if (w && Y(w.skin) * SKINS[skin]! < 0.2 && !w.dastar && hair > 4 && hair < 11) hair = 1 + (hair % 3); // fair hair is rare with dark skin
    let legs = 0; const below = pick(this.legs[person]![c]!, evening ? EVE_LEGS : null, LEGS_MOOD, w?.legs.mean, Math.min(mood, 1)), over: RGB = top ? topRGB[top]! : w?.top.mean ?? [0, 0, 0], one = lab(over); // not both loud, and not nearly the same unless both are dark
    if (top > 0 && !c && kind === 'summer' && this.people[person]!.tags.includes('skirt') && r(7) < 0.65) legs = DRESS; else for (let t = 0; t < 4; t++) { legs = draw(below, r(1 + t * 1009)); const u: RGB = legs ? legsRGB[legs]! : w?.legs.mean ?? [0, 0, 0], two = lab(u); if (!(loud(over) > 0.5 && loud(u) > 0.45) && (Y(over) < 0.03 || Math.hypot(one[0] - two[0], one[1] - two[1], one[2] - two[2]) > 13)) break; }
    return packLook({ top, legs, hair, skin, shade: Math.floor(r(4) * 8), print: c ? (this.people[person]!.tags.includes('skirt') ? TIGHTS : 0) : top && (kind === 'summer' || kind === 'dress' || kind === 'blouse') && r(5) < [0, 0.25, 0.5][mood]! ? 1 + Math.floor(r(6) * 3) : 0 });
  }
  /** What one sees of somebody: the colours of upper and lower garment, hair and skin. */
  seen(person: number, look: number): Float32Array {
    const w = this.worn[this.people[person]!.layer], c = openLook(look), o = new Float32Array(12), k = 0.88 + c.shade * 0.035, m = (q: RGB, t: number): RGB => [q[0] * t, q[1] * t, q[2] * t]; if (!w) return o;
    o.set(lab(m(c.top ? topRGB[c.top]! : w.top.mean, k))); o.set(lab(m(c.legs === DRESS ? topRGB[c.top]! : c.legs ? legsRGB[c.legs]! : w.legs.kind === 'none' ? [0, 0, 0] : w.legs.mean, k)), 3); o.set(lab(w.hair ? (w.dastar ? dastarRGB[c.hair]! : c.hair ? hairRGB[c.hair]! : w.hair) : [0, 0, 0]), 6); const t = tone(c.skin); o.set(lab([w.skin[0] * t[0], w.skin[1] * t[1], w.skin[2] * t[2]]), 9); return o;
  }
  /** How different two with the same picture look: 0 = twins, 3.4 = nothing in common. */
  unlike(a: Float32Array, b: Float32Array, figure: boolean): number { return apart(a, b, 0, 26) * 1.15 + apart(a, b, 3, 26) * 0.65 + apart(a, b, 6, 22) * 0.75 + apart(a, b, 9, 16) * 0.65 + (figure ? 0.35 : 0); }
}

/** Everybody's clothes as the file wear.json lists them, in the order of the pictures. */
export const wornOf = (a: PeopleAssets, file: Record<string, Worn>): (Worn | undefined)[] => a.pictures.map((name) => file[name]);
