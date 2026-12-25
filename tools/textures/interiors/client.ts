/** Runs inside headless Chrome: builds a room, path traces it, posts the linear film back to the driver. */
import { Tracer, ZONE, type Shot } from './tracer.ts';
import { packed, solidify } from './solid.ts';
import { encodeSolid } from '../../../src/shared/solids.ts';
import type { LayerMeta } from './layers.ts';
import { TEX_LAYERS } from '../../../src/core/materials.ts';
import { ROOMS } from './rooms.ts';
import { EYE_Y, eyeZ, type Spot } from './scene.ts';
import type { Ride } from '../../../src/shared/rides.ts';
import { nearMin } from '../../../src/shared/rooms.ts';

export interface NamedShot extends Shot { id: string }
export interface Facts { spots: Spot[]; mirror: boolean; pulse: boolean; open: boolean; whole?: boolean; top?: number; way?: number; once?: [number, number, number?][]; rides?: Ride[] }
export interface Job { name: string; shots: NamedShot[]; budget?: number; /** draws a figure at every spot, to see whether it is clear of the furniture */ figures?: boolean }
type W = Window & { __meta: Record<string, LayerMeta>; __render: (j: Job) => Promise<string>; __refine: (name: string, size: number, spp: number) => Promise<string>; __solid: (name: string, spp: number) => Promise<string>; __ready?: boolean };
const w = window as unknown as W;
let tracer: Promise<Tracer> | undefined;
const bitmap = async (url: string) => createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

const pixels = async (url: string): Promise<Uint8ClampedArray> => { const b = await bitmap(url), c = new OffscreenCanvas(b.width, b.height).getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0); return c.getImageData(0, 0, b.width, b.height).data; };
const LIGHT = { bounces: 9, clamp: 12, ris: 10 };

/** Builds a room and loads its surfaces. */
async function build(name: string, figures = false) {
  tracer ??= Tracer.create(document.getElementById('c') as HTMLCanvasElement);
  const t = await tracer, make = ROOMS[name]; if (!make) throw new Error(`no room ${name}`);
  const t0 = performance.now(), R = make(w.__meta), t1 = performance.now(); if (figures) R.figures();
  const street = new Set<string>(TEX_LAYERS), layers = await Promise.all(R.layers.map(async (n) => { const u = street.has(n) ? `/textures/pbr/${n}_#.webp` : `/layers/${n}_#.png`; return { color: await bitmap(u.replace('#', 'c')), normal: await bitmap(u.replace('#', 'n')) }; }));
  return { t, R, t0, t1, scene: { geo: R.g, mats: R.mats, layers, atlas: R.canvas, size: [R.w, R.h, R.d] as [number, number, number], ambient: R.ambient } };
}
w.__render = async (j) => {
  const { t, R, t0, t1, scene } = await build(j.name, j.figures);
  // no x in the eye point = in front of the middle of the room
  const shots = j.shots.map((s) => (s.eye ? { ...s, eye: [s.eye[0] ?? R.w / 2, s.eye[1], s.eye[2] ?? eyeZ(R.w)] as [number, number, number] } : s));
  const films = await t.render(scene, shots, { ...LIGHT, budget: j.budget }), t2 = performance.now();
  for (const [i, film] of films.entries()) {
    const shot = shots[i]!, n = film.color.length, all = new Float32Array(n * 3 + film.extra.length); all.set(film.color); all.set(film.albedo, n); all.set(film.normal, n * 2); all.set(film.extra, n * 3);
    await fetch(`/film/${j.name}?id=${shot.id}&size=${film.size}&ev=${R.ev}&spp=${film.spp}&room=${R.w},${R.h},${R.d}&eye=${shot.eye ?? [R.w / 2, R.h / 2, R.d]}`, { method: 'POST', body: all });
  }
  await fetch(`/facts/${j.name}`, { method: 'POST', body: JSON.stringify({ spots: R.spots, mirror: R.mirror, pulse: R.pulse, open: R.open, whole: R.whole, ...(R.top ? { top: R.top } : {}), ...(R.way ? { way: R.way } : {}), ...(R.once.length ? { once: R.once } : {}), ...(R.rides.length ? { rides: R.rides } : {}) } satisfies Facts) });
  const z = [0, 0, 0]; for (let q = 0; q < R.g.idx.length; q += 3) z[Math.floor(R.g.mat[R.g.idx[q]!]! / ZONE)]!++;
  return `${j.name.padEnd(12)} ${(R.g.triangleCount / 1000).toFixed(0)}k triangles (${z.map((v) => (v / 1000).toFixed(1)).join(' room, ')} fixed)`.replace(/ room, ([\d.]+) room, /, 'k room, $1k in front, ') + `  ${R.mats.length} materials  ${R.spots.length} spots  build ${(t1 - t0).toFixed(0)} ms  trace ${((t2 - t1) / 1000).toFixed(1)} s for ${films.map((f) => f.spp).join('+')} samples`;
};
/** The finished picture of a room, twice as fine (fine.wgsl). */
w.__refine = async (name, size, spp) => {
  const { t, R, t0, t1, scene } = await build(name), old = await pixels(`/old/${name}.c.png`), near = await pixels(`/old/${name}.d.png`), W = near.length / 4 / 1152, t2 = performance.now(); if (W !== 1536) throw new Error(`depth sheet ${W} wide`);
  const r = await t.refine(scene, old, (i) => near[i * 4]! / 255, W, size, spp, { ...LIGHT, eye: [R.w / 2, EYE_Y, eyeZ(R.w)], low: nearMin(R.d, R.w) }), t3 = performance.now(); await fetch(`/sharp/${name}`, { method: 'POST', body: r.rgb as Uint8Array<ArrayBuffer> });
  return `${name.padEnd(12)} ${size} wide, ${spp} samples in ${((t3 - t0) / 1000).toFixed(1)} s (room ${((t1 - t0) / 1000).toFixed(1)}, loading ${((t2 - t1) / 1000).toFixed(1)}, light and picture ${((t3 - t2) / 1000).toFixed(1)})  exposure ${r.exposure.toFixed(4)}  moved ${(100 * r.moved).toFixed(2)} %, other light ${(100 * r.changed).toFixed(1)} %`;
};
/** The room as a mesh (solid.ts). */
w.__solid = async (name, spp) => {
  const { t, R, t0, scene } = await build(name), old = await pixels(`/old/${name}.c.png`), eye: [number, number, number] = [R.w / 2, EYE_Y, eyeZ(R.w)], r = await solidify(t, scene, old, 1536, LIGHT, { spp, whole: R.whole, open: R.open, sides: R.sides, once: R.once, staff: R.spots.filter((q) => q.staff), gauge: async (q, light) => (await t.gauge(q, light, 1536, eye, LIGHT)).k }), room = (() => { try { return packed(r); } catch (e) { throw new Error(`${(e as Error).message}: ${r.note}`); } })(), file = encodeSolid(room);
  if (r.used) await fetch(`/tiles/${name}`, { method: 'POST', body: r.tiles as Uint8Array<ArrayBuffer> }); await fetch(`/solid/${name}`, { method: 'POST', body: file as Uint8Array<ArrayBuffer> }); return `${name.padEnd(12)} ${((performance.now() - t0) / 1000).toFixed(1)} s  ${r.note} · ${room.things.length - 1} things`;
};
w.__ready = true;
