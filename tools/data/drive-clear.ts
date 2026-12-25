/**
 * Drives a bus along every lane and every turn of the city and lists what it hits, where its wheels leave the road, and which lanes lead nowhere.
 *
 *   bun tools/data/drive-clear.ts [--at x,z --radius 60] [--high] [--bikes] [--width 2.6] [--tall 3.4] [--margin 0.1] [--all] [--json file] [--streets file]
 *
 * The bus is a box: every half metre its cross-section is held against each triangle of the finished city (extras/scene.ts), so also against landmarks,
 * undersides of decks, parapets and signs. Where lanes run side by side the strip between them has to be free as well, for whoever changes over.
 * Below the wheels there has to be a road, without holes, steps or kinks, at the height where the cars drive. `--high` looks only at what is elevated,
 * `--bikes` drives a bicycle along the cycle paths instead. Leaves may touch a bus, wood may not. Ends with an error as long as the list is not empty.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';
import { F, LANE, type Net } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { K } from '../../src/world/ground.ts';
import { loadScene, place, type Mesh, type Scene, type Thing } from './extras/scene.ts';

export interface Ask { width: number; tall: number; margin: number; bikes?: boolean; /** Elevated lanes only. */ high?: boolean; at?: [number, number]; radius?: number }
/** Something solid in the way. `mid` = metres from the middle of the bus, `y0` … `y1` = above the road there; the ends of long things in `from`, `to`. */
export interface Hit { what: string; of: string; x: number; z: number; mid: number; y0: number; y1: number; road: number; lanes: number[]; from: [number, number]; to: [number, number]; n: number }
/** The road is at fault. `by` = metres. */
export interface Flaw { kind: 'hole' | 'sinks' | 'floats' | 'kerb' | 'step' | 'steep' | 'kink' | 'tilt'; lane: number; x: number; z: number; x1: number; z1: number; by: number; on: string; n: number }
export interface DeadEnd { kind: 'ends in nothing' | 'begins in nothing' | 'leads nowhere'; lane: number; x: number; z: number; y: number; len: number }
export interface Drive { net: Net; metres: number; hits: Hit[]; leaves: Hit[]; flaws: Flaw[]; ends: DeadEnd[] }

/** Distance between two cross-sections; what lies lower than that on a road is dirt, and a kerb lower than that is looked at with the wheels. */
const STEP = 0.5, DIRT = 0.05, KERB = 0.2;
/** Heights that a car's body follows without anybody seeing it, steepest road, sharpest bend in it over 3 m, steepest across. */
const FLAT = 0.05, STEEP = 0.125, KINK = 0.075, TILT = 0.06;
const CELL = 2;
const KINDS = Object.fromEntries(Object.entries(K).map(([k, v]) => [v, k])) as Record<number, string>;

/** A piece of something solid in the room of whoever drives there: `i` = cross-section, `mid` = metres from its middle, `across` with its sign, `along` from the section; `y0`, `y1` above the road. */
type Met = (i: number, mid: number, across: number, along: number, y0: number, y1: number) => boolean | void;
/** The room that a bus (or a bicycle) needs on every lane and every turn, as cross-sections half a metre apart. */
export class Ways {
  readonly net: Net; readonly N: number; metres = 0;
  readonly el: number[] = []; readonly px: number[] = []; readonly py: number[] = []; readonly pz: number[] = []; readonly tx: number[] = []; readonly tz: number[] = []; readonly up: number[] = []; private readonly lo: number[] = []; private readonly hi: number[] = [];
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  private readonly start: Int32Array; private readonly list: Int32Array; private readonly tiles: Uint8Array; private readonly seen: Int32Array; private readonly top: number; private stamp = 0;
  private readonly P = new Float64Array(48); private readonly Q = new Float64Array(48); private W = new Float32Array(3e6);
  constructor(streets: StreetsFile, ask: Ask, net: Net = layRoads(streets).net) {
    this.net = net; this.top = ask.tall + ask.margin; const half = ask.width / 2 + ask.margin, { el, px, py, pz, tx, tz, up, lo, hi } = this; let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
    for (let k = 0; k < net.X.length; k++) { ax = Math.min(ax, net.X[k]!); bx = Math.max(bx, net.X[k]!); az = Math.min(az, net.Z[k]!); bz = Math.max(bz, net.Z[k]!); }
    this.x0 = Math.floor(ax) - 40; this.z0 = Math.floor(az) - 40; const NX = (this.nx = Math.ceil((bx - this.x0 + 40) / CELL)), NZ = (this.nz = Math.ceil((bz - this.z0 + 40) / CELL));
    for (let e = 0; e < net.n; e++) {
      const f = net.flag[e]!; if (f & F.Rail || !!(f & F.Bike) !== !!ask.bikes || (ask.high && !(f & F.Elevated)) || net.pn[e]! < 2) continue;
      const o = net.p0[e]!, m = net.pn[e]!, L = net.len[e]!, n = Math.max(1, Math.round(L / STEP)), side = !ask.bikes && net.kind[e] === LANE ? net.laneW[e]! / 2 : 0; let used = false;
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * (m - 1), i = Math.min(m - 2, Math.floor(u)), t = u - i, a = o + i, dx = net.X[a + 1]! - net.X[a]!, dz = net.Z[a + 1]! - net.Z[a]!, l = Math.hypot(dx, dz); if (l < 1e-6) continue; const x = net.X[a]! + dx * t, z = net.Z[a]! + dz * t;
        if (ask.at && Math.hypot(x - ask.at[0], z - ask.at[1]) > (ask.radius ?? 60)) continue; used = true;
        el.push(e); px.push(x); pz.push(z); py.push(net.Y[a]! + (net.Y[a + 1]! - net.Y[a]!) * t); tx.push(dx / l); tz.push(dz / l); up.push((net.Y[a + 1]! - net.Y[a]!) / l); lo.push(-Math.max(half, net.left[e]! >= 0 ? side : 0)); hi.push(Math.max(half, net.right[e]! >= 0 ? side : 0));
      }
      if (used) this.metres += L;
    }
    const N = (this.N = el.length), long = STEP / 2 + 0.01, start = (this.start = new Int32Array(NX * NZ + 1)), spread = (i: number, f: (c: number) => void): void => {
      const w = Math.max(-lo[i]!, hi[i]!), ex = Math.abs(tx[i]!) * long + Math.abs(tz[i]!) * w, ez = Math.abs(tz[i]!) * long + Math.abs(tx[i]!) * w, a = this.cell(px[i]! - ex, pz[i]! - ez), b = this.cell(px[i]! + ex, pz[i]! + ez), i0 = a % NX, i1 = b % NX;
      for (let j = Math.floor(a / NX); j <= Math.floor(b / NX); j++) for (let q = i0; q <= i1; q++) f(j * NX + q);
    };
    for (let i = 0; i < N; i++) spread(i, (c) => { start[c + 1] = start[c + 1]! + 1; }); for (let c = 0; c < NX * NZ; c++) start[c + 1] = start[c + 1]! + start[c]!;
    const fill = start.slice(), list = (this.list = new Int32Array(start[NX * NZ]!)); for (let i = 0; i < N; i++) spread(i, (c) => { list[fill[c]!] = i; fill[c] = fill[c]! + 1; });
    this.tiles = new Uint8Array(Math.ceil(NX / T) * Math.ceil(NZ / T)); const TX = Math.ceil(NX / T); for (let c = 0; c < NX * NZ; c++) if (start[c + 1]! > start[c]!) this.tiles[Math.floor(Math.floor(c / NX) / T) * TX + Math.floor((c % NX) / T)] = 1; this.seen = new Int32Array(N).fill(-1);
  }
  cell(x: number, z: number): number { return Math.min(this.nz - 1, Math.max(0, Math.floor((z - this.z0) / CELL))) * this.nx + Math.min(this.nx - 1, Math.max(0, Math.floor((x - this.x0) / CELL))); }
  /** Is there a lane anywhere near this box? */
  near(x0: number, z0: number, x1: number, z1: number): boolean { const { nx } = this, TX = Math.ceil(nx / T), a = this.cell(x0, z0), b = this.cell(x1, z1); for (let j = Math.floor(Math.floor(a / nx) / T); j <= Math.floor(Math.floor(b / nx) / T); j++) for (let i = Math.floor((a % nx) / T); i <= Math.floor((b % nx) / T); i++) if (this.tiles[j * TX + i]) return true; return false; }
  /** Cuts the corners in P (along, across, up; `n` of them) down to what lies inside; returns how many are left, in P again. */
  private cut(n: number, axis: number, lim: number, sign: number): number {
    const { P, Q } = this; let m = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = ((i + 1) % n) * 3, da = (P[a + axis]! - lim) * sign, db = (P[b + axis]! - lim) * sign; if (da <= 0) { Q[m * 3] = P[a]!; Q[m * 3 + 1] = P[a + 1]!; Q[m * 3 + 2] = P[a + 2]!; m++; } if (da <= 0 !== db <= 0) { const t = da / (da - db); for (let k = 0; k < 3; k++) Q[m * 3 + k] = P[a + k]! + (P[b + k]! - P[a + k]!) * t; m++; } }
    for (let i = 0; i < m * 3; i++) P[i] = Q[i]!; return m;
  }
  /** Nothing of these things reaches into anybody's way. */
  free(things: readonly Thing[]): boolean { let hit = false; for (const t of things) { this.meet(t, () => (hit = true)); if (hit) return false; } return true; }
  /** Calls back for every piece of a thing that is in somebody's way, until the answer is true. */
  meet(t: Thing, met: Met): void {
    const { P, px, py, pz, tx, tz, up, lo, hi, start, list, seen, top, nx } = this, m = t.mesh, r = Math.max(Math.hypot(m.min[0]!, m.min[2]!), Math.hypot(m.max[0]!, m.max[2]!), Math.hypot(m.min[0]!, m.max[2]!), Math.hypot(m.max[0]!, m.min[2]!)) * t.sx; if (r < 300 && !this.near(t.x - r, t.z - r, t.x + r, t.z + r)) return;
    const n = m.pos.length / m.stride, floor = /^ground/.test(t.what) ? KERB : DIRT, long = STEP / 2 + 0.01, q = [0, 0, 0]; if (this.W.length < n * 3) this.W = new Float32Array(n * 3); const W = this.W; for (let i = 0; i < n; i++) { place(t, i, q); W[i * 3] = q[0]!; W[i * 3 + 1] = q[1]!; W[i * 3 + 2] = q[2]!; }
    for (let k = 0; k < m.idx.length; k += 3) {
      const a = m.idx[k]! * 3, b = m.idx[k + 1]! * 3, c = m.idx[k + 2]! * 3, ay = W[a + 1]!, by = W[b + 1]!, cy = W[c + 1]!, y1 = Math.max(ay, by, cy); if (y1 < DIRT) continue; const y0 = Math.min(ay, by, cy), ax = W[a]!, az = W[a + 2]!, bx = W[b]!, bz = W[b + 2]!, cx = W[c]!, cz = W[c + 2]!;
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz), from = this.cell(x0, z0), to = this.cell(x1, z1), wide = x1 - x0 > 30 || z1 - z0 > 30, stamp = ++this.stamp;
      for (let j = Math.floor(from / nx); j <= Math.floor(to / nx); j++) for (let c0 = j * nx + (from % nx); c0 <= j * nx + (to % nx); c0++) {
        const s0 = start[c0]!, s1 = start[c0 + 1]!; if (s0 === s1 || (wide && !touches(ax, az, bx, bz, cx, cz, this.x0 + ((c0 % nx) + 0.5) * CELL, this.z0 + (j + 0.5) * CELL, CELL * 1.6))) continue;
        for (let s = s0; s < s1; s++) {
          const i = list[s]!; if (seen[i] === stamp) continue; seen[i] = stamp; const Y = py[i]!; if (y1 < Y + floor - 0.05 || y0 > Y + top + 0.05) continue;
          const ox = px[i]!, oz = pz[i]!, dx = tx[i]!, dz = tz[i]!, sl = up[i]!, l = lo[i]!, h = hi[i]!;
          P[0] = (ax - ox) * dx + (az - oz) * dz; P[3] = (bx - ox) * dx + (bz - oz) * dz; P[6] = (cx - ox) * dx + (cz - oz) * dz; if (Math.min(P[0]!, P[3]!, P[6]!) > long || Math.max(P[0]!, P[3]!, P[6]!) < -long) continue;
          P[1] = -(ax - ox) * dz + (az - oz) * dx; P[4] = -(bx - ox) * dz + (bz - oz) * dx; P[7] = -(cx - ox) * dz + (cz - oz) * dx; if (Math.min(P[1]!, P[4]!, P[7]!) > h || Math.max(P[1]!, P[4]!, P[7]!) < l) continue;
          P[2] = ay - Y - sl * P[0]!; P[5] = by - Y - sl * P[3]!; P[8] = cy - Y - sl * P[6]!;
          let g = this.cut(3, 0, long, 1); if (g) g = this.cut(g, 0, -long, -1); if (g) g = this.cut(g, 1, h, 1); if (g) g = this.cut(g, 1, l, -1); if (g) g = this.cut(g, 2, top, 1); if (g) g = this.cut(g, 2, floor, -1); if (!g) continue;
          let c1 = 1e9, c2 = -1e9, u0 = 1e9, u1 = -1e9, w = 0; for (let v = 0; v < g; v++) { const c = P[v * 3 + 1]!; if (Math.abs(c) < Math.abs(P[w * 3 + 1]!)) w = v; c1 = Math.min(c1, c); c2 = Math.max(c2, c); u0 = Math.min(u0, P[v * 3 + 2]!); u1 = Math.max(u1, P[v * 3 + 2]!); }
          const mid = c1 < 0 && c2 > 0 ? 0 : Math.abs(P[w * 3 + 1]!); if (met(i, mid, mid ? P[w * 3 + 1]! : 0, P[w * 3]!, u0, u1)) return;
        }
      }
    }
  }
}
/** Side of the tiles, in cells, with which everything is passed over that stands nowhere near a lane. */
const T = 8;

export function drive(streets: StreetsFile, scene: Scene, ask: Ask): Drive {
  const w = new Ways(streets, ask), { net, px, pz, py, tx, tz, el } = w, spots = new Map<string, Spot>();
  scene.things.forEach((t, ti) => {
    const big = t.mesh.max[0]! - t.mesh.min[0]! > 20 || t.mesh.max[2]! - t.mesh.min[2]! > 20;
    w.meet(t, (i, mid, across, along, u0, u1) => {
      const Y = py[i]!, x = px[i]! + tx[i]! * along - tz[i]! * across, z = pz[i]! + tz[i]! * along + tx[i]! * across, key = big ? `${t.what}|${Math.floor(x / 2)}|${Math.floor(z / 2)}|${Math.round(Y / 4)}` : String(ti);
      let e = spots.get(key); if (!e) spots.set(key, (e = { t, x, z, mid: 1e9, y0: 1e9, y1: -1e9, road: Y, lanes: new Set(), n: 0, big })); e.n++; e.lanes.add(el[i]!); if (mid < e.mid) { e.mid = mid; e.x = x; e.z = z; e.road = Y; } e.y0 = Math.min(e.y0, u0); e.y1 = Math.max(e.y1, u1);
    });
  });
  const hits: Hit[] = [], leaves: Hit[] = [], done = new Set<string>();
  for (const [key, e] of spots) { // neighbouring squares of one large thing are one place
    if (done.has(key)) continue; done.add(key); const all = [e]; if (e.big) for (let i = 0, keys = [key]; i < keys.length; i++) { const [w, a, b, y] = keys[i]!.split('|') as [string, string, string, string]; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const k = `${w}|${+a + u}|${+b + v}|${y}`, o = spots.get(k); if (o && !done.has(k)) { done.add(k); keys.push(k); all.push(o); } } }
    const best = all.reduce((p, o) => (o.mid < p.mid ? o : p)), far = (o: Spot) => all.reduce((p, c) => (Math.hypot(c.x - o.x, c.z - o.z) > Math.hypot(p.x - o.x, p.z - o.z) ? c : p)), one = far(best), two = far(one);
    (/leaves/.test(e.t.what) ? leaves : hits).push({ what: e.t.what, of: e.t.of, x: best.x, z: best.z, mid: best.mid, y0: Math.min(...all.map((o) => o.y0)), y1: Math.max(...all.map((o) => o.y1)), road: best.road, lanes: [...new Set(all.flatMap((o) => [...o.lanes]))], from: [one.x, one.z], to: [two.x, two.z], n: all.reduce((s, o) => s + o.n, 0) });
  }
  return { net, metres: w.metres, hits, leaves, flaws: ask.bikes ? [] : wheels(w, scene.things.find((t) => t.what.startsWith('ground'))!.mesh), ends: ask.bikes ? [] : deadEnds(net, ask) };
}
interface Spot { t: Thing; x: number; z: number; mid: number; y0: number; y1: number; road: number; lanes: Set<number>; n: number; big: boolean }

/** Does a triangle come within r of a point? For long thin ones, whose box covers half the town. */
function touches(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, x: number, z: number, r: number): boolean {
  const s = (px: number, pz: number, qx: number, qz: number) => { const L = Math.hypot(qx - px, qz - pz) || 1; return ((x - px) * (qz - pz) - (z - pz) * (qx - px)) / L; }, a = s(ax, az, bx, bz), b = s(bx, bz, cx, cz), c = s(cx, cz, ax, az); return Math.min(a, b, c) > -r || Math.max(a, b, c) < r;
}

/** What lies below both wheels and the middle of the car: is it a road, and is it where the car thinks it is? */
function wheels(r: Ways, g: Mesh): Flaw[] {
  const { x0: X0, z0: Z0 } = r, S = g.stride, C = 4, W = Math.ceil((r.nx * CELL) / C), H = Math.ceil((r.nz * CELL) / C), cells = new Map<number, number[]>(), p = g.pos, flaws: Flaw[] = [], at = (x: number, z: number) => Math.floor((z - Z0) / C) * W + Math.floor((x - X0) / C), used = new Uint8Array(W * H);
  for (let i = 0; i < r.N; i++) for (const [a, b] of [[0, 0], [2, 2], [-2, 2], [2, -2], [-2, -2]] as const) used[at(r.px[i]! + a, r.pz[i]! + b)] = 1;
  for (let i = 0; i < g.idx.length; i += 3) {
    const a = g.idx[i]! * S, b = g.idx[i + 1]! * S, c = g.idx[i + 2]! * S, area = (p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[c]! - p[a]!) * (p[b + 2]! - p[a + 2]!); if (area > -1e-7) continue; // only what faces up
    const x0 = Math.min(p[a]!, p[b]!, p[c]!), x1 = Math.max(p[a]!, p[b]!, p[c]!), z0 = Math.min(p[a + 2]!, p[b + 2]!, p[c + 2]!), z1 = Math.max(p[a + 2]!, p[b + 2]!, p[c + 2]!), wide = x1 - x0 > 30 || z1 - z0 > 30;
    for (let j = Math.max(0, Math.floor((z0 - Z0) / C)); j <= Math.min(H - 1, Math.floor((z1 - Z0) / C)); j++) for (let k = Math.max(0, Math.floor((x0 - X0) / C)); k <= Math.min(W - 1, Math.floor((x1 - X0) / C)); k++) { const n = j * W + k; if (!used[n] || (wide && !touches(p[a]!, p[a + 2]!, p[b]!, p[b + 2]!, p[c]!, p[c + 2]!, X0 + (k + 0.5) * C, Z0 + (j + 0.5) * C, C * 0.75))) continue; const l = cells.get(n); if (l) l.push(i); else cells.set(n, [i]); }
  }
  /** Height and kind of the highest surface from 60 cm above `y` down to 1.2 m below. */
  const below = (x: number, z: number, y: number): [number, number] | null => {
    let best = -1e9, kind = -1; for (const i of cells.get(at(x, z)) ?? []) {
      const a = g.idx[i]! * S, b = g.idx[i + 1]! * S, c = g.idx[i + 2]! * S, ax = p[a]!, az = p[a + 2]!, bx = p[b]!, bz = p[b + 2]!, cx = p[c]!, cz = p[c + 2]!, area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area, v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area, w = 1 - u - v;
      if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue; const h = u * p[a + 1]! + v * p[b + 1]! + w * p[c + 1]!; if (h < y + 0.6 && h > y - 1.2 && h > best) { best = h; kind = Math.floor(p[a + 5]!); } // (a quarter more says that the ground may slope)
    }
    return kind < 0 ? null : [best, kind];
  };
  let open: Flaw | null = null; const note = (i: number, kind: Flaw['kind'], by: number, on: string): void => { const x = r.px[i]!, z = r.pz[i]!; if (open && open.kind === kind && open.lane === r.el[i] && Math.hypot(open.x1 - x, open.z1 - z) < 1.6) { open.x1 = x; open.z1 = z; open.n++; if (Math.abs(by) > Math.abs(open.by)) { open.by = by; open.on = on; } return; } flaws.push((open = { kind, lane: r.el[i]!, x, z, x1: x, z1: z, by, on, n: 1 })); };
  const hs = new Float32Array(r.N).fill(NaN);
  for (let i = 0; i < r.N; i++) {
    const y = r.py[i]!, two = [-1, 1].map((o) => below(r.px[i]! - r.tz[i]! * o, r.pz[i]! + r.tx[i]! * o, y)), one = below(r.px[i]!, r.pz[i]!, y), all = [one, ...two]; if (one) hs[i] = one[0];
    if (all.some((q) => !q)) { note(i, 'hole', all.filter((q) => !q).length, 'nothing'); continue; }
    const off = all.find((q) => q![1] !== K.Road && q![1] !== K.Deck && q![1] !== K.Track); if (off) { note(i, 'kerb', off[0] - y, KINDS[off[1]] ?? `kind ${off[1]}`); continue; }
    const worst = all.reduce((p, q) => (Math.abs(q![0] - y) > Math.abs(p![0] - y) ? q : p))!; if (Math.abs(worst[0] - y) > FLAT) { note(i, worst[0] > y ? 'sinks' : 'floats', worst[0] - y, KINDS[worst[1]] ?? '?'); continue; }
    if (Math.abs(two[0]![0] - two[1]![0]) > TILT * 2) { note(i, 'tilt', two[0]![0] - two[1]![0], KINDS[two[0]![1]] ?? '?'); continue; }
    if (Math.abs(r.up[i]!) > STEEP) { note(i, 'steep', r.up[i]!, ''); continue; }
    if (i > 0 && r.el[i - 1] === r.el[i] && Math.abs(hs[i]! - hs[i - 1]! - r.up[i]! * STEP) > FLAT) { note(i, 'step', hs[i]! - hs[i - 1]!, KINDS[one![1]] ?? '?'); continue; }
    const back = i - 6; if (back >= 0 && r.el[back] === r.el[i] && Math.abs(r.up[i]! - r.up[back]!) > KINK) note(i, 'kink', r.up[i]! - r.up[back]!, '');
  }
  return flaws;
}

/** Lanes that end in front of nothing, that nobody can get to, or from which nobody gets out again. */
function deadEnds(net: Net, ask: Ask): DeadEnd[] {
  const out: DeadEnd[] = []; for (let i = 0; i < net.nLanes; i++) {
    const f = net.flag[i]!; if (f & (F.Bike | F.Rail) || (ask.high && !(f & F.Elevated))) continue; const a = net.p0[i]!, b = a + net.pn[i]! - 1, add = (kind: DeadEnd['kind'], k: number) => { if (!ask.at || Math.hypot(net.X[k]! - ask.at[0], net.Z[k]! - ask.at[1]) < (ask.radius ?? 60)) out.push({ kind, lane: i, x: net.X[k]!, z: net.Z[k]!, y: net.Y[k]!, len: net.len[i]! }); };
    if (net.outS[i] === net.outS[i + 1] && !(f & F.Exit)) add(net.left[i]! >= 0 || net.right[i]! >= 0 ? 'leads nowhere' : 'ends in nothing', b); else if (net.inS[i] === net.inS[i + 1] && !(f & F.Entry) && net.left[i]! < 0 && net.right[i]! < 0) add('begins in nothing', a);
  }
  return out;
}

if (import.meta.main) {
  const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; }, has = (name: string): boolean => process.argv.includes(`--${name}`), ALL = has('all'), bikes = has('bikes'), at = arg('at')?.split(',').map(Number) as [number, number] | undefined;
  const streets = (await Bun.file(arg('streets') ?? baked('streets.json')).json()) as StreetsFile, scene = await loadScene(streets), ask: Ask = { width: Number(arg('width') ?? (bikes ? 0.66 : 2.6)), tall: Number(arg('tall') ?? (bikes ? 1.9 : 3.4)), margin: Number(arg('margin') ?? (bikes ? 0.04 : 0.1)), bikes, high: has('high'), ...(at ? { at, radius: Number(arg('radius') ?? 60) } : {}) };
  const { net, metres, hits, leaves, flaws, ends } = drive(streets, scene, ask), name = (i: number): string => { const j = net.kind[i] === LANE ? i : net.from[i]!, e = streets.edges[net.edge[j]!]; return `${e?.name || (e?.cls === 'motorway' ? 'ramp' : e?.cls) || 'crossing'}${net.kind[i] === LANE ? '' : ', turning'}`; }, m = (v: number) => v.toFixed(2);
  console.log(`${(metres / 1000).toFixed(1)} km of ${bikes ? 'cycle paths' : 'lanes'} and turns, ${scene.things.length} things; ${bikes ? 'a bicycle' : 'the bus'} is ${ask.width} m wide and ${ask.tall} m high, with ${ask.margin} m to spare`);
  for (const [what, l] of Map.groupBy(hits.sort((a, b) => a.what.localeCompare(b.what) || a.mid - b.mid), (q) => q.what)) { console.log(`  ${what}: ${l.length}`); for (const q of ALL ? l : l.slice(0, 8)) { const L = Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]); console.log(`     (${q.x.toFixed(1)}, ${q.z.toFixed(1)})  ${m(q.mid)} m from the middle, ${m(q.y0)} … ${m(q.y1)} m above the road${q.road > 0.3 ? ` (which is ${m(q.road)} m up)` : ''}${L > 3 ? `, ${L.toFixed(0)} m long` : ''}, ${[...new Set(q.lanes.map(name))].slice(0, 3).join(' + ')}  [${q.of}]`); } if (!ALL && l.length > 8) console.log(`     … ${l.length - 8} more, see --all`); }
  if (leaves.length) console.log(`  (leaves brush against it in ${leaves.length} places, down to ${m(Math.min(...leaves.map((q) => q.y0)))} m)`);
  for (const [kind, l] of Map.groupBy(flaws.sort((a, b) => Math.abs(b.by) - Math.abs(a.by)), (q) => q.kind)) { console.log(`  road ${kind}: ${l.length}`); for (const q of ALL ? l : l.slice(0, 8)) console.log(`     (${q.x.toFixed(1)}, ${q.z.toFixed(1)}) … (${q.x1.toFixed(1)}, ${q.z1.toFixed(1)})  ${kind === 'hole' ? `${q.by} of 3 wheels` : m(q.by)} ${q.on}, ${name(q.lane)}${net.flag[q.lane]! & F.Elevated ? ', elevated' : ''}`); if (!ALL && l.length > 8) console.log(`     … ${l.length - 8} more, see --all`); }
  for (const [kind, l] of Map.groupBy(ends, (q) => q.kind)) { console.log(`  lane ${kind}: ${l.length}`); for (const q of ALL ? l : l.slice(0, 8)) console.log(`     (${q.x.toFixed(1)}, ${q.z.toFixed(1)}) ${q.y.toFixed(1)} m up, ${q.len.toFixed(0)} m long, ${name(q.lane)}`); if (!ALL && l.length > 8) console.log(`     … ${l.length - 8} more, see --all`); }
  const file = arg('json'); if (file) await Bun.write(file, JSON.stringify({ hits: hits.map((q) => ({ ...q, streets: [...new Set(q.lanes.map(name))] })), leaves, flaws: flaws.map((q) => ({ ...q, street: name(q.lane) })), ends: ends.map((q) => ({ ...q, street: name(q.lane) })) }, null, 1));
  const bad = hits.length + flaws.length + ends.length; console.log(bad ? `\n${hits.length} THINGS IN THE WAY, ${flaws.length} FLAWS OF THE ROAD, ${ends.length} LANES THAT LEAD NOWHERE` : '\nevery lane is free'); process.exitCode = bad ? 1 : 0;
}
