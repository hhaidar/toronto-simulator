/** Heavy loading work beside the main thread. One worker runs one job and is then thrown away, see app/jobs.ts. */
import { fetchLand } from '../shared/joined-land.ts';
import '../shared/awake.ts';
import { ask } from '../shared/ask.ts';
import { materialTable } from '../core/materials.ts';
import { shutTruck } from '../models/props/food-trucks.ts';
import { buildProp } from '../models/props/index.ts';
import type { PropModel } from '../models/props/types.ts';
import { TRUCK_IDS } from '../shared/food-trucks.ts';
import { PROP_IDS, type PropId } from '../shared/prop-ids.ts';
import { buildTrees } from '../models/trees/index.ts';
import { buildFinest } from '../models/vehicles/finest.ts';
import { buildVehicle, type ModelId, type VehicleModel } from '../models/vehicles/index.ts';
import { buildBvh, primsOf } from '../render/bvh.ts';
import { type HarbourFile, landMesh } from '../render/water/land-mesh.ts';
import { survey, surveyShores, type Shores, type Survey } from '../render/water/survey.ts';
import { at, pageIs } from '../shared/at.ts';
import { unpacked } from '../shared/bundle.ts';
import { fetchLines } from '../shared/lines.ts';
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import type { PatiosFile } from '../shared/patios-types.ts';
import { layWays, patioWalls } from '../sim/lay-ways.ts';
import { buffersIn, packSim, type PackedSim } from '../sim/prebuilt.ts';
import { openWays } from '../sim/ways.ts';
import { fetchReady } from '../world/ready-fetch.ts';
import { addRoadSigns } from '../world/roadsigns.ts';
import type { RoadSignsFile } from '../world/roadsigns-types.ts';
import { buildSignTiles, glazingOf, type SignsFile, type SignTile } from '../world/signs.ts';
import { LEAN } from '../shared/device.ts';
import { squaresNear } from '../world/signs-near.ts';
import type { Glazing } from '../world/fronts.ts';
import { Cutter, type CutList } from '../world/cuts.ts';
import { buffersOf, packGeo } from '../world/pack.ts';
import type { Shelf } from '../world/shelf.ts';
import type { PackedTile } from './extras.ts';
import { insideAny } from '../world/rings.ts';
import { edgeMap, type EdgeRings } from '../world/edges.ts';
import type { MetroStation } from '../shared/metro.ts';
import { LAND_PATH, LAND_PHONE, type LandFile, setLand, type RiseFile } from '../shared/rise.ts';
import { LAND_FINE } from '../shared/sheets.ts';
import { digStation } from '../world/metro-dig.ts';
import { PEOPLE, readParts, type PeopleManifest } from '../world/people-assets.ts';

export type PackedTree = Omit<ReturnType<typeof buildTrees>[number], 'wood' | 'leaves'> & { wood: ReturnType<typeof packGeo>[]; leaves: ReturnType<typeof packGeo>[] };
export type PackedVehicle = Omit<VehicleModel, 'lods'> & { lods: ReturnType<typeof packGeo>[]; /** where the finest of them comes from, if it is only an outline there */ near?: Shelf };
export interface PackedProps { props: (Omit<PropModel, 'id' | 'lods'> & { id: PropId; lods: ReturnType<typeof packGeo>[] })[]; /** in the order of TRUCK_IDS */ shut: ReturnType<typeof packGeo>[][]; failed: string[]; mats: ReturnType<typeof materialTable> }
export interface PackedSigns { tiles: PackedTile[]; pages: string[]; pageSize: number; glazing: Glazing; mats: ReturnType<typeof materialTable>; /** see signs-near.ts */ near: Float32Array<ArrayBuffer>; /** What hangs on posts and can come loose from the tiles, see world/cuts.ts. */ cuts: CutList | null }
export interface PackedMap { sim: PackedSim; lake: Survey }
/** Outlines in one list, and where each of them begins. */ interface Outlines { at: Uint32Array; pts: Float64Array }
const ringsOf = ({ at: from, pts }: Outlines): number[][] => Array.from({ length: from.length - 1 }, (_, i) => Array.from(pts.subarray(from[i]!, from[i + 1]!)));
/** What the page sends later on. */ const heard = <T>(port: MessagePort): Promise<T> => new Promise((ok) => { port.onmessage = (e) => ok(e.data as T); });
/** Two things, one after the other. */ const twice = <A, B>(port: MessagePort): { first: Promise<A>; then: Promise<B> } => { let a!: (v: A) => void, b!: (v: B) => void, n = 0; port.onmessage = (e) => (n++ ? b(e.data as B) : a(e.data as A)); return { first: new Promise((ok) => { a = ok; }), then: new Promise((ok) => { b = ok; }) }; };
type Reply = { value: unknown; transfer: Transferable[] };

const JOBS: Record<string, (arg: any) => Reply | Promise<Reply>> = {
  trees() {
    const trees: PackedTree[] = buildTrees().map((t) => ({ ...t, wood: t.wood.map(packGeo), leaves: t.leaves.map(packGeo) }));
    return { value: { trees, mats: materialTable() }, transfer: trees.flatMap((t) => [...t.wood, ...t.leaves].flatMap(buffersOf)) };
  },
  /** One broken model must not empty the streets, so failures are only reported. */
  vehicles(ids: ModelId[]) {
    const failed: string[] = [], models: PackedVehicle[] = ids.flatMap((id) => { try { const v = buildVehicle(id); return [{ ...v, lods: v.lods.filter((g, i) => g !== v.lods[i - 1]).map(packGeo) }]; } catch (err) { failed.push(`${id}: ${String(err)}`); return []; } });
    return { value: { models, failed, mats: materialTable() }, transfer: models.flatMap((m) => m.lods.flatMap(buffersOf)) };
  },
  /** What stands in the streets, and the food trucks with their hatches down. One broken model leaves a gap in the street, not a broken city. */
  props() {
    const failed: string[] = [], props = PROP_IDS.flatMap((id) => { try { const p = buildProp(id); return [{ ...p, id, lods: p.lods.map(packGeo) }]; } catch (err) { failed.push(`${id}: ${String(err)}`); return []; } }), shut = TRUCK_IDS.map((id) => shutTruck(id).map(packGeo));
    const value: PackedProps = { props, shut, failed, mats: materialTable() }; return { value, transfer: [...props.flatMap((p) => p.lods), ...shut.flat()].flatMap(buffersOf) };
  },
  /** The one that the visitor drives. */
  finest(id: ModelId) { const geo = packGeo(buildFinest(id)); return { value: { geo, mats: materialTable() }, transfer: buffersOf(geo) }; },
  /** Shop signs cut into tiles, with the signs of the streets between them. `clear` = ground taken over by landmarks. */
  async signs(clear: number[][]) {
    const [b, s, road, land] = await Promise.all([fetchLines<BuildingsFile>('/data/buildings.json'), fetchLines<SignsFile>('/data/signs.json'), fetchLines<RoadSignsFile>('/data/roadsigns.json').catch((err: unknown) => { console.warn('the streets have no signs:', err); return null; }), LAND_FINE ? fetchLand(LEAN ? LAND_PHONE : LAND_PATH).catch(() => null) : null]); if (land) setLand(land); // (a sign hangs level where the street climbs)
    scope.postMessage({ early: s.pages });
    const of = LEAN ? 6 : 1, loose = LEAN ? null : new Cutter<SignTile>(3), tiles: { x: number; z: number; lods: ReturnType<typeof packGeo>[] }[] = []; // (phones: a sixth of the city after the other)
    let cuts: CutList | null = null;
    for (let k = 0; k < of; k++) { const cut = buildSignTiles(b, s, { skip: (q) => insideAny(clear, q.outer), columns: [k, of] }); if (road) addRoadSigns(cut, road, s, 120, [k, of], loose); if (loose) cuts = loose.list(cut); for (const t of cut) tiles.push({ x: t.x, z: t.z, lods: t.lods.map(packGeo) }); }
    const value: PackedSigns = { tiles, pages: s.pages, pageSize: s.pageSize, glazing: glazingOf(s), mats: materialTable(), near: LEAN ? new Float32Array(0) : squaresNear(tiles, b, s, 512), cuts }; return { value, transfer: [...tiles.flatMap((t) => t.lods).flatMap(buffersOf), value.near.buffer, ...(cuts ? [cuts.at.buffer as ArrayBuffer, cuts.ranges.buffer as ArrayBuffer] : [])] };
  },
  /** Lanes, footpaths and shores. What the city adds, walls and heights, arrives through `port` later on. */
  async map({ port, seed }: { port: MessagePort; seed: number }) {
    const city = heard<Outlines & { heights: Float32Array }>(port); let shores: Shores | null = null; const sim = packSim(await layWays(seed, city.then(ringsOf), (s) => { shores = surveyShores(s); }));
    const value: PackedMap = { sim, lake: survey(shores!, (await city).heights) }; return { value, transfer: [...buffersIn(value)] };
  },
  /** The same in two halves where the build has laid out the lanes and footpaths already: these, */
  async ways({ port, url }: { port: MessagePort; url: string }) {
    const { first: road, then: city } = twice<StreetsFile['road'], Outlines>(port), tables = fetchLines<PatiosFile>('/data/patios.json').then(patioWalls).catch(() => []), value = await openWays(await fetchReady(url), road, Promise.all([city, tables]).then(([o, t]) => ({ solid: ringsOf(o), tables: t }))); return { value, transfer: [...buffersIn(value)] };
  },
  /** and the shores. */
  async shores({ port }: { port: MessagePort }) { const { lake, heights } = await heard<{ lake: StreetsFile['lake']; heights: Float32Array }>(port), value = survey(surveyShores({ lake }), heights); return { value, transfer: [...buffersIn(value)] }; },
  /** The ground around the city. */
  async land() {
    const [file, land] = await Promise.all([ask(at('/data/harbour.json')).then((r) => { if (!r.ok) throw new Error(`harbour.json: ${r.status}`); return r.json() as Promise<HarbourFile>; }), fetchLand(LAND_PATH)]); if (land) setLand(land);
    const value = landMesh(file); return { value, transfer: [value.v.buffer, value.idx.buffer] };
  },
  /** Shapes and movements of some people, see readParts. */
  async people({ m, levels, who, split }: { m: PeopleManifest; levels: readonly number[]; who: readonly number[]; split: boolean }) { await turn; const value = await readParts(m, { dir: PEOPLE, at, bundled: unpacked, split }, levels, who, () => scope.postMessage({ early: true })); return { value, transfer: [...buffersIn(value)] }; },
  /** Distances to kerbs and walls. */
  edges([kerbs, walls]: [EdgeRings, EdgeRings]) { const value = edgeMap(kerbs, walls); return { value, transfer: [value.buffer] }; },
  /** Sorts what rays can hit. `f`: the used part of a PrimList. */
  bvh({ f, ids }: { f: Float32Array<ArrayBuffer>; ids: Uint16Array }) { const value = buildBvh(primsOf(f, ids)); return { value, transfer: [value.nodes, value.prims] }; },
  /** A station of the subway. `names`: numbers of its surfaces on the main thread; `land`: how the land lies above it. */
  metro({ station, names, land }: { station: MetroStation; names: [string, number][]; land: RiseFile }) { setLand(land); const value = digStation(station, names); return { value, transfer: [...value.pieces.flatMap((p) => buffersOf(p.geo)), value.rays.nodes, value.rays.prims] }; },
  /** Fetch and decode pictures, from their addresses or as they came out of a bundle. Missing ones come back as null. */
  async images(files: (string | Blob)[]) {
    const value = await Promise.all(files.map(async (f) => { try { const r = typeof f === 'string' ? await ask(f) : null; return !r || r.ok ? await createImageBitmap(r ? await r.blob() : (f as Blob), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : null; } catch { return null; } }));
    return { value, transfer: value.filter((b): b is ImageBitmap => !!b) };
  },
};

/** When the people may be asked for, see app/first.ts. */ let go!: () => void; const turn = new Promise<void>((ok) => { go = ok; });
const scope = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = async (e: MessageEvent<{ job: string; arg: unknown; page: string; go?: true }>) => {
  if (e.data.go) { go(); return; } pageIs(e.data.page); try { const { value, transfer } = await JOBS[e.data.job]!(e.data.arg); scope.postMessage({ value }, transfer); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); }
};
