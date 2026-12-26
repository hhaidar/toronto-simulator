/**
 * Paint, paper and cloth: everything in the streets that is a picture without a body of its own. One draw call for the paintings, names and
 * tags on the walls of the city (wgsl/print.wgsl), one for posters and stickers on poles and boxes, one for the banners (wgsl/paper.wgsl).
 * All pictures lie on one page, public/textures/art.webp, see tools/art.
 */
import * as pc from 'playcanvas';
import { storage } from '../render/gpu.ts';
import { inTurns } from '../shared/breathe.ts';
import { OWN_HOUSES } from '../shared/eateries.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { WALL_WORDS } from './city.ts';
import paperSrc from '../render/wgsl/paper.wgsl' with { type: 'text' };
import printSrc from '../render/wgsl/print.wgsl' with { type: 'text' };
import type { ArtFile, ExtrasFile } from './extras-types.ts';
import type { Marks } from './grime-marks.ts';
import { inRing, paintField } from './grime-places.ts';

/** What a sheet is made of, as in paper.wgsl. */
export const SHEET = { Paper: 0, Sticker: 1, Plate: 2, Banner: 3, Lit: 4, Spray: 5 } as const;
/** How far away each of them is drawn, per metre of its longer side, and at least. */
const REACH: readonly [number, number][] = [[95, 14], [120, 8], [150, 20], [170, 60], [170, 60], [80, 14]];

/** A number from 0 to 1 that belongs to a record. */
const chance = (i: number): number => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
const place = (art: ArtFile, u: Uint32Array, k: number, pic: number): void => { const p = art.pictures[pic], S = 65535 / art.size; if (p) { u[k] = (Math.round(p.x * S) | (Math.round(p.y * S) << 16)) >>> 0; u[k + 1] = (Math.round(p.w * S) | (Math.round(p.h * S) << 16)) >>> 0; } };

/** Names, throw-ups and rolled base coats go to world/grime.ts, if there is one: `what` they are there, or null. */
const smallPaint = (art: ArtFile, pic: number): 'tag' | 'throw' | 'coat' | null => { const id = pic < 0 ? 'coat' : art.pictures[pic]!.id; return id === 'coat' ? 'coat' : id.startsWith('tag_') ? 'tag' : id.startsWith('throw_') ? 'throw' : null; };

/** Records for the walls. Walls are found again by where they start, because their numbers change whenever a building is added. */
export function* printRecords(f: ExtrasFile, art: ArtFile, walls: ArrayBuffer, marks: Marks | null = null): Generator<undefined, { data: ArrayBuffer; count: number; lost: number }> {
  const wf = new Float32Array(walls), N = WALL_WORDS, id = new Int32Array(f.walls.length).fill(-1), n0 = f.walls.length, X = new Int32Array(n0), Z = new Int32Array(n0), T = new Int32Array(n0), near = new Map<number, number[]>();
  // A wall counts as the one of a record when its foot lies within 5 cm of it and it looks the same way; failing that within 15 cm, because a house on a steep street stands a few centimetres inside its outline
  // (shared/level.ts). Records lie in squares of 80 cm, and in every square that their 15 cm touch, in their order.
  const cell = (x: number, z: number): number => (x >> 4) * 65536 + (z >> 4), way = (dx: number, dz: number): number => Math.round(dx * 20) * 100 + Math.round(dz * 20);
  for (const [i, [x, z, turn]] of (f.walls as [number, number, number][]).entries()) {
    const a = (X[i] = Math.round(x * 20)), b = (Z[i] = Math.round(z * 20)); T[i] = way(Math.cos(turn), Math.sin(turn)); if (!(i & 1023)) yield;
    for (let p = (a - 3) >> 4; p <= (a + 3) >> 4; p++) for (let q = (b - 3) >> 4; q <= (b + 3) >> 4; q++) { const k = p * 65536 + q, l = near.get(k); if (l) l.push(i); else near.set(k, [i]); }
  }
  for (let i = 0; i < wf.length / N; i++) {
    if (!(i & 1023)) yield; const x = Math.round(wf[i * N]! * 20), z = Math.round(wf[i * N + 1]! * 20), l = near.get(cell(x, z)); if (!l) continue; const t = way(wf[i * N + 2]!, wf[i * N + 3]!); let hit = -1, rank = 0;
    for (const k of l) { const a = Math.max(Math.abs(X[k]! - x), Math.abs(Z[k]! - z)), c = Math.abs(T[k]! - t); if (a > 3 || (c > 1 && c !== 100)) continue; const r = a > 1 ? 1 : a || c ? 2 : 3; if (r > rank || r === 3) { rank = r; hit = k; } }
    if (hit >= 0 && id[hit]! < 0) id[hit] = i;
  }
  const data = new ArrayBuffer(Math.max(1, f.prints.length) * 64), o = new Float32Array(data), u = new Uint32Array(data); let n = 0, lost = 0;
  for (const [i, q] of f.prints.entries()) {
    const [pic, wall, along, y, w, h, layer = 0, coat = 0, hue = 0] = q as [number, number, number, number, number, number, number?, number?, number?], W = id[wall]!; if (W < 0) { const [x, z] = f.walls[wall] as [number, number, number]; if (!OWN_HOUSES.some((r) => inRing(r, x, z))) lost++; continue; }
    const small = marks && smallPaint(art, pic); if (small) { const X = wf[W * N + 2]!, Z = wf[W * N + 3]!, u = along + w / 2; paintField(marks, small, wf[W * N]! + X * u, y + h / 2, wf[W * N + 1]! + Z * u, Math.atan2(Z, -X), w, h, coat ? f.coats[coat - 1]! >>> 0 : 0); continue; }
    const k = n++ * 16, x0 = wf[W * N]!, z0 = wf[W * N + 1]!, dx = wf[W * N + 2]!, dz = wf[W * N + 3]!;
    o[k] = x0 + dx * along; o[k + 1] = y; o[k + 2] = z0 + dz * along; o[k + 3] = w; o[k + 4] = h; o[k + 5] = dx; o[k + 6] = dz; u[k + 7] = W; place(art, u, k + 8, pic);
    u[k + 10] = coat ? f.coats[coat - 1]! >>> 0 : 0; o[k + 11] = chance(i); o[k + 12] = hue; o[k + 13] = 0.008 + layer * 0.005; o[k + 14] = 34 + 62 * Math.max(w, h);
  }
  return { data, count: n, lost };
}

/** Records for sheets on things: flat ones, or bent around a pole. */
export function paperRecords(f: ExtrasFile, art: ArtFile, banners: boolean, marks: Marks | null = null): { data: ArrayBuffer; count: number } {
  const l = f.papers.filter((q) => { if ((q[1] === SHEET.Banner) !== banners) return false; const small = marks && q[1] === SHEET.Spray && !(q[8] ?? 0) && smallPaint(art, q[0]!); if (small) paintField(marks, small, q[2]!, q[3]!, q[4]!, q[5]!, q[6]!, q[7]!); return !small; }), data = new ArrayBuffer(Math.max(1, l.length) * 64), o = new Float32Array(data), u = new Uint32Array(data);
  l.forEach((q, i) => { const [pic, kind, x, y, z, yaw, w, h, radius = 0, roll = 0, hue = 0, when = 0] = q as [number, number, number, number, number, number, number, number, number?, number?, number?, number?], k = i * 16, [per, least] = REACH[kind]!; o.set([x, y, z, yaw, w, h, radius, roll], k); place(art, u, k + 8, pic); u[k + 10] = kind; o[k + 11] = chance(i + 0.5); o[k + 12] = least + per * Math.max(w, h); o[k + 13] = kind === SHEET.Plate || kind === SHEET.Lit || kind === SHEET.Banner ? 0 : 0.004; o[k + 14] = hue; o[k + 15] = when; });
  return { data, count: l.length };
}

const flat = (nx: number, ny: number): { v: Float32Array; i: Uint16Array } => { const v: number[] = [], i: number[] = []; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) v.push(x / nx, y / ny); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; i.push(a, a + 1, b + 1, a, b + 1, b); } return { v: new Float32Array(v), i: new Uint16Array(i) }; };

function sheets(device: pc.GraphicsDevice, name: string, src: string, nx: number, ny: number, count: number, bind: Record<string, unknown>): pc.MeshInstance {
  const m = wgslMaterial(name, src, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }), g = flat(nx, ny); for (const k in bind) m.setParameter(k, bind[k] as any);
  const mesh = rawMesh(device, g.v, [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], g.v.length / 2, g.i, [-1e5, -1e5, -1e5], [1e5, 1e5, 1e5]), mi = new pc.MeshInstance(mesh, m, new pc.GraphNode()); mi.setInstancing(true as any); mi.instancingCount = count; mi.cull = false; return mi;
}

/** Adds all of it to the world; call it before loading ends, so that its shaders are compiled with the others. */
export async function addPrints(device: pc.GraphicsDevice, r: Renderer, w: WorldBuffers, walls: ArrayBuffer, f: ExtrasFile, art: ArtFile, tex: pc.Texture, marks: Marks | null = null): Promise<pc.MeshInstance[]> {
  const rec = await inTurns(printRecords(f, art, walls, marks)), flatOnes = paperRecords(f, art, false, marks), cloth = paperRecords(f, art, true), frame = r.frame.buffer, out: pc.MeshInstance[] = [], buf = (d: ArrayBuffer) => storage(device, new Uint8Array(d));
  if (rec.lost) console.warn(`${rec.lost} paintings lost their wall; run tools/data/extras.ts again`);
  if (rec.count) out.push(sheets(device, 'WallPaint', printSrc, 1, 1, rec.count, { frame, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, prints: buf(rec.data), artTex: tex }));
  if (flatOnes.count) out.push(sheets(device, 'Papers', paperSrc, 7, 1, flatOnes.count, { frame, papers: buf(flatOnes.data), artTex: tex }));
  if (cloth.count) out.push(sheets(device, 'Banners', paperSrc, 5, 10, cloth.count, { frame, papers: buf(cloth.data), artTex: tex }));
  if (out.length) r.gLayer.addMeshInstances(out, true); return out;
}
