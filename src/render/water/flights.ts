/**
 * Air traffic of the island airport. Every aircraft flies one long loop: down the approach over the harbour, along the runway,
 * to its stand, back out, and away over the lake. Where it is follows from the clock alone.
 */
import * as pc from 'playcanvas';

/** x, z, height above the ground, speed (m/s), pitch (degrees). */
type Node = readonly [number, number, number, number, number];
export interface Pose { x: number; y: number; z: number; heading: number; pitch: number; bank: number; /** wheels out, propellers turning */ gear: boolean; spin: boolean; airborne: boolean }

const STEP = 5;
/** A path with rounded corners, known at even distances, with the time each point is passed. */
class Track {
  private readonly p: number[][] = []; private readonly t: number[] = [0];
  constructor(all: readonly Node[], round: number, private readonly backwards = false) {
    const nodes = all.filter((q, i) => !i || Math.hypot(q[0] - all[i - 1]![0], q[1] - all[i - 1]![1]) > 1); // a corner needs two different neighbours
    const fine: number[][] = [], lerp = (a: readonly number[], b: readonly number[], f: number) => a.map((v, i) => v + (b[i]! - v) * f), far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
    nodes.forEach((q, i) => {
      if (i === 0 || i === nodes.length - 1) { fine.push([...q]); return; } const a = nodes[i - 1]!, b = nodes[i + 1]!, la = far(a, q), lb = far(q, b), r = Math.min(round * (q[2] > 40 ? 28 : 1), la * 0.49, lb * 0.49), u = lerp(q, a, r / la), w = lerp(q, b, r / lb);
      for (let k = 0; k <= 12; k++) { const f = k / 12; fine.push(lerp(lerp(u, q, f), lerp(q, w, f), f)); }
    });
    let left = 0; this.p.push(fine[0]!); for (let i = 1; i < fine.length; i++) { const a = fine[i - 1]!, b = fine[i]!, l = far(a, b); let d = STEP - left; while (d <= l) { this.p.push(lerp(a, b, d / l)); d += STEP; } left = l - (d - STEP); }
    this.p.push(fine[fine.length - 1]!); for (let i = 1; i < this.p.length; i++) this.t.push(this.t[i - 1]! + far(this.p[i - 1]!, this.p[i]!) / Math.max(0.6, (this.p[i - 1]![3]! + this.p[i]![3]!) / 2));
  }
  get time(): number { return this.t[this.t.length - 1]!; }
  at(time: number): Pose {
    const { p, t } = this; let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m]! <= time) lo = m; else hi = m; }
    const f = Math.min(1, Math.max(0, (time - t[lo]!) / Math.max(1e-6, t[hi]! - t[lo]!))), a = p[lo]!, b = p[hi]!, v = a.map((q, i) => q + (b[i]! - q) * f), dir = (i: number) => { const q = p[Math.max(0, Math.min(p.length - 1, i - 2))]!, w = p[Math.max(0, Math.min(p.length - 1, i + 2))]!; return Math.atan2(w[1]! - q[1]!, w[0]! - q[0]!); }, turn = (x: number) => ((x + 9 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const h0 = dir(lo), h1 = h0 + turn(dir(hi) - h0), heading = h0 + (h1 - h0) * f + (this.backwards ? Math.PI : 0), reach = v[2]! > 25 ? 40 : 6, bend = turn(dir(lo + reach) - dir(lo - reach)) / (2 * reach * STEP), up = v[2]!;
    return { x: v[0]!, y: up, z: v[1]!, heading, pitch: (v[4]! * Math.PI) / 180, bank: up > 25 ? Math.max(-0.45, Math.min(0.45, Math.atan((v[3]! * v[3]! * bend) / 9.8))) : 0, gear: up < 170, spin: true, airborne: up > 1 };
  }
}

/** Runway 26: threshold and far end. */
const A = [-1135.7, 1517.3] as const, B = [-2351, 1559.8] as const, LEN = Math.hypot(B[0] - A[0], B[1] - A[1]), D = [(B[0] - A[0]) / LEN, (B[1] - A[1]) / LEN] as const;
const on = (d: number, up: number, v: number, pitch: number): Node => [A[0] + D[0] * d, A[1] + D[1] * d, up, v, pitch];
const APPROACH: Node[] = [on(-9800, 800, 66, 0), on(-5000, 425, 62, 0), on(-300, 36, 58, 0.5), on(60, 9, 56, 2.5), on(240, 0.25, 53, 4), on(330, 0, 49, 0.5), on(520, 0, 34, 0), on(800, 0, 14, 0), on(1080, 0, 8, 0)];
const TAXI_IN: Node[] = [[-2288, 1557.6, 0, 7, 0], [-2272, 1490, 0, 6, 0], [-2160, 1372, 0, 8, 0], [-2088, 1342.5, 0, 7, 0], [-1990, 1385, 0, 8, 0], [-1936, 1406, 0, 8, 0], [-1850, 1425, 0, 8, 0], [-1763, 1436, 0, 8, 0]];
const OUT: Node[] = [[-1416, 1450, 0, 7, 0], [-1392, 1505, 0, 6, 0], [-1360, 1525.2, 0, 6, 0], [-1215, 1516, 0, 8, 0], [-1176, 1509, 0, 5, 0], [-1158, 1516, 0, 4, 0], [-1172, 1522, 0, 4, 0], on(85, 0, 3, 0)];
const TAKEOFF: Node[] = [on(85, 0, 2, 0), on(110, 0, 12, 0), on(200, 0, 27, 0), on(420, 0, 44, 0), on(690, 0, 58, 0), on(760, 0.4, 60, 6), on(900, 12, 62, 9), on(1300, 72, 66, 9), on(2600, 270, 74, 8), [-5300, 1900, 520, 82, 6], [-6900, 3100, 760, 90, 5], [-8200, 5200, 980, 95, 4], [-9100, 8200, 1200, 100, 4]];

export interface Visit { stand: readonly [number, number, number]; tracks: { track: Track; from: number }[]; parked: [number, number, number, number] }
export class Flights {
  /** Seconds for one loop. */ readonly loop: number;
  private readonly visits: { arrive: Track; push: Track; leave: Track; home: Pose }[];
  private static readonly REST = 150; private static readonly HOLD = 14; private static readonly AWAY = 40;

  /** `stands`: where the nose wheel stops, heading in radians. */
  constructor(stands: readonly (readonly [number, number, number])[]) {
    this.visits = stands.map(([sx, sz, h]) => {
      const c = Math.cos(h), s = Math.sin(h), x = sx - c * 13, z = sz - s * 13, back = (d: number, v: number): Node => [x - c * d, z - s * d, 0, v, 0], lane = 1437, gate = back(Math.max(30, (lane - z) / Math.max(0.35, -s)), 5);
      return { arrive: new Track([...APPROACH, ...TAXI_IN, [gate[0] - 45, lane, 0, 6, 0], gate, back(18, 2.5), back(0, 0.7)], 22), push: new Track([back(0, 0.6), back(12, 1.6), gate, [gate[0] - 48, lane, 0, 0.8, 0]], 24, true), leave: new Track([[gate[0] - 48, lane, 0, 1, 0], [gate[0] - 20, lane, 0, 6, 0], ...OUT, ...TAKEOFF], 20), home: { x, y: 0, z, heading: h, pitch: 0, bank: 0, gear: true, spin: false, airborne: false } };
    });
    this.loop = Math.max(...this.visits.map((v) => v.arrive.time + v.push.time + v.leave.time)) + Flights.REST + Flights.HOLD + Flights.AWAY;
  }
  get count(): number { return this.visits.length; }
  /** Where aircraft `i` is, or null while it is somewhere else in the world. The first one is on final approach when the clock starts. */
  at(i: number, clock: number): Pose | null {
    const v = this.visits[i]!; let t = (clock + 62 + (i * this.loop) / this.visits.length) % this.loop;
    if (t < v.arrive.time) return v.arrive.at(t); t -= v.arrive.time; if (t < Flights.REST) return { ...v.home, spin: t < 9 || t > Flights.REST - 20 }; t -= Flights.REST;
    if (t < v.push.time) return v.push.at(t); t -= v.push.time; if (t < Flights.HOLD) return v.push.at(v.push.time); t -= Flights.HOLD; return t < v.leave.time ? v.leave.at(t) : null;
  }
}

/** Lights an aircraft carries: place on the airframe, size, colour, strength, seconds between flashes, share lit, phase, how much it shines by day, 1 = forward only. */
export const CARRIED: readonly (readonly number[])[] = [
  [-0.2, 4.75, 14.3, 0.2, 0.08, 1, 0.35, 70, 0, 1, 0, 0, 0], [-0.2, 4.75, -14.3, 0.2, 1, 0.06, 0.03, 70, 0, 1, 0, 0, 0], [-16.7, 8.3, 0, 0.2, 1, 0.96, 0.88, 50, 0, 1, 0, 0, 0], [-0.4, 4.75, 14.4, 0.32, 1, 1, 1, 420, 1.25, 0.07, 0, 0.5, 0], [-0.4, 4.75, -14.4, 0.32, 1, 1, 1, 420, 1.25, 0.07, 0, 0.5, 0], [-13.6, 8.6, 0, 0.32, 1, 0.05, 0.03, 200, 1.1, 0.3, 0.4, 0.4, 0],
  [2.4, 4.3, 5.6, 0.42, 1, 0.97, 0.9, 420, 0, 1, 0, 1, 1], [2.4, 4.3, -5.6, 0.42, 1, 0.97, 0.9, 420, 0, 1, 0, 1, 1],
];

export function place(node: pc.GraphNode, p: Pose, ground: number): void {
  const q = (x: number, y: number, z: number) => new pc.Quat().setFromEulerAngles((x * 180) / Math.PI, (y * 180) / Math.PI, (z * 180) / Math.PI);
  node.setPosition(p.x, ground + p.y, p.z); node.setRotation(q(0, -p.heading, 0).mul(q(0, 0, p.pitch)).mul(q(p.bank, 0, 0)));
}
