/**
 * Opens the city piece by piece while the visitor walks (world/ready.ts): fetches a square of the ground or a landmark, unpacks it, and hands it over the way the graphics chip wants it. These workers stay for as long
 * as the page does, so that the page itself never has anything to work out when something new comes into sight.
 */
import '../shared/awake.ts';
import { Opened } from '../shared/dense.ts';
import { attend } from '../shared/desk.ts';
import { buildBvh, PrimList, primsOf, type Bvh } from '../render/bvh.ts';
import type { PackedGeo } from '../world/pack.ts';
import { buffersOf } from '../world/pack.ts';
import { fetchReady } from '../world/ready-fetch.ts';
import { type Laid, openLaid, openPrims } from '../world/ready-ground.ts';
import { openNear } from '../world/ready-rings.ts';
import { bare, isFine, openShape, type Outline } from '../world/ready-shapes.ts';
import { openHung } from '../world/ready-signs.ts';
import type { Mat } from '../core/materials.ts';
import type { PackedVehicle } from './build.ts';
import { openPlants, partsOf, type PlantSquare } from '../world/plant-squares.ts';

/** A square of the ground, ready to be drawn. */
export interface Square { laid: ReturnType<typeof openLaid>; /** how far it is to kerbs and walls: ready-rings.ts */ edges: Uint16Array<ArrayBuffer>; /** what rays can hit there beside houses and landmarks */ rays: Bvh | null }
export type Far = { laid: ReturnType<typeof openLaid>; ranges: number[]; w: number; h: number; land: Uint8Array<ArrayBuffer> };
/** What the materials in the files of one part are called on this page, and which of them have fine numbers beside their corners. */
export interface Names { half: number; ids: Uint16Array; sharp: Uint8Array }
export type Told = { names: Names }; export type Wish = { url: string; half: number; what: 'square'; dx: number; dz: number } | { url: string; half: number; what: 'far'; dx: number; dz: number } | { url: string; half: number; what: 'shape'; k: number } | { url: string; what: 'plants'; x: number; z: number } | { url: string; what: 'fleet' } | { url: string; what: 'signs' };
/** All vehicles as they look from a few steps away, with the numbers that their materials have in the file. `fine`: the first of its shapes is only an outline, and lies in a file of its own. */
export interface Vehicles { mats: Mat[]; models: (PackedVehicle & { fine: boolean })[] }
type Made<T> = [value: T, own: Transferable[]];

const names = new Map<number, Names>(), waits = new Map<number, ((n: Names) => void)[]>();
const known = (half: number): Promise<Names> => { const n = names.get(half); return n ? Promise.resolve(n) : new Promise((ok) => { const l = waits.get(half); if (l) l.push(ok); else waits.set(half, [ok]); }); };
/** Several shapes lie in one file and are asked for one after the other: the last few files stay open. */
const open = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
function fileOf(url: string): Promise<Uint8Array<ArrayBuffer>> { let f = open.get(url); if (f) open.delete(url); else { f = fetchReady(url); f.catch(() => open.delete(url)); } open.set(url, f); if (open.size > 6) open.delete(open.keys().next().value!); return f; }

async function square(url: string, half: number, dx: number, dz: number): Promise<Made<Square>> {
  const [b, { ids }] = await Promise.all([fetchReady(url), known(half)]), o = new Opened(b), laid = openLaid(o.next(), dx, dz), edges = openNear(o.next()), list = new PrimList();
  openPrims(o.next(), (n) => { list.f = new Float32Array(n * 12); list.u = new Uint32Array(list.f.buffer); list.n = n; return { f: list.f, u: list.u, from: 0 }; }); if (dx || dz) for (let i = 0; i < list.f.length; i += 12) { list.f[i] = list.f[i]! + dx; list.f[i + 2] = list.f[i + 2]! + dz; }
  const rays = list.n ? buildBvh(primsOf(list.f as Float32Array<ArrayBuffer>, ids)) : null; return [{ laid, edges, rays }, [laid.v.buffer, laid.idx.buffer, laid.marks, edges.buffer, ...(rays ? [rays.nodes, rays.prims] : [])]];
}
async function far(url: string, dx: number, dz: number): Promise<Made<Far>> { const o = new Opened(await fetchReady(url)), { ranges, w, h } = o.note<Pick<Far, 'ranges' | 'w' | 'h'>>(), laid = openLaid(o.next(), dx, dz), land = o.next().slice(); return [{ laid, ranges, w, h, land }, [laid.v.buffer, laid.idx.buffer, laid.marks, land.buffer]]; }
async function shape(url: string, half: number, k: number): Promise<Made<PackedGeo>> { const [b, { ids, sharp }] = await Promise.all([fileOf(url), known(half)]), o = new Opened(b); for (let i = 0; i < k; i++) o.next(); const value = openShape(new Opened(o.next()), sharp, ids); return [value, buffersOf(value)]; }

async function plants(url: string, x: number, z: number): Promise<Made<PlantSquare>> { const q = openPlants(await fetchReady(url), x, z); return [q, partsOf(q)]; }

async function fleet(url: string): Promise<Made<Vehicles>> {
  const o = new Opened(await fetchReady(url)), { mats, models } = o.note<{ mats: Mat[]; models: { v: Omit<PackedVehicle, 'lods'>; fine: Outline | null; others: number }[] }>(), sharp = Uint8Array.from(mats, (m) => (isFine(m) ? 1 : 0));
  const value: Vehicles = { mats, models: models.map(({ v, fine, others }) => ({ ...v, fine: !!fine, lods: [...(fine ? [bare(fine)] : []), ...Array.from({ length: others }, () => openShape(new Opened(o.next()), sharp, null))] })) }; return [value, value.models.flatMap((m) => m.lods.flatMap(buffersOf))];
}
async function signs(url: string): Promise<Made<ReturnType<typeof openHung>>> { const value = openHung(new Opened(await fetchReady(url))); return [value, [value.near.buffer, value.cuts.at.buffer as ArrayBuffer, value.cuts.ranges.buffer as ArrayBuffer]]; }

const make = (q: Wish): Promise<Made<unknown>> => { switch (q.what) { case 'fleet': return fleet(q.url); case 'signs': return signs(q.url); case 'plants': return plants(q.url, q.x, q.z); case 'shape': return shape(q.url, q.half, q.k); case 'square': return square(q.url, q.half, q.dx, q.dz); case 'far': return far(q.url, q.dx, q.dz); } };
attend<Wish & { n: number }, Told>(make, ({ names: q }) => { names.set(q.half, q); for (const ok of waits.get(q.half) ?? []) ok(q); waits.delete(q.half); });
export type { Laid };
