/**
 * The lifts of the CN Tower without a picture: bun tools/sim/tower.ts
 *   ride     call a cabin, walk in, ride up, get out, down again; the height never jumps, speed, push and jerk stay soft, nobody comes through a wall or a closed door
 *   doors    turn back while they close; walk into the other cabin that rests at the floor
 *   skip     the ride is cut short, and the cabin still comes to a stop where it should
 *   leaving  somebody starts to fly in the middle of the ride: the cabin goes to the end of the shaft and back into the timetable, without a jump
 */
import { AXIS, CABS, DECK, FRONT, GAIN, HIGH, JERK, lifted, AHEAD, PAVE, RIDE, SPEED, toRT, toXZ, WALL_FOOT, BACK, HALF } from '../../src/shared/cn-deck.ts';
import { Tower } from '../../src/app/tower.ts';

let bad = 0; const ok = (what: string, good: boolean, more = ''): void => { if (!good) bad++; console.log(good ? 'ok  ' : 'BAD ', what, more); };
const floats = new Float32Array(16 * 400), obj = { floats, uints: new Uint32Array(floats.buffer), n: 0, m: 0, held: new Map<number, unknown>(), addModel() { return this.m++; }, late() { return this.m++; }, reserve(k: number) { const a = this.n; this.n += k; return a; }, setDynamic() {}, fill() {}, lift(_m: number, k: number, at: unknown) { this.held.set(k, at); }, poke() {} };
const city = { free: (x: number, z: number): [number, number] => [x, z], ground: () => PAVE, floor: () => PAVE, ledge: () => null, roof: () => Infinity, mover: () => undefined, on: null, raised: false, move: (x: number, z: number, dx: number, dz: number): [number, number] => { const p = toRT(x + dx, z + dz); return p[0] < WALL_FOOT + 0.32 && Math.abs(p[1]) < 6 ? toXZ(WALL_FOOT + 0.32, p[1]) : [x + dx, z + dz]; } };
const planes = new Float32Array(24); for (let i = 0; i < 6; i++) planes[i * 4 + 3] = 1e6; // everything is in the picture
const DT = 1 / 60;
class Run {
  readonly t = new Tower(obj as never, 1, city as never); time: number; readonly p = { x: 0, z: 0, y: PAVE, yaw: 0, pitch: 0, mode: 'walk', still: false, tremble: 0, teleport: (x: number, z: number): void => { this.p.x = x; this.p.z = z; } };
  last = [NaN, NaN]; v = [0, 0]; most = { v: 0, a: 0, jump: 0 }; said: string[] = []; cut = 0;
  constructor(time: number, R = 14, T = 0) { this.time = time; [this.p.x, this.p.z] = toXZ(R, T); this.t.cut = () => { this.cut = 3; }; }
  get cars() { return (this.t as unknown as { cars: { y: number; open: number; at: string | null; held: boolean }[] }).cars; }
  get state() { return (this.t as unknown as { state: { cab: number; open: number; at: string | null; y: number } }).state; }
  step(n = 1, to?: [number, number]): void {
    for (let i = 0; i < n; i++) {
      if (to) { const [R, T] = toRT(this.p.x, this.p.z), dR = to[0] - R, dT = to[1] - T, d = Math.hypot(dR, dT), s = Math.min(d, 1.5 * DT); if (d > 1e-3) { const a = toXZ((dR / d) * s, (dT / d) * s); [this.p.x, this.p.z] = this.t.move(this.p.x, this.p.z, a[0] - AXIS.x, a[1] - AXIS.z, 0.3); } }
      this.p.y = this.t.floor(this.p.x, this.p.z, this.p.y, 0.5); this.time += DT; this.t.update(DT, this.time, this.p as never, { x: this.p.x, y: this.p.y + 1.7, z: this.p.z }, false, planes); const h = this.t.heard({ x: this.p.x, y: this.p.y, z: this.p.z }); for (const e of h?.events ?? []) this.said.push(e.kind);
      this.cars.forEach((c, k) => { const was = this.last[k]!, v = Number.isNaN(was) ? this.v[k]! : (c.y - was) / DT, a = (v - this.v[k]!) / DT; if (!Number.isNaN(was) && this.cut < 1) { this.most.jump = Math.max(this.most.jump, Math.abs(c.y - was)); this.most.v = Math.max(this.most.v, Math.abs(v)); this.most.a = Math.max(this.most.a, Math.abs(a)); } this.last[k] = c.y; this.v[k] = v; if (Number.isNaN(was)) this.cut = 2; });
      if (this.cut) this.cut--; const [R, T] = toRT(this.p.x, this.p.z), m = CABS[this.state.cab]!; if (this.t.zone === 'cab' && (R < BACK || Math.abs(T - m) > HALF)) { ok('inside the cabin', false, `${R.toFixed(2)} ${T.toFixed(2)}`); break; }
    }
  }
  until(what: string, f: () => boolean, most: number, to?: [number, number]): number { let s = 0; while (!f() && s < most) { this.step(1, to); s += DT; } ok(what, f(), `${s.toFixed(1)} s`); return s; }
}
for (const start of [100, 160, 40000]) {
  const r = new Run(start); r.until('a cabin comes and opens', () => r.state.open > 0.99 && r.state.at === 'foot', 70); const cab = r.state.cab;
  r.until('walks in', () => r.t.zone === 'cab', 12, [6.3, CABS[cab]! + 0.1]); r.step(60, [6.3, CABS[cab]! + 0.1]); const t0 = r.until('it starts', () => r.cars[cab]!.y > 0.01, 9), s = r.until('up there', () => r.cars[cab]!.y === HIGH, 70); ok('58 seconds', Math.abs(s - RIDE) < 1.2, s.toFixed(1)); void t0;
  r.until('the doors open', () => r.state.open > 0.99 && r.state.at === 'top', 4); r.until('gets out', () => r.t.zone === 'top', 9, [9.6, CABS[cab]!]); ok('on the floor of the deck', Math.abs(r.p.y - DECK) < 1e-6); r.step(60 * 14, [18, 0]); const guests = (r.t as unknown as { guests: { walkers: { x: number; z: number }[] } }).guests.walkers; ok('the others got out', guests.length > 0 && guests.every((w) => Math.hypot(w.x - AXIS.x, w.z - AXIS.z) > 9), String(guests.length));
  ok('soft', r.most.v < SPEED + 0.01 && r.most.a < GAIN + 11 && r.most.jump < SPEED * DT + 0.01, JSON.stringify(r.most)); r.until('back into the lift', () => r.t.zone === 'cab', 25, [6.2, CABS[r.state.cab]!]); r.until('down', () => r.state.at === 'foot' && r.state.open > 0.99, 75, [6.2, CABS[r.state.cab]!]); r.until('out in the street', () => r.t.zone === 'foot', 9, [9, CABS[r.state.cab]!]); r.step(60 * 30, [40, 0]); console.log('    heard:', r.said.join(' '));
}
{ // back out while the doors close
  const r = new Run(30); r.until('open', () => r.state.open > 0.99, 70); const m = CABS[r.state.cab]!; r.until('in', () => r.t.zone === 'cab', 12, [6.2, m]); r.until('they close', () => r.state.open < 0.8 && r.state.open > 0.6, 6, [6.2, m]); r.until('out again', () => r.t.zone === 'foot', 9, [9, m]); ok('it has not gone', r.cars[r.state.cab]!.y === 0);
  r.step(60 * 4, [14, 0]); r.until('in once more', () => r.t.zone === 'cab', 30, [6.2, CABS[r.state.cab]!]); r.until('doors shut', () => r.state.open === 0, 8, [6.2, CABS[r.state.cab]!]); r.step(30, [9, CABS[r.state.cab]!]); ok('no way through closed doors', r.t.zone === 'cab' && toRT(r.p.x, r.p.z)[0] < FRONT); }
{ // the ride cut short, and then somebody flies off in the middle of one
  const r = new Run(50); r.until('open', () => r.state.open > 0.99, 70); r.step(60, [12, 0]); r.t.deed!(); r.step(60 * 4); r.t.deed!(); const s = r.until('skipped', () => r.t.zone === 'cab' && r.state.at === 'top' && r.state.open > 0.99, 9); ok('soon there', s < 6); r.t.arrive(null); [r.p.x, r.p.z] = toXZ(12, 0); r.last = [NaN, NaN]; r.cut = 3; r.step(60 * 3); r.until('another comes', () => r.state.open > 0.99 && r.state.at === 'foot', 70); r.t.deed!(); r.step(60 * 20); const c = r.cars[r.state.cab]!, y0 = c.y; ok('on the way', y0 > 60 && y0 < 200, y0.toFixed(0)); r.most = { v: 0, a: 0, jump: 0 }; r.p.mode = 'fly'; r.until('back on the timetable', () => !c.held, 230); r.step(600); ok('without a jump', r.most.jump < SPEED * DT + 0.03 && r.most.a < 15, JSON.stringify(r.most)); ok('where the picture has it', r.cars.every((q, i) => Math.abs(q.y - lifted(HIGH, AHEAD[i]!, r.time)) < 0.2)); }
{ // the other cabin
  const r = new Run(0); let n = 0; for (; n < 60 * 240; n++) { r.step(1); if (r.cars.filter((c) => c.at === 'foot' && c.open > 0.99).length === 2) break; } ok('both at the foot, both open', n < 60 * 240, `${(n / 60).toFixed(0)} s`); const other = 1 - r.state.cab; r.step(60 * 6, [8.3, CABS[other]!]); r.until('into the other one', () => r.t.zone === 'cab' && r.state.cab === other, 8, [6.2, CABS[other]!]); r.until('it goes', () => r.cars[other]!.y > 1, 12, [6.2, CABS[other]!]); }
console.log(bad ? `${bad} bad` : 'all good'); process.exit(bad ? 1 : 0);
