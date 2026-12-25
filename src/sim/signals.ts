/**
 * Traffic lights as pure functions of time. Every junction has a fixed cycle of phases; a phase gives one axis green
 * (optionally with a leading left turn), then amber, then all-red. Pedestrians walk alongside the green axis: steady
 * walk, then a flashing hand with a countdown that ends exactly when amber starts, so amber + all-red is spare time.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { clamp, hash2, hypot } from './util.ts';
import { F, TURN, type Leg, type Net } from './lanes.ts';

export const RED = 0, AMBER = 1, GREEN = 2;
export const DONT = 0, FLASH = 1, WALK = 2;

const AMBER_S = 3.4, WALK_SPEED = 1.15, MAXP = 4;

/** Has that approach a lane from which one can only turn left? */
function leftLane(net: Net, l: Leg): boolean { return l.in.length > 1 && l.in.some((i) => { const a = net.outS[i]!, b = net.outS[i + 1]!; if (a === b) return false; for (let k = a; k < b; k++) if (net.turn[net.outL[k]!] !== TURN.Left) return false; return true; }); }

export class Signals {
  /** Merged junction → controller, or -1. */ readonly ctrlOf: Int32Array;
  readonly count: number;
  /** Seconds in which everybody has red: enough to clear a junction of this size. */ readonly allRed: Float32Array; readonly cycle: Float32Array; readonly offset: Float32Array; readonly phases: Uint8Array;
  /** Per controller × phase. */ readonly start: Float32Array; readonly green: Float32Array; readonly flash: Float32Array; readonly lead: Float32Array;
  /** Street end (edge*2+end) → controller, phase bit in which it gets green (-1 = never, uncontrolled), leads its phase. */
  readonly endCtrl: Int32Array; readonly endPhase: Int8Array; readonly endLead: Uint8Array;
  /** Street end → phases in which people may walk across that street here (bit mask). */ readonly endWalk: Uint8Array;
  /** Running state, refreshed by tick(): phase and time into it. */ readonly phase: Uint8Array; readonly t: Float32Array;
  private readonly streets: StreetsFile;

  constructor(streets: StreetsFile, net: Net, seed: number) {
    this.streets = streets;
    const nodes = streets.nodes, E = streets.edges.length;
    this.ctrlOf = new Int32Array(nodes.length).fill(-1);
    const heads: number[] = [];
    nodes.forEach((_, n) => { if (net.junction[n] === n && net.members[n]!.some((m) => nodes[m]!.signal)) { this.ctrlOf[n] = heads.length; heads.push(n); } });
    const C = (this.count = heads.length);
    this.allRed = new Float32Array(C).fill(2.1); this.cycle = new Float32Array(C); this.offset = new Float32Array(C); this.phases = new Uint8Array(C); this.phase = new Uint8Array(C); this.t = new Float32Array(C);
    this.start = new Float32Array(C * MAXP); this.green = new Float32Array(C * MAXP); this.flash = new Float32Array(C * MAXP); this.lead = new Float32Array(C * MAXP);
    this.endCtrl = new Int32Array(E * 2).fill(-1); this.endPhase = new Int8Array(E * 2).fill(-1); this.endLead = new Uint8Array(E * 2); this.endWalk = new Uint8Array(E * 2);
    const legsAt = new Map<number, Leg[]>();
    for (const l of net.legs) if (l) { const a = legsAt.get(l.node); if (a) a.push(l); else legsAt.set(l.node, [l]); }
    const crossLen = new Map<number, number>();
    for (const q of net.crossings) if (q.edge >= 0 && q.node >= 0) { const e = streets.edges[q.edge]!, k = q.edge * 2 + (e.a === q.node ? 0 : 1); crossLen.set(k, Math.max(crossLen.get(k) ?? 0, q.k1 - q.k0)); }

    const reach = new Float32Array(nodes.length); for (let i = net.nLanes; i < net.n; i++) if (!(net.flag[i]! & (F.Bike | F.Rail))) reach[net.node[i]!] = Math.max(reach[net.node[i]!]!, net.len[i]!);
    heads.forEach((n, c) => {
      const ALLRED_S = (this.allRed[c] = clamp(reach[n]! / 10 - 0.9, 2.1, 5));
      const legs = (legsAt.get(n) ?? []).slice().sort((p, q) => q.cls * 10 + q.half - (p.cls * 10 + p.half) || p.edge - q.edge);
      // group approaches by axis, busiest first
      const groups: { ax: number; az: number; legs: Leg[] }[] = [];
      for (const l of legs) {
        let g = groups.find((q) => Math.abs(q.ax * l.dx + q.az * l.dz) > 0.8);
        if (!g && groups.length >= 3) g = groups.reduce((a, b) => (Math.abs(a.ax * l.dx + a.az * l.dz) > Math.abs(b.ax * l.dx + b.az * l.dz) ? a : b));
        if (g) g.legs.push(l); else groups.push({ ax: l.dx, az: l.dz, legs: [l] });
      }
      const live = groups.filter((g) => g.legs.some((l) => l.in.length || l.bikeIn >= 0));
      const pedOnly = live.length < 2; // mid-block crossing: cars, then people
      const P = clamp(pedOnly ? live.length + 1 : live.length, 1, MAXP);
      // people cross a street while some other axis has green
      const need = new Float32Array(MAXP), walkOver = new Float32Array(MAXP);
      groups.forEach((g) => {
        const own = live.indexOf(g);
        for (const l of g.legs) {
          const k = l.edge * 2 + l.end, w = crossLen.get(k) ?? l.half * 2;
          let mask = 0;
          if (pedOnly) mask = 1 << (P - 1);
          else live.forEach((h, p) => { if (p !== own && Math.abs(h.ax * l.dx + h.az * l.dz) < 0.75) mask |= 1 << p; });
          if (!mask) mask = 1 << (own === 0 ? 1 % P : 0);
          this.endCtrl[k] = c; this.endPhase[k] = own; this.endWalk[k] = mask;
          for (let p = 0; p < P; p++) if (mask & (1 << p)) walkOver[p] = Math.max(walkOver[p]!, w);
        }
      });
      const base = pedOnly ? 62 : P === 2 ? 76 : 96;
      let sum = 0;
      const share = new Float32Array(MAXP);
      for (let p = 0; p < P; p++) {
        const fl = clamp(walkOver[p]! / WALK_SPEED, 5, 26);
        this.flash[c * MAXP + p] = fl; need[p] = Math.max(10, walkOver[p]! > 0 ? 7 + fl : 0);
        const g = live[p];
        share[p] = pedOnly ? (p === P - 1 ? 0 : 1) : 1 + (g ? Math.max(...g.legs.map((l) => l.cls)) * 0.22 : 0);
        sum += share[p]!;
      }
      const lost = P * (AMBER_S + ALLRED_S), minSum = need.slice(0, P).reduce((a, b) => a + b, 0), spare = Math.max(0, base - lost - minSum);
      let t = 0;
      for (let p = 0; p < P; p++) {
        const G = need[p]! + (sum ? (spare * share[p]!) / sum : 0);
        this.start[c * MAXP + p] = t; this.green[c * MAXP + p] = G; t += G + AMBER_S + ALLRED_S;
        const g = live[p];
        // whoever has a lane of their own for turning left goes first, while the other side still waits
        const mine = pedOnly || !g || G < 22 ? [] : g.legs.filter((l) => leftLane(net, l) && g.legs.some((m) => m.in.length && l.dx * m.dx + l.dz * m.dz < -0.7));
        if (mine.length) {
          const first = mine[hash2(n, seed + 1) > 0.5 ? 0 : mine.length - 1]!; this.lead[c * MAXP + p] = 8;
          for (const l of g!.legs) if (l.dx * first.dx + l.dz * first.dz > 0.7) this.endLead[l.edge * 2 + l.end] = 1;
          continue;
        }
        // elsewhere a leading left turn at some places where two wide streets meet
        if (!pedOnly && g && G > 28) {
          const inn = g.legs.filter((l) => l.in.length >= 2 && l.cls >= 4);
          const opposed = inn.length >= 2 && inn.some((l) => inn.some((m) => l.dx * m.dx + l.dz * m.dz < -0.7));
          if (opposed && Math.min(...inn.map((l) => l.half)) > 6.4 && hash2(n, seed) > 0.55) {
            const lead = inn[hash2(n, seed + 1) > 0.5 ? 0 : 1]!;
            this.lead[c * MAXP + p] = 7;
            for (const l of g.legs) if (l.dx * lead.dx + l.dz * lead.dz > 0.7) this.endLead[l.edge * 2 + l.end] = 1;
          }
        }
      }
      this.cycle[c] = t; this.phases[c] = P;
      // green waves: phase shifts with distance along both axes, plus a little sloppiness
      const nd = nodes[n]!, swap = live[0] && Math.abs(live[0].ax) > Math.abs(live[0].az) ? 0 : t / 2;
      this.offset[c] = nd.x / 13 + nd.z / 10.5 + swap + (hash2(n, seed + 2) - 0.5) * 7;
    });
    // streets swallowed by a merged junction answer with the state of their axis
    streets.edges.forEach((e, i) => { for (const end of [0, 1] as const) {
      const k = i * 2 + end; if (this.endCtrl[k]! >= 0) continue;
      const n = net.junction[end ? e.b : e.a]!, c = this.ctrlOf[n]!; if (c < 0) continue;
      const m = e.pts.length, dx = e.pts[m - 2]! - e.pts[0]!, dz = e.pts[m - 1]! - e.pts[1]!, l = hypot(dx, dz) || 1;
      let best = -1, bd = -1; for (const g of legsAt.get(n) ?? []) { const d = Math.abs(g.dx * dx + g.dz * dz) / l; if (d > bd) { bd = d; best = g.edge * 2 + g.end; } }
      if (best >= 0) { this.endCtrl[k] = c; this.endPhase[k] = this.endPhase[best]!; this.endWalk[k] = this.endWalk[best]!; }
    } });
  }

  tick(clock: number): void {
    for (let c = 0; c < this.count; c++) {
      const C = this.cycle[c]!, q = (clock - this.offset[c]!) / C, t = (q - Math.floor(q)) * C;
      let p = this.phases[c]! - 1; const o = c * MAXP;
      while (p > 0 && t < this.start[o + p]!) p--;
      this.phase[c] = p; this.t[c] = t - this.start[o + p]!;
    }
  }

  /** Light shown to traffic arriving at a junction through a street end (edge * 2 + end). Uncontrolled ends are green. */
  light(end: number): 0 | 1 | 2 {
    const c = this.endCtrl[end]!;
    if (c < 0) return GREEN;
    const p = this.phase[c]!;
    if (this.endPhase[end] !== p) return RED;
    const o = c * MAXP + p, t = this.t[c]!, g = this.green[o]!;
    if (t < g) return this.lead[o]! > 0 && !this.endLead[end] && t < this.lead[o]! ? RED : GREEN;
    return t < g + AMBER_S ? AMBER : RED;
  }
  /** True while a protected left turn runs for that street end. */
  arrow(end: number): boolean {
    const c = this.endCtrl[end]!;
    if (c < 0 || !this.endLead[end]) return false;
    const p = this.phase[c]!, o = c * MAXP + p;
    return this.endPhase[end] === p && this.t[c]! < this.lead[o]!;
  }
  /** Seconds for which a light that is green now has been green. */
  greenFor(end: number): number { const c = this.endCtrl[end]!; if (c < 0) return 99; const o = c * MAXP + this.phase[c]!; return this.t[c]! - (this.endLead[end] ? 0 : this.lead[o]!); }
  /** Seconds of green left (0 when not green). */
  greenLeft(end: number): number {
    const c = this.endCtrl[end]!; if (c < 0) return 99;
    const p = this.phase[c]!; return this.endPhase[end] === p ? Math.max(0, this.green[c * MAXP + p]! - this.t[c]!) : 0;
  }
  /** Pedestrian head for crossing the street at that end. */
  walk(end: number): 0 | 1 | 2 {
    const c = this.endCtrl[end]!;
    if (c < 0) return WALK;
    const p = this.phase[c]!;
    if (!(this.endWalk[end]! & (1 << p))) return DONT;
    const o = c * MAXP + p, left = this.green[o]! - this.t[c]!;
    // people wait out a protected left turn: it would cut straight across them
    return left <= 0 || this.t[c]! < this.lead[o]! ? DONT : left <= this.flash[o]! ? FLASH : WALK;
  }
  /** Seconds on the countdown (whole number), 0 when it is dark. */
  countdown(end: number): number {
    const c = this.endCtrl[end]!; if (c < 0) return 0;
    const p = this.phase[c]!; if (!(this.endWalk[end]! & (1 << p))) return 0;
    const o = c * MAXP + p, left = this.green[o]! - this.t[c]!;
    return left > 0 && left <= this.flash[o]! ? Math.ceil(left) : 0;
  }
  /** Seconds a person starting to cross now has before cross traffic can move. */
  pedTime(end: number): number {
    const c = this.endCtrl[end]!; if (c < 0) return 60;
    const p = this.phase[c]!, o = c * MAXP + p; if (!(this.endWalk[end]! & (1 << p)) || this.t[c]! < this.lead[o]!) return 0;
    return Math.max(0, this.green[o]! - this.t[c]!);
  }
  /** Street end index for the public (node, edge) addressing, or -1. */
  endOf(node: number, edge: number): number {
    const e = this.streets.edges[edge]; if (!e) return -1;
    return e.a === node ? edge * 2 : e.b === node ? edge * 2 + 1 : -1;
  }
}
