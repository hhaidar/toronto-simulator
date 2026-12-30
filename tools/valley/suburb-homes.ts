/**
 * The houses of Don Mills, Flemingdon Park and the streets around them. The survey knows their outlines and heights and the City the numbers on their doors; dressed like the old houses downtown they became blocks
 * of brick with rows of narrow windows. Here each of them gets what it is: a bungalow, a house on two levels with its garage below the bedrooms, a house and a half, two storeys with boards above the brick,
 * a pair of houses, a row. Roofs are low with wide eaves (src/world/lowroofs.ts), the front has a picture window beside the door, there is a garage or a carport and a way in from the street.
 * What stands before the house goes to the extras as finished rows (tools/data/extras/suburbs.ts).
 */
import { rng } from '../../src/core/geo.ts';
import { BAY } from '../../src/world/backs.ts';
import { SIDE, wings } from '../../src/world/lowroofs.ts';
import { hash1 } from '../../src/world/passengers.ts';
import { LAND, SPART, STEP } from '../../src/world/suburb-types.ts';
import { PART } from '../../src/world/homes-types.ts';
import { FacadeStyle, RoofKind, type BuildingRec, type Eaves, type RGB, type StreetsFile } from '../../src/shared/city-types.ts';
import { beyond } from '../../src/shared/core.ts';
import { closing, diff, Field, inter, offset, PointGrid, polySet, polysToSet, r2, r3, setArea, union, type Line, type Paths } from '../data/streets-geom.ts';
import type { SuburbFile } from './suburb-file.ts';
import type { Address } from './suburbs.ts';
import { areaOf, at, boxOf, boxRing, clean, type Box, type Frame, fronts, grain, largest, type Pt, rest, ringOf, squared, squares, trace, uv, within, yaw } from './suburb-frame.ts';

/** North of the valley and east of Leaside: everything there was built after 1950. */
const ZONE = { x0: 1000, z1: -1100 }, CURB = 0.15;
/** Larger ones are blocks of flats. */ const MOST = 430;

const BRICK: RGB[] = [[178, 152, 116], [142, 86, 68], [188, 166, 134], [160, 98, 74], [112, 80, 66], [150, 132, 114], [176, 140, 118], [128, 78, 64], [98, 68, 60], [170, 146, 120]];
const BOARDS: RGB[] = [[226, 223, 214], [218, 208, 184], [186, 188, 188], [148, 158, 136], [130, 146, 160], [152, 138, 122], [86, 68, 58], [206, 196, 172], [112, 118, 122], [232, 229, 222]];
const RENDER: RGB[] = [[206, 196, 178], [190, 182, 168], [222, 214, 198], [172, 170, 164], [198, 184, 160]];
const TRIMS: RGB[] = [[236, 233, 224], [236, 233, 224], [232, 226, 212], [84, 64, 52], [48, 48, 50], [236, 233, 224]];
const SHUTTERS: RGB[] = [[38, 38, 40], [70, 34, 32], [42, 58, 50], [44, 52, 70], [92, 74, 60], [226, 223, 214]];
const GLASS: RGB = [62, 70, 76];
/** Of concrete and stone before the door; mailboxes. */ const WAYS = [[184, 180, 172], [168, 164, 156], [172, 158, 144]].map((c) => c[0]! | (c[1]! << 8) | (c[2]! << 16)), BOXES = [[34, 34, 36], [62, 60, 58], [216, 212, 200], [44, 58, 82]].map((c) => c[0]! | (c[1]! << 8) | (c[2]! << 16));

export interface Plan extends SuburbFile {
  /** Driveways, and where the ground around houses becomes a lawn again. */ drives: Paths; lawns: Paths;
  /** Cars before the houses, as in StreetsFile.stalls. */ stalls: [number, number, number, number][];
  /** More trees on the lawns, as in StreetsFile.trees. */ trees: number[][];
  /** What gets out of the way: trees whose stem stands on one of these. */ clear: Paths;
}
export const emptyPlan = (): Plan => ({ parts: [], hedges: [], beds: [], plants: [], yards: [], props: {}, things: {}, lots: [], drives: [], lawns: [], stalls: [], trees: [], clear: [] });

/** One or more records that are one house, a pair or a row. */
interface Group { ids: number[]; ring: Pt[]; f: Frame; W: number; D: number; H: number; base: number; kind: 'house' | 'pair' | 'row' | 'saw'; units: number; nos: number[]; /** outline as surveyed, for those whose walls meet at other angles */ raw: Line; seed: number; young: boolean; road: number }
/** A stretch of a wall: its length and what is in it. */
type Piece = [len: number, what: number];
const B = BAY.Bare, W = BAY.Window, D = BAY.Door, C = BAY.Grille;
const word = (bays: number[], raised: boolean): number => (128 | (raised ? 64 : 0) | bays.slice(0, 6).reduce((v, k, i) => v | (k << (8 + 2 * i)), 0)) >>> 0;
const tint = (c: readonly number[]): number => (c[0]! | (c[1]! << 8) | (c[2]! << 16)) >>> 0;

/** Seeds decide much in the shader (facade.wgsl, low.wgsl, city_mat.wgsl): these have windows without an arch in one or three panes, a foot of cement and walls that are looked after, and shingles in the wanted colour (0 grey, 1 brown, 2 bluish). */
function seedFor(from: number, roof: number): number {
  for (let i = 0; i < 65536; i++) { const s = (from + i) & 0xffff, r = hash1(s, 72); if (hash1(s, 73) > 0.4 && hash1(s, 74) <= 0.5 && hash1(s, 77) > 0.56 && hash1(s, 25) < 0.4 && (r <= 0.55 ? 0 : r <= 0.85 ? 1 : 2) === roof) return s; } return from;
}

export function planHomes(list: BuildingRec[], streets: StreetsFile, doors: Address, log: (s: string) => void, plan = emptyPlan()): { plan: Plan; made: Map<number, BuildingRec[]>; gone: Set<number> } {
  const made = new Map<number, BuildingRec[]>(), gone = new Set<number>(), road = new Field(polysToSet(streets.road)), solidSet = union(polySet(list.filter((b) => b.y0 < 2 && b.y1 > 0.4).map((b) => [b.outer]))), solid = new Field(solidSet), lots = polysToSet(streets.lot);
  const posts: [number, number][] = [...streets.lamps.map((l): [number, number] => [l[0], l[1]]), ...streets.signals.map((l): [number, number] => [l[0], l[1]]), ...streets.furniture.filter((q) => q[0] !== 'bench').map((q): [number, number] => [q[1], q[2]])], walks = Field.lines(streets.walkEdges.filter((e) => e.kind !== 1).map((e) => { const a = streets.walkNodes[e.a]!, b = streets.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; }));
  const cand = list.flatMap((b, i) => (b.style === FacadeStyle.BrickHouse && b.use === 1 && b.tier === 0 && b.y0 < 1 && !b.holes?.length && !b.name && mid(b.outer)[0] > ZONE.x0 && mid(b.outer)[1] < ZONE.z1 && beyond(...mid(b.outer)) < 12 && Math.abs(shoe(b.outer)) > 34 ? [i] : []));
  const pave = new Field(diff(polysToSet(streets.sidewalk), offset(polySet(list.filter((b) => b.y0 < 2 && b.use === 1).map((b) => [b.outer])), 4.4), offset(polysToSet(streets.road), 0.6)));
  /** Where a way across the front ends: at the sidewalk if there is one, else at the kerb. */ const ends = (x: number, z: number, dx: number, dz: number, far_: number): number => { const far = Math.min(far_, 30), d = walks.ray(x, z, dx, dz, far); return d < far && pave.inside(x + dx * d, z + dz * d) ? d - 0.75 : far - 0.45; };
  const grove = new PointGrid<number>(12); for (const t of streets.trees) grove.add(t[0], t[1], 1);
  const groups = gather(list, cand, doors, road, solid, streets), tally: Record<string, number> = {}, count = (k: string, n = 1): void => { tally[k] = (tally[k] ?? 0) + n; };

  for (const g of groups) {
    const R = rng(g.seed * 31 + 7), pick = <T>(l: readonly T[]): T => l[Math.floor(R() * l.length)]!, chance = (p: number): boolean => R() < p, first = list[g.ids[0]!]!, base = g.base; let f = g.f;
    if (g.kind === 'row' && g.H > 10.5) { count('tall rows left as they are'); continue; }
    const recs: BuildingRec[] = [], trim = pick(TRIMS), seen: { l: Piece[]; u: number; v: number; up: boolean; raised: boolean; y: number; G: number }[] = [];
    /** Boards, brick … of this house. */ const brick = pick(BRICK).map((v) => Math.round(v * (0.95 + R() * 0.08))) as RGB, boards = pick(BOARDS), roofing = R() < 0.55 ? 0 : R() < 0.75 ? 1 : 2, seed = seedFor((first.seed * 7 + 13) & 0xffff, roofing);
    /** Puts a row for the extras at a place of the house's own plan; `side` = which way it looks. */
    const put = (kind: number, u: number, v: number, y: number, side: number, a = 0, b = 0, c = 0, t = 0): void => { const [x, z] = at(f, u, v); plan.parts.push([kind, r3(x), r3(y + base), r3(z), r3(yaw(f, side)), r2(a), r2(b), c, t]); };
    /** A part of the house from one height to another; `cut` says what is in each of its walls. */
    const mass = (ring: Pt[], y0: number, y1: number, o: Partial<BuildingRec>, cut: (side: number, len: number, a: Pt, b: Pt) => Piece[], eaves?: Eaves, raised = false): BuildingRec => {
      const p = clean(ring), pts: Pt[] = [], bays: number[] = [], up = y0 > 1; p.forEach((a, i) => {
        const b = p[(i + 1) % p.length]!, du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv), side = du > 0.01 ? 0 : dv > 0.01 ? 1 : du < -0.01 ? 2 : 3, l = cut(side, len, a, b).filter((q) => q[0] > 0.05), sum = l.reduce((s, q) => s + q[0], 0); if (!l.length) l.push([len, B]); if (side === 0) seen.push({ l, u: a[0], v: a[1], up, raised, y: y0, G: Math.max(2.4, y1 - y0 + 0.02) }); let t = 0;
        for (const [w, what] of l) { pts.push([a[0] + (du * t) / Math.max(sum, 1e-6), a[1] + (dv * t) / Math.max(sum, 1e-6)]); t += w; bays.push(up ? 0 : what > 3 ? (what | (raised ? 64 : 0)) >>> 0 : word([what], raised)); }
      });
      const rel: Eaves | undefined = eaves && { ...eaves, ...(eaves.stack ? { stack: [r2(eaves.stack[0]! - p[0]![0]), r2(eaves.stack[1]! - p[0]![1]), ...eaves.stack.slice(2)] } : {}), ...(eaves.dorm ? { dorm: eaves.dorm.map((v, i) => (i % 2 ? v : r2(v - p[0]![0]))) } : {}) };
      const b: BuildingRec = { ...(first.osm ? { osm: first.osm } : {}), outer: ringOf(f, pts), y0: r2(y0 + base), y1: r2(y1 + base), style: FacadeStyle.BrickHouse, wall: brick, glass: GLASS, trim, floorH: 2.6, groundH: r2(Math.max(2.4, y1 - y0 + 0.02)), bayW: 3.9, balcony: 0, roof: rel ? ((rel.g ?? 0) ? RoofKind.Gable : RoofKind.Hip) : RoofKind.Flat, tier: up ? 1 : 0, seed, use: 1, frontage: [], ...(up ? {} : { bays }), ...(rel ? { eaves: rel } : {}), ...o }; recs.push(b); return b;
    };
    /** Walls of an upper storey have a window in every stretch longer than 1.1 m, so what is to stay blank is cut into shorter ones. */
    const blank = (len: number): Piece[] => { const n = Math.max(1, Math.ceil(len / 1.06)); return len < 0.05 ? [] : Array.from({ length: n }, (): Piece => [len / n, B]); };
    const upSide = (len: number): Piece[] => { if (len < 3.4) return blank(len); if (len < 7 || chance(0.4)) { const w = 1.9 + R() * 0.6, a = (len - w) * (0.3 + 0.4 * R()); return [...blank(a), [w, W], ...blank(len - w - a)]; } const w = 2.1 + R() * 0.7, a = len * (0.12 + 0.1 * R()), c = len * (0.12 + 0.1 * R()); return [...blank(a), [w, W], ...blank(len - 2 * w - a - c), [w, W], ...blank(c)]; };
    const lowSide = (len: number, near: boolean): Piece[] => { if (len < 2.6) return [[len, B]]; const n = Math.max(1, Math.round(len / 3.9)), l = Array.from({ length: n }, () => (near || chance(0.55) ? B : chance(0.25) ? C : W)); return [[len, word(l, false)]]; };
    const lowBack = (len: number): Piece[] => { if (len < 2.2) return [[len, B]]; const n = Math.max(1, Math.round(len / 3.9)), l = Array.from({ length: n }, (): number => W); if (n > 1) l[Math.floor(R() * n)] = D; return [[len, word(l, false)]]; };

    /** Ground behind the street, or beside the house: is it free of houses? */
    const free = (b: Box): boolean => { for (let u = b.u0 + 0.1; u < b.u1; u += 0.55) for (let v = b.v0 + 0.1; v < b.v1; v += 0.9) { const [x, z] = at(f, u, v); if (solid.inside(x, z) && !within(g.ring, u, v)) return false; } return true; };
    /** A driveway from `v` to the street, `u0` to `u1` wide; the place of the kerb. */
    const drive = (u0: number, u1: number, v: number, look = 0): number | null => {
      const um = (u0 + u1) / 2, [ox, oz] = [-f.dz, f.dx], reach = [u0 + 0.2, um, u1 - 0.2].map((u) => { const [x, z] = at(f, u, v - 0.05); return road.ray(x, z, ox, oz, 38); }), far = Math.max(...reach); if (!Number.isFinite(far) || far < 2.2 || Math.min(...reach) < far - 6) return null; const b = { u0, u1, v0: v - far - 0.7, v1: v }; if (!free({ ...b, v1: Math.min(v, b.v1) })) return null;
      const p = polySet([[ringOf(f, boxRing(b))]]); if (setArea(inter(p, plan.drives)) > 0.6 || setArea(inter(p, lots)) > 6) return null; for (const [x, z] of posts) { const [a, c] = uv(f, x, z); if (a > u0 - 0.35 && a < u1 + 0.35 && c > b.v0 && c < v) return null; }
      plan.drives = union(plan.drives, p); plan.clear.push(...polySet([[ringOf(f, boxRing({ u0: u0 - 0.5, u1: u1 + 0.5, v0: b.v0, v1: v + 0.3 }))]])); const lean = (reach[0]! - reach[2]!) / (u1 - u0 - 0.4), [kx, kz] = at(f, um, v - reach[1]!); plan.parts.push([SPART.Kerb, r3(kx), 0, r3(kz), r3(Math.atan2(f.dz - lean * f.dx, -f.dx - lean * f.dz)), r2((u1 - u0) * Math.min(1.5, Math.hypot(1, lean))), 0, look]); count('driveways'); return reach[1]!;
    };
    const park = (u: number, v: number, p: number): void => { if (!chance(p)) return; const [x, z] = at(f, u, v), away = yaw(f, chance(0.7) ? 2 : 0); plan.stalls.push([r2(x), r2(z), r3(away), r3(0.15 + 0.75 * R())]); count('cars'); };

    const box = boxOf(g.ring), main = largest(g.ring), near = [{ u0: box.u0 - 2.6, u1: box.u0 - 0.2, v0: main.v0 + 0.5, v1: main.v1 - 0.5 }, { u0: box.u1 + 0.2, u1: box.u1 + 2.6, v0: main.v0 + 0.5, v1: main.v1 - 0.5 }].map((b) => !free(b)); // a neighbour close by on the left, on the right
    plan.lawns.push(...offset(polySet([[ringOf(f, g.ring)], ...g.ids.map((i) => [list[i]!.outer])]), 4.4));

    /** A way from the door: straight on over the lawn, or along the house to the driveway. */
    const path = (u: number, v: number, deep: number, to: number | null, road_: number): void => {
      const w = 1.05, kind = chance(0.7) ? 0 : 2, t = pick(WAYS); if (to !== null && Math.abs(to - u) > 1.4) { const s = Math.sign(to - u), run = 0.5 + R() * 0.7; put(PART.Path, u, v - deep, CURB, 0, run + w / 2, w, kind, t); put(PART.Path, u + s * (w / 2 - 0.02), v - deep - run, CURB, s > 0 ? 1 : 3, Math.abs(to - u) - w / 2 + 0.02, w, kind, t); } else if (to === null && road_ < 26) { const [x, z] = at(f, u, v - deep), L = ends(x, z, -f.dz, f.dx, road.ray(x, z, -f.dz, f.dx, 30)); if (L > 0.6 && L < 26) put(PART.Path, u, v - deep, CURB, 0, L, w, kind, t); }
    };
    /** Steps, roof, number and box beside a door in the wall at v. */
    const entrance = (u: number, v: number, raised: boolean, no: number, hood: number, room: number): number => {
      const deep = raised ? LAND + 2 * STEP : 1.0; put(SPART.Stoop, u, v, CURB, 0, hood === 3 ? 2.6 : 1.7, raised ? 0.53 : 0.02, raised && chance(0.6) ? 1 : 0, pick(WAYS)); if (hood) put(SPART.Hood, u, v, CURB + (raised ? 0.53 : 0.05), 0, hood === 3 ? 2.9 : 1.9, hood === 3 ? 1.5 : 1.15, hood, tint(trim));
      const y = CURB + (raised ? 0.53 : 0.03), s = room; if (no) put(PART.Number, u + s * 0.78, v, y + 1.55, 0, no, 0.11, chance(0.7) ? 1 : 0, brick[0] + brick[1] + brick[2] < 330 ? 0xffffff : 0x202020); if (chance(0.75)) put(PART.Mailbox, u + s * 0.82, v, y + 1.12, 0, 0, 0, Math.floor(R() * 3), pick(BOXES)); return deep;
    };
    /** Low shrubs along a stretch of wall. */
    const shrubs = (u0: number, u1: number, v: number): void => {
      const L = u1 - u0; if (L < 1.4) return; const kind = R(); if (kind < 0.4) { const a = at(f, u0 + 0.2, v - 0.55), b = at(f, u1 - 0.2, v - 0.55); plan.hedges.push([chance(0.6) ? 0 : 1, r2(0.6 + R() * 0.35), r2(a[0]), r2(a[1]), r2(b[0]), r2(b[1])]); return; }
      const deep = 1.0 + R() * 0.5; plan.beds.push([pick([4, 4, 1, 5, 2]), chance(0.35) ? 1 : 0, ...ringOf(f, boxRing({ u0: u0 + 0.1, u1: u1 - 0.1, v0: v - deep - 0.05, v1: v - 0.08 }))]);
    };

    /** Windows as the shaders draw them in the stretches of a front (low.wgsl, facade.wgsl): boards below the high ones of the bedrooms, or shutters. */
    const dress = (style: number, colour: number): void => {
      const all = seen.flatMap(({ l, u, v, up, raised, y, G }) => { let t = u; return l.flatMap(([w, k]) => { const from = t; t += w; if (k !== W) return []; const n = Math.max(1, Math.round(w / (up ? 6.4 : 3.9))), b = w / n, lo = up ? 0.75 : 0.74 + (raised ? 0.459 : 0), hi = up ? 2.4 : Math.min(G - 0.3, lo + 1.66); return Array.from({ length: n }, (_, j) => ({ u: from + (j + 0.5) * b, v, w: up ? (b * 7) / 15 : Math.min(b * 0.74, 2.1), lo: y + lo, hi: y + hi, room: b, up })); }); }), most = Math.max(0, ...all.filter((q) => !q.up).map((q) => q.room));
      for (const q of all) { if (style === 1 && !q.up && q.room < most - 0.05) put(SPART.Panel, q.u, q.v, q.lo + 0.24, 0, q.w, 0.52, 0, colour); else if (style === 2 && q.w < 1.95 && q.room > q.w + 1.05 && (q.up || q.room < most - 0.05)) put(SPART.Shutters, q.u, q.v, (q.lo + q.hi) / 2, 0, q.w, q.hi - q.lo, 0, colour); }
    };
    const thing = (id: string, u: number, v: number, side: number): void => { const [x, z] = at(f, u, v); (plan.things[id] ??= []).push([r2(x), r3(CURB + base), r2(z), r2(yaw(f, side)), 1]); count(id); };
    /** Bins and the gas meter at the side of the house, where neither a drive nor a neighbour is; `s` = 1 to the right. */
    const flank = (s: number): void => {
      const v0 = main.v0 + 1.3, wall = [0.1, 1.2, 2.4, 3.4].map((d) => { for (let e = 0; e < 9; e += 0.1) if (within(g.ring, s ? box.u1 - e : box.u0 + e, v0 + d)) return e; return 9; }), e = wall[0]!; if (e > 8 || wall.some((q) => Math.abs(q - e) > 0.11)) return; const u = s ? box.u1 - e + 0.05 : box.u0 + e - 0.05, o = s ? 1 : -1; if (!free({ u0: Math.min(u + o * 0.15, u + o * 1.3), u1: Math.max(u + o * 0.15, u + o * 1.3), v0, v1: v0 + 3.4 }) || setArea(inter(polySet([[ringOf(f, boxRing({ u0: Math.min(u, u + o), u1: Math.max(u, u + o), v0, v1: v0 + 3.4 }))]]), plan.drives)) > 0.1) return;
      const bins = ['cart_blue', 'cart_black', 'cart_green'].slice(0, chance(0.6) ? 3 : 2); bins.forEach((id, i) => thing(id, u + o * 0.42, v0 + 0.35 + i * 0.72, s ? 1 : 3)); if (chance(0.55)) thing('gas_meter', u - o * 0.02, v0 + 3, s ? 1 : 3);
    };
    /** A tree on the lawn, in most cases, away from everything. */
    const tree = (door: number): void => {
      if (!chance(0.72)) return; for (let i = 0; i < 7; i++) { const u = box.u0 + 0.5 + R() * (box.u1 - box.u0 - 1), room = Math.min(11, g.road - 2.4), v = box.v0 - 4.2 - R() * Math.max(0, room - 4.2), [x, z] = at(f, u, v), k = pick([0, 0, 0, 1, 2, 3, 4, 7, 7, 6, 6, 6]), wall = box.v0 - v; if (room < 4.2 || Math.abs(u - door) < 1.7 || grove.any(x, z, 6.5) || walks.near(x, z, 1.5).d < 1.5 || road.near(x, z, 2.2).d < 2.2 || solid.near(x, z, 3.8).d < 3.8 || posts.some(([a, b]) => Math.hypot(a - x, b - z) < 3) || new Field(inter(plan.drives, polySet([[ringOf(f, boxRing({ u0: u - 1.6, u1: u + 1.6, v0: v - 1.6, v1: v + 1.6 }))]]))).near(x, z, 1.4).d < 1.4) continue;
        const h = k === 6 ? 7 + 6 * R() : 6.5 + 6.5 * R(), r = Math.min(k === 6 ? h * 0.2 : h * (0.27 + 0.08 * R()), wall - 0.7); grove.add(x, z, 1); plan.trees.push([r2(x), r2(z), r2(h), r2(r), k]); count('trees'); return; }
    };

    if (g.kind === 'house') house(); else if (g.kind === 'pair') pair(); else if (g.kind === 'saw') saw(); else row();
    if (!recs.length) continue; made.set(g.ids[0]!, recs); for (const i of g.ids.slice(1)) gone.add(i);

    /** A house for one family. */
    function house(): void {
      const big = g.H > 8.4 && areaOf(g.ring) > 150 || areaOf(g.ring) > 285, two = g.H >= 6.7, W0 = box.u1 - box.u0, parts = rest(g.ring, main), mw = main.u1 - main.u0, md = main.v1 - main.v0;
      // the garage: a wing at one end, or one end of the house itself
      const ends = parts.map((p) => ({ p, b: boxOf(p) })).filter(({ p, b }) => areaOf(p) > 0.85 * (b.u1 - b.u0) * (b.v1 - b.v0) && b.u1 - b.u0 > 2.9 && b.u1 - b.u0 < 7.4 && b.v1 - b.v0 > 3.2 && b.v0 < main.v0 + md * 0.55 && (b.u0 < box.u0 + 0.1 || b.u1 > box.u1 - 0.1)); let garage: { u0: number; u1: number; v: number } | null = null, wing: { p: Pt[]; b: Box } | undefined = ends.sort((a, b) => areaOf(b.p) - areaOf(a.p))[0];
      const left = near[0] === near[1] ? chance(0.5) : near[1]!; // the garage stands on the side away from the closer neighbour
      if (wing) { const w = wing.b.u1 - wing.b.u0; garage = { u0: wing.b.u0, u1: wing.b.u1, v: wing.b.v0 }; if (w > 5.9 && !big) garage = wing.b.u0 < box.u0 + 0.1 ? { ...garage, u1: garage.u0 + 3.7 } : { ...garage, u0: garage.u1 - 3.7 }; }
      else if (W0 > (two ? 11.5 : 14.2) && chance(big ? 1 : 0.8)) { const w = big && W0 > 14 ? 6 : 3.7; garage = left ? { u0: main.u0, u1: main.u0 + w, v: main.v0 } : { u0: main.u1 - w, u1: main.u1, v: main.v0 }; }
      if (garage && !free({ u0: garage.u0 + 0.3, u1: garage.u1 - 0.3, v0: garage.v - 5.5, v1: garage.v - 0.1 })) garage = null; if (!garage) wing = undefined;
      const atLeft = garage ? garage.u0 < (box.u0 + box.u1) / 2 : left, wide = garage ? garage.u1 - garage.u0 > 5.3 : false;
      const split = !big && !two && g.H > 5.25 && mw > 11.5 && md < 12.5, half = !big && !two && !split && g.H > 5 && mw < 12.5 && md < 11.5 && (g.f.x > 1650 || chance(0.35));
      const raised = split || big ? chance(0.4) : chance(0.62), S = raised ? 3.32 : 2.92, over = r2(half ? 0.35 : big ? 0.45 : 0.55 + R() * 0.2), front = fronts(g.ring);
      // the door: in the longest stretch of the front that is not the garage, at the end towards it
      const stretch = front.flatMap((q) => { if (!garage || Math.abs(q.v - garage.v) > 0.05 || q.u1 < garage.u0 + 0.1 || q.u0 > garage.u1 - 0.1) return [q]; return [{ ...q, u1: Math.max(q.u0, garage.u0) }, { ...q, u0: Math.min(q.u1, garage.u1) }].filter((s) => s.u1 - s.u0 > 0.3); }).filter((q) => q.v < main.v0 + md * 0.6), room = [...stretch].sort((a, b) => Math.min(b.u1 - b.u0, 9) - b.v * 0.5 - (Math.min(a.u1 - a.u0, 9) - a.v * 0.5))[0]; if (!room) return; const doorLeft = garage ? atLeft : room.u1 - room.u0 < 9 ? chance(0.5) : !left, long = room.u1 - room.u0, dw = Math.min(1.75, long * 0.4);
      /** What a stretch of the front holds, from left to right. */
      const plot = new Map<string, Piece[]>(), lay = (q: { u0: number; u1: number; v: number }): Piece[] => {
        const k = `${q.u0.toFixed(2)} ${q.v.toFixed(2)}`, was = plot.get(k); if (was) return was; const L = q.u1 - q.u0, l: Piece[] = []; if (q === room) { l.push([dw, D]); let left_ = L - dw; const living = Math.min(left_, 3.5 + R() * 1.1); if (left_ < 2.2) l.push([left_, left_ > 1.5 ? W : B]); else { l.push([living, W]); left_ -= living; const n = Math.max(0, Math.round(left_ / 3.1)); if (left_ > 1.9 && n) for (let i = 0; i < n; i++) l.push([left_ / n, W]); else if (left_ > 0.05) l.push([left_, B]); } if (!doorLeft) l.reverse(); } else { const n = Math.max(1, Math.round(L / 3.8)); for (let i = 0; i < n; i++) l.push([L / n, L > 1.7 ? W : B]); } plot.set(k, l); return l;
      };
      const lowFront = (a: Pt, b: Pt): Piece[] => { const all: Piece[] = [], cuts = stretch.filter((q) => Math.abs(q.v - a[1]) < 0.05 && q.u0 > a[0] - 0.05 && q.u1 < b[0] + 0.05).sort((x, y) => x.u0 - y.u0); let u = a[0]; for (const q of cuts) { if (q.u0 - u > 0.05) all.push([q.u0 - u, B]); all.push(...lay(q)); u = q.u1; } if (b[0] - u > 0.05) all.push([b[0] - u, B]); return all; };
      const low = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? lowFront(a, b) : side === 2 ? lowBack(len) : lowSide(len, near[side === 3 ? 0 : 1]!)), covered = (side: number): boolean => two && !big && parts.some((p) => { const q = boxOf(p); return side === 1 ? q.u0 > main.u1 - 0.1 : side === 3 ? q.u1 < main.u0 + 0.1 : side === 2 ? q.v0 > main.v1 - 0.1 : false; });
      /** Above: the same stretches, but nothing where the roof of a wing leans against the wall. */
      const upper = (side: number, len: number, a: Pt, b: Pt): Piece[] => { if (side === 0) { const l = lowFront(a, b); let u = a[0]; return l.flatMap(([w, k]): Piece[] => { const m = u + w / 2; u += w; return w < 1.15 || (k === B && w < 2.2) || (!big && parts.some((p) => { const q = boxOf(p); return q.v1 <= main.v0 + 0.1 && m > q.u0 - 0.6 && m < q.u1 + 0.6; })) ? blank(w) : w > 5 ? [[w / 2, W], [w / 2, W]] : [[w, W]]; }); } if (covered(side)) return blank(len); if (side === 2) { const n = Math.max(1, Math.round(len / 3.6)); return Array.from({ length: n }, (): Piece => [len / n, W]); } return upSide(len); };
      const pitch = (d: number, S_: number, most: number): number => r2(Math.min(most, Math.max(0.32, (g.H - S_ - 0.17) / (d / 2 + over)))), along = chance(0.5), stack: number[] | undefined = chance(0.72) ? [doorLeft ? main.u1 - 1.6 : main.u0 + 1.6, main.v0 + md * (0.42 + 0.2 * R()), 0.95, 0.62, 0] : undefined;
      let deep = 1; const hood = two || half || split ? pick([1, 2, 2, 3]) : chance(0.5) ? 3 : 0;

      if (big) { // new and large: two storeys of stone or render under a steep hipped roof
        const S2 = 5.9, coat = chance(0.55) ? 'render' as const : undefined, wall = coat ? pick(RENDER) : brick, front2 = parts.filter((p) => boxOf(p).v1 <= main.v0 + 0.1); mass(g.ring, 0, 3.05, { wall, ...(coat ? { coat } : {}), groundH: 3.07 }, low, undefined, raised); mass(g.ring, 3.05, S2, { wall, ...(coat ? { coat } : {}), floorH: 2.85, bayW: 6.4, skin: { win: [7, 5] } }, upper, { p: Math.min(0.62, pitch(md, S2, 0.62)), o: 0.45, ...(front2.length || chance(0.5) ? { g: SIDE.Front } : {}), ...(stack ? { stack } : {}) }); count('large houses');
      } else if (two) { // two storeys: boards above brick, wings of one storey
        const G = 2.76, S2 = 5.36, sided = chance(0.62), up: Partial<BuildingRec> = sided ? { wall: boards, coat: 'boards' } : {}, out = sided && chance(0.35) ? 0.35 : 0; mass(boxRing(main), 0, G, { groundH: 2.78 }, low, undefined, false);
        mass(boxRing({ ...main, v0: main.v0 - out }), G, S2, { ...up, floorH: 2.9, bayW: 6.4, skin: { win: [7, 5] } }, (s, len, a, b) => (s === 0 ? upper(s, len, [a[0], main.v0], [b[0], main.v0]) : upper(s, len, a, b)), { p: pitch(Math.min(mw, md), S2, 0.5), o: over, ...(along ? { g: mw >= md ? SIDE.Left | SIDE.Right : SIDE.Front | SIDE.Back } : {}), ...(stack ? { stack } : {}) });
        for (const p of parts) { const b = boxOf(p), inner = b.v1 <= main.v0 + 0.1 ? SIDE.Back : b.v0 >= main.v1 - 0.1 ? SIDE.Front : b.u1 <= main.u0 + 0.1 ? SIDE.Right : SIDE.Left; mass(p, 0, 2.72, { groundH: 2.78 }, low, { p: 0.33, o: 0.4, x: inner, ...(chance(0.5) && inner === SIDE.Back ? { g: SIDE.Front } : {}) }, false); } count('houses of two storeys');
      } else if (split) { // on two levels: bedrooms over the garage at one end, the living room half a storey up at the other
        const cut = r2(atLeft ? main.u0 + mw * (0.42 + 0.08 * R()) : main.u1 - mw * (0.42 + 0.08 * R())), high: Box = atLeft ? { ...main, u1: cut } : { ...main, u0: cut }, lower: Box = atLeft ? { ...main, u0: cut } : { ...main, u1: cut }, G = 2.6, S2 = 5.1, sided = chance(0.7); if (garage && !wing) garage = atLeft ? { u0: high.u0, u1: high.u0 + 3.6, v: high.v0 } : { u0: high.u1 - 3.6, u1: high.u1, v: high.v0 };
        const inHigh = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? (garage && !wing ? (atLeft ? [[3.6, B], [len - 3.6, len - 3.6 > 1.6 ? W : B]] : [[len - 3.6, len - 3.6 > 1.6 ? W : B], [3.6, B]]) : [[len / 2, W], [len / 2, W]]) : side === 2 ? lowBack(len) : lowSide(len, near[side === 3 ? 0 : 1]!)); void inHigh;
        const roomy: Piece[] = (() => { const L = lower.u1 - lower.u0, l: Piece[] = [[1.75, D], [Math.min(4.4, L - 1.75), W]]; if (L - 6.15 > 0.1) l.push([L - 6.15, L - 6.15 > 1.7 ? W : B]); return atLeft ? l : l.reverse(); })();
        mass(boxRing(high), 0, G, { groundH: 2.62 }, inHigh, undefined, false); mass(boxRing(high), G, S2, { ...(sided ? { wall: boards, coat: 'boards' } : {}), floorH: 2.7, bayW: 6.4, skin: { win: [7, 5] } }, (side, len) => (side === 0 ? [[len / 2, W], [len / 2, W]] : side === 2 ? [[len / 2, W], [len / 2, W]] : upSide(len)), { p: 0.33, o: over, ...(along ? { g: mw / 2 < md ? SIDE.Front | SIDE.Back : SIDE.Left | SIDE.Right } : {}) });
        mass(boxRing(lower), 0, 3.4, { groundH: 3.42 }, (side, len) => (side === 0 ? roomy : side === 2 ? lowBack(len) : lowSide(len, near[side === 3 ? 0 : 1]!)), { p: 0.33, o: over, x: atLeft ? SIDE.Left : SIDE.Right, ...(along ? { g: atLeft ? SIDE.Right : SIDE.Left } : {}), ...(stack ? { stack: [atLeft ? lower.u1 - 1.6 : lower.u0 + 1.6, ...stack.slice(1)] } : {}) }, true);
        for (const p of parts) { const b = boxOf(p), inner = b.v1 <= main.v0 + 0.1 ? SIDE.Back : b.v0 >= main.v1 - 0.1 ? SIDE.Front : b.u1 <= main.u0 + 0.1 ? SIDE.Right : SIDE.Left; mass(p, 0, 2.72, { groundH: 2.78 }, (s, len, a, c) => (s === 0 && garage && wing && wing.p === p ? [[len, B]] : low(s, len, a, c)), { p: 0.33, o: 0.4, x: inner }, false); } count('houses on two levels');
        const du = atLeft ? lower.u0 + 0.88 : lower.u1 - 0.88; deep = entrance(du, main.v0, true, g.nos[0] ?? 0, hood, atLeft ? 1 : -1); shrubs(atLeft ? du + 1.4 : lower.u0 + 0.4, atLeft ? lower.u1 - 0.4 : du - 1.4, main.v0); finish(du, main.v0); return;
      } else if (half) { // a house and a half: rooms below a steep roof
        const p = r2(Math.min(0.85, Math.max(0.6, (g.H + 0.9 - 2.95) / (md / 2 + 0.35)))), n = mw > 8.5 ? 2 : 1; mass(g.ring, 0, 2.92, { groundH: 2.94 }, low, { p, o: 0.35, g: SIDE.Left | SIDE.Right, ...(chance(0.5) ? { boards: true as const } : {}), ...(parts.some((q) => boxOf(q).v1 <= main.v0 + 0.1) ? {} : { dorm: n === 2 ? [main.u0 + mw * 0.27, 1.7, main.u0 + mw * 0.73, 1.7] : [main.u0 + mw * 0.5, 1.8] }), ...(stack ? { stack: [stack[0]! > main.u0 + mw / 2 ? main.u1 - 0.7 : main.u0 + 0.7, ...stack.slice(1)] } : {}) }, false); count('houses and a half');
      } else { // a bungalow under one roof, garage and all
        const flush = parts.some((p) => { const b = boxOf(p); return b.v1 <= main.v0 + 0.1 && b.u0 < box.u0 + 0.1; }), gab = along ? (flush ? SIDE.Right : SIDE.Left | SIDE.Right) | (chance(0.5) ? SIDE.Front : 0) : chance(0.3) ? SIDE.Front : 0; mass(g.ring, 0, S, { groundH: r2(S + 0.02), ...(chance(0.12) ? { wall: [214, 210, 200] as RGB, coat: 'paint' as const } : {}) }, low, { p: pitch(Math.min(mw, md), S, 0.4), o: over, ...(gab ? { g: gab, ...(chance(0.6) ? { boards: true as const } : {}) } : {}), ...(stack ? { stack } : {}) }, raised); count('bungalows');
      }
      const du = doorLeft ? room.u0 + dw / 2 : room.u1 - dw / 2, up = raised && !two && !half && !split; deep = entrance(du, room.v, big ? raised : up, g.nos[0] ?? 0, hood, doorLeft ? 1 : -1);
      if (doorLeft) shrubs(du + 1.5, room.u1 - 0.3, room.v); else shrubs(room.u0 + 0.3, du - 1.5, room.v); for (const q of stretch) if (q !== room && q.u1 - q.u0 > 2.6 && chance(0.6)) shrubs(q.u0 + 0.3, q.u1 - 0.3, q.v); finish(du, room.v);

      /** Garage door or carport, driveway, car, way to the door. */
      function finish(du_: number, dv_: number): void {
        let ends_: number | null = null; if (garage) {
          const w = garage.u1 - garage.u0, um = (garage.u0 + garage.u1) / 2, doorW = wide ? Math.min(4.9, w - 0.8) : Math.min(2.7, w - 0.7); put(SPART.Garage, um, garage.v, CURB, 0, doorW, 2.15, Math.floor(R() * 3) + (wide ? 4 : 0), tint(pick([trim, trim, [236, 233, 224] as RGB, [120, 96, 78] as RGB])));
          if (drive(um - doorW / 2 - 0.25, um + doorW / 2 + 0.25, garage.v) !== null) { ends_ = um + (um < du_ ? 1 : -1) * (doorW / 2 + 0.2); if (wide) { park(um - 1.25, garage.v - 3.3, 0.45); park(um + 1.25, garage.v - 3.3, 0.35); } else park(um, garage.v - 3.3, 0.55); }
        } else {
          const tries = left ? [0, 1] : [1, 0]; for (const s of tries) { const u0 = s ? box.u1 + 0.35 : box.u0 - 3.35, u1 = u0 + 3, back = Math.min(main.v1 - 0.5, main.v0 + 6.4); if (!free({ u0, u1: u1 + (s ? 0.2 : 0), v0: main.v0 - 4, v1: back }) || drive(u0, u1, back) === null) continue; ends_ = s ? u0 : u1; if (chance(0.5) && !g.ring.some(([u, v]) => (s ? u > main.u1 + 0.1 : u < main.u0 - 0.1) && v < back)) { put(SPART.Carport, s ? main.u1 : main.u0, main.v0 + 3.2, CURB, s ? 1 : 3, 5.6, 3.25, 0, tint(trim)); count('carports'); park((u0 + u1) / 2, main.v0 + 3.4, 0.5); } else park((u0 + u1) / 2, main.v0 - 1.6, 0.55); break; }
        }
        const low = !two && !big; dress(R() < (low ? 0.5 : 0.35) ? (low ? 1 : 2) : low && chance(0.35) ? 2 : 0, tint(low && chance(0.6) ? trim : pick(SHUTTERS))); flank(ends_ !== null && ends_ > (box.u0 + box.u1) / 2 ? 0 : 1); tree(du_); if (garage && ends_ !== null && chance(0.07)) { const o = ends_ > (garage.u0 + garage.u1) / 2 ? 1 : -1, [x, z] = at(f, ends_ + o * 0.45, garage.v - 5); (plan.props['ball_hoop'] ??= []).push([r2(x), r3(CURB + base), r2(z), r2(yaw(f, o > 0 ? 3 : 1))]); count('hoops'); }
        path(du_, dv_, deep, ends_ !== null && (ends_ - du_) * (doorLeft ? -1 : 1) > 0 ? ends_ : null, g.road);
      }
    }

    /** Two houses under one roof, one the mirror of the other. */
    function pair(): void {
      const mid_ = (main.u0 + main.u1) / 2, uw = (box.u1 - box.u0) / 2, two = g.H >= 6.3, young = g.young, md = main.v1 - main.v0, mw = main.u1 - main.u0, S = 2.95, shared = chance(young ? 0.7 : 0.55), raised = !two && chance(0.7), G = 2.76, S2 = young ? 5.7 : 5.36, sided = !young && chance(0.6), front = fronts(g.ring);
      /** Stretches of one front wall that belongs to the left (0) or right (1) house: garage, door, windows. */
      const doorsAt: [number, number, number][] = [], doorsIn = [false, false], garages: [number, number][] = [], cache = new Map<string, Piece[]>();
      const lay = (u0: number, u1: number, v: number, h: number): Piece[] => {
        const k = `${u0.toFixed(1)} ${v.toFixed(1)} ${h}`, was = cache.get(k); if (was) return was; const L = u1 - u0, l: Piece[] = [], own = front.filter((q) => (h ? q.u1 > mid_ + 0.3 : q.u0 < mid_ - 0.3)), deepest = Math.max(...own.map((q) => (q.v < main.v0 + md * 0.5 ? q.v : -9))), here = !doorsIn[h] && L > 1.4 && (own.length < 2 || Math.abs(v - deepest) < 0.05 || L > uw * 0.8), gar = young && L > 2.8 && !garages.some((q) => q[0] === h);
        // written from the party wall outwards, then turned round for the house on the left
        if (gar) { const door = here && L > 4.4; if (door) l.push([1.65, D]); const left_ = L - (door ? 1.65 : 0) - 3; if (left_ > 1.5) l.push([left_, W]); else if (left_ > 0.05) l.push([left_, B]); l.push([3, 9]); }
        else if (here) { const far = !shared; const dw = Math.min(1.65, L); let left_ = L - dw; const living = Math.min(left_, 3.9), o: Piece[] = [[dw, D]]; left_ -= living; if (living > 0.05) o.push([living, living > 1.4 ? W : B]); if (left_ > 0.05) o.push([left_, left_ > 1.7 ? W : B]); if (far) o.reverse(); l.push(...o); }
        else { const n = Math.max(1, Math.round(L / 3.9)); for (let i = 0; i < n; i++) l.push([L / n, L > 1.7 ? W : B]); }
        if (!h) l.reverse(); let u = u0; l.forEach((q) => { if (q[1] === D) { doorsIn[h] = true; doorsAt.push([u + q[0] / 2, v, h]); } if (q[1] === 9) { garages.push([h, 0]); garage(u + q[0] / 2, v, h); q[1] = B; } u += q[0]; }); cache.set(k, l); return l;
      };
      const lowFront = (a: Pt, b: Pt): Piece[] => (a[0] < mid_ - 0.5 && b[0] > mid_ + 0.5 ? [...lay(a[0], mid_, a[1], 0), ...lay(mid_, b[0], a[1], 1)] : lay(a[0], b[0], a[1], (a[0] + b[0]) / 2 > mid_ ? 1 : 0));
      const low = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? lowFront(a, b) : side === 2 ? lowBack(len) : lowSide(len, near[side === 3 ? 0 : 1]!)), upper = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? lowFront(a, b).flatMap(([w]): Piece[] => (w < 1.15 ? blank(w) : [[w, W]])) : side === 2 ? Array.from({ length: Math.max(2, Math.round(len / 3.8)) }, (): Piece => [1, W]) : upSide(len));
      const pend: (() => void)[] = []; function garage(u: number, v: number, h: number): void { pend.push(() => { put(SPART.Garage, u, v, CURB, 0, 2.5, 2.15, Math.floor(hash1(g.seed + h, 5) * 3), tint([236, 233, 224])); if (drive(u - 1.5, u + 1.5, v) !== null) park(u, v - 3.2, 0.6); }); }
      const stack = chance(0.6) ? [mid_ + 0.6, main.v0 + md * 0.5, 1.1, 0.7, 0] : undefined, inFront = rest(g.ring, main).some((p) => boxOf(p).v1 <= main.v0 + 0.1), along = chance(0.5), p2 = r2(Math.min(young ? 0.55 : 0.42, Math.max(0.32, (g.H - (two ? S2 : S) - 0.17) / (Math.min(md, mw) / 2 + 0.5)))), gab = inFront ? SIDE.Front | (along ? SIDE.Left | SIDE.Right : 0) : along ? SIDE.Left | SIDE.Right : 0;
      if (two) { mass(g.ring, 0, G, { groundH: 2.78 }, low, undefined, false); mass(g.ring, G, S2, { ...(sided ? { wall: boards, coat: 'boards' as const } : {}), floorH: 2.9, bayW: 6.4, skin: { win: [7, 5] } }, upper, { p: p2, o: young ? 0.4 : 0.55, ...(gab ? { g: gab, ...(young && chance(0.5) ? { boards: true as const } : {}) } : {}), ...(stack ? { stack } : {}) }); count(young ? 'pairs with garages' : 'pairs of two storeys'); }
      else { mass(g.ring, 0, raised ? 3.32 : S, { groundH: raised ? 3.34 : 2.97 }, low, { p: p2, o: 0.6, ...(gab ? { g: gab, ...(chance(0.5) ? { boards: true as const } : {}) } : {}), ...(stack ? { stack } : {}) }, raised); count('pairs of bungalows'); }
      for (const q of pend) q(); dress(chance(0.3) ? 2 : !two && chance(0.5) ? 1 : 0, tint(pick(SHUTTERS))); const hood = young ? 2 : pick([0, 1, 2, 2]);
      for (const [u, v, h] of doorsAt.sort((a, b) => a[0] - b[0])) {
        const out = h ? 1 : -1, deep = entrance(u, v, raised, g.nos[h] ?? 0, two ? hood || 1 : hood, shared ? out : -out); let end: number | null = null;
        if (!young) { const s = h, u0 = s ? box.u1 + 0.3 : box.u0 - 3.1, back = main.v0 + 5; if (free({ u0, u1: u0 + 2.8, v0: main.v0 - 4, v1: back }) && drive(u0, u0 + 2.8, back) !== null) { end = s ? u0 : u0 + 2.8; park(u0 + 1.4, main.v0 - 1.5, 0.55); } else { const e = s ? box.u1 - 2.9 : box.u0 + 0.1; if (drive(e, e + 2.8, (front.find((q) => q.u0 - 0.1 <= e && q.u1 + 0.1 >= e + 2.8)?.v ?? main.v0) - 1.2) !== null) { end = s ? e : e + 2.8; park(e + 1.4, main.v0 - 4.2, 0.6); } } }
        path(u, v, deep, end !== null && (end - u) * out > 1.2 ? end : null, g.road); if (!young) { const q = front.find((w) => Math.abs(w.v - v) < 0.05 && w.u0 < u && w.u1 > u)!, a = h ? Math.max(q.u0, mid_) : q.u0, c = h ? q.u1 : Math.min(q.u1, mid_); if (u - a > c - u) shrubs(a + 0.3, u - 1.4, v); else shrubs(u + 1.4, c - 0.3, v); }
      }
    }

    /** A row whose houses stand one behind the other at an angle: the outline stays as it is, and every wall that looks to the front is a house. */
    function saw(): void {
      const r = g.raw, n = r.length / 2, G = 2.72, S2 = Math.min(5.9, Math.max(5.5, g.H)), sided = chance(0.6), second = pick(BOARDS), low: number[] = [], bays: number[] = [], high: number[] = [], own = f, doorsAt: [Frame, number, number, boolean][] = []; let k = 0;
      for (let e = 0; e < n; e++) {
        const ax = r[e * 2]!, az = r[e * 2 + 1]!, bx = r[((e + 1) % n) * 2]!, bz = r[((e + 1) % n) * 2 + 1]!, L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue; const w: Frame = { x: ax, z: az, dx: (bx - ax) / L, dz: (bz - az) / L }, look = w.dz * own.dz + w.dx * own.dx, m = Math.max(1, Math.round(L / 5.6)), part: Piece[] = [];
        if (look > 0.3 && L > 3.2) for (let i = 0; i < m; i++) { const flip = (k++ & 1) === 1, one: Piece[] = [[1.55, D], [L / m - 1.55, W]]; if (flip) one.reverse(); doorsAt.push([w, (i * L) / m + (flip ? L / m - 0.775 : 0.775), L / m, flip]); part.push(...one); } else if (L > 9 || (look < -0.3 && L > 3.2)) for (let i = 0, c = Math.max(1, Math.round(L / 3)); i < c; i++) part.push([L / c, L > 9 && i % 4 === 1 ? D : W]); else part.push([L, L > 3.4 && chance(0.5) ? W : B]);
        let t = 0; for (const [q, what] of part) { low.push(...[ax + w.dx * t, az + w.dz * t].map(r2)); bays.push(word([what], false)); for (const [h] of what === B || q < 1.7 ? blank(q) : [[q, W] as Piece]) { high.push(...[ax + w.dx * t, az + w.dz * t].map(r2)); t += h; } }
      }
      const common = { ...(first.osm ? { osm: first.osm } : {}), style: FacadeStyle.BrickHouse, glass: GLASS, trim, balcony: 0, roof: RoofKind.Flat, seed, use: 1 as const }; recs.push({ ...common, frontage: [], outer: low, y0: r2(base), y1: r2(base + G), wall: brick, floorH: 2.6, groundH: G + 0.02, bayW: 5.8, tier: 0, bays }, { ...common, frontage: [], outer: high, y0: r2(base + G), y1: r2(base + S2), wall: sided ? second : brick, ...(sided ? { coat: 'boards' as const } : {}), floorH: 2.8, groundH: 2.8, bayW: 5.8, tier: 1, skin: { win: [7, 5] } });
      const hood = pick([1, 1, 2]), left = [...g.nos]; for (const [w, u, room, flip] of doorsAt) { f = w; const deep = entrance(u, 0, false, left.shift() ?? 0, hood, flip ? -1 : 1), [x, z] = at(w, u, -deep), far = road.ray(x, z, -w.dz, w.dx, 30); if (far < 16) path(u, 0, deep, null, far + deep); shrubs(flip ? u - room + 1.4 : u + 1.3, flip ? u - 1.3 : u + room - 1.4, 0); } f = own; count('staggered rows'); count('houses in rows', doorsAt.length);
    }

    /** Several houses side by side: the same front again and again, two storeys, flat or nearly flat on top. */
    function row(): void {
      const G = 2.72, S2 = Math.min(5.6, Math.max(5.3, g.H - 0.5)), sided = chance(0.6), front = fronts(g.ring), all = front.reduce((s, q) => s + q.u1 - q.u0, 0), uw = all / g.units, flat = g.H < 7.4 && g.ring.length > 8 || chance(0.3), second = pick(BOARDS), doorsAt: [number, number, boolean][] = []; let n = 0;
      const cuts = new Map<string, Piece[]>(), lay = (a: Pt, b: Pt): Piece[] => { const k = `${a[0].toFixed(1)} ${a[1].toFixed(1)}`, was = cuts.get(k); if (was) return was; const L = b[0] - a[0], m = Math.max(1, Math.round(L / uw)), w = L / m, l: Piece[] = []; if (w < 3.4) { cuts.set(k, [[L, L > 1.7 ? W : B]]); return cuts.get(k)!; } for (let i = 0; i < m; i++) { const flip = (n++ & 1) === 1, dw = 1.55, one: Piece[] = [[dw, D], [w - dw, W]]; if (flip) one.reverse(); const u = a[0] + i * w; doorsAt.push([flip ? u + w - dw / 2 : u + dw / 2, a[1], flip]); l.push(...one); } cuts.set(k, l); return l; };
      const low = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? lay(a, b) : side === 2 ? lowBack(len) : lowSide(len, true)), upper = (side: number, len: number, a: Pt, b: Pt): Piece[] => (side === 0 ? lay(a, b).flatMap(([w]): Piece[] => (w < 1.15 ? blank(w) : [[w, W]])) : side === 2 ? Array.from({ length: Math.max(1, Math.round(len / 3)) }, (): Piece => [1, W]) : blank(len));
      mass(g.ring, 0, G, { groundH: 2.74 }, low, undefined, false); mass(g.ring, G, flat ? S2 + 0.35 : S2, { ...(sided ? { wall: second, coat: 'boards' as const } : {}), floorH: 2.9, bayW: 6.4, skin: { win: [7, 5] } }, upper, flat ? undefined : { p: 0.32, o: 0.4, g: SIDE.Left | SIDE.Right }); count('rows'); count('houses in rows', g.units);
      const t = tint(trim), hood = pick([1, 2]); doorsAt.sort((a, b) => a[0] - b[0]).forEach(([u, v, flip], i) => { const deep = entrance(u, v, false, g.nos[i] ?? 0, hood, flip ? -1 : 1); if (g.road < 20) path(u, v, deep, null, g.road); shrubs(flip ? u - uw + 1.4 : u + 1.3, flip ? u - 1.3 : u + uw - 1.4, v); }); void t;
    }
  }
  log(Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(', '));
  plan.lawns = plan.lawns.length ? union(plan.lawns) : []; return { plan, made, gone };
}

const mid = (r: readonly number[]): [number, number] => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]!; z += r[i + 1]!; } return [(x / r.length) * 2, (z / r.length) * 2]; };
const shoe = (r: readonly number[]): number => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j]! * r[i + 1]! - r[i]! * r[j + 1]!; return s / 2; };
/** How much of a's walls runs along b. */
function touch(a: readonly number[], b: readonly number[]): number {
  let s = 0; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { const L = Math.hypot(a[i]! - a[j]!, a[i + 1]! - a[j + 1]!), n = Math.max(1, Math.ceil(L / 0.5)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a[j]! + (a[i]! - a[j]!) * t, z = a[j + 1]! + (a[i + 1]! - a[j + 1]!) * t; let d = Infinity; for (let e = 0, c = b.length - 2; e < b.length; c = e, e += 2) { const dx = b[e]! - b[c]!, dz = b[e + 1]! - b[c + 1]!, q = Math.max(0, Math.min(1, ((x - b[c]!) * dx + (z - b[c + 1]!) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - b[c]! - dx * q, z - b[c + 1]! - dz * q)); } if (d < 0.4) s += L / n; } } return s;
}

/** Which records belong together, where their street is, and how many houses they are. */
function gather(list: BuildingRec[], cand: number[], doors: Address, road: Field, solid: Field, streets: StreetsFile): Group[] {
  const boxes = new Map(cand.map((i) => { const r = list[i]!.outer; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let k = 0; k < r.length; k += 2) { a = Math.min(a, r[k]!); c = Math.max(c, r[k]!); b = Math.min(b, r[k + 1]!); d = Math.max(d, r[k + 1]!); } return [i, [a, b, c, d]] as const; })), up = new Map(cand.map((i) => [i, i])), root = (i: number): number => { while (up.get(i) !== i) i = up.get(i)!; return i; }, links: [number, number, number][] = [];
  for (const [x, i] of cand.entries()) for (const j of cand.slice(x + 1)) { const p = boxes.get(i)!, q = boxes.get(j)!; if (p[0] > q[2] + 0.5 || q[0] > p[2] + 0.5 || p[1] > q[3] + 0.5 || q[1] > p[3] + 0.5) continue; const t = touch(list[i]!.outer, list[j]!.outer); if (t > 3.4) links.push([t, i, j]); }
  // narrow ones make a row, wide ones only pairs
  const width = (i: number): number => { const r = list[i]!.outer, [dx, dz] = grain(r); let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let k = 0; k < r.length; k += 2) { const u = r[k]! * dx + r[k + 1]! * dz, v = r[k]! * dz - r[k + 1]! * dx; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); } return Math.min(b - a, d - c); }, taken = new Set<number>(); for (const [, i, j] of links.sort((a, b) => b[0] - a[0])) { const thin = width(i) < 7.2 && width(j) < 7.2; if (!thin && (taken.has(i) || taken.has(j))) continue; taken.add(i); taken.add(j); up.set(root(i), root(j)); }
  const sets = new Map<number, number[]>(); for (const i of cand) { const r = root(i), l = sets.get(r); if (l) l.push(i); else sets.set(r, [i]); }
  const lanes = new Map<string, Line[]>(); for (const e of streets.edges) if (e.name && !e.elev) { const k = doors.key(e.name), l = lanes.get(k); if (l) l.push(e.pts); else lanes.set(k, [e.pts]); }
  const out: Group[] = []; for (const ids of sets.values()) {
    const whole = ids.length === 1 ? [list[ids[0]!]!.outer] : closing(polySet(ids.map((i) => [list[i]!.outer])), 0.4).filter((p) => p.length > 2).map((p) => p.flatMap((q) => [q.x / 100, q.y / 100])).sort((a, b) => Math.abs(shoe(b)) - Math.abs(shoe(a))), r = whole[0]!, A = Math.abs(shoe(r)), [cx, cz] = mid(r), nums = doors.near(cx, cz, 60).filter((d) => { for (const i of ids) if (hits(list[i]!.outer, d.x, d.z, 1.2)) return true; return false; }), names = new Map<string, number>(); for (const d of nums) names.set(d.street, (names.get(d.street) ?? 0) + 1); const street = [...names].sort((a, b) => b[1] - a[1])[0]?.[0], mine = nums.filter((d) => d.street === street), homes = [...new Map(mine.map((d) => [`${d.no}${d.suf}`, d])).values()];
    // the side that looks to the street of the address, or else to the nearest road
    const [gx, gz] = grain(r), dirs = [[gx, gz], [gz, -gx], [-gx, -gz], [-gz, gx]] as const, half = (nx: number, nz: number): number => { let m = 0; for (let i = 0; i < r.length; i += 2) m = Math.max(m, (r[i]! - cx) * nx + (r[i + 1]! - cz) * nz); return m; }; let to: [number, number] | null = null; if (street) { let best = 70; for (const l of lanes.get(street) ?? []) for (let i = 2; i < l.length; i += 2) { const dx = l[i]! - l[i - 2]!, dz = l[i + 1]! - l[i - 1]!, t = Math.max(0, Math.min(1, ((cx - l[i - 2]!) * dx + (cz - l[i - 1]!) * dz) / (dx * dx + dz * dz || 1))), x = l[i - 2]! + dx * t - cx, z = l[i - 1]! + dz * t - cz, d = Math.hypot(x, z); if (d < best) { best = d; to = [x / d, z / d]; } } }
    const ext = dirs.map(([nx, nz]) => half(nx, nz) + half(-nx, -nz)), long = homes.length > 2 || ids.length > 2 || A > 420; let best = -Infinity, side = 0, dist = Infinity; dirs.forEach(([nx, nz], k) => { const h = half(nx, nz), far = road.ray(cx + nx * (h + 0.3), cz + nz * (h + 0.3), nx, nz, 60), wall = solid.ray(cx + nx * (h + 0.6), cz + nz * (h + 0.6), nx, nz, 60); let s = to ? (nx * to[0] + nz * to[1]) * 60 : 0; s -= Math.min(far, 60) + (wall < far - 1 ? 25 : 0); if (long && ext[k]! > ext[(k + 1) % 4]! * 1.25) s -= 60; if (s > best) { best = s; side = k; dist = far; } });
    const [nx, nz] = dirs[side]!, dx = nz, dz = -nx; let u0 = Infinity, v0 = -Infinity; for (let i = 0; i < r.length; i += 2) { u0 = Math.min(u0, r[i]! * dx + r[i + 1]! * dz); v0 = Math.max(v0, r[i]! * nx + r[i + 1]! * nz); }
    const f: Frame = { x: u0 * dx + v0 * nx, z: u0 * dz + v0 * nz, dx, dz }, q = squared(r, f), H0 = list[ids[0]!]!.y1 - list[ids[0]!]!.y0, odd = !q || q.off > 0.2 || q.ring.length > 26; if (odd && (ids.length > 1 || A < 200 || H0 > 9)) continue; const b = boxOf(odd ? Array.from({ length: r.length / 2 }, (_, i) => uv(f, r[i * 2]!, r[i * 2 + 1]!)) : q!.ring), Wd = b.u1 - b.u0, Dp = b.v1 - b.v0, narrow = ids.length > 2, count = narrow ? ids.length : homes.length, kind: Group['kind'] = odd ? 'saw' : narrow || (count >= 3 && Wd > count * 4.4) || (count < 1 && Wd > 25) || (A > MOST && Wd > 25) ? 'row' : Wd > 12.5 && (ids.length === 2 || count === 2) ? 'pair' : 'house'; if (kind !== 'row' && kind !== 'saw' && A > MOST) continue;
    const units = kind === 'pair' ? 2 : kind === 'row' ? (count >= 3 ? count : Math.max(3, Math.round(Wd / 5.9))) : 1, order = homes.map((h) => ({ u: uv(f, h.x, h.z)[0], no: h.no })).sort((a, c) => a.u - c.u), hs = ids.map((i) => list[i]!.y1 - list[i]!.y0).sort((a, c) => a - c), lead = list[ids[0]!]!;
    const nos = kind === 'pair' ? [order.filter((o) => o.u < (b.u0 + b.u1) / 2 + 1.5)[0]?.no ?? order[0]?.no ?? 0, order.at(-1)?.no ?? 0] : order.map((o) => o.no); if (kind === 'pair' && nos[0] === nos[1]) nos[1] = 0;
    out.push({ ids, ring: odd ? boxRing(b) : q!.ring, raw: r, f, W: Wd, D: Dp, H: hs[hs.length >> 1]!, base: lead.y0, kind, units, nos, seed: lead.seed, young: kind === 'pair' && f.x < 1900 && f.x > 1490 && f.z > -2570 && f.z < -2230, road: dist });
  } return out;
}
function hits(r: readonly number[], x: number, z: number, m: number): boolean { let c = false, d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j]!, az = r[j + 1]!, dx = r[i]! - ax, dz = r[i + 1]! - az; if (az + dz > z !== az > z && x < (dx * (z - az)) / dz + ax) c = !c; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return c || d < m; }
void wings; void squares; void trace; void diff;
