/**
 * Clubs, bars and rooftops in numbers, in an otherwise empty street: bun tools/audio/nights.ts [hours|levels|two|seams]
 * How far they turn it up at which hour; how loud the music is by distance and height; what happens on the way from one door to the next; whether a loop clicks where it goes round.
 */
import { Director } from '../../src/app/director.ts';
import { Bank } from '../../src/audio/bank.ts';
import type { AudioFrame } from '../../src/audio/scene.ts';
import { Space } from '../../src/audio/space.ts';
import { LEAD, TAKES, type SoundName, type TakeInfo } from '../../src/audio/takes.ts';
import { playing, type Venue } from '../../src/audio/venues.ts';
import type { EnvState } from '../../src/shared/env.ts';
import { ROOF_BARS } from '../../src/shared/roof-bars.ts';
import { RATE, studio, VOLUME } from './listen.ts';
import { loudness, octaves, truePeak } from './measure.ts';
import { Context } from './webaudio.ts';

const FPS = 30, asked = process.argv[2], want = (k: string): boolean => !asked || asked === k, SATURDAY = 20645, s = await studio(), dir = new Director(); dir.clockRate = 0; dir.setSeason(1); dir.setWeather('clear', true); for (let i = 0; i < 600; i++) dir.update(0.1);
const env = (hour: number, more: Partial<EnvState> = {}): EnvState => ({ ...dir.env, hour, night: hour > 21 || hour < 5 ? 1 : 0, temperature: 22, wind: 1, date: SATURDAY, ...more }), busy = Array.from({ length: 24 }, () => 1);
const club: Venue = { x: 0, z: 0, club: true, kind: 'club', busy, seed: 7, music: 'club', pace: 1, loud: 1, hours: [22, 27], ajar: 0 }, bar: Venue = { ...club, club: false, kind: 'bar', music: 'rock', hours: [11, 26] }, party = ROOF_BARS.find((r) => r.name === 'The Porch')!, roof: Venue = { x: 0, z: 0, y: party.y, club: false, kind: 'roof', busy: [], seed: 5, music: 'deep', pace: 1, loud: 1, size: 10, seats: 60, roof: { ...party, x: 0, z: 0 } };
const pad = (v: number, n = 6, d = 1): string => (v < -90 ? '–' : v.toFixed(d)).padStart(n);

if (want('hours')) {
  const at = [12, 14, 16, 17, 18, 19, 20, 21, 22, 23, 0, 1, 1.8, 3], row = (name: string, f: (h: number) => number): void => console.log(name.padEnd(30), at.map((h) => pad(f(h), 5, 2)).join(' ')); console.log('how far it is turned up, 1 = a good Saturday'.padEnd(30)); console.log(' '.repeat(30), at.map((h) => `${Math.floor(h)}`.padStart(5)).join(' '));
  for (const [name, v] of [['club', club], ['bar', bar], ['rooftop', roof]] as const) for (const [day, off] of [['Saturday', 0], ['Tuesday', -4]] as const) row(`${name}, ${day}`, (h) => playing(v, env(h, { date: SATURDAY + off + (h < 5 ? 1 : 0) }))); row('rooftop in January', (h) => playing(roof, env(h, { season: 3, day: 15, temperature: -4 }))); row('Lavelle (heated) in January', (h) => playing({ ...roof, roof: ROOF_BARS[0]!, loud: ROOF_BARS[0]!.loud }, env(h, { season: 3, day: 15, temperature: -4 }))); row('rooftop in rain', (h) => playing(roof, env(h, { rain: 0.5, wet: 1 })));
}

/** A house of so many metres in height that stands north of a street 14 m wide, with the door or the terrace on it. */
const house = (v: Venue): Space => { const h = v.y ?? 14, z1 = v.y ? 11 : -1.4; return new Space((x, z) => (Math.abs(x) < 14 && z < z1 && z > z1 - 24 ? h : z > z1 + 14 && z < z1 + 38 ? 10 : 0), []); };
interface Heard { music: number; all: number; low: number; high: number; peak: number; people: number }
function hear(v: Venue[], hour: number, at: (t: number) => readonly [number, number, number], seconds = 14, each?: (rig: never, t: number) => void): Heard {
  const c = new Context(2, 0, RATE), w = s.make(c, 5), space = house(v[0]!), around = { closed: 0, deep: 0, roof: 0, walls: [99, 99, 99, 99] as [number, number, number, number] }, taps = (w as unknown as { rig: { desk: { taps: Record<string, never> } } }).rig.desk.taps; w.setVolume(VOLUME);
  const f: AudioFrame = { x: 0, z: 0, yaw: 0, y: 1.7, speed: 0, mode: 'walk', surface: 'concrete', env: env(hour), crowd: 0, lake: 0, shore: 1e4, vehicles: [], events: [], dist: 0, running: false, airborne: false, spots: [], around, venues: v }, k0 = VOLUME ** 1.6;
  const out = c.render(seconds, [taps.music!, taps.people!], FPS, (k) => { const t = k / FPS, [x, y, z] = at(t); f.x = x; f.y = y; f.z = z; if (k % 8 === 0) { space.look(x, y, z, around); for (const q of v) q.extra = space.detour(x, y, z, q.x, (q.y ?? 0) + 1.6, q.z); } w.update(1 / FPS, f); each?.((w as unknown as { rig: never }).rig, t); }), late = (i: number) => out[i]!.map((x) => x.subarray(4 * RATE).map((q) => q * (i ? k0 : 1))), o = octaves(late(1), RATE), m = loudness(late(1), RATE).integrated;
  return { music: m, all: loudness(late(0), RATE).integrated, low: 10 * Math.log10(10 ** (o[0]! / 10) + 10 ** (o[1]! / 10)), high: 10 * Math.log10(10 ** (o[4]! / 10) + 10 ** (o[5]! / 10) + 10 ** (o[6]! / 10)), peak: truePeak(late(0)), people: loudness(late(2), RATE).integrated };
}
if (want('levels')) {
  console.log(`\nSaturday, half past eleven, volume ${VOLUME}          all   music  guests   bass(63+125)  middle and treble(1k-4k)  peak`); const say = (name: string, h: Heard): void => console.log(name.padEnd(44), pad(h.all), pad(h.music, 7), pad(h.people, 7), pad(h.low, 10), pad(h.high, 14), pad(h.peak, 20)), street = (d: number) => (): readonly [number, number, number] => [d * 0.75, 1.7, d * 0.66];
  for (const d of [1.5, 4, 8, 16, 32, 60, 85]) say(`club, door shut, ${d} m`, hear([club], 23.5, d < 9 ? street(d) : () => [d * 0.95, 1.7, 3])); for (const d of [1.5, 8, 32]) say(`club, door open, ${d} m`, hear([{ ...club, ajar: 1 }], 23.5, d < 9 ? street(d) : () => [d * 0.95, 1.7, 3]));
  for (const d of [1.5, 4, 8, 16, 32, 60]) say(`bar, windows open, ${d} m`, hear([bar], 23.5, d < 9 ? street(d) : () => [d * 0.95, 1.7, 3]));
  const y = roof.y! + 1.7; say('rooftop, among the guests', hear([roof], 23.5, () => [3, y, 2])); say('rooftop, at the railing', hear([roof], 23.5, () => [8, y, 7])); for (const d of [13, 20, 40, 80]) say(`in the street below it, ${d} m from its middle`, hear([roof], 23.5, () => [Math.sqrt(Math.max(0, d * d - 169)), 1.7, 13])); for (const d of [30, 60, 120, 220]) say(`in flight at its height or above, ${d} m`, hear([roof], 23.5, () => [d * 0.9, y + d * 0.42, 0]));
}
if (want('two')) {
  console.log('\nFrom one club to the next, 9 m apart, and back, past both doors:'); const a: Venue = { ...club, ajar: 0 }, b: Venue = { ...club, x: 9, seed: 9, music: 'clubIsland', ajar: 0 }; let swaps = 0, lead = -1, worst = Infinity; const seen: string[] = [];
  hear([a, b], 23.5, (t) => [t < 24 ? -12 + t * 1.4 : 21.6 - (t - 24) * 1.4, 1.7, 1.5], 48, (rig, t) => { const n = (rig as unknown as { night: { lead: number; stages: { at: Venue | null; loud: number; share: number }[] } }).night, [p, q] = [n.stages[n.lead]!, n.stages[n.lead ? 0 : 1]!]; if (t < 3) return; const by = 20 * Math.log10((p.loud * p.share + 1e-9) / (q.loud * q.share + 1e-9)); if (lead >= 0 && n.lead !== lead) { swaps++; seen.push(`${t.toFixed(0)} s: ${p.at?.music} takes over`); } if (lead === n.lead) worst = Math.min(worst, by); lead = n.lead; if (Math.abs(t % 3) < 0.5 / FPS) console.log(`  ${t.toFixed(0).padStart(3)} s, x ${(t < 24 ? -12 + t * 1.4 : 21.6 - (t - 24) * 1.4).toFixed(1).padStart(5)}: ${(p.at?.music ?? '–').padEnd(11)} leads by ${by.toFixed(1)} dB`); }); console.log(`  ${swaps} changes of the lead (${seen.join('; ')}); least lead while one of them takes over ${worst.toFixed(1)} dB`);
}
if (want('seams')) {
  console.log('\nWhere the loops go round: the jump from the last sample to the first, against the largest jump anywhere in the piece'); const bank = s.bank as InstanceType<typeof Bank>;
  for (const n of ['club', 'deep', 'disco', 'rock', 'hiphop', 'jazz', 'clubSlow', 'clubIsland', 'bar'] as SoundName[]) { const b = bank.loop(n)!, i = TAKES[n] as TakeInfo, r = b.sampleRate, p = Math.round(LEAD * r), e = Math.round((LEAD + i.loop!) * r); let at = 0, most = 0; for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); at = Math.max(at, Math.abs(x[p]! - x[e - 1]!)); for (let k = p + 1; k < e; k++) most = Math.max(most, Math.abs(x[k]! - x[k - 1]!)); } const l = loudness(Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c).subarray(p, e)), r); console.log(`  ${n.padEnd(11)} ${i.loop!.toFixed(2).padStart(6)} s  ${at.toFixed(4)} of ${most.toFixed(4)}   ${l.integrated.toFixed(1)} LUFS`); }
}
process.exit(0);
