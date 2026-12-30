/**
 * Gives every block its clothes: which building it belongs to, what that building is made of, which part of it this is
 * (podium, tower, plant room), what roof it carries and how tall it officially is.
 */
import type { BuildingRec } from '../../src/shared/city-types.ts';
import { FacadeStyle as F, RoofKind } from '../../src/shared/city-types.ts';
import { asHole, asOuter, bounds, centroid, despike, hash32, inShape, interiorPoint, isSimple, ringArea, shapeArea, type Ring } from './buildings-geom.ts';
import { KNOWN, SPOTS, type Known } from './buildings-known.ts';
import type { Block } from './buildings-massing.ts';
import { contact } from './buildings-repair.ts';
import { findFrontage, LET, retail, type Street } from './buildings-shops.ts';
import { floatLook, lookFor, mechanicalLook, podiumLook, zoneOf, type Look, type Site } from './buildings-style.ts';
import type { OsmBuilding, OsmIndex } from './buildings-tags.ts';
import { TOWERS, type Part, type Tower } from './buildings-towers.ts';
import { ST_JAMES_TOWN } from './buildings-stjamestown.ts';
import type { Skin } from '../../src/shared/skin.ts';

/** What both tables say about a building; without an `arch` the map's tags decide what it is made of. */
type Worn = Partial<Omit<Known, 'ids'>> & { skin?: Skin; parts?: Part[] };
const over = (k: Worn | undefined, w: Tower): Worn => ({ ...k, ...(w.name ? { name: w.name } : {}), ...(w.arch ? { arch: w.arch } : {}), ...(w.h ? { h: w.h } : {}), ...(w.low ? { low: w.low } : {}), look: { ...k?.look, ...w.look }, ...(w.skin ? { skin: w.skin } : {}), ...(w.parts ? { parts: w.parts } : {}) });
const near = (b: Block, x: number, z: number) => { const [cx, cz] = centroid(b.shape.outer); return Math.hypot(cx - x, cz - z); };

/** All blocks that wear the same clothes. */
interface Group { key: string; blocks: Block[]; osm?: OsmBuilding; known?: Worn; /** The same without the table of towers. */ plain?: Worn; name?: string; /** The mapped tags describe something else on this lot. */ alien: boolean }

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Half-sides of the tightest rectangle around a ring, long side first, and how much of it the ring fills. */
export function bestBox(r: Ring): { U: number; V: number; fill: number } {
  let best = Infinity, U = 0, V = 0;
  for (let i = 0; i < r.length; i += 2) {
    let dx = r[(i + 2) % r.length]! - r[i]!, dz = r[(i + 3) % r.length]! - r[i + 1]!;
    const L = Math.hypot(dx, dz);
    if (L < 0.5) continue;
    dx /= L; dz /= L;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let k = 0; k < r.length; k += 2) { const u = r[k]! * dx + r[k + 1]! * dz, v = -r[k]! * dz + r[k + 1]! * dx; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const a = (u1 - u0) * (v1 - v0);
    if (a < best) { best = a; U = Math.max(u1 - u0, v1 - v0) / 2; V = Math.min(u1 - u0, v1 - v0) / 2; }
  }
  return { U, V, fill: best > 0 ? ringArea(r) / best : 0 };
}

/** Campus buildings that the map only calls by their role. */
const FULL_NAMES: Record<string, string> = { w225377144: 'OCAD University', w23447384: 'TMU Podium', w23447362: 'TMU Library' };
/** Map names carry exchange codes, states of use and the odd typo that nobody would paint on a wall. */
const tidyName = (id: string, n: string) => FULL_NAMES[id] ?? n.replace(/\s+[A-Z]{6}\d\d[A-Z0-9]{3}\b/g, '').replace(/\s*\((former|disused|temporary|closed|vacant)\)/i, '').replace('Learing', 'Learning').replace('Condominums', 'Condominiums').replace(/ homeless shelter$/i, '').replace(/\s+/g, ' ').trim();

const levels = (o?: OsmBuilding) => Number.parseFloat(o?.tags['building:levels'] ?? '') || 0;

/** Unmapped blocks that touch a tower belong to the same new development: property → leading property. */
function newSites(all: Block[]): Map<number, number> {
  const loose = all.filter((b) => b.unit < 0 && b.y0 < 0.5), to = new Map<number, number>();
  const root = (p: number): number => { const q = to.get(p) ?? p; return q === p ? p : root(q); };
  for (const t of loose) {
    if (t.y1 < 30) continue;
    const [x0, z0, x1, z1] = bounds(t.shape.outer);
    for (const o of loose) {
      if (o.prop === t.prop) continue;
      const q = bounds(o.shape.outer);
      if (q[0] > x1 + 1 || q[2] < x0 - 1 || q[1] > z1 + 1 || q[3] < z0 - 1 || contact(t.shape, o.shape) < 4) continue;
      const a = root(t.prop), b = root(o.prop);
      if (a !== b) to.set(Math.max(a, b), Math.min(a, b));
    }
  }
  return new Map([...to.keys()].map((p) => [p, root(p)]));
}

function group(all: Block[], idx: OsmIndex, log: (s: string) => void): Group[] {
  const plain = new Map<string, Worn>(), groups = new Map<string, Group>(), alien = new Set<string>(), site = newSites(all), spots = SPOTS.map((s) => ({ ...s, known: s.known as Worn, plain: s.known as Worn })), alone: Tower[] = [];
  for (const k of KNOWN) for (const id of k.ids) plain.set(id, k);
  const known = new Map(plain);
  for (const w of [...TOWERS, ...ST_JAMES_TOWN]) {
    for (const id of w.ids?.split(' ') ?? []) { known.set(id, over(known.get(id), w)); if (!idx.list.some((o) => o.id === id)) log(`!! tower ${id} ${w.name ?? ''} is not on the map`); }
    if (w.at) { const s = spots.find((q) => Math.hypot(q.x - w.at![0], q.z - w.at![1]) < 12); if (s) s.known = over(s.known, w); else alone.push(w); }
  }
  for (const b of all) {
    const osm = b.unit >= 0 ? idx.list[b.unit] : undefined, spot = spots.findIndex((s) => b.y1 > s.above && near(b, s.x, s.z) < s.r);
    let g: Group;
    if (spot >= 0) g = { key: `s${spot}`, blocks: [], osm, known: spots[spot]!.known, plain: spots[spot]!.plain, name: spots[spot]!.name, alien: true };
    else {
      const k = osm && known.get(osm.id), was = osm && plain.get(osm.id), L = levels(osm);
      // a 45-storey tower on a lot still mapped as a three-storey house
      if (osm && !was && L > 0 && L <= 9 && b.y1 > Math.max(45, L * 4.5 + 25)) { g = { key: `t${b.prop}`, blocks: [], osm, ...(k ? { known: k } : {}), ...(k?.name ? { name: k.name } : {}), alien: true }; alien.add(`${osm.id} ${osm.tags.name ?? ''} L${L} is ${b.y1.toFixed(0)} m`); } else g = { key: osm ? `u${b.unit}` : `p${site.get(b.prop) ?? b.prop}`, blocks: [], ...(osm ? { osm } : {}), ...(k ? { known: k } : {}), ...(was ? { plain: was } : {}), ...(k?.name ?? osm?.tags.name ? { name: k?.name ?? tidyName(osm!.id, osm!.tags.name!) } : {}), alien: false };
    }
    const have = groups.get(g.key);
    if (have) have.blocks.push(b); else { g.blocks.push(b); groups.set(g.key, g); }
  }
  // towers newer than the map: their whole group gets the clothes
  for (const w of alone) { const [x, z, r, above] = w.at!, g = [...groups.values()].find((q) => q.blocks.some((b) => b.y1 > above && near(b, x, z) < r)); if (g) { g.known = over(g.known, w); g.name = w.name ?? g.name; } else log(`!! no tower at ${x}, ${z} for ${w.name}`); }
  if (alien.size) log(`towers newer than their map outline: ${[...alien].join('; ')}`);
  return [...groups.values()];
}

/** Moves the upper storeys so the main roof sits at its official height. */
function trueHeights(groups: Group[], log: (s: string) => void): void {
  const out: string[] = [];
  for (const g of groups) {
    const h = g.known?.h;
    if (!h) continue;
    const top = Math.max(...g.blocks.map((b) => b.y1)), d = h - top;
    if (Math.abs(d) < 0.3) continue;
    if (top < h * 0.7 || top > h * 1.25) { out.push(`!! ${g.name} data ${top.toFixed(0)} official ${h}`); continue; }
    for (const b of g.blocks) { if (b.y1 > top * 0.6) b.y1 += d; if (b.y0 > top * 0.6) b.y0 += d; }
    if (Math.abs(d) > 4) out.push(`${g.name} ${top.toFixed(0)}→${h}`);
  }
  log(`official heights: ${out.join(', ')}`);
}

/** Styles with a high edge of the roof, as in storeyOf (facade.wgsl); houses of up to 4.5 m have none. */
const HIGH_EDGE = new Set<number>([3, 6, 7, 9]);
/** How high over the floor of a storey the windows of each style begin, less their stone sill: styleWin in facade.wgsl. */
const SILL: Record<number, number> = { 2: 0.85, 3: 0.55, 4: 0.95, 6: 0.95, 7: 0.48, 8: 0.6, 9: 0.6, 10: 0.6, 12: 0.35 };
/**
 * Ground floor and storey of a house so that a whole row of windows fits under the edge of its roof. The renderer puts at least one storey of full height on every ground
 * floor; without room for it the roof would cut the windows in half. So a low house gets a lower storey, a lower one a lower ground floor too, and the lowest are all ground
 * floor, up to where the next row of windows would begin.
 */
export function storeysFit(tall: number, ground: number, floor: number, style: number, shop: boolean): [number, number] {
  const edge = tall <= 4.5 ? 0 : HIGH_EDGE.has(style) ? 1 : 0.55, sill = SILL[style] ?? 0.3, room = tall - edge - ground, least = shop ? 2.4 : 2.3; if (room <= sill || room >= floor) return [ground, floor];
  if (room >= least) return [ground, room];
  const low = tall - edge - least; return low >= (shop ? 2.9 : 2.6) ? [low, least] : [Math.max(ground, tall - edge - sill), floor];
}

/** Two-decimal, correctly wound, crossing-free ring – or null if nothing sensible is left. */
export function cleanRing(r: Ring, hole = false): Ring | null {
  const o: Ring = [];
  for (let i = 0; i < r.length; i += 2) { const x = r2(r[i]!), z = r2(r[i + 1]!), n = o.length; if (n && Math.hypot(o[n - 2]! - x, o[n - 1]! - z) < 0.12) continue; o.push(x, z); }
  while (o.length > 6 && Math.hypot(o[0]! - o[o.length - 2]!, o[1]! - o[o.length - 1]!) < 0.12) o.length -= 2;
  const q = despike(o, 0.12);
  if (q.length < 6 || ringArea(q) < (hole ? 4 : 6) || !isSimple(q)) return null;
  return hole ? asHole(q) : asOuter(q);
}

export interface Dressed { buildings: BuildingRec[]; /** Which records belong to one building, for maps and checks. */ keys: string[]; /** Upper parts of towers that change on the way up; they go to the end of the list, so that everything else keeps its number. */ upper: BuildingRec[]; upperKeys: string[] }

export function dress(all: Block[], idx: OsmIndex, streets: Street[], log: (s: string) => void): Dressed {
  const groups = group(all, idx, log);
  trueHeights(groups, log);

  // which walls look at a shopping street? asked on bare geometry, because the answer decides the clothes
  const bare: BuildingRec[] = all.map((b) => ({ outer: b.shape.outer, y0: b.y0, y1: b.y1, style: F.Blank, wall: [0, 0, 0], glass: [0, 0, 0], trim: [0, 0, 0], floorH: 3, groundH: 3, bayW: 3, balcony: 0, roof: 0, tier: 0, seed: 0, use: 0, frontage: [] })), shopping = new Set<Block>();
  for (const e of findFrontage(bare, streets).edges) if (e.len > 3 && retail(streets[e.street]!.name) >= 0.5) shopping.add(all[e.b]!);

  const above = new Map<Block, Block[]>(), below = new Map<Block, Block>(), props = new Map<number, Block[]>();
  for (const b of all) { const l = props.get(b.prop); if (l) l.push(b); else props.set(b.prop, [b]); }
  for (const l of props.values()) for (const b of l) {
    if (b.y0 === 0 || b.hangs) continue;
    const [x, z] = interiorPoint(b.shape), p = l.filter((o) => o !== b && Math.abs(o.y1 - b.y0) < 1.2 && inShape(x, z, o.shape)).sort((q, r) => r.y1 - q.y1)[0];
    if (p) { below.set(b, p); const k = above.get(p); if (k) k.push(b); else above.set(p, [b]); }
  }

  const recs: { r: BuildingRec; key: string; b: Block }[] = [], cut: typeof recs = [];
  let lost = 0;
  for (const g of groups) {
    const ground = g.blocks.filter((b) => b.y0 < 0.5), base = (ground.length ? ground : g.blocks).reduce((a, b) => (shapeArea(b.shape) > shapeArea(a.shape) ? b : a)), [x, z] = centroid(base.shape.outer);
    const h = Math.max(...g.blocks.map((b) => (b.ridge ? (b.y1 + b.ridge) / 2 : b.y1))), area = ground.reduce((a, b) => a + shapeArea(b.shape), 0) || shapeArea(base.shape), box = bestBox(base.shape.outer);
    const seed = (g.osm && !g.alien ? hash32(Number(g.osm.id.slice(1)) % 1e7, 3) : hash32(Math.round(x), Math.round(z), 11)) & 0xffff;
    const part = idx.match(base.shape).part?.tags ?? {};
    const site: Site = { tags: g.alien ? {} : g.osm?.tags ?? {}, part: g.alien ? {} : part, h, area, x, z, zone: zoneOf(x, z), seed, retail: g.blocks.some((b) => shopping.has(b)), slender: box.U / Math.max(1, box.V) };
    const suit = (k?: Worn) => { const main: Look = { ...lookFor(site, k?.arch), ...k?.look }, low = k?.low; return { main, below: low?.below ?? 0, low: low ? { ...lookFor({ ...site, h: low.below }, low.arch), use: main.use, ...low.look } as Look : null }; };
    const now = suit(g.known), was = g.known === g.plain ? now : suit(g.plain), main = now.main;
    const worn = (l: Look, s?: Skin): Look => (s?.bal ? { ...l, balcony: s.bal === 'none' ? 0 : l.balcony || 0.5 } : l);
    const masonry = main.style === F.LimestoneClassic || main.style === F.BrickWarehouse || main.style === F.BrickVictorian;
    for (const b of g.blocks) {
      const a = shapeArea(b.shape), p = below.get(b), kids = above.get(b) ?? [], tall = b.y1 - b.y0;
      let tier: 0 | 1 | 2 = b.y0 < 0.5 ? 0 : 1;
      if (p && !kids.length && b.y0 > (masonry ? 9 : 14) && a < shapeArea(p.shape) * (masonry ? 0.4 : 0.62) && tall < (masonry ? 5.6 : b.y0 > 60 ? 14 : 8)) tier = 2;
      if (b.own?.tier !== undefined) tier = b.own.tier;
      const wear = (s: typeof now): Look => (tier === 2 ? mechanicalLook(s.main, seed) : b.hangs ? floatLook(s.main, seed, tall, a) : s.low && b.y1 <= s.below ? s.low : !g.plain && b.y0 < 0.5 && h > 42 && b.y1 < Math.min(48, h * 0.52) ? podiumLook(s.main, seed, b.y1) : s.main);
      const first = wear(was), own = tier === 2 || b.hangs ? undefined : g.known?.parts?.find((q) => b.y1 > (q.over ?? 0) && near(b, q.at[0], q.at[1]) < q.at[2]);
      let look = wear(now), skin = look === main ? g.known?.skin : tier === 2 && g.known?.skin?.crown ? { crown: g.known.skin.crown } : undefined;
      if (own) { skin = own.skin ?? g.known!.skin; look = { ...(own.arch ? lookFor({ ...site, tags: {}, part: {} }, own.arch) : main), ...own.look }; }
      look = worn(look, skin); if (b.look) { look = { ...look, ...b.look }; skin = b.own?.skin; }
      let y1 = b.y1, roof: number = RoofKind.Flat;
      if (b.ridge) {
        const { U, V, fill } = bestBox(b.shape.outer);
        if (fill > 0.76 && V >= 1.6 && !b.shape.holes.length) {
          roof = U / V < 1.25 && look.style === F.BrickHouse ? RoofKind.Hip : RoofKind.Gable;
          y1 = b.y1 + 0.55 * Math.min(V * 0.78, 0.45 * b.y1, 6); // the renderer hangs the eaves this far below y1
        } else y1 = b.y1 + (b.ridge - b.y1) * 0.45;
      }
      if (g.known?.roof !== undefined && tier === 0 && !kids.length) roof = g.known.roof;
      const outer = cleanRing(b.shape.outer);
      if (!outer) { lost++; continue; }
      const holes = b.shape.holes.map((q) => cleanRing(q, true)).filter((q): q is Ring => !!q);
      const G = b.look?.groundH ?? Math.max(2.6, Math.min(first.groundH, Math.max(2.8, tall - 0.8))), [groundH, floorH] = tier || b.look || b.y0 >= 0.5 ? [G, look.floorH] : storeysFit(y1 - b.y0, G, look.floorH, look.style, g.blocks.some((q) => shopping.has(q)));
      recs.push({ b, key: g.key, r: {
        ...(b.own?.name ? { name: b.own.name } : g.name && tier < 2 ? { name: own?.name ?? g.name } : {}), ...(g.osm ? { osm: g.osm.id } : {}), outer, ...(holes.length ? { holes } : {}), y0: r2(b.y0), y1: r2(y1), style: look.style, wall: look.wall, glass: look.glass, trim: look.trim,
        floorH: r2(floorH), groundH: r2(groundH), bayW: r2(look.bayW), balcony: r2(tier === 2 ? 0 : look.balcony), roof, tier, seed, use: look.use, frontage: [], ...(skin ? { skin } : {}),
      } });
      const up = own?.above, r = recs.at(-1)!.r; LET.set(r, { use: first.use, style: first.style });
      if (up && up.y > b.y0 + 9 && up.y < b.y1 - 9) { r.y1 = up.y; cut.push({ b, key: g.key, r: { ...r, y0: up.y, y1: r2(y1), tier: 1, roof, frontage: [], ...up.look, balcony: up.skin?.bal === 'none' ? 0 : r.balcony, ...(up.name ? { name: up.name } : {}), skin: up.skin ?? skin } }); r.roof = RoofKind.Flat; }
    }
  }
  if (lost) log(`${lost} blocks too small or tangled after rounding`);

  // corrected blocks keep the place they had, what was added to them comes last
  for (let i = recs.length - 1; i >= 0; i--) if (recs[i]!.b.late) cut.push(...recs.splice(i, 1));
  const at = (b: Block) => b.was ?? b; recs.sort((p, q) => p.b.prop - q.b.prop || at(p.b).y0 - at(q.b).y0 || at(q.b).y1 - at(p.b).y1 || p.r.outer[0]! - q.r.outer[0]! || p.r.outer[1]! - q.r.outer[1]!);
  return { buildings: recs.map((q) => q.r), keys: recs.map((q) => q.key), upper: cut.map((q) => q.r), upperKeys: cut.map((q) => q.key) };
}

/** Does any record reach outside its share of the square? */
export const touches = (b: BuildingRec, x0: number, z0: number, x1: number, z1: number) => { const q = bounds(b.outer); return q[0] < x1 && q[2] > x0 && q[1] < z1 && q[3] > z0; };
