/**
 * Tyres and brakes of the visitor's own vehicle in figures: bun tools/drive/tyres.ts [part of a name] [--wav <folder>] [--alone]
 * Drives a few manoeuvres without a browser, from behind and from the seat, and prints for every quarter of a second how fast it goes, what the tyres do and how loud it is.
 * --alone: only the vehicle, and of it only tyres and brakes, without engine, wind and city: to look at and to compare with recordings.
 */
import type { AtWheel } from '../../src/audio/drive.ts';
import { hire } from '../../src/audio/engine.ts';
import { unhurt } from '../../src/drive/hurt.ts';
import type { AudioFrame } from '../../src/audio/scene.ts';
import { Car, type Hands, type Under } from '../../src/drive/motion.ts';
import { CARS } from '../../src/drive/specs.ts';
import { DIMS, VT } from '../../src/sim/types.ts';
import { studio, wav } from '../audio/listen.ts';
import { loudness, octaves, tones, truePeak } from '../audio/measure.ts';
import { Context } from '../audio/webaudio.ts';
import { Director } from '../../src/app/director.ts';

const RATE = 44100, FPS = 60, args = process.argv.slice(2), at = args.indexOf('--wav'), folder = at >= 0 ? args.splice(at, 2)[1]! : '', alone = args.includes('--alone'), quiet = args.includes('--short'), only = args.find((a) => !a.startsWith('--')) ?? '';
const S = await studio(), dir = new Director(); dir.clockRate = 0; dir.setSeason(1); dir.setWeather('clear', true); for (let i = 0; i < 600; i++) dir.update(0.1); const e = dir.env; e.hour = 12.5;

type Feet = (t: number, m: Car) => Partial<Hands>;
interface Drive { name: string; type: number; kmh: number; seconds: number; feet: Feet; wet?: number; snow?: number; rough?: number }
const quarter = (m: Car, way = 1): boolean => m.yaw * way < Math.PI / 2;
/** Holds a speed as a foot on a pedal does. */ const hold = (m: Car, kmh: number): number => Math.max(0, Math.min(1, 0.16 + (kmh / 3.6 - m.u) * 0.35));
const DRIVES: Drive[] = [
  { name: 'gentle-stop-from-40', type: VT.Sedan, kmh: 40, seconds: 8, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 40), soft: true } : m.u > 0.02 ? { brake: 0.24, soft: true } : {}) },
  { name: 'hard-stop-from-60', type: VT.Sedan, kmh: 60, seconds: 5.5, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 60) } : m.u > 0.02 ? { brake: 1 } : {}) },
  { name: 'slow-90-degree-turn', type: VT.Sedan, kmh: 20, seconds: 6, feet: (t, m) => ({ gas: hold(m, 20), soft: true, steer: t > 1.2 && quarter(m) ? 0.55 : 0 }) },
  { name: 'street-corner-with-keys', type: VT.Sedan, kmh: 32, seconds: 5, feet: (t, m) => ({ gas: hold(m, 32), steer: t > 1.2 && quarter(m) ? 1 : 0 }) },
  { name: 'fast-bend-at-the-limit', type: VT.Sedan, kmh: 65, seconds: 7, feet: (t, m) => ({ gas: hold(m, 65), steer: t > 1.2 && t < 5 ? 1 : 0 }) },
  { name: 'handbrake-slide', type: VT.Sedan, kmh: 55, seconds: 6, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 55) } : { hand: t < 4 && m.speed > 0.3, steer: t < 3 ? 1 : 0 }) },
  { name: 'bus-stop', type: VT.Bus, kmh: 35, seconds: 14, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 35), soft: true } : t < 11 ? { brake: m.u > 0.05 ? 0.3 : 0, soft: true } : { gas: 0.6, soft: true }) },
  { name: 'wet-hard-stop-from-60', type: VT.Sedan, kmh: 60, seconds: 6.5, wet: 1, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 60) } : m.u > 0.02 ? { brake: 1 } : {}) },
  { name: 'wet-bend', type: VT.Sedan, kmh: 50, seconds: 6, wet: 1, feet: (t, m) => ({ gas: hold(m, 50), steer: t > 1.2 && t < 4.5 ? 1 : 0 }) },
  { name: 'snow-handbrake', type: VT.Sedan, kmh: 40, seconds: 6, snow: 1, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 40) } : { hand: t < 4 && m.speed > 0.3, steer: t < 3 ? 1 : 0 }) },
  { name: 'grass-slide', type: VT.Sedan, kmh: 40, seconds: 5, rough: 0.7, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 40) } : { hand: m.speed > 0.3, steer: t < 3 ? 1 : 0 }) },
  { name: 'truck-hard-stop-from-50', type: VT.BoxTruck, kmh: 50, seconds: 8, feet: (t, m) => (t < 1.5 ? { gas: hold(m, 50) } : m.u > 0.05 ? { brake: 1 } : {}) },
  { name: 'supercar-launch-and-bend', type: VT.Supercar, kmh: 0, seconds: 7, feet: (t, m) => (t < 0.8 ? {} : { gas: m.u < 24 ? 1 : 0.2, steer: t > 3.6 && t < 6 ? 1 : 0 }) },
];
for (const d of DRIVES) for (const seat of [false, true]) {
  if (only && !d.name.includes(only)) continue; const q = DIMS[d.type]!, spec = CARS[d.type]!, m = new Car(spec, q.length, q.width, q.wheelbase, q.overhang), v = spec.voice, wet = d.wet ?? 0, snow = d.snow ?? 0, rough = d.rough ?? 0.06; m.put(0, 0, 0, 0); m.u = d.kmh / 3.6; m.gear = Math.min(spec.gears.length, d.kmh > 45 ? 5 : d.kmh > 25 ? 3 : d.kmh > 5 ? 2 : 1);
  const under: Under = { grip: (rough > 0.5 ? 0.62 : 1) * (1 - 0.34 * wet) * (1 - 0.58 * snow), drag: (rough > 0.5 ? 0.05 : 0) + 0.02 * snow, front: 0, rear: 0, tilt: 0, rough: 0 }, env = { ...e, wet, snowCover: snow, rain: 0, snow: 0 } as typeof e;
  const c = new Context(2, 0, RATE); await hire(c as never); const w = S.make(c as never) as unknown as { setVolume(v: number, tau?: number): void; update(dt: number, f: AudioFrame): void; rig: Record<string, { update(...a: unknown[]): void; event?(...a: unknown[]): void }> }; w.setVolume(0.7);
  if (alone) for (const k of ['street', 'town', 'weather', 'wild', 'birds', 'night', 'spots', 'rotor', 'under']) { w.rig[k]!.update = () => {}; if (w.rig[k]!.event) w.rig[k]!.event = () => {}; }
  const D = { voice: alone ? 'none' : v.loop, rpm: 0, red: spec.red, load: 0, pitch: v.pitch, level: v.level, inside: v.inside, kmh: 0, gear: '1', slide: 0, horn: false, seat, bike: false, type: d.type, gas: 0, shifting: false, limited: false, hurt: unhurt(), knocks: [] } as unknown as AtWheel, said: string[] = [], pre = 1.2; // (the sound rises for a second before anything happens)
  const out = c.render(d.seconds + pre, [], FPS, (k) => {
    const t = k / FPS - pre, h: Hands = { gas: 0, brake: 0, steer: 0, hand: false, soft: false, ...d.feet(Math.max(0, t), m) }; for (let i = 0; i < 4; i++) m.step(1 / 240, h, under); if (t < 0) { m.x = m.z = 0; }
    const x = m as unknown as Record<string, number>, o = D as unknown as Record<string, unknown>; D.rpm = m.rpm; D.load = m.load; D.gas = h.gas; D.shifting = m.changing; D.limited = m.limited; D.kmh = Math.abs(m.u) * 3.6; D.slide = m.slide; D.gear = m.gear < 0 ? 'R' : String(m.gear); for (const k of ['strain', 'skid', 'brake']) o[k] = x[k] ?? 0; o.mass = spec.mass; o.rough = rough;
    if (k % 15 === 0 && t >= 0) said.push(`${t.toFixed(2)} ${D.kmh.toFixed(0)} km/h slide ${m.slide.toFixed(2)} strain ${(x.strain ?? 0).toFixed(2)} skid ${(x.skid ?? 0).toFixed(1)} ax ${m.ax.toFixed(1)} ay ${m.ay.toFixed(1)}`);
    w.update(1 / FPS, { x: 0, z: 0, yaw: 0, speed: 0, mode: 'drive', surface: 'asphalt', env, crowd: 0, lake: 0, shore: 1e4, vehicles: [], events: [], y: 1.4, dist: 0, drive: D } as unknown as AudioFrame);
  });
  const mix = out[0]!.map((x) => x.subarray(Math.round(pre * RATE))), l = loudness(mix, RATE), curve = l.curve; if (!quiet && !seat) said.forEach((s, i) => { const u = curve[Math.max(0, Math.round(i * 2.5) - 2)]; console.log(`   ${s}   ${u === undefined ? '' : `${u.toFixed(0)} LUFS`}`); });
  console.log(`${d.name.padEnd(26)} ${seat ? 'seat  ' : 'behind'} loudest ${l.momentary.toFixed(1)} LUFS  whole ${l.integrated.toFixed(1)}  peak ${truePeak(mix).toFixed(1)} dB  octaves from 63 Hz ${octaves(mix, RATE).map((x) => x.toFixed(0)).join(' ')}  tones ${tones(mix, RATE).slice(0, 4).map(([f, g]) => `${f.toFixed(0)}+${g.toFixed(0)}`).join(' ') || 'none'}`);
  if (folder) await wav(`${folder}/${d.name}-${seat ? 'seat' : 'behind'}.wav`, mix, RATE);
}
process.exit(0);
