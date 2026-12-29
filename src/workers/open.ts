/**
 * Opens the city piece by piece while the visitor walks (world/ready.ts): fetches a square of the ground or a landmark, unpacks it, and hands it over the way the graphics chip wants it. These workers stay for as long
 * as the page does, so that the page itself never has anything to work out when something new comes into sight.
 */
import '../shared/awake.ts';
import { Opened } from '../shared/dense.ts';
import { buildBvh, PrimList, primsOf, type Bvh } from '../render/bvh.ts';
import type { PackedGeo } from '../world/pack.ts';
import { buffersOf } from '../world/pack.ts';
import { fetchReady } from '../world/ready-fetch.ts';
import { type Laid, openLaid, openPrims } from '../world/ready-ground.ts';
import { openNear } from '../world/ready-rings.ts';
import { openShape } from '../world/ready-shapes.ts';

/** A square of the ground, ready to be drawn. */
export interface Square { laid: ReturnType<typeof openLaid>; /** how far it is to kerbs and walls: ready-rings.ts */ edges: Uint16Array<ArrayBuffer>; /** what rays can hit there beside houses and landmarks */ rays: Bvh | null }
export type Far = { laid: ReturnType<typeof openLaid>; ranges: number[]; w: number; h: number; land: Uint8Array<ArrayBuffer> };
/** What the materials in the files of one part are called on this page, and which of them have fine numbers beside their corners. */
export interface Names { half: number; ids: Uint16Array; sharp: Uint8Array }
export type Wish = { names: Names } | { n: number; url: string; half: number; what: 'square' | 'far'; dx: number; dz: number } | { n: number; url: string; half: number; what: 'shape'; k: number };

const names = new Map<number, Names>(), waits = new Map<number, ((n: Names) => void)[]>();
const known = (half: number): Promise<Names> => { const n = names.get(half); return n ? Promise.resolve(n) : new Promise((ok) => { const l = waits.get(half); if (l) l.push(ok); else waits.set(half, [ok]); }); };
/** Several shapes lie in one file and are asked for one after the other: the last few files stay open. */
const open = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
function fileOf(url: string): Promise<Uint8Array<ArrayBuffer>> { let f = open.get(url); if (f) open.delete(url); else { f = fetchReady(url); f.catch(() => open.delete(url)); } open.set(url, f); if (open.size > 6) open.delete(open.keys().next().value!); return f; }

async function square(url: string, half: number, dx: number, dz: number): Promise<{ value: Square; own: Transferable[] }> {
  const [b, { ids }] = await Promise.all([fetchReady(url), known(half)]), o = new Opened(b), laid = openLaid(o.next(), dx, dz), edges = openNear(o.next()), list = new PrimList();
  openPrims(o.next(), (n) => { list.f = new Float32Array(n * 12); list.u = new Uint32Array(list.f.buffer); list.n = n; return { f: list.f, u: list.u, from: 0 }; }); if (dx || dz) for (let i = 0; i < list.f.length; i += 12) { list.f[i] = list.f[i]! + dx; list.f[i + 2] = list.f[i + 2]! + dz; }
  const rays = list.n ? buildBvh(primsOf(list.f as Float32Array<ArrayBuffer>, ids)) : null; return { value: { laid, edges, rays }, own: [laid.v.buffer, laid.idx.buffer, laid.marks, edges.buffer, ...(rays ? [rays.nodes, rays.prims] : [])] };
}
async function far(url: string, dx: number, dz: number): Promise<{ value: Far; own: Transferable[] }> { const o = new Opened(await fetchReady(url)), { ranges, w, h } = o.note<Pick<Far, 'ranges' | 'w' | 'h'>>(), laid = openLaid(o.next(), dx, dz), land = o.next().slice(); return { value: { laid, ranges, w, h, land }, own: [laid.v.buffer, laid.idx.buffer, laid.marks, land.buffer] }; }
async function shape(url: string, half: number, k: number): Promise<{ value: PackedGeo; own: Transferable[] }> { const [b, { ids, sharp }] = await Promise.all([fileOf(url), known(half)]), o = new Opened(b); for (let i = 0; i < k; i++) o.next(); const value = openShape(new Opened(o.next()), sharp, ids); return { value, own: buffersOf(value) }; }

const scope = self as unknown as { onmessage: (e: MessageEvent<Wish>) => void; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = async ({ data: q }) => {
  if ('names' in q) { const { half } = q.names; names.set(half, q.names); for (const ok of waits.get(half) ?? []) ok(q.names); waits.delete(half); return; }
  try { const { value, own } = await (q.what === 'shape' ? shape(q.url, q.half, q.k) : q.what === 'square' ? square(q.url, q.half, q.dx, q.dz) : far(q.url, q.dx, q.dz)); scope.postMessage({ n: q.n, value }, [...new Set(own)]); } catch (err) { scope.postMessage({ n: q.n, error: String((err as Error)?.stack ?? err) }); }
};
export type { Laid };
