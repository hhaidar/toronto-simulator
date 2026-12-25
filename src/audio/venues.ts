/**
 * Music in the city: clubs, bars, restaurant patios and rooftops. From afar the bass through the wall, or dull over the edge of a roof; at the door and on the terrace all of it, loud. The place
 * that is loudest where you stand leads, a second one steps back behind it, a third is not played at all: two pieces of the same strength are not twice the fun, they are mud.
 */
import { MUSIC } from '../models/landmarks/stackt-folk.ts';
import { weekdayOf } from '../shared/calendar.ts';
import type { BuildingsFile } from '../shared/city-types.ts';
import { smoothstep, type EnvState } from '../shared/env.ts';
import { fullness, nightOf, nightOut } from '../shared/nightlife.ts';
import { patioBusy, patioOpen, patioSeason, type PatiosFile } from '../shared/patios-types.ts';
import { ROOF_BARS, roofBusy, type RoofBar } from '../shared/roof-bars.ts';
import { busyness, frontOf, shopHours, shopRand, shopSeed, shopType } from '../shared/shops.ts';
import { cornerGain, cornerTone } from './acoustics.ts';
import type { SoundName } from './bank.ts';
import { clamp01, falloff, Knob, Loop, lowpass, Place, type Desk } from './desk.ts';
import type { Scene } from './scene.ts';

export type VenueKind = 'club' | 'bar' | 'patio' | 'roof';
export interface Venue {
  /** The door, or the middle of a terrace. */ x: number; z: number; /** Floor of a terrace above the street; 0 at the street. */ y?: number; club: boolean; kind?: VenueKind;
  /** How full it is at each full hour, 0..1. */ busy: Float32Array | readonly number[]; /** Decides which nights are good ones. */ seed: number;
  /** What they play, how much faster than written, and how loud against others of the kind. */ music?: SoundName; pace?: number; loud?: number;
  /** Opening and closing time, closing after midnight is above 24. */ hours?: readonly [number, number]; /** Weekday on which it stays shut, 0 = Sunday. */ rest?: number; /** Radius of a terrace, metres; people it seats. */ size?: number; seats?: number; /** A bar that also serves outside. */ patio?: boolean; /** Knows who sits up there. */ roof?: RoofBar;
  /** Place in Doors, and how far the door stands open for somebody just now, 0..1: from the city, see Ears. */ door?: number; ajar?: number; /** Metres of detour round a corner, see AudioVehicle. */ extra?: number;
}

/** What each kind of place plays; the seed decides, but no two within EARSHOT play the same: two copies of one piece, one a little late, are the worst mud of all. */
const PLAYS = { club: ['club', 'club', 'clubSlow', 'clubIsland', 'hiphop'], pub: ['rock', 'rock', 'rock', 'disco', 'hiphop'], sportsbar: ['rock', 'hiphop', 'clubIsland'], cocktail: ['deep', 'jazz', 'disco', 'deep'], patio: ['jazz', 'disco', 'deep'] } as const satisfies Record<string, readonly SoundName[]>;
/** The market of containers on Bathurst Street plays softly: one can talk at every table. */
const MARKET: readonly Venue[] = ([['garden', 'patio', 'disco', 0.62], ['tap', 'bar', 'deep', 0.6], ['club', 'bar', 'jazz', 0.7]] as const).map(([k, kind, music, loud], i): Venue => ({ x: MUSIC[k][0], z: MUSIC[k][1], club: false, kind, music, loud, pace: 1, seed: 0x57ac + 613 * i, hours: [12, 23], rest: 1, seats: 50, busy: Array.from({ length: 24 }, (_, h) => (h < 12 || h > 22 ? 0 : h < 16 ? 0.25 : h < 18 ? 0.6 : h < 22 ? 0.9 : 0.6)) }));
const EARSHOT = 70, /** Everything there is to choose from, when all of the own kind are taken. */ ALL: readonly SoundName[] = ['deep', 'disco', 'hiphop', 'rock', 'jazz', 'clubIsland'];
/** All of them that have their door on the street, the terraces of restaurants, and the bars on the roofs. */
export function findVenues(b: BuildingsFile, patios?: PatiosFile | null, roofs: readonly RoofBar[] = ROOF_BARS): Venue[] {
  const near = (list: readonly { x: number; z: number }[], x: number, z: number, r: number): boolean => list.some((q) => Math.abs(q.x - x) < r && Math.hypot(q.x - x, q.z - z) < r), tables = (patios?.places ?? []).filter((p) => p.seats >= 6);
  const out: Venue[] = roofs.map((r, i) => ({ x: r.x, z: r.z, y: r.y, club: false, kind: 'roof', busy: [], seed: 0x5f3a + 977 * i, music: r.music === 'house' ? 'club' : r.music, pace: 0.985 + 0.03 * shopRand(977 * i + 5, 82), loud: r.loud, size: Math.max(5, Math.min(15, Math.sqrt(r.size / Math.PI))), seats: r.seats, roof: r }));
  const pick = (from: readonly SoundName[], x: number, z: number, seed: number): SoundName => { const k = Math.floor(shopRand(seed, 81) * from.length), far = (m: SoundName): number => out.reduce((d, q) => (q.music === m ? Math.min(d, Math.hypot(q.x - x, q.z - z)) : d), EARSHOT); /* the first that nobody near plays, else the one that is played farthest away */ return [...from.slice(k), ...from.slice(0, k), ...ALL].reduce((a, m) => (far(m) > far(a) ? m : a)); };
  for (const s of b.shops) {
    const t = shopType(s), q = b.buildings[s.b]; if (!q || q.y0 > 1 || (t !== 'club' && t !== 'pub' && t !== 'sportsbar' && t !== 'cocktail')) continue;
    const { door, nx, nz } = frontOf(q, s), ahead = 1.4, seed = shopSeed(s), club = t === 'club', x = door.x + nx * ahead, z = door.z + nz * ahead; out.push({ x, z, club, kind: club ? 'club' : 'bar', seed, busy: Float32Array.from({ length: 24 }, (_, h) => busyness(s, h)), music: pick(PLAYS[t], x, z, seed), pace: club ? 0.965 + 0.07 * shopRand(seed, 82) : 0.98 + 0.04 * shopRand(seed, 82), loud: club ? 1 : t === 'cocktail' ? 0.85 : 1, hours: shopHours(s), patio: near(tables, x, z, 14) });
  }
  tables.forEach((p, i) => { if (near(out, p.x, p.z, 16)) return; const seed = 0x2b11 + 1409 * i; out.push({ x: p.x, z: p.z, club: false, kind: 'patio', seed, busy: [], music: pick(PLAYS.patio, p.x, p.z, seed), pace: 0.98 + 0.04 * shopRand(seed, 82), loud: 0.7 + 0.3 * shopRand(seed, 83), hours: [16, 23], seats: p.seats }); });
  return [...out, ...MARKET];
}

type When = Pick<EnvState, 'hour' | 'day' | 'season' | 'rain' | 'wet' | 'temperature'> & { date?: number };
const fullAt = (v: Venue, { hour, date = -1 }: { hour: number; date?: number }): number => { const h = Math.floor(hour) % 24, a = v.busy[h]!, b = a + (v.busy[(h + 1) % 24]! - a) * (hour - Math.floor(hour)); return b > 0 && v.club ? b * fullness(v.seed, nightOf(date, hour)) : b; };
const seatedOutside = (e: When): boolean => patioSeason(e.season, e.day) && patioOpen(e.hour, e.rain, e.wet, e.temperature);
const shutToday = (v: Venue, e: When): boolean => v.rest !== undefined && (e.date ?? -1) >= 0 && weekdayOf(e.date!) === v.rest;
/** Share of its guests that are there now, 0..1. */
export const guestsOf = (v: Venue, e: When): number => (shutToday(v, e) ? 0 : v.kind === 'roof' ? roofBusy(v.roof!, e) : v.kind === 'patio' ? (seatedOutside(e) ? patioBusy(e.hour, e.temperature) : 0) : fullAt(v, e));
/** How far they turn it up now, 0..1.2: clubs from ten at night, bars from the late afternoon, roofs softly from noon and loud when it gets dark; more on Fridays and Saturdays; nothing once it is closed. */
export function playing(v: Venue, e: When): number {
  if (shutToday(v, e)) return 0;
  const [open, close] = v.roof ? [v.roof.open, v.roof.close] : v.hours ?? [0, 24], h = e.hour < close - 24 ? e.hour + 24 : e.hour; if (h < open || h >= close) return 0; const last = 1 - smoothstep(close - 0.12, close, h), week = 0.78 + 0.26 * nightOut(nightOf(e.date ?? -1, e.hour));
  if (v.kind === 'roof') return roofBusy(v.roof!, e) > 0 ? smoothstep(11, 12, h) * (0.3 + 0.7 * smoothstep(16.5, 20.5, h)) * week * last * v.loud! : 0;
  if (v.kind === 'patio') return seatedOutside(e) ? smoothstep(16.5, 19, h) * week * last * v.loud! : 0;
  return (v.kind === 'club' ? smoothstep(21.85, 22.1, h) * (0.6 + 0.4 * smoothstep(22, 23.3, h)) * Math.min(1.1, 0.35 + 0.65 * fullness(v.seed, nightOf(e.date ?? -1, e.hour))) : (0.5 * smoothstep(15.5, 17.5, h) + 0.5 * smoothstep(18, 21, h)) * week) * last * (v.loud ?? 1);
}

/** For each kind: through the wall (how loud, how far that carries, up to which frequency), through the door or in the open (shut, wide open, how far), and its guests. */
const KIND = {
  club: { wall: 2.7, near: 9, thud: 150, shut: 0.55, wide: 3, door: 5, crowd: 0 },
  bar: { wall: 1.7, near: 6, thud: 330, shut: 0.5, wide: 3.2, door: 4.5, crowd: 1.3 },
  patio: { wall: 0, near: 4, thud: 330, shut: 0.8, wide: 0.8, door: 4, crowd: 0 },
  roof: { wall: 0, near: 9, thud: 330, shut: 2.25, wide: 2.25, door: 9, crowd: 1.6 },
} as const;
/** Metres from which a place is heard at all: at the street, and up on a roof. */ export const VENUE_REACH = { street: 90, roof: 240 } as const;

/** Metres that music on a roof has to go further to reach somebody below: over the edge of the floor it stands on, whatever the map of heights says about the house. */
const overEdge = (v: Venue, flat: number, up: number): number => { if (v.kind !== 'roof' || up > -3) return 0; const r = 0.7 * v.size!; return Math.hypot(Math.max(0, flat - r), up) + Math.hypot(r, 1.6) - Math.hypot(flat, up); };

/** One place that plays: its loudspeakers and its guests. Lets go of the one softly before it takes the next. */
class Stage {
  private readonly place: Place; private readonly guests: Place; private readonly input: GainNode; private readonly thud: Knob[]; private readonly wall: Knob; private readonly bright: Knob; private readonly door: Knob; private readonly wide: Knob; private readonly loops = new Map<SoundName, Loop>(); private readonly room: Loop; private readonly voices: Loop;
  at: Venue | null = null; /** How loud it is where you are, whatever the door does; and how much it has a right to lead: who stands right at a door wants to hear that one. */ loud = 0; claim = 0; /** What is left to it beside a louder one. */ share = 1; /** 1 = you stand among the guests. */ inside = 0;
  private level = 0; private hush = 0; private gap = 0; private open = false; private wait = 3; private extra = 0; private glass = 4;
  constructor(private readonly desk: Desk) {
    const c = desk.ctx, gain = (): GainNode => { const g = c.createGain(); g.gain.value = 0; g.gain.automationRate = 'k-rate'; return g; }; this.place = new Place(desk, 'music'); this.guests = new Place(desk, 'people'); this.input = c.createGain();
    const a = lowpass(c, 150), b = lowpass(c, 150), w = gain(), t = lowpass(c, 1200), d = gain(), all = gain(); this.input.connect(a).connect(b).connect(w).connect(this.place.input); this.input.connect(t).connect(d).connect(this.place.input); this.input.connect(all).connect(desk.bus.music); // (both ears only up on the terrace, elsewhere it comes from one spot)
    this.thud = [new Knob(a.frequency, 0.05, 150), new Knob(b.frequency, 0.05, 150)]; this.wall = new Knob(w.gain, 0.12, 0); this.bright = new Knob(t.frequency, 0.08, 1200, 0.03); this.door = new Knob(d.gain, 0.09, 0); this.wide = new Knob(all.gain, 0.25, 0);
    this.room = new Loop(desk, 'bar', this.guests.input, { tau: 0.3 }); this.voices = new Loop(desk, 'voices', this.guests.input, { tau: 0.3 });
  }
  update(s: Scene, next: Venue | null): void {
    const d = this.desk, dt = s.dt, now = d.now, same = next !== null && next === this.at; this.hush = Math.max(0, this.hush - dt); this.level = clamp01(this.level + (same && !this.hush ? dt : -dt) * 1.3);
    if (!this.level && !same) { if (this.at) this.hush = 0.5; this.at = next; this.extra = next?.extra ?? 0; this.share = 1; if (next?.music) d.bank.prepare(next.music); } // (half a second until the last note of the old one is gone)
    const v = this.at, k = KIND[v?.kind ?? 'bar'], play = v ? playing(v, s.env) : 0, full = v ? Math.min(1, guestsOf(v, s.env)) : 0; for (const [n, l] of this.loops) if (n !== v?.music || play < 0.01) l.set(0); if (!v || !(this.level > 0) || (play < 0.01 && full < 0.02)) { this.room.set(0); this.voices.set(0); this.loud = this.claim = this.inside = 0; this.place.to(0, 0, 8000, 0); this.guests.to(0, 0, 8000, 0); this.wide.to(0, now); return; }
    // the door: open while somebody goes through it; where nobody knows, now and then. On warm evenings bars have their windows open, and with tables outside the loudspeakers stand there too
    if ((this.wait -= dt) < 0) { this.open = !this.open; this.wait = this.open ? 1.1 + d.rnd() * 1.8 : (3 + d.rnd() * 12) / (0.35 + full); }
    const air = v.kind === 'bar' ? (v.patio && seatedOutside(s.env) ? 0.8 : 0.5 * smoothstep(14, 21, s.env.temperature) * (1 - s.rain)) : 0, swing = v.ajar ?? (this.open ? 1 : 0); this.gap += (Math.max(swing, air) - this.gap) * (1 - Math.exp(-dt / 0.22)); 
    const roof = v.kind === 'roof', R = v.size ?? 0, h = s.head.at(v.x, v.z, (v.y ?? 0) + 1.7), pan = h.pan, up = h.y - (v.y ?? 0) - 1.7, flat = Math.hypot(v.x - h.x, v.z - h.z); this.extra += (Math.max(v.extra ?? 0, overEdge(v, flat, up)) - this.extra) * (1 - Math.exp(-dt / 0.3)); const extra = this.extra < 0.03 ? 0 : this.extra, way = (roof ? Math.hypot(Math.max(0, flat - 0.6 * R), up) : h.d) + extra;
    this.inside = roof ? (1 - smoothstep(0.9 * R, 1.6 * R + 2, flat)) * (1 - smoothstep(2.5, 6, Math.abs(up))) : 0; const under = roof && up < -3 && extra > 0, tone = Math.min(h.tone, cornerTone(extra) * (under ? 0.45 : 1)), reach = roof ? VENUE_REACH.roof : VENUE_REACH.street;
    const g = this.gap, ref = roof ? 5 + 0.6 * R : k.door, by = this.level * this.share * (1 - smoothstep(0.62 * reach, reach, h.d)) * cornerGain(extra), out = falloff(way, ref), thud = falloff(way, k.near), room = this.inside;
    // the music
    let loop = v.music && this.loops.get(v.music); if (v.music && !loop) this.loops.set(v.music, (loop = new Loop(d, v.music, this.input, { tau: 0.12 }))); this.loud = this.level * play * (1 - smoothstep(0.62 * reach, reach, h.d)) * cornerGain(extra) * Math.max(0.6 * k.wall * thud, (k.shut + (k.wide - k.shut) * (v.kind === 'bar' ? air : 0)) * out); this.claim = this.loud * (0.5 + falloff(way, 3.5));
    loop?.set(play, v.pace ?? 1, by * Math.max(k.wall * thud, k.wide * out)); for (const q of this.thud) q.to(k.thud, now); this.wall.to(k.wall * thud * (1 - 0.65 * g), now); /* (what comes out at the door is in it already) */ this.bright.to(roof || v.kind === 'patio' ? 16000 : 1500 + 9500 * g ** 1.3, now); this.door.to((k.shut + (k.wide - k.shut) * g) * out * (1 - 0.8 * room), now); this.wide.to(by * 0.72 * k.wide * room, now); this.place.to(by, pan, tone, 0.1 + 0.16 * g * (1 - room), 0.1);
    // the guests: through the door of a bar, over the edge of a roof; up there they are all around you as well, see Ears.people
    const talk = k.crowd * this.level * full * falloff(way, roof ? 0.7 * ref : 5) * (1 - smoothstep(0.62 * reach, reach, h.d)) * cornerGain(extra); this.room.set(v.kind === 'bar' ? 0.34 + 0.42 * g : 0, 1, talk); this.voices.set(roof ? 0.75 : 0, 1.02, talk); this.guests.to(talk * (1 - 0.45 * room), pan, Math.min(tone, roof ? 9000 : 700 + 4200 * g), 0.15, 0.12);
    if (room > 0.3 && (this.glass -= dt * full * room) < 0) { this.glass = 0.7 + 2.2 * d.rnd(); d.shotAt('cutlery', s.head, h.x + 9 * (d.rnd() - 0.5), h.z + 9 * (d.rnd() - 0.5), 3, 0.25 + 0.3 * d.rnd(), 0.1, { late: 0.6, stray: [0.05, 2.5], out: 'people' }, 0, h.y - 0.7); }
  }
}

/** Somebody with a guitar in the street: no louder than a guitar is, so that you come across it. */
class Busker {
  private readonly place: Place; private readonly loop: Loop; private level = 0; private x = 0; private z = 0; private extra = 0;
  constructor(desk: Desk) { this.place = new Place(desk, 'music'); this.loop = new Loop(desk, 'guitar', this.place.input, { tau: 0.4 }); }
  update(s: Scene, party: number): void {
    const q = s.f.guitar, same = !!q && Math.hypot(q.x - this.x, q.z - this.z) < 3; this.level = Math.max(0, Math.min(1, this.level + (same ? s.dt : -s.dt) * 0.9)); if (q && (same || !this.level)) { this.x = q.x; this.z = q.z; this.extra = q.extra ?? 0; }
    if (!this.level || s.low < 0.05) { this.loop.set(0); return; } const h = s.head.at(this.x, this.z, 1.1), gain = this.level * falloff(h.d + this.extra, 3.2) * (1 - smoothstep(48, 72, h.d)) * cornerGain(this.extra) * s.low * (1 - 0.7 * party);
    this.loop.set(1, 1, gain); this.place.to(gain * 0.95, h.pan, Math.min(h.tone, cornerTone(this.extra)), 0.22 + 0.3 * smoothstep(8, 40, h.d), 0.1);
  }
}

/** The second one stays this far below the first, as a share; and one has to be so much louder to take the lead. */ const BEHIND = 0.3, TAKES_OVER = 1.25;
export class Nightlife {
  private readonly busker: Busker; private readonly stages: readonly [Stage, Stage]; private wait = 0; private readonly want: [Venue | null, Venue | null] = [null, null]; private lead: 0 | 1 = 0; private party = 0;
  constructor(private readonly desk: Desk) { this.busker = new Busker(desk); this.stages = [new Stage(desk), new Stage(desk)]; }
  update(s: Scene): void {
    if ((this.wait -= s.dt) <= 0) { this.wait = 0.4; this.choose(s); }
    const [a, b] = this.stages, t = s.dt; a.update(s, this.want[0]); b.update(s, this.want[1]);
    const first = this.stages[this.lead], other = this.stages[this.lead ? 0 : 1]; if (other.claim > first.claim * TAKES_OVER) this.lead = this.lead ? 0 : 1;
    this.stages.forEach((q, i) => { const front = this.stages[i ? 0 : 1].loud, to = i === this.lead || !(q.loud > 0) ? 1 : Math.min(1, (BEHIND * front) / q.loud); q.share += (to - q.share) * Math.min(1, t * 1.6); });
    // what else sounds in the street makes room for loud music, slowly, whatever a door does
    const loud = Math.max(a.loud * a.share, b.loud * b.share) * this.desk.open, to = smoothstep(0.3, 1.8, loud); this.party += (to - this.party) * Math.min(1, t * (to > this.party ? 1.1 : 0.7)); this.desk.party = this.party; this.busker.update(s, this.party);
  }
  /** The two that are loudest here, and never two with the same piece. Who plays already is only replaced by one that is clearly louder. */
  private choose(s: Scene): void {
    const { x, z } = s.f, y = s.head.y, held = this.stages.map((q) => q.at); let one: Venue | null = null, two: Venue | null = null, best = 0, next = 0; const list = s.f.venues ?? [];
    const rank = (v: Venue): number => { const roof = v.kind === 'roof', d = Math.hypot(v.x - x, v.z - z, (v.y ?? 0) + 1.7 - y), reach = roof ? VENUE_REACH.roof : VENUE_REACH.street; if (d > reach) return 0; const k = KIND[v.kind ?? 'bar']; return (playing(v, s.env) + 0.06 * guestsOf(v, s.env)) * Math.max(0.6 * k.wall * falloff(d, k.near), k.shut * falloff(d, roof ? 5 + 0.6 * v.size! : k.door)) * cornerGain(Math.max(v.extra ?? 0, overEdge(v, Math.hypot(v.x - x, v.z - z), y - (v.y ?? 0) - 1.7))) * (1 - smoothstep(0.62 * reach, reach, d)) * (held.includes(v) ? 1.3 : 1); };
    for (const v of list) { const r = rank(v); if (r > best) { best = r; one = v; } } for (const v of list) { if (v === one || v.music === one?.music) continue; const r = rank(v); if (r > next) { next = r; two = v; } } if (best < 0.004) one = null; if (next < Math.max(0.004, 0.1 * best)) two = null; // (nobody would hear it)
    // everybody keeps the stage they are on
    const w = this.want; if (one && one === held[1] || two && two === held[0]) { w[0] = two; w[1] = one; } else { w[0] = one; w[1] = two; }
  }
}
