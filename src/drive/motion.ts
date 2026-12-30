/**
 * How vehicles move. Cars have two axles with tyres that let go when too much is asked of them, forwards and sideways together; weight goes to the front in braking and to the
 * outside in a bend; an engine with a curve, gears that take time to change, and a body on springs. Bicycles are held up by leaning. Nothing in here knows the city: whoever calls
 * `step` says how slippery it is and how high the road lies under each axle.
 *
 * x forwards, y to the left, yaw counter-clockwise from above, as everywhere: heading = (−sin yaw, −cos yaw).
 */
import type { BikeSpec, CarSpec, Sport } from './specs.ts';

const G = 9.81;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Moves `v` towards `to` by at most `by`. */
const near = (v: number, to: number, by: number): number => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));

/** What the driver does: pedals 0..1, steering −1..1 (left is +), handbrake. `soft` = from a stick or a pedal that can be held half way; keys are ramped instead. */
export interface Hands { gas: number; brake: number; steer: number; hand: boolean; soft: boolean }
/** What the road is like: 1 = dry asphalt, about 0.6 wet, 0.3 snow; how much it holds back (grass, snow); height under the front and the rear axle and the slope from left to right. */
export interface Under { grip: number; drag: number; front: number; rear: number; tilt: number; rough: number }

/** Everything about the vehicle that others look at, whatever it is. */
export abstract class Motion {
  x = 0; z = 0; y = 0; yaw = 0; /** m/s forwards, to the left, and radians a second to the left. */ u = 0; v = 0; r = 0;
  /** Way of the wheels in metres, front wheels to the left in radians. */ dist = 0; steer = 0;
  /** Body: slope of the road, nose up; then on its springs, nose up and leaning to the right. */ pitch = 0; rock = 0; roll = 0;
  /** How far the seat has been thrown up, m, and how hard the wheels have just met an edge, m/s: whoever has heard it sets it back. */ heave = 0; thump = 0;
  /** 0..1: tyres that slide, for ears and hands. */ slide = 0; /** m/s², forwards and to the left, as they are felt. */ ax = 0; ay = 0;
  /** For the ears (audio/tyres.ts): the share of its grip that the harder working axle uses, 0..1; how fast its tread is dragged over the road, m/s; how hard the brakes press, 0..1. */ strain = 0; skid = 0; brake = 0;
  /** Brake lamps. */ braking = false;
  get speed(): number { return Math.hypot(this.u, this.v); }
  /** It goes on as fast, forwards, as the one that was here before it did, as far as it can. */ abstract keep(u: number): void;
  protected go(dt: number): void { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x += (-s * this.u - c * this.v) * dt; this.z += (-c * this.u + s * this.v) * dt; this.yaw += this.r * dt; this.dist += this.u * dt; }
  /** Velocity of a point of the body over the ground, for collisions. */
  at(px: number, pz: number): [number, number] { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [-s * this.u - c * this.v + this.r * (pz - this.z), -c * this.u + s * this.v - this.r * (px - this.x)]; }
  /** A knock at (px, pz) that changes the momentum by (ix, iz) kg·m/s. */
  hit(px: number, pz: number, ix: number, iz: number): void {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), m = this.mass; this.u += (-s * ix - c * iz) / m; this.v += (-c * ix + s * iz) / m; this.r += ((pz - this.z) * ix - (px - this.x) * iz) / this.turns;
  }
  /** kg, and kg·m² about the vertical. */ abstract readonly mass: number; abstract readonly turns: number;
  abstract step(dt: number, h: Hands, g: Under): void;
}

export class Car extends Motion {
  readonly mass: number; readonly turns: number; /** Centre of mass to the front and to the rear axle. */ private readonly a: number; private readonly b: number;
  /** 0 = neutral or standing, −1 backwards. */ gear = 1; rpm: number; /** Pedal as the engine feels it, 0..1; while a gear changes there is none. */ load = 0; /** Seconds until the next gear is in. */ private change = 0; get changing(): boolean { return this.change > 0; } /** The limiter holds it at the most that this vehicle does. */ limited = false; private since = 9;
  private gas = 0; private stop = 0; private want = 0; private backwards = false; private wait = 0;
  private yF = 0; private yR = 0; private vF = 0; private vR = 0; /** Share of the grip that each axle needed sideways a moment ago. */ private usedF = 0; private usedR = 0; /** Of a sports car: how far a key has turned the wheel, −1..1, and the slip of the rear tyres a moment ago, rad. */ private key = 0; private stray = 0; /** Seconds for which stability control still keeps out of it, because somebody has pulled the handbrake. */ private pause = 0; private rockV = 0; private rollV = 0; private tilt = 0;
  /** `overhang`: front bumper to front axle, as in DIMS. The middle of the model is the middle of its length. */
  constructor(readonly spec: CarSpec, readonly length: number, readonly wide: number, readonly base: number, overhang: number) {
    super(); this.mass = spec.mass; this.a = base * (1 - spec.front); this.b = base * spec.front; this.turns = (spec.mass * (length * length + wide * wide) * 0.92 * spec.spin) / 12; this.rpm = spec.idle;
    this.axleF = length / 2 - overhang; this.axleR = this.axleF - base; this.cg = this.axleF - this.a;
  }
  /** What is broken about it (app/damage.ts): share of the power that is missing, radians to the left that the front wheels turn by themselves, grip of both axles, what flat tyres take to roll, and how far it leans on them. */ readonly harm = { weak: 0, pull: 0, front: 1, rear: 1, roll: 0, lean: 0 };
  /** Metres in front of the middle of the model: front axle, rear axle, centre of mass. */ readonly axleF: number; readonly axleR: number; readonly cg: number;
  /** Puts it down somewhere, at rest. (x, z) is the middle of the model. */
  put(x: number, z: number, yaw: number, y: number, tint = 0): void { void tint; this.yaw = yaw; this.x = x - Math.sin(yaw) * this.cg; this.z = z - Math.cos(yaw) * this.cg; this.yF = this.yR = this.y = y; this.u = this.v = this.r = this.rock = this.roll = this.pitch = this.vF = this.vR = this.rockV = this.rollV = this.tilt = this.heave = this.key = this.stray = this.pause = 0; }
  keep(u: number): void { const s = this.spec; this.u = clamp(u, 0, s.top / 3.6); while (this.gear > 0 && this.gear < s.gears.length && ((this.u / s.tyre) * s.gears[this.gear - 1]! * 30) / Math.PI > s.peak * 0.5) this.gear++; }
  /** The middle of the model. */ get mx(): number { return this.x + Math.sin(this.yaw) * this.cg; } get mz(): number { return this.z + Math.cos(this.yaw) * this.cg; }
  /** km/h it does with the pedal down to the floor in the gear it is in, for the needle. */ get wheel(): number { return this.want; }

  /** Nm at these revs with the pedal down: from the bottom up to the torque, then what the power allows. */
  private pull(rpm: number): number { const s = this.spec, w = (rpm * Math.PI) / 30, foot = s.low + (1 - s.low) * smooth(0, s.peak * 0.55, rpm); return rpm > s.red ? 0 : Math.min(s.torque * foot, s.power / Math.max(1, w)); }

  step(dt: number, h: Hands, g: Under): void {
    const s = this.spec, m = this.mass, L = this.base, sport = s.sport; let u = this.u; const v0 = Math.abs(u);
    // --- feet. A key is a foot that goes down in a third of a second; backwards is the brake pedal held once the car stands
    const ahead = h.gas, behind = h.brake; if (v0 < 0.35) { if (behind > 0.1 && ahead < 0.1) { this.wait += dt; if (this.wait > (this.backwards ? 0 : 0.22)) this.backwards = true; } else { this.wait = 0; if (ahead > 0.1) this.backwards = false; } } else this.wait = 0;
    const rev = this.backwards && u < 0.4, wantGas = rev ? behind * 0.75 : ahead, wantStop = rev ? ahead : behind, quick = h.soft ? 9 : 3.4;
    this.gas = near(this.gas, wantGas, dt * (wantGas < this.gas ? 8 : quick)); this.stop = near(this.stop, wantStop, wantStop < this.stop ? dt * 9 : dt / Math.max(0.05, s.lag + (h.soft ? 0.02 : 0.11)));
    if (rev && this.gear > 0) { this.gear = -1; this.change = 0; } else if (!rev && this.gear < 0) this.gear = 1; this.braking = this.stop > 0.05 || (h.hand && v0 > 0.5);
    // --- hands. Nobody turns the wheel further than the front tyres can use, and at speed that is not far
    const most = Math.min(s.lock, Math.atan((L * s.grip[0] * g.grip * G * 1.02) / Math.max(4, u * u)) + (sport ? sport.bend * (0.4 + 0.6 * g.grip) : 1.35 / s.bite[0]) * smooth(2, 9, v0)), aim = sport ? this.lead(sport, dt, h, most, u) : clamp(h.steer, -1, 1) * most+ this.harm.pull * smooth(1, 6, v0) * (u < 0 ? -1 : 1), home = Math.abs(aim) < Math.abs(this.steer) || aim * this.steer < 0;
    this.want = near(this.steer, aim, dt * s.hands * (home ? 1.5 : 1) * (h.soft || sport ? 1.6 : 0.4 + 0.6 * Math.min(1, Math.abs(aim - this.steer) / 0.12)) * (1 - 0.35 * smooth(12, 40, v0))); this.steer = this.want;
    // --- engine and gears
    const N = s.gears.length, ratio = this.gear < 0 ? s.back : s.gears[this.gear - 1]!, turning = (v: number, k: number): number => ((Math.abs(v) / s.tyre) * k * 30) / Math.PI; let rpm = turning(u, ratio); this.since += dt;
    if (this.change > 0) this.change -= dt;
    else if (this.gear > 0 && N > 1) {
      const up = s.peak * (0.36 + 0.64 * this.gas) * (this.gas > 0.95 ? 1.02 : 1), low = s.idle * 1.25 + (s.peak * 0.62 - s.idle * 1.25) * this.gas ** 2.2;
      if (this.gear < N && rpm > Math.min(up, s.red * 0.985) && this.since > 0.5 && this.slide < 0.75) { this.gear++; this.change = s.shift; this.since = 0; }
      else if (this.gear > 1 && rpm < low && turning(u, s.gears[this.gear - 2]!) < s.peak * 0.96 && this.since > (this.gas > 0.8 ? 0.25 : 0.7)) { this.gear--; this.change = s.shift * 0.6; this.since = 0; }
    }
    const cut = this.change > 0 ? 0.12 : 1, slip = s.idle ? s.idle + (Math.min(s.peak * 0.42, s.idle * 3.4) - s.idle) * this.gas : 0; // a converter lets the engine run ahead of the wheels when setting off
    rpm = Math.max(rpm, slip); this.rpm += (Math.min(s.red, rpm) - this.rpm) * (1 - Math.exp(-dt * (s.idle ? 11 : 30))); this.load += (this.gas * cut - this.load) * (1 - Math.exp(-dt * 14));
    const dir = this.gear < 0 ? -1 : 1, limit = (dir < 0 ? s.rear : s.top) / 3.6, beyond = v0 - limit, fast = clamp(0.5 - beyond / 0.6, 0, 1); /* the limiter takes the power away gently over the last km/h, and gives it back as gently */ this.limited = fast < 0.9 && this.gas > 0.3; let drive = (dir * this.pull(rpm) * ratio * 0.85 * this.gas * cut * fast * (1 - this.harm.weak)) / s.tyre / (1.03 + (s.idle ? (0.0022 * ratio * ratio * 1500) / m : 0)); // in a low gear much of it goes into spinning up the engine itself
    // --- what holds it back
    const roll = (0.013 + g.drag + this.harm.roll) * m * G, coast = this.gas < 0.05 && v0 > 0.6 ? s.coast * m * (1 - Math.exp(-v0 / 4)) * (1 - this.stop) : 0, drag = v0 * 3.6 > 3 && beyond > 0.3 ? Math.min(1.6, 0.5 + beyond * 0.3) * m : 0, /* (faster than that, because something has pushed it: the engine brakes) */ sign = Math.sign(u) || 0, air = s.drag * u * Math.abs(u); let brake = this.stop * s.brakes * m;
    // --- weight on the axles
    const press = (sport?.wing ?? 0) * u * u, FzF = Math.max(0.08 * m * G, (m * G * this.b - m * this.ax * s.high) / L) + press * (1 - (sport?.aft ?? 0)), FzR = Math.max(0.06 * m * G, m * G + press - FzF), over = 1 - 0.16 * Math.min(1, (Math.abs(this.ay) * s.high) / (this.wide * 0.42 * G)); // a tyre that carries twice as much does not hold twice as much
    const muF = s.grip[0] * g.grip * over * this.harm.front, muR = s.grip[1] * g.grip * over * this.harm.rear, capF = muF * FzF, capR = muR * FzR;
    // --- lengthwise: drive, brakes with their electronics, handbrake
    let driveF = drive * s.drive, driveR = drive * (1 - s.drive); let spin = 0;
    const angle = Math.abs(this.stray), rest = (share: number): number => Math.sqrt(1 - Math.min(1, share) ** 2);
    if (sport) { // of the engine's power the tyres get what they have to spare, and less and less of it the farther the tail comes round
      const f = Math.abs(driveF) / capF, r = Math.abs(driveR) / capR, shut = 1 - 0.9 * smooth(sport.leash * 0.45, sport.leash * 1.15, angle);
      driveF *= Math.min(1, (0.97 * rest(0.95 * this.usedF)) / Math.max(f, 1e-6)); driveR *= Math.min(1, (rest(sport.spare * this.usedR) * shut) / Math.max(r, 1e-6)); spin = clamp(Math.max(f, r) - 1, 0, 1) * (1 - s.traction);
    }
    const hold = (f: number, cap: number): number => { const e = Math.abs(f) - cap; if (e <= 0) return f; spin = Math.max(spin, Math.min(1, e / cap)); return Math.sign(f) * cap * (1 - 0.18 * (1 - s.traction)); }; const spare = (used: number): number => s.traction * Math.sqrt(Math.max(0.06, 1 - 0.94 * used * used)) + (1 - s.traction) * 1.12; if (!sport) { driveF = hold(driveF, capF * spare(this.usedF)); driveR = hold(driveR, capR * spare(this.usedR)); } // the electronics leave the tyres what they need sideways, as far as there are any
    // stability control: how far the tail has come round beyond what is allowed, 0..1 (on a slippery road tyres hold best at less slip). While the handbrake is pulled, and a second longer, whoever drives is meant to slide
    this.pause = h.hand && v0 > 0.2 ? 1 : Math.max(0, this.pause - dt); const esc = !sport && s.esc > 0 && !this.pause, allowed = (s.esc * 3.2 * muR) / s.bite[1], astray = esc ? smooth(allowed, allowed * 1.8, angle) : 0; driveF *= 1 - astray; driveR *= 1 - astray;
    const spun = spin; let brakeF = Math.min(brake * s.bias, capF * 0.96), brakeR = Math.min(brake * (1 - s.bias), capR * 0.93); if (brake * s.bias > capF * 1.02) spin = Math.max(spin, 0.35); const locked = h.hand && v0 > 0.2; if (sport) { brakeF *= rest(0.87 * this.usedF); brakeR *= rest(0.95 * this.usedR); } else if (esc) { brakeF *= rest(0.6 * this.usedF); brakeR *= rest(0.95 * this.usedR) * (1 - astray); } // so do the brakes
    if (locked) { brakeR = capR * 0.92 * (sport ? Math.cos(angle) : 1); driveR = 0; } // (a locked wheel holds against the way it slides: the farther round, the more sideways)
    const stand = v0 < 0.25 && !this.gas; // it stays where it stands
    let FxF = driveF - sign * brakeF, FxR = driveR - sign * brakeR; const FxOther = -sign * (roll + coast + drag) - air;
    // --- sideways: slip angles, and what lengthwise forces leave of the grip
    const U = Math.max(1.5, v0), aF = this.steer * (u < 0 ? -1 : 1) - Math.atan2(this.v + this.a * this.r, U), aR = -Math.atan2(this.v - this.b * this.r, U);
    const tyre = (angle: number, bite: number): number => { const q = angle * bite * 0.62; return Math.sin(1.42 * Math.atan(q)) / 0.995; }, left = (f: number, cap: number): number => Math.sqrt(Math.max(0.04, 1 - Math.min(1, (f / cap) ** 2)));
    this.stray = (sport || s.esc) && u > 0 ? aR * smooth(3, 7, v0) : 0;
    this.usedF = Math.abs(tyre(aF, s.bite[0] * (muF > 0 ? 1 / muF : 1))) * smooth(2, 6, v0); this.usedR = Math.abs(tyre(aR, s.bite[1] * (muR > 0 ? 1 / muR : 1))) * smooth(2, 6, v0);
    let FyF = capF * tyre(aF, s.bite[0] * (muF > 0 ? 1 / muF : 1)) * left(FxF, capF), FyR = capR * tyre(aR, s.bite[1] * (muR > 0 ? 1 / muR : 1)) * (locked ? (sport ? Math.max(0.4, Math.sin(angle)) : 0.34) : left(FxR, capR * (1 + 0.08 * s.calm)));
    const slow = smooth(1.2, 5, v0); FyF *= slow; FyR *= slow; // near walking pace the tyres simply roll: the car goes where its wheels point
    // electronics brake single wheels: a moment against a tail that comes round
    const calm = (sport ? sport.guide : s.calm + 0.5 * astray) * smooth(6, 12, v0) * (locked ? 0.15 : 1), ideal = (u * this.steer) / (L + (0.0028 * u * u * L) / 2.7), room = ((sport ? 0.94 * muF : muR * (1 - 0.6 * astray)) * G) / U, excess = this.r - clamp(ideal, -room, room), moment = -calm * excess * this.turns * 5;
    // --- together
    const cs = Math.cos(this.steer), sn = Math.sin(this.steer), Fx = FxF * cs - FyF * sn + FxR + FxOther, Fy = FyF * cs + FxF * sn + FyR; let ax = Fx / m, ay = Fy / m;
    const rate = (this.a * (FyF * cs + FxF * sn) - this.b * FyR + moment) / this.turns;
    let nu = u + (ax + this.r * this.v) * dt; if (sign && nu * sign < 0 && !drive) nu = 0; if (stand && Math.abs(nu) < 0.3) nu = 0; if (sign && nu * sign < 0 && drive * sign < 0 && brake) nu = 0;
    const rk = (nu * Math.tan(this.steer)) / L, vk = this.b * rk; this.v = (this.v + (ay - this.r * u) * dt) * slow + vk * (1 - slow); this.r = (this.r + rate * dt) * slow + rk * (1 - slow); this.u = nu;
    if (v0 < 0.02 && !nu) this.v = this.r = 0;
    const felt = this.r * this.u; this.ax += ((nu - u) / dt - this.r * this.v - this.ax) * (1 - Math.exp(-dt * 18)); this.ay += ((slow > 0.5 ? ay : felt) - this.ay) * (1 - Math.exp(-dt * 18));
    const drift = smooth(0.1, 0.32, Math.max(Math.abs(aF), Math.abs(aR) * 1.15) * Math.min(1, v0 / 6)); this.slide = clamp(Math.max(drift, spin * smooth(0.3, 2, v0 + Math.abs(drive) / m) * 0.9, locked ? smooth(1, 5, v0) : 0), 0, 1);
    // for the ears alone, nothing above looks at it: a tyre that rolls slips by itself a little, one at its limit is dragged, a locked one all the way
    const work = (fx: number, fy: number, cap: number): number => Math.min(1, Math.hypot(fx, fy) / cap), workF = work(FxF, FyF, capF), workR = work(FxR, FyR, capR), hop = spun * 7 * (1 - 0.75 * s.traction), held = v0 * (0.05 * smooth(0.6, 1, brakeF / capF) + (brake * s.bias > capF * 1.02 ? 0.08 : 0)), drawn = (angle: number, w: number, along: number): number => Math.hypot(Math.sin(angle) * v0 * smooth(0.6, 1, w), along);
    const ear = 1 - Math.exp(-dt * 22); this.strain += (Math.max(workF, workR) - this.strain) * ear; this.skid += (Math.max(drawn(aF, workF, held + hop * s.drive), drawn(aR, workR, locked ? v0 : hop * (1 - s.drive))) - this.skid) * ear; this.brake = this.stop;
    this.go(dt); this.body(dt, g);
  }

  /** Where the hands of somebody in a sports car want the front wheels, rad. */
  private lead(q: Sport, dt: number, h: Hands, most: number, u: number): number {
    const to = clamp(h.steer, -1, 1), fast = smooth(8, 36, Math.abs(u)), back = Math.abs(to) < Math.abs(this.key) || to * this.key < 0; this.key = near(this.key, to, (dt / (q.press[0] + (q.press[1] - q.press[0]) * fast)) * (back ? 3 : 1) * (h.soft ? 2.2 : 1));
    const slide = Math.sign(this.stray) * Math.max(0, Math.abs(this.stray) - q.slip) * q.caster; return clamp(Math.sign(this.key) * Math.abs(this.key) ** (h.soft ? 1.25 : 1.5) * most - slide, -this.spec.lock, this.spec.lock);
  }

  /** The body on its springs, and wheels that follow the road. */
  private body(dt: number, g: Under): void {
    const s = this.spec, w = 2 * Math.PI * s.bounce, d = 2 * s.damp * w;
    // an edge lifts the wheels at once; the body comes after them
    const axle = (y: number, v: number, to: number): [number, number] => { const k = 2 * Math.PI * 4.2, a = (to - y) * k * k - v * 2 * 0.7 * k; v += a * dt; return [y + v * dt, v]; };
    const jump = Math.max(Math.abs(g.front - this.yF), Math.abs(g.rear - this.yR)); if (jump > 0.05) this.thump = Math.max(this.thump, jump * Math.min(12, 2 + this.speed));
    [this.yF, this.vF] = axle(this.yF, this.vF, g.front); [this.yR, this.vR] = axle(this.yR, this.vR, g.rear);
    const q = (0 - this.axleR) / this.base; this.y = this.yR + (this.yF - this.yR) * q; this.pitch = Math.atan2(this.yF - this.yR, this.base); this.tilt += (g.tilt - this.tilt) * (1 - Math.exp(-dt * 14));
    const nose = s.dip * this.ax, side = s.lean * 0.55 * this.ay; // braking (ax < 0) dips the nose, a bend to the left leans it to the right. (The bits of an instance hold 2.6 degrees, so all of them lean about half as far as in life)
    this.rockV += ((nose - this.rock) * w * w - this.rockV * d + g.rough * (Math.random() - 0.5) * 0.9 * Math.min(1, this.speed / 8)) * dt; this.rock = clamp(this.rock + this.rockV * dt, -0.045, 0.045); this.rollV += ((side + this.tilt + this.harm.lean - this.roll) * w * w - this.rollV * d + g.rough * (Math.random() - 0.5) * 0.7 * Math.min(1, this.speed / 8)) * dt; this.roll = clamp(this.roll + this.rollV * dt, -0.045, 0.045);
    const lift = (this.vF + this.vR) / 2; this.heave += (lift * 0.035 - this.heave) * (1 - Math.exp(-dt * 16));
  }
}

/** As fast as that everybody rides, m/s. */ const EASY = 7;
export class Bike extends Motion {
  readonly mass: number; readonly turns: number; gear = 1; /** Turns of the pedals a second. */ cadence = 0; /** 0..1, how hard the legs work. */ effort = 0; /** What is left for a sprint, 0..1. */ breath = 1; /** Leaning to the right, rad; the way the wheels have gone while the pedals turned. */ private lean = 0; private leanV = 0; private yF = 0; private yR = 0; private shake = 0; private wobble = 0;
  constructor(readonly spec: BikeSpec, readonly base = 1.05) { super(); this.mass = spec.mass; this.turns = spec.mass * 0.4; }
  put(x: number, z: number, yaw: number, y: number): void { this.x = x; this.z = z; this.yaw = yaw; this.y = this.yF = this.yR = y; this.u = this.v = this.r = this.lean = this.leanV = this.roll = this.pitch = this.heave = 0; }
  keep(u: number): void { this.u = clamp(u, 0, EASY); }
  step(dt: number, h: Hands, g: Under): void {
    const s = this.spec, m = this.mass, u = this.u, back = u < 0.3 && h.brake > 0.1 && !h.gas, N = s.gears.length;
    // legs: a force at low speed, a power beyond; a sprint uses up breath that comes back by itself. More than half of the pedal is a sprint
    const sprint = h.gas > 0.75 && this.breath > 0.05 ? smooth(0.05, 0.3, this.breath) : 0; this.breath = clamp(this.breath + dt * (sprint ? -0.085 * sprint : 0.05), 0, 1); const watts = h.gas ? (s.legs * Math.min(1, h.gas / 0.75) + (s.sprint - s.legs) * sprint) : 0;
    this.effort += ((h.gas ? watts / s.sprint : 0) - this.effort) * (1 - Math.exp(-dt * 4)); if (this.gear < N && u / s.gears[this.gear - 1]! > 1.45) this.gear++; else if (this.gear > 1 && u / s.gears[this.gear - 1]! < 0.95) this.gear--; this.cadence = h.gas ? u / s.gears[this.gear - 1]! : 0;
    // a foot pushes harder on the way down than at the top: the bike goes in small surges
    const push = Math.min(s.push, watts / Math.max(0.6, u)) * (1 + 0.3 * Math.sin(this.dist * ((4 * Math.PI) / s.gears[this.gear - 1]!))), help = s.motor && h.gas ? Math.min(s.push * 0.9, s.motor / Math.max(1, u)) * smooth(s.until + 0.4, s.until - 0.8, u) : 0;
    const stop = Math.min(s.brakes, 7 * g.grip) * (h.hand ? 1 : h.brake), hold = m * (G * (s.roll + g.drag * 1.4)) + s.drag * u * Math.abs(u); this.braking = stop > 0.2 && u > 0.2;
    let a = (push + help - Math.sign(u) * hold) / m - (u > 0 ? stop : 0); if (back) a = u > -0.9 ? -0.8 : 0; let nu = u + a * dt; if (u > 0 && nu < 0 && !back) nu = 0; if (u < 0 && !back) nu = Math.min(0, u + 2 * dt); this.u = nu;
    // steering is leaning: the lean asked for, no more than the tyres hold, and the bend that belongs to it
    const most = Math.min(s.lean, Math.atan(0.72 * g.grip)), quick = s.tip * (1 - 0.35 * smooth(6, 14, u)), v = Math.max(0.6, Math.abs(nu)), tight = Math.atan((v * v * Math.tan(0.62)) / (this.base * G)), aim = -clamp(h.steer, -1, 1) * Math.min(most, tight);
    this.leanV += ((aim - this.lean) * quick * quick * 2.2 - this.leanV * quick * 2.4) * dt; this.lean += this.leanV * dt; const bend = -Math.tan(this.lean) * G / (v * v); this.r = clamp(bend * nu, -1.9, 1.9);
    // hardly moving, one keeps upright with the handlebar
    this.wobble += dt; const slow = 1 - smooth(1.2, 3.4, Math.abs(nu)), w = nu > 0.25 ? slow * 0.05 * Math.sin(this.wobble * 5.1) * Math.sin(this.wobble * 1.7) : 0; this.steer += (clamp(Math.atan((this.r * this.base) / v), -0.75, 0.75) + w - this.steer) * (1 - Math.exp(-dt * 14)); if (Math.abs(nu) < 0.05) this.r = 0;
    this.v = 0; this.ax += (a - this.ax) * (1 - Math.exp(-dt * 12)); this.ay = this.r * nu; this.brake = u > 0.2 ? stop / s.brakes : 0; this.slide = stop > 5.5 * g.grip && nu > 2 ? 0.5 : Math.abs(this.ay) > 6.4 * g.grip ? 0.6 : 0; this.roll = this.lean + w * 0.5;
    this.go(dt);
    const jump = Math.max(Math.abs(g.front - this.yF), Math.abs(g.rear - this.yR)); if (jump > 0.04) { this.thump = Math.max(this.thump, jump * Math.min(10, 2 + nu)); this.shake += jump * 1.6 * s.harsh; } const k = 1 - Math.exp(-dt * 24); this.yF += (g.front - this.yF) * k; this.yR += (g.rear - this.yR) * k; this.y = (this.yF + this.yR) / 2; this.pitch = Math.atan2(this.yF - this.yR, this.base); this.rock = 0;
    this.shake *= Math.exp(-dt * 7); this.heave += ((g.rough * s.harsh * 0.006 * Math.min(1, nu / 5) + this.shake * 0.05) * (Math.random() * 2 - 1) - this.heave) * (1 - Math.exp(-dt * 34));
  }
}
