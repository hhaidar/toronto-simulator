/**
 * The city out of what tools/build.ts has made ready (world/ready.ts), one worker for each part of the map: it opens what is known of the part, raises the houses, which are too many to be sent, and tells the page the
 * same as workers/site.ts does, which has everything still to do. No landmark is built here: their near shapes and the ground come in files of their own (workers/open.ts), as the visitor needs them.
 */
import { standLevel } from '../shared/level.ts';
import '../shared/awake.ts';
import { ask } from '../shared/ask.ts';
import { at, pageIs } from '../shared/at.ts';
import type { BuildingRec, BuildingsFile } from '../shared/city-types.ts';
import { Opened, sheet, unbanded } from '../shared/dense.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { fetchLand } from '../shared/joined-land.ts';
import { fetchLines } from '../shared/lines.ts';
import { cutToLand, LAND_PATH, setLand } from '../shared/rise.ts';
import { PART, WHOLE } from '../shared/sheets.ts';
import { PrimList } from '../render/bvh.ts';
import { buildCity, type CityMesh, HF_H, HF_TEXEL, HF_W } from '../world/city.ts';
import { horizonBuildings, type HorizonFile } from '../world/horizon.ts';
import { overview } from '../world/overview.ts';
import { buffersOf } from '../world/pack.ts';
import { type Facts, type Head, RISE } from '../world/ready.ts';
import { openFacts } from '../world/ready-facts.ts';
import { openLaid, openLines, TILE } from '../world/ready-ground.ts';
import { rayKinds, shapePrims } from '../world/ready-prims.ts';
import { isFine } from '../world/ready-shapes.ts';
import { roofItems } from '../world/rooftops.ts';
import { shifted } from '../world/shifted.ts';
import { packTall } from '../world/tall.ts';
import { buildTrim } from '../world/trim-boxes.ts';
import { fetchReady } from '../world/ready-fetch.ts';
import { AFAR } from '../shared/halves.ts';
import type { PackedRays, PackedSite, PackedTop } from './site.ts';

type Told = { rings: number[][] } | { site: PackedSite; head: Head } | { top: PackedTop } | { rays: PackedRays } | { /** the walls and roofs, cut to the land */ chunks: CityMesh[] }; type Tell = (m: Told, t: Transferable[]) => void;
/** What walls may be off the land they stand on, metres, as in site.ts. */
const WALLS = 0.008;
/** The houses beyond the edge belong to the last part, and are written down in the metres of the whole map. */
const HORIZON = PART === WHOLE?.parts!.at(-1), here = (b: BuildingRec): BuildingRec => ({ ...b, outer: b.outer.map((v, i) => v - (i & 1 ? PART!.dz : PART!.dx)) });
const horizon = async (): Promise<BuildingRec[]> => { if (!HORIZON) return []; const r = await ask(at('/data/horizon.json', WHOLE!.folder)).catch(() => null); return r?.ok ? horizonBuildings((await r.json()) as HorizonFile).map(here) : []; };

/** Metres around the visitor within which the ground, near shapes of landmarks and bridges, and those from afar are wanted for the first picture, as GroundSquares.arrive and Objects.stock want them. */
const GROUND = 420, NEAR = 640;
/** What lies around the visitor, nearest first: the page has it fetched while the houses are still being raised. */
function around({ cols, squares }: Head, s: Facts['site'], [x, z]: readonly [x: number, z: number]): string[] {
  const l: [string, number][] = [], plans = new Map(s.plans.map((p) => [p.id, p])), off = (v: number, a: number): number => Math.max(a - v, v - a - TILE, 0); squares.forEach((n, i) => { const d = Math.hypot(off(x, WORLD.minX + (i % cols) * TILE), off(z, WORLD.minZ + Math.floor(i / cols) * TILE)); if (n && d < GROUND) l.push([`ground/${i}.bin`, d]); });
  s.marks.forEach((m, i) => { const p = plans.get(m.id)!, d = Math.hypot(p.x - x, p.z - z) - m.far.r / 2; if (d < NEAR) l.push([`marks/${i}.bin`, d]); }); let far = Infinity; s.express.parts.forEach((q, i) => { const d = Math.hypot(q.x - x, q.z - z) - q.lods[0]!.r / 2; if (d < NEAR) l.push([`bridges/${i}.bin`, d]); far = Math.min(far, d); }); if (far < AFAR) l.push(['bridges/far.bin', far]);
  return l.sort((a, b) => a[1] - b[1]).map(([n]) => n);
}

export async function raise(to: (m: Told | { /** names of files */ near: string[] } | { /** how high everything is, square by square (world/tall.ts) */ tall: Uint8Array<ArrayBuffer>[] }, t: Transferable[]) => void, base: string, from: readonly [x: number, z: number]): Promise<void> {
  const tell: Tell = PART!.dx || PART!.dz ? (m, t) => to(shifted(m, PART!.dx, PART!.dz), t) : to;
  const mapP = fetchLines<BuildingsFile>('/data/buildings.json'), farP = horizon(), landP = fetchLand(LAND_PATH).catch(() => null); mapP.catch(() => {}); farP.catch(() => {});
  const file = new Opened(await fetchReady(base)), head = file.note<Head>(), { mats } = head, facts = openFacts<Facts>(file.next(), Uint8Array.from(mats, (m) => (isFine(m) ? 1 : 0))), { site: s } = facts; tell({ rings: facts.rings }, []); to({ near: around(head, s, [from[0] - PART!.dx, from[1] - PART!.dz]) }, []);
  const lines = openLines(file.next()), beds = openLaid(file.next()).marks, height = sheet(file.next(), HF_W, RISE), kinds = unbanded(file.next(), HF_W), prims = new PrimList(), ray = rayKinds(mats, head.screen, head.open), buildings = await mapP, gone = new Set(facts.gone); setLand(await landP); standLevel(buildings.buildings); // (as readying in world/streets-ready.ts does it on the page)
  const city = buildCity(buildings, prims, { height, skip: (_, i) => gone.has(i), extra: s.marks.flatMap((m) => m.buildings ?? []), far: await farP }), plans = new Map(s.plans.map((p) => [p.id, p]));
  for (const m of s.marks) { const { x, z, yaw } = plans.get(m.id)!; shapePrims(m.far, x, z, yaw, ray, prims, m.aloft ? null : height); } for (const t of s.tops) if (t.away === undefined) shapePrims(t.lods.at(-1)!, t.x, t.z, 0, ray, prims, t.roof ? height : null);
  { const f = prims.f.slice(0, prims.n * 12); prims.f = new Float32Array(0); prims.u = new Uint32Array(0); tell({ rays: { prims: f, mats } }, [f.buffer]); }
  { const known = new Map<string, NonNullable<(typeof s.kinds)[number]['street']>>(); for (const k of s.kinds) if (k.street) { const key = k.street.join(), had = known.get(key); if (had) (k as { street?: unknown }).street = had; else known.set(key, k.street); } } // (whoever looks for the houses opposite does so once for each street, not for each text that names it)
  const { buildings: list, shops: _s, lobbies, height: _h, chunks, ...walls } = city, none = { at: new Uint32Array(1), pts: new Float32Array(0), inside: new Uint8Array(0) };
  const site: PackedSite = {
    ...s, ground: { ...facts.ground, ...lines, kinds, marks: beds, markCount: beds.byteLength / 48, firm: [], tiles: [], vertices: new Float32Array(0), indices: new Uint32Array(0) } as PackedSite['ground'], height: new Float32Array(0), city: { ...walls, chunks: [], lobbies: lobbies.map(({ b: _b, ...l }) => l) }, over: overview(height, kinds, from), edges: [none, none], mats,
  };
  const shapes = [...s.marks.map((m) => m.far), ...[...s.tops, ...s.leds, ...s.names].flatMap((q) => q.lods)], arrays: ArrayBufferView[] = [lines.segCells, lines.segIdx, kinds, site.height, ...(site.over ? [site.over.kinds, site.over.far.height, ...site.over.tall.open.map((q) => q[1])] : [])];
  tell({ site, head }, [...new Set([...shapes.flatMap(buffersOf), ...arrays.map((a) => a.buffer as ArrayBuffer), lines.segs, beds, walls.bldg, walls.walls])]);
  // the page has enough to do with that until the walls follow the land
  for (const c of chunks) if (!c.far) { const q = cutToLand(c.positions, 4, c.indices, WALLS); c.positions = q.v as typeof c.positions; c.indices = q.idx as typeof c.indices; }
  tell({ chunks }, chunks.flatMap((c) => [c.positions.buffer as ArrayBuffer, c.indices.buffer as ArrayBuffer]));
  const heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; }, spot = (x: number, z: number): string => `${Math.round(x * 16)},${Math.round(z * 16)}`, under = new Set<string>(); for (let i = 0; i < facts.under.length; i += 2) under.add(spot(facts.under[i]!, facts.under[i + 1]!));
  const trim = buildTrim(list, heightAt, (x, z) => x > WORLD.minX - 100 && x < WORLD.maxX + 100 && z > WORLD.minZ - 100 && z < WORLD.maxZ + 100); tell({ top: { roof: roofItems(list, (x, z) => (under.size && under.has(spot(x, z)) ? 1e3 : heightAt(x, z))), trim, track: facts.track, paint: facts.paint } }, [trim.boxes.data, trim.balconies.data]);
  { const tall = await packTall(height); to({ tall }, tall.map((b) => b.buffer)); }
}

const scope = self as unknown as { onmessage: (e: MessageEvent<{ page: string; base: string; from: readonly [x: number, z: number] }>) => void; postMessage(m: unknown, t?: Transferable[]): void };
if (typeof document === 'undefined') scope.onmessage = async ({ data: o }) => { pageIs(o.page); try { await raise((m, t) => scope.postMessage(m, t), o.base, o.from); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); } };
