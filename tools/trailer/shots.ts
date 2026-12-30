/**
 * The shots of the trailer in the order in which they follow each other: where, when, in what light, how the camera goes, and which cars drive for it. `at` counts pictures of the film (beats.ts), so every cut sits on a beat.
 * They tell one evening: at dusk down the parkway with the skyline far ahead, on into the sunset until the car stands downtown, from there on foot through the night, and at last with Backstage open, which runs the whole city.
 * All places are in metres of the sheet that is named with them. Heights count from the street, or, with `aloft`, from one level for the whole map: whoever flies must not follow the hills.
 */
import type { Mood, WeatherKind } from '../../src/shared/env.ts';
import { VT } from '../../src/sim/types.ts';
import { at, BEAT, CRASH, FPS } from './beats.ts';
import type { Clash, Clashing } from './crash.ts';
import { beside, clockOf, curve, ease, type Eye, facing, hand, line, mix, round, seeing, swell, type V3 } from './moves.ts';
import type { Strip } from './page.ts';
import type { Lane, Way } from './road.ts';

export interface Sky { season: 'spring' | 'summer' | 'autumn' | 'winter'; weather: WeatherKind; hour: number; mood?: Mood; /** Day of the year, where the middle of the season has the sun in another place. */ day?: number; /** The clock of ships and clouds, seconds, with the first picture. */ time?: number }
/** A vehicle that the film drives: its name as in Backstage, its paint, where it is, how fast (m/s), which way the front wheels point, what is lit. */
export interface Car { ride: string; paint?: string; x: number; y: number; z: number; yaw: number; speed?: number; /** Metres it has rolled. */ dist?: number; steer?: number; head?: boolean; brake?: boolean; pitch?: number; roll?: number; rock?: number; vx?: number; vz?: number; /** Nobody sits in it. */ empty?: boolean }
/** What happens there besides the traffic and the people of the city, see page.ts. */
export type Act = 'chair' | 'darwin' | 'stage' | 'jam' | 'streetcar';
/** What the hand does in a shot of Backstage, and before which picture; below 0 before anybody looks. A click counts when the button comes up again. */
export interface Deed { on: number; does: 'key' | 'purrari' | 'jam' }
/** What has been reckoned before the first picture (road.ts, crash.ts); only what the shot asks for is there. */
export interface Plan { way: Way; clash: Clashing; /** Where the chair is by now, and where it will come down. */ thing: { x: number; y: number; z: number; to: readonly [x: number, z: number] } }
export interface Shot {
  id: string; what: string; /** Its first picture in the film. */ at: number; beats: number; sheet: 'downtown' | 'valley' | 'queenspark' | 'toronto'; sky: Sky; aloft?: boolean; lane?: Lane; clash?: Clash;
  /** `t`: seconds since its first picture; `s`: how much of it is over, 0 to 1. */ eye(t: number, s: number, plan: Plan): Eye;
  cars?(t: number, plan: Plan): Car[]; act?: Act; deeds?: readonly Deed[]; /** Something that happens in it, and the picture of the film on which it has to. */ mark?: { name: string; at: number };
  /** The time in the city, where it goes slower than the film: seconds since the first picture. */ clock?(t: number): number; /** Seconds before the first picture at which everything begins to move, 0.6 by itself; the chair is thrown then. */ still?: number;
  /** Where something passes close by, how often a picture is exposed at that second, over half of its time: as in a film camera, what is fast is not sharp. */ shutter?(t: number): number;
  /** Share of the usual traffic, 1 = as ever. */ traffic?: number; /** A piece of road where nobody else may be until that second of the shot. */ free?: Strip & { until: number };
  /** People step aside for the camera, and cars stop: somebody stands there. */ someone?: boolean; /** More circles that people keep out of: round whoever the shot is about, and between them and the camera. */ keep?(plan: Plan): readonly (readonly [x: number, z: number, r: number])[];
}
const DVP = 'Don Valley Parkway';
/** On the whole map: southbound under the high footbridge of Riverdale Park, */ const FOOTBRIDGE: Lane = { name: DVP, x: 2532, z: -1653, yaw: 3.06 }, /** metres behind it where the camera stands, */ PASS = 25;
/** under the Bloor Viaduct, */ const VIADUCT: Lane = { name: DVP, x: 2413, z: -2615, yaw: 3.08 }, /** and at the river, the towers of the West Don Lands on the right. */ RIVER: Lane = { name: DVP, x: 2480, z: -980, yaw: 3.06 };
/** That evening: the sun has just gone down (at half past six), the clouds are on fire and the lamps are on. */ const dusk = (hour: number): Sky => ({ season: 'autumn', weather: 'fair', hour, mood: 'burning' });
/** The same evening, later. */ const night = (hour: number): Sky => ({ season: 'autumn', weather: 'fair', hour, mood: 'violet' });
/** Where the camera lies on the pavement when the chair comes down at `x`: some steps from it, clear of the lamp at the corner. */ const watch = (x: number): number => Math.max(x - 6.6, -156.9);
const purrari = (way: Way, m: number, speed: number, more: Partial<Car> = {}): Car => ({ ride: 'purrari', ...way(m), speed, dist: m, head: true, ...more });
/** Seconds of so many beats. */ const beats = (n: number): number => (n * BEAT) / FPS;
/** The two that meet, both out of the row on the parkway: in an empty yard by the Don, the towers and the last light behind them. Not quite square, so that the one that is hit turns its side to the camera. */
const CLASH: Clash = { cars: [[VT.SuperGt, 'supergt'], [VT.TallHatch, 'tallhatch']], x: -1400, z: 4440, yaw: -1.65, from: 0, away: 14, off: 0.15, kmh: 52, deep: [0.44, 0.3] };
/** Almost still while the bodies fold, slow while they part and the bumper falls, and at the end, with the music, as fast as ever. */ const slow = clockOf((t) => mix(mix(0.12, 0.5, swell(0.6, 1.2, t)), 1, swell(2.45, 3.2, t)));
/** The second of the reckoned crash that belongs to a second of the film. They touch a moment after the cut. */ const TOUCH = 10 / FPS; export const clashed = (t: number, c: Clashing): number => c.hit + slow(t) - slow(TOUCH);
/** Down Front Street, past Union Station, */ const FRONT: Lane = { name: 'Front Street West', x: 40, z: 153, yaw: -1.57 }, /** metres that the Purrari still has to go there when `t` seconds of the film are over: it comes to rest in slow motion. */ STOPS = 2.7, rest = (t: number): number => 8.6 * Math.max(0, 1 - t / STOPS) ** 2;
/** Its nose goes down while it brakes, and comes up again when it stands. */ const nod = (t: number): number => (t < STOPS ? -0.013 * swell(-0.4, 0.5, t) : -0.013 * Math.exp(-(t - STOPS) * 5) * Math.cos((t - STOPS) * 9));
/** Up on the Gardiner, westbound, on the lane that lies farthest from the median. */ const DECK: Lane = { name: 'Gardiner Expressway', x: 850, z: 376.5, yaw: 1.57 }; /** The Purrari on its way home: the second of the shot in which it passes the camera, a moment before it is in the middle of the picture, how fast it is (m/s), and how far away. */ export const HOME = { at: 1.46, speed: 62, side: 8.4 } as const;

export const SHOTS: readonly Shot[] = [
  // ---- quiet: far away
  { id: 'far', what: 'dusk on the parkway, and on the horizon, eight kilometres away, the skyline', at: at(1), beats: 8, sheet: 'toronto', aloft: true, sky: dusk(18.68),
    eye: (_, s) => { const e = ease(s, 0, 0.25), p = line([6431, 69, -5746], [6410, 73, -5728], [6389, 79, -5710])(e); return facing(p, mix(2.3, 2.25, e), mix(0.035, 0.018, e), mix(27, 19, ease(s, 0.1, 0.2))); } },
  { id: 'closer', what: 'five kilometres: the parkway winds towards the Bloor Viaduct, the towers behind it', at: at(3), beats: 4, sheet: 'toronto', aloft: true, sky: dusk(18.74),
    eye: (_, s) => facing(line([2731, 52, -3575], [2718, 57, -3556], [2706, 63, -3537])(s), mix(2.53, 2.49, s), mix(0.05, 0.03, s), mix(31, 24, s)) },
  { id: 'eyes', what: 'before the viaduct the Purrari in the dark; its lamps open like eyes', at: at(4), beats: 4, sheet: 'toronto', sky: dusk(18.9), lane: VIADUCT, traffic: 0, mark: { name: 'open', at: at(4, 3) },
    cars: (t, { way }) => [purrari(way, -96, 0, { empty: true, head: t >= beats(2) })], eye: (_, s, { way }) => { const o = way(-96); return seeing(beside(o, mix(5.2, 4.2, s), mix(1.35, 0.7, s), 0.52), beside(o, 1.6, 0, 0.62), 30); } },
  // ---- drop: drive it, and always on towards the city
  { id: 'above', what: 'it shoots away under the Bloor Viaduct, the camera up over the bridge: there is the whole city', at: at(5), beats: 4, sheet: 'toronto', aloft: true, sky: dusk(18.76), lane: VIADUCT, traffic: 0.6,
    cars: (t, { way }) => [purrari(way, -84 + 22 * t + 5 * Math.min(t, 1.6) ** 2 + 16 * Math.max(0, t - 1.6), 30)],
    eye: (t) => { const e = swell(0.12, 1.95, t), f = ease(t / 3.2, 0, 0.3), p: V3 = [mix(2421.6, 2443, e ** 1.4) - 0.4 * Math.min(1, t / 0.4), mix(17.4, 80, e) + 2.5 * f, mix(-2703.5, -2700, e) + 10 * f]; return facing(p, mix(3.06, 2.44, swell(0.3, 2.1, t)), mix(0.045, -0.06, swell(0, 1.4, t)), mix(58, 46, e)); } },
  { id: 'front', what: 'its face, from a car that drives ahead of it, the arches of the viaduct over it', at: at(6), beats: 4, sheet: 'toronto', sky: dusk(18.78), lane: VIADUCT, traffic: 0.5,
    cars: (t, { way }) => [purrari(way, 14 + 27 * t, 27)], eye: (t, s, { way }) => { const o = way(14 + 27 * t); return seeing(beside(o, 5.6, mix(-2.2, 0.9, s), 0.66 + hand(t, 1, 0.01)), beside(o, 0, 0, 1.5), 40); } },
  { id: 'burst', what: 'out from under the footbridge of Riverdale Park, past the camera and on towards the city', at: at(7), beats: 4, sheet: 'toronto', sky: dusk(18.77), lane: FOOTBRIDGE, traffic: 0.5,
    cars: (t, { way }) => [purrari(way, PASS + 32 * (t - 1.3), 32)], eye: (t, _, { way }) => { const o = way(PASS + 32 * (t - 1.3) + 0.6); return seeing(beside(way(PASS), 0, 6, 0.55), [o.x, o.y + 0.8, o.z], 36); } },
  { id: 'tail', what: 'its tail lamps, all red on the clap, along the river and between the first towers', at: at(8), beats: 2, sheet: 'toronto', sky: dusk(18.78), lane: RIVER, traffic: 0.5,
    cars: (t, { way }) => [purrari(way, 27 * t, 27, { brake: t >= beats(1) })], eye: (t, s, { way }) => { const o = way(27 * t); return seeing(beside(o, mix(-6.4, -5.5, s), mix(-1.9, -1.2, s), 1.0 + hand(t, 2, 0.01)), beside(o, 3, 0.8, 1.05), 44); } },
  { id: 'gardiner', what: 'down the Gardiner Expressway towards the towers, straight into the sunset', at: at(8, 3), beats: 7, sheet: 'downtown', sky: dusk(18.6), lane: { name: 'Gardiner Expressway', x: 1300, z: 379, yaw: 1.57 }, traffic: 0.45,
    cars: (t, { way }) => [purrari(way, 30 * t, 30)], eye: (t, s, { way }) => { const o = way(30 * t), a = swell(0, 0.42, s), e = swell(0.2, 1, s); return seeing(beside(o, mix(-8.2, -6.2, e), mix(-2.7, -1.35, a), mix(1.45, 1.05, e) + hand(t + 3.2, 4, 0.012)), beside(o, mix(9, 16, a), mix(4.6, 0.35, a), mix(3.4, 3.6, a)), mix(54, 48, a)); } },
  // ---- and there it is
  { id: 'arrive', what: 'Front Street, Union Station and the CN Tower behind it: the Purrari rolls up to the camera, stops, and its lamps close', at: at(10, 2), beats: 5, sheet: 'downtown', sky: dusk(18.7), lane: FRONT, traffic: 0.3, clock: (t) => t / 2, someone: true, mark: { name: 'closed', at: at(11, 2) },
    cars: (t, { way }) => [{ ride: 'purrari', ...way(-rest(t)), speed: (2 * 2 * 8.6 * Math.max(0, 1 - t / STOPS)) / STOPS, dist: -rest(t), pitch: nod(t), head: t < beats(4) }],
    eye: (_, s, { way }) => { const o = way(0), e = ease(s, 0, 0.4), [x, y, z] = beside(o, mix(6.6, 5.6, e), mix(1.5, 1.1, e), mix(0.62, 0.5, e)); return facing([x, y, z], 1.57 + 0.1, mix(0.21, 0.23, e), 52); } },
  // ---- break: from here on foot
  { id: 'lookup', what: 'on foot, York Street at Lake Shore Boulevard, nothing special; a look up, and something small beside the tower', at: at(11, 3), beats: 4, sheet: 'downtown', sky: dusk(18.72), act: 'chair', still: 0.45, someone: true,
    eye: (t, _, { thing: q }) => { const e = swell(1.0, 2.1, t), w = Math.min(1, t / 1.2), from: V3 = [mix(-176.4, -177.3, ease(w, 0, 0.5)), 1.62 + 0.018 * Math.sin(t * 11) * (1 - swell(0.7, 1.2, t)), 540.5], to = seeing(from, [q.x, q.y, q.z], 20); return facing(from, mix(-1.22, to.yaw, e), mix(0.05, to.pitch, e), mix(56, 20, e)); } },
  { id: 'fall', what: 'down beside the chair, floor after floor', at: at(12, 3), beats: 2, sheet: 'downtown', sky: dusk(18.72), act: 'chair', still: 2.6,
    eye: (t, _, { thing: q }) => { const e = swell(0, 1.9, t); return seeing([q.x + mix(-3.1, -1.7, e), q.y + mix(0.8, 4, e), q.z + mix(4.2, 2.9, e)], [q.x, q.y + mix(0.25, -0.2, e), q.z], 58); } },
  { id: 'impact', what: 'the pavement; it comes from above, jumps aside and lies still; and a look up, where it came from', at: at(13) - 14, beats: 4 + 14 / 48, sheet: 'downtown', sky: dusk(18.72), act: 'chair', still: 7.2, keep: ({ thing: { to: [x, z] } }) => [[watch(x) + 0.8, z + 3, 1.6], [(watch(x) + x) / 2, z + 1.7, 1.6], [x - 6, z - 0.6, 1.6], [x - 6.2, z - 4.6, 1.6]], mark: { name: 'hit', at: at(13) },
    eye: (t, s, { thing: { x: cx, z: cz, to: [x, z] } }) => { const from: V3 = [watch(x) + 0.25 * s, 0.7, z + 3.4], a = seeing(from, [x, 1.2, z], 34), hit = 14 / FPS, b = seeing(from, [cx, 0.72, cz], 25), k = 0.88 * swell(hit, hit + 0.3, t), near = swell(hit + 0.45, hit + 1.5, t), e = swell(hit + beats(2) + 0.1, hit + beats(2) + 0.95, t); /* it jumps aside, and the camera turns after it; then up, to where it came from */ return facing(from, mix(mix(a.yaw, b.yaw, k), a.yaw + 0.42, e), mix(mix(a.pitch, b.pitch, k), 1.05, e), mix(mix(a.fov, b.fov, near), 50, e)); } },
  // ---- verse: the city after dark
  { id: 'streetcar', what: 'a streetcar on Queens Quay, all its windows lit', at: at(14), beats: 4, sheet: 'downtown', sky: night(19.25), act: 'streetcar', mark: { name: 'passes', at: at(14, 4) },
    eye: (_, s) => facing(line([-430, 1.5, 751.7], [-431.6, 1.65, 751.65])(s), 1.45, 0.08, 46) },
  { id: 'lanes', what: 'the lanes of the Distillery District under their strings of lamps', at: at(15), beats: 4, sheet: 'toronto', sky: night(19.1), someone: true,
    eye: (_, s) => facing(line([1763.4, 1.45, 112], [1763.8, 1.7, 121])(s), mix(3.1, 3.16, s), mix(0.11, 0.09, s), 50) },
  { id: 'darwin', what: 'Darwin, a small monkey in a good coat, outside IKEA', at: at(16), beats: 4, sheet: 'downtown', sky: night(19.4), act: 'darwin', someone: true, keep: () => [[288, -1353.3, 1.5], [288.3, -1354.6, 1.3]], mark: { name: 'seen', at: at(16, 3) },
    eye: (_, s) => { const e = seeing([mix(289.5, 289.32, s), 0.4, mix(-1350.05, -1350.5, s)], [288.05, 0.5, -1353.27], 24); return { ...e, yaw: e.yaw - 0.085 }; } },
  // ---- drop: run it
  { id: 'stage', what: 'Backstage on the Danforth: a key, a click, and there is the Purrari again', at: at(17), beats: 4, sheet: 'valley', sky: night(19), act: 'stage', keep: () => [[-690, 1743.4, 3.2]], free: { x: -685.6, z: 1748, yaw: 1.542, back: 24, ahead: 24, wide: 3, until: 1.65 }, deeds: [{ on: 0, does: 'key' }, { on: 96, does: 'purrari' }], mark: { name: 'car', at: at(17, 3) },
    eye: () => facing([-690, 1.83, 1743.4], -2.0, -0.02, 62) },
  { id: 'row', what: 'any car: new bodies side by side on the empty parkway in the rain; one lamp after the other goes on', at: at(18), beats: 4, sheet: 'toronto', sky: { season: 'autumn', weather: 'rain', hour: 20.6 }, lane: VIADUCT, traffic: 0,
    cars: (t, { way }) => ROW.map(([ride, paint, right, back, beat]) => { const o = way(36 - back), [x, y, z] = beside(o, 0, right, 0); return { ride, paint, ...o, x, y, z, head: t >= beats(beat) }; }),
    eye: (_, s, { way }) => { const o = way(36); return seeing(beside(o, 9.6, mix(4.6, -3.4, s), 0.62), beside(o, 0, mix(1.2, 0.2, s), 1.7), 44); } },
  { id: 'crash', what: 'and any of them can break: the sports car meets the old hatchback, in slow motion', at: CRASH - 10, beats: 4 + 10 / 48, sheet: 'valley', sky: dusk(18.62), clash: CLASH, clock: slow, mark: { name: 'hit', at: CRASH },
    cars: (t, { clash }) => { const [a, b] = clash.at(clashed(t, clash)); return [{ ride: 'sports-car', paint: 'yellow', ...a, head: true, brake: clashed(t, clash) > clash.hit }, { ride: 'old-hatchback', paint: 'white', ...b, empty: true }]; },
    eye: (t, s, { clash }) => { const [a, b] = clash.at(clashed(t, clash)), e = swell(0.25, 0.95, s), o = { x: CLASH.x, y: a.y, z: (a.z + b.z) / 2, yaw: CLASH.from }; return seeing(beside(o, mix(-1.3, 0, e), mix(5.7, 11, e), mix(0.5, 0.95, e)), beside(o, mix(0.35, 0.2, e), 0, mix(1.05, 1.95, e)), mix(37, 47, e)); } },
  { id: 'market', what: 'any weather: snow in Kensington Market', at: at(19), beats: 2, sheet: 'downtown', sky: { season: 'winter', weather: 'snow', hour: 17.15 }, someone: true,
    eye: (_, s) => facing(line([-1271.5, 1.25, -1123.4], [-1271.9, 1.35, -1126.6])(s), -0.42, 0.16, 50) },
  { id: 'neon', what: 'any hour: Yonge and Dundas in the rain, twelve past ten in the evening', at: at(19, 3), beats: 1, sheet: 'downtown', sky: { season: 'autumn', weather: 'rain', hour: 22.2 }, someone: true,
    eye: (_, s) => facing(line([350.4, 1.6, -925.4], [349.9, 1.68, -927.2])(s), mix(0.61, 0.625, s), 0.17, 58) },
  { id: 'square', what: 'and City Hall on a summer day', at: at(19, 4), beats: 1, sheet: 'downtown', sky: { season: 'summer', weather: 'fair', hour: 16.4 }, someone: true,
    eye: (_, s) => facing(line([-15, 1.7, -597], [-15.4, 1.8, -598.6])(s), 0.13, 0.13, 58) },
  { id: 'tower', what: 'any height: up along the CN Tower and over it, the city below all lit', at: at(20), beats: 4, sheet: 'downtown', aloft: true, sky: night(19.05),
    eye: (_, s) => { const e = mix(0.3, 1, ease(s, 0, 0.35)), [r, y, deg, to] = [curve(150, 118, 105, 120)(e), curve(60, 210, 350, 455)(e), curve(150, 172, 196, 222)(e), curve(200, 290, 345, 335)(e)] as [number, number, number, number]; return seeing(round(-606, 335, r, y, deg), [-606, to, 335], 58); } },
  { id: 'switch', what: 'Backstage once more: the hand goes to The Toronto Experience and switches it on', at: at(21), beats: 2, sheet: 'valley', sky: night(19), act: 'stage', keep: () => [[-690, 1743.4, 3.2]], deeds: [{ on: -70, does: 'key' }, { on: 48, does: 'jam' }], mark: { name: 'switch', at: at(21, 2) },
    eye: () => facing([-690, 1.83, 1743.4], -2.0, -0.02, 62) },
  { id: 'jam', what: 'The Toronto Experience from the air: the Danforth in the blue hour, red and white to the horizon', at: at(21, 3), beats: 6, sheet: 'valley', aloft: true, sky: night(19.1), act: 'jam',
    eye: (_, s) => { const e = ease(s, 0.1, 0); return facing(line([-1140, 66, 1764], [-1100, 84, 1762], [-1040, 112, 1760])(e), -1.5, mix(-0.2, -0.3, e), 46); } },
  // ---- the last chord
  { id: 'finale', what: 'the skyline from the lake, now right in front of us, all lights on; the title', at: at(23), beats: 16, sheet: 'downtown', aloft: true, sky: night(19.12),
    eye: (_, s) => { const e = ease(s, 0, 0.35); return facing(line([-440, 14, 1575], [-340, 30, 1548], [-240, 46, 1518])(e), mix(-0.055, -0.03, e), 0.16, 40); } },
  { id: 'race', what: 'behind the title, up on the Gardiner: the Purrari once more, from right to left', at: at(25, 4), beats: 5, sheet: 'downtown', sky: night(19.2), lane: DECK, traffic: 0, shutter: (t) => (t > HOME.at - 0.1 && t < HOME.at + 0.8 ? 8 : 1),
    cars: (t, { way }) => [purrari(way, HOME.speed * (t - HOME.at), HOME.speed)], eye: (t, _, { way }) => { const [x, y, z] = beside(way(0), 1.2, -HOME.side, 1.1); return facing([x, y, z], mix(0.61, 0.8, swell(HOME.at - 0.1, HOME.at + 0.9, t)), 0.175, 44); } },
];
/** Model, paint, metres to the right and behind the first ones, and the beat of the shot on which its lamps go on. */
const ROW: readonly (readonly [string, string, number, number, number])[] = [['sports-car', 'yellow', 0, 0, 0], ['electric-fastback', 'red', -3.4, 1.2, 1], ['electric-crossover', 'white', 3.4, 1.2, 2], ['old-hatchback', 'green', -6.6, 2.6, 2.5], ['pickup', 'black', 6.4, 2.6, 3]];
