/**
 * Who may sit in a vehicle, and what they wear. Near the camera they are people (occupants.ts), farther away simple shapes in the same colours (`cbWho` in cabin.wgsl); both look up the
 * same place in the same list, so nobody changes on the way: place = first place of the vehicle + 2 per seat, + 1 for whoever shares the bench. As on the street, wardrobe.ts decides which
 * figures suit and looks.ts which colours; new figures and new colours turn up here by themselves.
 */
import { WHO } from '../sim/types.ts';
import { FOLK } from '../models/vehicles/kit/cabins.ts';
import { CLEAR, DRESS, hairRow, LAYER_ROWS, Looks, openLook, PALETTE_ROWS, paintTable, tone, type Worn } from './looks.ts';
import type { PersonModel } from './people-assets.ts';
import { suited } from './wardrobe.ts';

const mul32 = Math.imul; export const pcg = (v0: number): number => { const v = (mul32(v0, 747796405) + 2891336453) >>> 0, w = mul32((v >>> ((v >>> 28) + 4)) ^ v, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
/** The same numbers as in common.wgsl. */
export const hash1 = (h: number, k: number): number => (pcg((h + mul32(k, 0x9e3779b9)) >>> 0) >>> 8) / 16777216, hashU3 = (a: number, b: number, c: number): number => pcg((a ^ pcg((b ^ pcg((c + 0x9e3779b9) >>> 0)) >>> 0)) >>> 0);

/** A group: what they are out for (WHO), or `fits`: whoever looks right in work clothes; and what they wear, one of these each, in the nearest colours there are. In the order of FOLK.groups. */
interface Wear { top?: number; legs?: number; /** reflective bands on chest and sleeves */ bands?: true }
interface Group { who: readonly number[]; fits?: RegExp; /** men only, see `atTheWheel` */ taxi?: true; /** only whoever has the tag, in the uniform of their own picture; they sit nowhere else */ police?: true; wear: readonly Wear[] }
const NAVY = { top: 0x1f2a44, legs: 0x1c1d20 }, UNIFORM = /^(shirt|jacket|leather|blazer|denim)$/, GROUPS: readonly Group[] = [
  { who: [WHO.Commuter], wear: [{}] }, // in front, and in a taxi: grown-ups
  { who: [], police: true, wear: [{}] }, // police: officers and nobody else
  { who: [], fits: UNIFORM, wear: [{ ...NAVY, legs: 0x26334a }] }, // ambulance
  { who: [], fits: UNIFORM, wear: [{ top: 0x4c6c90, legs: 0x1c1d20 }, { top: 0x33363b, legs: 0x1c1d20 }] }, // transit
  { who: [WHO.Shift], fits: /^(shirt|jacket|leather|denim|knit|tee)$/, wear: [{}, { top: 0xd9772b }, {}, {}, { top: 0xd9772b }] }, // trades
  { who: [WHO.Commuter, WHO.Any, WHO.Leisure], wear: [{}] }, // in a hall and on the back seat of a car: children too
  { who: [], fits: /^(jacket|leather|denim)$/, wear: [{ top: 0xb08a5c, legs: 0xb59c72, bands: true }, NAVY] }, // fire service: the whole crew in tan turnout coats, or in the navy of the station (seats are two places apart)
  { who: [WHO.Any], taxi: true, wear: [{}] }, // at the wheel of a taxi
];
/** How well somebody suits a group, before what the season says: 0 not at all. */
function suitsTo(g: Group, k: number, p: PersonModel, w: Worn | undefined, winter: boolean): number {
  const is = (t: string) => p.tags.includes(t); if (g.police || is('police')) return g.police && is('police') && !(winter && (w?.bare?.[0] ?? 0) > 0.05) ? 1 : 0; /* long sleeves in winter */ if (is('staff') || !w || w.top.kind === 'none') return 0; if (!g.fits) return 1;
  return g.fits.test(w.top.kind) && /^(denim|cloth|chino)$/.test(w.legs.kind) && !is('child') && !is('skirt') && !is('shorts') && !(k === 6 && is('older')) && (g.who.length > 0 || !['summer', 'hoodie', 'beanie', 'cap', 'heavy'].some(is)) ? 1 : 0;
}
/** Who drives a taxi: grown men from all over the world, by the tags for where they or their parents may well come from. The weights of each of these together make these shares; one without anybody leaves its share to the rest. */
const TAXI = { sikh: 0.15, mideast: 0.24, easteuro: 0.14, black: 0.15, southasian: 0.14, eastasian: 0.1, other: 0.08 } as const, ORIGINS = Object.keys(TAXI) as (keyof typeof TAXI)[];
function atTheWheel(people: readonly PersonModel[], w: readonly number[]): number[] {
  const kind = people.map((p) => { const is = (t: string) => p.tags.includes(t); return !is('male') || ['child', 'staff', 'worker', 'bare', 'business', 'shorts', /* over the head */ 'hoodie'].some(is) ? null : ORIGINS.find(is) ?? 'other'; });
  const own = w.map((x, i) => (kind[i] === null ? 0 : kind[i] === 'other' ? x : Math.max(x, 0.3))), sum = new Map<string, number>(); own.forEach((x, i) => { const k = kind[i]; if (k) sum.set(k, (sum.get(k) ?? 0) + x); }); // (whoever has no clothes for the season still comes to work)
  return own.map((x, i) => { const k = kind[i]; return k && x > 0 ? (TAXI[k] * x) / sum.get(k)! : 0; });
}
/** So many places at least lie between two with the same face: three rows of a bus. At the wheel of a taxi there is one to a car. */ const APART = 12, APART_TAXI = 3;

export interface Seated { person: number; /** as in crowd_types.wgsl */ look: number; bands?: boolean }
/** How far forward the driver's seat is pushed, metres: more for short arms, so that both hands reach the wheel. */
export const slideOf = (p: PersonModel): number => { const j = (b: number) => (b + 1) * 7, far = (a: number, b: number) => Math.hypot(p.bind[a]! - p.bind[b]!, p.bind[a + 1]! - p.bind[b + 1]!, p.bind[a + 2]! - p.bind[b + 2]!); return 0.045 + Math.max(0, 0.62 * (0.6 - far(j(18), j(19)) - far(j(19), j(20)))); };

export class Passengers {
  /** All lists one after the other: FOLK.ways of them for each group outside winter and in winter. */ private readonly all: Seated[] = []; private readonly paint: Float32Array;
  private constructor(private readonly people: readonly PersonModel[], private readonly worn: readonly (Worn | undefined)[]) { this.paint = paintTable(worn); }
  /** Seats everybody, bit by bit (shared/breathe.ts). */
  static *seated(people: readonly PersonModel[], worn: readonly (Worn | undefined)[]): Generator<void, Passengers> { const p = new Passengers(people, worn); yield* p.fill(); return p; }
  private *fill(): Generator<void> {
    const { people, worn } = this, seasons = [22, -5].map((celsius) => { const l = new Looks(people, [...worn]); l.air(celsius); return l; });
    for (let way = 0; way < FOLK.ways; way++) { const front: number[][][] = [[], []]; for (const [k, g] of GROUPS.entries()) for (const [winter, looks] of seasons.entries()) {
      yield;
      const lists = g.who.map((who) => looks.weigh(suited(people, who, winter === 1))), w = people.map((p, i) => suitsTo(g, k, p, worn[p.layer], winter === 1) * (lists.length ? lists.reduce((s, l) => s + l[i]!, 0) : 1));
      const line = g.taxi ? this.line(atTheWheel(people, w), hashU3(way, k, winter), [front[winter]![0]!], -1, APART_TAXI) : this.line(w, hashU3(way, k, winter), k === 5 ? front[winter]! : null); if (k !== 2 && k !== 3) front[winter]!.push(line); this.dress(looks, line, g.wear, this.all.length);
    } }
  }
  /** Who sits at a place of a list. */ at(group: number, winter: boolean, way: number, place: number): Seated { return this.all[((way * FOLK.groups + group) * 2 + (winter ? 1 : 0)) * FOLK.places + (place % FOLK.places)]!; }

  /** Everybody as often as they weigh, women and men mixed on the seats of a car (two places apart), nobody near their own face. Where nobody shares a bench, only every other place belongs to the same vehicle; for those behind, `front` has the lists of whoever may sit in front of them. */
  private line(w: readonly number[], seed: number, front: readonly (readonly number[])[] | null, /** -1: those lists hold whoever sits behind */ way = 1, apart = APART): number[] {
    const P = this.people, out: number[] = [], due = w.map((x, i) => (x > 0 ? -Math.log(1 - hash1(seed, i)) / x : Infinity));
    for (let k = 0; k < FOLK.places; k++) {
      let best = 0, least = Infinity; const ahead = new Set(front?.flatMap((l) => [2, 4, 6].map((d) => P[l[(k - way * d + FOLK.places) % FOLK.places]!]!.layer))), before = k > 1 ? P[out[k - 2]!]!.tags.includes('female') : null;
      due.forEach((t, i) => { if (t === Infinity) return; let gap = apart; out.forEach((q, j) => { if (P[q]!.layer === P[i]!.layer && (front || !((k - j) & 1))) gap = Math.min(gap, k - j, FOLK.places - k + j); }); const cost = t * (P[i]!.tags.includes('female') === before ? 1.05 : 1) + 1e4 * (apart - gap + (ahead.has(P[i]!.layer) ? apart : 0)); if (cost < least) { least = cost; best = i; } });
      out.push(best); due[best]! += -Math.log(1 - hash1(seed, 1000 + k)) / w[best]!;
    }
    return out;
  }
  /** Colours for everybody in a list. The same face comes again in clearly different ones, if there are any. */
  private dress(looks: Looks, line: readonly number[], wear: Group['wear'], first: number): void {
    const seen: Float32Array[] = []; line.forEach((person, k) => {
      const layer = this.people[person]!.layer, same = seen.filter((_, j) => this.people[line[j]!]!.layer === layer), put = wear[k % wear.length]!; let most = -1, look = 0;
      for (let t = 0; t < 6 && most < CLEAR; t++) { const id = (first + k) * 6 + t; looks.dress(id, person, put); const l = looks.of(id), s = looks.seen(person, l), least = Math.min(9, ...same.map((q) => looks.unlike(q, s, false))); if (least > most) { most = least; look = l; seen[k] = s; } }
      this.all.push({ person, look: (look | (layer << 8)) >>> 0, bands: put.bands ?? false });
    });
  }

  /** The end of the table `cabs`: struct Cab, 36 numbers for each place: colours of hair, skin, top and trousers in linear light; the first has their seat as its fourth number, the third 1 for the word on the vest of a police officer. */
  records(): Float32Array {
    const f = new Float32Array(this.all.length * 36), T = this.paint, row = (r: number, k = 1): number[] => [T[r * 4]! * k, T[r * 4 + 1]! * k, T[r * 4 + 2]! * k], has = (r: number): boolean => T[r * 4 + 3]! > 0;
    this.all.forEach(({ person, look, bands }, n) => { // as `dress` in looks.wgsl reads the word
      const c = openLook(look), P = this.people[person]!, dyed = hairRow(this.worn[P.layer], c.hair) /* a dastar has colours of its own */, own = PALETTE_ROWS + P.layer * LAYER_ROWS, police = P.tags.includes('police'), k = 0.88 + 0.035 * c.shade, part = (dye: number, mine: number, or: number[]): number[] => (has(dye) ? row(dye, k) : has(mine) ? row(mine, k) : or), tan = tone(c.skin);
      const top = part(c.top, own, police ? [0.0115, 0.0138, 0.0215] : [0.1, 0.1, 0.1]).map((x, i) => (bands ? 0.85 * x + [0.08, 0.09, 0.02][i]! : x)), low = c.legs === DRESS ? top : part(64 + c.legs, own + 1, top), scarf = this.worn[P.layer]?.legs.kind === 'scarf', hair = scarf ? low : has(own + 2) ? row(has(dyed) ? dyed : own + 2) : [0.03, 0.022, 0.017]; // (under a cap)
      f.set([...hair, slideOf(P), ...row(own + 3).map((x, i) => x * tan[i]!), 0, ...top, police ? 1 : 0, ...(police ? [0.0105, 0.0142, 0.0265] : scarf || !has(own + 1) ? top : low)], n * 36);
    });
    return f;
  }
}
