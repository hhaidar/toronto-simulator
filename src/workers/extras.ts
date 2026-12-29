/** Builds, beside the main thread, what world/extras.ts puts in place: the wires over the streets with the models that go with them and the columns under overhangs, and in a second worker the gardens. */
import { fetchLand } from '../shared/joined-land.ts';
import '../shared/awake.ts';
import type { Geo } from '../core/geo.ts';
import { materialTable, type Mat } from '../core/materials.ts';
import { EXTRA_SPECS } from '../models/props/extras.ts';
import { toModel } from '../models/props/kit.ts';
import type { PropLight, PropModel } from '../models/props/types.ts';
import { TUB, TUBS } from '../models/landmarks/front-street.ts';
import { at, pageIs } from '../shared/at.ts';
import { type LandFile, setLand } from '../shared/rise.ts';
import { WINTER } from '../shared/bentway-ground.ts';
import { DOWNTOWN, LAND_FINE } from '../shared/sheets.ts';
import { fetchLines } from '../shared/lines.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { clearThings } from '../shared/own-ground.ts';
import type { Tied } from '../shared/joined.ts';
import { lampsKey, type ExtrasFile } from '../world/extras-types.ts';
import { buffersOf, packGeo, type PackedGeo } from '../world/pack.ts';
import { layGrime } from '../world/grime-places.ts';
import { buildHomes } from '../world/homes-parts.ts';
import { fetchHomes } from '../world/homes.ts';
import type { Shelf } from '../world/shelf.ts';
import { buildSupports } from '../world/supports.ts';
import { buildWires, type Hold, type Strands } from '../world/wires.ts';

export type PackedExtra = Omit<PropModel, 'lods'> & { lods: PackedGeo[] };
/** `lods`: on phones the page puts them on the shelf. */
export interface PackedTile { x: number; z: number; lods: (PackedGeo | Shelf)[] }
/** Known as soon as the files are read: what is where, and the lamps of the models by their names. The page goes on with it while the models are built. */
export interface EarlyExtras { file: ExtrasFile; lamps: [string, PropLight[]][] }
export interface PackedModels { models: PackedExtra[]; /** things that belong to one place: columns, or the small things before houses */ tiles: PackedTile[]; mats: readonly Mat[]; failed: string[] }
export interface PackedThings extends PackedModels { holds: Hold[]; strands: Strands; /** dirt, see world/grime-marks.ts */ grime: Float32Array<ArrayBuffer> }
export type ExtrasPart = 'things' | 'gardens';

/** Packed one after the other: as they are built, the gardens alone would take a quarter of a gigabyte. */
function pack(names: Iterable<string>, tiles: Iterable<{ x: number; z: number; lods: Geo[] }>): PackedModels {
  const out: PackedModels = { models: [], tiles: [], mats: materialTable(), failed: [] };
  for (const id of new Set(names)) { const s = EXTRA_SPECS[id]; if (!s) { out.failed.push(`${id}: no such model`); continue; } try { const m = toModel(id, s); out.models.push({ ...m, lods: m.lods.map(packGeo) }); } catch (err) { out.failed.push(`${id}: ${String(err)}`); } }
  for (const t of tiles) out.tiles.push({ x: t.x, z: t.z, lods: t.lods.map(packGeo) }); return out;
}

async function things(land: string): Promise<PackedThings> {
  const [file, streets, high] = await Promise.all([fetchLines<ExtrasFile>('/data/extras.json'), fetchLines<StreetsFile>('/data/streets.json'), LAND_FINE ? fetchLand(land).catch(() => null) : null]); setLand(high); // (dirt and tubs on the terraces of a park, see shared/canoe-ground.ts)
  if (file.lamps !== ((streets as Tied).lampKeys ?? lampsKey(streets.lamps))) throw new Error('extras.json was made for other street lamps, run: bun tools/data/extras.ts');
  clearThings(file);
  // every tub gets its filling of cut spruce
  file.winter.tub_winter = TUBS.map(([x, z]) => [x, TUB.soil, z, x * 7.3, 1]); file.winter.tub_winter_square = streets.furniture.filter((f) => f[0] === 'planter').map(([, x, z, yaw]) => [x, CURB_H + landAt(x, z) + 0.51, z, yaw + (Math.floor(Math.abs(x * 7 + z * 3)) % 4) * (Math.PI / 2), 1]);
  if (DOWNTOWN) for (const [id, x, y, z, yaw] of WINTER) (file.winter[id] ??= []).push([x, y, z, yaw, 1]); // the hut beside the skate trail
  scope.postMessage({ early: { file, lamps: Object.entries(EXTRA_SPECS).flatMap(([id, s]) => (s.lights ? [[id, s.lights]] : [])) } });
  const { holds, strands } = buildWires(file, streets.lamps), names = [...holds.map((h) => h[0]), ...Object.keys(file.things), ...Object.keys(file.winter), ...[...file.wooden.map((w) => w[1]), ...file.poles.map((p) => p[3])].map((v) => `wooden_${v}`), ...(file.things.cart?.length || file.things.cart_black?.length ? ['cart_tub', 'cart_lid', 'wrapper'] : [])];
  return { ...pack(names, buildSupports(streets)), holds, strands, grime: layGrime(file, streets).pack() };
}

/** Steps, porches and fences of houses, and their small things in tiles. */
async function gardens(): Promise<PackedModels> { const homes = await fetchHomes(); return homes ? pack([...Object.keys(homes.models), ...(homes.fences.length ? ['fence_iron', 'fence_picket'] : [])], buildHomes(homes)) : pack([], []); }

const scope = self as unknown as { onmessage: (e: MessageEvent<{ page: string; part: ExtrasPart; land: string }>) => void; postMessage(m: { early: EarlyExtras } | { value: PackedModels } | { error: string }, t?: Transferable[]): void };
scope.onmessage = async (e) => {
  pageIs(e.data.page); try { const value: PackedModels & Partial<PackedThings> = await (e.data.part === 'gardens' ? gardens() : things(e.data.land)); scope.postMessage({ value }, [...(value.strands ? [value.strands.data] : []), ...(value.grime ? [value.grime.buffer] : []), ...[...value.models, ...value.tiles].flatMap((m) => (m.lods as PackedGeo[]).flatMap(buffersOf))]); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); }
};
