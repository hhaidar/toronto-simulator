/**
 * Every single effect on an otherwise empty street, in numbers: bun tools/audio/effects.ts [name…]
 * Loudest 0.4 s (LUFS) with it and without it, at several distances. Also proves that each of them makes a sound at all.
 */
import { Director } from '../../src/app/director.ts';
import type { AudioFrame, AudioVehicle } from '../../src/audio/scene.ts';
import type { Spot, SpotKind } from '../../src/audio/spots.ts';
import { RATE, studio, VOLUME } from './listen.ts';
import { loudness, truePeak } from './measure.ts';
import { Context } from './webaudio.ts';
import { VT } from '../../src/sim/types.ts';

const FPS = 30, s = await studio(), only = process.argv.slice(2), dir = new Director(); dir.clockRate = 0; dir.setSeason(1); dir.setWeather('clear', true); for (let i = 0; i < 600; i++) dir.update(0.1);
const bare = (hour: number): AudioFrame => ({ x: 0, z: 0, yaw: 0, y: 1.7, speed: 0, mode: 'walk', surface: 'concrete', env: { ...dir.env, hour, night: hour > 21 || hour < 5 ? 1 : 0, wind: 1, date: 5 }, crowd: 0, lake: 0, shore: 1e4, vehicles: [], events: [], dist: 0, running: false, airborne: false, spots: [], around: { closed: 0.6, deep: 0.3, roof: 0, walls: [7, 30, 9, 30] } });
function hear(seconds: number, hour: number, set: (f: AudioFrame, t: number, k: number) => void): { top: number; peak: number } {
  const c = new Context(2, 0, RATE), w = s.make(c, 5); w.setVolume(VOLUME); const [x] = c.render(seconds, [], FPS, (k) => { const f = bare(hour); set(f, k / FPS, k); w.update(1 / FPS, f); }), late = x!.map((q) => q.subarray(2 * RATE)); return { top: loudness(late, RATE).momentary, peak: truePeak(late) };
}
const none = new Map<string, number>(), quiet = (hour: number, seconds: number): number => { const k = `${hour} ${seconds}`; if (!none.has(k)) none.set(k, hear(seconds, hour, () => {}).top); return none.get(k)!; };
const say = (name: string, hour: number, seconds: number, list: [string, { top: number; peak: number }][]): void => { const q = quiet(hour, seconds); console.log(name.padEnd(16), list.map(([at, r]) => `${at}: ${r.top.toFixed(1)} (${r.top - q > 0.05 ? `+${(r.top - q).toFixed(1)}` : 'nothing'})`).join('   '), ` peak ${Math.max(...list.map(([, r]) => r.peak)).toFixed(1)} dBTP, street alone ${q.toFixed(1)}`); };
const want = (n: string): boolean => !only.length || only.some((o) => n.startsWith(o));

for (const [kind, hour, far] of [['cough', 13, [1.5, 4, 8, 12]], ['sneeze', 13, [1.5, 4, 8, 12]], ['raccoon', 1, [3, 10, 25]], ['slam', 13, [4, 15, 40]], ['door', 13, [4, 15, 40]], ['horn', 13, [6, 25, 80]], ['bell', 13, [6, 25, 80]], ['trainbell', 13, [15, 60, 150]], ['bark', 13, [5, 25, 70]], ['bike', 13, [4, 15, 40]]] as const) if (want(kind))
  for (const voice of kind === 'cough' ? [0, 1, 2] : kind === 'sneeze' ? [0, 1] : [0]) say(voice || kind === 'cough' || kind === 'sneeze' ? `${kind} ${['man', 'woman', 'child'][voice]}` : kind, hour, 12, far.map((d) => [`${d} m`, hear(12, hour, (f, _, k) => { if (k % 60 === 45 && k > 70) f.events = [{ kind, x: d * 0.6, z: -d * 0.8, extra: 0, voice }]; })]));
for (const kind of ['police', 'ambulance', 'fire'] as const) if (want(kind)) say(kind, 13, 16, [15, 60, 200].map((d) => [`${d} m`, hear(16, 13, (f, t) => { f.siren = { x: (t - 8) * 12, z: -d, extra: 0, kind }; })]));
for (const [name, v] of Object.entries({ car: { kind: 'car', type: VT.Sedan }, 'old hatchback': { kind: 'car', type: VT.TallHatch }, pickup: { kind: 'car', type: VT.Pickup }, electric: { kind: 'car', type: VT.Electric }, truck: { kind: 'bus', type: VT.BoxTruck }, bus: { kind: 'bus', type: VT.Bus }, supercar: { kind: 'car', sport: true, type: VT.Supercar }, 'sports car': { kind: 'car', sport: true, type: VT.SuperGt } }) as [string, Partial<AudioVehicle>][]) if (want(name)) say(`${name} pulls away`, 13, 14, [5, 20, 60].map((d) => [`${d} m`, hear(14, 13, (f, t) => { const u = Math.max(0, t - 3), sp = Math.min(14, u * 2.8); f.vehicles = [{ x: -12 + (sp < 14 ? 1.4 * u * u : 35 + 14 * (u - 5)), z: -d, y: 0.6, speed: sp, id: 5, kind: 'car', extra: 0, ...v }]; })]));
for (const [kind, hour, far] of [['site', 10, [12, 40, 100]], ['fountain', 15, [4, 15, 40]], ['patio', 19, [3, 12, 22]], ['church', 11.9999, [40, 200, 500]], ['subway', 13, [2, 15, 35]], ['flag', 13, [6, 15, 30]]] as [SpotKind, number, number[]][]) if (want(kind))
  say(kind, hour, kind === 'subway' ? 70 : 24, far.map((d) => { const spot: Spot = { kind, x: d * 0.6, z: -d * 0.8, y: kind === 'church' ? 40 : 1.5, size: 30, seed: 0.2, extra: 0 }; return [`${d} m`, hear(kind === 'subway' ? 70 : 24, hour, (f, t) => { f.spots = [spot]; if (kind === 'flag') f.env.wind = 10; if (kind === 'church') f.env.hour = hour + (Math.max(0, t - 1) * 20) / 3600; })]; }));
for (const [name, surface] of Object.entries({ concrete: 'concrete', asphalt: 'asphalt', stone: 'stone', gravel: 'gravel', grass: 'grass', wood: 'wood', snow: 'snow', metal: 'metal' }) as [string, AudioFrame['surface']][]) if (want(`steps`) || want(name)) say(`steps ${name}`, 13, 8, ([['strolling', 1.1], ['walking', 1.9], ['running', 4.5]] as const).map(([how, v]) => [how, hear(8, 13, (f, t) => { f.surface = surface; f.speed = v; f.running = v > 3; f.dist = v * t; })]));
process.exit(0);
