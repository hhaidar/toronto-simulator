/**
 * The raised roads as ground: ramps, the expressway and the flyover of Lake Shore Boulevard, for whoever drives or stands on them. Everything of the city has one height at a place, these have a second.
 * Parapets and the barrier between the two directions hold back whatever would leave them. In the valley the guards of the roads are lines of their own (tools/valley/guard.ts): there exactly what one sees holds
 * somebody back, and where only a kerb borders the grass the way is open. The barrier has a top: whoever is on foot jumps or climbs over it.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { inValley, valleyAt } from '../shared/valley.ts';
import { BARRIER_HIGH as HIGH, BARRIER_TOP as CREST, Elevated, type Ribbon, SIDE } from '../world/ramps.ts';

/** How far above and below somebody's feet a road counts as the one they are on: a long bus on a ramp has its ends that much higher and lower. */ const ABOVE = 0.75, BELOW = 0.95;
/** Lower than this the city's own ground does, and no parapets stand yet. */ const FLAT = 0.02, OPEN = 0.35;
/** Half the thickness of the barrier, and how far below its foot the lower of two roads may lie: it is a wall down to there (src/world/expressway.ts). */ const BAR = 0.3, DOWN = 1.9, CELL = 8, key = (x: number, z: number): number => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;
/** Whoever jumps draws their legs up: their soles may be this far below the top of the barrier, and they get over all the same. */ const TUCK = 0.42;
/** Metres that the middle may be off the road and still count: the outer face of a parapet. */ const LIP = 0.3;

type Seg = readonly [x0: number, z0: number, x1: number, z1: number, y: number, /** of the barrier: at its two ends */ y0?: number, y1?: number];
/** From the nearest point of a line to (x, z): the way, its length, and the height there. */
const off = (s: Seg, x: number, z: number): [ex: number, ez: number, d: number, y: number] => { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), ex = x - s[0] - dx * t, ez = z - s[1] - dz * t; return [ex, ez, Math.hypot(ex, ez), s[5] === undefined ? s[4] : s[5] + (s[6]! - s[5]) * t]; };
function grid(): { add(s: Seg, pad: number): void; at(x: number, z: number): readonly Seg[] } {
  const m = new Map<number, Seg[]>(), none: Seg[] = []; return { at: (x, z) => m.get(key(x, z)) ?? none, add: (s, pad) => {
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1; for (let i = Math.floor((Math.min(s[0], s[2]) - pad) / CELL); i <= Math.floor((Math.max(s[0], s[2]) + pad) / CELL); i++) for (let j = Math.floor((Math.min(s[1], s[3]) - pad) / CELL); j <= Math.floor((Math.max(s[1], s[3]) + pad) / CELL); j++) {
      const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, t = Math.max(0, Math.min(1, ((cx - s[0]) * (s[2] - s[0]) + (cz - s[1]) * (s[3] - s[1])) / (L * L))); if (Math.hypot(cx - s[0] - (s[2] - s[0]) * t, cz - s[1] - (s[3] - s[1]) * t) > CELL * 0.71 + pad) continue;
      const k = (i + 4096) * 8192 + j + 4096, l = m.get(k); if (l) l.push(s); else m.set(k, [s]); } } };
}

export class Skyway {
  private readonly roads: Elevated; private readonly rim = grid(); private readonly bars = grid(); /** Rails and parapets of the valley, the road to the right of each; and the pavement before noses. */ private readonly rails = grid(); private readonly pads = new Map<number, (readonly number[])[]>();
  /** Of the piece that `look` found: how far inside its edge the point lies, its height, its name, and which way its middle is. */ private deep = -Infinity; private y = NaN; private nx = 0; private nz = 0; private named = ''; /** It climbs or lies up there; a road of the city at its foot does not. */ private runs = false;
  constructor(s: StreetsFile) {
    this.roads = new Elevated(s, true);
    for (const d of s.decks) if (d.kind === 'expressway') for (const r of [d.poly.outer, ...(d.poly.holes ?? [])]) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) this.rim.add([r[k]!, r[k + 1]!, r[i]!, r[i + 1]!, d.top], 2);
    for (const q of s.barriers ?? []) for (let i = 3; i < q.length; i += 3) this.bars.add([q[i - 3]!, q[i - 1]!, q[i]!, q[i + 2]!, (q[i - 2]! + q[i + 1]!) / 2, q[i - 2]!, q[i + 1]!], inValley(q[i]!, q[i + 2]!) ? 2.5 : 1.5);
    for (const g of s.guards ?? []) for (let i = 1; i + 7 < g.length; i += 4) if (g[i + 3] !== 2) this.rails.add([g[i]!, g[i + 2]!, g[i + 4]!, g[i + 6]!, (g[i + 1]! + g[i + 5]!) / 2], 3);
    for (const t of s.pads ?? []) for (let i = Math.floor(Math.min(t[0]!, t[3]!, t[6]!) / CELL); i <= Math.floor(Math.max(t[0]!, t[3]!, t[6]!) / CELL); i++) for (let j = Math.floor(Math.min(t[2]!, t[5]!, t[8]!) / CELL); j <= Math.floor(Math.max(t[2]!, t[5]!, t[8]!) / CELL); j++) { const k = (i + 4096) * 8192 + j + 4096, l = this.pads.get(k); if (l) l.push(t); else this.pads.set(k, [t]); }
  }
  /** Height of the pavement before a nose, NaN where there is none. */
  private pad(x: number, z: number, lo: number, hi: number): number {
    for (const t of this.pads.get(key(x, z)) ?? []) { const d = (t[3]! - t[0]!) * (t[8]! - t[2]!) - (t[6]! - t[0]!) * (t[5]! - t[2]!), u = ((x - t[0]!) * (t[8]! - t[2]!) - (t[6]! - t[0]!) * (z - t[2]!)) / d, v = ((t[3]! - t[0]!) * (z - t[2]!) - (x - t[0]!) * (t[5]! - t[2]!)) / d; if (u < -0.01 || v < -0.01 || u + v > 1.01) continue; const y = t[1]! + (t[4]! - t[1]!) * u + (t[7]! - t[1]!) * v; if (y > lo && y < hi) return y; } return NaN;
  }

  /** The road at this place that somebody with their feet at that height is on: the piece whose edge is farthest away. */
  private look(x: number, z: number, feet: number, ways = true): boolean {
    this.deep = -Infinity; this.y = NaN; this.runs = false; let top = -Infinity, mine = NaN; const vale = inValley(x, z), lo = feet - BELOW, hi = feet + ABOVE;
    // Of every road the stretch that is nearest: its neighbours end at the corner between them. Would they count beyond it, a slope became a stair with a step at every corner.
    let road: Ribbon | null = null, best = -Infinity, rank = -Infinity, hb = 0, nx = 0, nz = 0, flat = true, aside: [number, number, number] | null = null, between = false; const end = (): void => { if (!road || best === -Infinity || flat) return; if (best > 0.6 && hb > top) top = hb; if (vale && best < 0.6 && best > -2.6) { if (aside && aside[0] + best > -3 && aside[1] * nx + aside[2] * nz < -0.5) between = true; if (!aside || best > aside[0]) aside = [best, nx, nz]; } if (best > this.deep) { this.deep = best; mine = hb; this.nx = nx; this.nz = nz; this.named = road.name; this.runs = true; } };
    this.roads.each(x, z, (r, i) => {
      if (r.open && !ways) return;
      if (r !== road) { end(); road = r; best = rank = -Infinity; } const ax = r.x[i]!, az = r.z[i]!, dx = r.x[i + 1]! - ax, dz = r.z[i + 1]! - az, l = r.len[i]!, u = ((x - ax) * dx + (z - az) * dz) / (l * l), t = Math.max(0, Math.min(1, u)), h = r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t; if (h < lo || h > hi) return;
      const ex = ax + dx * t - x, ez = az + dz * t - z, d = Math.hypot(ex, ez), k = Math.hypot(r.nx[i]! + (r.nx[i + 1]! - r.nx[i]!) * t, r.nz[i]! + (r.nz[i + 1]! - r.nz[i]!) * t); let deep = r.half * Math.min(k, vale ? 3 : 1.3) - SIDE - d; const near = deep; if ((i === 0 && u < 0) || (i + 2 === r.n && u > 1)) deep = Math.min(deep, 0.6 - Math.abs(u - t) * l);
      if (vale ? near > rank : deep > best) { /* (on a wide road the second piece would win at its very end) */ rank = near; best = deep; hb = h; nx = d > 1e-6 ? ex / d : 0; nz = d > 1e-6 ? ez / d : 0; flat = Math.max(Math.abs(r.y[i]!), Math.abs(r.y[i + 1]!)) < FLAT; }
    }); end();
    if (this.deep === -Infinity && !this.rim.at(x, z).length && !this.pads.size) return false; // (a level deck has a road or its own edge everywhere)
    const deck = this.roads.level(x, z, lo, hi); if (deck === deck) { this.runs = true; if (deck > top) top = deck; let d = 2, nx = 0, nz = 0; for (const s of this.rim.at(x, z)) { if (Math.abs(s[4] - deck) > 0.01) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), ex = x - s[0] - dx * t, ez = z - s[1] - dz * t, q = Math.hypot(ex, ez); if (q < d) { d = q; nx = ex / (q || 1); nz = ez / (q || 1); } } if (d - SIDE > this.deep) { this.deep = d - SIDE; this.nx = nx; this.nz = nz; } }
    if (vale && this.deep < 0.6) { const y = this.pad(x, z, lo, hi); if (y === y) { this.runs = true; this.deep = 0.6; if (top === -Infinity) mine = y; } }
    if (between && top === -Infinity && this.deep < 0.6) this.deep = 0.6; // (a strip of pavement between two roads)
    if (this.deep < 0.6 && top === -Infinity) for (const s of this.bars.at(x, z)) { // (between a lane and the barrier beside it)
      if (Math.abs(s[4] - feet) > 1.6) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) > (vale ? 2.4 : 1.4)) continue; this.runs = true; if (mine !== mine || this.deep < -2.5) mine = s[4]; this.deep = 0.6; break; }
    this.y = top > -Infinity ? top : mine; return this.deep > -LIP; // (what only touches with its edge lies beside it, and may be a hand higher)
  }
  /** Height of the road there, or NaN: then the ground of the city counts. */
  at(x: number, z: number, feet: number): number { return this.look(x, z, feet) ? this.y : NaN; }
  /** Of the place that `at` was last asked for: on a road that lies lower than the city around it, not only at its edge. */ get sunk(): boolean { return this.runs && this.deep > 0 && this.y < -FLAT; }
  /** Whether somebody there is up on one of them (or down in the cut), where nothing that stands on the ground is in their way. */
  up(x: number, z: number, feet: number): boolean { return this.look(x, z, feet) && this.runs; }
  /** What it is called, '' for a ramp. */
  name(x: number, z: number, feet: number): string { return this.up(x, z, feet) ? this.named : ''; }

  /** Top of the barrier under a foot of radius r, if it is no higher than `most`; else -Infinity. */
  crest(x: number, z: number, r: number, most: number): number { let top = -Infinity; for (const s of this.bars.at(x, z)) { const [, , d, y] = off(s, x, z); if (d < CREST + r && y + HIGH > top && y + HIGH <= most) top = y + HIGH; } return top; }

  /** Out of the parapets and the barrier: where a disc has to go. */
  push(x: number, z: number, r: number, feet: number, out: [number, number]): boolean {
    let hit = false; const x0 = x, z0 = z, vale = inValley(x, z);
    // The guard rail of a road stands between it and a trail beside it; a trail or a railway has something at its sides only on a bridge.
    const ways = !this.look(x, z, feet, false);
    if (vale) for (const s of this.rails.at(x, z)) { if (Math.abs(s[4] - feet) > 1.1) continue; const dx = s[2] - s[0], dz = s[3] - s[1], L = Math.hypot(dx, dz) || 1, t = ((x - s[0]) * dx + (z - s[1]) * dz) / (L * L); if (t < 0 || t > 1) { const ex = x - (t < 0 ? s[0] : s[2]), ez = z - (t < 0 ? s[1] : s[3]), d = Math.hypot(ex, ez); if (d < r && d > 1e-6) { x += (ex / d) * (r - d); z += (ez / d) * (r - d); hit = true; } continue; } const d = ((z - s[1]) * dx - (x - s[0]) * dz) / L; /* (metres on the road's side of it) */ if (d >= r || d < (r > 0.6 ? -1.4 : -r)) continue; const by = d > -0.05 || r > 0.6 ? r - d : -r - d; x += (-dz / L) * by; z += (dx / L) * by; hit = true; }
    if (((!vale && !ways) || (this.look(x, z, feet) && (!vale || ways) && valleyAt(x, z) < this.y - 1.1)) && Math.abs(this.y) > OPEN && feet < this.y + 0.9 && this.deep < r) { const nx = this.nx, nz = this.nz, by = r - this.deep, far = r + 0.05; if (!(this.look(x - nx * far, z - nz * far, feet, ways) && this.deep > 0)) { x += nx * by; z += nz * by; hit = true; } } // (unless the next road goes on right beside it)
    // A vehicle is held as by a wall. Whoever is on foot is held as long as their soles are too low for it; coming down beside it they are moved out little by little, not all at once. Where the two roads differ in height it
    // stands on the lower one: whoever walks on the higher one is no closer to its top for that.
    const bars = this.bars.at(x, z), road = r <= 0.6 && bars.length && this.look(x, z, feet) ? this.y : -Infinity;
    for (const s of bars) { const [ex, ez, d, y] = off(s, x, z), up = feet - (r > 0.6 ? y : Math.max(y, Math.min(road, y + TUCK))), R = (r + BAR) * (r > 0.6 ? (up > 0.85 || up < -DOWN ? 0 : 1) : up < -DOWN ? 0 : Math.max(0, Math.min(1, (HIGH - TUCK - up) / 0.3))); if (d < R && d > 1e-6) { x += (ex / d) * (R - d); z += (ez / d) * (R - d); hit = true; } }
    out[0] = x - x0; out[1] = z - z0; return hit;
  }
}
