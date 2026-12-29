/**
 * Rare encounters: a figure that the town knows as a type, never a certain person. Whoever walks through the right streets for a quarter of an hour meets one of them, never two at once, and only where they belong. Somebody
 * stands there when the walker comes round the corner, others watch, clap along or take a picture, new ones stop, and in the end everybody goes their way.
 * The scenes: encounter-strong.ts, encounter-escort.ts (the star, the premier), encounter-mayor.ts, encounter-chair.ts (a thing and not a person); what they share: encounter-people.ts; where: shared/encounter-places.ts.
 */
import type { EnvState } from '../shared/env.ts';
import { ENCOUNTER_PLACES, type EncounterPlace } from '../shared/encounter-places.ts';
import { SHEET } from '../shared/sheets.ts';
import type { Room } from '../sim/peds.ts';
import { Rand } from '../sim/util.ts';
import { ASK, type AskKind } from './asks.ts';
import type { Crowd } from './crowd.ts';
import type { EncounterBody } from './encounter-body.ts';
import { CLOSE, FAR, NEAR, type Eye, type Look, type Motions, type Onlooker, type Scene, type Town } from './encounter-people.ts';
import { Escort } from './encounter-escort.ts';
import { Strong } from './encounter-strong.ts';
import { Mayor } from './encounter-mayor.ts';
import { ChairFall, itsDay } from './encounter-chair.ts';
import type { Knocked } from './knocked.ts';

export type { Town } from './encounter-people.ts';
/** A scene is set up at this many metres at the most; nobody has a body of their own but those in this list. */ const AWAY = 190, OWN: readonly string[] = ['strong'];
/** People that a scene needs at the most: the list of the simulation has an end. */ const NEED = 16;
/** Seconds after an encounter in which there is no other, and in which the same one does not come again. */ const PAUSE = 780, AGAIN = 2100; /** Not so the chair: it falls once in a visit to its corner, and every visit is a new one, which ends this many metres away. */ const GONE = AWAY + 30;
/** On how many of the parts of a day (three hours each) somebody comes to a place: the strong man and the mayor have one square each (for all its places together), the others have many streets; for the chair a coin is tossed every time the walker comes to its corner, see `visit`. */ const ODDS = { strong: 0.67, star: 0.85, premier: 0.85, mayor: 0.3, chair: 0.5 } as const;

/** What DO in encounter-people.ts is called in asks.ts. */ const KINDS: readonly AskKind[] = [ASK.Look, ASK.Clap, ASK.Clap, ASK.PhoneUp, ASK.Wave, ASK.Selfie, ASK.Shake, ASK.Usher];

const CORNER = ENCOUNTER_PLACES.find((p) => p.act === 'chair')!;

export class Encounters {
  act: Scene | null = null; body: EncounterBody | null = null; /** until when each of them stays away */ private readonly rest = new Map<string, number>(); private time = 0; private wait = 6; private busy = false; /** where the walker was some seconds ago, and when that was */ private from: [number, number] = [0, 0]; private trail: [number, number] = [0, 0]; private noted = -99; private last: [number, number] = [1e6, 0]; /** when the walker came here by a jump over the map; until when nobody comes after the last encounter */ private came = -99; private pause = 0; private seen = 0; private tries = 0; /** how often what was called for could not begin */ private asks = 0; /** has the simulation taken a step with everybody in it? */ private begun = false; private wish: { act: string; place: number; start: number; resolve: (ok: boolean) => void } | null = null; /** how often somebody has called everything off */ private calls = 0;
  /** What lays clapping, waving, looking and holding up a phone over the clips of the crowd. */ motions: Motions = (id, what, at, beat) => { this.crowd.gestures.ask(id, KINDS[what]!, at, beat); };
  /** `fetch`: brings somebody's own body, only when it is needed. `things`: what falls and lies about; without it no chair does. */
  constructor(private readonly crowd: Crowd, private readonly fetch: (id: string) => Promise<EncounterBody>, private readonly seed: number, private readonly things: Knocked | null = null, private readonly chance: () => number = Math.random) {}

  /** For tests and pictures: that scene, there, now, whatever the weather and the hour of it. `start`: so many seconds later the star or the premier comes out of the door, and everything goes on without a pause; without it they wait until somebody is near. */
  begin(act: string, place = 0, start = -1): Promise<boolean> { return new Promise((resolve) => { this.wish = { act, place, start, resolve }; this.wait = 0; }); }
  /** Whatever goes on is over at once, and whatever was called for is forgotten: whoever does this is about to be somewhere else, or calls for another one. */
  stop(): void { const w = this.wish, a = this.act; this.wish = null; this.calls++; w?.resolve(false); if (a) { a.end(); for (const o of a.crowd.all) o.going = true; } this.asks = this.tries = 0; }
  /** Is the walker at the corner of the chair, and what did the coin say when they came (0..1; 1: it has fallen, or nobody is there)? */ private there = false; private coin = 1;
  /** Tosses the coin for the chair when the walker comes to its corner. */
  private visit(x: number, z: number): void { const d = Math.hypot(x - CORNER.x, z - CORNER.z); if (d > GONE) this.there = false; else if (d < AWAY && !this.there && this.act?.name !== 'chair') { this.there = true; this.coin = this.chance(); } }
  /** Is it the day for it, at that place? The same answer all through three hours of a day; for the chair all through a visit, and on the day of the year on which it happened always yes, until it has fallen. */
  private today(p: EncounterPlace, env: EnvState): boolean { if (p.act === 'chair') return this.coin < (itsDay(env) ? 1 : ODDS.chair); let h = 2166136261; for (const c of `${p.act}/${p.act === 'strong' || p.act === 'mayor' ? 0 : ENCOUNTER_PLACES.indexOf(p)}/${Math.floor(env.day)}/${Math.floor(env.hour / 3)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296 < (p.odds ?? ODDS[p.act]); }

  /** After the simulation's step and before cars and people are drawn. */
  step(t: Town, env: EnvState, dt: number, eye: Eye): void {
    this.time += dt; this.visit(eye.x, eye.z); if (Math.hypot(eye.x - this.last[0], eye.z - this.last[1]) > 60) { this.came = this.time; this.from = this.trail = [eye.x, eye.z]; this.wait = 0; } this.last = [eye.x, eye.z]; if (this.time - this.noted > 12) { this.from = this.trail; this.trail = [eye.x, eye.z]; this.noted = this.time; } const a = this.act, wet = t.ctx.rain > 0.2 || t.ctx.storm > 0.55; /* snow is fine, a blizzard is not */ if (a) { if (dt > 0) this.begun = true; if (this.begun) this.play(a, t, dt, eye, wet); } else if (!this.busy && (this.wait -= dt) <= 0) { this.wait = 4; void this.look(t, env, eye, wet); }
  }
  private async look(t: Town, env: EnvState, eye: Eye, wet: boolean): Promise<void> {
    const w = this.wish; this.wish = null; const c = t.ctx, can = (p: EncounterPlace): boolean => { const d = Math.hypot(p.x - eye.x, p.z - eye.z); return this.time >= (this.rest.get(p.act) ?? 0) && (p.act === 'chair' || this.time >= this.pause) && env.hour >= p.from && env.hour < p.till && d < AWAY && ((p.act === 'chair' /* nothing is to be seen before it falls */ && this.things !== null && !eye.covered) || (d > NEAR + 10 && c.hidden(p.x, p.z, NEAR + 10, FAR)) || (d > (p.act === 'strong' ? 12 : 24) && this.time - this.came < 1.2 /* whoever has only just come finds them there */)) && this.today(p, env); };
    const r = new Rand(this.seed ^ Math.imul(Math.floor(env.day * 24 + env.hour), 0x9e3779b1)), all = ENCOUNTER_PLACES.filter((p) => (p.sheet ?? 'downtown') === SHEET.id && (w ? p.act === w.act : !wet && can(p))), p = w ? all[w.place % Math.max(1, all.length)] : this.time - this.came < 1.2 ? this.met(all, eye) : this.ahead(t, all, eye); if (!p) { w?.resolve(false); return; }
    if (!w) Escort.vacate(t, p, this.time - this.came < 1.2); if (!this.room(t)) { if (++this.tries < 12) { this.wish ??= w; this.wait = 0.2; } else { this.tries = 0; this.wait = 15; w?.resolve(false); } return; } this.tries = 0;
    this.busy = true; const calls = this.calls; try {
      if (OWN.includes(p.act)) { this.body ??= await this.fetch(p.act); if (calls !== this.calls) { this.let(); this.busy = false; w?.resolve(false); return; } } if (w || can(p)) this.act = p.act === 'chair' ? this.things && ChairFall.begin(t, r, p, this.things) : p.act === 'mayor' ? Mayor.begin(t, r, p) : p.act !== 'strong' ? Escort.begin(t, r, p, w?.start, !!w) : this.body && Strong.begin(t, r, p, this.body, env.temperature < 6); if (this.act) this.dress(this.act.cast); else { this.wait = 15; this.let(); if (w && ++this.asks < 40) { this.wish ??= w; this.wait = 0.25; this.busy = false; return; } }
    } catch (e) { console.warn('encounters:', e); this.rest.set(p.act, Infinity); } this.busy = this.begun = false; this.seen = 0; this.asks = 0; w?.resolve(!!this.act);
  }
  /** For somebody who has only just come: the one that they look at, or the nearest. */
  private met(all: readonly EncounterPlace[], eye: Eye): EncounterPlace | undefined { let best: EncounterPlace | undefined, b = 110; for (const p of all) { const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz), q = d * (1.6 + (dx * Math.sin(eye.yaw ?? 0) + dz * Math.cos(eye.yaw ?? 0)) / d); if (d < 110 && q < b) { b = q; best = p; } } return best; }
  /** The one that the walker will see soonest who goes on like this; none at all if they would pass without seeing it. */
  private ahead(t: Town, all: readonly EncounterPlace[], eye: Eye): EncounterPlace | undefined {
    const [ox, oz] = this.from, l = Math.hypot(eye.x - ox, eye.z - oz), k = l > 4 && l < 60 ? 1 / l : 0, hx = (eye.x - ox) * k, hz = (eye.z - oz) * k; let best: EncounterPlace | undefined, b = 1e9;
    for (const p of all) for (const m of k ? [0, 30, 60, 90, 120, 150] : [0]) { const x = eye.x + hx * m, z = eye.z + hz * m, d = Math.hypot(p.x - x, p.z - z); if (d > 62) continue; if (m + d < b && this.clear(t, x, z, p, d)) { b = m + d; best = p; } break; }
    // or one that they will see down a side street: whoever turns the corner there would otherwise find nobody, since nobody comes out where they already look (if they walk on, the scene ends, see PART.Inside in encounter-escort.ts)
    if (!best && k) for (const p of all) if (p.car) for (const m of [0, 15, 30, 45, 60, 75, 90, 105, 120]) { const x = eye.x + hx * m, z = eye.z + hz * m, d = Math.hypot(p.x - x, p.z - z); if (d < 150 && m + d < b && this.clear(t, x, z, p, d)) { b = m + d; best = p; } } return best;
  }
  /** Do buildings leave the view free from there to a place? */
  private clear(t: Town, x: number, z: number, p: EncounterPlace, d: number): boolean { const n = Math.ceil(d / 4); let run = 0; for (let i = 1; i < n; i++) { if (t.ctx['open'].at(x + ((p.x - x) * i) / n, z + ((p.z - z) * i) / n)) run = 0; else if (++run >= 3) return false; } return true; }
  /** Is there room for NEED more? If not, some who walk where nobody sees them go, and there is a moment later. */
  private room(t: Town): boolean { const F = t.folk; let left = F.cap - F.n; if (left >= NEED) return true; for (let i = F.n - 1; i >= 0 && left < NEED + 4; i--) if (F.st[i] === 0 && F.grp[i]! < 0 && t.ctx.hidden(F.x[i]!, F.z[i]!, NEAR, FAR)) { F.dismiss(i); left++; } return false; }
  private play(a: Scene, t: Town, dt: number, eye: Eye, wet: boolean): void {
    if (!a.over) a.step(dt, eye, wet, this.motions); t.folk.rooms = a.over ? [] : a.rooms ?? this.about(t, a); if (!a.over && a.near < 60) this.seen += dt; const A = a.crowd; if (dt > 0) A.step(dt, a.show);
    for (let k = A.all.length - 1; k >= 0; k--) {
      const o = A.all[k]!; if (!o.find(t)) { A.all.splice(k, 1); continue; } if (o.going) { if (a.over && t.ctx.hidden(o.x, o.z, NEAR, FAR)) t.folk.dismiss(o.i); else t.folk.release(o.i); A.all.splice(k, 1); continue; } o.move(t, a.show, Math.hypot(o.x - eye.x, o.z - eye.z) < CLOSE, this.motions);
    }
    if (a.over && !A.all.length) { const met = a.counts ?? this.seen > 15; if (a.name === 'chair') { if (met) this.coin = 1; } else if (met) this.rest.set(a.name, this.time + AGAIN); this.act = null; t.folk.rooms = []; if (met) this.pause = this.time + PAUSE; this.wait = this.wish || (!met && this.time - this.came < 1.2) ? 0 : 20; this.let(); }
  }
  /** An arm's length round everybody whom it is about. */
  private about(t: Town, a: Scene): Room[] { const own = new Set(a.cast.map(([id]) => id)), F = t.folk; return a.cast.flatMap(([id]) => { const i = F.find(id, 0); return i < 0 ? [] : [{ x: F.x[i]!, z: F.z[i]!, r: 0.75, own }]; }); }
  /** Lets go of what was fetched. */
  private let(): void { this.body?.destroy(); this.body = null; }

  /** After the crowd has been placed. */
  draw(eye: Eye, planes: Float32Array, lodScale: number, casc: readonly { x: number; z: number; r: number }[]): void { const a = this.act; if (!a) return; if (a.cast.length) { for (const c of a.cast) { const q = this.crowd.twin(c[0]); if (q && q.person !== this.model(c[1])) this.dress([c]); /* another season: everybody has changed */ } for (const o of a.crowd.all) this.twins(o, a.cast); } a.draw(); this.body?.draw(eye, planes, lodScale, casc); }
  /** Whoever comes along later and has the face of one of those whom it is about walks on. (At the beginning the crowd sees to that by itself.) */
  private twins(o: Onlooker, cast: Scene['cast']): void { const q = this.crowd.twin(o.id); if (q && !o.going && !o.called && cast.some((c) => this.model(c[1]) === q.person)) o.going = true; }
  /** Which of the crowd's bodies that is, or -1. */
  private model(k: Look): number { const P = this.crowd.assets.people; if (!k.tag) return P.findIndex((p) => p.id === k.body); const want = k.tag.split(' '), l = P.flatMap((p, i) => (want.every((q) => p.tags.includes(q)) ? [i] : [])); return l.length ? l[(k.nth ?? 0) % l.length]! : -1; }
  /** Bodies and clothes of those whom it is about, before they are drawn for the first time. */
  private dress(cast: Scene['cast']): void { for (const [id, { body: _, tag, nth, ...wear }] of cast) { const k = this.model({ body: _, tag, nth }); if (k >= 0) this.crowd.dress(id, k, { skin: 0, ...wear }); } }
}
