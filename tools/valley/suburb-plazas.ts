/**
 * The plazas along Don Mills Road, Lawrence Avenue and their side streets: a row of shops behind a parking lot, a supermarket, a restaurant that stands alone. The survey draws them as boxes as high as the
 * machines on their roofs and does not know which side is the front. Here the front is the wall that the lot lies before and the shops are entered by: glass under a covered walk on posts, above it a tall band
 * where every shop has a sign of its own (tools/signs/plan.ts finds the edge of such a roof by itself), taller blocks at the large shops; behind are plain walls with doors, meters and bins.
 * Names come from the lists of real businesses; what is left over is for lease.
 */
import { rng } from '../../src/core/geo.ts';
import { hash1 } from '../../src/world/passengers.ts';
import { SPART } from '../../src/world/suburb-types.ts';
import { FacadeStyle, RoofKind, type BuildingRec, type RGB, type ShopRec, type StreetsFile } from '../../src/shared/city-types.ts';
import { beyond } from '../../src/shared/core.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { readOsm } from '../data/harbour-osm.ts';
import { businesses, type Shop } from '../data/shops-real.ts';
import { shopDoor } from '../../src/shared/shops.ts';
import { buffer, diff, dropSmall, Field, inter, offset, pieces, polySet, polysToSet, r2, r3, setArea, shoelace, simplifyLine, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { at, boxRing, type Frame, grain, ringOf, squared, uv, yaw } from './suburb-frame.ts';
import type { Plan } from './suburb-homes.ts';

const ZONE = { x0: 1000, z1: -1100 }, CURB = 0.15, GLASS: RGB = [58, 66, 72];
/** Underside of the covered walk; how far it reaches out. */ const UNDER = 3.12, DEEP = 2.5;
/** The widest single shop front; larger shops have two or three side by side. */ const FRONT = 12.5;

type Clad = 'red' | 'buff' | 'plain' | 'metal';
/** Seeds decide what a plain wall is made of (`cladding` in facade.wgsl). */
function seedOf(from: number, c: Clad): number { for (let i = 0; i < 65536; i++) { const s = (from + i) & 0xffff, r = hash1(s, 22), buff = hash1(s, 23) > 0.5; if (c === 'metal' ? r > 0.85 : c === 'plain' ? r >= 0.4 && r <= 0.85 : r < 0.4 && buff === (c === 'buff')) return s; } return from; }

/** Walls, band and posts that go together. */
interface Look { wall: RGB; clad: Clad; band: RGB; bandClad: Clad; high: RGB; post: 0 | 1 | 2; tone: RGB; trim: RGB }
const LOOKS: Look[] = [
  { wall: [176, 156, 128], clad: 'buff', band: [222, 214, 198], bandClad: 'plain', high: [206, 192, 168], post: 1, tone: [70, 66, 62], trim: [52, 50, 48] },
  { wall: [126, 82, 66], clad: 'red', band: [198, 186, 166], bandClad: 'plain', high: [172, 150, 122], post: 2, tone: [126, 82, 66], trim: [60, 52, 46] },
  { wall: [198, 192, 180], clad: 'plain', band: [92, 98, 104], bandClad: 'metal', high: [126, 130, 134], post: 0, tone: [226, 224, 218], trim: [40, 42, 44] },
  { wall: [150, 118, 92], clad: 'buff', band: [86, 68, 56], bandClad: 'metal', high: [196, 180, 154], post: 1, tone: [58, 50, 44], trim: [44, 40, 38] },
  { wall: [206, 200, 188], clad: 'plain', band: [234, 231, 224], bandClad: 'plain', high: [168, 118, 88], post: 0, tone: [150, 152, 152], trim: [70, 72, 74] },
];
const tint = (c: readonly number[]): number => (c[0]! | (c[1]! << 8) | (c[2]! << 16)) >>> 0;

/** How wide a shop is in a plaza, by its name or its trade, in metres. */
const NAMED: [RegExp, number][] = [[/superstore|supermarket|food ?mart|no frills|freshco/i, 30], [/shoppers|rexall/i, 23], [/fitness/i, 22], [/nature store|sports/i, 17], [/smoke|mini mart|vape/i, 6]];
const TRADE: Record<string, number> = { grocery: 11, pharmacy: 10, bank: 13, gym: 18, furniture: 14, bistro: 10.5, italian: 11, sushi: 8, noodles: 8.5, chinese: 10.5, burger: 10, breakfast: 10, pub: 11, sportsbar: 13, streetwear: 9, liquor: 12, arcade: 11, clinic: 8 };
const wide = (s: Shop): number => NAMED.find(([re]) => re.test(s.name))?.[1] ?? TRADE[s.type] ?? 7;
/** Counters inside a supermarket: no door of their own. */ const INSIDE = /^(bento sushi|superstore)$/i, STORE = /superstore|supermarket|walmart|costco|canadian tire|home depot/i;

interface Tenant { s: Shop | null; want: number; /** metres along the wall, if known */ u?: number }
interface Unit { u0: number; u1: number; t: Tenant }
interface Wall { e: number; f: Frame; L: number; /** share of parking before it */ open: number; shut: boolean; known: Tenant[]; units: Unit[]; /** shops along all of it */ whole: boolean; front: boolean; /** how far it stands out, for walls that look the same way */ out: number }
interface Body { ids: number[]; ring: Line; area: number; H: number; walls: Wall[] }
export interface Plazas { made: Map<number, BuildingRec[]>; gone: Set<number>; /** the shops of these buildings are new */ shops: Map<number, Omit<ShopRec, 'b'>[]>; /** ground: paved ways before the shops, asphalt, planted islands */ pave: Paths; asphalt: Paths; lawn: Paths }

const middle = (r: Line): [number, number] => { let x = 0, z = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i]! / n; z += r[i + 1]! / n; } return [x, z]; };
const inside = (r: Line, x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const away = (r: Line, x: number, z: number): number => { if (inside(r, x, z)) return 0; let m = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i]! - r[j]!, dz = r[i + 1]! - r[j + 1]!, t = Math.max(0, Math.min(1, ((x - r[j]!) * dx + (z - r[j + 1]!) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(r[j]! + dx * t - x, r[j + 1]! + dz * t - z)); } return m; };

/** An outline without crumbs: no corners within a hand's breadth, none in the middle of a wall, no little bays; the way round that buildings.json wants. */
function plain(r: Line): Line {
  let p = r.slice(); if (p.length / 2 > 16) { const [dx, dz] = grain(p), [x, z] = middle(p), f = { x, z, dx, dz }, q = squared(p, f, 2.7); if (q && q.off < 0.05) p = ringOf(f, q.ring); }
  for (let again = true; again && p.length > 8; ) { again = false; for (let i = 0; i < p.length; i += 2) { const a = (i + p.length - 2) % p.length, c = (i + 2) % p.length, L = Math.hypot(p[c]! - p[a]!, p[c + 1]! - p[a + 1]!), h = Math.abs((p[c]! - p[a]!) * (p[i + 1]! - p[a + 1]!) - (p[c + 1]! - p[a + 1]!) * (p[i]! - p[a]!)) / (L || 1); if (h < 0.35 || Math.hypot(p[i]! - p[a]!, p[i + 1]! - p[a + 1]!) < 0.6) { p.splice(i, 2); again = true; break; } } }
  if (shoelace(p) > 0) { const o: Line = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); p = o; } return p.map(r2);
}

export function planPlazas(list: BuildingRec[], old: readonly ShopRec[], streets: StreetsFile, plan: Plan, log: (s: string) => void): Plazas {
  const res: Plazas = { made: new Map(), gone: new Set(), shops: new Map(), pave: [], asphalt: [], lawn: [] }, all = businesses(), lot = new Field(polysToSet(streets.lot)), pavement = new Field(polysToSet(streets.sidewalk)), road = new Field(polysToSet(streets.road)), solid = new Field(union(polySet(list.filter((b) => b.y0 < 2 && b.y1 > 0.6).map((b) => [b.outer]))));
  const mainRoad = Field.lines(streets.edges.filter((e) => /^(primary|secondary)$/.test(e.cls) && e.name).map((e) => e.pts)), tally: Record<string, number> = {}, count = (k: string, n = 1): void => { tally[k] = (tally[k] ?? 0) + n; };
  const ways = new Map<string, number[]>(); list.forEach((b, i) => { if (b.use !== 3 || b.tier || b.y0 > 1 || b.y0 < -0.5 || !b.osm || b.style === FacadeStyle.Blank || b.holes?.length) return; const [x, z] = middle(b.outer); if (x < ZONE.x0 || z > ZONE.z1 || beyond(x, z) > 0) return; const l = ways.get(b.osm); if (l) l.push(i); else ways.set(b.osm, [i]); });

  for (const [osm, ids] of ways) {
    const recs = ids.map((i) => ({ i, b: list[i]!, a: Math.abs(shoelace(list[i]!.outer)) })), area = recs.reduce((s, q) => s + q.a, 0), H = recs.reduce((s, q) => s + (q.b.y1 - q.b.y0) * q.a, 0) / area;
    const found = all.filter((s) => !s.vacant && !(s.level && s.level > 0) && recs.some((q) => away(q.b.outer, s.x, s.z) < 4)), store = found.find((s) => STORE.test(s.name)), placed = old.filter((s) => s.real && ids.includes(s.b)).length;
    if (!found.length || area < 150 || H > (store ? 16 : 10.6) || (area > 450 && placed >= found.length * 0.6)) continue;
    const names = new Set<string>(), shops = found.filter((s) => { if ((store && s !== store && INSIDE.test(s.name)) || names.has(s.name)) return false; names.add(s.name); return true; }), R = rng(Number(osm.slice(1)) % 1e9), chance = (p: number): boolean => R() < p;
    const single = shops.filter((s) => s.house || s === store), kind = area < 450 && shops.length === 1 ? 'pad' : store || (single.length === 1 && shops.length === 1 && area > 900) ? 'box' : 'strip', floors = kind === 'strip' && area < 2600 && H > 8.6 ? 2 : 1;
    const look = LOOKS[Math.floor(R() * LOOKS.length)]!, first = recs.reduce((p, q) => (q.a > p.a ? q : p)).b, bodies = join(recs.map((q) => ({ i: q.i, ring: q.b.outer, a: q.a, h: q.b.y1 - q.b.y0 })), area);
    const Hs = kind === 'pad' ? 4.7 : kind === 'box' ? Math.max(6.6, Math.min(9.4, H * 0.9)) : floors === 2 ? Math.min(8.6, H) : Math.max(6.05, Math.min(6.9, H * 0.78));

    // which walls look to the parking, and who is known to be where
    for (const b of bodies) b.walls = walls(b.ring);
    const every = bodies.flatMap((b) => b.walls), pool: Tenant[] = [];
    for (const s of shops) {
      const t: Tenant = { s, want: wide(s) }; if (s.exact && !s.house && s !== store) { let best: Wall | null = null, d = 17; for (const w of every) { if (w.shut || w.open < 0.25 || w.L < 6) continue; const [u, v] = uv(w.f, s.x, s.z), q = Math.hypot(Math.max(0, -u, u - w.L), v < 0 ? v * 1.5 : v); if (q < d) { d = q; best = w; } } if (best) { t.u = uv(best.f, s.x, s.z)[0]; best.known.push(t); continue; } } pool.push(t);
    }
    const score = (w: Wall): number => { if (w.shut || w.L < 4) return 0; const x = w.f.x + (w.f.dx * w.L) / 2, z = w.f.z + (w.f.dz * w.L) / 2, m = mainRoad.near(x, z, 160), to = Number.isFinite(m.d) && mainRoad.ray(x, z, -w.f.dz, w.f.dx, 170) < 170 ? 1.25 : 1; return w.L * w.open * (1 + 0.8 * Math.min(3, w.known.length)) * to; };
    const need = [...pool, ...every.flatMap((w) => w.known)].reduce((s, t) => s + t.want, 0);
    if (kind === 'box') {
      const b = bodies.reduce((p, q) => (q.area > p.area ? q : p)), same = (w: Wall): Wall[] => b.walls.filter((q) => q.f.dx * w.f.dx + q.f.dz * w.f.dz > 0.96), best = b.walls.reduce((p, q) => (same(q).reduce((s, w) => s + score(w), 0) > same(p).reduce((s, w) => s + score(w), 0) ? q : p)), side = same(best).filter((w) => w.L > 6 && !w.shut), big = pool.find((t) => t.s === (store ?? shops[0]))!;
      const door = side.filter((w) => w.L > 17).sort((p, q) => q.out - p.out)[0] ?? best; for (const w of side) w.front = true; pool.splice(pool.indexOf(big), 1); big.want = Math.min(24, door.L * 0.55); big.u = door.L * (door.known.length ? 0.4 : 0.5); door.known.push(big); for (const w of b.walls) if (!side.includes(w)) { pool.push(...w.known); w.known = []; } pool.forEach((t, i) => { t.u = i & 1 ? door.L - 5 - i * 4 : 5 + i * 5; door.known.push(t); }); pool.length = 0;
    } else {
      for (const b of bodies) { const w = b.walls.reduce((p, q) => (score(q) > score(p) ? q : p)); if (score(w) <= 0 || w.open < 0.3) continue; w.front = w.whole = true; const n = b.walls.length; if (kind === 'pad') continue; for (const d of [1, n - 1]) for (let e = (w.e + d) % n, p = w; e !== w.e; e = (e + d) % n) { const q = b.walls[e]!; if (q.shut || q.open < 0.22 || q.L < 4 || p.f.dx * q.f.dx + p.f.dz * q.f.dz < 0.62) break; q.front = q.whole = true; p = q; } }
      const have = (): number => every.reduce((s, w) => s + (w.whole ? w.L : 0), 0); for (const w of every.filter((q) => !q.whole).sort((p, q) => score(q) - score(p))) { if (score(w) <= 0 || w.L < 8 || w.open < 0.35) continue; if (w.known.length) { w.front = true; w.whole = w.open >= 0.55 && w.L > 20 && need > have() * 0.75; } else if (need > have() * 1.02 && w.open > 0.6 && w.L > 15) w.front = w.whole = true; }
    }

    // everybody gets a stretch of wall; those whose address is all we know go where there is room
    const fronts = every.filter((w) => w.front), lack = (w: Wall): number => w.L - 0.9 - w.known.reduce((s, t) => s + t.want * 1.15, 0); if (!fronts.length) { count('plazas without a front'); continue; }
    for (const t of pool.sort((p, q) => q.want - p.want)) { const w = fronts.filter((q) => q.whole).sort((p, q) => lack(q) - lack(p))[0] ?? fronts[0]!; t.u = w.L * (0.08 + 0.84 * R()); w.known.push(t); }
    for (const w of fronts) w.units = layout(w, kind === 'strip' ? R : null); if (kind === 'pad') sides(bodies[0]!);

    for (const b of bodies) {
      const base = list[b.ids[0]!]!, n = b.walls.length, seed = seedOf((base.seed * 5 + 11) & 0xffff, look.clad), made: BuildingRec[] = [], shopsHere: Omit<ShopRec, 'b'>[] = [], front = b.walls.filter((w) => w.front && (w.whole || w.units.length));
      const rec = (ring: Line, y0: number, y1: number, o: Partial<BuildingRec> = {}): BuildingRec => ({ osm, outer: ring.map(r2), y0: r2(y0), y1: r2(y1), style: FacadeStyle.Blank, wall: look.wall, glass: GLASS, trim: look.trim, floorH: 3, groundH: 4.2, bayW: 4.5, balcony: 0, roof: RoofKind.Flat, tier: y0 > 1 ? 1 : 0, seed, use: 3, frontage: [], ...o });
      made.push({ ...rec(b.ring, base.y0, base.y0 + Hs), ...(first.name ? { name: first.name } : {}), ...(floors === 2 ? { style: FacadeStyle.ModernPodium, floorH: 3.4 } : {}), frontage: front.map((w) => w.e) });
      for (const w of front) for (const u of w.units) { const n = Math.max(1, Math.ceil((u.u1 - u.u0) / FRONT)), l = (u.u1 - u.u0) / n; for (let i = 0; i < n; i++) shopsHere.push({ name: u.t.s?.name ?? 'For Lease', kind: u.t.s?.kind ?? 'office', e: w.e, u0: r2(u.u0 + i * l), u1: r2(u.u0 + (i + 1) * l), real: !!u.t.s, type: u.t.s?.type ?? 'vacant' }); count(u.t.s ? 'shops' : 'units for lease'); }

      if (kind === 'pad') { const hat = toPolys(offset(polySet([[b.ring]]), 0.5, 'miter'))[0]; if (hat) made.push(rec(plain(hat.outer), UNDER, 4.95, { wall: look.band, seed: seedOf(seed, look.bandClad) })); }
      // the covered walk: along the whole of a front, over the doors only elsewhere; where two fronts meet it goes round the corner
      const cover: Line[] = [], stand: [number, number, number][] = []; if (kind !== 'pad') for (const w of front) {
        const beside = (d: number): Wall | null => { const q = b.walls[(w.e + d + n) % n]!; return w.whole && q.front && q.whole ? q : null; }, prev = beside(-1), next = beside(1);
        for (const s of blocks(w, kind, Hs, R)) {
          const from = s.u0 < 0.01 ? prev : null, to = s.u1 > w.L - 0.01 ? next : null, deep = from || to ? DEEP : s.deep, p0 = from ? miter(from, w, DEEP) : at(w.f, s.u0, -deep), p1 = to ? miter(w, to, DEEP) : at(w.f, s.u1, -deep), ring = [...p0, ...p1, ...at(w.f, s.u1, 0.14), ...at(w.f, s.u0, 0.14)].map(r2), col = s.high ? look.high : look.band;
          made.push(rec(ring, s.y0, s.y1, { wall: col, floorH: 6, seed: seedOf(seed + (s.high ? 977 : 311), s.high && look.post === 2 ? look.clad : s.high ? 'plain' : look.bandClad) })); cover.push(ring); count('blocks over the walk');
          if (s.piers) { for (const u of [s.u0 + 0.62, s.u1 - 0.62]) { stand.push([...at(w.f, u, -s.deep + 0.5), 0.55]); made.push(rec(ringOf(w.f, boxRing({ u0: u - 0.55, u1: u + 0.55, v0: -s.deep + 0.07, v1: -s.deep + 0.9 })), 0, s.y0 + 0.05, { wall: look.wall })); } continue; }
          const L = s.u1 - s.u0, m = Math.max(1, Math.round(L / (look.post === 2 ? 6.4 : 5.2))), thick = look.post === 2 ? 0.62 : 0.16; for (let i = 0; i <= m; i++) { if ((i === 0 && (from || s.after)) || (i === m && to)) continue; const [x, z] = at(w.f, i === 0 ? s.u0 + 0.42 : i === m ? s.u1 - 0.42 : s.u0 + (L * i) / m, -deep + 0.2 + thick / 2); post(x, z, thick, w.f); }
        }
        if (next && turn(w, next) > 0) { const [x, z] = miter(w, next, DEEP - 0.36); post(x, z, look.post === 2 ? 0.62 : 0.16, w.f); }
        const reach = (w.units.length ? DEEP : 0.6) + 0.95, u0 = w.whole ? 0 : Math.min(...w.units.map((u) => u.u0)) - 1, u1 = w.whole ? w.L : Math.max(...w.units.map((u) => u.u1)) + 1; res.pave.push(...polySet([[ringOf(w.f, boxRing({ u0: u0 - (prev ? reach : 0.3), u1: u1 + (next ? reach : 0.3), v0: -reach, v1: 0.3 }))]]));
      } else for (const w of front) res.pave.push(...polySet([[ringOf(w.f, boxRing({ u0: -1.8, u1: w.L + 1.8, v0: -1.9, v1: 0.3 }))]]));
      // where a shop has its door is drawn by lot (shopDoor): so long that none is behind a post
      for (const s of shopsHere) { const f = b.walls.find((w) => w.e === s.e)!.f, legs = stand.map(([x, z, r]) => [...uv(f, x, z), r] as const).filter(([, v]) => v < 0 && v > -4), R = rng((Math.round(s.u0 * 10) * 31 + s.e * 7919 + base.seed * 101) >>> 0); let best = -Infinity; for (let k = 0; k < 24 && best < 0.3; k++) { const lot = Math.floor(R() * 4294967296), d = shopDoor({ ...s, b: 0, seed: lot }), room = Math.min(9, ...legs.map(([u, , r]) => Math.abs(u - d.u) - d.w / 2 - r)); if (room > best) { best = room; s.seed = lot; } } }
      if (kind !== 'pad') for (const w of front) if (w.L > 20) { let far = 0; for (let d = 12; d < 78; d += 3) { const hit = [0.2, 0.5, 0.8].filter((t) => { const [x, z] = at(w.f, w.L * t, -d); return lot.inside(x, z) || pavement.inside(x, z); }).length; if (hit < 2) break; far = d; } if (far > 24) plan.lots.push(ringOf(w.f, boxRing({ u0: -8, u1: w.L + 8, v0: -far, v1: -9.8 }))); }
      plan.clear.push(...offset(polySet([[b.ring], ...cover.map((c) => [c])]), 1.2)); backs(b, base.y0);
      res.made.set(b.ids[0]!, made); for (const i of b.ids.slice(1)) res.gone.add(i); res.shops.set(b.ids[0]!, shopsHere); count(kind === 'pad' ? 'restaurants that stand alone' : kind === 'box' ? 'large stores' : 'plazas');

      function post(x: number, z: number, thick: number, f: Frame): void { plan.parts.push([SPART.Post, r3(x), r3(CURB + base.y0), r3(z), r3(yaw(f)), r2(UNDER - CURB), thick, look.post, tint(look.tone)]); stand.push([x, z, thick / 2]); count('posts'); }
    }

    /** Doors, meters and bins along the walls that nobody enters by. */
    function backs(b: Body, y0: number): void {
      const thing = (id: string, w: Wall, u: number, out: number, y: number, side = 0, size = 1): void => { const [x, z] = at(w.f, u, -out); (plan.things[id] ??= []).push([r2(x), r3(y0 + y), r2(z), r2(yaw(w.f, side)), size]); count('things at the back'); }, food = b.walls.some((w) => w.units.some((u) => /restaurant|fastfood|bakery|grocery|cafe/.test(u.t.s?.kind ?? '')));
      for (const w of b.walls) {
        if (w.front || w.L < 7 || w.shut) continue; const free = (u: number, out: number, r: number): boolean => { const [x, z] = at(w.f, u, -out); return !solid.inside(x, z) && solid.near(x, z, r).d === Infinity && !road.inside(x, z) && road.near(x, z, r + 0.6).d === Infinity; };
        const n = Math.max(1, Math.round(w.L / (9 + R() * 4))), step = w.L / n; for (let i = 0; i < n; i++) {
          const u = step * (i + 0.3 + 0.4 * R()); if (u < 1.4 || u > w.L - 1.4) continue; thing('back_door', w, u, 0.0, CURB); if (chance(0.7)) thing('wall_lamp', w, u, 0.0, CURB + 2.75); const s = chance(0.5) ? 1 : -1;
          if (chance(0.55) && u + s * 2.2 > 0.8 && u + s * 2.2 < w.L - 0.8) thing('gas_meter', w, u + s * 2.2, 0.0, CURB); else if (food && chance(0.4) && u + s * 1.9 > 0.8 && u + s * 1.9 < w.L - 0.8) thing('vent_hood', w, u + s * 1.9, 0.0, CURB);
          if (kind !== 'pad' && chance(food ? 0.62 : 0.4)) { const v = u - s * 3.6; if (v > 1.6 && v < w.L - 1.6 && free(v, 1.35, 1.1)) { thing('dumpster', w, v, 1.35, CURB, 0); if (chance(0.45) && v - s * 2.5 > 1.6 && v - s * 2.5 < w.L - 1.6) thing('dumpster', w, v - s * 2.5, 1.35, CURB, 0); } } if (food && chance(0.35) && free(u + s * 1.5, 0.55, 0.4)) thing(chance(0.5) ? 'milk_crates' : 'pallets', w, u + s * 1.5, 0.55, CURB, 0);
        }
        const drops = Math.floor(w.L / 14); for (let i = 1; i <= drops; i++) thing('downpipe', w, (w.L * i) / (drops + 1), 0.0, CURB);
      }
    }
  }

  // the ground: what streets.ts took for pavement between a plaza and its lot is asphalt, small patches in the lot are planted
  ground(); log(`plazas: ${Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(', ')}`); return res;

  function ground(): void {
    const rings = [...res.made.values()].map((l) => l[0]!.outer), bodies = polySet(rings.map((r) => [r])); if (!bodies.length) return;
    const sidewalk = polysToSet(streets.sidewalk), round = inter(sidewalk, offset(bodies, 34)), walks = buffer(streets.walkEdges.filter((e) => e.kind !== 1).map((e) => { const a = streets.walkNodes[e.a]!, b = streets.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; }), 1.25), verge = offset(polysToSet(streets.road), 6.5), others = offset(polySet(list.filter((b, i) => b.y0 < 2 && b.y1 > 0.6 && !res.made.has(i) && !res.gone.has(i)).map((b) => [b.outer])), 2.2);
    res.pave = union(diff(res.pave, offset(polysToSet(streets.road), 0.4))); const rest = diff(round, walks, res.pave, others), solidNow = new Field(union(bodies));
    for (const p of pieces(rest)) { const a = setArea(p); if (a < 0.6) continue; const ring = toPolys(p)[0]; if (!ring) continue; const [x, z] = middle(ring.outer), by = solidNow.near(x, z, 30).d, edge = setArea(inter(p, offset(bodies, 0.6))); if (a < 160 && edge < 0.05 && by > 2.5) res.lawn.push(...p); else { res.lawn.push(...inter(p, verge)); res.asphalt.push(...diff(p, verge)); } }
    res.lawn = dropSmall(union(res.lawn), 1.2, 0.5); res.asphalt = union(res.asphalt); const tarNow = new Field(res.asphalt);
    for (const p of toPolys(res.lawn)) { const a = Math.abs(shoelace(p.outer)); if (a < 5 || a > 160) continue; const [x, z] = middle(p.outer); if (!inside(p.outer, x, z) || solidNow.near(x, z, 6).d < 4.5) continue; const R = rng(Math.round(x * 13 + z * 7) >>> 0); if (R() < 0.75) { const h = 4.6 + 2.6 * R(); plan.trees.push([r2(x), r2(z), r2(h), r2(h * (0.22 + 0.07 * R())), Math.floor(R() * 5)]); } const deep = simplifyLine(p.outer, 0.3); if (a < 60 && deep.length > 6 && deep.length < 26) { plan.beds.push([[4, 4, 1, 5, 2][Math.floor(R() * 5)]!, 1, ...(toPolys(offset(polySet([[deep]]), -0.55))[0]?.outer.map(r2) ?? [])]); if (plan.beds.at(-1)!.length < 8) plan.beds.pop(); } count('planted islands'); }
    for (const p of toPolys(res.lawn)) if (Math.abs(shoelace(p.outer)) > 3 && Math.abs(shoelace(p.outer)) < 420) { const r = simplifyLine([...p.outer, p.outer[0]!, p.outer[1]!], 0.12); for (let i = 2; i < r.length; i += 2) { const dx = r[i]! - r[i - 2]!, dz = r[i + 1]! - r[i - 1]!, L = Math.hypot(dx, dz), x = (r[i]! + r[i - 2]!) / 2, z = (r[i + 1]! + r[i - 1]!) / 2; if (L < 0.25 || solidNow.near(x, z, 1.2).d < 1) continue; const side = [0.5, -0.5].some((o) => { const a = x - (dz / L) * o, b = z + (dx / L) * o; return tarNow.inside(a, b) || lot.inside(a, b); }); if (side) plan.parts.push([SPART.Rim, r3(x), CURB, r3(z), r3(Math.atan2(dz, -dx)), r2(L + 0.1), 0, 0, 0]); } }
  }

  /** Small parts that touch belong to one building. */
  function join(q: { i: number; ring: Line; a: number; h: number }[], area: number): Body[] {
    const own = q.map((_, k) => k), root = (k: number): number => (own[k] === k ? k : (own[k] = root(own[k]!))); for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) if ((area < 2600 || Math.min(q[a]!.a, q[b]!.a) < 420) && setArea(inter(offset(polySet([[q[a]!.ring]]), 0.4), polySet([[q[b]!.ring]]))) > 0.8) own[root(b)] = root(a);
    const sets = new Map<number, typeof q>(); q.forEach((r, k) => { const l = sets.get(root(k)); if (l) l.push(r); else sets.set(root(k), [r]); }); return [...sets.values()].flatMap((l) => { l.sort((a, b) => b.a - a.a); const u = l.length > 1 ? toPolys(offset(offset(polySet(l.map((r) => [r.ring])), 0.3, 'miter'), -0.3, 'miter')).sort((a, b) => Math.abs(shoelace(b.outer)) - Math.abs(shoelace(a.outer)))[0]!.outer : l[0]!.ring, ring = plain(u); return [{ ids: l.map((r) => r.i), ring, area: Math.abs(shoelace(ring)), H: l[0]!.h, walls: [] }]; });
  }
  function walls(r: Line): Wall[] {
    const [cx, cz] = middle(r); return Array.from({ length: r.length / 2 }, (_, e): Wall => {
      const j = (e * 2 + 2) % r.length, x = r[e * 2]!, z = r[e * 2 + 1]!, L = Math.hypot(r[j]! - x, r[j + 1]! - z) || 1e-6, f: Frame = { x, z, dx: (r[j]! - x) / L, dz: (r[j + 1]! - z) / L }; let l = 0, n = 0, w = 0, m = 0;
      for (const t of [0.12, 0.3, 0.5, 0.7, 0.88]) { for (const d of [6, 10, 15, 21, 28, 36]) { const [a, b] = at(f, L * t, -d); n++; if (lot.inside(a, b)) l++; } for (const d of [1, 3, 5.5, 8]) { const [a, b] = at(f, L * t, -d); m++; if (solid.inside(a, b) && !inside(r, a, b)) w++; } }
      return { e, f, L, open: l / n, shut: w / m > 0.3, known: [], units: [], whole: false, front: false, out: -(f.dz * (x - cx)) + f.dx * (z - cz) };
    });
  }
  /** Corner of the edge of a roof that runs along both walls. */
  function miter(a: Wall, b: Wall, d: number): [number, number] { const nx = -a.f.dz - b.f.dz, nz = a.f.dx + b.f.dx, k = d / Math.max(0.3, 1 + a.f.dz * b.f.dz + a.f.dx * b.f.dx); return [b.f.x + nx * k, b.f.z + nz * k]; }
  /** Above 0 where the corner between two walls stands out. */ function turn(a: Wall, b: Wall): number { return a.f.dz * b.f.dx - a.f.dx * b.f.dz; }
}

/** Roofs over the pumps of petrol stations: the survey cannot tell them from houses. Their records are changed at once, so that nobody else takes them for one. */
export function pumps(list: BuildingRec[], plan: Plan): Map<number, BuildingRec[]> {
  const made = new Map<number, BuildingRec[]>(), osm = readOsm('data/raw/osm/Toronto.osm.pbf', [WORLD.minX, WORLD.minZ, WORLD.maxX, WORLD.maxZ], (t) => t.building === 'roof' && !t.name && !t.amenity);
  for (const w of osm.ways) {
    const pts = w.pts.slice(0, -2), [x, z] = middle(pts); if (!w.closed || x < ZONE.x0 || z > ZONE.z1 || beyond(x, z) > 0) continue; const i = list.findIndex((b) => b.style === FacadeStyle.BrickHouse && b.y0 < 1 && Math.hypot(middle(b.outer)[0] - x, middle(b.outer)[1] - z) < 3); if (i < 0) continue;
    const b = list[i]!, ring = plain(pts), [dx, dz] = grain(ring), f: Frame = { x, z, dx, dz }, c = Array.from({ length: ring.length / 2 }, (_, k) => uv(f, ring[k * 2]!, ring[k * 2 + 1]!)), u0 = Math.min(...c.map((q) => q[0])), u1 = Math.max(...c.map((q) => q[0])), v0 = Math.min(...c.map((q) => q[1])), v1 = Math.max(...c.map((q) => q[1])), long = u1 - u0 > v1 - v0;
    const rec = (r: Line, y0: number, y1: number, wall: RGB, tier: 0 | 1): BuildingRec => ({ outer: r.map(r2), y0: r2(y0), y1: r2(y1), style: FacadeStyle.Blank, wall, glass: GLASS, trim: [90, 92, 94], floorH: 6, groundH: 4.6, bayW: 4, balcony: 0, roof: RoofKind.Flat, tier, seed: seedOf(b.seed, tier ? 'metal' : 'plain'), use: 5, frontage: [] }), out = [rec(ring, b.y0 + 4.7, b.y0 + 5.55, [226, 227, 224], 1)];
    for (const s of [0.2, 0.8]) for (const t of [0.28, 0.72]) { const u = long ? u0 + (u1 - u0) * s : u0 + (u1 - u0) * t, v = long ? v0 + (v1 - v0) * t : v0 + (v1 - v0) * s, [px, pz] = at(f, u, v); if (!inside(ring, px, pz)) continue; out.push(rec(ringOf(f, boxRing({ u0: u - 0.2, u1: u + 0.2, v0: v - 0.2, v1: v + 0.2 })), b.y0, b.y0 + 4.75, [214, 215, 212], 0)); }
    for (const t of [0.28, 0.72]) { const [px, pz] = at(f, long ? (u0 + u1) / 2 : u0 + (u1 - u0) * t, long ? v0 + (v1 - v0) * t : (v0 + v1) / 2); if (inside(ring, px, pz)) plan.parts.push([SPART.Pump, r3(px), r3(CURB + b.y0), r3(pz), r3(yaw(f, long ? 0 : 1)), r2(Math.min(5.4, (long ? u1 - u0 : v1 - v0) * 0.44)), 0, 0, 0]); }
    made.set(i, out); list[i] = { ...b, style: FacadeStyle.Blank, use: 5 }; plan.clear.push(...offset(polySet([[ring]]), 1));
  } return made;
}

/** Shops side by side along a wall. `R` for those that fill it: what nobody uses is for lease, but never more than a few units. */
function layout(w: Wall, R: (() => number) | null): Unit[] {
  const end = 0.45, gap = 0.32, l = [...w.known].sort((a, b) => a.u! - b.u!), cap = w.L - 2 * end, sum = (): number => l.reduce((s, t) => s + t.want + gap, -gap); if (!l.length && !(w.whole && R)) return [];
  if (w.whole && R) { const spare = cap - (l.length ? sum() * 1.75 : 0), most = l.length ? Math.min(3, Math.floor(spare / 7)) : Math.min(4, Math.floor(spare / 10)); for (let i = 0; i < most; i++) l.splice(Math.floor(R() * (l.length + 1)), 0, { s: null, want: 7.5 }); }
  while (l.length > 1 && sum() > cap * 1.45) l.splice(l.reduce((b, t, i) => (t.want < l[b]!.want || !t.s ? i : b), 0), 1); const s = Math.min(w.whole ? 1.75 : 1.25, (cap - gap * (l.length - 1)) / l.reduce((q, t) => q + t.want, 0)), used = l.reduce((q, t) => q + t.want * s, 0) + gap * (l.length - 1), out: Unit[] = [];
  if (w.whole) { const more = (cap - used) / Math.max(1, l.length); let u = end + more / 2; for (const t of l) { out.push({ u0: u, u1: u + t.want * s, t }); u += t.want * s + gap + more; } return out; }
  let u = end; l.forEach((t, i) => { const width = t.want * s, after = l.slice(i + 1).reduce((q, r) => q + r.want * s + gap, 0), a = Math.max(u, Math.min(w.L - end - after - width, t.u! - width / 2)); out.push({ u0: a, u1: a + width, t }); u = a + width + gap; }); return out;
}
/** A restaurant that stands alone has glass on both sides of its front too. */
function sides(b: Body): void {
  const w = b.walls.find((q) => q.front); if (!w || !w.units[0]) return; const t = w.units[0].t, n = b.walls.length; w.units = [{ u0: 0.5, u1: w.L - 0.5, t }];
  for (const d of [1, n - 1]) { let q = b.walls[(w.e + d) % n]!; if (q.L < 2.5) q = b.walls[(w.e + 2 * d) % n]!; if (q.shut || q.front || q.L < 4) continue; const l = Math.min(q.L - 0.9, Math.max(3.4, q.L * 0.55)); q.front = true; q.units = [d === 1 ? { u0: 0.45, u1: 0.45 + l, t } : { u0: q.L - 0.45 - l, u1: q.L - 0.45, t }]; }
}
interface Block { u0: number; u1: number; deep: number; y0: number; y1: number; high: boolean; piers: boolean; /** the walk comes from another one */ after: boolean }
/** What the walk is covered with: the band, and higher parts over the large shops and at the ends. */
function blocks(w: Wall, kind: string, Hs: number, R: () => number): Block[] {
  const one = (u0: number, u1: number, high: boolean, y1: number, deep: number, piers = false, y0 = UNDER): Block => ({ u0, u1, deep, y0, y1, high, piers, after: false });
  if (kind === 'box') return w.units.map((u) => (u.t.want > 14 ? one(u.u0 - 1.6, u.u1 + 1.6, true, Math.min(Hs + 0.9, 8.6), 3.6, true, 3.5) : one(Math.max(0, u.u0 - 0.4), Math.min(w.L, u.u1 + 0.4), false, UNDER + 1.4, 1.7))); if (!w.whole) return w.units.map((u) => one(Math.max(0, u.u0 - 0.6), Math.min(w.L, u.u1 + 0.6), u.t.want > 14, UNDER + (u.t.want > 14 ? 2.5 : 1.4), DEEP));
  const low = UNDER + 1.3 + Math.round(R() * 3) * 0.1, tall = Hs + 0.7 + R() * 0.5, n = w.units.length, marks = w.units.map((u, i) => u.t.want > 15 || ((i === 0 || i === n - 1) && n > 3 && R() < 0.55) || (n > 5 && i > 1 && i < n - 2 && R() < 0.16)), out: Block[] = [];
  w.units.forEach((u, i) => { const a = i ? (w.units[i - 1]!.u1 + u.u0) / 2 : 0, b = i < n - 1 ? (u.u1 + w.units[i + 1]!.u0) / 2 : w.L, high = marks[i]!, last = out.at(-1); if (last && last.high === high) last.u1 = b; else out.push({ ...one(a, b, high, high ? tall : low, high ? DEEP + 0.35 : DEEP), after: !!last }); }); return out;
}
