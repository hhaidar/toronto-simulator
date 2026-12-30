/**
 * The city as a drawing: a paper model seen from above, painted from the baked vector data into any canvas, at any scale. Roofs get darker with
 * height and throw a shadow, so that the towers stand out before a single name is read. Geometry is sorted once into Path2D cells, after which
 * painting a tile is a handful of native fills.
 */
import { waiting } from '../shared/behind.ts';
import type { BuildingsFile, Poly, RoadClass, StreetsFile } from '../shared/city-types.ts';
import type { Areas } from '../world/ready-streets.ts';
import { BAND, beyond, PIECES } from '../shared/core.ts';
import { WORLD, worldGrid } from '../shared/geo-ref.ts';
import { VALLEY, valleyNow } from '../shared/valley.ts';
import { STRIP } from '../shared/valley-side.ts';
import { type AroundFile, corners } from './around.ts';
import { splitStreet } from './format.ts';
import type { Park } from './parks.ts';

export interface HudMapData { streets: StreetsFile; buildings: BuildingsFile; /** Lawns, squares and yards, if the streets come without them. */ areas?: () => Promise<Areas> }

export interface MapInk {
  /** beyond the sheet */ paper: string; /** Where nothing is modelled and nobody can go, all of it grey: the ground, streets, the expressway, parks, woods, water, rails, names and what stands around their letters. */ far: readonly [string, string, string, string, string, string, string, string, string]; block: string; street: string; /** the roadway between its kerbs */ road: string; bar: string;
  /** by height: up to 9, 18, 40, 90 metres, and above */ roof: readonly [string, string, string, string, string]; edge: string; shade: string;
  water: string; wave: string; shore: string; park: string; paved: string; yard: string; sand: string; tree: string; deck: string; deckEdge: string; /** the parkway, for whom that part of the city is there */ way: string; rail: string; tram: string; label: string; halo: string; /** names of parks and of squares, of buildings, of shops */ green: string; quiet: string; house: string; shop: string;
}
/** A building or a shop with its name; `side` = about how wide a building is, `nx, nz` = the way out of the door of a shop. */
export interface Named { name: string; x: number; z: number; side?: number; nx?: number; nz?: number }
/** Two states of the same plate: eggshell by day, sign blue by night. */
export const MAP_DAY: MapInk = {
  paper: '#CDCDCB', far: ['#DADAD8', '#EBEBEA', '#C6C3BC', '#CFD2CB', '#C5C9C1', '#BDD5EA', 'rgba(40,42,46,.22)', '#55565A', '#ECECEB'], block: '#EFEADD', street: '#FFFEFA', road: '#E7E3D9', bar: '#FFFEFA', roof: ['#DED7C8', '#D2CABA', '#C3BAA9', '#ACA393', '#8E877B'], edge: 'rgba(52,44,32,.36)', shade: 'rgba(44,40,62,.17)',
  water: '#BDD5EA', wave: 'rgba(40,94,164,.32)', shore: 'rgba(32,82,146,.62)', park: '#CEDCB6', paved: '#F7F3E9', yard: '#E6E0D2', sand: '#F1E2B8', tree: 'rgba(104,138,82,.46)', deck: '#FBF9F3', deckEdge: 'rgba(52,44,32,.42)', way: '#F4C95D', rail: 'rgba(52,44,32,.42)', tram: '#C4262E', label: '#16191C', halo: '#FFFEFA', green: '#2C5A2A', quiet: '#5B5140', house: '#4A4336', shop: '#7A4312',
};
export const MAP_NIGHT: MapInk = {
  paper: '#17181B', far: ['#232529', '#34373C', '#666A71', '#2B2F2F', '#272B2B', '#061631', 'rgba(214,216,220,.2)', '#B9BBC0', '#1B1C1F'], block: '#0D2046', street: '#1D3868', road: '#152C57', bar: '#3A5688', roof: ['#20407A', '#2B4F8F', '#3C64A8', '#5880C4', '#84A8E2'], edge: 'rgba(4,10,26,.62)', shade: 'rgba(2,6,18,.4)',
  water: '#061631', wave: 'rgba(110,160,230,.28)', shore: 'rgba(122,172,240,.6)', park: '#143F55', paved: '#142B57', yard: '#122750', sand: '#3E4660', tree: 'rgba(92,164,150,.4)', deck: '#33507F', deckEdge: 'rgba(4,10,26,.75)', way: '#86A9E4', rail: 'rgba(170,196,236,.42)', tram: '#FF6F61', label: '#F4F1E8', halo: '#0A1B3C', green: '#9ADBBE', quiet: '#B9C8E4', house: '#D3DEF2', shop: '#F2C98F',
};

/** Keep long jobs off the frame: hand the thread back whenever ~5 ms have been used. */
export function breather(budget = waiting() ? 2.5 : 5): () => Promise<void> | undefined {
  let t = performance.now();
  return () => { if (performance.now() - t < budget) return undefined; return new Promise<void>((r) => setTimeout(() => { t = performance.now(); r(); }, 0)); };
}

/** The sun of the drawing stands in the north-west: direction of a shadow, its length per metre of height, and the longest one. */
const SUN = { x: 0.6, z: 0.8, k: 0.3, max: 80 } as const;
const HIGH = [9, 18, 40, 90, Infinity] as const;
const { cell: CELL, w: NX, h: NZ } = worldGrid(160);
interface Road { width: number; rank: number; path: Path2D }
/** What lies in one square. The box is what it covers, shadows and overhang included. */
interface Cell { x0: number; z0: number; x1: number; z1: number; ground: (Path2D | undefined)[]; roof: (Path2D | undefined)[]; shade: (Path2D | undefined)[]; roads: Road[]; trees?: Path2D; bars?: Path2D; road?: Path2D; /** From the plan of the whole city (around.ts): parks, woods, water, rails, then streets by importance. */ far?: (Path2D | undefined)[]; inner?: (Path2D | undefined)[] }
/** Places in `far`, and how wide its streets are, metres. */ const F = { park: 0, wood: 1, water: 2, rail: 3, road: 4 } as const, FAR_WIDE = [7, 13, 16, 20, 16] as const;
const G = { yard: 0, paved: 1, park: 2, sand: 3 } as const;

function addRing(p: Path2D, r: readonly number[]): void { p.moveTo(r[0]!, r[1]!); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i]!, r[i + 1]!); p.closePath(); }
const addPoly = (p: Path2D, g: Poly) => { if (g.outer.length > 5) { addRing(p, g.outer); if (g.holes) for (const h of g.holes) addRing(p, h); } };
const addLine = (p: Path2D, r: readonly number[]) => { p.moveTo(r[0]!, r[1]!); for (let i = 2; i < r.length; i += 2) p.lineTo(r[i]!, r[i + 1]!); };
type Box = [x0: number, z0: number, x1: number, z1: number];
const boxOf = (r: readonly number[]): Box => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; };
/** The part of a ring on one side of a line: x (axis 0) or z (axis 1) up to `at`, or from it. */
function cut(r: readonly number[], axis: 0 | 1, at: number, below: boolean): number[] {
  const out: number[] = [], n = r.length; let px = r[n - 2]!, pz = r[n - 1]!, pin = below ? r[n - 2 + axis]! <= at : r[n - 2 + axis]! >= at;
  for (let i = 0; i < n; i += 2) { const x = r[i]!, z = r[i + 1]!, v = axis ? z : x, now = below ? v <= at : v >= at; if (now !== pin) { const pv = axis ? pz : px, t = (at - pv) / (v - pv); out.push(px + (x - px) * t, pz + (z - pz) * t); } if (now) out.push(x, z); px = x; pz = z; pin = now; }
  return out;
}

const RANK: Record<RoadClass, number> = { motorway: 2, primary: 3, secondary: 3, tertiary: 2, residential: 1, pedestrian: 1, service: 0 };
/** So wide, metres, are the carriageways of the parkway and the expressway; ramps are narrower. */ const WAY = 10;
/** What lies in the valley of the Don, and the raised roads there, which have no deck of their own in the file. */
interface Vale { ground: Path2D; wood: Path2D; water: Path2D; low: Road[]; high: Road[] }
export interface Chain { name: string; text: string; rank: number; pts: Float32Array; /** running length at each point */ at: Float32Array; length: number }

export class CityMap {
  private readonly cells: Cell[] = Array.from({ length: NX * NZ }, () => ({ x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, ground: [], roof: [], shade: [], roads: [] }));
  private readonly lake = new Path2D(); private readonly shore = new Path2D(); private readonly pool = new Path2D(); private readonly walk = new Path2D(); private wet: Box = [1e9, 1e9, -1e9, -1e9];
  private readonly express = new Path2D(); private readonly expressShade = new Path2D(); private readonly viaduct = new Path2D(); private readonly tram = new Path2D(); private readonly rail = new Path2D();
  readonly chains: Chain[] = []; /** Whose names stand on the map, largest first. */ parks: readonly Park[] = []; /** Parts of the city where nothing is modelled, by name. */ hoods: AroundFile['hoods'] = []; /** The same for whoever looks closer. */ houses: readonly Named[] = []; shops: readonly Named[] = [];

  private vale: Vale | null = null;
  /** All at once this takes 20 ms on a computer. With `calm` it lets the page breathe in between. */
  /** The one that was built last, for whoever else needs a plan of the city. */ static made: CityMap | null = null;
  static async build(data: HudMapData, calm = true, around: AroundFile | null = null): Promise<CityMap> {
    const m = new CityMap(), rest = calm ? breather() : () => undefined, { streets: s, buildings: b } = data; let pause: Promise<void> | undefined; if (around) { m.surround(around); if ((pause = rest())) await pause; }
    for (const g of s.lake) { addPoly(m.lake, g); m.addShore(g.outer); const q = boxOf(g.outer); m.wet = [Math.min(m.wet[0], q[0]), Math.min(m.wet[1], q[1]), Math.max(m.wet[2], q[2]), Math.max(m.wet[3], q[3])]; }
    for (const g of s.pool) addPoly(m.pool, g); for (const g of s.boardwalk) addPoly(m.walk, g);
    for (const [list, k] of [[s.lot, G.yard], [s.yards?.lot, G.yard], [s.yards?.gravel, G.yard], [s.plaza, G.paved], [s.yards?.paved, G.paved], [s.grass, G.park], [s.yards?.grass, G.park], [s.sand, G.sand], [s.yards?.sand, G.sand]] as [Poly[] | undefined, number][]) for (const g of list ?? []) { if (g.outer.length < 6) continue; const q = boxOf(g.outer), c = m.over(q); addPoly((c.ground[k] ??= new Path2D()), g); grow(c, q); if ((pause = rest())) await pause; }
    for (const d of s.decks) if (d.kind !== 'bridge') { const top = d.kind === 'expressway' || d.kind === 'footbridge'; addPoly(top ? m.express : m.viaduct, d.poly); if (d.kind === 'expressway') sweep(m.expressShade, d.poly.outer, 26); }
    for (const l of s.tram) if (l.length > 3) addLine(m.tram, l); for (const l of s.rail) if (l.length > 3) addLine(m.rail, l); if ((pause = rest())) await pause;
    for (const e of s.edges) {
      if (e.elev || e.pts.length < 4) continue; const rank = RANK[e.cls] ?? 0, width = Math.round(e.width + (rank ? 7 : 1.5)), q = boxOf(e.pts), c = m.over(q); let r = c.roads.find((o) => o.rank === rank && o.width === width); if (!r) c.roads.push((r = { width, rank, path: new Path2D() })); addLine(r.path, e.pts); grow(c, [q[0] - width, q[1] - width, q[2] + width, q[3] + width]);
    }
    if (VALLEY) { m.vale = vale(s); m.reach?.addPath(m.vale.ground); if ((pause = rest())) await pause; }
    // the roadway is one large shape, so it is cut into the squares
    for (const g of s.road) for (const r of [g.outer, ...(g.holes ?? [])]) {
      const q = boxOf(r), i1 = Math.min(NX - 1, Math.floor((q[2] - WORLD.minX) / CELL)); for (let i = Math.max(0, Math.floor((q[0] - WORLD.minX) / CELL)); i <= i1; i++) {
        const x0 = WORLD.minX + i * CELL - 0.4, x1 = x0 + CELL + 0.8, col = cut(cut(r, 0, x0, false), 0, x1, true); if (col.length < 6) continue; const p = boxOf(col), k1 = Math.min(NZ - 1, Math.floor((p[3] - WORLD.minZ) / CELL));
        for (let k = Math.max(0, Math.floor((p[1] - WORLD.minZ) / CELL)); k <= k1; k++) { const z0 = WORLD.minZ + k * CELL - 0.4, z1 = z0 + CELL + 0.8, one = cut(cut(col, 1, z0, false), 1, z1, true); if (one.length < 6) continue; const c = m.cells[i + k * NX]!; addRing((c.road ??= new Path2D()), one); grow(c, [x0, z0, x1, z1]); }
        if ((pause = rest())) await pause;
      }
    }
    for (const q of s.markings) if (q.t === 2 && q.p.length === 8) addRing((m.at(q.p[0]!, q.p[1]!).bars ??= new Path2D()), q.p);
    for (const r of b.buildings) {
      if (r.outer.length < 6 || r.y0 > 40) continue; const q = boxOf(r.outer), c = m.over(q), k = HIGH.findIndex((h) => r.y1 < h);
      addPoly((c.roof[k] ??= new Path2D()), r); const [dx, dz] = sweep((c.shade[k] ??= new Path2D()), r.outer, r.y1); grow(c, [q[0], q[1], q[2] + dx, q[3] + dz]); if ((pause = rest())) await pause;
    }
    for (const t of s.trees) { const c = m.at(t[0], t[1]), rad = Math.max(1.3, Math.min(4, t[3] * 0.8)), p = (c.trees ??= new Path2D()); p.moveTo(t[0] + rad, t[1]); p.arc(t[0], t[1], rad, 0, 6.2832); if ((pause = rest())) await pause; }
    m.chains.push(...chains(s), ...m.beyond); CityMap.made = m;
    return m;
  }
  /** The plan as long as there is nothing but the small file: streets, water and parks of the whole city, without houses. */
  static outline(a: AroundFile): CityMap { const m = new CityMap(); m.surround(a); m.bare = true; for (const l of a.lake) { const r = corners(l, a.unit); addRing(m.lake, r); m.addShore(r); const q = boxOf(r); m.wet = [Math.min(m.wet[0], q[0]), Math.min(m.wet[1], q[1]), Math.max(m.wet[2], q[2]), Math.max(m.wet[3], q[3])]; } for (const l of a.inner) m.street(l, a, 'inner'); m.chains.push(...m.beyond); return m; }
  private bare = false; /** There is something to draw outside of the modelled part. */ private wide = false; /** Everything where one can go, as one shape; null where that is the whole sheet. */ private readonly reach = BAND ? reachable() : null; /** Streets out there that have a name. */ private readonly beyond: Chain[] = [];
  private surround(a: AroundFile): void {
    this.wide = true; this.hoods = a.hoods; for (const [list, k] of [[a.parks, F.park], [a.woods, F.wood], [a.water, F.water]] as const) for (const l of list) { const r = corners(l, a.unit), q = boxOf(r), c = this.over(q); addRing(((c.far ??= [])[k] ??= new Path2D()), r); grow(c, q); }
    for (const l of a.rail) this.pieces(corners(l, a.unit), 'far', F.rail, 2); for (const l of a.roads) this.street(l, a, 'far'); this.beyond.sort((p, q) => q.rank - p.rank || q.length - p.length);
  }
  private street(l: readonly number[], a: AroundFile, to: 'far' | 'inner'): void {
    const pts = corners(l, a.unit, 2), rank = l[0]!, name = a.names[l[1]! - 1]; this.pieces(pts, to, F.road + rank, FAR_WIDE[rank]!); if (!name || rank < 2 || rank > 3) return;
    const p = Float32Array.from(pts), n = p.length / 2, at = new Float32Array(n), short = splitStreet(name); for (let k = 1; k < n; k++) at[k] = at[k - 1]! + Math.hypot(p[k * 2]! - p[k * 2 - 2]!, p[k * 2 + 1]! - p[k * 2 - 1]!); this.beyond.push({ name, text: (short.suffix ? `${short.name} ${short.suffix}` : short.name).toUpperCase(), rank, pts: p, at, length: at[n - 1]! });
  }
  /** A line goes into the squares it runs through, so that a street across the city is not painted for every tile. */
  private pieces(p: readonly number[], to: 'far' | 'inner', k: number, wide: number): void { for (let i = 0; i + 3 < p.length;) { const c = this.at(p[i]!, p[i + 1]!), path = ((c[to] ??= [])[k] ??= new Path2D()), from = i; path.moveTo(p[i]!, p[i + 1]!); do { i += 2; path.lineTo(p[i]!, p[i + 1]!); } while (i + 3 < p.length && this.at(p[i]!, p[i + 1]!) === c); const q = boxOf(p.slice(from, i + 2)); grow(c, [q[0] - wide, q[1] - wide, q[2] + wide, q[3] + wide]); } }

  private at(x: number, z: number): Cell { const i = Math.max(0, Math.min(NX - 1, Math.floor((x - WORLD.minX) / CELL))), k = Math.max(0, Math.min(NZ - 1, Math.floor((z - WORLD.minZ) / CELL))); return this.cells[i + k * NX]!; }
  private over(q: Box): Cell { return this.at((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); }
  /** The shoreline without the artificial edges where the lake polygon is cut at the border of the sheet. */
  private addShore(r: readonly number[]): void {
    const n = r.length / 2, inside = (i: number) => r[i * 2]! > WORLD.minX + 1 && r[i * 2]! < WORLD.maxX - 1 && r[i * 2 + 1]! > WORLD.minZ + 1 && r[i * 2 + 1]! < WORLD.maxZ - 1; let pen = false;
    for (let i = 0; i <= n; i++) { const p = i % n, q = (i + 1) % n; if (inside(p) || inside(q)) { if (!pen) { this.shore.moveTo(r[p * 2]!, r[p * 2 + 1]!); pen = true; } this.shore.lineTo(r[q * 2]!, r[q * 2 + 1]!); } else pen = false; }
  }

  /**
   * Paint the world rectangle starting at (x0, z0) into a w × h device-pixel canvas at `s` device pixels per metre.
   * `px` is the size of one CSS pixel in device pixels, so hairlines keep their weight on any display.
   */
  paint(g: CanvasRenderingContext2D, x0: number, z0: number, w: number, h: number, s: number, px: number, ink: MapInk): void {
    const css = s / px, x1 = x0 + w / s, z1 = z0 + h / s, hair = px / s; // css = CSS pixels per metre
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = ink.paper; g.fillRect(0, 0, w, h); if (x0 > WORLD.maxX || x1 < WORLD.minX || z0 > WORLD.maxZ || z1 < WORLD.minZ) return;
    g.save(); g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.beginPath(); g.rect(WORLD.minX, WORLD.minZ, WORLD.sizeX, WORLD.sizeZ); g.clip(); g.lineJoin = g.lineCap = 'round';
    const seen = this.cells.filter((c) => c.x0 < x1 && c.x1 > x0 && c.z0 < z1 && c.z1 > z0), fill = (color: string, of: (c: Cell) => Path2D | undefined) => { g.fillStyle = color; for (const c of seen) { const p = of(c); if (p) g.fill(p, 'evenodd'); } };
    /** As one shape, so that where two of them overlap it does not get darker. */ const together = (of: (c: Cell) => Path2D | undefined): Path2D | null => { let all: Path2D | null = null; for (const c of seen) { const p = of(c); if (p) (all ??= new Path2D()).addPath(p); } return all; };
    const v = this.vale, lines = (l: readonly Road[]): void => { for (const edge of [true, false]) for (const r of l) { g.strokeStyle = edge ? ink.deckEdge : r.rank > 1 ? ink.way : ink.deck; g.lineWidth = Math.max(r.width, (r.rank > 1 ? 2.2 : 1.4) * hair) + (edge ? 1.5 * hair : 0); g.stroke(r.path); } };
    if (this.reach) { // the part of the city where nobody can go: quieter, and below everything else
      const [land, street, way, park, wood, water, rail] = ink.far, line = (of: 'far' | 'inner', k: number, color: string, wide: number, least: number): void => { g.strokeStyle = color; g.lineWidth = Math.max(wide, least * hair); for (const c of seen) { const p = c[of]?.[k]; if (p) g.stroke(p); } }, roads = (of: 'far' | 'inner', plain: string, main: string): void => { for (let k = 0; k < 4; k++) line(of, F.road + k, plain, FAR_WIDE[k]!, k > 1 ? 2.2 : k ? 1.1 : 0.7); line(of, F.road + 4, main, FAR_WIDE[4], 2.2); };
      g.fillStyle = land; g.fillRect(x0, z0, w / s, h / s); if (this.wide) { fill(park, (c) => c.far?.[F.park]); fill(wood, (c) => c.far?.[F.wood]); fill(water, (c) => c.far?.[F.water]); if (css > 0.12) line('far', F.rail, rail, 1.6, 0.7); roads('far', street, way); }
      if (this.bare) { g.save(); g.clip(this.reach); g.fillStyle = ink.block; g.fillRect(x0, z0, w / s, h / s); fill(ink.park, (c) => c.far?.[F.park]); fill(ink.park, (c) => c.far?.[F.wood]); g.globalAlpha = 0.5; fill(ink.tree, (c) => c.far?.[F.wood]); g.globalAlpha = 1; fill(ink.water, (c) => c.far?.[F.water]); if (css > 0.12) line('far', F.rail, ink.rail, 1.6, 0.7); g.restore(); roads('inner', ink.street, ink.way); }
    }
    if (!this.bare) { // where one can go: in colour
      g.save(); if (this.reach) g.clip(this.reach); g.fillStyle = ink.block; g.fillRect(x0, z0, w / s, h / s); if (v) { g.fillStyle = ink.park; g.fill(v.ground); g.globalAlpha = 0.5; g.fillStyle = ink.tree; g.fill(v.wood, 'evenodd'); g.globalAlpha = 1; }
      fill(ink.yard, (c) => c.ground[G.yard]); fill(ink.paved, (c) => c.ground[G.paved]); fill(ink.park, (c) => c.ground[G.park]); fill(ink.sand, (c) => c.ground[G.sand]); g.restore();
    }

    const [a, b, c, d] = this.wet; if (a < x1 && c > x0 && b < z1 && d > z0) { // water with engraver's lines following the shore
      g.save(); g.clip(this.lake); g.fillStyle = ink.water; g.fillRect(x0, z0, w / s, h / s); const gap = Math.max(5, 4.2 / css), thin = Math.max(0.3, 0.6 / css);
      for (let i = 4; i >= 1; i--) { const o = gap * i * (0.62 + i * 0.19); g.globalAlpha = 1 - i * 0.17; g.strokeStyle = ink.wave; g.lineWidth = o * 2 + thin; g.stroke(this.shore); g.globalAlpha = 1; g.strokeStyle = ink.water; g.lineWidth = o * 2 - thin; g.stroke(this.shore); }
      g.restore(); g.strokeStyle = ink.shore; g.lineWidth = hair * 0.9; g.stroke(this.shore);
    }

    if (v) { g.fillStyle = ink.water; g.fill(v.water); g.strokeStyle = ink.shore; g.lineWidth = hair * 0.7; g.stroke(v.water); lines(v.low); }
    g.strokeStyle = ink.street; for (let rank = 0; rank < 4; rank++) for (const c of seen) for (const r of c.roads) if (r.rank === rank) { g.lineWidth = Math.max(r.width, (rank > 1 ? 2.4 : 1.2) * hair); g.stroke(r.path); }
    if (css > 0.9) fill(ink.road, (c) => c.road); if (css > 2.2) fill(ink.bar, (c) => c.bars);
    g.fillStyle = ink.water; g.fill(this.pool); g.fillStyle = ink.paved; g.fill(this.walk); g.strokeStyle = ink.shore; g.lineWidth = hair * 0.5; g.stroke(this.walk); g.fillStyle = ink.block; g.fill(this.viaduct);
    if (css > 0.24) { g.strokeStyle = ink.rail; g.lineWidth = hair * 0.7; g.stroke(this.rail); }
    g.strokeStyle = ink.tram; g.globalAlpha = css > 1.6 ? 0.75 : 0.9; g.lineWidth = Math.max(hair * (css > 1.6 ? 0.9 : 1.2), 0.25); g.stroke(this.tram); g.globalAlpha = 1;
    if (css > 0.6) { const p = together((c) => c.trees); if (p) { g.fillStyle = ink.tree; g.fill(p); } }
    for (let k = 0; k < HIGH.length; k++) { // low roofs first: the shadow of a tower falls on them
      if (k > 0 || css > 0.6) { const p = together((c) => c.shade[k]); if (p) { g.fillStyle = ink.shade; g.fill(p); } } fill(ink.roof[k]!, (c) => c.roof[k]);
      if (css > 0.5) { g.strokeStyle = ink.edge; g.lineWidth = hair * Math.min(0.75, css * 0.55); for (const c of seen) { const p = c.roof[k]; if (p) g.stroke(p); } }
    }
    if (v) lines(v.high); g.fillStyle = ink.shade; g.fill(this.expressShade); g.strokeStyle = ink.deckEdge; g.lineWidth = hair * 1.5; g.stroke(this.express); g.fillStyle = ink.deck; g.fill(this.express);
    g.restore();
  }
}
/** Everything where one can go apart from the valley: the rectangles, and of a band all that lies no farther from one of its lines than its streets go on. Every stretch is a rectangle, every corner a disc, all of them the same way round, so that they add up to one shape. */
function reachable(): Path2D {
  const to = new Path2D(); for (const q of PIECES) {
    const add = (r: number[]): void => { const o = cut(cut(cut(cut(r, 0, q.minX, false), 0, q.maxX, true), 1, q.minZ, false), 1, q.maxZ, true); if (o.length > 5) addRing(to, o); }; if (!q.band) { add([q.minX, q.minZ, q.maxX, q.minZ, q.maxX, q.maxZ, q.minX, q.maxZ]); continue; }
    for (const { line: l, half } of q.band) for (let i = 0; i < l.length; i += 2) {
      const r = half + STRIP, x = l[i]!, z = l[i + 1]!; add(Array.from({ length: 128 }, (_, k) => (k & 1 ? z + r * Math.sin(((k >> 1) * Math.PI) / 32) : x + r * Math.cos(((k >> 1) * Math.PI) / 32))));
      if (i) { const a = l[i - 2]!, b = l[i - 1]!, k = r / (Math.hypot(x - a, z - b) || 1), nx = (b - z) * k, nz = (x - a) * k; add([a - nx, b - nz, x - nx, z - nz, x + nx, z + nz, a + nx, b + nz]); }
    }
  } return to;
}
/** Whether an outline comes to where one can go; the data of a map reaches so far beyond its band. */ const near = (r: readonly number[]): boolean => { for (let i = 0; i < r.length; i += 2) if (beyond(r[i]!, r[i + 1]!) < STRIP) return true; return false; };
/** Which way round a ring runs. */ const turn = (r: readonly number[]): number => { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k]! * r[i + 1]! - r[i]! * r[k + 1]!; return a; };
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z && x < ((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
/** Ground, woods, water and the roads with a height of their own: those below the streets, and those above them. */
function vale(s: StreetsFile): Vale {
  const file = valleyNow(), v: Vale = { ground: new Path2D(), wood: new Path2D(), water: new Path2D(), low: [], high: [] }, rings = (file?.plan ?? []).filter((r) => r.length > 5), firm = rings.filter((r) => turn(r) > 0 && near(r));
  for (const r of [...firm, ...rings.filter((r) => turn(r) <= 0 && firm.some((o) => within(o, r[0]!, r[1]!)))]) addRing(v.ground, r); // (a hollow far from everything else, where nobody gets to, belongs to the grey part; what is left out of one runs the other way round)
  for (const r of [...(file?.woods?.in ?? []), ...(file?.woods?.out ?? [])]) if (r.length > 5) addRing(v.wood, r); for (const [, ...r] of file?.ponds ?? []) if (r.length > 5) addRing(v.water, r);
  for (const r of file?.river ?? []) { const left: number[] = [], right: number[] = [], n = r.length / 5; for (let i = 0; i < n; i++) { const o = i * 5, a = Math.max(0, i - 1) * 5, b = Math.min(n - 1, i + 1) * 5, dx = r[b]! - r[a]!, dz = r[b + 1]! - r[a + 1]!, L = Math.hypot(dx, dz) || 1; left.push(r[o]! + (dz / L) * r[o + 3]!, r[o + 1]! - (dx / L) * r[o + 3]!); right.unshift(r[o]! - (dz / L) * r[o + 4]!, r[o + 1]! + (dx / L) * r[o + 4]!); } if (n > 1) addRing(v.water, [...left, ...right]); }
  for (const e of s.edges) { if (!e.elev || e.pts.length < 4) continue; const l = e.elev.reduce((a, b) => a + b, 0) / e.elev.length > 0.5 ? v.high : v.low, width = Math.round(e.width), rank = e.cls === 'motorway' && width >= WAY ? 2 : 1; let r = l.find((q) => q.width === width && q.rank === rank); if (!r) l.push((r = { width, rank, path: new Path2D() })); addLine(r.path, e.pts); }
  for (const l of [v.low, v.high]) l.sort((a, b) => a.rank - b.rank || a.width - b.width); return v;
}
const grow = (c: Cell, q: Box): void => { c.x0 = Math.min(c.x0, q[0]); c.z0 = Math.min(c.z0, q[1]); c.x1 = Math.max(c.x1, q[2]); c.z1 = Math.max(c.z1, q[3]); };
/** The shadow of a prism: what the edges on its lee side sweep over. Returns how far it falls. */
function sweep(p: Path2D, r: readonly number[], high: number): [number, number] {
  const l = Math.min(SUN.max, high * SUN.k), dx = SUN.x * l, dz = SUN.z * l, n = r.length; let area = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; area += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n; let x0 = r[i]!, z0 = r[i + 1]!, x1 = r[j]!, z1 = r[j + 1]!; if (((z1 - z0) * dx - (x1 - x0) * dz) * turn <= 0) continue; if (turn < 0) [x0, z0, x1, z1] = [x1, z1, x0, z0]; // all of them run the same way round, so that they add up to one shape
    p.moveTo(x0, z0); p.lineTo(x0 + dx, z0 + dz); p.lineTo(x1 + dx, z1 + dz); p.lineTo(x1, z1); p.closePath();
  }
  return [dx, dz];
}

/** Join edges of the same name into long runs so that a name can be set along the street instead of along one block. */
function chains(s: StreetsFile): Chain[] {
  const by = new Map<string, { pts: number[]; rank: number }[]>();
  for (const e of s.edges) {
    if (!e.name || e.pts.length < 4) continue;
    let l = by.get(e.name); if (!l) by.set(e.name, (l = []));
    l.push({ pts: e.pts, rank: RANK[e.cls] ?? 0 });
  }
  const out: Chain[] = [], key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
  const flip = (p: number[]) => { const r: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i]!, p[i + 1]!); return r; };
  for (const [name, list] of by) {
    const ends = new Map<string, number[]>(), used = new Uint8Array(list.length);
    list.forEach((e, i) => { for (const k of [key(e.pts[0]!, e.pts[1]!), key(e.pts[e.pts.length - 2]!, e.pts[e.pts.length - 1]!)]) { const l = ends.get(k); if (l) l.push(i); else ends.set(k, [i]); } });
    const grow = (run: number[]): number[] => {
      for (;;) {
        const n = run.length, ex = run[n - 2]!, ez = run[n - 1]!, a = Math.atan2(ez - run[n - 3]!, ex - run[n - 4]!);
        let best = -1, turn = 0.9, pts: number[] = [];
        for (const i of ends.get(key(ex, ez)) ?? []) {
          if (used[i]) continue;
          const p = list[i]!.pts, q = key(p[0]!, p[1]!) === key(ex, ez) ? p : flip(p);
          let d = Math.abs(Math.atan2(q[3]! - q[1]!, q[2]! - q[0]!) - a); if (d > Math.PI) d = 2 * Math.PI - d;
          if (d < turn) { turn = d; best = i; pts = q; }
        }
        if (best < 0) return run;
        used[best] = 1; run = run.concat(pts.slice(2));
      }
    };
    const short = splitStreet(name), rankOf = Math.max(...list.map((e) => e.rank));
    const label = short.suffix ? `${short.name} ${short.suffix}` : short.name;
    list.forEach((e, i) => {
      if (used[i]) return;
      used[i] = 1;
      const pts = Float32Array.from(flip(grow(flip(grow(e.pts))))), m = pts.length / 2, at = new Float32Array(m);
      for (let k = 1; k < m; k++) at[k] = at[k - 1]! + Math.hypot(pts[k * 2]! - pts[k * 2 - 2]!, pts[k * 2 + 1]! - pts[k * 2 - 1]!);
      out.push({ name, text: rankOf >= 2 ? label.toUpperCase() : label, rank: rankOf, pts, at, length: at[m - 1]! });
    });
  }
  return out.sort((a, b) => b.rank - a.rank || b.length - a.length);
}

/** Point and direction at a distance along a chain. Writes [x, z, angle]. */
export function along(c: Chain, d: number, out: Float32Array | number[]): void {
  const at = c.at; let lo = 0, hi = at.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m]! <= d) lo = m; else hi = m; }
  const x0 = c.pts[lo * 2]!, z0 = c.pts[lo * 2 + 1]!, x1 = c.pts[hi * 2]!, z1 = c.pts[hi * 2 + 1]!, l = at[hi]! - at[lo]! || 1, t = Math.max(0, Math.min(1, (d - at[lo]!) / l));
  out[0] = x0 + (x1 - x0) * t; out[1] = z0 + (z1 - z0) * t; out[2] = Math.atan2(z1 - z0, x1 - x0);
}
