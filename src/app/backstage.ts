/**
 * Behind the scenes, for the screen under the tilde key (ui/stage.ts): puts vehicles on the street, takes the visitor to one of the special events and lets it begin, finds the way back from
 * there, and writes the address of a spot. Everything uses what the city has anyway: a vehicle is one of the visitor's own (sim/own.ts) in a place that sim/berths.ts finds, and an event is
 * the same scene that a walk through the right streets meets once in a while (world/encounters.ts and others).
 */
import { ENCOUNTERS_HERE, type EncounterPlace } from '../shared/encounter-places.ts';
import { deriveEnv, Season } from '../shared/env.ts';
import { PURRARI_SHARE } from '../shared/paint.ts';
import { DOWNTOWN, HOME, NORTHERN, SHEET } from '../shared/sheets.ts';
import type { Paint, Ridden, Ride, Said, Show, StageApi } from '../ui/api.ts';
import { inValley } from '../shared/valley.ts';
import type { Ground } from '../sim/berths.ts';
import { ikea } from '../sim/darwin.ts';
import { isOwn, looksOf, type Own } from '../sim/own.ts';
import { CAP } from '../sim/tops.ts';
import { DIMS, VT } from '../sim/types.ts';
import { BIKES, CARS } from '../drive/specs.ts';
import { NewsChopper } from '../world/chopper.ts';
import { DK_AT } from '../world/dk.ts';
import { K } from '../world/ground.ts';
import { seen, type Visit } from './again.ts';
import { PLACES } from './places.ts';
import { CALM } from './director.ts';
import type { Simulation } from './simulation.ts';

const yes = (text: string): Said => ({ ok: true, text }), no = (text: string): Said => ({ ok: false, text });
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1), one = (name: string): string => `${/^([aeio]|SUV)/i.test(name) ? 'an' : 'a'} ${name}`;

// ---------------------------------------------------------------------------------------------------------------- vehicles
/** `livery`: the one colour it comes in, or the main one of its livery. */
const RIDES: readonly (Ride & { livery?: string })[] = [
  ...[VT.Sedan, VT.Hatch, VT.TallHatch, VT.Suv].map((type) => car(type)), car(VT.Chauffeur, '#1b1c1f'), car(VT.Pickup), car(VT.Electric), car(VT.Crossover), car(VT.Fastback), car(VT.SuperGt), car(VT.Supercar),
  { id: 'purrari', name: 'Purrari', label: 'Purrari', type: VT.Supercar, painted: false, livery: '#45c9f7' }, car(VT.Van), car(VT.BoxTruck), car(VT.Taxi, '#e8752a'), car(VT.Bus, '#c8202f'), car(VT.Police, '#5a5c61'), car(VT.Ambulance, '#f1f1ee'), car(VT.FireEngine, '#b3202a'),
  { id: 'share', name: cap(BIKES.share.name), label: 'Bike Share', type: VT.Cyclist, bike: 'share', painted: false, livery: '#1f2023' }, { id: 'ebike', name: cap(BIKES.ebike.name), label: 'E-bike', type: VT.Cyclist, bike: 'ebike', painted: false, livery: '#1f2023' },
];
function car(type: number, livery?: string): Ride & { livery?: string } { const name = CARS[type]!.name; return { id: name.replace(/ /g, '-'), name: cap(name), label: cap(name.replace(/^electric (?!sedan)/, '')), type, painted: !livery, livery }; }
/** What it is called in the middle of a sentence. */ const called = (r: Ride): string => (r.bike ? BIKES[r.bike].name : r.id === 'purrari' ? r.name : CARS[r.type]!.name);
/** Colours to ask for. Of the 64 shades in which a vehicle comes, the one that looks most like it is taken. */
const PAINTS: readonly Paint[] = [{ id: 'any', look: '' }, { id: 'white', look: '#f3f3ef' }, { id: 'silver', look: '#a3a7ac' }, { id: 'grey', look: '#6c7075' }, { id: 'black', look: '#17191c' }, { id: 'red', look: '#b3202a' }, { id: 'orange', look: '#db651e' }, { id: 'yellow', look: '#e5b41f' }, { id: 'green', look: '#2f6b3f' }, { id: 'blue', look: '#2c5a9c' }, { id: 'brown', look: '#6b4a33' }];
const rgb = (c: number): [number, number, number] => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
/** The three numbers of a colour in other words: its place on the colour circle in degrees, how strong it is (black and white 0), how light. */
const seenAs = (c: number): { hue: number; strong: number; light: number } => { const [r, g, u] = rgb(c).map((v) => v / 255) as [number, number, number], top = Math.max(r, g, u), d = top - Math.min(r, g, u); return { hue: !d ? 0 : top === r ? (((g - u) / d) * 60 + 360) % 360 : top === g ? ((u - r) / d + 2) * 60 : ((r - g) / d + 4) * 60, strong: d / (top + 0.06), light: top }; };
/** How unlike what is asked for a paint is. A dark green is still a green, and a dark blue is no black: for a colour its place on the circle counts most, for black, grey and white that there is no colour in it. */
const unlike = (paint: number, asked: number): number => { const p = seenAs(paint), q = seenAs(asked), d = Math.abs(p.hue - q.hue), light = Math.abs(p.light - q.light); return q.strong > 0.3 ? Math.min(d, 360 - d) / 20 + 1.2 * light + 13 * Math.max(0, 0.3 - p.strong) : 3 * p.strong + 2 * light; };

// ------------------------------------------------------------------------------------------------------------------ events
type Act = EncounterPlace['act'];
interface Scene extends Show { /** Is there such a thing here, on this part of the map and this device? */ here(b: Backstage): boolean; go(b: Backstage): Promise<Said> }
const meets = (act: Act) => (b: Backstage): boolean => b.stageOf(act).length > 0;
const SCENES: readonly Scene[] = [
  { id: 'star', name: 'The star leaves', text: 'Guards, a black car and a crowd with phones.', where: 'A side door downtown', here: meets('star'), go: (b) => b.meet('star', 'Watch the door.') },
  { id: 'premier', name: 'The premier leaves', text: 'Officers at the door, a car at the kerb.', where: !NORTHERN ? 'Downtown' : DOWNTOWN ? 'Downtown or the Legislature' : 'The Legislature', here: meets('premier'), go: (b) => b.meet('premier', 'Watch the door.') },
  { id: 'mayor', name: 'The mayor shakes hands', text: 'A handshake here, a picture there.', where: 'City Hall', here: meets('mayor'), go: (b) => b.meet('mayor', 'Everybody gets a handshake.') },
  { id: 'strong', name: 'The strong man', text: 'Push-ups on the square, and people clap along.', where: 'Yonge and Dundas', here: meets('strong'), go: (b) => b.meet('strong', 'Count along.') },
  { id: 'chair', name: 'The falling chair', text: 'It comes from the 45th floor. Nobody gets hurt.', where: 'York and Lake Shore', here: meets('chair'), go: (b) => b.meet('chair', 'Look up.') },
  { id: 'darwin', name: 'Darwin at IKEA', text: 'A small shopper in a good coat waits outside.', where: 'IKEA', here: (b) => !!b.shop, go: (b) => b.darwin() },
  { id: 'dk', name: 'DK on his steps', text: 'A cold drink and a good view of the street.', where: '257 Adelaide St W', here: () => DOWNTOWN, go: (b) => b.dk() },
  { id: 'raccoon', name: 'A raccoon in the garbage', text: 'Lifts the lid and looks who is coming.', where: 'After dark', here: (b) => !!b.den?.bins.length, go: (b) => b.raccoon() },
  { id: 'fair', name: 'The Ex is in town', text: 'Rides, lights and food stands in late August.', where: 'Exhibition Place', here: () => PLACES.some((p) => p.fair), go: (b) => b.fair() },
  { id: 'helicopter', name: 'The news helicopter', text: 'Comes to circle above the worst traffic.', where: 'Above you', here: (b) => !!b.sim.world?.chopper, go: (b) => b.helicopter() },
];

/** Metres: how far away from a scene somebody stands to see all of it, best first. */ const AWAY: Record<Exclude<Act, 'chair'>, readonly number[]> = { star: [9, 11, 7.5, 13, 16], premier: [9, 11, 7.5, 13, 16], mayor: [7, 8.5, 6, 10.5], strong: [7, 8.5, 6, 10.5] };
/** How high up what one looks at is, m. */ const EYES: Record<Exclude<Act, 'chair'>, number> = { star: 1.5, premier: 1.5, mayor: 1.4, strong: 0.8 };
/** And how high the eyes of the visitor are. */ const EYE = 1.65;
/** Hours between the change of the clock and the time at which nobody would come any more, or not yet. */ const SOON = 0.25, LATE = 0.75;
/** So far around somebody one counts how traffic goes, m. */ const NEAR = 300;
/** So many places are tried before it is said that nothing comes of it. */ const TRIES = 3;
/** Metres: whoever is put at a wheel farther away than this is somewhere else, and may want to go back. */ const ELSEWHERE = 90; /** From so far away one would know a car again. */ const KNOWN = 150;
const NOWHERE = (r: Ride): string => `No room for ${one(called(r))} here. Try a wider street.`;
/** Of half the picture's width: so far from its edge, and from the card, both ends of a vehicle are when one sees it. And how far above or below the middle it may be, in radians. */ const EDGE = 0.03, TILT = 0.36;
/** Light from a street lamp on the face of whoever sits in a bin: where there is less nobody would see it. And how dark it is when it comes, from 0 to 1. */ const BRIGHT = 0.08, DUSK = 0.6;
/** Seconds that the helicopter has been on its way already when it shows nowhere: somebody waits for it. */ const AHEAD = 45;

/** Where one was before a jump. */ interface Stop { name: string; visit: Visit; /** An event has changed the hour or the weather since: they come back too. */ sky: boolean; /** On the tour: where it began. */ before: Simulation['before']; /** The number of the vehicle somebody sat in that stays the same whoever has it (looksOf in sim/own.ts), or 0, and whether it came from here. */ car: number; ours: boolean }
interface Look { x: number; z: number; yaw: number; pitch: number }

export class Backstage implements StageApi {
  readonly rides = RIDES; readonly paints = PAINTS; private readonly mine = new Set<number>(); /** The colour that comes next of what comes in any. */ private readonly dealt = new Map<string, number>(); private readonly trail: Stop[] = []; private busy = false; /** Places where a scene has been already, by its name: next time it is another one. */ private readonly been = new Map<string, number[]>();
  constructor(readonly sim: Simulation) {}
  /** Nothing begins and nobody gets anywhere while the city stands still. Slower than usual is fine. */
  private thaw(): void { if (!this.sim.state.pace) this.sim.setPace(1); }
  private get ready(): boolean { return !!this.sim.world && !!this.sim.player; }

  // --- vehicles
  /** Which of its 64 shades is meant. Where chance decides it has done so already, so that one sees what will come. */
  private pickIn(r: Ride, paint: string): number {
    const P = this.sim.world.fleet.palettes[r.type]!, n = r.type === VT.Supercar ? 64 - PURRARI_SHARE * 64 : r.type === VT.Police ? 63 : 64; if (paint === 'any') { const d = this.dealt.get(r.id) ?? Math.floor(Math.random() * n); this.dealt.set(r.id, d); return d; }
    const h = PAINTS.find((q) => q.id === paint)?.look ?? '#808080', want = parseInt(h.slice(5, 7) + h.slice(3, 5) + h.slice(1, 3), 16); let best = 0, b = Infinity; for (let i = 0; i < n; i++) { const d = unlike(P[i]!, want); if (d < b) { b = d; best = i; } } return best;
  }
  private tint(r: Ride, paint: string): number { return r.bike ? (r.bike === 'share' ? 0.25 : 0.75) : r.id === 'purrari' ? 1 - PURRARI_SHARE / 2 : (this.pickIn(r, r.painted ? paint : 'any') + 0.5) / 64; }
  colour(id: string, paint: string): string { const r = RIDES.find((q) => q.id === id); if (!r?.painted) return r?.livery ?? ''; const P = this.sim.world?.fleet?.palettes[r.type]; return P ? `rgb(${rgb(P[this.pickIn(r, paint)]!).join(' ')})` : ''; }

  private readonly ground: Ground = {
    solid: (x, z, r, y) => this.sim.world.collider.bars(x, z, r, y), level: (x, z, y) => this.sim.world.collider.level(x, z, y),
    inside: (x, z) => this.sim.world.collider.within(x, z), sees: (a, b, c, d, y) => this.sim.world.collider.sees(a, b, c, d, y),
    barred: (x, z) => { const k = this.sim.world.collider.surface(x, z); return k === K.Track || k === K.Ballast || k === K.Pool || k === K.Quay || k === K.Outer || k === K.Retain; },
  };
  ride(id: string, paint: string, drive: boolean, covered = 0): Said {
    const r = RIDES.find((q) => q.id === id), s = this.sim, sim = this.ready ? s.world.sim : null; if (!r || !sim) return no('The city is not there yet.'); if (s.deep()) return no('Nobody drives down here. Try it up on the street.'); if (drive) this.thaw(); const said = drive ? this.wheel(r, this.tint(r, paint)) : this.front(r, this.tint(r, paint), covered); if (said.ok && paint === 'any') this.dealt.delete(id); return said;
  }
  /** In front of the visitor, where they can see it. */
  private front(r: Ride, tint: number, covered: number): Said {
    const s = this.sim, p = s.player, C = s.world.collider, st = s.state, D = s.drive.own, half = DIMS[r.type]!.length / 2, far = (o: Own): number => Math.max(1, Math.round(Math.hypot(o.x - st.x, o.z - st.z) - (D ? 0 : half * 0.6))); let o: Own | null;
    const up = !D && (p.mode !== 'walk' || (p.feet > 2.5 && !C.sky?.up(p.x, p.z, p.feet)));
    if (up) { const [x, y, z] = this.below(st.x, st.y, st.z, st.yaw, p.mode === 'tour' ? s.tour.pitch : p.pitch); o = s.world.sim!.berths.put({ type: r.type, x, y, z, yaw: st.yaw, me: null }, this.ground, tint); }
    else {
      // the card covers the left of the picture, so the middle of what is to be seen lies to the right of where they look
      const at = p.yaw - (covered ? 0.15 : 0), x = D?.x ?? p.x, z = D?.z ?? p.z, gap = D ? D.hl + 6 + 1.6 * Math.abs(D.speed) : r.bike ? 1.4 : 2.6, a = gap + (r.bike ? 0.6 : half * 0.6) + 1; o = null;
      for (const turn of [0, -Math.PI / 2, Math.PI / 2, Math.PI]) { const yaw = at + turn; o ??= s.world.sim!.berths.put({ type: r.type, x: x - Math.sin(yaw) * a, y: D?.y ?? p.feet, z: z - Math.cos(yaw) * a, yaw, me: { x, z, yaw, gap } }, this.ground, tint); } // (whoever looks at a wall gets it beside them, or behind)
    }
    if (!o) return no(up ? `No room for ${one(called(r))} down there. Look at a street.` : NOWHERE(r)); this.mine.add(o.id);
    const side = Math.atan2(-(o.x - st.x) * Math.cos(st.yaw) + (o.z - st.z) * Math.sin(st.yaw), -(o.x - st.x) * Math.sin(st.yaw) - (o.z - st.z) * Math.cos(st.yaw)); const l = side > 0 ? 'left' : 'right', q = Math.abs(side), turned = !D && p.mode !== 'tour' && this.find(o, covered); return yes(`${r.name}, ${far(o)} m ${up ? 'away' : q < 0.42 || turned ? 'ahead' : q < 2.3 ? `to the ${l}` : 'behind you'}`);
  }
  /**
   * Where there was no room in front of the visitor it stands beside them or behind, or the card hides it: then they look there, so that it is in the middle of what they can see. It counts as seen when both of
   * its ends are, and its middle not at the very edge; whoever looks up at a tower looks down again.
   */
  private find(o: Own, covered: number): boolean {
    const s = this.sim, p = s.player, cam = s.engine.camera, c = cam.getPosition(), wide = Math.tan(((cam.camera?.fov ?? 62) * Math.PI) / 360) * (innerWidth / innerHeight), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), X = o.x - c.x, Z = o.z - c.z;
    const left = (e: number): number => { const x = X - Math.sin(o.yaw) * o.hl * e, z = Z - Math.cos(o.yaw) * o.hl * e; return Math.atan2(z * sy - x * cy, -x * sy - z * cy); }, seen = (e: number, edge: number): boolean => { const a = left(e), at = -Math.tan(a) / wide; return Math.abs(a) < 1.5 && at > 2 * covered - 1 + edge && at < 1 - edge; };
    const there = seen(-1, EDGE) && seen(1, EDGE) && seen(0, 0.3 * (1 - covered)), down = Math.atan2(o.y + 0.8 - c.y, Math.hypot(X, Z)), off = p.pitch - down; if (there && Math.abs(off) < TILT) return false; this.turn(there ? p.yaw : p.yaw + left(0) + Math.atan(covered * wide), Math.abs(off) < TILT ? p.pitch : down + Math.sign(off) * TILT * 0.6); return true;
  }
  /** The head turns, within a moment. Whoever looks around themselves meanwhile, or goes elsewhere, is left alone. */
  private turn(yaw: number, pitch: number): void {
    const p = this.sim.player, me = ++this.turns, mode = p.mode, y0 = p.yaw, q0 = p.pitch, by = Math.atan2(Math.sin(yaw - y0), Math.cos(yaw - y0)), up = pitch - q0, long = CALM ? 1 : 300 + 180 * Math.abs(by), from = performance.now(); let y = y0, q = q0;
    const step = (now: number): void => { if (me !== this.turns || p.mode !== mode || Math.abs(p.yaw - y) + Math.abs(p.pitch - q) > 1e-3) return; const t = Math.max(0, Math.min(1, (now - from) / long)), e = t * t * (3 - 2 * t); p.look((y = y0 + by * e), (q = q0 + up * e)); if (t < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  private turns = 0;
  /** Away with a vehicle; whoever sits in it is about to get another one. */
  private scrap(o: Own): void { const l = this.sim.world.sim!.own; if (o.driven) this.sim.drive.eject(); const i = l.list.indexOf(o); if (i >= 0) l.drop(i); this.mine.delete(o.id); }
  /** Into the driver's seat, right here; whoever is driving something else gets this instead. */
  private wheel(r: Ride, tint: number): Said {
    const s = this.sim, p = s.player, sim = s.world.sim!, C = s.world.collider, st = s.state, tour = p.mode === 'tour', old = s.drive.own, high = !old && (p.mode !== 'walk' || (p.feet > 2.5 && !C.sky?.up(p.x, p.z, p.feet))), [x, y, z] = old ? [old.x, old.y, old.z] : high ? this.below(st.x, st.y, st.z, st.yaw, tour ? s.tour.pitch : p.pitch) : [p.x, p.feet, p.z], yaw = old?.yaw ?? st.yaw;
    /** Whoever is on the move goes on as fast in the new one, if it can: on an expressway everybody behind would have to stop otherwise. */ const v = Math.max(0, old ? s.drive.motion?.u ?? 0 : 0), rolls = v > 1 && (r.bike ? 7 : CAP[r.type]!) > v * 0.8;
    const want = (q: { x: number; y: number; z: number }): Own | null => sim.berths.put({ type: r.type, ...q, yaw, me: null, here: old && { x, y, z, yaw }, but: old?.id, rolls }, this.ground, tint); let o = want({ x, y, z }); if (!o) { const q = sim.berths.street(x, y, z); o = q && want(q); } /* (whoever wants to drive gets to a street, also from the tower, from an island or out of the tour over the lake) */ if (!o) return no(NOWHERE(r));
    if (tour || Math.hypot(o.x - p.x, o.z - p.z) > ELSEWHERE) this.note();
    if (old) this.scrap(old);
    this.mine.add(o.id); s.arrive({ x: o.x, z: o.z, yaw: o.yaw, level: o.y }); s.drive.board(o); if (rolls && Math.hypot(o.x - x, o.z - z) < 1) s.drive.motion?.keep(v); s.moved(); return yes(s.state.touch.on || s.state.pad.on ? `${r.bike ? 'On' : 'At the wheel of'} ${one(called(r))}` : r.bike ? 'W to pedal, E to get off' : 'W to go, E to get out');
  }
  /** Where somebody looks who is in the air or on a roof: a spot on open ground, no farther away than one can still make out a car, and its height. */
  private below(x: number, y: number, z: number, yaw: number, pitch: number): [x: number, y: number, z: number] {
    const h = this.sim.world.heightAt, s = -Math.sin(yaw), c = -Math.cos(yaw); const [there, road] = this.down(x, y, z, s, c, -Math.sin(pitch)); if (road || inValley(x, z)) return there; const far = Math.min(Math.max(25, Math.min(170, y * 2.5)), pitch < -0.02 ? y / Math.tan(-pitch) : Infinity); let at = -1;
    for (let t = 0; t < 260; t += 1.5) { const top = h(x + s * t, z + c * t); if (top < 2.5) { at = t; if (t >= far) break; } else if (at >= 0 && top > y * (1 - t / Math.max(far, 1))) break; }
    at = Math.max(0, at); return [x + s * at, 0, z + c * at];
  }
  /** The same for raised roads and in the valley, where the land has heights of its own: down the line of sight to the first road or ground it meets. And is that a raised road? */
  private down(x: number, y: number, z: number, s: number, c: number, steep: number): [at: [x: number, y: number, z: number], road: boolean] {
    const { heightAt: h, collider: C } = this.sim.world, fall = Math.max(steep, Math.min(1, (y - C.level(x, z, y)) / 170), 0.02), on = Math.sqrt(1 - fall * fall); let last: [number, number, number] = [x, C.level(x, z, y), z];
    for (let t = 0; t < 340; t += 0.7) { const X = x + s * on * t, Z = z + c * on * t, Y = y - fall * t; const g = C.level(X, Z, Y), road = C.sky?.up(X, Z, Y) ?? false; if (!road && h(X, Z) > 2.5 && Y < h(X, Z)) break; last = [X, g, Z]; if (Y < g + 0.8) return [last, road]; } return [last, false];
  }
  get flow(): { kmh: number; still: number; cars: number } { const s = this.sim; return s.world?.sim?.traffic.going(s.state.x, s.state.z, NEAR) ?? { kmh: 0, still: 0, cars: 0 }; }
  get out(): number { let n = 0; for (const o of this.sim.world?.sim?.own.list ?? []) if (this.mine.has(o.id) && !o.driven) n++; return n; }
  clear(): Said { const own = this.sim.world?.sim?.own; let n = 0; if (own) for (let i = own.list.length - 1; i >= 0; i--) { const o = own.list[i]!; if (this.mine.has(o.id) && !o.driven) { own.drop(i); this.mine.delete(o.id); n++; } } return n ? yes(n > 1 ? `${n} vehicles gone` : 'Gone') : no('There is none of yours.'); }

  // --- the way back
  begin(): void { this.trail.length = 0; }
  /** Called before every jump to another place. */
  note(sky = false): void { const s = this.sim; if (!this.ready) return; const tour = s.player.mode === 'tour', o = s.drive.own; this.trail.push({ name: tour ? 'the tour' : s.state.nearby || s.state.street || 'where you were', visit: seen(s), sky, before: tour ? s.before : null, car: o ? looksOf(o.id) : 0, ours: !!o && this.mine.has(o.id) }); if (this.trail.length > 20) this.trail.shift(); }
  get way(): string { return this.trail.at(-1)?.name ?? ''; }
  back(): Said {
    const q = this.trail.pop(), s = this.sim, v = q?.visit; if (!q || !v?.spot) return no('You have not been anywhere else yet.'); const d = s.director, { car, ...spot } = v.spot;
    if (q.sky) { d.setSeason(v.season); d.setWeather(v.weather, true); if (v.auto) d.setWeather('auto'); Object.assign(d.env, { day: v.day, date: v.date, mood: v.mood, draw: v.draw }); d.setHour(v.hour); s.world.encounters?.stop(); }
    if (v.mode === 'tour') { s.setMode('tour'); s.before = q.before; s.moved(); return yes('Back on the tour'); }
    // the vehicle they had then comes along from wherever it is now: there are no two of it. Whoever still sits in it, right there, stays put
    const D = s.drive, near = (o: Own): boolean => !o.loose && Math.hypot(o.x - spot.x, o.z - spot.z) < 6, done = yes(`Back at ${q.name}`); if (D.own && near(D.own) && looksOf(D.own.id) === q.car) { s.moved(); return done; } s.go(spot); if (!car) return done;
    const it = this.fetch(q.car, car, spot), at = { x: spot.x, y: s.world.collider.level(spot.x, spot.z, s.player.feet), z: spot.z, yaw: spot.yaw }, o = it && near(it) ? it : s.world.sim!.berths.put({ type: car.type, ...at, me: null, here: at, but: it?.id, it, like: q.car }, this.ground, car.tint);
    if (o) { const now = looksOf(o.id); if (now !== q.car) for (const t of this.trail) if (t.car === q.car) t.car = now; if (q.ours) this.mine.add(o.id); D.seat = car.seat; D.board(o); } else if (it) it.mine = it.driven = false; /* (no room for it: it stays where it is) */ return done;
  }
  /** The vehicle with that number, whoever has it by now: it was left standing, its own driver is at the wheel again or back in traffic, or it is parked where it was before. Null: it is no more. */
  private fetch(id: number, { type, tint }: Ridden, { x, z }: { x: number; z: number }): Own | null {
    const sim = this.sim.world.sim!, o = sim.own.list.find((o) => looksOf(o.id) === id); if (o) return sim.relieve(o.id); if (id >= 0x80000000) return sim.own.take(id & 0x7fffffff); if (isOwn(id)) return null;
    const it = sim.relieve(id) ?? sim.relieve(sim.traffic.alike(type, tint, x, z, KNOWN)); if (!it) sim.far?.withdraw(type, tint, x, z, KNOWN); /* (it may be one of those far away by now) */ return it;
  }
  link(): string {
    const s = this.sim, u = new URL(location.pathname, location.origin), q = u.searchParams, r = (n: number, d: number): string => String(+n.toFixed(d)), d = s.director; if (SHEET.id !== HOME.id) q.set('sheet', SHEET.id); if (!this.ready) return u.href;
    const { spot } = seen(s), deck = spot!.deck && PLACES.find((p) => p.deck); if (deck) q.set('place', deck.id); else { const at = s.player.mode === 'tour' ? { x: s.tour.x, y: s.tour.y, z: s.tour.z, yaw: s.tour.yaw, pitch: s.tour.pitch } : spot!; q.set('x', r(at.x, 1)); q.set('z', r(at.z, 1)); q.set('yaw', r(Math.atan2(Math.sin(at.yaw), Math.cos(at.yaw)), 2)); if (at.pitch) q.set('pitch', r(at.pitch, 2)); if (at.y !== undefined) q.set('y', r(at.y, 1)); else if (spot!.level !== undefined) q.set('level', r(spot!.level, 1)); }
    q.set('hour', r(d.env.hour, 2)); q.set('weather', d.weather); q.set('season', Object.keys(Season)[d.env.season]!.toLowerCase()); q.set('day', String(Math.floor(d.env.day))); if (s.state.gridlock) q.set('gridlock', '1'); return u.href;
  }

  // --- special events
  get shows(): readonly Show[] { return this.ready ? SCENES.filter((q) => q.here(this)) : []; }
  async show(id: string): Promise<Said> { const q = SCENES.find((c) => c.id === id); if (!q || !this.ready || !q.here(this)) return no('That does not happen here.'); if (this.busy) return no('One moment, the last one is still on its way.'); this.busy = true; this.thaw(); try { return await q.go(this); } catch (why) { console.error(why); return no('Nobody came this time. Try it again.'); /* (its people did not get here over the network) */ } finally { this.busy = false; } }

  /** Where one of the rare scenes can be, on this part of the map; nowhere on a phone, which has no people to spare for it. */
  stageOf(act: Act): EncounterPlace[] { return this.sim.world?.encounters ? ENCOUNTERS_HERE.filter((p) => p.act === act) : []; }
  get shop(): ReturnType<typeof ikea> { return this.sim.world?.sim?.wild ? ikea(this.sim.world.buildings) : null; }
  get den() { return this.sim.world?.sim?.wild?.den ?? null; }

  /** Dry, at an hour at which it may begin, and somewhere from where one sees it: then it is called for. */
  async meet(act: Act, hint: string): Promise<Said> {
    const s = this.sim, E = s.world.encounters!, all = this.stageOf(act), been = this.been.get(act) ?? [], hour = s.director.env.hour, fits = (p: EncounterPlace): number => Math.abs(wrap(this.fitting(p, hour) - hour)), order = all.map((_, i) => i).sort((a, b) => cost(a) - cost(b)); let tries = 0;
    function cost(i: number): number { const p = all[i]!; return Math.hypot(p.x - s.state.x, p.z - s.state.z) + 400 * fits(p) + (been.includes(i) ? 1e5 * (1 + been.indexOf(i)) : 0); }
    for (const i of order) {
      const p = all[i]!, at = await this.view(p); if (!at) continue; if (!tries++) this.note(true); E.stop(); if (s.director.clearUp()) s.world.renderer.cut(); const h = this.fitting(p, s.director.env.hour); if (h !== s.director.env.hour) s.setHour(h);
      s.go(at); this.been.set(act, [...been.filter((q) => q !== i), i].slice(-Math.max(1, all.length - 1))); if (await E.begin(act, i)) return yes(hint); if (tries >= TRIES || Math.hypot(s.state.x - at.x, s.state.z - at.z) > 60) break; // (or the visitor has gone elsewhere in the meantime)
    }
    return no('Nobody came this time. Try it again.');
  }
  /** The hour itself if it can begin then, or the nearest one. */
  private fitting(p: EncounterPlace, hour: number): number { const a = p.from + SOON, b = p.till - LATE; return hour >= p.from && hour <= b ? hour : Math.abs(wrap(a - hour)) < Math.abs(wrap(b - hour)) ? a : b; }
  /** In front of whoever it is about, on open ground, out of the way of the door and of the car. */
  private async view(p: EncounterPlace): Promise<Look | null> { if (p.act === 'chair') return this.across(p); const ways: (readonly [number, number])[] = []; for (const q of [p.door, p.car, p.steps?.down[0]]) if (q) ways.push([q[0]!, q[1]!]); return this.stand(p.x, p.z, p.yaw, EYES[p.act], AWAY[p.act], ways); }
  /** Something falls from high up: from over there one sees it against the sky, and the pavement on which it lands is at the lower edge of the picture. */
  private across({ x, z, view }: EncounterPlace): Look | null { const [X, Z] = view ?? [x, z + 30], r = Math.hypot(X - x, Z - z), half = ((this.sim.engine.camera.camera?.fov ?? 62) * Math.PI) / 360; return this.sim.stands(X, Z) ? { x: X, z: Z, yaw: Math.atan2(X - x, Z - z), pitch: half - Math.atan2(EYE, r) - 0.1 } : null; }
  private async stand(x: number, z: number, yaw: number, high: number, away: readonly number[], ways: readonly (readonly [number, number])[] = [], /** how far to the side at most */ round = 1.6): Promise<Look | null> {
    const s = this.sim, C = s.world.collider, h = await s.world.heightsAround(x, z, Math.max(...away) + 1); let best: Look | null = null, b = Infinity;
    for (const [n, r] of away.entries()) for (let k = 0; ((k + 1) >> 1) * 0.26 < round; k++) {
      const a = ((k + 1) >> 1) * (k & 1 ? 1 : -1) * 0.26, X = x - Math.sin(yaw + a) * r, Z = z - Math.cos(yaw + a) * r; let cost = n * 0.8 + Math.abs(a) * 1.6; if (cost >= b || !s.stands(X, Z) || ways.some(([u, v]) => aside(X, Z, x, z, u, v) < 3.2)) continue;
      const steps = Math.ceil(r / 0.4); for (let i = 1; i < steps - 2 && cost < b; i++) { const t = i / steps, u = X + (x - X) * t, v = Z + (z - Z) * t; if (h(u, v) > 2.4) cost = Infinity; else if (C.blocked(u, v, 0.1)) cost += 0.7; } /* (over a bench one sees, through a tree a little) */
      if (cost < b) { b = cost; best = { x: X, z: Z, yaw: Math.atan2(X - x, Z - z), pitch: Math.atan2(high - EYE, r) }; }
    }
    return best;
  }
  async darwin(): Promise<Said> { const f = this.shop!, s = this.sim; this.note(); s.world.sim!.wild!.callDarwin(); s.go({ x: f.door.x + 3.8 * f.nx + 0.65 * f.tx, z: f.door.z + 3.8 * f.nz + 0.65 * f.tz, yaw: Math.atan2(f.nx, f.nz), pitch: -0.455 }); return yes('Look down.'); }
  async dk(): Promise<Said> { const at = await this.stand(DK_AT.x, DK_AT.z, DK_AT.yaw, 0.9, [6.5, 5.5, 8, 10, 13]); if (!at) return no('Nobody came this time. Try it again.'); this.note(); this.sim.world.dk.here = true; this.sim.go(at); return yes('He has all day.'); }
  async raccoon(): Promise<Said> {
    const s = this.sim, d = this.den!, X = s.state.x, Z = s.state.z, last = this.been.get('raccoon') ?? [], l = d.bins.map((b, i) => ({ b, i, far: Math.hypot(b.x - X, b.z - Z) + 5000 * Math.max(0, 1 - s.world.shine.lit(b.x, b.y + 1, b.z, -Math.sin(b.yaw), -Math.cos(b.yaw)) / BRIGHT) + (b.kind === 'cart_black' ? 0 : 1500) /* (without a lid there is little to see) */ + (last.includes(i) ? 1e5 : 0) })).sort((a, b) => a.far - b.far).slice(0, 60);
    for (const { b, i } of l) {
      const at = await this.stand(b.x, b.z, b.yaw, 1, [4.1, 4.8, 5.5], [], 0.8) /* (it ducks when somebody comes nearer than three metres) */; if (!at) continue; this.been.set('raccoon', [...last, i].slice(-12)); this.note(true); if (s.director.clearUp()) s.world.renderer.cut(); const h = this.dusk(); if (h !== s.director.env.hour) s.setHour(h); s.go(at);
      await this.frames(3); d.summon(b.x, b.z); return yes('Keep still. It is shy.'); // (the jump has emptied all bins)
    }
    return no('No bin near here that one could look at.');
  }
  /** Now, if it is dark; or else when the lamps are on already and the sky still gives some light: then one sees most of what comes out in the dark. */
  private dusk(): number { const e = structuredClone(this.sim.director.env); if (deriveEnv(e).night > 0.35) return e.hour; for (e.hour = 15; e.hour < 23; e.hour += 0.05) if (deriveEnv(e).night > DUSK) return e.hour; return 22; }
  async fair(): Promise<Said> { const s = this.sim; await Promise.race([s.world.fair?.ready(), new Promise((done) => setTimeout(done, 12_000))]); this.note(true); s.go(PLACES.find((p) => p.fair)!); return yes('Walk in, everything is open.'); }
  async helicopter(): Promise<Said> {
    const s = this.sim, d = s.director, c = s.world.chopper!; if (s.deep()) return no('No sky down here. Try it up on the street.'); if (NewsChopper.grounded(d.env)) { this.note(true); const { auto } = d; if (!d.clearUp() || NewsChopper.grounded(d.env)) d.setWeather('fair', true); d.auto = auto; /* (it may change again by itself) */ s.moved(); }
    const { x: X, y: Y, z: Z } = s.state, p = s.player, cars = s.world.sim?.vehicles ?? null, h = s.world.heightAt, turned = (u: number, v: number): number => { const a = Math.atan2(X - u, Z - v) - p.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); };
    // over the roofs it must come, near enough to be made out, and best where one looks already
    const at = c.show(s.state, d.env.time, cars, (q) => { const dx = q.x - X, dy = q.y - Y, dz = q.z - Z, l = Math.hypot(dx, dz), far = Math.hypot(l, dy); if (far > 750 || dy > 1.5 * l) return 0; for (let t = 4; t < l; t += 5) if (h(X + (dx * t) / l, Z + (dz * t) / l) > Y + (dy * t) / l) return 0; return (260 / Math.max(260, far)) * (1.15 - Math.abs(turned(q.x, q.z)) / Math.PI); });
    if (at) { if (p.mode === 'tour' || s.drive.own) return yes(`Look up, to the ${side(at.x - X, at.z - Z)}.`); this.turn(p.yaw + turned(at.x, at.z), Math.min(0.9, Math.atan2(at.y - Y, Math.hypot(at.x - X, at.z - Z)) - 0.1)); return yes('There, over the roofs.'); }
    if (!c.call(s.state, d.env.time, cars, undefined, AHEAD)) return no('It is here already. Look up.'); await this.frames(3); const n = c.now; if (!n) return yes('It is on its way. Listen.');
    return yes(`It comes from the ${side(n.x - X, n.z - Z)}.`);
  }
  /** Until so many pictures later: then the city has noticed what has changed. */
  private frames(n: number): Promise<void> { return new Promise((done) => { const until = this.sim.frames + n, wait = (): void => { if (this.sim.frames >= until) done(); else requestAnimationFrame(wait); }; wait(); }); }
}
/** Where something lies that is so far east and south. */ const side = (dx: number, dz: number): string => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][(Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) + 8) % 8]!;
/** Hours from -12 to 12. */ const wrap = (h: number): number => ((((h + 12) % 24) + 24) % 24) - 12;
/** Metres from a point to the way from a to b. */
function aside(x: number, z: number, ax: number, az: number, bx: number, bz: number): number { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z); }
