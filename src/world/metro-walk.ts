/** The storeys below the street: what one stands on there and what one bumps into. No drawing and no engine in here, so that tools/data/metro.ts can walk through every station before it writes it. */
import { flightRun, flightY, type MetroEntrance, type MetroFile, type MetroFlight, type MetroStation } from '../shared/metro.ts';

/** From the soles to the top of the head. */ const BODY = 1.78;
/** A piece in somebody's way: an upright round thing, or (x1, z1 given) a thin wall; `inner`: there is floor on its left only, and that is where it puts people. */
export interface Solid { x: number; z: number; r: number; x1?: number; z1?: number; y0: number; y1: number; inner?: boolean }
/** How far somebody may be behind such a wall and is still put back. */ const BEHIND = 0.25;
interface Site { st: MetroStation; x0: number; z0: number; x1: number; z1: number; cells: Map<number, Solid[]>; run: number[]; /** Bounds of the floors. */ box: number[][] }
/** Walls lie in squares of this size, in every one that a body in them could touch. */ const CELL = 4, REACH = 0.75;

const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** On a flight: metres from its top edge and off its middle. */
const onFlight = (f: MetroFlight, x: number, z: number): [number, number] => [(x - f.x) * f.dx + (z - f.z) * f.dz, (z - f.z) * f.dx - (x - f.x) * f.dz];

export class MetroWalk {
  private readonly sites: Site[];
  constructor(file: MetroFile) {
    this.sites = file.stations.map((st) => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; const at = (x: number, z: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
      for (const a of st.areas) for (let i = 0; i < a.poly.outer.length; i += 2) at(a.poly.outer[i]!, a.poly.outer[i + 1]!);
      for (const w of st.walls) { at(w[0], w[1]); at(w[2], w[3]); }
      return { st, x0: x0 - 2, z0: z0 - 2, x1: x1 + 2, z1: z1 + 2, run: st.flights.map(flightRun), cells: new Map(), box: st.areas.map((a) => { const r = a.poly.outer; let b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) b = [Math.min(b[0]!, r[i]!), Math.min(b[1]!, r[i + 1]!), Math.max(b[2]!, r[i]!), Math.max(b[3]!, r[i + 1]!)]; return b; }) };
    });
    file.stations.forEach((st, i) => { for (const w of st.walls) this.file(this.sites[i]!, { x: w[0], z: w[1], r: 0, x1: w[2], z1: w[3], y0: w[4], y1: w[5], inner: w[6] !== 1 && w[6] !== 5 }); });
  }
  private key(x: number, z: number): number { return (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096; }
  /** Every square that the piece comes near. */
  private squares(s: Solid): Set<number> { const n = Math.max(1, Math.ceil(Math.hypot((s.x1 ?? s.x) - s.x, (s.z1 ?? s.z) - s.z))), pad = s.r + REACH, k = new Set<number>(); for (let i = 0; i <= n; i++) { const x = s.x + (((s.x1 ?? s.x) - s.x) * i) / n, z = s.z + (((s.z1 ?? s.z) - s.z) * i) / n; for (const a of [-pad, 0, pad]) for (const b of [-pad, 0, pad]) k.add(this.key(x + a, z + b)); } return k; }
  private file(at: Site, s: Solid): void { for (const k of this.squares(s)) { const l = at.cells.get(k); if (l) l.push(s); else at.cells.set(k, [s]); } }
  /** Something more to bump into: a column, a bench, a barrier. (x1, z1) makes it a wall of thickness 2r. */
  add(station: number, x: number, z: number, r: number, y0: number, y1: number, x1?: number, z1?: number): Solid { const s: Solid = { x, z, r, y0, y1, x1, z1 }; this.file(this.sites[station]!, s); return s; }
  remove(station: number, s: Solid): void { for (const l of this.sites[station]!.cells.values()) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); } }

  /** Stations lie far apart: a place is in the bounds of one at most. */
  private near(x: number, z: number): Site | null { for (const s of this.sites) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s; return null; }
  /** The hole in the pavement at a place. */
  pit(x: number, z: number): MetroEntrance | null { const s = this.near(x, z); if (s) for (const e of s.st.entrances) if (within(e.pit, x, z)) return e; return null; }
  /** Highest floor below the street at a place that is not above `most`; -Infinity if there is none. Outlines are rounded to a centimetre: the crack between two of them counts as floor. */
  floor(x: number, z: number, most: number): number { let g = this.under(x, z, most); if (g === -Infinity) for (const [a, b] of [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]] as const) g = Math.max(g, this.under(x + a, z + b, most)); return g; }
  private under(x: number, z: number, most: number): number {
    let g = -Infinity; const s = this.near(x, z); if (!s) return g; const { areas, flights } = s.st;
    for (let i = 0; i < areas.length; i++) { const a = areas[i]!, b = s.box[i]!; if (a.y <= most && a.y > g && x >= b[0]! && x <= b[2]! && z >= b[1]! && z <= b[3]! && within(a.poly.outer, x, z) && !a.poly.holes?.some((h) => within(h, x, z))) g = a.y; }
    for (let i = 0; i < flights.length; i++) { const f = flights[i]!, d = (x - f.x) * f.dx + (z - f.z) * f.dz; if (d < -0.02 || d > s.run[i]! + 0.02 || Math.abs((z - f.z) * f.dx - (x - f.x) * f.dz) > f.width / 2 + 0.02) continue; const y = flightY(f, d); if (y <= most && y > g) g = y; }
    return g;
  }
  /** Is this place, at this height, inside a storey or on a stair of the subway? */
  station(x: number, y: number, z: number): number {
    const s = this.near(x, z); if (s) { for (const a of s.st.areas) if (y > a.y - 0.6 && y < a.ceil + 0.3 && within(a.poly.outer, x, z)) return this.sites.indexOf(s); for (let i = 0; i < s.run.length; i++) { const f = s.st.flights[i]!, [d, c] = onFlight(f, x, z); if (d > -0.02 && d < s.run[i]! + 0.02 && Math.abs(c) < f.width / 2 + 0.05) { const g = flightY(f, d); if (y > g - 0.6 && y < g + 4.5 && y < 0.1) return this.sites.indexOf(s); } } }
    return -1;
  }
  /** Where a disc of radius r has to go so as not to be in a wall; `over` = what is not higher can be stepped onto. True if it had to move. */
  push(x: number, z: number, r: number, feet: number, over: number, out: [number, number]): boolean {
    let hit = false; out[0] = x; out[1] = z;
    const l = this.near(x, z)?.cells.get(this.key(x, z)); if (l) for (const w of l) {
      if (w.y1 <= over || w.y0 >= feet + BODY) continue; let px = w.x, pz = w.z;
      if (w.x1 !== undefined) {
        const ex = w.x1 - w.x, ez = w.z1! - w.z, l2 = ex * ex + ez * ez || 1, u = ((out[0] - w.x) * ex + (out[1] - w.z) * ez) / l2, t = Math.max(0, Math.min(1, u)); px += ex * t; pz += ez * t;
        if (w.inner && u > 0 && u < 1) { const l = Math.sqrt(l2), side = ((out[0] - w.x) * ez - (out[1] - w.z) * ex) / l; if (side < r && side > -BEHIND) { out[0] += (ez / l) * (r - side); out[1] -= (ex / l) * (r - side); hit = true; } continue; }
      }
      const dx = out[0] - px, dz = out[1] - pz, d = Math.hypot(dx, dz), R = r + w.r; if (d >= R || d < 1e-6) continue; out[0] = px + (dx / d) * R; out[1] = pz + (dz / d) * R; hit = true;
    }
    return hit;
  }
  /** How high the feet may get in a jump: the lowest thing that is still above the head there. */
  roof(x: number, z: number, r: number, feet: number): number {
    let y = Infinity; const l = this.near(x, z)?.cells.get(this.key(x, z)); if (l) for (const w of l) {
      if (w.y0 < feet + BODY - 0.01 || w.y0 >= y) continue; let px = w.x, pz = w.z; if (w.x1 !== undefined) { const ex = w.x1 - w.x, ez = w.z1! - w.z, t = Math.max(0, Math.min(1, ((x - w.x) * ex + (z - w.z) * ez) / (ex * ex + ez * ez || 1))); px += ex * t; pz += ez * t; } if (Math.hypot(x - px, z - pz) < r + w.r) y = w.y0;
    }
    return y - BODY;
  }
}
