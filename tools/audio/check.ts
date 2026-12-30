/** What the mix promises, in numbers and without a browser: bun tools/audio/check.ts. Says what is wrong and ends with 1 if anything is. */
import { tmpdir } from 'node:os';
import { build, run as turn } from './motors.ts';
import { rms } from './dsp.ts';
import { bundle } from '../lib/bundle.ts';
import { VOICES, type Voicing } from '../../src/drive/voices.ts';
import { CARS } from '../../src/drive/specs.ts';
import { statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { Air, airLoss, cornerGain, cornerTone, dip, impulse, narrow, ROOMS, toDb, toGain, wallDelay, wallGain, type Room } from '../../src/audio/acoustics.ts';
import { Bank, BUDGET, RATE } from '../../src/audio/bank.ts';
import { Desk, Head, Loop, LOOPS, SHOTS, SOURCES } from '../../src/audio/desk.ts';
import { Ears } from '../../src/audio/ears.ts';
import { Space, type Around } from '../../src/audio/space.ts';
import { findSpots, SPOT_REACH, working, type Spot, type SpotKind } from '../../src/audio/spots.ts';
import { LEAD, TAKES, type SoundName, type TakeInfo } from '../../src/audio/takes.ts';
import { findVenues, guestsOf, playing, type Venue } from '../../src/audio/venues.ts';
import { rng } from '../../src/core/geo.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { EnvState } from '../../src/shared/env.ts';
import { ROOF_BARS } from '../../src/shared/roof-bars.ts';
import { VFLAG, VT, type PedState, type VehicleState } from '../../src/sim/types.ts';
import { loudness, truePeak } from './measure.ts';
import { Buffer, Context, install } from './webaudio.ts';

install(); let bad = 0, n = 0; const ok = (what: string, good: boolean, said: string | number = ''): void => { n++; if (!good) { bad++; console.log(`WRONG  ${what}  ${said}`); } else if (process.argv.includes('-v')) console.log(`ok     ${what}  ${said}`); }, near = (what: string, is: number, want: number, by: number) => ok(what, Math.abs(is - want) <= by, `${is.toFixed(2)}, expected ${want} ± ${by}`);

// air: the table in ISO 9613-2, dB per kilometre
for (const [c, h, hz, dB] of [[20, 70, 1000, 4.98], [20, 70, 4000, 22.9], [20, 70, 8000, 76.6], [10, 70, 2000, 9.66], [10, 70, 8000, 117], [15, 50, 4000, 36.2], [30, 70, 2000, 12.7], [30, 70, 8000, 59.3], [15, 20, 2000, 28.2], [15, 80, 8000, 82.8]] as const) near(`air loss at ${hz} Hz, ${c} °C, ${h} %`, 1000 * airLoss(hz, c, h), dB, dB * 0.06);
const air = new Air(20, 70); let last = Infinity; for (const d of [5, 10, 20, 50, 100, 200, 400, 800]) { const t = air.tone(d); ok(`air takes more treble at ${d} m`, t <= last, t.toFixed(0)); last = t; } near('corner of the air filter at 100 m loses 3 dB', 100 * airLoss(air.tone(100), 20, 70), 3, 0.15);

// corners: no jump when a car comes round one, and never silent
near('a corner begins at nothing', toDb(cornerGain(1e-3)), 0, 0.2); for (const [a, b] of [[0, 0.05], [0.05, 0.3], [0.3, 1], [1, 3], [3, 9], [9, 40]] as const) ok(`corner ${b} m quieter than ${a} m`, cornerGain(b) <= cornerGain(a) && cornerTone(b) <= cornerTone(a), toDb(cornerGain(b)).toFixed(1)); near('behind a block', toDb(cornerGain(50)), -13, 0.1);

// echo: decay as announced, two ears that differ, the energy of a click
for (const k of Object.keys(ROOMS) as Room[]) {
  const [l, r] = [impulse(k, RATE, rng(3)), impulse(k, RATE, rng(4))], e = new Float64Array(l.length); let s = 0, c = 0; for (let i = l.length - 1; i >= 0; i--) { e[i] = s += l[i]! ** 2; c += l[i]! * r[i]!; } const at = (dB: number) => e.findIndex((v) => 10 * Math.log10(v / e[0]!) < dB) / RATE;
  near(`energy of ${k}`, s, 1, 1e-3); near(`ears of ${k} differ`, c, 0, 0.06); near(`${k} dies away, seconds`, 3 * (at(-25) - at(-5)), ROOMS[k].mid, ROOMS[k].mid * 0.2);
}
near('a wall 4 m away answers after, ms', 1000 * wallDelay(4), 23.3, 0.1); ok('walls get quieter with distance', wallGain(3) > wallGain(10) && wallGain(10) > wallGain(40) && wallGain(80) === 0); ok('far things are narrower', narrow(5) === 1 && narrow(300) < 0.65);
near('nothing makes room for a whisper', toDb(dip(0.03, 0.03)), 0, 0.01); near('a horn right here takes the bed down by', toDb(dip(1, 0.03)), -5, 0.01);

// space: an L of two walls, a bridge
const wall = (x: number, z: number): number => (x > 10 && x < 30 && z > -40 && z < -8 ? 20 : z > 50 && z < 60 ? 9 : 0), space = new Space(wall, [{ kind: 'expressway', top: 9, thickness: 1.7, poly: { outer: [-50, 50, 50, 50, 50, 60, -50, 60] } }] as StreetsFile['decks']);
ok('in sight', space.detour(0, 1.7, 0, 0, 0.6, -30) === 0); ok('hidden behind a house', space.detour(0, 1.7, -24, 45, 0.6, -24) > 1, space.detour(0, 1.7, -24, 45, 0.6, -24).toFixed(1)); ok('just round the corner is nearer than behind the block', space.detour(5, 1.7, -4, 32, 0.6, -14) < space.detour(5, 1.7, -30, 34, 0.6, -30)); ok('under the expressway one hears through', space.detour(0, 1.7, 45, 0, 0.6, 70) === 0);
const a: Around = { closed: 0, deep: 0, roof: 0, walls: [0, 0, 0, 0] }; ok('a roof is noticed', space.look(0, 1.7, 55, a).roof === 1); ok('an open field is open', space.look(-300, 1.7, -300, a).closed === 0 && a.walls.every((w) => w === 99)); near('the wall is where it is', space.look(4, 1.7, -24, a).walls[0]!, 6, 1.5);

// recordings: loops have room for their seam, takes lie within their files, all of it is small
const all = Object.entries(TAKES) as [SoundName, TakeInfo][]; let bytes = 0; for (const [name, i] of all) for (const f of i.split ? i.cuts!.map((_, k) => i.file.replace('.ogg', `-${k}.ogg`)) : [i.file]) { const s = statSync(join(import.meta.dir, '../../public/audio', f), { throwIfNoEntry: false })?.size ?? 0; bytes += s; ok(`${f} is there`, s > 500); ok(`${name} is a loop or has takes`, !!i.loop !== !!i.cuts?.length); } ok('all recordings together stay below 12 MB', bytes < 12e6, `${(bytes / 1e6).toFixed(1)} MB`);

// the desk with made-up sounds: how many play, what the master lets through, whether anything clicks
const tone = (hz: number, rate = RATE, s = 2): Buffer => { const b = new Buffer({ length: Math.round(rate * s), numberOfChannels: 1, sampleRate: rate }), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = 0.5 * Math.sin((2 * Math.PI * hz * i) / rate); return b; };
class Fake extends Bank { private readonly b = tone(441); constructor() { super(async () => { throw new Error('none'); }, rng(2)); } override loop(): AudioBuffer { return this.b as unknown as AudioBuffer; } override length(): number { return 1; } override take(): { buffer: AudioBuffer; from: number; seconds: number } { return { buffer: this.b as unknown as AudioBuffer, from: LEAD, seconds: 1 }; } }
console.warn = () => {}; const run = (seconds: number, set: (d: Desk, t: number, k: number) => void): { x: Float32Array[]; most: number } => { const c = new Context(2, 0, RATE), d = new Desk(c as unknown as BaseAudioContext, new Fake(), rng(1)); let most = 0; const [x] = c.render(seconds, [], 32, (k) => { d.now = c.currentTime; d.dt = 1 / 32; if (!k) d.setVolume(1, 0.01); set(d, k / 32, k); d.settle(); most = Math.max(most, c.playing.size); }); return { x: x!, most }; };
{ let loops: Loop[] = []; const { most } = run(4, (d, t, k) => { if (!k) loops = Array.from({ length: 50 }, () => new Loop(d, 'wash', d.bus.bed)); loops.forEach((l, i) => l.set(0.01 + 0.01 * ((i * 7 + Math.floor(t)) % 50))); if (k % 4 === 0) d.shot('horn', { gain: 0.02 + (k % 13) * 0.01 }); }); ok(`never more than ${SOURCES + 1} sources at once`, most <= SOURCES + 1 && most > LOOPS, most); ok('loops and single sounds fit', LOOPS + SHOTS <= SOURCES); }
{ const { x } = run(3, (d, _, k) => { if (k === 16) for (let i = 0; i < 6; i++) d.shot('horn', { gain: 6, pan: 0, stray: [0, 0] }); }); ok('the loudest accident stays below −1 dBTP', truePeak(x) < -1, truePeak(x).toFixed(2)); }
{ let l: Loop | null = null; const { x } = run(3, (d, t, k) => { if (!k) l = new Loop(d, 'wash', d.bus.bed); l!.set(t < 1.5 ? 0.3 : 0); }); let jump = 0; for (let i = 1; i < x[0]!.length; i++) jump = Math.max(jump, Math.abs(x[0]![i]! - x[0]![i - 1]!)); ok('fading in and out never clicks', jump < 0.3 * 0.5 * ((2 * Math.PI * 441) / RATE) * 1.5, jump.toFixed(4)); }
{ const { x } = run(4, (d, t, k) => { if (!k) new Loop(d, 'wash', d.bus.bed); d.loops[0]!.set(0.25); if (Math.abs(t - 2) < 0.01) d.shot('horn', { gain: 0.5, out: 'ui' }); }), q = loudness(x, RATE); ok('mix is alive', q.integrated > -40, q.integrated.toFixed(1)); }
// places: who works when, and that the hour is struck
{ const site = (seed: number): Spot => ({ kind: 'site', x: 0, z: 0, y: 2, size: 1, seed }), env = (o: Partial<EnvState>): EnvState => ({ hour: 10, date: 5, rain: 0, storm: 0, ...o }) as EnvState, share = (o: Partial<EnvState>): number => Array.from({ length: 400 }, (_, i) => working(site(i / 400), env(o))).filter(Boolean).length / 400;
  near('sites at work on a Tuesday morning', share({}), 0.5, 0.12); ok('nobody works at night', share({ hour: 22 }) === 0 && share({ hour: 6.9 }) === 0); ok('nor on Sundays', share({ date: 3 }) === 0); ok('on Saturdays from nine', share({ date: 2, hour: 8 }) === 0 && share({ date: 2, hour: 10 }) > 0.3); ok('not in a thunderstorm', share({ storm: 1 }) === 0);
  const streets = (await Bun.file(join(import.meta.dir, '../../public/data/streets.json')).json()) as StreetsFile, patios = await Bun.file(join(import.meta.dir, '../../public/data/patios.json')).json(), spots = findSpots(streets, patios); for (const k of Object.keys(SPOT_REACH) as SpotKind[]) ok(`there is a ${k} somewhere`, spots.some((p) => p.kind === k), spots.filter((p) => p.kind === k).length); ok('every spot has a place', spots.every((p) => Number.isFinite(p.x + p.z)));
}
// music: who plays when, what, and that nobody is played whom nobody can hear
{ const json = (f: string): Promise<never> => Bun.file(join(import.meta.dir, '../../public/data', f)).json() as Promise<never>, all = findVenues(await json('buildings.json'), await json('patios.json')), of = (k: string): Venue[] => all.filter((v) => v.kind === k), SATURDAY = 20645, env = (hour: number, o: Partial<EnvState> = {}): EnvState => ({ hour, date: SATURDAY, day: 192, season: 1, rain: 0, wet: 0, temperature: 22, ...o }) as EnvState, any = (l: Venue[], e: EnvState): number => Math.max(0, ...l.map((v) => playing(v, e)));
  ok('there are clubs, bars, patios and all the roofs', of('club').length > 10 && of('bar').length > 100 && of('patio').length > 5 && of('roof').length === ROOF_BARS.length); ok('clubs are silent before ten', any(of('club'), env(21.7)) === 0 && any(of('club'), env(23.3)) > 0.8); ok('bars are silent until the afternoon', any(of('bar'), env(14)) === 0 && any(of('bar'), env(18)) > 0.4 && any(of('bar'), env(21)) > any(of('bar'), env(17)) * 1.5); ok('everything is silent at five in the morning', any(all, env(5)) === 0);
  ok('roofs are soft at noon and loud at night', any(of('roof'), env(13)) < 0.5 && any(of('roof'), env(22)) > 1); ok('louder on Saturday than on Tuesday', any(of('roof'), env(22)) > any(of('roof'), env(22, { date: SATURDAY - 4 })) * 1.15); const winter = env(22, { season: 3, day: 15, temperature: -5 }); ok('closed roofs are silent in winter, heated ones play', of('roof').every((v) => (playing(v, winter) > 0) === (v.roof!.season === 'all')) && any(of('patio'), winter) === 0); ok('music needs guests on a roof', of('roof').every((v) => [9, 12, 16, 20, 23, 1, 3].every((h) => !playing(v, env(h)) || guestsOf(v, env(h)) > 0)));
  const twins = all.filter((v) => all.some((q) => q !== v && q.music === v.music && Math.hypot(q.x - v.x, q.z - v.z) < 25)).length; ok('hardly anybody plays what the neighbour plays', twins < all.length * 0.03, twins); ok('music is fetched only when somebody is near', all.every((v) => (TAKES[v.music!] as TakeInfo).late));
}
// ears: who drives with a siren, and which bell is a train's
{ const v = { count: 3, type: [VT.Ambulance, VT.Loco, VT.TramFront], flags: [VFLAG.Siren, 0, 0], id: [8, 16, 24], x: [30, 0, 60], z: [0, -40, 0], y: [0, 0, 0], yaw: [0, 0, 0], speed: [12, 5, 5] } as unknown as VehicleState, none = { lake: [], walkEdges: [], walkNodes: [] } as unknown as StreetsFile, ears = new Ears(none, () => 0), me = { x: 0, y: 1.7, z: 0, yaw: 0, speed: 0, dist: 0, mode: 'walk' as const, running: false, airborne: false, footing: null }, ev = [{ kind: 'bell', x: 1, z: -38 }, { kind: 'bell', x: 60, z: 1 }], city = { vehicles: v, peds: { count: 0 } as PedState, events: ev, walkAt: () => 0 as const };
  const f = ears.hear(1 / 60, me, { snowCover: 0, hour: 12 } as EnvState, city, false, [{ kind: 'cough', x: 3, z: 0, voice: 1 }, { kind: 'cough', x: 40, z: 0, voice: 0 }]); ok('an ambulance is an ambulance', f.siren?.kind === 'ambulance'); ok('a train rings its own bell', f.events[0]?.kind === 'trainbell' && f.events[1]?.kind === 'bell'); ok('only a cough close by is heard', f.events.filter((e) => e.kind === 'cough').length === 1 && f.events[2]?.voice === 1); ok('a frozen city does not cough', ears.hear(0, me, { snowCover: 0, hour: 12 } as EnvState, null, true, [{ kind: 'cough', x: 3, z: 0, voice: 1 }]).events.length === 0);
}
const h = new Head(); h.look(0, 1.7, 0, 0); ok('right is right', h.at(10, 0).pan > 0.8 && h.at(-10, 0).pan < -0.8); ok('north is ahead', h.at(0, -10).front > 0.8 && h.at(0, 10).front < -0.8); ok('duller behind than ahead', h.at(0, 20).tone < h.at(0, -20).tone); near('gain and dB', toDb(toGain(-6)), -6, 0.01); ok('budget', BUDGET <= 60e6);
// the engine: its text must work all alone, as in the audio thread, also after minifying; and it must do what engines do
{ const made = await bundle(join(import.meta.dir, '../../src/audio/engine.ts'), { minify: true }); ok('the engine can be bundled', made.ok); const file = join(tmpdir(), `engine-${process.pid}.mjs`); await Bun.write(file, made.ok ? made.code : ''); const small = (await import(file)) as { text(): string }; unlinkSync(file); ok('small enough to hand over', small.text().length < 40e3, small.text().length); const R = 44100;
  for (const [t, v] of Object.entries(VOICES) as [string, Voicing][]) {
    const m = build(v, R, { cold: true, code: small.text() }), burns = v.kind !== 'electric', rpm = burns ? v.red * 0.6 : 9000, hz = burns ? (rpm / 60) * (v.fires.length / 2) : (rpm / 60) * v.orders[0]![0], clock = performance.now(), [l, r] = turn(m, R, 10.2, (s) => ({ rpm: s < 3 ? (burns ? v.idle : 0) : rpm, load: s < 3 ? 0 : s < 6 ? 0.8 : s < 7 ? -0.5 : 0, speed: s < 3 ? 0 : 15, shift: s > 6.5 && s < 6.7 ? 1 : 0, run: s < 7.5 ? 1 : 0, seat: s > 5.8 ? 1 : 0 })), cost = (performance.now() - clock) / 10200;
    let peak = 0, fine = true; for (const q of [l, r]) for (const s of q) { if (!Number.isFinite(s)) fine = false; peak = Math.max(peak, Math.abs(s)); } ok(`engine ${t} never breaks`, fine && peak < 2.9, peak); ok(`engine ${t} is heard at a stand`, rms(l, 2 * R, 3 * R) > 1e-4 || !burns, rms(l, 2 * R, 3 * R)); ok(`engine ${t} is silent when it has run down`, rms(l, Math.round(9.85 * R), 10 * R) < 2e-4, rms(l, Math.round(9.85 * R), 10 * R)); ok(`engine ${t} costs little`, cost < 0.2, cost);
    const at = (f: number): number => { let a = 0, b = 0; const n = 2 * R; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), y = l[3.6 * R + i]! * w; a += y * Math.cos((2 * Math.PI * f * i) / R); b += y * Math.sin((2 * Math.PI * f * i) / R); } return 10 * Math.log10(a * a + b * b + 1e-20); }, most = Math.max(...[-1, -0.5, 0, 0.5, 1].map((q) => at(hz + q))), beside = Math.max(at(hz * 1.06), at(hz * 0.945)); ok(`engine ${t} fires ${hz.toFixed(0)} times a second at ${rpm.toFixed(0)}`, most > beside + 8, `${(most - beside).toFixed(1)} dB above its surroundings`);
  } }
for (const t of Object.keys(CARS)) ok(`vehicle ${t} has a voice`, !!VOICES[+t]);
console.log(bad ? `${bad} of ${n} wrong` : `all ${n} right`); process.exit(bad ? 1 : 0);
