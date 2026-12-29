/**
 * Behind the scenes, for the screen under the tilde key (ui/stage.ts): puts vehicles on the street, takes the visitor to one of the special events and lets it begin, finds the way back from
 * there, and writes the address of a spot. Everything uses what the city has anyway: a vehicle is one of the visitor's own (sim/own.ts) in a place that sim/berths.ts finds, and an event is
 * the same scene that a walk through the right streets meets once in a while (world/encounters.ts and others).
 */
import { ENCOUNTER_PLACES, type EncounterPlace } from '../shared/encounter-places.ts';
import { Season } from '../shared/env.ts';
import type { Hue } from '../shared/paint.ts';
import { pickOf, PURRARI_SHARE } from '../shared/paint.ts';
import { SHEET } from '../shared/sheets.ts';
import type { Ride, Said, Show, StageApi } from '../ui/api.ts';
import type { Ground } from '../sim/berths.ts';
import { ikea } from '../sim/darwin.ts';
import type { Own } from '../sim/own.ts';
import { DIMS, VT } from '../sim/types.ts';
import { BIKES, CARS } from '../drive/specs.ts';
import { NewsChopper } from '../world/chopper.ts';
import { DK_AT } from '../world/dk.ts';
import { K } from '../world/ground.ts';
import { seen, type Visit } from './again.ts';
import { PLACES } from './places.ts';
import type { Simulation } from './simulation.ts';

const yes = (text: string): Said => ({ ok: true, text }), no = (text: string): Said => ({ ok: false, text });
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1), one = (name: string): string => `${/^([aeio]|SUV)/i.test(name) ? 'an' : 'a'} ${name}`;

// ---------------------------------------------------------------------------------------------------------------- vehicles
/** `livery`: the one colour it comes in, or the main one of its livery. */
const RIDES: readonly (Ride & { livery?: string })[] = [
  ...[VT.Sedan, VT.Hatch, VT.TallHatch, VT.Suv].map((type) => car(type)), car(VT.Chauffeur, '#1b1c1f'), car(VT.Pickup), car(VT.Electric), car(VT.Crossover), car(VT.Fastback), car(VT.SuperGt), car(VT.Supercar),
  { id: 'purrari', name: 'Purrari', type: VT.Supercar, painted: false, livery: '#45c9f7' }, car(VT.Van), car(VT.BoxTruck), car(VT.Taxi, '#e8752a'), car(VT.Bus, '#c8202f'), car(VT.Police, '#5a5c61'), car(VT.Ambulance, '#f1f1ee'), car(VT.FireEngine, '#b3202a'),
  { id: 'share', name: cap(BIKES.share.name), type: VT.Cyclist, bike: 'share', painted: false, livery: '#1f2023' }, { id: 'ebike', name: cap(BIKES.ebike.name), type: VT.Cyclist, bike: 'ebike', painted: false, livery: '#1f2023' },
];
function car(type: number, livery?: string): Ride & { livery?: string } { const name = CARS[type]!.name; return { id: name.replace(/ /g, '-'), name: cap(name), type, painted: !livery, livery }; }
/** What it is called in the middle of a sentence. */ const called = (r: Ride): string => (r.bike ? BIKES[r.bike].name : r.id === 'purrari' ? r.name : CARS[r.type]!.name);
/** Colours to ask for, `any` first: the shades that one takes for the same colour from across the street. */
const PAINTS: readonly ('any' | Hue)[] = ['any', 'white', 'silver', 'grey', 'black', 'red', 'orange', 'yellow', 'green', 'blue', 'brown'];
const rgb = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
/** How unlike two colours look, roughly: the eye sees green best. */
const unlike = (a: number, b: number): number => { const [r, g, u] = rgb(a), [R, G, U] = rgb(b), m = (r + R) / 512; return (2 + m) * (r - R) ** 2 + 4 * (g - G) ** 2 + (3 - m) * (u - U) ** 2; };

// ------------------------------------------------------------------------------------------------------------------ events
type Act = EncounterPlace['act'];
interface Scene extends Show { /** Is there such a thing here, on this part of the map and this device? */ here(b: Backstage): boolean; go(b: Backstage): Promise<Said> }
const meets = (act: Act) => (b: Backstage): boolean => b.stageOf(act).length > 0;
const SCENES: readonly Scene[] = [
  { id: 'star', name: 'The star leaves', text: 'Out of a side door: guards, a black car, and everybody wants a picture.', where: 'A side door downtown', here: meets('star'), go: (b) => b.meet('star', 'Watch the door.') },
  { id: 'premier', name: 'The premier leaves', text: 'An appointment is over. Officers wait at the door, a car at the kerb.', where: SHEET.id === 'queenspark' ? 'The Legislature' : 'Downtown', here: meets('premier'), go: (b) => b.meet('premier', 'Watch the door.') },
  { id: 'mayor', name: 'The mayor shakes hands', text: 'Hello here, a picture there, and on to the next one.', where: 'City Hall', here: meets('mayor'), go: (b) => b.meet('mayor', 'Everybody gets a handshake.') },
  { id: 'strong', name: 'The strong man', text: 'Push-ups on the square while people stop and clap along.', where: 'Yonge and Dundas', here: meets('strong'), go: (b) => b.meet('strong', 'Count along.') },
  { id: 'chair', name: 'The falling chair', text: 'It comes from the 45th floor. Nobody gets hurt.', where: 'York and Lake Shore', here: meets('chair'), go: (b) => b.meet('chair', 'Look up.') },
  { id: 'darwin', name: 'Darwin at IKEA', text: 'A small shopper in a good coat waits outside.', where: 'IKEA', here: (b) => !!b.shop, go: (b) => b.darwin() },
  { id: 'dk', name: 'DK on his steps', text: 'Sits there with a cold drink and watches the street.', where: '257 Adelaide St W', here: () => SHEET.id === 'downtown', go: (b) => b.dk() },
  { id: 'raccoon', name: 'A raccoon in the garbage', text: 'Lifts the lid with its head and looks who is coming.', where: 'The nearest bin, after dark', here: (b) => !!b.den?.bins.length, go: (b) => b.raccoon() },
  { id: 'fair', name: 'The Ex is in town', text: 'Rides, lights and food stands, on a day in late August.', where: 'Exhibition Place', here: () => PLACES.some((p) => p.fair), go: (b) => b.fair() },
  { id: 'helicopter', name: 'The news helicopter', text: 'Comes to circle above the worst traffic near you.', where: 'Above you', here: (b) => !!b.sim.world?.chopper, go: (b) => b.helicopter() },
];

/** Metres: how far away from a scene somebody stands to see all of it, best first. */ const AWAY: Record<Act, readonly number[]> = { star: [9, 11, 7.5, 13, 16], premier: [9, 11, 7.5, 13, 16], mayor: [7, 8.5, 6, 10.5], strong: [7, 8.5, 6, 10.5], chair: [22, 26, 19, 30, 36] };
/** How high up what one looks at is, m; for the chair high enough to have the sky in the picture. */ const EYES: Record<Act, number> = { star: 1.5, premier: 1.5, mayor: 1.4, strong: 0.8, chair: 9 };
/** Hours between the change of the clock and the time at which nobody would come any more, or not yet. */ const SOON = 0.25, LATE = 0.75;
/** So many places are tried before it is said that nothing comes of it. */ const TRIES = 3;
/** Seconds that the helicopter has been on its way already: somebody waits for it. */ const AHEAD = 45;

/** Where one was before a jump. */ interface Stop { name: string; visit: Visit; /** An event has changed the hour or the weather since: they come back too. */ sky: boolean }
interface Look { x: number; z: number; yaw: number; pitch: number }

export class Backstage implements StageApi {
  readonly rides = RIDES; readonly paints = PAINTS; private readonly mine = new Set<number>(); private readonly trail: Stop[] = []; private busy = false; /** Places where a scene has been already, by its name: next time it is another one. */ private readonly been = new Map<string, number[]>();
  constructor(readonly sim: Simulation) {}
  private get ready(): boolean { return !!this.sim.world && !!this.sim.player; }

  // --- vehicles
  private pickIn(type: number, paint: string): number {
    const P = this.sim.world.fleet.palettes[type]!, n = type === VT.Supercar ? 64 - PURRARI_SHARE * 64 : type === VT.Police ? 63 : 64; if (paint === 'any') return Math.floor(Math.random() * n);
    const want = this.sim.world.fleet.palettes[VT.Sedan]![Math.floor(pickOf(paint as Hue) * 64)]!; let best = 0, b = Infinity; for (let i = 0; i < n; i++) { const d = unlike(P[i]!, want); if (d < b) { b = d; best = i; } } return best;
  }
  private tint(r: Ride, paint: string): number { return r.bike ? (r.bike === 'share' ? 0.25 : 0.75) : r.id === 'purrari' ? 1 - PURRARI_SHARE / 2 : (this.pickIn(r.type, r.painted ? paint : 'any') + 0.5) / 64; }
  colour(id: string, paint: string): string { const r = RIDES.find((q) => q.id === id); if (!r?.painted) return r?.livery ?? ''; if (paint === 'any' || !this.sim.world?.fleet) return ''; return `rgb(${rgb(this.sim.world.fleet.palettes[r.type]![this.pickIn(r.type, paint)]!).join(' ')})`; }

  private readonly ground: Ground = {
    solid: (x, z, r, y) => this.sim.world.collider.bars(x, z, r, y), level: (x, z, y) => this.sim.world.collider.level(x, z, y),
    inside: (x, z) => this.sim.world.collider.within(x, z), sees: (a, b, c, d) => this.sim.world.collider.sees(a, b, c, d),
    barred: (x, z) => { const k = this.sim.world.collider.surface(x, z); return k === K.Track || k === K.Ballast || k === K.Pool || k === K.Quay || k === K.Outer || k === K.Retain; },
  };
  ride(id: string, paint: string, drive: boolean): Said {
    const r = RIDES.find((q) => q.id === id), s = this.sim, sim = this.ready ? s.world.sim : null; if (!r || !sim) return no('The city is not there yet.'); if (s.deep()) return no('Nobody drives down here. Try it up on the street.'); return drive ? this.wheel(r, this.tint(r, paint)) : this.front(r, this.tint(r, paint));
  }
  /** In front of the visitor, where they can see it. */
  private front(r: Ride, tint: number): Said {
    const s = this.sim, p = s.player, C = s.world.collider, st = s.state, D = s.drive.own, half = DIMS[r.type]!.length / 2, far = (o: Own): number => Math.max(1, Math.round(Math.hypot(o.x - st.x, o.z - st.z) - (D ? 0 : half * 0.6))); let o: Own | null;
    const up = !D && (p.mode !== 'walk' || (p.feet > 2.5 && !C.sky?.up(p.x, p.z, p.feet)));
    if (up) { const [x, z] = this.below(st.x, st.y, st.z, st.yaw, p.mode === 'tour' ? s.tour.pitch : p.pitch); o = s.world.sim!.berths.put({ type: r.type, x, y: 0, z, yaw: st.yaw, me: null }, this.ground, tint); }
    else {
      // the screen covers the left of a wide picture, so the middle of what is to be seen lies to the right of where they look
      const at = p.yaw - (innerWidth > innerHeight ? 0.15 : 0), x = D?.x ?? p.x, z = D?.z ?? p.z, gap = D ? D.hl + 6 + 1.6 * Math.abs(D.speed) : r.bike ? 1.4 : 2.6, a = gap + (r.bike ? 0.6 : half * 0.6) + 1; o = null;
      for (const turn of [0, -Math.PI / 2, Math.PI / 2, Math.PI]) { const yaw = at + turn; o ??= s.world.sim!.berths.put({ type: r.type, x: x - Math.sin(yaw) * a, y: D?.y ?? Math.max(0, p.feet), z: z - Math.cos(yaw) * a, yaw, me: { x, z, yaw, gap } }, this.ground, tint); } // (whoever looks at a wall gets it beside them, or behind)
    }
    if (!o) return no(`No room for ${one(called(r))} here. Try a wider street.`); this.mine.add(o.id);
    const side = Math.atan2(-(o.x - st.x) * Math.cos(st.yaw) + (o.z - st.z) * Math.sin(st.yaw), -(o.x - st.x) * Math.sin(st.yaw) - (o.z - st.z) * Math.cos(st.yaw)); const l = side > 0 ? 'left' : 'right', q = Math.abs(side); return yes(`${r.name}, ${far(o)} m ${up ? 'away' : q < 0.42 ? 'ahead' : q < 1.1 ? `ahead on the ${l}` : q < 2.3 ? `to your ${l}` : 'behind you'}`);
  }
  /** Into the driver's seat, right here; whoever is driving something else gets this instead. */
  private wheel(r: Ride, tint: number): Said {
    const s = this.sim, p = s.player, sim = s.world.sim!, C = s.world.collider; if (p.mode === 'tour') s.setMode('walk'); const old = s.drive.own, high = !old && (p.mode === 'fly' || (p.feet > 2.5 && !C.sky?.up(p.x, p.z, p.feet))), [x, z] = old ? [old.x, old.z] : high ? this.below(s.state.x, s.state.y, s.state.z, p.yaw, p.pitch) : [p.x, p.z], y = old?.y ?? (high ? 0 : Math.max(0, p.feet)), yaw = old?.yaw ?? p.yaw;
    const o = sim.berths.put({ type: r.type, x, y, z, yaw, me: null, here: old && { x, y, z, yaw }, but: old?.id }, this.ground, tint); if (!o) return no(`No room for ${one(called(r))} here. Try a wider street.`);
    if (old) { s.drive.eject(); const i = sim.own.list.indexOf(old); if (i >= 0) sim.own.drop(i); this.mine.delete(old.id); }
    this.mine.add(o.id); s.arrive({ x: o.x, z: o.z, yaw: o.yaw, level: o.y }); s.drive.board(o); s.moved(); return yes(s.state.touch.on || s.state.pad.on ? `${r.bike ? 'On' : 'At the wheel of'} ${one(called(r))}` : r.bike ? 'W to pedal, E to get off' : 'W to go, E to get out');
  }
  /** Where somebody looks who is in the air or on a roof: a spot on open ground, no farther away than one can still make out a car. */
  private below(x: number, y: number, z: number, yaw: number, pitch: number): [number, number] {
    const h = this.sim.world.heightAt, s = -Math.sin(yaw), c = -Math.cos(yaw), far = Math.min(Math.max(25, Math.min(170, y * 2.5)), pitch < -0.02 ? y / Math.tan(-pitch) : Infinity); let at = -1;
    for (let t = 0; t < 260; t += 1.5) { const top = h(x + s * t, z + c * t); if (top < 2.5) { at = t; if (t >= far) break; } else if (at >= 0 && top > y * (1 - t / Math.max(far, 1))) break; }
    at = Math.max(0, at); return [x + s * at, z + c * at];
  }
  get out(): number { let n = 0; for (const o of this.sim.world?.sim?.own.list ?? []) if (this.mine.has(o.id) && !o.driven) n++; return n; }
  clear(): Said { const own = this.sim.world?.sim?.own; let n = 0; if (own) for (let i = own.list.length - 1; i >= 0; i--) { const o = own.list[i]!; if (this.mine.has(o.id) && !o.driven) { own.drop(i); this.mine.delete(o.id); n++; } } return n ? yes(n > 1 ? `${n} vehicles gone` : 'Gone') : no('There is none of yours.'); }

  // --- the way back
  /** Called before every jump to another place. */
  note(sky = false): void { const s = this.sim; if (!this.ready) return; this.trail.push({ name: s.state.nearby || s.state.street || 'where you were', visit: seen(s), sky }); if (this.trail.length > 20) this.trail.shift(); }
  get way(): string { return this.trail.at(-1)?.name ?? ''; }
  back(): Said {
    const q = this.trail.pop(), s = this.sim, v = q?.visit; if (!q || !v?.spot) return no('You have not been anywhere else yet.'); const d = s.director, { car, ...spot } = v.spot;
    if (q.sky) { d.setSeason(v.season); d.setWeather(v.weather, true); if (v.auto) d.setWeather('auto'); Object.assign(d.env, { day: v.day, date: v.date, mood: v.mood, draw: v.draw }); d.setHour(v.hour); s.world.encounters?.stop(); }
    const own = car && s.world.sim?.own.list.find((o) => !o.driven && !o.loose && o.type === car.type && o.tint === car.tint && Math.hypot(o.x - spot.x, o.z - spot.z) < 6); s.go({ ...spot, ...(own ? {} : { car }) }); if (own) s.drive.board(own); return yes(`Back at ${q.name}`);
  }
  link(): string {
    const s = this.sim, u = new URL(location.pathname, location.origin), q = u.searchParams, r = (n: number, d: number): string => String(+n.toFixed(d)), d = s.director; if (SHEET.id !== 'downtown') q.set('sheet', SHEET.id); if (!this.ready) return u.href;
    const { spot } = seen(s), deck = spot!.deck && PLACES.find((p) => p.deck); if (deck) q.set('place', deck.id); else { const at = s.player.mode === 'tour' ? { x: s.tour.x, y: s.tour.y, z: s.tour.z, yaw: s.tour.yaw, pitch: s.tour.pitch } : spot!; q.set('x', r(at.x, 1)); q.set('z', r(at.z, 1)); q.set('yaw', r(Math.atan2(Math.sin(at.yaw), Math.cos(at.yaw)), 2)); if (at.pitch) q.set('pitch', r(at.pitch, 2)); if (at.y !== undefined) q.set('y', r(at.y, 1)); else if (spot!.level !== undefined) q.set('level', r(spot!.level, 1)); }
    q.set('hour', r(d.env.hour, 2)); q.set('weather', d.weather); q.set('season', Object.keys(Season)[d.env.season]!.toLowerCase()); q.set('day', String(Math.floor(d.env.day))); if (s.state.gridlock) q.set('gridlock', '1'); return u.href;
  }

  // --- special events
  get shows(): readonly Show[] { return this.ready ? SCENES.filter((q) => q.here(this)) : []; }
  async show(id: string): Promise<Said> { const q = SCENES.find((c) => c.id === id); if (!q || !this.ready || !q.here(this)) return no('That does not happen here.'); if (this.busy) return no('One moment, the last one is still on its way.'); this.busy = true; try { return await q.go(this); } finally { this.busy = false; } }

  /** Where one of the rare scenes can be, on this part of the map; nowhere on a phone, which has no people to spare for it. */
  stageOf(act: Act): EncounterPlace[] { return this.sim.world?.encounters ? ENCOUNTER_PLACES.filter((p) => p.act === act && (p.sheet ?? 'downtown') === SHEET.id) : []; }
  get shop(): ReturnType<typeof ikea> { return this.sim.world?.sim?.wild ? ikea(this.sim.world.buildings) : null; }
  get den() { return this.sim.world?.sim?.wild?.den ?? null; }

  /** Dry, at an hour at which it may begin, and somewhere from where one sees it: then it is called for. */
  async meet(act: Act, hint: string): Promise<Said> {
    const s = this.sim, E = s.world.encounters!, all = this.stageOf(act), been = this.been.get(act) ?? [], hour = s.director.env.hour, fits = (p: EncounterPlace): number => Math.abs(wrap(this.fitting(p, hour) - hour)), order = all.map((_, i) => i).sort((a, b) => cost(a) - cost(b)); let tries = 0;
    function cost(i: number): number { const p = all[i]!; return Math.hypot(p.x - s.state.x, p.z - s.state.z) + 400 * fits(p) + (been.includes(i) ? 1e5 * (1 + been.indexOf(i)) : 0); }
    for (const i of order) {
      const p = all[i]!, at = this.view(p); if (!at) continue; if (!tries++) this.note(true); E.stop(); if (s.director.clearUp()) s.world.renderer.cut(); const h = this.fitting(p, s.director.env.hour); if (h !== s.director.env.hour) s.setHour(h);
      s.go(at); this.been.set(act, [...been.filter((q) => q !== i), i].slice(-Math.max(1, all.length - 1))); if (await E.begin(act, i)) return yes(hint); if (tries >= TRIES || Math.hypot(s.state.x - at.x, s.state.z - at.z) > 60) break; // (or the visitor has gone elsewhere in the meantime)
    }
    return no('Nobody came this time. Try it again.');
  }
  /** The hour itself if it can begin then, or the nearest one. */
  private fitting(p: EncounterPlace, hour: number): number { const a = p.from + SOON, b = p.till - LATE; return hour >= p.from && hour <= b ? hour : Math.abs(wrap(a - hour)) < Math.abs(wrap(b - hour)) ? a : b; }
  /** In front of whoever it is about, on open ground, out of the way of the door and of the car. */
  private view(p: EncounterPlace): Look | null { const ways: (readonly [number, number])[] = []; for (const q of [p.door, p.car, p.steps?.down[0]]) if (q) ways.push([q[0]!, q[1]!]); return this.stand(p.x, p.z, p.yaw, EYES[p.act], AWAY[p.act], ways); }
  private stand(x: number, z: number, yaw: number, high: number, away: readonly number[], ways: readonly (readonly [number, number])[] = []): Look | null {
    const s = this.sim, C = s.world.collider, h = s.world.heightAt; let best: Look | null = null, b = Infinity;
    for (const [n, r] of away.entries()) for (let k = 0; k < 13; k++) {
      const a = ((k + 1) >> 1) * (k & 1 ? 1 : -1) * 0.26, X = x - Math.sin(yaw + a) * r, Z = z - Math.cos(yaw + a) * r; let cost = n * 0.8 + Math.abs(a) * 1.6; if (cost >= b || !s.stands(X, Z) || ways.some(([u, v]) => aside(X, Z, x, z, u, v) < 3.2)) continue;
      const steps = Math.ceil(r / 0.4); for (let i = 1; i < steps - 2 && cost < b; i++) { const t = i / steps, u = X + (x - X) * t, v = Z + (z - Z) * t; if (h(u, v) > 2.4) cost = Infinity; else if (C.blocked(u, v, 0.1)) cost += 0.7; } /* (over a bench one sees, through a tree a little) */
      if (cost < b) { b = cost; best = { x: X, z: Z, yaw: Math.atan2(X - x, Z - z), pitch: Math.atan2(high - 1.65, r) }; }
    }
    return best;
  }
  async darwin(): Promise<Said> { const f = this.shop!, s = this.sim; this.note(); s.world.sim!.wild!.callDarwin(); s.go({ x: f.door.x + 3.8 * f.nx + 0.65 * f.tx, z: f.door.z + 3.8 * f.nz + 0.65 * f.tz, yaw: Math.atan2(f.nx, f.nz), pitch: -0.455 }); return yes('Look down.'); }
  async dk(): Promise<Said> { const at = this.stand(DK_AT.x, DK_AT.z, DK_AT.yaw, 0.9, [6.5, 5.5, 8, 10, 13]); if (!at) return no('Nobody came this time. Try it again.'); this.note(); this.sim.world.dk.here = true; this.sim.go(at); return yes('He has all day.'); }
  async raccoon(): Promise<Said> {
    const s = this.sim, d = this.den!, X = s.state.x, Z = s.state.z, last = this.been.get('raccoon') ?? [], l = d.bins.map((b, i) => ({ b, i, far: Math.hypot(b.x - X, b.z - Z) + (last.includes(i) ? 1e5 : 0) })).sort((a, b) => a.far - b.far).slice(0, 60);
    for (const { b, i } of l) {
      const at = this.stand(b.x, b.z, b.yaw, 1, [5.5, 4.8, 6.5]); if (!at) continue; this.been.set('raccoon', [...last, i].slice(-12)); this.note(true); if (s.director.clearUp()) s.world.renderer.cut(); if (s.director.env.night < 0.5) s.setHour(22); s.go(at);
      await this.frames(3); d.summon(b.x, b.z); return yes('Keep still. It is shy.'); // (the jump has emptied all bins)
    }
    return no('No bin near here that one could look at.');
  }
  async fair(): Promise<Said> { this.note(true); this.sim.go(PLACES.find((p) => p.fair)!); return yes('Walk in, everything is open.'); }
  async helicopter(): Promise<Said> {
    const s = this.sim, d = s.director, c = s.world.chopper!; if (s.deep()) return no('No sky down here. Try it up on the street.'); if (NewsChopper.grounded(d.env)) { d.clearUp(); if (NewsChopper.grounded(d.env)) d.setWeather('fair', true); s.moved(); }
    if (!c.call(s.state, d.env.time, s.world.sim?.vehicles ?? null, undefined, AHEAD)) return no('It is here already. Look up.'); await this.frames(3); const n = c.now; if (!n) return yes('It is on its way. Listen.');
    const way = Math.round(Math.atan2(n.x - s.state.x, -(n.z - s.state.z)) / (Math.PI / 4)); return yes(`It comes from the ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][(way + 8) % 8]}.`);
  }
  /** Until so many pictures later: then the city has noticed what has changed. */
  private frames(n: number): Promise<void> { return new Promise((done) => { const until = this.sim.frames + n, wait = (): void => { if (this.sim.frames >= until) done(); else requestAnimationFrame(wait); }; wait(); }); }
}
/** Hours from -12 to 12. */ const wrap = (h: number): number => ((((h + 12) % 24) + 24) % 24) - 12;
/** Metres from a point to the way from a to b. */
function aside(x: number, z: number, ax: number, az: number, bx: number, bz: number): number { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }
