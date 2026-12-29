/** Builds animals and plants beside the main thread. One worker, one job, see app/nature.ts. */
import '../shared/awake.ts';
import { ask } from '../shared/ask.ts';
import { ANIMALS } from '../models/animals/index.ts';
import type { Clip, SkinMesh } from '../models/animals/flesh.ts';
import { PLANTS, growPlant } from '../models/plants/species.ts';
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { at, pageIs } from '../shared/at.ts';
import { fetchSward } from '../shared/meadow.ts';
import { type RiseFile, setLand } from '../shared/rise.ts';
import { fetchLines } from '../shared/lines.ts';
import type { PlantModel } from '../world/flora.ts';
import type { FencesFile } from '../world/fences-types.ts';
import { fetchHomes } from '../world/homes.ts';
import { addYards, fetchAllYards } from '../world/yards.ts';
import { packPlants } from '../world/plant-pack.ts';
import { lookRound, type TreeBed } from '../world/planting.ts';

export interface PackedBeast { id: string; /** of the joints */ names: string[]; joints: number; coats: number; /** where a lead is hooked in, if it is led */ hook: [number, number, number] | null; clips: Clip[]; frames: Float32Array; lods: SkinMesh[] }
type Reply = { value: unknown; transfer: Transferable[] };
const json = async <T>(url: string): Promise<T> => { const r = await ask(at(url)); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json() as Promise<T>; };

export interface Ground { beds: TreeBed[]; land: RiseFile | null }
let laid: (g: Ground) => void; const ground = new Promise<Ground>((ok) => { laid = ok; });
const JOBS: Record<string, (arg: any) => Reply | Promise<Reply>> = {
  animals() {
    const value: PackedBeast[] = ANIMALS.map((make) => { const c = make(); return { id: c.id, names: c.flesh.rig.names, joints: c.joints, coats: c.coats, hook: c.hook ? [c.hook[0], c.hook[1], c.hook[2]] : null, clips: c.clips, frames: c.frames, lods: [0, 1, 2].map((l) => c.flesh.mesh(l)) }; });
    return { value, transfer: value.flatMap((b) => [b.frames.buffer, ...b.lods.flatMap((m) => [m.data, m.idx.buffer])]) as Transferable[] };
  },
  plants() {
    const value: PlantModel[] = PLANTS.map((p, i) => ({ id: p.id, far: p.far, high: p.high, wide: p.wide, big: !!p.big, meshes: [0, 1, 2, 3].map((s) => [0, 1, 2].map((l) => growPlant(i, s, l))) }));
    return { value, transfer: value.flatMap((p) => p.meshes.flat().flatMap((m) => [m.data, m.idx.buffer])) as Transferable[] };
  },
  /** What tools/ready-plants.ts does for everybody, as long as nobody has done it. Everything that needs no ground is done while the ground is still being laid; it comes with the second message. */
  async planting({ seed }: { seed: number }) {
    const [streets, buildings, fences, homes, sward] = await Promise.all([fetchLines<StreetsFile>('/data/streets.json'), fetchLines<BuildingsFile>('/data/buildings.json'), fetchLines<FencesFile>('/data/fences.json').catch(() => null), fetchHomes(), fetchSward().catch(() => null)]); for (const y of await fetchAllYards()) addYards(streets, y); const go = lookRound(streets, buildings, seed, fences, homes), { beds, land } = await ground; setLand(land); const value = [...packPlants(go(beds), sward)];
    return { value, transfer: value.map(([, b]) => b.buffer) as Transferable[] };
  },
};
const scope = self as unknown as { onmessage: (e: MessageEvent<{ job: string; arg?: unknown; page: string } | { ground: Ground }>) => void; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = async (e) => { if ('ground' in e.data) return laid(e.data.ground); try { pageIs(e.data.page); const { value, transfer } = await JOBS[e.data.job]!(e.data.arg); scope.postMessage({ value }, transfer); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); } };
