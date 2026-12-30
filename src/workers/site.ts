/**
 * The city as it stands: landmarks, ground, buildings, and what follows from them alone (roofs, relief of the walls, what rays can hit), beside the main thread. The landmarks need nothing
 * but themselves, so they are built while the map is still on its way, on computers by two more workers with a share of them each (`share`). It tells the page three times: first what rays can hit,
 * because sorting that takes as long as all the rest, then everything else that others wait for, then what lies on the roofs and the walls.
 */
import { fetchLand } from '../shared/joined-land.ts';
import '../shared/awake.ts';
import { ask } from '../shared/ask.ts';
import { Geo } from '../core/geo.ts';
import { materialTable, type Mat } from '../core/materials.ts';
import { LANDMARKS, OWN_SIGNS, SCREEN_PANELS } from '../models/landmarks/index.ts';
import { paneKinds, type Pane } from '../models/landmarks/panes.ts';
import { buildTowerNames } from '../models/landmarks/tower-names.ts';
import { buildTowerTops, type TowerTop } from '../models/landmarks/tower-tops.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from '../models/landmarks/types.ts';
import { PrimList } from '../render/bvh.ts';
import { at, pageIs } from '../shared/at.ts';
import type { BuildingRec, BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { flagsOn, type FlagAt } from '../shared/flags.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { LAND_FINE, PART, WHOLE } from '../shared/sheets.ts';
import { fetchLines } from '../shared/lines.ts';
import { METRO_OPEN, type MetroFile } from '../shared/metro.ts';
import type { ParkingFile } from '../shared/parking-types.ts';
import { moved, settleGeo, settleLights } from '../world/railside.ts';
import { fetchSward, setSward } from '../shared/meadow.ts';
import { VALLEY, valleyNow } from '../shared/valley.ts';
import { cutModelToLand, cutToLand, LAND_PATH, LAND_PHONE, type LandFile, setLand, type RiseFile } from '../shared/rise.ts';
import { boardPrims } from '../world/board-prims.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W, type CityData } from '../world/city.ts';
import type { PaneMesh } from '../world/clearglass.ts';
import { packRings, type EdgeRings } from '../world/edges.ts';
import { Elevated, kerbless } from '../world/ramps.ts';
import { cycleTrack, type TrackPiece } from '../world/cycletrack.ts';
import { buildExpressway } from '../world/expressway.ts';
import { seen, type Seen } from '../world/footholds.ts';
import { buildGround, type GroundData } from '../world/ground.ts';
import { layGround, type GroundMesh, type Laying } from '../world/ground-mesh.ts';
import { fetchHomes, homePrims } from '../world/homes.ts';
import type { ArtFile } from '../world/extras-types.ts';
import { packRailway, type RailPaint } from '../world/grime-rail.ts';
import { horizonBuildings, type HorizonFile } from '../world/horizon.ts';
import { overview, type Overview } from '../world/overview.ts';
import { shifted } from '../world/shifted.ts';
import { modelPrims, type Bare } from '../world/model-prims.ts';
import { belowDecks } from '../world/overhead.ts';
import { adopt, buffersOf, packGeo, type PackedGeo } from '../world/pack.ts';
import { insideAny } from '../world/rings.ts';
import { roofItems } from '../world/rooftops.ts';
import { Shelf, type Kept } from '../world/shelf.ts';
import { buildScreens, screenPanels, type ScreenPanel } from '../world/screens.ts';
import { addParking, readyStreets } from '../world/streets-ready.ts';
import { supportPrims } from '../world/supports.ts';
import { buildTrim, type TrimData } from '../world/trim-boxes.ts';
import { Underpasses } from '../world/underpass.ts';
import { fetchAllYards } from '../world/yards.ts';

export interface PackedPiece extends Omit<Piece, 'lods'> { lods: PackedGeo[] }
/** A landmark as the page needs it. */
export interface PackedLandmark extends Omit<LandmarkBuild, 'geo' | 'far' | 'pieces' | 'panes'> { id: string; /** without its vertices when it lies on the `shelf`, on phones */ geo: PackedGeo; shelf?: Kept; /** where the city lies ready: its near shape, which comes with the visitor */ near?: Shelf; far: PackedGeo; pieces: PackedPiece[]; panes?: PaneMesh; seen: Seen; flags: readonly FlagAt[] }
/** A thing in its own place. */
export interface PackedPart { x: number; z: number; lods: PackedGeo[] }
/** What the page has to know of a landmark. How it is built stays with the workers: those are megabytes of program. */
export type Plan = Pick<LandmarkDef, 'id' | 'name' | 'x' | 'z' | 'yaw'>;
export interface PackedSite {
  /** All landmarks of the map, built or not. */ plans: Plan[]; /** Screens that belong to landmarks. */ screens: readonly ScreenPanel[];
  marks: PackedLandmark[]; /** What the panes of all landmarks are made of. */ kinds: readonly Pane[]; /** Without what `laid` brings when a worker with a share of the landmarks lays the ground. */ ground: Omit<GroundMesh, keyof Pick<GroundData, 'kindAt'>>; /** height field with everything; empty for a part of a joined map, whose heights are in `over` */ height: Float32Array<ArrayBuffer>;
  /** The city without its records, which the page has: see `sameCity`. */ city: Omit<CityData, 'buildings' | 'shops' | 'lobbies' | 'height'> & { lobbies: Omit<CityData['lobbies'][number], 'b'>[] };
  tops: (Omit<TowerTop, 'geo' | 'far'> & { lods: PackedGeo[] })[]; express: { parts: PackedPart[]; columns: import('../world/spans.ts').Column[]; lamps: [number, number, number, number][] };
  /** An `Underpasses`, its own fields only. */ below: object; tiles: PackedPart[]; /** Boards on the walls of the city, and their cabinets. */ panels: ScreenPanel[]; leds: PackedPart[]; names: PackedPart[]; /** For the maps that lie over all parts, if this is one of several. */ over: Overview | null;
  /** Outlines for the map of distances to kerbs and walls. */ edges: [EdgeRings, EdgeRings];
  mats: readonly Mat[]; failed: string[];
}
/** What rays can hit, twelve numbers each (PrimList). Materials have this worker's numbers. */
export interface PackedRays { prims: Float32Array<ArrayBuffer>; mats: readonly Mat[] }
/** Landmarks of one share with their places in the list of all; materials with that worker's numbers. */
export interface PackedShare { marks: [number, PackedLandmark][]; mats: readonly Mat[]; failed: string[]; /** This worker lays the ground as well and is not finished yet. */ lays: boolean }
/** What comes of laying the ground, when another worker does it (`share`). */
export type LaidGround = Pick<GroundMesh, keyof Laying | 'tiles'>;
/** What the rest of the city has to know of a landmark. */
type Known = Pick<LandmarkBuild, 'buildings' | 'solid' | 'aloft'> & { far: Bare };
/** From a worker with a share to the one with the city: first the holes in the ground, then the landmarks as the others know them. */
type FromShare = { pits: number[][] } | { known: [number, Known][]; mats: readonly Mat[] };
type Tell = (m: { rings: number[][] } | { site: PackedSite } | { top: PackedTop } | { rays: PackedRays } | { share: PackedShare } | { laid: LaidGround }, t: Transferable[]) => void;
export interface PackedTop { roof: ReturnType<typeof roofItems>; trim: TrimData; /** Kerbs and posts along the cycle lanes. */ track: TrackPiece[]; /** Paint along the railway, on a map that is joined out of parts. */ paint?: RailPaint }

/** The houses beyond the edge of a map that is put together from parts belong to its last one: their numbers come after all others. */
const HORIZON = !PART || PART === WHOLE!.parts!.at(-1);
/** They are written down in the metres of the whole map. */
const here = (b: BuildingRec): BuildingRec => (PART ? { ...b, outer: b.outer.map((v, i) => v - (i & 1 ? PART!.dz : PART!.dx)) } : b);
/** Whatever a part has built goes to the page in the metres of the whole map. */
const inPlace = (tell: Tell): Tell => (PART && (PART.dx || PART.dz) ? (m, t) => tell(shifted(m, PART!.dx, PART!.dz), t) : tell);
/** What walls and roofs may be off the land they stand on, metres: they go down to the road, 15 cm below the pavement. */
const WALLS = 0.008;
const get = async <T>(path: string, folder?: string): Promise<T> => { const r = await ask(at(path, folder)); if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return (await r.json()) as T; }, maybe = <T>(path: string, folder?: string): Promise<T | null> => get<T>(path, folder).catch(() => null), land = (path: string): Promise<RiseFile | LandFile | null> => fetchLand(path).catch(() => null);
const flat = ({ vertexCount, pos, nrm, uv, mat, idx }: Geo): PaneMesh => ({ vertexCount, pos: pos.slice(), nrm: nrm.slice(), uv: uv.slice(), mat: mat.slice(), idx: idx.slice() });

type Fine = Pick<PackedLandmark, 'geo' | 'shelf' | 'seen' | 'flags'>;
/** Height of the pavement. */
const PAVED = 0.15;
/** Floors behind doors and small squares that landmarks lay exactly at the height of the pavement flickered with it: they lie 8 mm above it, and what lies on them keeps its place above them. */
function overPavement(g: Geo): void { const { pos, nrm } = g; for (let i = 1, n = g.vertexCount * 3; i < n; i += 3) { const y = pos[i]! - PAVED; if (y > -0.0015 && y < 0.03 && nrm[i]! > 0.9) pos[i] = pos[i]! + 0.008 * Math.min(1, (0.03 - y) / 0.025); } }

/** The fine shape of a landmark, cut to fit the land and packed. Its lists of numbers take several times the room, and they are gone after this. (The stairs know a landmark by its shape before it is cut.) `lean`: it goes out of this process's memory at once, a hundred megabytes for all of them. */
function fine(d: LandmarkDef, b: LandmarkBuild, lean: boolean): Fine { const same = seen(d, b), flags = flagsOn(b.geo); overPavement(b.geo); cutModelToLand(b.geo, d.x, d.z, d.yaw); settleGeo(d, b.geo); const geo = packGeo(b.geo); b.geo = new Geo(); const shelf = lean ? new Shelf(geo) : null; return shelf ? { geo: shelf.head, shelf: shelf.kept, seen: same, flags } : { geo, seen: same, flags }; }

/** A landmark ready for the page. */
function packed(d: LandmarkDef, b: LandmarkBuild, ready: Fine | null): PackedLandmark {
  const near = ready ?? fine(d, b, false), { geo: _g, far, pieces = [], panes, ...rest } = b;
  overPavement(far); cutModelToLand(far, d.x, d.z, d.yaw); return { ...rest, id: d.id, ...near, far: packGeo(far), pieces: pieces.map((q) => ({ ...q, lods: q.lods.map(packGeo) })), panes: panes && flat(panes) };
}
const modelsOf = (marks: readonly PackedLandmark[]): PackedGeo[] => marks.flatMap((m) => [m.geo, m.far, ...m.pieces.flatMap((q) => q.lods)]);

/** The coarse shape and the lamps of a landmark that stands on ground which rises in the flat world as well. */
function lift(d: LandmarkDef, b: LandmarkBuild): void { cutModelToLand(b.far, d.x, d.z, d.yaw); settleGeo(d, b.far); settleLights(d, b); }

/** Every `of`th landmark from number `k` on. The worker with the city hears through `port` what it has to know of them, the page gets them ready to draw. */
export async function share(k: number, of: number, port: MessagePort, to: Tell): Promise<void> {
  const tell = inPlace(to), rise = land(LAND_PATH), failed: string[] = [], built: { i: number; d: LandmarkDef; b: LandmarkBuild }[] = [], say = (m: FromShare, t: Transferable[] = []): void => port.postMessage(m, t);
  const mine = LANDMARKS.map((d, i) => ({ i, d })).filter(({ i }) => i % of === k), work = (l: typeof mine): void => { for (const { i, d } of l) try { const b = d.build(); if (b.pits && !d.digs) throw new Error('it has pits, but `digs` is not set'); built.push({ i, d, b }); } catch (err) { failed.push(`landmark ${d.id}: ${String(err)}`); } };
  const lays = k === 0, ground = lays ? new Promise<Laying>((ok) => { port.onmessage = (e: MessageEvent<Laying>) => ok(e.data); }) : null;
  const waits = (d: LandmarkDef): boolean => (LAND_FINE || VALLEY) && !!d.late, bends = mine.some(({ d }) => waits(d) || (LAND_FINE && d.rails)); // (those have to know how high the land lies)
  if (mine.some(({ d }) => d.digs && waits(d))) setLand(await rise); work(mine.filter(({ d }) => d.digs)); say({ pits: built.flatMap(({ b }) => b.pits ?? []) }); work(mine.filter(({ d }) => !d.digs && !waits(d)));
  if (bends) { setLand(await rise); work(mine.filter(({ d }) => !d.digs && waits(d))); for (const { d, b } of built) if (moved(d)) lift(d, b); }
  const known = built.map(({ i, b: { buildings, solid, aloft, far } }): [number, Known] => [i, { buildings, solid, aloft, far: { pos: far.pos.slice(), uv: far.uv.slice(), mat: far.mat.slice(), part: far.part.slice(), idx: far.idx.slice(), parts: far.parts } }]);
  say({ known, mats: materialTable() }, known.flatMap(([, { far: f }]) => [f.pos, f.uv, f.mat, f.part, f.idx].map((a) => a.buffer as ArrayBuffer)));
  setLand(await rise); const marks = built.map(({ i, d, b }): [number, PackedLandmark] => [i, packed(d, b, null)]); tell({ share: { marks, mats: materialTable(), failed, lays } }, [...new Set(modelsOf(marks.map((m) => m[1])).flatMap(buffersOf))]);
  // the landmarks are done before the city is: meanwhile this worker lays the ground, which takes as long as raising all its walls
  if (ground) { const { vertices, indices, marks: paint, markCount, firm, tiles } = layGround(await ground); tell({ laid: { vertices, indices, marks: paint, markCount, firm, tiles } }, [...new Set([vertices.buffer, indices.buffer, paint])] as Transferable[]); }
}
/** What such a worker says, one after the other. */
function hears(port: MessagePort): () => Promise<FromShare> { const here: FromShare[] = [], wait: ((m: FromShare) => void)[] = []; port.onmessage = (e: MessageEvent<FromShare>) => { const w = wait.shift(); if (w) w(e.data); else here.push(e.data); }; return () => new Promise((ok) => { const m = here.shift(); if (m) ok(m); else wait.push(ok); }); }

/** What the build wants to know besides, when it makes the city ready for everybody (tools/ready.ts): the heights before there is any house, where each sort begins among the things that rays can hit (ground, houses, landmarks, expressway, the rest), and the houses of the map that make room for landmarks. It takes everything in the metres of the part. */
export interface Spy { heights?: Float32Array; steps: number[]; gone: number[]; /** where something would stand on a roof if there were no bridge above: x, z, x, z, … */ under: number[] }

/** `all`: the unfinished stations of the subway have open stairs in the pavement as well. `lean`, on phones: one landmark after the other is packed as soon as it stands, which has to wait for the height of the land. `shares`: to the workers that build the landmarks; without them it builds all of them itself. */
export async function build(all: boolean, to: Tell, lean: boolean, shares: readonly MessagePort[] = [], spy?: Spy): Promise<void> {
  const tell = spy ? to : inPlace(to), begin = (): void => { spy?.steps.push(prims.n); };
  tell({ rings: [...LANDMARKS.flatMap((d) => d.clear), ...OWN_SIGNS] }, []); // (at once: the signs wait for it)
  const files = Promise.all([fetchLines<StreetsFile>('/data/streets.json'), fetchLines<BuildingsFile>('/data/buildings.json'), fetchAllYards(), HORIZON ? maybe<HorizonFile>('/data/horizon.json', WHOLE?.folder) : null, land(lean ? LAND_PHONE : LAND_PATH), maybe<MetroFile>('/data/metro.json'), fetchLines<ParkingFile>('/data/parking.json').catch(() => null), fetchHomes()]), artP = PART ? maybe<ArtFile>('/data/art.json', WHOLE?.folder) : null, others = shares.map(hears); files.catch(() => {}); // (awaited below)
  if (lean) setLand((await files)[4]);
  const failed: string[] = [], raise = (d: LandmarkDef) => { try { const b = d.build(); return [{ d, b, ready: lean ? fine(d, b, true) : null }]; } catch (err) { failed.push(`landmark ${d.id}: ${String(err)}`); return []; } }, first = shares.length ? [] : LANDMARKS.map((d) => ((LAND_FINE || VALLEY) && !lean && d.late ? null : raise(d))), tops = buildTowerTops();
  const [streets, buildings, yards, horizon, rise, metro, parking, homes] = await files; if (VALLEY && !lean) setSward(await fetchSward().catch(() => null)); const height = new Float32Array(HF_W * HF_H), prims = new PrimList(); setLand(rise); const own = shares.length ? [] : LANDMARKS.flatMap((d, i) => first[i] ?? raise(d)); readyStreets(streets, buildings, yards); if (parking) addParking(streets, parking);
  const holes = shares.length ? (await Promise.all(others.map((next) => next()))).flatMap((m) => ('pits' in m ? m.pits : [])) : own.flatMap(({ b }) => b.pits ?? []);
  const pits = metro?.stations.filter((s) => all || METRO_OPEN.includes(s.id)).flatMap((s) => s.entrances.map((e) => e.pit)) ?? [], laid = buildGround(streets, prims, height, [...holes, ...pits]); begin(); if (spy) { spy.heights = height.slice(); }
  if (shares.length) { const { vertices, indices, marks, markCount, firm } = laid; shares[0]!.postMessage({ vertices, indices, marks, markCount, firm } satisfies Laying, [...new Set([vertices.buffer, indices.buffer, marks])] as Transferable[]); }
  const known = shares.length ? (await Promise.all(others.map((next) => next()))).flatMap((m) => { if (!('known' in m)) return []; const ids = adopt([], m.mats); for (const [, { far }] of m.known) for (let i = 0; i < far.mat.length; i++) far.mat[i] = ids[far.mat[i]!]!; return m.known; }).sort((a, b) => a[0] - b[0]).map(([i, b]) => ({ d: LANDMARKS[i]!, b })) : own;
  const taken = known.flatMap(({ d }) => d.clear), decks = new Set(parking?.garages.map((g) => g.osm)), cleared = (b: { outer: number[]; osm?: string }): boolean => insideAny(taken, b.outer) || !!(b.osm && decks.has(b.osm));
  if (spy) buildings.buildings.forEach((b, i) => { if (cleared(b)) spy.gone.push(i); });
  const city = buildCity(buildings, prims, { height, skip: cleared, extra: known.flatMap(({ b }) => b.buildings ?? []), far: horizon ? horizonBuildings(horizon).map(here) : [] });
  begin(); for (const { d, b } of own) if (moved(d)) lift(d, b); // (the workers have done it with theirs)
  for (const { d, b } of known) modelPrims(b.far, d.x, d.z, d.yaw, prims, b.aloft ? null : height); for (const t of tops) if (t.away === undefined) modelPrims(t.far, t.x, t.z, 0, prims, t.roof ? height : null);
  begin(); const express = buildExpressway(streets); for (const q of express.parts) modelPrims(q.geo, q.x, q.z, 0, prims, null); begin(); supportPrims(streets, prims); if (homes) homePrims(homes, prims);
  const below = new Underpasses(streets), panels = screenPanels(buildings, { skip: cleared }); below.addPrims(prims); boardPrims(panels, prims);
  const rays = (): void => { const f = prims.f.slice(0, prims.n * 12); prims.f = new Float32Array(0); prims.u = new Uint32Array(0); tell({ rays: { prims: f, mats: materialTable() } }, [f.buffer]); }; if (!lean) rays(); // (phones sort when there is room for it)
  const solid = [...city.buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), ...known.flatMap(({ b }) => b.solid), ...tops.flatMap((t) => t.solid), ...laid.solids, ...(parking?.garages.map((g) => g.ring) ?? []), ...below.rings];
  // where the slope of the land changes, large things bend with it
  const { kindAt: _, ...ground } = shares.length ? { ...laid, vertices: new Float32Array(0), indices: new Uint32Array(0), marks: new ArrayBuffer(0), tiles: [] } : layGround(laid), cut = (g: Geo, x = 0, z = 0): PackedGeo => { cutModelToLand(g, x, z, 0); return packGeo(g); }, one = (g: Geo): PackedPart[] => (g.vertexCount ? [{ x: 0, z: 0, lods: [packGeo(g)] }] : []);
  const marks = own.map(({ d, b, ready }) => packed(d, b, ready));
  for (const c of city.chunks) if (!c.far) { const q = cutToLand(c.positions, 4, c.indices, WALLS); c.positions = q.v as typeof c.positions; c.indices = q.idx as typeof c.indices; }
  const { buildings: list, shops: _s, lobbies, height: _h, ...walls } = city, { tiles, ...rest } = below, leds = buildScreens(buildings, { skip: cleared }); cutModelToLand(leds, 0, 0, 0);
  const kerbs = packRings(streets.road.flatMap((p) => [{ ring: p.outer, inside: true }, ...(p.holes ?? []).map((ring) => ({ ring, inside: false }))]));
  if (valleyNow()) { // no gutter either where a ramp comes up to the street
    const roads = new Elevated(streets), { at, pts } = kerbs, open = (kerbs.open = new Uint8Array(pts.length)); for (let q = 0; q + 1 < at.length; q++) for (let i = at[q]!, a = i, b = at[q + 1]!; i < b; i += 2) { const j = i + 2 < b ? i + 2 : a, l = kerbless(roads, pts[i]!, pts[i + 1]!, pts[j]!, pts[j + 1]!); open[i] = l.reduce((t, [f, g]) => t + g - f, 0) < 0.5 ? 1 : 0; }
  }
  const site: PackedSite = {
    plans: LANDMARKS.map(({ id, name, x, z, yaw }) => ({ id, name, x, z, yaw })), screens: SCREEN_PANELS, marks, kinds: paneKinds(), ground, height: WHOLE ? new Float32Array(0) : height.slice(), city: { ...walls, lobbies: lobbies.map(({ b: _b, ...l }) => l) }, tops: tops.map(({ geo, far, ...t }) => ({ ...t, lods: [cut(geo, t.x, t.z), cut(far, t.x, t.z)] })), express: { ...express, parts: express.parts.map(({ geo, x, z }) => ({ x, z, lods: [cut(geo, x, z)] })) },
    below: { ...rest, blocks: [] }, tiles: tiles.map(({ x, z, lods }) => ({ x, z, lods: lods.map((g) => cut(g, x, z)) })), panels, leds: one(leds), names: one(buildTowerNames(buildings)), over: overview(height, ground.kinds),
    edges: [kerbs, packRings([...solid.map((ring) => ({ ring, inside: true })), ...(valleyNow()?.woods?.in ?? []).map((ring) => ({ ring, inside: true })), ...(valleyNow()?.woods?.out ?? []).map((ring) => ({ ring, inside: false }))])], mats: materialTable(), failed,
  };
  const arrays: ArrayBufferView[] = [...(shares.length ? [] : [ground.vertices, ground.indices]), ground.segCells, ground.segIdx, ground.kinds, site.height, ...(site.over ? [site.over.kinds, site.over.far.height, ...site.over.tall.open.map((q) => q[1])] : []), ...walls.chunks.flatMap((c) => [c.positions, c.indices]), ...site.edges.flatMap((e) => [e.at, e.pts, e.inside])], models = [...modelsOf(marks), ...[...site.tops, ...site.express.parts, ...site.tiles, ...site.leds, ...site.names].flatMap((q) => q.lods)];
  tell({ site }, [...new Set([...models.flatMap(buffersOf), ...arrays.map((a) => a.buffer as ArrayBuffer), ground.segs, ...(shares.length ? [] : [ground.marks]), walls.bldg, walls.walls])]); if (lean) rays();
  const heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; }, bridge = belowDecks(streets), above = (x: number, z: number): boolean => { const is = bridge(x, z, 1.5); if (is) spy?.under.push(x, z); return is; };
  const trim = buildTrim(list, heightAt, (x, z) => x > WORLD.minX - 100 && x < WORLD.maxX + 100 && z > WORLD.minZ - 100 && z < WORLD.maxZ + 100), art = await artP, paint = art ? packRailway(streets, art, heightAt) : undefined; tell({ top: { roof: roofItems(list, (x, z) => (above(x, z) ? 1e3 : heightAt(x, z))), trim, track: cycleTrack(streets), paint } }, [trim.boxes.data, trim.balconies.data]);
}

/** What the page asks a worker for: the city, or a share of the landmarks. */
export type Order = { page: string; all: boolean; lean: boolean; shares: MessagePort[] } | { page: string; k: number; of: number; port: MessagePort };
const scope = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(m: unknown, t?: Transferable[]): void };
if (typeof document === 'undefined') scope.onmessage = async ({ data: o }) => { const tell: Tell = (m, t) => scope.postMessage(m, t); pageIs(o.page); try { await ('port' in o ? share(o.k, o.of, o.port, tell) : build(o.all, tell, o.lean, o.shares)); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); } };
