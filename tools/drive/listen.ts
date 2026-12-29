/**
 * What the visitor's own vehicle sounds like, in figures: bun tools/drive/listen.ts [type] [--wav <folder>]
 * Idle for 3 s, full throttle for 8, cruise at 50 for 4, horn, brake, reverse, and what it runs into (only this: knocks). Loudness of each part (LUFS; the city alone is about -25), the octaves it is made of and the peak; from the seat and from behind.
 */
import type { AtWheel } from '../../src/audio/drive.ts';
import type { AudioFrame } from '../../src/audio/scene.ts';
import { Bike, Car, type Hands, type Under } from '../../src/drive/motion.ts';
import { BIKES, CARS } from '../../src/drive/specs.ts';
import { unhurt } from '../../src/drive/hurt.ts';
import { DIMS, VT } from '../../src/sim/types.ts';
import { studio } from '../audio/listen.ts';
import { loudness, octaves, truePeak } from '../audio/measure.ts';
import { Context } from '../audio/webaudio.ts';
import { Director } from '../../src/app/director.ts';

const RATE = 44100, FPS = 30, G: Under = { grip: 1, drag: 0, front: 0, rear: 0, tilt: 0, rough: 0 }, args = process.argv.slice(2), at = args.indexOf('--wav'), folder = at >= 0 ? args.splice(at, 2)[1] : '', only = args[0] ?? '', S = await studio(), dir = new Director(); dir.clockRate = 0; dir.setSeason(1); dir.setWeather('clear', true); for (let i = 0; i < 600; i++) dir.update(0.1); const e = dir.env; e.hour = 12.5; let bad = 0;
const PARTS: readonly [string, number, (v: number) => Partial<Hands>, boolean][] = [['idle', 3, () => ({}), false], ['launch', 3, () => ({ gas: 1 }), false], ['fast', 5, (v) => ({ gas: v < 27 ? 1 : 0.4 }), false], ['cruise', 4, (v) => ({ gas: v < 13.9 ? 0.45 : 0, brake: v > 15 ? 0.5 : 0 }), false], ['horn', 1.2, (v) => ({ gas: v < 13.9 ? 0.45 : 0 }), true], ['brake', 4, (v) => ({ brake: v > 0.05 ? 0.8 : 0 }), false]];
const wav = (ch: Float32Array[]): Uint8Array => { const n = ch[0]!.length, b = new DataView(new ArrayBuffer(44 + n * 4)), w = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) b.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) b.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, ch[c]![i]!)) * 32767, true); return new Uint8Array(b.buffer); };
/** Its loudest tenth of a second, dB. */ const loudest = (ch: Float32Array[]): number => { let top = 0; const n = RATE / 10; for (let i = 0; i + n <= ch[0]!.length; i += n >> 2) { let s = 0; for (const x of ch) for (let k = 0; k < n; k++) s += x[i + k]! ** 2; top = Math.max(top, s / n / ch.length); } return 10 * Math.log10(top + 1e-12); };
const list: [string, () => Car | Bike][] = [...Object.keys(CARS).map(Number).map((t): [string, () => Car] => [CARS[t]!.name, () => { const d = DIMS[t]!, c = new Car(CARS[t]!, d.length, d.width, d.wheelbase, d.overhang); c.put(0, 0, 0, 0); return c; }]), ...Object.values(BIKES).map((b): [string, () => Bike] => [b.name, () => { const c = new Bike(b); c.put(0, 0, 0, 0); return c; }])];
for (const [name, make] of list) for (const seat of [true, false]) {
  if (only && !name.includes(only)) continue; const m = make(), bike = m instanceof Bike, c = new Context(2, 0, RATE), w = S.make(c as never) as { setVolume(v: number): void; update(dt: number, f: AudioFrame): void }; w.setVolume(0.7); const v = bike ? null : (m as Car).spec.voice, seconds = PARTS.reduce((s, p) => s + p[1], 0);
  const at: AtWheel = { voice: v ? v.loop : name.includes('e') && name.includes('-') ? 'electric' : 'none', rpm: 0, red: bike ? 1 : (m as Car).spec.red, load: 0, pitch: v?.pitch ?? 1, level: v?.level ?? 1, inside: v?.inside ?? 0, kmh: 0, gear: '1', slide: 0, strain: 0, skid: 0, brake: 0, mass: m.mass, rough: 0.06, horn: false, seat, bike, type: bike ? VT.Cyclist : Number(Object.keys(CARS).find((k) => CARS[Number(k)] === (m as Car).spec) ?? 0), gas: 0, shifting: false, limited: false, hurt: unhurt(), knocks: [] };
  const out = c.render(seconds, [], FPS, (k) => {
    let t = k / FPS, p = PARTS[PARTS.length - 1]!; for (const q of PARTS) { if (t < q[1]) { p = q; break; } t -= q[1]; } const h: Hands = { gas: 0, brake: 0, steer: 0, hand: false, soft: false, ...p[2](m.speed) }; for (let i = 0; i < 8; i++) m.step(1 / 240, h, G);
    at.rpm = m instanceof Car ? m.rpm : 0; at.load = m instanceof Car ? m.load : m.effort; at.gas = h.gas; at.shifting = m instanceof Car && m.changing; at.limited = m instanceof Car && m.limited; at.kmh = Math.abs(m.u) * 3.6; at.slide = m.slide; at.strain = m.strain; at.skid = m.skid; at.brake = m.brake; at.horn = p[3]; if (bike && p[3] && t < 1 / FPS) at.knocks.push({ kind: 'bell', hard: 1 }); if (k === 0) at.knocks.push({ kind: 'door', hard: 1 });
    w.update(1 / FPS, { x: 0, z: 0, yaw: 0, speed: bike ? m.speed : 0, mode: 'drive', surface: 'asphalt', env: e, crowd: 0, lake: 0, shore: 1e4, vehicles: [], events: [], y: 1.4, dist: 0, drive: at } as AudioFrame);
  });
  const mix = out[0]!, cut = (a: number, b: number): Float32Array[] => mix.map((x) => x.subarray(Math.round(a * RATE), Math.round(b * RATE))); let t = 0; const l: string[] = []; for (const [what, s] of PARTS) { const part = cut(t + 0.4, t + s), q = loudness(part, RATE).integrated; l.push(`${what} ${q.toFixed(1)}`); t += s; if (!Number.isFinite(q) && what !== 'idle') bad++; }
  const peak = truePeak(mix); if (peak > -0.5) bad++; console.log(`${name.padEnd(18)} ${seat ? 'seat  ' : 'behind'} ${l.join('  ')}   peak ${peak.toFixed(1)} dB   octaves from 63 Hz at the launch: ${octaves(cut(3.3, 6), RATE).map((x) => x.toFixed(0)).join(' ')}`); if (folder) await Bun.write(`${folder}/${name.replace(/\W+/g, '-')}-${seat ? 'seat' : 'behind'}.wav`, wav(mix));
}
// what it sounds like to run into something, one blow at a time: hard, softly, and the same from the seat
if (!only || 'knocks'.includes(only)) for (const kind of ['bump', 'crash', 'clank', 'hollow', 'rattle', 'soft'] as const) {
  const row: string[] = []; for (const [hard, seat] of [[1, false], [0.3, false], [1, true]] as const) {
    const c = new Context(2, 0, RATE), w = S.make(c as never) as { setVolume(v: number): void; update(dt: number, f: AudioFrame): void }; w.setVolume(0.7); const at: AtWheel = { voice: 'electric', rpm: 0, red: 1, load: 0, pitch: 1, level: 1, inside: 0, kmh: 0, gear: '1', slide: 0, strain: 0, skid: 0, brake: 0, mass: 1600, rough: 0, horn: false, seat, bike: false, type: VT.Electric, gas: 0, shifting: false, limited: false, hurt: unhurt(), knocks: [] };
    const out = c.render(5, [], FPS, (k) => { if (k === 3 * FPS || k === 1) at.knocks.push({ kind, hard }); w.update(1 / FPS, { x: 0, z: 0, yaw: 0, speed: 0, mode: 'drive', surface: 'asphalt', env: e, crowd: 0, lake: 0, shore: 1e4, vehicles: [], events: [], y: 1.4, dist: 0, drive: at } as AudioFrame); }), mix = out[0]!, part = mix.map((x) => x.subarray(3 * RATE, Math.round(3.6 * RATE))), peak = truePeak(part); if (peak > -0.5) bad++;
    row.push(`${loudest(part).toFixed(1)} dB, peak ${peak.toFixed(1)}`); if (!row[1] && !seat && folder) await Bun.write(`${folder}/knock-${kind}.wav`, wav(mix.map((x) => x.subarray(Math.round(2.9 * RATE), Math.round(4.6 * RATE))))); if (hard === 1 && !seat) row.push(octaves(part, RATE).map((x) => x.toFixed(0)).join(' '));
  } console.log(`${kind.padEnd(18)} hard ${row[0]}   soft ${row[2]}   from the seat ${row[3]}   octaves from 63 Hz: ${row[1]}`);
}
process.exit(bad ? 1 : 0);
