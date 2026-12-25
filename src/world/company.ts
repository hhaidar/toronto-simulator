/**
 * Three or four who are out together (sim/party.ts) look it: the same kind of clothes, much the same age, dark or neutral together; but everybody has a face, a body, hair and garments of their own.
 * Which figures suit somebody at all is decided in wardrobe.ts, also who keeps away from bars; here the choice among them only becomes narrower. And whoever listens turns to the one who talks.
 */
import { CREW, childOf, crewOf, groupOf } from '../sim/party.ts';
import type { PedState } from '../sim/types.ts';
import { ASK, type AskKind } from './asks.ts';
import { KIND, kindOf } from './wardrobe.ts';

interface Figure { name: string; tags: readonly string[] }
/** Friends come in three styles: for the street, for town, and nothing special. In the order of KIND: suit, evening, sports, hoodie, plain, smart, older, child, work, summer. */
const STYLES = [[0, 0, 2, 2.4, 0.5, 0.05, 0, 0, 0, 0.8], [0.15, 0.2, 0, 0.1, 0.9, 2.2, 0.15, 0, 0, 1], [0, 0, 0.3, 0.8, 1.5, 0.7, 0, 0, 0, 1]] as const;
const CLOTHES: Readonly<Record<number, readonly number[]>> = {
  [CREW.Students]: [0, 0, 1.2, 1.6, 1, 0.3, 0, 0, 0, 0.8], [CREW.Teens]: [0, 0, 1.4, 2, 0.7, 0, 0, 0, 0, 0.5], [CREW.Office]: [2, 0, 0, 0, 0.18, 1.6, 0.35, 0, 0, 0], [CREW.Tourists]: [0, 0, 1, 0.6, 1.3, 0.5, 0.4, 0, 0, 1.3], [CREW.Fans]: [0, 0, 1.4, 1.8, 1, 0.1, 0.25, 0, 0, 0.3],
  [CREW.Family]: [0, 0, 0.4, 0.5, 1.4, 1, 0.15, 0, 0, 0.8], [CREW.Elders]: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [CREW.Night]: [0.1, 1.4, 0, 0.05, 1, 1.4, 0, 0, 0, 0.8],
};
/** Weights of the figures for somebody of such a group, from those of everybody (`w`: 0 stays 0). Too few to have a face each: then as everybody. */
export function among(w: readonly number[], people: readonly Figure[], band: number): readonly number[] {
  const crew = crewOf(band), child = childOf(band), rack = crew === CREW.Friends ? STYLES[groupOf(band) % 3]! : CLOTHES[crew]; if (!rack) return w; let n = 0;
  const o = w.map((v, i) => { const t = people[i]!.tags, kind = kindOf(people[i]!.name, t); if (child) v = kind === KIND.Child ? 1 : 0; else if (crew !== CREW.Family || kind !== KIND.Child) v *= rack[kind] ?? 0; else v = 0; if (crew === CREW.Teens || crew === CREW.Students) v *= t.includes('young') ? 1.6 : 0.5; else if (crew === CREW.Fans && t.includes('cap')) v *= 2; if (v > 0) n++; return v; });
  return n >= (child ? 1 : 4) ? o : w;
}
/** One of a few kinds of choices that the crowd has to remember: see `table` in crowd.ts. */
export const styleOf = (band: number): number => (band ? crewOf(band) * 6 + (childOf(band) ? 3 : 0) + (groupOf(band) % 3) : 0);
const hash = (a: number, b: number): number => { let h = Math.imul(a ^ 0x5bd1e995, 0x85ebca6b) ^ Math.imul(b + 0x2545f491, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
/** All of them are of one mood, grey and black or neutral colours (looks.ts: 0 dark … 1 a colour); now and then somebody wears a colour all the same. `own`: their own taste. */
export const tasteOf = (band: number, own: number, neutral: number): number => (own > neutral && !(crewOf(band) === CREW.Office) ? own : hash(groupOf(band), crewOf(band)) * neutral);
/** Blue, for some of those who are on their way to a game. No club's shirt, only the colour. */ export const FAN_BLUE = 0x2c4fa0; export const wearsBlue = (band: number, id: number): boolean => crewOf(band) === CREW.Fans && hash(id, 3) < 0.55;

/** Heads turned at once, and how far away one still sees it, metres. */ const HEADS = 7, NEAR = 20;
export class Company {
  private readonly at: [number, number, number][] = Array.from({ length: HEADS }, () => [0, 0, 0]); private readonly who = new Int32Array(HEADS); private readonly far = new Float32Array(HEADS);
  /** Before Crowd.update, in every frame. */
  before(s: PedState, ask: (id: number, kind: AskKind, at: readonly [number, number, number]) => void, cam: { x: number; z: number }): void {
    let n = 0; for (let i = 0; i < s.count; i++) { if (!s.mind[i]) continue; const d = Math.hypot(s.x[i]! - cam.x, s.z[i]! - cam.z); if (d > NEAR || (n === HEADS && d >= this.far[n - 1]!)) continue; let k = n < HEADS ? n++ : n - 1; for (; k > 0 && this.far[k - 1]! > d; k--) { this.far[k] = this.far[k - 1]!; this.who[k] = this.who[k - 1]!; } this.far[k] = d; this.who[k] = i; }
    for (let k = 0; k < n; k++) { const i = this.who[k]!, m = s.mind[i]!, j = Math.abs(m) - 1; if (j >= s.count) continue; const p = this.at[k]!; p[0] = s.x[j]!; p[1] = s.y[j]! + (childOf(s.band[j]!) ? 1.05 : 1.58); p[2] = s.z[j]!; ask(s.id[i]!, m < 0 ? ASK.Wave : ASK.Look, p); }
  }
}
