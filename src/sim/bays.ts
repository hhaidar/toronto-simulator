/**
 * Places at the kerb where a vehicle stands without being in the way: taxi ranks by the station and before hotels, and loading bays near shop
 * doors. Laid out once from the map: stretches of parking lane and lay-bys that are straight and wide enough, away from stops, hydrants and
 * crossings, with room to pull in and out between parked cars.
 */
import { worldGrid } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { truckRoom } from '../shared/food-trucks.ts';
import { BOARD, TRUCK_SEAT, VAN_SEAT } from '../shared/cab.ts';
import { ENCOUNTER_PLACES } from '../shared/encounter-places.ts';
import { SHEET } from '../shared/sheets.ts';
import type { Doors } from './doors.ts';
import { F, LANE, type Net } from './lanes.ts';
import { DIMS, VT } from './types.ts';
import { Buckets, clamp, csr, hypot } from './util.ts';
import type { Walk } from './walk.ts';
import { downtown } from '../shared/sheets.ts';

export interface Bays {
  n: number;
  /** Taxis that fit in a row; 0: a loading bay for one vehicle. */ taxis: Uint8Array;
  /** The lane beside it, where on that lane the front bumper of the first vehicle stands, and how far the kerb is from the lane's path, right positive. */
  el: Int32Array; s: Float32Array; kerb: Float32Array;
  /** Length of the longest vehicle that a loading bay is made for. */ long: Float32Array;
  /** PLACES for each rank: how much closer to its kerb a taxi stands at this place so that one gets in straight from the sidewalk, or -1 if nobody can. */ hug: Float32Array;
  /** Doors to deliver to, nearest first. */ doorS: Int32Array; doorL: Int32Array;
  /** Nobody else may park here: x, z of circles with radius KEEP. */ keep: Float32Array;
}
export const KEEP = 3.3;
/** Length of kerb per taxi, and the most of them in one rank. */ export const SPACE = 6.3; export const PLACES = 7;
/** Metres driven while swinging in and out per metre sideways: at least MIN of them. */ const SWING = 4.9, MIN = 13;
/** Metres along the lane in which a vehicle moves `off` metres over to the kerb, or back. */
export const swingIn = (off: number, long: number): number => Math.max(MIN, SWING * Math.abs(off)) + (long > 7 ? 3 : 0);
/** Pieces of a bike share station (tools/data/bikeshare.ts). Most stand on the pavement, some in the parking lane; nobody gets out in front of either. */
export const STATION = /^bike_(share|ebike|dock|kiosk|map|smart)$/;
/** Room between the body and the kerb, and between the body and the path of those who drive past (they keep a little to the other side, see Traffic.beside). */ const KERB = 0.28, PASS = 1.02; /** From the body to the middle of a streetcar track. */ const RAIL = 1.65;
/** How far to the side of the lane's path a body stands. */
export const berth = (kerb: number, wide: number): number => Math.sign(kerb) * (Math.abs(kerb) - KERB - wide / 2);
/** Union Station and the hotel across the street have no shop door: a place before each, and how many taxis wait there. */
const GRAND = downtown([{ x: -60, z: 160, far: 100, taxis: 7 }, { x: -100, z: 134, far: 70, taxis: 4 }]);
/** How far a driver carries a parcel, and metres of street per loading bay. */ const CARRY = 30, EVERY = 46;

/** Kerbs as line pieces in cells, to measure exactly how far away they are. */
class Kerbs {
  private readonly start: Int32Array; private readonly list: Int32Array; private readonly p: Float32Array; private readonly g = worldGrid(8, 320); private readonly n = this.g.w;
  constructor(s: StreetsFile, readonly net: Net) {
    const P: number[] = [], cells: number[][] = Array.from({ length: this.n * this.g.h }, () => []);
    for (const r of s.road.flatMap((q) => [q.outer, ...(q.holes ?? [])])) for (let i = 0; i < r.length; i += 2) {
      const k = (i + 2) % r.length, a = P.length >> 2; P.push(r[i]!, r[i + 1]!, r[k]!, r[k + 1]!);
      for (let j = this.row(Math.min(r[i + 1]!, r[k + 1]!)); j <= this.row(Math.max(r[i + 1]!, r[k + 1]!)); j++) for (let c = this.col(Math.min(r[i]!, r[k]!)); c <= this.col(Math.max(r[i]!, r[k]!)); c++) cells[j * this.n + c]!.push(a);
    }
    this.p = Float32Array.from(P); const c = csr(cells); this.start = c.start; this.list = c.list;
  }
  private col(x: number): number { return clamp(Math.floor((x - this.g.x0) / this.g.cell), 0, this.n - 1); }
  private row(z: number): number { return clamp(Math.floor((z - this.g.z0) / this.g.cell), 0, this.g.h - 1); }
  /** Metres from x, z in direction dx, dz to the edge of the asphalt, at most `far`. */
  ray(x: number, z: number, dx: number, dz: number, far: number): number {
    const p = this.p, road = this.net.road; let from = 0;
    for (let t = 0; t < 4; t++) {
      let d = far; const x1 = x + dx * far, z1 = z + dz * far;
      for (let j = this.row(Math.min(z, z1)); j <= this.row(Math.max(z, z1)); j++) for (let c = this.col(Math.min(x, x1)); c <= this.col(Math.max(x, x1)); c++) for (let k = this.start[j * this.n + c]!; k < this.start[j * this.n + c + 1]!; k++) {
        const o = this.list[k]! * 4, ax = p[o]! - x, az = p[o + 1]! - z, ex = p[o + 2]! - p[o]!, ez = p[o + 3]! - p[o + 1]!, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue;
        const u = (ax * ez - az * ex) / D, w = (ax * dz - az * dx) / D; if (u > from + 1e-3 && u < d && w >= -1e-4 && w <= 1.0001) d = u;
      }
      if (d >= far || !(road.at(x + dx * (d + 0.4), z + dz * (d + 0.4)) && road.at(x + dx * (d + 0.9), z + dz * (d + 0.9)))) return d; from = d; // (two pieces of asphalt meet here)
    }
    return far;
  }
}

/** One side of a lane, metre by metre: how far the kerb is from its path (0: nobody may stand here), and the point on the path. */
interface Side { el: number; sg: 1 | -1; kerb: Float32Array; x: Float32Array; z: Float32Array; rx: Float32Array; rz: Float32Array }

/** Can somebody walk straight from one place on the sidewalk to another, going round a tree or a bin at most? */
export function straight(w: Walk, x0: number, z0: number, x1: number, z1: number): boolean {
  const D = hypot(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / D, dz = (z1 - z0) / D; let solid = 0;
  for (let d = 0; d <= D; d += 0.25) {
    for (const o of [0, -0.3, 0.3]) { const x = x0 + dx * d - dz * o, z = z0 + dz * d + dx * o; if (w.noGo.at(x, z) || w.net.road.at(x, z)) return false; }
    if (w.bump(x0 + dx * d, z0 + dz * d, 0.15)) { if (++solid > 4) return false; } else solid = 0;
  }
  return true;
}

export function layBays(s: StreetsFile, net: Net, walk: Walk, doors: Doors, decks: readonly (readonly [number, number, number])[] = []): Bays {
  const kerbs = new Kerbs(s, net), sides: Side[] = [], road = net.road, rx: number[] = [], rz: number[] = [];
  for (const l of s.tram) for (let i = 2; i < l.length; i += 2) { const dx = l[i]! - l[i - 2]!, dz = l[i + 1]! - l[i - 1]!, m = Math.max(1, Math.ceil(hypot(dx, dz))); for (let k = 0; k < m; k++) { rx.push(l[i - 2]! + (dx * k) / m); rz.push(l[i - 1]! + (dz * k) / m); } }
  const rails = new Buckets(rx, rz, rx.length, 4);
  // where nobody may stand: stops, hydrants, crossings, and whatever takes up a piece of the parking lane
  const no: { x: number; z: number; r: number }[] = [...s.stops.filter((q) => q.kind !== 'subway').map((q) => ({ x: q.x, z: q.z, r: 15 })), ...s.furniture.flatMap((q) => (q[0] === 'hydrant' ? [{ x: q[1], z: q[2], r: 3.4 }] : STATION.test(q[0]) ? [{ x: q[1], z: q[2], r: 3 }] : q[0] === 'food_truck' ? truckRoom(q[1], q[2], q[3]).map(([x, z, r]) => ({ x, z, r })) : q[0] !== 'manhole' && q[0] !== 'pigeon' && q[0] !== 'gull' && road.at(q[1], q[2]) ? [{ x: q[1], z: q[2], r: 2.6 }] : []))];
  for (const [x, z, r] of decks) no.push({ x, z, r: r + 4 }); // (cars are longer than the circle)
  for (const q of net.crossings) no.push({ x: q.ax + q.dx * q.k0, z: q.az + q.dz * q.k0, r: 7 }, { x: q.ax + q.dx * q.k1, z: q.az + q.dz * q.k1, r: 7 });
  const never = new Buckets(no.map((q) => q.x), no.map((q) => q.z), no.length, 15), need = new Float32Array(net.X.length); for (let i = 0; i < net.n; i++) if (!(net.flag[i]! & F.Elevated)) need.fill(net.flag[i]! & F.Bike ? 0.35 : PASS, net.p0[i]!, net.p0[i]! + net.pn[i]!);
  const paths = new Buckets(net.X, net.Z, net.X.length, 4), forbidden = (x: number, z: number) => never.some(x, z, 15, (i) => { const m = no[i]!; return (m.x - x) ** 2 + (m.z - z) ** 2 < m.r * m.r; });
  for (let el = 0; el < net.nLanes; el++) {
    const e = s.edges[net.edge[el]!]!, L = net.len[el]!; if (net.kind[el] !== LANE || net.flag[el]! & (F.Bike | F.Rail | F.Elevated | F.Trap) || L < 34 || e.bike || e.cls === 'motorway' || e.cls === 'service' || e.cls === 'pedestrian') continue;
    for (const sg of [1, -1] as const) {
      if (sg > 0 ? net.right[el]! >= 0 : net.left[el]! >= 0 || net.opp[el]! >= 0 || (e.fwd > 0 && e.back > 0)) continue;
      const m = Math.floor(L) + 1, q: Side = { el, sg, kerb: new Float32Array(m), x: new Float32Array(m), z: new Float32Array(m), rx: new Float32Array(m), rz: new Float32Array(m) };
      for (let k = 0; k < m; k++) { point(net, el, k, P); q.x[k] = P[0]!; q.z[k] = P[1]!; q.rx[k] = -P[3]! * sg; q.rz[k] = P[2]! * sg; const d = kerbs.ray(P[0]!, P[1]!, q.rx[k]!, q.rz[k]!, 9), o = d - 1.3; const mid = (w: number): boolean => road.at(P[0]! + q.rx[k]! * w, P[1]! + q.rz[k]! * w); q.kerb[k] = d < PASS + 1.8 || d > 8 || !mid(0) || !mid(d - 0.7) || forbidden(P[0]! + q.rx[k]! * o, P[1]! + q.rz[k]! * o) ? 0 : d; }
      if (q.kerb.some((d) => d > 0)) sides.push(q);
    }
  }
  /** Distance of the kerb for a body `long` × `wide` whose front stands at k, or 0 if it does not fit there with way in and out. */
  const fits = (q: Side, k: number, long: number, wide: number): number => {
    const a = Math.floor(k - long), m = q.kerb.length; if (a < 0 || k >= m) return 0; let near = 1e9, far = 0; for (let i = a; i <= k; i++) { const d = q.kerb[i]!; if (!d) return 0; near = Math.min(near, d); far = Math.max(far, d); }
    const off = near - KERB - wide / 2; if (far - near > 0.55 || off - wide / 2 < PASS) return 0;
    // no post, tree or pillar right beside the body, and room for a streetcar to pass
    for (let i = a; i <= k; i++) { const x = q.x[i]! + q.rx[i]! * off, z = q.z[i]! + q.rz[i]! * off, r = wide / 2 + RAIL; if (walk.bump(x, z, wide / 2 + 0.4) || rails.some(x, z, r, (j) => (rx[j]! - x) ** 2 + (rz[j]! - z) ** 2 < r * r)) return 0; }
    for (let i = a; i <= k; i++) for (let w = -1; w <= 1; w += 0.5) { const o = off + (w * wide) / 2, x = q.x[i]! + q.rx[i]! * o, z = q.z[i]! + q.rz[i]! * o; if (paths.some(x, z, PASS, (j) => (net.X[j]! - x) ** 2 + (net.Z[j]! - z) ** 2 < need[j]! ** 2)) return 0; }
    // on the way in and out the asphalt has to be as wide as the body needs it
    const D = swingIn(off, wide > 2.3 ? 7.6 : 5.9); if (k - D - 3 < 0 || k + D * 0.7 > m - 5) return 0;
    for (let i = 0; i <= D; i++) { const t = i / D, o = off * t * t * t * (t * (t * 6 - 15) + 10) + wide / 2 + 0.08, b = Math.max(0, Math.round(k - 1 - D + i + 1)), c = Math.min(m - 1, Math.round(k + D - i)); for (const j of [b, c]) if (kerbs.ray(q.x[j]!, q.z[j]!, q.rx[j]!, q.rz[j]!, 9) < o) return 0; }
    return near;
  };
  const T = DIMS[VT.Taxi]!, out = { taxis: [] as number[], el: [] as number[], s: [] as number[], kerb: [] as number[], long: [] as number[], hug: [] as number[], doors: [] as number[][], keep: decks.flatMap(([x, z]) => [x, z]) }, taken = new Map<Side, [number, number][]>();
  const free = (q: Side, a: number, b: number): boolean => !(taken.get(q) ?? []).some(([c, d]) => a < d && b > c);
  const add = (q: Side, k: number, kerb: number, wide: number, long: number, taxis: number, list: number[]): void => {
    // on the way in and out the corners reach into the row of parked cars for about 70 % of the curve
    const off = berth(kerb, wide), D = swingIn(off, taxis ? T.length : long) * 0.72 + 1.3, a = k - Math.max(0, taxis - 1) * SPACE - Math.max(long > 7 || !taxis ? long + 0.4 : 0, D), b = k + D; taken.set(q, [...(taken.get(q) ?? []), [a, b]]);
    out.taxis.push(taxis); out.el.push(q.el); out.s.push(k); out.kerb.push(kerb * q.sg); out.long.push(long); out.doors.push(list); const m = q.kerb.length; for (let i = Math.max(0, a); ; i = Math.min(b, i + 2.5)) { const j = clamp(Math.round(i), 0, m - 1); out.keep.push(q.x[j]! + q.rx[j]! * off, q.z[j]! + q.rz[j]! * off); if (i >= b) break; }
  };

  /** For a taxi whose front stands at k: Bays.hug. The kerb is seldom quite parallel to the lane, so the whole rank keeps to the narrowest spot. */
  const hug = (q: Side, k: number, kerb: number): number => {
    const off = kerb - KERB - T.width / 2, mid = k - T.length / 2, ray = (z: number): number => { point(net, q.el, mid - z, P); return kerbs.ray(P[0]!, P[1]!, -P[3]! * q.sg, P[2]! * q.sg, 9) - off; }; let far = 0, near = 9;
    for (let z = BOARD.at[1] - 0.45; z <= BOARD.at[1] + 0.4; z += 0.15) far = Math.max(far, ray(z)); for (let z = -T.length / 2; z <= T.length / 2; z += 0.35) near = Math.min(near, ray(z));
    const by = clamp(far - BOARD.kerb + 0.04, 0, near - T.width / 2 - 0.07); return far - by > BOARD.kerb + 0.05 ? -1 : by;
  };

  // --- taxis: the best stretch within sight of the door, on the side of the street where the door is
  const ranks = [...GRAND, ...Array.from({ length: doors.n }, (_, i) => i).filter((i) => doors.hotel[i]).map((i) => ({ x: doors.x[i]! + doors.nx[i]! * 3, z: doors.z[i]! + doors.nz[i]! * 3, far: 46, taxis: 3 }))];
  for (const r of ranks) {
    let best = 0, bq: Side | null = null, bk = 0, bd = 0, bn = 0;
    for (const q of sides) {
      if (hypot(net.cx[q.el]! - r.x, net.cz[q.el]! - r.z) > net.cr[q.el]! + r.far) continue;
      for (let k = 14; k < q.kerb.length - 8; k++) {
        if (!q.kerb[k]) continue; const dx = r.x - q.x[k]!, dz = r.z - q.z[k]!, d = hypot(dx, dz); if (d > r.far || dx * q.rx[k]! + dz * q.rz[k]! < 1) continue;
        let n = 0, d1 = 0; for (let c = r.taxis; c > 0; c--) { d1 = fits(q, k, (c - 1) * SPACE + T.length, T.width); if (d1 && free(q, k - c * SPACE - 8, k + 8)) { n = c; break; } } if (!n) continue;
        const mid = Math.max(0, Math.round(k - (n * SPACE) / 2)), score = n * 16 - hypot(r.x - q.x[mid]!, r.z - q.z[mid]!) + 40; if (score > best) { best = score; bq = q; bk = k; bd = d1; bn = n; }
      }
    }
    if (!bq) continue; const at = out.el.length * PLACES; add(bq, bk, bd, T.width, (bn - 1) * SPACE + T.length, bn, []); for (let k = 0; k < PLACES; k++) out.hug[at + k] = k < bn ? hug(bq, bk - k * SPACE, bd) : -1;
  }

  // --- parcels: where most doors are close by and the driver can walk straight to them
  /** Beside the cabin: is there room for whoever gets in and out, and for the door? */
  const room = (q: Side, k: number, kerb: number, truck: boolean): boolean => {
    const D = DIMS[truck ? VT.BoxTruck : VT.Van]!, { at: [x, z], leaf } = truck ? TRUCK_SEAT : VAN_SEAT, off = kerb - KERB - D.width / 2;
    const clear = (a: number, b: number, r: number): boolean => { point(net, q.el, k - D.length / 2 - b, P); const o = (off + a) * q.sg, X = P[0]! - P[3]! * o, Z = P[1]! + P[2]! * o; return !walk.bump(X, Z, r) && !walk.noGo.at(X, Z); }; return clear(x, z, 0.3) && clear(x + 0.42, z + 0.42, 0.27) && clear(leaf[0], leaf[1], 0.22);
  };
  const byDoor = new Buckets(doors.x, doors.z, doors.n, 16), bays: { q: Side; k: number; kerb: number; long: number; wide: number; list: number[]; score: number }[] = [];
  for (const q of sides) for (let k = 16; k < q.kerb.length - 8; k += 3) {
    if (!q.kerb[k]) continue; let V: { length: number; width: number } = DIMS[VT.BoxTruck]!, kerb = fits(q, k, V.length, V.width); if (kerb && !room(q, k, kerb, true)) kerb = 0; if (!kerb) { V = DIMS[VT.Van]!; kerb = fits(q, k, V.length, V.width); } if (!kerb || !room(q, k, kerb, false)) continue;
    const r = Math.max(0, Math.round(k - V.length)), x = q.x[r]! + q.rx[r]! * (kerb + 0.6), z = q.z[r]! + q.rz[r]! * (kerb + 0.6), list: [number, number][] = [];
    byDoor.some(x, z, CARRY, (i) => { const fx = doors.x[i]! + doors.nx[i]! * 0.7, fz = doors.z[i]! + doors.nz[i]! * 0.7, d = hypot(fx - x, fz - z); if (d < CARRY && (fx - x) * q.rx[r]! + (fz - z) * q.rz[r]! > 0.4 && straight(walk, x, z, fx, fz)) list.push([d, i]); return false; });
    if (list.length) { list.sort((a, b) => a[0] - b[0]); bays.push({ q, k, kerb, long: V.length, wide: V.width, list: list.slice(0, 6).map((e) => e[1]), score: list.slice(0, 6).reduce((n, [d]) => n + 1 - (0.6 * d) / CARRY, 0) + (V.length > 7 ? 0.5 : 0) }); }
  }
  // the cars of the rare encounters stand at certain places (shared/encounter-places.ts): their bays first, or a change of the map far away moves the whole row along by some metres, and nobody comes there any more
  const cars = ENCOUNTER_PLACES.flatMap((p) => (p.car && (p.sheet ?? 'downtown') === SHEET.id ? [p.car] : [])); for (const b of bays) { const m = Math.max(0, Math.round(b.k - DIMS[VT.Suv]!.length / 2)), off = b.kerb - KERB - DIMS[VT.Suv]!.width / 2, x = b.q.x[m]! + b.q.rx[m]! * off, z = b.q.z[m]! + b.q.rz[m]! * off; if (cars.some(([X, Z]) => hypot(x - X, z - Z) < 1.6)) b.score += 100; }
  bays.sort((a, b) => b.score - a.score || a.q.el - b.q.el || a.k - b.k);
  for (const c of bays) if (free(c.q, c.k - Math.max(EVERY / 2, c.long + 12), c.k + EVERY / 2)) add(c.q, c.k, c.kerb, c.wide, c.long, 0, c.list);
  const c = csr(out.doors); return { n: out.el.length, taxis: Uint8Array.from(out.taxis), el: Int32Array.from(out.el), s: Float32Array.from(out.s), kerb: Float32Array.from(out.kerb), long: Float32Array.from(out.long), hug: Float32Array.from({ length: out.el.length * PLACES }, (_, i) => out.hug[i] ?? -1), doorS: c.start, doorL: c.list, keep: Float32Array.from(out.keep) };
}
const P = new Float64Array(4);
/** Point and direction on a lane at arc length s. */
function point(n: Net, el: number, s: number, out: Float64Array): void {
  const o = n.p0[el]!, m = n.pn[el]!, f = clamp(s / n.ds[el]!, 0, m - 1.0001), i = Math.floor(f), t = f - i, a = o + i, b = a + 1, c = Math.max(o, a - 1), d = Math.min(o + m - 1, b + 1), dx = n.X[d]! - n.X[c]!, dz = n.Z[d]! - n.Z[c]!, l = hypot(dx, dz) || 1;
  out[0] = n.X[a]! + (n.X[b]! - n.X[a]!) * t; out[1] = n.Z[a]! + (n.Z[b]! - n.Z[a]!) * t; out[2] = dx / l; out[3] = dz / l;
}
