/**
 * The way up to the bars on the roofs (src/shared/roof-bars.ts) for whoever comes on foot. Beside the real door of each house hangs a plate; whoever stands before it can ride up while the bar
 * is open, and comes down again from the doors at the top. Nobody lists these places: they are found like shops.
 * The ride is short: doors of steel close over the picture, a number counts the floors, and meanwhile the visitor is put up there or back on the pavement.
 * Nobody can fall, get stuck or stand in a table: a terrace is a map in squares of 10 cm, made from the models that really stand there now, with the way to the next thing in every square.
 */
import { Kit, toModel, type PropSpec } from '../models/props/kit.ts';
import { PATIO_PROPS } from '../models/props/patio.ts';
import { ROOF_PROPS } from '../models/props/roof-bar.ts';
import { liftDoors, plate } from '../models/props/roof-lift.ts';
import { STAGES } from '../models/props/roof-stages.ts';
import type { Geo } from '../core/geo.ts';
import type { MetroSound } from '../audio/under.ts';
import type { BuildingRec } from '../shared/city-types.ts';
import { downtown } from '../shared/sheets.ts';
import type { EnvState } from '../shared/env.ts';
import { patioSeason } from '../shared/patios-types.ts';
import { ROOF_BARS, roofBusy, type RoofBar } from '../shared/roof-bars.ts';
import { frontOf } from '../shared/shops.ts';
import { barOn, covers } from '../world/covers.ts';
import type { PlacedShop } from '../world/fronts.ts';
import type { Objects } from '../world/objects.ts';
import type { Carrier } from '../world/relief.ts';
import type { RoofBars, Terrace } from '../world/roof-bars.ts';
import type { Footing, Ledge } from './collide.ts';
import type { Player } from './player.ts';

interface Way {
  bar: string; /** The shop front whose door it is; without one, or if there is none of that name any more, it is `at`. */ shop?: string;
  /** Middle of the door in the street, and where it looks. */ at: readonly [x: number, z: number, nx: number, nz: number]; /** half its width */ half: number; street: string;
  /** On the plate; how many floors the lift counts, and whether its last one is called R. */ floor: string; count: number; roof?: true;
  /** The doors up there: metres from the middle of the plan, height over the roof, where they look (0 = north), how deep their house is (0 = they stand against a wall). */ top: readonly [x: number, z: number, y: number, yaw: number, house: number]; /** metres before them where one gets out */ out?: number;
}
const N = 0, S = Math.PI, W = Math.PI / 2, E = -Math.PI / 2;
/** Doors and floors: docs/credits/rooftops.md. Where the lift arrives is ours, at a wall or in a corner that is free. */
export const WAYS: readonly Way[] = downtown<Way>([
  { bar: 'Lavelle', shop: 'Lavelle', at: [-1676.81, -157.77, 0, -1], half: 0.95, street: 'King Street', floor: 'LEVEL 16', count: 16, top: [-28.0, -4.7, 0, E, 0] },
  { bar: 'KŌST', shop: 'KŌST', at: [-917.65, -90.49, 1, 0], half: 0.53, street: 'Blue Jays Way', floor: 'LEVEL 44', count: 44, top: [0.72, -3.68, 0.06, S, 0], out: 1.05 },
  { bar: "Harriet's Rooftop", shop: '1 Hotel', at: [-1745.04, -35.7, 0, 1], half: 0.95, street: 'Wellington Street', floor: 'LEVEL 16', count: 16, top: [-3.1, 2.82, 0, S, 0] },
  { bar: 'The Porch', shop: "Rock 'N' Horse Saloon", at: [-585.55, -314.83, 0, 1], half: 0.95, street: 'Adelaide Street', floor: 'ROOF', count: 4, roof: true, top: [-7.3, -1.5, 0.35, E, 1.45] },
  { bar: 'Sky Yard', shop: 'The Drake Hotel', at: [-3485.83, -598.81, 0, 1], half: 0.95, street: 'Queen Street', floor: 'LEVEL 2', count: 2, top: [9.5, 2.7, 0.06, W, 1.5] },
  { bar: 'Valerie', at: [-2800.5, 794.2, 1, -0.07], half: 0.95, street: 'the street', floor: 'ROOF', count: 29, roof: true, top: [-5.88, -17.9, 0, E - 0.068, 0] },
  { bar: 'Victor Rooftop', shop: 'Rooftop at Le Germain Mercer', at: [-815.48, -89.11, 0, 1], half: 0.53, street: 'Mercer Street', floor: 'LEVEL 11', count: 11, top: [10.88, -5.5, 0.06, E, 0], out: 1.35 },
  { bar: 'Bar Caña', shop: 'Delta Hotels', at: [-363.23, 351.12, -1, 0], half: 0.95, street: 'Lower Simcoe Street', floor: 'LEVEL 4', count: 4, top: [-10, -18.39, 0, S - 0.237, 0] },
  { bar: 'The Chase', at: [283.1, -388.3, 0, 1], half: 0.95, street: 'Temperance Street', floor: 'LEVEL 5', count: 5, top: [16.2, -2.55, 0.1, S, 1.35], out: 1.2 },
  { bar: 'Gusto 101', at: [-1539.42, -251.34, 0, 1], half: 0.53, street: 'Portland Street', floor: 'ROOF', count: 2, roof: true, top: [5.4, 0, 0.06, W, 0], out: 0.9 },
]);

/** Side of a square. How far the rail stands inside the edge of the roof. Between these heights over the floor something is in the way of a body. */
const CELL = 0.1, RAIL = 0.32, SHIN = 0.15, HEAD = 1.9;
/** The ground of one terrace, in the axes of the world. */
export class RoofGround {
  private readonly x0: number; private readonly z0: number; private readonly nx: number; private readonly nz: number;
  /** Height of the floor over the roof; metres to the next thing in the way; can one get there from the lift? */ private readonly up: Float32Array; private readonly gap: Float32Array; private readonly open: Uint8Array;
  /** `models`: what stands there, each with its place. `lift`: a point before its doors. */
  constructor(readonly level: number, house: BuildingRec | undefined, higher: readonly BuildingRec[], box: readonly [number, number, number, number], floor: Geo, at: readonly [number, number], models: readonly { g: Geo; x: number; y: number; z: number; yaw: number }[], water: Geo | null, lift: readonly [number, number]) {
    const ring = house?.outer; let [x0, z0, x1, z1] = box; if (ring) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < ring.length; i += 2) { a = Math.min(a, ring[i]!); c = Math.max(c, ring[i]!); b = Math.min(b, ring[i + 1]!); d = Math.max(d, ring[i + 1]!); } x0 = Math.max(x0, a); z0 = Math.max(z0, b); x1 = Math.min(x1, c); z1 = Math.min(z1, d); }
    this.x0 = x0; this.z0 = z0; const nx = (this.nx = Math.ceil((x1 - x0) / CELL)), nz = (this.nz = Math.ceil((z1 - z0) / CELL)), n = nx * nz, up = (this.up = new Float32Array(n)), shut = new Uint8Array(n), cell = (x: number, z: number) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
    // the roof up to its rail, without what is built higher
    if (ring) { shut.fill(1); this.area(ring, (c) => { shut[c] = 0; }); for (const q of house.holes ?? []) this.area(q, (c) => { shut[c] = 1; }); for (const q of [ring, ...(house.holes ?? [])]) this.along(q, RAIL, (c) => { shut[c] = 1; }); }
    for (const b of higher) this.area(b.outer, (c) => { shut[c] = 1; });
    const each = (g: Geo, x: number, y: number, z: number, yaw: number, most: number, f: (c: number, y: number) => void): void => { // points on all faces, closer together than squares are wide
      const c = Math.cos(yaw), s = Math.sin(yaw), I = g.idx, p = g.pos, T = I.length; for (let t = 0; t < T; t += 3) {
        const a = I[t]! * 3, b = I[t + 1]! * 3, d = I[t + 2]! * 3, ay = p[a + 1]! + y, by = p[b + 1]! + y, dy = p[d + 1]! + y; if (Math.min(ay, by, dy) > most || Math.max(ay, by, dy) < 0.02) continue;
        const ax = p[a]!, az = p[a + 2]!, ux = p[b]! - ax, uy = by - ay, uz = p[b + 2]! - az, vx = p[d]! - ax, vy = dy - ay, vz = p[d + 2]! - az, m = Math.min(1200, Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)) / (CELL * 0.7))));
        for (let q = 0; q <= m; q++) for (let r = 0; r <= m - q; r++) { const lx = ax + (ux * q + vx * r) / m, lz = az + (uz * q + vz * r) / m, k = cell(x + c * lx + s * lz, z - s * lx + c * lz); if (k >= 0) f(k, ay + (uy * q + vy * r) / m); }
      }
    };
    each(floor, at[0], 0, at[1], 0, 0.45, (c, y) => { if (y > up[c]! && y < 0.45) up[c] = y; }); if (water) each(water, at[0], 0, at[1], 0, 1, (c) => { shut[c] = 1; });
    const body = (c: number, y: number) => { const h = y - up[c]!; if (h > SHIN && h < HEAD) shut[c] = 1; }; each(floor, at[0], 0, at[1], 0, HEAD + 0.4, body); for (const m of models) each(m.g, m.x, m.y, m.z, m.yaw, HEAD + 0.4, body);
    this.gap = distances(shut, nx, nz); this.open = new Uint8Array(n); const list: number[] = [], add = (c: number) => { if (!this.open[c] && this.gap[c]! > ROOM) { this.open[c] = 1; list.push(c); } }, home = cell(...lift); if (home >= 0) add(home);
    for (let k = 0; k < list.length; k++) { const c = list[k]!, i = c % nx; if (i) add(c - 1); if (i < nx - 1) add(c + 1); if (c >= nx) add(c - nx); if (c < n - nx) add(c + nx); }
  }
  private area(r: readonly number[], f: (c: number) => void): void {
    for (let j = 0; j < this.nz; j++) { const z = this.z0 + (j + 0.5) * CELL, cut: number[] = []; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const a = r[k + 1]!, b = r[i + 1]!; if (a > z !== b > z) cut.push(r[k]! + ((r[i]! - r[k]!) * (z - a)) / (b - a)); } cut.sort((a, b) => a - b); for (let q = 0; q + 1 < cut.length; q += 2) for (let i = Math.max(0, Math.ceil((cut[q]! - this.x0) / CELL - 0.5)), e = Math.min(this.nx, (cut[q + 1]! - this.x0) / CELL - 0.5); i < e; i++) f(j * this.nx + i); }
  }
  private along(r: readonly number[], w: number, f: (c: number) => void): void {
    for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const ax = r[k]! - this.x0, az = r[k + 1]! - this.z0, dx = r[i]! - r[k]!, dz = r[i + 1]! - r[k + 1]!, l2 = dx * dx + dz * dz || 1; for (let j = Math.max(0, Math.floor((Math.min(az, az + dz) - w) / CELL)), J = Math.min(this.nz - 1, Math.ceil((Math.max(az, az + dz) + w) / CELL)); j <= J; j++) for (let m = Math.max(0, Math.floor((Math.min(ax, ax + dx) - w) / CELL)), M = Math.min(this.nx - 1, Math.ceil((Math.max(ax, ax + dx) + w) / CELL)); m <= M; m++) { const u = (m + 0.5) * CELL - ax, v = (j + 0.5) * CELL - az, t = Math.max(0, Math.min(1, (u * dx + v * dz) / l2)); if (Math.hypot(u - t * dx, v - t * dz) < w) f(j * this.nx + m); } }
  }
  /** Is the point on this terrace, or not further than `far` beside it? */ near(x: number, z: number, far: number): boolean { return x > this.x0 - far && z > this.z0 - far && x < this.x0 + this.nx * CELL + far && z < this.z0 + this.nz * CELL + far; }
  private at(x: number, z: number): number { return Math.max(0, Math.min(this.nz - 1, Math.floor((z - this.z0) / CELL))) * this.nx + Math.max(0, Math.min(this.nx - 1, Math.floor((x - this.x0) / CELL))); }
  floor(x: number, z: number): number { return this.level + this.up[this.at(x, z)]!; }
  /** Metres to the next thing in the way, straight between the middles of the squares. */
  room(x: number, z: number): number {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / CELL - 0.5)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / CELL - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, c = j * this.nx + i, g = this.gap; return (g[c]! * (1 - a) + g[c + 1]! * a) * (1 - b) + (g[c + this.nx]! * (1 - a) + g[c + this.nx + 1]! * a) * b;
  }
  /** Moves a body, which slides along whatever it meets. */
  move(x: number, z: number, dx: number, dz: number, r: number): [number, number] {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05)); for (let k = 0; k < n; k++) {
      let px = x + dx / n, pz = z + dz / n; for (let it = 0; it < 4; it++) { const d = this.room(px, pz); if (d >= r) break; const gx = this.room(px + 0.05, pz) - this.room(px - 0.05, pz), gz = this.room(px, pz + 0.05) - this.room(px, pz - 0.05), l = Math.hypot(gx, gz); if (l < 1e-4) break; const by = Math.min(0.06, r - d + 0.001); px += (gx / l) * by; pz += (gz / l) * by; }
      const d = this.room(px, pz); if (d < r - 0.012 && d <= this.room(x, z)) break; /* no way through: stay */ x = px; z = pz;
    } return [x, z];
  }
  /** The nearest place where one can stand and from where one gets back to the lift. */
  free(x: number, z: number): [number, number] {
    const c0 = this.at(x, z); if (this.open[c0] && this.room(x, z) >= ROOM - 0.02 && this.near(x, z, 0)) return [x, z]; const ci = c0 % this.nx, cj = Math.floor(c0 / this.nx); let best = -1, near = Infinity;
    for (let r = 0; r < Math.max(this.nx, this.nz) && r * r <= near; r++) for (let j = Math.max(0, cj - r); j <= Math.min(this.nz - 1, cj + r); j++) for (let i = ci - r; i <= ci + r; i += Math.abs(j - cj) === r ? 1 : Math.max(1, 2 * r)) { if (i < 0 || i >= this.nx || !this.open[j * this.nx + i]) continue; const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < near) { near = d; best = j * this.nx + i; } }
    return best < 0 ? [x, z] : [this.x0 + ((best % this.nx) + 0.5) * CELL, this.z0 + (Math.floor(best / this.nx) + 0.5) * CELL];
  }
  /** For tests. */ get cells(): { nx: number; nz: number; x0: number; z0: number; up: Float32Array; gap: Float32Array; open: Uint8Array } { const { nx, nz, x0, z0, up, gap, open } = this; return { nx, nz, x0, z0, up, gap, open }; }
}
/** So much room a place needs to count as one: a body and a finger. */ const ROOM = 0.34;
/** Metres from the middle of every square to the edge of the next one that is shut; what lies outside counts as shut. */
function distances(shut: Uint8Array, nx: number, nz: number): Float32Array {
  const F = 1e9, d = new Float32Array(nx * nz), m = Math.max(nx, nz) + 2, f = new Float64Array(m), g = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const line = (n: number): void => { // lower envelope of parabolas (Felzenszwalb and Huttenlocher); f[0] and f[n + 1] lie outside
    let k = 0; v[0] = 0; z[0] = -F; z[1] = F; for (let q = 1; q < n + 2; q++) { if (f[q]! >= F) continue; let s = (f[q]! + q * q - f[v[k]!]! - v[k]! ** 2) / (2 * (q - v[k]!)); while (s <= z[k]!) { k--; s = (f[q]! + q * q - f[v[k]!]! - v[k]! ** 2) / (2 * (q - v[k]!)); } v[++k] = q; z[k] = s; z[k + 1] = F; }
    k = 0; for (let q = 0; q < n + 2; q++) { while (z[k + 1]! < q) k++; g[q] = (q - v[k]!) ** 2 + f[v[k]!]!; }
  };
  for (let i = 0; i < nx; i++) { f[0] = f[nz + 1] = 0; for (let j = 0; j < nz; j++) f[j + 1] = shut[j * nx + i] ? 0 : F; line(nz); for (let j = 0; j < nz; j++) d[j * nx + i] = g[j + 1]!; }
  for (let j = 0; j < nz; j++) { f[0] = f[nx + 1] = 0; for (let i = 0; i < nx; i++) f[i + 1] = d[j * nx + i]!; line(nx); for (let i = 0; i < nx; i++) d[j * nx + i] = Math.max(0, Math.sqrt(g[i + 1]!) - 0.5) * CELL; }
  return d;
}

/** Things that are in nobody's way. */ const AIR: ReadonlySet<string> = new Set(['candle', 'barglow', 'flames']);
const shapes = new Map<string, Geo>();
/** A model for the map, in its middle level. */
const shape = (id: string, s: PropSpec): Geo => { let g = shapes.get(id); if (!g) { const k = new Kit(1); s.build(k); shapes.set(id, (g = k.g)); } return g; };
/** Where a point before the doors up there lies in the world, `d` metres out. */
const before = (t: Terrace, w: Way, d: number): [number, number] => [t.plan.at[0] + w.top[0] - Math.sin(w.top[3]) * d, t.plan.at[1] + w.top[1] - Math.cos(w.top[3]) * d];
/** Where one gets out of the lift. */ export const landing = (t: Terrace, w: Way): [number, number] => before(t, w, 0.28 + (w.out ?? 1.35));
/** The map of a terrace as it is furnished now. `there`: does this piece of the plan stand there? */
export function groundOf(t: Terrace, w: Way, houses: readonly BuildingRec[], there: (i: number) => boolean, water: boolean): RoofGround {
  const { plan: P, level: L } = t, [X, Z] = P.at, st = STAGES[P.stage]!, house = houses.find((b) => barOn(b) && covers(b, t.x, t.z)), out = landing(t, w); let x0 = out[0] - 1.6, z0 = out[1] - 1.6, x1 = out[0] + 1.6, z1 = out[1] + 1.6; for (const q of [...P.seats, ...P.things]) { x0 = Math.min(x0, X + q.x - 3); z0 = Math.min(z0, Z + q.z - 3); x1 = Math.max(x1, X + q.x + 3); z1 = Math.max(z1, Z + q.z + 3); }
  const higher = houses.filter((b) => b !== house && b.y1 > L + 0.4 && b.y0 < L + 1.9 && Math.abs(b.outer[0]! - X) < 150 && Math.abs(b.outer[1]! - Z) < 150 && (!house || b.y1 > house.y1 + 0.3)), models = P.things.flatMap((q, i) => (there(i) && !AIR.has(q.kind) ? [{ g: shape(q.kind, q.kind === 'heater' ? PATIO_PROPS.heater! : ROOF_PROPS[q.kind]), x: X + q.x, y: q.y, z: Z + q.z, yaw: q.yaw }] : []));
  models.push({ g: shape(`doors.${w.top[4]}`, liftDoors(w.top[4])), x: X + w.top[0], y: w.top[2], z: Z + w.top[1], yaw: w.top[3] }); if (st.glass) models.push({ g: shape(`${P.stage}.glass`, { build: (k) => { k.g.append(st.glass!(0), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); } } as PropSpec), x: X, y: 0, z: Z, yaw: 0 });
  return new RoofGround(L, house, higher, [x0, z0, x1, z1], shape(P.stage, st.solid), P.at, models, st.pool && water ? shape(`${P.stage}.pool`, st.pool[0]) : null, out);
}

/** Seconds: the doors close, one is taken away behind them, they open again, and the picture is free. */ const SHUT = 0.75, AWAY = 0.85, COUNTED = 2.75, OPENS = 2.9, FREE = 3.6;
const clock = (h: number): string => { const q = ((h % 24) + 24) % 24, a = Math.floor(q) % 12 || 12, m = Math.round((q % 1) * 60); return `${a}${m ? `:${String(m).padStart(2, '0')}` : ''} ${q < 12 ? 'am' : 'pm'}`; };
/** Why nobody is let up now. */
export function closed(b: RoofBar, e: EnvState): string {
  const h = e.hour < b.close - 24 ? e.hour + 24 : e.hour; if (b.season === 'summer' && !patioSeason(e.season, e.day)) return 'closed until spring'; return h >= b.open && h < b.close ? 'closed in this weather' : `opens at ${clock(b.open)}`;
}

interface Stop { w: Way; bar: RoofBar; t: Terrace; /** middle of the door in the street, where it looks */ x: number; z: number; nx: number; nz: number; /** two plates */ sign: [number, number]; open: boolean | null; ground: RoofGround | null; /** how it was furnished then, and what the terrace said about it */ key: string; state: string; /** height of the plates */ y: number }

export class RoofLift implements Footing {
  /** What the picture shows for it: words, the name of the place, and what the key E does. */ prompt = ''; name = ''; deed: (() => void) | null = null;
  /** Something has jumped: the renderer should forget the last picture. */ cut: () => void = () => {};
  private readonly stops: Stop[] = []; /** On whose terrace the visitor is. */ private spot: Stop | null = null; /** Whose terrace somebody flies over. */ private under: Stop | null = null; /** The map on which their place has been looked at. */ private stood: RoofGround | null = null;
  private ride: { s: Stop; up: boolean; t: number; gone: boolean } | null = null; private readonly cabin = new Cabin(); private events: MetroSound['events'] = [];

  /** Call after RoofBars.place() and before Objects.reserve(). */
  constructor(private readonly obj: Objects, private readonly bars: RoofBars, private readonly houses: readonly BuildingRec[], shops: readonly PlacedShop[], /** what carries the visitor everywhere else: the CN Tower, and the city below it */ public city: Footing) {
    const add = (id: string, s: PropSpec, shadow: number) => { const m = toModel(id, s); return obj.addModel(m.id, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow }); }, doors = new Map<number, number>();
    for (const w of WAYS) {
      const t = bars.list.find((q) => q.bar.name === w.bar), bar = ROOF_BARS.find((b) => b.name === w.bar); if (!t || !bar) { console.warn(`no roof for the lift of ${w.bar}`); continue; }
      let [x, z, nx, nz] = w.at, half = w.half; const p = w.shop ? shops.find((q) => q.s.name === w.shop && Math.hypot(q.b.outer[0]! - x, q.b.outer[1]! - z) < 180) : undefined; if (p) { const f = frontOf(p.b, p.s); x = f.door.x; z = f.door.z; nx = f.nx; nz = f.nz; half = f.door.width / 2; }
      { const l = Math.hypot(nx, nz); nx /= l; nz /= l; } const side = half + 0.42, yaw = Math.atan2(-nx, -nz), at = { x: x + nz * side + nx * 0.03, y: 1.66, z: z - nx * side + nz * 0.03, yaw }, title = bar.name.replace(/ Rooftop$/, '');
      const sign = ([true, false] as const).map((on) => obj.place(add(`rooflift.${w.bar}.${on ? 'open' : 'shut'}`, plate(title, w.floor, on), 0), at)) as [number, number];
      const k = w.top[4]; let m = doors.get(k); if (m === undefined) doors.set(k, (m = add(`rooflift.doors.${k}`, liftDoors(k), 90))); obj.place(m, { x: t.plan.at[0] + w.top[0], y: t.level + w.top[2], z: t.plan.at[1] + w.top[1], yaw: w.top[3] });
      this.stops.push({ w, bar, t, x, z, nx, nz, sign, open: null, ground: null, key: '', state: '-', y: obj.floats[sign[0] * 16 + 1]! });
    }
  }

  // --- where one may go -----------------------------------------------------------------------------------------------
  /** The map of a terrace, made when it is needed and anew when the furniture has changed. */
  private map(s: Stop): RoofGround {
    if (s.ground && s.state === s.t.state) return s.ground; s.state = s.t.state; const f = this.obj.floats, off = (slot: number) => f[slot * 16 + 8] === 0, gone = new Set(s.t.sets.flatMap((q) => (q.of !== undefined && off(q.slot) && !AIR.has(s.t.plan.things[q.of]!.kind) ? [q.of] : []))), water = !s.t.pool || !off(s.t.pool[0].slot), key = `${water}${[...gone]}`;
    if (s.ground && s.key === key) return s.ground; s.key = key; return (s.ground = groundOf(s.t, s.w, this.houses, (i) => !gone.has(i), water));
  }
  /** Whoever is put somewhere else is no longer up here. */
  private here(x: number, z: number): RoofGround | null { const s = this.spot; if (!s) return null; const g = this.map(s); if (g.near(x, z, 3)) return g; this.leave(); return null; }
  private leave(): void { this.spot = this.stood = null; if (this.ride) { this.ride = null; this.cabin.set(false); } }
  /** Asked for whoever is put somewhere without a height: from the list of places, or out of the air. */
  free(x: number, z: number): [number, number] { if (this.spot) this.leave(); if (this.under && this.map(this.under).near(x, z, 0)) this.spot = this.under; return this.here(x, z)?.free(x, z) ?? this.city.free(x, z); }
  ground(x: number, z: number): number { return this.here(x, z)?.floor(x, z) ?? this.city.ground(x, z); }
  floor(x: number, z: number, feet: number, step: number): number {
    if (this.spot && (feet < this.spot.t.level - 1.5 || !this.map(this.spot).near(x, z, 3))) this.leave(); if (!this.spot) for (const s of this.stops) if (Math.abs(feet - s.t.level) < 1.2 && Math.hypot(x - s.t.x, z - s.t.z) < 60 && this.map(s).near(x, z, 0)) this.spot = s; // somebody comes back to where they were
    return this.here(x, z)?.floor(x, z) ?? this.city.floor(x, z, feet, step);
  }
  move(x: number, z: number, dx: number, dz: number, r: number, over?: number, feet?: number): [number, number] { return this.ride ? [x, z] : this.spot ? this.map(this.spot).move(x, z, dx, dz, r) : this.city.move(x, z, dx, dz, r, over, feet); }
  ledge(x: number, z: number, dx: number, dz: number, feet: number, step: number, reach: number): Ledge | null { return this.spot || this.ride ? null : this.city.ledge(x, z, dx, dz, feet, step, reach); }
  roof(x: number, z: number, r: number, feet: number): number { return this.spot ? Infinity : this.city.roof(x, z, r, feet); }
  mover(id: number): Carrier | undefined { return this.city.mover(id); }
  get on(): Carrier | null { return this.spot ? null : this.city.on; }
  get raised(): boolean { return !this.spot && this.city.raised; }

  // --- every frame ----------------------------------------------------------------------------------------------------
  /** After the walker has moved and before anything is drawn. */
  update(dt: number, env: EnvState, p: Player, touch: boolean): void {
    this.prompt = this.name = ''; this.deed = null; const key = touch ? 'touch the button' : 'press E';
    for (const s of this.stops) { const open = s.t.busy > 0; if (open !== s.open) { s.open = open; for (const k of [0, 1] as const) show(this.obj, s.sign[k], (k === 0) === open, s.y); } }
    if (p.mode !== 'walk') { this.leave(); this.under = null; if (p.mode === 'fly') for (const s of this.stops) if (p.y > s.t.level && p.y < s.t.level + 60 && Math.hypot(p.x - s.t.x, p.z - s.t.z) < 60) this.under = s; return; } // (its map is made only when they land)
    this.under = null; if (this.ride) { p.still = true; this.go(dt, p); return; }
    const s = this.spot; if (s) {
      this.name = s.bar.name; const g = this.map(s); if (g !== this.stood || (!p.airborne && g.room(p.x, p.z) < 0.2)) { this.stood = g; const [x, z] = g.free(p.x, p.z); if (Math.hypot(x - p.x, z - p.z) > 0.12) p.set(x, g.floor(x, z), z); } // a table has been put where somebody stood, or around them
      const [x, z] = before(s.t, s.w, 0.9); if (Math.hypot(p.x - x, p.z - z) < 1.5) { this.prompt = `Down to ${s.w.street}: ${key}`; this.deed = () => this.start(s, false); } return;
    }
    for (const q of this.stops) if (Math.hypot(p.x - q.x - q.nx * 0.9, p.z - q.z - q.nz * 0.9) < 2 && Math.abs(p.feet - this.city.ground(p.x, p.z)) < 1.5) { if (roofBusy(q.bar, env) > 0) { this.prompt = `${q.bar.name}, up to the roof: ${key}`; this.deed = () => this.start(q, true); } else this.prompt = `${q.bar.name}: ${closed(q.bar, env)}`; return; }
  }
  private start(s: Stop, up: boolean): void { this.ride = { s, up, t: 0, gone: false }; this.cabin.set(true); this.cabin.count(up ? '1' : top(s.w), up); this.say('close', s, up); }
  private say(kind: string, s: Stop, down: boolean): void { this.events.push({ kind, x: down ? s.x : s.t.x, y: down ? 1.5 : s.t.level + 1.5, z: down ? s.z : s.t.z, mine: true }); }
  private go(dt: number, p: Player): void {
    const r = this.ride!, { s, up } = r, w = s.w, was = r.t; r.t += dt; if (up !== r.gone && Math.hypot(p.x - s.x, p.z - s.z) > 6) { this.leave(); return; } // somebody has been taken elsewhere meanwhile
    if (r.t >= AWAY && !r.gone) {
      r.gone = true; if (up) { this.spot = s; const g = this.map(s), [x, z] = g.free(...landing(s.t, w)); p.teleport(x, z, w.top[3], 0, g.floor(x, z)); } else { this.spot = null; p.teleport(s.x + s.nx * 1.3, s.z + s.nz * 1.3, Math.atan2(-s.nx, -s.nz)); } this.cut();
    }
    const u = Math.max(0, Math.min(1, (r.t - SHUT) / (COUNTED - SHUT))), q = u * u * (3 - 2 * u), n = 1 + Math.round((up ? q : 1 - q) * (w.count - 1)); this.cabin.count(n === w.count ? top(w) : String(n), up);
    if (was < COUNTED && r.t >= COUNTED) this.say('chime', s, !up); if (was < OPENS && r.t >= OPENS) { this.cabin.set(false); this.say('open', s, !up); } if (r.t >= FREE) this.ride = null;
  }
  /** What one hears in the cabin: the city stays outside, and it hums. Like a car of the subway that hardly moves. */
  heard(me: { x: number; y: number; z: number }): MetroSound | null {
    const events = this.events; if (events.length) this.events = []; const r = this.ride; if (!r) return events.length ? { deep: 0, ride: null, trains: [], hall: 0, events } : null;
    const deep = Math.max(0, Math.min(1, r.t / SHUT, (FREE - r.t) / (FREE - OPENS))), v = 4 * Math.max(0, Math.min(1, (r.t - SHUT) / 0.5, (COUNTED - r.t) / 0.5)); return { deep, ride: { id: -9, x: me.x, y: me.y, z: me.z, v, far: 0 }, trains: [], hall: 0, events };
  }
}
const top = (w: Way): string => (w.roof ? 'R' : String(w.count));
/** Out of sight and back again, as in roof-bars.ts. */
function show(obj: Objects, slot: number, on: boolean, y: number): void { const f = obj.floats, o = slot * 16, s = on ? 1 : 0; if (f[o + 8] === s) return; f[o + 8] = f[o + 9] = s; f[o + 1] = f[o + 5] = on ? y : -500; obj.poke(slot); }

/** The doors of the cabin, seen from inside: two leaves of brushed steel in front of the picture and the number of the floor above them. The browser moves them, so they glide even while the roof is being got ready. */
class Cabin {
  private root: HTMLElement | null = null; private no: HTMLElement | null = null; private arrow: HTMLElement | null = null; private text = '';
  private make(): HTMLElement {
    const el = (css: string, into?: HTMLElement): HTMLElement => { const e = document.createElement('div'); e.style.cssText = css; into?.append(e); return e; }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = el('position:fixed;inset:0;z-index:9;overflow:hidden;pointer-events:none;visibility:hidden'); root.setAttribute('aria-hidden', 'true');
    const steel = (d: string) => `radial-gradient(120% 90% at ${d === 'l' ? '100%' : '0%'} 34%,rgba(255,246,230,.16),rgba(0,0,0,.42) 78%),repeating-linear-gradient(0deg,rgba(255,255,255,.028) 0 1px,rgba(0,0,0,.03) 1px 3px),linear-gradient(${d === 'l' ? 90 : 270}deg,#4c4f52,#777b7e 38%,#8f9395 72%,#7b7f82 97%,#2a2c2e)`;
    this.leaves = calm ? [el('position:absolute;inset:0;background:#16181a;opacity:0;transition:opacity .6s', root)] : (['l', 'r'] as const).map((d) => el(`position:absolute;top:0;bottom:0;width:50.1%;${d === 'l' ? 'left' : 'right'}:0;background:${steel(d)};box-shadow:0 0 28px rgba(0,0,0,.55);transform:translateX(${d === 'l' ? -106 : 106}%);transition:transform .7s cubic-bezier(.45,.02,.3,1);will-change:transform`, root)); this.calm = calm;
    const box = el('position:absolute;left:50%;top:21%;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;gap:.28em;min-width:2.9em;padding:.16em .4em .12em;font:500 clamp(34px,6.4vmin,64px)/1.1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums;color:#ffb35c;text-shadow:0 0 .35em rgba(255,140,40,.65);background:linear-gradient(#0b0a09,#15120f);border:1px solid #000;border-radius:.14em;box-shadow:0 0 0 .07em #5c5f61,0 .05em .5em rgba(0,0,0,.6);opacity:0;transition:opacity .22s', root); this.box = box;
    this.arrow = el('font-size:.52em', box); this.no = el('', box); document.body.append(root); return root;
  }
  private leaves: HTMLElement[] = []; private box: HTMLElement | null = null; private calm = false; private hide = 0;
  set(shut: boolean): void {
    if (!shut && !this.root) return; const r = (this.root ??= this.make()); clearTimeout(this.hide); if (shut) { r.style.visibility = 'visible'; void r.offsetWidth; } else this.hide = window.setTimeout(() => { r.style.visibility = 'hidden'; }, 900); // (measuring makes the browser start from where the leaves are)
    this.leaves.forEach((l, i) => { if (this.calm) l.style.opacity = shut ? '1' : '0'; else l.style.transform = shut ? 'none' : `translateX(${i ? 106 : -106}%)`; }); if (this.box) { this.box.style.opacity = shut ? '1' : '0'; this.box.style.transitionDelay = shut ? '.45s' : '0s'; }
  }
  count(n: string, up: boolean): void { const t = `${up}${n}`; if (t === this.text || !this.no || !this.arrow) return; this.text = t; this.no.textContent = n; this.arrow.textContent = up ? '▲' : '▼'; }
}
