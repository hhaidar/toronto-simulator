/**
 * Who wears what: how often a figure turns up, by what people are out for (WHO in sim/types.ts, decided in sim/purpose.ts) and by the season. The figures are sorted by the kind of clothes they
 * wear, and each purpose has its rules for these kinds, not for single figures.
 */
import { PFLAG, WHO } from '../sim/types.ts';

export const KIND = { Suit: 0, Gown: 1, Sport: 2, Hood: 3, Plain: 4, Smart: 5, Old: 6, Child: 7, Work: 8, Light: 9, Staff: 10 } as const;
export const KINDS = ['suit', 'evening', 'sports', 'hoodie', 'plain', 'smart', 'older', 'child', 'work', 'summer', 'staff'] as const;
/** (Female_Party_01 goes out in a top and denim shorts: that is how one walks along the lake in July.) Everyday clothes one can also go out in: a dress, a jacket over a shirt, a cardigan. */ const SMART = /^(Female_Adult_(03|11|14)|Male_Adult_(03|07))$/;
export function kindOf(name: string, tags: readonly string[]): number {
  const is = (t: string) => tags.includes(t); return is('staff') ? KIND.Staff : is('child') ? KIND.Child : is('worker') ? KIND.Work : name === 'Female_Party_01' ? KIND.Light : is('business') ? KIND.Suit : is('party') ? KIND.Gown : is('older') ? KIND.Old : is('hoodie') || is('beanie') ? KIND.Hood : is('sport') ? KIND.Sport : is('smart') || SMART.test(name) ? KIND.Smart : KIND.Plain;
}
/**
 * How likely each kind is, in the order of KIND: suits only with work and in the evening, evening clothes only in the evening, sports clothes and hoodies in no bar, children by day and never
 * at a place of work, bare arms and legs not in an office. The differences are kept small, as few figures for a purpose would mean the same face again and again.
 */
const RACK: Readonly<Record<number, readonly number[]>> = {
  [WHO.Any]: [0.35, 0, 0.9, 0.9, 1, 0.9, 0.9, 1, 1, 0.9],
  [WHO.Office]: [2.3, 0, 0, 0.15, 1, 1.5, 0.6, 0, 0, 0],
  [WHO.Commuter]: [1.4, 0, 0.3, 0.6, 1, 1.1, 0.5, 0, 0.6, 0.2],
  [WHO.Shopper]: [0.12, 0, 0.6, 0.8, 1, 1, 1, 0, 0, 1],
  [WHO.Leisure]: [0, 0, 1.1, 1, 1, 0.7, 1, 1.3, 0, 1.1],
  [WHO.Dinner]: [0.45, 0.5, 0, 0, 0.9, 1.2, 0.9, 0, 0, 0.4],
  [WHO.Night]: [0.07, 1.3, 0, 0, 1.1, 1.2, 0.25, 0, 0, 0.9],
  [WHO.Late]: [0.06, 0, 0.7, 0.9, 1, 0.8, 0.6, 0, 0.3, 0.8],
  [WHO.Bar]: [0.3, 0, 0.3, 0.7, 1, 1.1, 0.9, 0, 0.3, 0.8],
  [WHO.Shift]: [0, 0, 0.3, 1.1, 1, 0.3, 0.5, 0, 6, 0.2],
};
/** Whoever neither drinks nor smokes: a character with the tag `dry` (such as the men with a dastar), the woman in a hijab, the man in a kurta with a cap. They are everywhere in the city, by day and in the evening, only not in bars, clubs, liquor and cannabis shops, on their patios and before their doors, and never tipsy or with a cigarette. */
export const abstains = (p: { name: string; tags: readonly string[] }): boolean => p.tags.includes('dry') || p.tags.includes('hijab') || p.name === 'Male_Adult_15';
/** Weight of a figure for somebody who is out for `who`. */
function suits(name: string, tags: readonly string[], who: number, winter: boolean): number {
  const is = (t: string) => tags.includes(t), kind = kindOf(name, tags);
  if (who === WHO.Courier) return is('heavy') ? 0 : /^Delivery/.test(name) ? 2.5 : name === 'Male_Adult_17' || name === 'Male_Adult_10' ? 1.6 : name === 'Female_Adult_04' ? 0.8 : 0; // whoever looks right in the work colours of crowd.wgsl and has room for a parcel in front of the belly
  if (who === WHO.Worker) return is('worker') ? 8 : is('short') ? 0 : /^(Delivery_Male_01|Male_Adult_(03|07|10|12|18))$/.test(name) ? 1 : /^Female_Adult_(03|12|14)$/.test(name) ? 0.35 : 0; // whoever a hard hat fits, or has one already
  if (who === WHO.Door) return is('security') ? 4 : is('male') && kind === KIND.Suit ? 1 : 0; if (kind === KIND.Child && who !== WHO.Any && who !== WHO.Leisure) return 0;
  if (who === WHO.Rider) return is('hijab') || is('sikh') || name === 'Male_Adult_15' ? 0 : kind === KIND.Gown || name === 'Female_Adult_11' ? 0.15 : kind === KIND.Suit || kind === KIND.Old ? 0.45 : kind === KIND.Sport || kind === KIND.Hood ? 1.6 : 1; // (neither a long coat nor a narrow skirt goes well with a bike, and no helmet goes over a dastar)
  if (who === WHO.Runner) return is('sport') ? 2.2 : is('hoodie') ? 1.8 : is('cap') || name === 'Male_Adult_04' ? 1.4 : name === 'Female_Adult_03' ? 0.7 : name === 'Male_Adult_12' ? 0.5 : 0; // whoever wears shoes to run in
  const her = who === WHO.CoupleHer || who === WHO.DateHer; if (her || who === WHO.Couple || who === WHO.Date) { if (her !== is('female') || kind === KIND.Old || name === 'Female_Adult_12') return 0; who = who === WHO.Date || who === WHO.DateHer ? WHO.Night : WHO.Late; } // two of about the same age
  if (who === WHO.Young) return is('young') ? (winter ? 3 : is('winter') && is('jacket') ? 1.8 : 6) : winter && is('winter') && !is('older') && !is('heavy') ? 1.4 : kind === KIND.Suit || kind === KIND.Old || kind === KIND.Work || kind === KIND.Gown || is('curvy') || is('heavy') || is('smart') ? 0 : kind === KIND.Hood || kind === KIND.Sport ? 1.1 : kind === KIND.Child ? 0 : 0.35;
  if (who === WHO.Dog) return kind === KIND.Suit || kind === KIND.Gown || name === 'Female_Adult_11' ? 0.2 : 1;
  const w = (RACK[who] ?? RACK[WHO.Late]!)[kind] ?? 0; if (who !== WHO.Night && who !== WHO.Dinner) return w;
  return kind === KIND.Hood && winter && is('winter') ? 0.8 : w; // (a warm jacket with a hood is no sports clothes)
}
/** Coats when it is cold, children and unusual figures now and then, never the staff of a venue. */
const dressed = (tags: readonly string[], winter: boolean): number => tags.includes('staff') ? 0 : tags.includes('worker') ? 0.15 : (tags.includes('winter') ? (winter ? 1 : 0.3) : winter ? (tags.includes('business') ? 0.25 : 0.05) : tags.includes('beanie') ? 0.3 : 1) * (tags.includes('child') ? 0.3 : tags.includes('rare') ? 0.35 : 1);
/** How often somebody who is out for `who` looks like this figure; `drinks`: had a few, or smokes. */
export function weightOf(p: { name: string; tags: readonly string[] }, who: number, winter: boolean, drinks = false): number {
  if (p.tags.includes('bare') || p.tags.includes('cameo') /* only in the scenes of encounters.ts */ || ((drinks || who === WHO.Night || who === WHO.Bar) && abstains(p))) return 0; // (who runs without a shirt is decided in shirtless.ts)
  const is = (t: string) => p.tags.includes(t), season = (who === WHO.Door && is('security')) || (who === WHO.Worker && (is('worker') || is('winter'))) ? 1 : who === WHO.Runner && (is('winter') || is('sport')) ? 1 : dressed(p.tags, winter && who !== WHO.Door); return season * suits(p.name, p.tags, who, winter);
}
/**
 * Which figures suit somebody, and how often each: one weight per figure, 0 = never. The one place that decides it for the street; whatever chooses faces, bodies or colours chooses among these.
 * `out` is what they are out for (WHO: it already holds the hour, the day and the place, see sim/purpose.ts), plus PFLAG.Drinks for whoever had a few or smokes.
 */
export const suited = (people: readonly { name: string; tags: readonly string[] }[], out: number, winter: boolean): number[] => people.map((p) => weightOf(p, out & ~PFLAG.Drinks, winter, (out & PFLAG.Drinks) !== 0));
