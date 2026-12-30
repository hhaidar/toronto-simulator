/** Runs loading work in throwaway workers. */
import type { Mat } from '../core/materials.ts';
import { BIKE_IDS, VEHICLE_IDS, type ModelId } from '../models/vehicles/index.ts';
import { buildBvh, primsOf, type Bvh } from '../render/bvh.ts';
import type { Texture } from 'playcanvas';
import type { Packer } from '../render/bc.ts';
import type { LandMesh } from '../render/water/land-mesh.ts';
import { spent } from '../render/gpu.ts';
import { late as lateOnes, seenFrom, type Late, whereabouts } from '../render/late.ts';
import { at, partAt } from '../shared/at.ts';
import { FILES } from '../shared/files.ts';
import { type Half, HALVES } from '../shared/halves.ts';
import { belongs, unpacked } from '../shared/bundle.ts';
import { LEAN, withDevice } from '../shared/device.ts';
import { lineFree, peopleAreHere } from '../shared/line.ts';
import { hire, inTurn } from '../shared/room.ts';
import type { LaidGround, Order, PackedLandmark, PackedRays, PackedShare, PackedSite, PackedTop } from '../workers/site.ts';
import type { Dent, Dented, PackedMap, PackedProps, PackedSigns, PackedTree, PackedVehicle } from '../workers/build.ts';
import type { Props } from './modules.ts';
import { edgeMap, type EdgeRings } from '../world/edges.ts';
import type { CityMesh } from '../world/city.ts';
import { chunksOf, joinRays, joinSites, joinTops, ownRays, type Site } from '../world/joined-site.ts';
import { loadWear, type Wear } from '../world/looks-gpu.ts';
import { adopt, type PackedGeo, renumber } from '../world/pack.ts';
import { type Shelf, stow } from '../world/shelf.ts';
import type { CutList } from '../world/cuts.ts';
import type { Glazing } from '../world/fronts.ts';
import { FLEET, type Head, READY, readyPath, SIGNS, WAYS } from '../world/ready.ts';
import { cardFile, inFiles, signsAround, smallFile } from '../world/ready-signs.ts';
import { askInTurn } from '../shared/ask.ts';
import { Cards } from '../render/cards.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import type { PackedSim } from '../sim/prebuilt.ts';
import type { Survey } from '../render/water/survey.ts';
import { OF_FLEET, OF_SIGNS, Opener } from './opener.ts';
import { passed } from '../shared/steps.ts';
import type { MetroStation } from '../shared/metro.ts';
import { digStation, type DugStation } from '../world/metro-dig.ts';
import { landNow } from '../shared/rise.ts';
import { surfaceNames } from '../world/metro-surfaces.ts';
import { FINE, FINEST, FIRST, PEOPLE, peopleOf, picturesOf, readManifest, whole, type PeopleAssets, type PeopleLod, type PersonParts } from '../world/people-assets.ts';

/** A worker for the whole map, or for one part of it. */
const workerOf = (path: string, h: Half | null): string => (h?.part ? partAt(path, h.part) : at(path));
/** The largest jobs take turns on tablets too. */
const HEAVY = ['trees', 'vehicles', 'signs', 'people', 'edges', 'bvh'];
/** `early` hears what a job tells before it is done. */
function run<T>(job: string, arg?: unknown, transfer: Transferable[] = [], early?: (e: never) => void, /** the part of the map in whose metres it works */ half: Half | null = null): Promise<T> {
  const work = () => start<T>(job, arg, transfer, early, half);
  // The map waits for outlines via a port. Sending those must never depend on another queued job.
  if (job === 'map' || job === 'ways' || job === 'shores') return inTurn(work);
  return HEAVY.includes(job) ? inTurn(work, true) : work();
}
function start<T>(job: string, arg: unknown, transfer: Transferable[], early?: (e: never) => void, half: Half | null = null): Promise<T> {
  return new Promise((ok, fail) => {
    const w = hire(withDevice(workerOf('/workers/build.js', half)), { type: 'module' }), end = () => w.terminate();
    w.onmessage = (e: MessageEvent<{ value: T; error?: string; early?: never }>) => { if (e.data.early) { early?.(e.data.early); return; } end(); if (e.data.error) fail(new Error(e.data.error)); else { passed(`${job} is here`); ok(e.data.value); } };
    w.onerror = (e) => { end(); fail(new Error(`${job} worker: ${e.message}`)); }; w.postMessage({ job, arg, page: document.baseURI }, transfer);
    if (job === 'people') void lineFree('clothes').then(() => w.postMessage({ go: true })); // it gets ready, but its files are large and wait for their turn
  });
}

/** Pictures decoded in the background, null where one is missing. */
export const loadImages = async (urls: string[]): Promise<(ImageBitmap | null)[]> => run('images', await Promise.all(urls.map(async (u) => (await unpacked(u)) ?? at(u))));

/** Everybody, with shapes and movements from three workers and pictures from another. `finest` asks for the finest shapes, which nobody waits for. */
export async function loadEverybody(pack: Promise<Packer>, late: Late): Promise<{ a: PeopleAssets; pictures: Texture; wear: Wear | null; finest(): Promise<[person: number, shape: PeopleLod][]> }> {
  const place = { dir: PEOPLE, at }, m = await readManifest(place), all = m.people.map((_, i) => i), split = `${PEOPLE.slice(1)}${FINE}${m.people[0]!.bin}` in FILES, some = async (levels: readonly number[], who: number[], here?: () => void): Promise<(readonly [number, PersonParts])[]> => (await run<PersonParts[]>('people', { m, levels, who, split }, [], here)).map((q, k) => [who[k]!, q] as const);
  const groups = LEAN ? [all] : (['women', 'men', 'others'] as const).map((b) => all.filter((i) => belongs(b, PEOPLE.slice(1) + m.people[i]!.bin))).filter((g) => g.length); let coming = groups.length; const one = (): void => { if (!--coming) peopleAreHere(); };
  const few = Promise.all(groups.map((g) => some(FIRST, g, one))).then((l) => l.flat().sort((a, b) => a[0] - b[0]).map((q) => q[1])); void few.finally(peopleAreHere).catch(() => {});
  const finest = async (): Promise<[number, PeopleLod][]> => (await some(FINEST, all.filter((i) => !whole(m, m.people[i]!)))).map(([i, q]) => [i, q.lods[0]!]), [parts, wear, pictures] = await Promise.all([few, loadWear(PEOPLE, async (u) => (await loadImages([u]))[0]), late.texture(pack, { name: 'people', paths: picturesOf(m).map((i) => PEOPLE + i), wrap: true, aniso: 8, small: true })]);
  if (!pictures) throw new Error('a picture is missing'); return { a: peopleOf(m, parts, place), pictures, wear, finest };
}

/** All tree models, grown in the background. Defines their materials, so call `adoptTrees` before the material table is uploaded. */
export const growTrees = (): Promise<{ trees: PackedTree[]; mats: readonly Mat[] }> => run('trees');
export function adoptTrees(r: { trees: PackedTree[]; mats: readonly Mat[] }): PackedTree[] { adopt(r.trees.flatMap((t) => [...t.wood, ...t.leaves]), r.mats); return r.trees; }

/** What stands in the streets, built in the background too. `shut`: the food trucks with their hatches down. */
export async function buildProps(): Promise<{ props: Props; shut: PackedGeo[][] }> {
  const r = await run<PackedProps>('props'); for (const f of r.failed) console.warn('a prop was left out:', f); adopt([...r.props.flatMap((p) => p.lods), ...r.shut.flat()], r.mats); return { props: Object.fromEntries(r.props.map((p) => [p.id, p])), shut: r.shut };
}

/** A station of the subway, dug in the background. */
export const dig = (station: MetroStation): Promise<DugStation> => run<DugStation>('metro', { station, names: surfaceNames(), land: landNow() }).catch((err: unknown) => { console.warn(`${station.name} is dug on the main thread:`, err); return digStation(station, surfaceNames()); });

/** The ground around the city, cut in the background where the land bends below it. */
export const farLand = (): Promise<LandMesh> => run<LandMesh>('land');

type FromReady = { rings?: number[][]; near?: string[]; chunks?: CityMesh[]; site?: PackedSite; head?: Head; top?: PackedTop; rays?: PackedRays; tall?: Uint8Array<ArrayBuffer>[]; error?: string };
type FromSite = { /** Where no signs of the map may hang: landmarks bring their own. */ rings?: number[][]; site?: PackedSite; top?: PackedTop; rays?: PackedRays; share?: PackedShare; laid?: LaidGround };
/** What light can hit, as it goes to the chip: piece after piece. */ export type Rays = ReturnType<typeof joinRays>;
/**
 * The city as it stands, built in the background: each part of the map by workers of its own, all of them at the same time. `all`: with the stairs of the stations that are not finished. `site` and `rays`,
 * what light can hit, define their materials; `rings` comes first, `top` last.
 */
export function prepareSite(all: boolean): { site: Promise<Site>; rays: Promise<Rays>; top: Promise<PackedTop>; rings: Promise<number[][]>; /** the city lies ready: whoever opens it, what light can hit, a tree for each part, and when all that lies around the visitor has been fetched */ ready: { opener: Opener; trees: Promise<Bvh[]>; near: Promise<unknown>; /** walls and roofs, which come after the rest of the site */ chunks: Promise<CityMesh[]> } | null } {
  const opener = READY ? new Opener() : null, ready = opener && HALVES.map((h, k) => open(h, k, opener)), parts: ReturnType<typeof raise>[] = ready ?? HALVES.map((h) => raise(h, all)), site = Promise.all(parts.map((p) => p.site)).then(joinSites); site.catch(() => {});
  const from = site.then((s) => s.from); from.catch(() => {}); // taken out at once: as soon as the city stands the page empties the site, and on a busy machine what light can hit comes later than that
  const sorted = Promise.all([from, ...parts.map((p) => p.rays)] as const), rays = opener ? Promise.resolve({ nodes: [], prims: [] }) : sorted.then(([f, ...t]) => joinRays(t as Bvh[], f)), trees = opener ? sorted.then(([f, ...t]) => ownRays(t as Bvh[], f)) : null, top = Promise.all([from, ...parts.map((p) => p.top)] as const).then(([f, ...t]) => joinTops(t as PackedTop[], f)); for (const p of [rays, top, trees]) p?.catch(() => {});
  return { site, rays, top, ready: opener && { opener, trees: trees!, chunks: Promise.all([from, ...ready!.map((p) => p.chunks)] as const).then(([f, ...c]) => chunksOf(c as CityMesh[][], f)), near: Promise.allSettled(ready!.map((p) => p.near)) }, rings: Promise.all(parts.map((p) => p.rings)).then((r) => r.flat()) };
}
/** One part of a city that lies ready (world/ready.ts). A single worker opens it, and what is only seen from near by comes later, from the shelf. */
function open(half: Half, k: number, opener: Opener): ReturnType<typeof raise> & { near: Promise<unknown>; chunks: Promise<CityMesh[]> } {
  const wait = <T>() => { let ok!: (v: T | Promise<T>) => void, no!: (e: Error) => void; const p = new Promise<T>((a, b) => { ok = a; no = b; }); p.catch(() => {}); return { p, ok, no }; }, rings = wait<number[][]>(), site = wait<PackedSite & { ids: Uint16Array; head: Head }>(), rays = wait<PackedRays>(), top = wait<PackedTop>(), near = wait<unknown>(), chunks = wait<CityMesh[]>(), tall = wait<Uint8Array<ArrayBuffer>[]>(), { x, z } = whereabouts(), file = (name: string): string => new URL(readyPath(half, name), document.baseURI).href;
  const w = hire(withDevice(workerOf('/workers/raise.js', half)), { type: 'module' }), fail = (e: Error): void => { w.terminate(); for (const q of [rings, site, rays, top, near, chunks, tall]) q.no(e); };
  w.onmessage = ({ data: m }: MessageEvent<FromReady>) => { if (m.error) fail(new Error(m.error)); else if (m.rings) rings.ok(m.rings); else if (m.near) near.ok(lineFree('people').then(() => askInTurn(m.near!.map(file)))); else if (m.chunks) chunks.ok(m.chunks); else if (m.rays) rays.ok(m.rays); else if (m.top) top.ok(m.top); else if (m.tall) { tall.ok(m.tall); w.terminate(); } else if (m.site) { m.site.over!.packed = tall.p; site.ok(shelve(m.site, m.head!, k, opener)); } };
  w.onerror = (e) => fail(new Error(`the city could not be opened: ${e.message}`)); w.postMessage({ page: document.baseURI, base: file('base.bin'), from: [x, z] });
  const sorted = rays.p.then((r) => sortPrims(r.prims, adopt([], r.mats))); sorted.catch(() => {}); return { rings: rings.p, site: site.p, rays: sorted, top: top.p, near: near.p, chunks: chunks.p };
}
/** Tells its materials apart, and puts whatever lies in a file of its own on the shelf, in the order in which tools/ready.ts writes them. */
function shelve(s: PackedSite, head: Head, k: number, opener: Opener): PackedSite & { ids: Uint16Array; head: Head } {
  const ids = adopt([...s.marks.map((m) => m.far), ...[...s.tops, ...s.leds, ...s.names].flatMap((q) => q.lods)], s.mats), on = <T = PackedGeo>(name: string, l: PackedGeo[], from = 0): T[] => l.map((g, j) => opener.shelf(g, k, name, from + j) as T); /* (whoever draws them, Objects.addModel, takes either) */ for (const m of s.marks) for (const q of m.statues?.list ?? []) q.mat = ids[q.mat]!;
  s.marks.forEach((m, i) => { const name = `marks/${i}.bin`; let n = 1; m.near = on<Shelf>(name, [m.geo])[0]!; for (const q of m.pieces) { q.lods = on(name, q.lods, n); n += q.lods.length; } }); s.express.parts.forEach((q, i) => { const [near, afar] = q.lods as [PackedGeo, PackedGeo]; q.lods = [...on(`bridges/${i}.bin`, [near]), ...(afar.n ? on('bridges/far.bin', [afar], i) : [])]; }); s.tiles.forEach((q, i) => { q.lods = on(`below/${i}.bin`, q.lods); });
  opener.know(k, head, ids); return Object.assign(s, { ids, head });
}
/** One part of it. `rays` comes first (on phones after `site`), `top` a little later. Should a worker fail, the page runs the same file itself, or, for a part of a larger map, has another worker do all of it. */
function raise(half: Half, all: boolean): { site: Promise<PackedSite & { ids: Uint16Array }>; rays: Promise<Bvh>; top: Promise<PackedTop>; rings: Promise<number[][]> } {
  const SHARES = LEAN ? 0 : half.valley ? 1 : 2; // (the valley has few landmarks)
  const wait = <T>() => { let ok!: (v: T) => void, no!: (e: Error) => void; const p = new Promise<T>((a, b) => { ok = a; no = b; }); p.catch(() => {}); return { p, ok, no }; }; // (whoever waits for it hears it)
  const site = wait<PackedSite>(), rings = wait<number[][]>(), top = wait<PackedTop>(), rays = wait<PackedRays>(), shares = wait<PackedShare[]>(), laid = wait<LaidGround | null>(), file = workerOf('/workers/site.js', half), hired: Worker[] = [], had: PackedShare[] = []; let alone = false;
  const hear = (m: FromSite): void => { if (m.rings) rings.ok(m.rings); else if (m.rays) rays.ok(m.rays); else if (m.site) { site.ok(m.site); if (alone || !SHARES) { shares.ok([]); laid.ok(null); } } else if (m.top) top.ok(m.top); else if (m.share && had.push(m.share) === SHARES) shares.ok(had); else if (m.laid) laid.ok(m.laid); };
  const fail = (e: Error): void => { if (alone) return; alone = true; for (const w of hired) w.terminate(); if (half.part) { console.warn('built once more, by a single worker:', e); again(); return; } console.warn('the city is built on the main thread:', e); void (import(file) as Promise<{ build(all: boolean, tell: typeof hear, lean: boolean): Promise<void> }>).then((m) => m.build(all, hear, LEAN)).catch((err: Error) => { for (const q of [rings, site, top, rays, shares, laid]) q.no(err); }); };
  /** This part of the map by itself is another sheet than that of the page, which therefore cannot build it. */
  const again = (): void => { const w = hire(withDevice(file), { type: 'module' }), no = (err: Error): void => { w.terminate(); for (const q of [rings, site, top, rays, shares, laid]) q.no(err); }; w.onmessage = ({ data }: MessageEvent<FromSite & { error?: string }>) => { if (data.error) return no(new Error(data.error)); hear(data); if (data.top) w.terminate(); }; w.onerror = (err) => no(new Error(`site worker: ${err.message}`)); w.postMessage({ page: document.baseURI, all, lean: LEAN, shares: [] } satisfies Order); };
  const start = (order: Order, transfer: Transferable[]): void => { const w = hire(withDevice(file), { type: 'module' }); hired.push(w); w.onmessage = ({ data }: MessageEvent<FromSite & { error?: string }>) => { if (alone) return; if (data.error) { fail(new Error(data.error)); return; } hear(data); if (data.top || data.laid || (data.share && !data.share.lays)) w.terminate(); }; w.onerror = (e) => fail(new Error(`site worker: ${e.message}`)); w.postMessage(order, transfer); };
  const page = document.baseURI, ways = Array.from({ length: SHARES }, () => new MessageChannel()); start({ page, all, lean: LEAN, shares: ways.map((c) => c.port1) }, ways.map((c) => c.port1)); ways.forEach(({ port2 }, k) => start({ page, k, of: SHARES, port: port2 }, [port2]));
  const lods = (l: { lods: PackedGeo[] }[]) => l.flatMap((q) => q.lods), name = (marks: PackedLandmark[], more: PackedGeo[], mats: readonly Mat[]): Uint16Array => { const ids = adopt([...marks.flatMap((m) => [m.geo, m.far, ...lods(m.pieces)]), ...more], mats); for (const m of marks) for (const q of m.statues?.list ?? []) q.mat = ids[q.mat]!; return ids; };
  const sorted = rays.p.then((r) => sortPrims(r.prims, adopt([], r.mats))); sorted.catch(() => {});
  return { rings: rings.p, top: top.p, rays: sorted, site: Promise.all([site.p, shares.p, laid.p]).then(([s, others, ground]) => {
    if (ground) Object.assign(s.ground, ground);
    const ids = name(s.marks, [...lods(s.tops), ...lods(s.express.parts), ...lods(s.tiles), ...lods(s.leds), ...lods(s.names)], s.mats); for (const o of others) name(o.marks.map((m) => m[1]), [], o.mats);
    if (others.length) s.marks = others.flatMap((o) => o.marks).sort((a, b) => a[0] - b[0]).map((m) => m[1]); [...s.failed, ...others.flatMap((o) => o.failed)].forEach((f) => console.warn('left out:', f)); return Object.assign(s, { ids }); }) };
}

/** How far every spot of a part of the map is from a kerb and from a wall, worked out in the background. */
export const measureEdges = (kerbs: EdgeRings, walls: EdgeRings, half: Half): Promise<Uint16Array> => run<Uint16Array>('edges', [kerbs, walls], [], undefined, half).catch((err: unknown) => { if (half.part) throw err; console.warn('distances to kerbs are worked out on the main thread:', err); return edgeMap(kerbs, walls); });

/** The city sorted for ray tracing, in the background. `ids`: what the materials are called here. */
function sortPrims(prims: Float32Array<ArrayBuffer>, ids: Uint16Array): Promise<Bvh> {
  const spare = LEAN ? new Blob([prims]) : null, f = spare ? prims : prims.slice(); // (phones keep the second copy, for the case that the worker fails, outside the page's memory)
  return run<Bvh>('bvh', { f, ids }, [f.buffer]).then((b) => { if (!spare) spent(prims); return b; }).catch(async (err: unknown) => { console.warn('the city is sorted on the main thread:', err); return buildBvh(primsOf(spare ? new Float32Array(await spare.arrayBuffer()) : prims, ids)); });
}

/**
 * Lanes, footpaths and shores, laid out in the background. The worker starts on what the map alone tells it; `city` hands over
 * what it needs to know besides, outlines nobody walks through and the height field. Null if that fails: then the main thread does it.
 * Of a finished build the lanes and footpaths only have to be opened, and a second worker sees to the shores.
 */
export function surveyMap(seed: number, streets: Promise<StreetsFile>): { city(solid: readonly number[][], heights: Float32Array, lake: StreetsFile['lake']): void; done: Promise<{ sim: PackedSim | null; lake: Survey | null } | null> } {
  const { port1, port2 } = new MessageChannel(), failed = (what: string) => (err: unknown): null => { console.warn(`${what} on the main thread:`, err); return null; }, two = WAYS ? new MessageChannel() : null;
  const done = two ? Promise.all([lineFree('stands').then(() => run<PackedSim>('ways', { port: port2, url: new URL(WAYS!, document.baseURI).href }, [port2])).catch(failed('lanes and footpaths are laid out')), run<Survey>('shores', { port: two.port2 }, [two.port2]).catch(failed('the shores are surveyed'))]).then(([sim, lake]) => ({ sim, lake })) : run<PackedMap>('map', { port: port2, seed }, [port2]).catch(failed('lanes and footpaths are laid out'));
  if (two) streets.then((s) => port1.postMessage(s.road)).catch(() => {});
  return { done, city(solid, heights, lake) { const at = new Uint32Array(solid.length + 1); let n = 0; solid.forEach((r, i) => { n += r.length; at[i + 1] = n; }); const pts = new Float64Array(n); solid.forEach((r, i) => pts.set(r, at[i]!)); const h = heights.slice(); if (two) { two.port1.postMessage({ lake, heights: h }, [h.buffer]); port1.postMessage({ at, pts }, [at.buffer, pts.buffer]); } else port1.postMessage({ at, pts, heights: h }, [at.buffer, pts.buffer, h.buffer]); } };
}

/** Shop signs, and their artwork, on its way into a texture: null when a page of it is missing, or while it has not been baked. */
export async function hangSigns(clear: Promise<number[][]>, pack: Promise<Packer>, opener: Opener | null): Promise<Signs | null> {
  const none = (err: unknown): null => { console.warn('shop signs were left out:', err); return null; };
  let art: Promise<Texture | null> | undefined; if (SIGNS && opener) return signsReady(pack, opener).catch(none);
  try {
    const s = await run<PackedSigns>('signs', await clear, [], (pages: string[]) => { art = lateOnes.texture(pack, { name: 'signs', paths: pages.map((q) => (q.startsWith('/') ? q : `/textures/${q}`)), wrap: true, aniso: 16 }).catch(none); }); seenFrom('signs', s.near); if (LEAN) { known(s); stow(s.tiles); } return { ...s, art: art!, cards: null };
  } catch (err) { void art?.then((t) => t?.destroy()); return none(err); }
}
/** The signs of the map: shapes, perhaps on the shelf, what the shop fronts need of them, and the pictures on them. */
export interface Signs { tiles: { x: number; z: number; lods: (PackedGeo | Shelf)[] }[]; glazing: Glazing; cuts: CutList | null; mats: readonly Mat[]; art: Promise<Texture | null>; /** where these lie in cards */ cards: Cards | null; /** when those around the visitor have been fetched */ arrived?: Promise<void> }
/** Where the build has hung them up, their shapes and pictures come when somebody is near. */
async function signsReady(pack: Promise<Packer>, opener: Opener): Promise<Signs> {
  const [h, p] = await Promise.all([lineFree('stands').then(() => opener.signs()), pack]), files = inFiles(h.tiles), cards = new Cards(p, { ...h, big: (k) => at(`/${SIGNS}${cardFile(k)}`), small: (k) => `/${SIGNS}${smallFile(k)}` }); opener.know(OF_SIGNS, h, adopt([], h.mats));
  const tiles = h.tiles.map((t, i) => ({ x: t.x, z: t.z, lods: t.lods.map((q, l) => opener.shelf(q, OF_SIGNS, ...files[i]![l]!)) })); const arrived = Promise.all([lineFree('people').then(() => askInTurn(signsAround(h.tiles, whereabouts()).map((f) => new URL(SIGNS + f, document.baseURI).href))), cards.ahead()]).then(() => {}); return { arrived, tiles, glazing: h.glazing, cuts: h.cuts, mats: h.mats, art: Promise.resolve(cards.texture), cards };
}
const known = (s: { tiles: { lods: unknown[] }[]; mats: readonly Mat[] }): void => { adopt(s.tiles.flatMap((t) => t.lods as PackedGeo[]), s.mats); };
/** (Phones have done it already.) */ export const adoptSigns = (s: Signs): void => { if (!LEAN && !s.cards) known(s); };

type VehicleBatch = { models: PackedVehicle[]; failed: string[]; mats: readonly Mat[] };
/** The whole fleet: opened where it lies ready, or split over three workers because the models are detailed. */
export const buildFleet = async (opener: Opener | null): Promise<VehicleBatch[]> => {
  if (FLEET && opener) { await lineFree('stands'); const { mats, models } = await opener.fleet(); opener.know(OF_FLEET, { mats }, adopt([], mats)); return [{ mats, failed: [], models: models.map((m, i) => (m.fine ? Object.assign(m, { near: opener.shelf(m.lods[0]!, OF_FLEET, `fine/${i}.bin`, 0) }) : m)) }]; }
  const n = 3, share: ModelId[][] = Array.from({ length: n }, () => []); [...VEHICLE_IDS, ...BIKE_IDS].forEach((id, i) => share[i % n]!.push(id)); return Promise.all(share.map((ids) => run<VehicleBatch>('vehicles', ids))); };
/** In the order the simulation numbers them, then the bikes without a rider. A model that failed is replaced by the sedan. */
export function adoptFleet(batches: VehicleBatch[]): PackedVehicle[] {
  const by = new Map<string, PackedVehicle>(); for (const b of batches) { adopt(b.models.flatMap((m) => m.lods), b.mats); b.failed.forEach((f) => console.warn('vehicle was left out:', f)); for (const m of b.models) by.set(m.id, m); }
  const any = by.get('sedan') ?? [...by.values()][0]; if (!any) throw new Error('no vehicle could be built'); return [...VEHICLE_IDS, ...BIKE_IDS].map((id) => by.get(id) ?? ((BIKE_IDS as readonly string[]).includes(id) ? by.get('cyclist') : undefined) ?? any);
}
/** The finest shape of one vehicle (finest.ts), any time while the city runs: all its materials have been there from the start. */
export const buildFinest = async (id: ModelId): Promise<PackedGeo> => { const { geo, mats } = await run<{ geo: PackedGeo; mats: readonly Mat[] }>('finest', id); adopt([geo], mats); return geo; };

/** Works out what becomes of vehicles that are hit. This worker stays, because it keeps the whole bodies, until nothing has happened for a while. */
export class Bodyshop {
  private w: Worker | null = null; private ids: Uint16Array = new Uint16Array(0); private readonly wait: { ok(v: Dented): void; no(e: Error): void }[] = []; private idle: ReturnType<typeof setTimeout> | undefined;
  ask(d: Dent): Promise<Dented> {
    clearTimeout(this.idle); const w = (this.w ??= this.hire()); return new Promise<Dented>((ok, no) => { this.wait.push({ ok, no }); w.postMessage({ job: 'damage', arg: d, page: document.baseURI }); });
  }
  private hire(): Worker {
    const w = hire(withDevice(at('/workers/build.js')), { type: 'module' }); // (answers come in the order of the questions)
    w.onmessage = (e: MessageEvent<{ value?: Dented; error?: string }>) => { const q = this.wait.shift(), v = e.data.value; if (!this.wait.length) this.idle = setTimeout(() => this.close(), 180_000); if (!v) { q?.no(new Error(e.data.error)); return; } if (v.mats) this.ids = adopt([], v.mats); for (const g of [...v.lods, ...v.pieces.map((p) => p.geo)]) renumber(g.buf, this.ids); q?.ok(v); };
    w.onerror = (e) => this.close(e.message); return w;
  }
  /** Whoever still waits is told so: the answers of the next worker are for others. */
  close(why = 'closed'): void { clearTimeout(this.idle); this.w?.terminate(); this.w = null; for (const q of this.wait.splice(0)) q.no(new Error(`damage worker: ${why}`)); }
}
