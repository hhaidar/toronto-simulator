/**
 * How cars handle, in figures, without the city: bun tools/drive/handling.ts [types = 25,26,0,2,4] [dry,rain,snow] [--save <file>] [--against <file>]
 * Somebody who drives with keys, with a stick or not at all goes through the same manoeuvres with every car: standing start, emergency stop, a sudden turn of the wheel, taps on a key, slalom, double
 * lane change, full power out of a corner, lifting off and braking in a bend, handbrake and catching the slide, and running straight at 180. `--save` keeps the figures, `--against` prints them next to
 * those of before. Ends with 1 if a sports car spins where none may; the others only get a mark (!).
 */
import { Car, type Hands, type Under } from '../../src/drive/motion.ts';
import { CARS } from '../../src/drive/specs.ts';
import { DIMS } from '../../src/sim/types.ts';

const args = process.argv.slice(2), option = (name: string): string => { const i = args.indexOf(name); return i < 0 ? '' : args.splice(i, 2)[1]!; }, save = option('--save'), against = option('--against');
const types = (args[0] ?? '25,26,0,2,4').split(',').map(Number), grounds = (args[1] ?? 'dry,rain,snow').split(',');
const DT = 1 / 240, G = 9.81, DEG = 180 / Math.PI, OFF: Hands = { gas: 0, brake: 0, steer: 0, hand: false, soft: false };
/** As driving.ts makes them out of the weather. */ const GROUND: Record<string, Under> = Object.fromEntries(([['dry', 1, 0], ['rain', 0.66, 0], ['snow', 0.42, 0.02]] as const).map(([k, grip, drag]) => [k, { grip, drag, front: 0, rear: 0, tilt: 0, rough: 0 }]));
/** Seconds that people look ahead of the car. */ const LEAD = 0.4;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** One car on an endless plain: x to the right, `way` metres ahead, both of its centre of mass. */
class Test {
  readonly car: Car; t = 0; /** Greatest angle between where it points and where it goes, degrees. */ most = 0; private thumb = 0; private key = 0; private late: number[] = [];
  constructor(readonly type: number, readonly g: Under, kmh: number) { const d = DIMS[type]!; this.car = new Car(CARS[type]!, d.length, d.width, d.wheelbase, d.overhang); this.car.put(0, 0, 0, 0); this.car.u = kmh / 3.6; const n = CARS[type]!.gears.length; this.car.gear = kmh < 5 ? 1 : Math.min(n, 2); this.run(0, {}); for (let i = 1; i < n; i++) if (kmh > (CARS[type]!.top * i) / n * 0.62) this.car.gear = Math.min(n, i + 1); }
  get angle(): number { return this.car.speed > 1 ? Math.atan2(this.car.v, this.car.u) * DEG : 0; } get right(): number { return this.car.x; } get way(): number { return -this.car.z; } get kmh(): number { return this.car.speed * 3.6; } /** Turned to the left, degrees. */ get turned(): number { return this.car.yaw * DEG; }
  get g_(): number { return (this.car.r * this.car.u) / G; }
  step(h: Partial<Hands>): void { this.car.step(DT, { ...OFF, ...h }, this.g); this.t += DT; if (this.car.speed > 5) this.most = Math.max(this.most, Math.abs(this.angle)); }
  run(s: number, h: Partial<Hands> | (() => Partial<Hands>), until?: () => boolean): number { const t = this.t; while (this.t - t < s - 1e-9) { this.step(typeof h === 'function' ? h() : h); if (until?.()) break; } return this.t - t; }
  /** A foot that holds a speed. */ hold(kmh: number): number { return clamp(0.12 + (kmh - this.car.u * 3.6) * 0.12, 0, 1); }
  /** Follows a path (metres to the right by metres ahead) as people do: looks a moment ahead, knows which way to point there, and acts `late` seconds after that. A thumb takes its time; a key is down as long as the car will not point that way once it has stopped turning. */
  follow(path: (way: number) => number, soft: boolean, late = 0.1): Partial<Hands> {
    const c = this.car, u = Math.max(4, c.u), at = this.way + u * LEAD, dir = Math.atan2(c.v, u) + c.yaw, slope = (path(at + 1) - path(at - 1)) / 2, miss = path(at) - this.right + u * LEAD * Math.sin(dir), off = slope + (miss * 2) / u + dir, limit = (CARS[this.type]!.grip[0] * this.g.grip * G) / u; // (off: so far it has to turn to the right)
    this.late.push(soft ? clamp((-off * 3.4 - c.r * 0.3) / limit, -1.5, 1.5) : -off - c.r * 0.12); const e = this.late.length > late / DT ? this.late.shift()! : 0;
    if (soft) { this.thumb += clamp(clamp(e, -1, 1) - this.thumb, -7 * DT, 7 * DT); return { steer: this.thumb, soft }; } this.key = Math.abs(e) > 0.02 ? Math.sign(e) : Math.abs(e) < 0.007 || e * this.key < 0 ? 0 : this.key; return { steer: this.key };
  }
  /** Turns into a slide to end it, with keys, two tenths of a second late. */
  catch(): Partial<Hands> { const c = this.car, a = Math.atan2(c.v, Math.max(1, c.u)); this.late.push(a - c.r * 0.12); const e = this.late.length > 48 ? this.late.shift()! : 0; return { steer: Math.abs(e) > 0.09 ? Math.sign(e) : 0 }; }
}

const MEASURES: [string, (q: (kmh: number) => Test, dry: boolean) => Record<string, number>][] = [
  ['start', (q) => { const a = q(0), t = a.run(60, { gas: 1 }, () => a.kmh > 100), b = q(0); b.run(1, { gas: 1 }); b.run(0.15, { gas: 1, steer: 1 }); b.run(4, { gas: 1 }); return { '0-100 s': t, 'full power and a tap, angle': b.most, 'full power and a tap, turned': Math.abs(b.turned) }; }],
  ['stop', (q) => {
    const s = q(100), z = s.way; s.run(30, { brake: 1 }, () => s.car.u < 0.02); const a = q(100); a.car.r = 0.08; a.run(30, { brake: 1 }, () => a.car.u < 0.02); const b = q(100); b.run(30, { brake: 1, steer: 1 }, () => b.car.u < 0.02); // the second one is steered round something meanwhile
    const c = q(90); c.run(0.7, { gas: 1, steer: 1 }); c.run(3.2, { brake: 1, steer: 1 }, () => c.car.u < 4); c.run(1.2, {}); const d = Math.abs(c.angle);
    return { '100-0 m': s.way - z, 'stop, turned': Math.abs(a.turned), 'stop and steer, m aside': Math.abs(b.right), 'stop and steer, angle': b.most, 'turned in at 90, then braked, angle': c.most, 'and 1.2 s after letting go': d }; }],
  ['bend', (q) => { const out: Record<string, number> = {}; for (const v of [60, 110]) { const a = q(v); let best = 0, at = 0; a.run(9, () => ({ gas: a.hold(v), steer: Math.min(1, a.t / 7), soft: true }), () => { const g = a.car.ay / G; if (a.t > 1 && a.most < 12 && g > best) { best = g; at = Math.abs(a.angle); } return false; }); out[`g at ${v}`] = best; if (v > 100) out['its angle'] = at; } return out; }],
  ['step', (q) => {
    const out: Record<string, number> = {}; for (const v of [50, 80, 120]) {
      const a = q(v), r: number[] = []; a.run(2.4, () => ({ gas: a.hold(v), steer: 1 }), () => { r.push(a.car.r); return false; }); const end = r.slice(-96).reduce((s, x) => s + x, 0) / 96, first = r.findIndex((x) => x > end * 0.9), most = Math.max(...r); let still = r.length; while (still > 0 && Math.abs(r[still - 1]! / end - 1) < 0.07) still--;
      const g = a.g_, beta = a.most; let back = 0, under = 0; const t = a.t; a.run(2.5, () => ({ gas: a.hold(v) }), () => { if (Math.abs(a.car.r) > end * 0.07) back = a.t - t; under = Math.max(under, -a.car.r / end); return false; });
      out[`${v}: to 90 % s`] = first * DT; out[`${v}: settled s`] = still * DT; out[`${v}: over %`] = (most / end - 1) * 100; out[`${v}: g`] = g; out[`${v}: angle`] = beta; out[`${v}: let go, straight s`] = back; out[`${v}: let go, over %`] = under * 100;
    } return out; }],
  ['tap', (q) => {
    const out: Record<string, number> = {}; for (const v of [50, 120, 180]) { const a = q(v); let g = 0; a.run(0.1, { gas: 0.3, steer: 1 }); a.run(1.4, () => ({ gas: a.hold(v) }), () => { g = Math.max(g, Math.abs(a.g_)); return false; }); out[`tap at ${v}, g`] = g; out[`tap at ${v}, turned`] = a.turned; if (v > 100) out[`tap at ${v}, m aside in 1.5 s`] = Math.abs(a.right); }
    const b = q(120); let g = 0; b.run(4, () => ({ gas: b.hold(120), steer: Math.floor(b.t / 0.12) % 2 ? 0 : Math.floor(b.t / 0.24) % 2 ? -1 : 1 }), () => { g = Math.max(g, Math.abs(b.g_)); return false; }); out['tapping left and right at 120, g'] = g; out['tapping, angle'] = b.most; return out; }],
  ['slalom', (q) => {
    // posts every 30 m, the car a good metre to their sides; and the greatest speed at which that works
    const path = (s: number): number => 1.3 * Math.sin((Math.PI * (s - 45)) / 30) * clamp((s - 25) / 20, 0, 1), go = (v: number, soft: boolean): [number, number] => { const a = q(v); let miss = 0; a.run(14, () => ({ gas: a.hold(v), ...a.follow(path, soft) }), () => { if (a.way > 40) miss = Math.max(miss, Math.abs(a.right - path(a.way))); return a.way > 260 || a.most > 60; }); return [miss, a.most]; };
    const out: Record<string, number> = {}; for (const soft of [false, true]) { const [m, b] = go(80, soft), how = soft ? 'stick' : 'keys'; out[`slalom at 80, ${how}, m off`] = m; out[`slalom at 80, ${how}, angle`] = b; let top = 0; for (let v = 50; v <= 150; v += 2.5) { const [n, c] = go(v, soft); if (n < 1.1 && c < 20) top = v; else break; } out[`slalom, ${how}, km/h`] = top; } return out; }],
  ['lanes', (q) => {
    const S = (t: number): number => { const k = clamp(t, 0, 1); return (1 - Math.cos(Math.PI * k)) / 2; }, path = (s: number): number => -3 * (S((s - 30) / 30) - S((s - 85) / 28)), out: Record<string, number> = {};
    for (const soft of [false, true]) { const a = q(80); let miss = 0; a.run(12, () => ({ gas: a.hold(80), ...a.follow(path, soft) }), () => { miss = Math.max(miss, Math.abs(a.right - path(a.way))); return a.way > 210 || a.most > 60; }); out[`two lanes at 80, ${soft ? 'stick' : 'keys'}, m off`] = miss; out[`two lanes at 80, ${soft ? 'stick' : 'keys'}, angle`] = a.most; } return out; }],
  ['power', (q, dry) => {
    // a corner of 15 m at what it holds, then the pedal to the floor: with the key still down, and while the wheel comes back within a second
    const v = Math.sqrt((dry ? 0.8 : 0.72) * CARS[q(0).type]!.grip[0] * q(0).g.grip * G * 15) * 3.6, enter = (): [Test, number] => { const a = q(v); let s = 0.3; a.run(2.5, () => { s = clamp(s + (1 / 15 - a.car.r / a.car.u) * 6 * DT * 6, 0, 1); return { gas: a.hold(v), steer: s, soft: true }; }); a.most = 0; return [a, s]; };
    const [a] = enter(), y = a.turned; let rise = 0, t5 = 0; a.run(2.5, { gas: 1, steer: 1 }, () => { if (!t5 && a.most > 6) t5 = a.t; if (t5 && !rise && a.most > 25) rise = a.t - t5; return a.most > 90; }); const turned = Math.abs(a.turned - y), most = a.most;
    const [b, s] = enter(), t = b.t; b.run(8, () => ({ gas: 1, steer: s * Math.max(0, 1 - (b.t - t)), soft: true }), () => b.kmh > 80 || b.most > 90); return { 'full power, key held, angle': most, 'from 6 to 25 degrees, s': rise, 'full power, key held, turned': turned, 'full power, opening, angle': b.most, 'to 80 km/h, s': b.t - t }; }],
  ['lift', (q) => {
    const out: Record<string, number> = {}; for (const [name, h] of [['lifting off', {}], ['braking', { brake: 1 }]] as const) { const v = 90, a = q(v); let s = 0.2; const want = (0.8 * CARS[a.type]!.grip[0] * a.g.grip * G) / (v / 3.6); a.run(3, () => { s = clamp(s + (want - a.car.r) * 2.5 * DT, 0, 1); return { gas: a.hold(v), steer: s, soft: true }; }); a.most = 0; const r = a.car.r; let more = 0; a.run(1.8, () => ({ ...h, steer: s, soft: true }), () => { more = Math.max(more, a.car.r / r); return a.car.u < 4; }); out[`${name} in a bend at 90, angle`] = a.most; out[`${name}, yaw rate x`] = more; a.run(1.5, {}); out[`${name}, 1.5 s after letting go`] = Math.abs(a.angle); } return out; }],
  ['handbrake', (q) => {
    const pull = (sec: number): [number, number, boolean] => { const a = q(60); a.run(0.25, { steer: 1 }); a.run(sec, { steer: 1, hand: true }); const t = a.t; let ok = 0; a.run(4, () => ({ gas: 0.35, ...a.catch() }), () => { if (Math.abs(a.angle) > 5 || Math.abs(a.car.r) > 0.2 || a.car.u < 1) ok = a.t - t; return a.most > 120; }); return [a.most, ok, ok < 3.5 && a.most < 90]; };
    const at = (sec: number): number => { const a = q(60); a.run(0.25, { steer: 1 }); a.run(sec, { steer: 1, hand: true }); return a.most; }; let last = 0; for (let s = 0.1; s < 2; s += 0.05) if (pull(s)[2]) last = s; else break;
    const [most, ok] = pull(0.5); return { 'handbrake 0.3 s, angle': at(0.3), 'handbrake 0.6 s, angle': at(0.6), 'handbrake 0.9 s, angle': at(0.9), 'pulled 0.5 s and caught, most': most, 'caught after s': ok, 'longest pull that can be caught s': last }; }],
  ['straight', (q) => {
    if (CARS[q(0).type]!.top < 170) return {} as Record<string, number>; const a = q(170), v = Math.min(180, CARS[a.type]!.top - 4), b = q(v); b.car.r = 0.06; b.car.v = 0.5; b.run(3, () => ({ gas: b.hold(v) })); // a gust, hands off
    const out: Record<string, number> = { 'gust at 180, turned after 3 s': Math.abs(b.turned), 'm aside': Math.abs(b.right) }; // and somebody slow with keys who wants to stay exactly in the middle: does that build up?
    for (const k of [80, 120, v]) { const c = q(k); let off = 0, sum = 0, n = 0; c.car.r = 0.06; c.car.v = 0.5; c.run(10, () => ({ gas: c.hold(k), ...c.follow(() => 0, false, 0.125) }), () => { if (c.t > 2) { off = Math.max(off, Math.abs(c.right)); sum += c.g_ ** 2; n++; } return c.most > 90; }); const at = k === v ? 180 : k; out[`weaving at ${at}, m`] = off; out[`weaving at ${at}, g`] = Math.sqrt(sum / n); } return out; }],
];

const figures: Record<string, number> = {}, old = against ? ((await Bun.file(against).json()) as Record<string, number>) : null; let bad = 0; const f = (v: number | undefined): string => (v === undefined ? '-' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)); const t0 = performance.now();
for (const g of grounds) {
  const rows = new Map<string, string[]>(); types.forEach((type, k) => { for (const [, measure] of MEASURES) for (const [name, v] of Object.entries(measure((kmh) => new Test(type, GROUND[g]!, kmh), g === 'dry'))) { const id = `${CARS[type]!.name}/${g}/${name}`; figures[id] = Math.round(v * 1000) / 1000; let r = rows.get(name); if (!r) rows.set(name, (r = [])); while (r.length < k) r.push('-'); r.push((old ? `${f(old[id])} > ` : '') + f(v)); if (!Number.isFinite(v) || (/slalom at 80, .*angle|two lanes.*angle|stop, turned|lifting off in/.test(name) && v > 45)) { if (CARS[type]!.sport || !Number.isFinite(v)) bad++; r[k] += ' !'; } } });
  const w = old ? 19 : 14; console.log(`\n${g.toUpperCase().padEnd(38)}${types.map((t) => CARS[t]!.name.padStart(w)).join('')}`); for (const [name, r] of rows) console.log(name.padEnd(38) + r.map((x) => x.padStart(w)).join(''));
}
if (save) await Bun.write(save, JSON.stringify(figures)); console.log(`\n${bad ? `${bad} figures (!) that no sports car may have` : 'no sports car spins where none may'}, ${((performance.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
