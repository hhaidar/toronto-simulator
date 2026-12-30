/**
 * The land around the harbour: islands, airport, port lands, beaches, and the ground of the city beyond the modelled square.
 * Outlines are exact; colours come from a land-cover picture (landmaps.ts); what stands on it is in wood.ts and works.ts.
 */
import { VALLEY } from '../../shared/valley.ts';
import { HALVES, unseen } from '../../shared/halves.ts';
import { fetchWoods, lifted } from '../../world/woods.ts';
import { whereabouts } from '../late.ts';
import { ask } from '../../shared/ask.ts';
import { rest } from '../../shared/breathe.ts';
import { lineFree } from '../../shared/line.ts';
import * as pc from 'playcanvas';
import { LAKE_Y } from '../../shared/geo-ref.ts';
import type { EnvState } from '../../shared/env.ts';
import type { Renderer } from '../renderer.ts';
import type { Packer } from '../bc.ts';
import { filled, registerChunk, spent } from '../gpu.ts';
import { rawMesh, wgslMaterial } from '../material.ts';
import { Homes } from './homes.ts';
import { type HarbourFile, HOLE, LAND_Y, type LandMesh, layLand } from './land-mesh.ts';
import { FINE, loadLandMaps, TOWN, WIDE, type LandMap, type LandMaps } from './landmaps.ts';
import { Ways, type WaysFile } from './ways.ts';
import { Wood } from './wood.ts';
import { Boats } from './boats.ts';
import type { Wakes } from './wakes.ts';
import { at } from '../../shared/at.ts';
import { DOWNTOWN } from '../../shared/sheets.ts';
import type { Sea } from './waves.ts';
import { Works } from './works.ts';
import surfaceSrc from './surface.wgsl' with { type: 'text' };
import landSrc from './land.wgsl' with { type: 'text' };
import { LEAN } from '../../shared/device.ts';

registerChunk('shoreline', `const LAKE_Y: f32 = ${LAKE_Y};\nconst LAND_Y: f32 = ${LAND_Y};`); registerChunk('surface', `#include "shoreline"\n${surfaceSrc}`);

/** What the land is made of, before any of it is on the graphics chip. */
export interface LandFiles { file: HarbourFile; lines: WaysFile | null; maps: LandMaps; /** its surface, where a worker makes it */ laid?: Promise<LandMesh> }
/** Fetches and prepares it, most of it in a worker. Takes about as long as the city needs to be built, so ask for it early. */
export async function fetchLand(): Promise<LandFiles> {
  const small = (m: LandMap): LandMap => ({ w: m.w >> 1, h: m.h >> 1, cover: halved(m.cover, m.w, m.h), use: halved(m.use, m.uw, m.uh), uw: m.uw >> 1, uh: m.uh >> 1 });
  const [file, lines] = await Promise.all([ask(at('/data/harbour.json')).then((q) => { if (!q.ok) throw new Error(`harbour.json: ${q.status}`); return q.json() as Promise<HarbourFile>; }), ask(at('/data/ways.json')).then((q) => (q.ok ? (q.json() as Promise<WaysFile>) : null)).catch(() => null)]);
  const maps = await loadLandMaps(at('/data/harbour.png'), file.trees, file.lamps, file.buildings, lines, HOLE, 512); if (!LEAN) return { file, lines, maps };
  // phones make the pictures smaller as soon as they come, not when the lake is laid out, seconds later
  const wide = small(maps.wide); await rest(); const fine = small(maps.fine); await rest(); if (maps.town) maps.town.plan = halved(maps.town.plan, TOWN[3], TOWN[4]); return { file, lines, maps: { ...maps, wide, fine } };
}

const HALF = LEAN ? 2 : 1;
/** The same picture with half as many pixels along each edge, for phones. Four bytes a pixel, even sizes. */
function halved(px: Uint8Array, w: number, h: number): Uint8Array {
  const a = w >> 1, b = h >> 1, out = new Uint8Array(a * b * 4), row = w * 4; let o = 0;
  for (let j = 0; j < b; j++) for (let i = 0, p = j * 2 * row; i < a; i++, p += 8) for (let c = p; c < p + 4; c++) out[o++] = (px[c]! + px[c + 4]! + px[c + row]! + px[c + row + 4]! + 2) >> 2;
  return out;
}

export class Land {
  /** Settles when everything is in place. */ readonly ready: Promise<void>;
  private readonly parts: pc.MeshInstance[] = []; private homes: Homes | null = null; private ways: Ways | null = null; private wood: Wood | null = null; private woods: Wood | null = null; private works: Works | null = null; private boats: Boats | null = null;

  /** `noise`: tiling, mipmapped, four different noises. `pack`: puts the pictures into blocks. */
  constructor(private readonly device: pc.GraphicsDevice, private readonly r: Renderer, private readonly noise: pc.Texture, private readonly sea: Sea, private readonly wakes: Wakes, private readonly calm: (x: number, z: number) => number, files: Promise<LandFiles>, private readonly pack: Packer) {
    this.ready = this.load(files).catch((e) => { console.warn('no land around the harbour:', e); });
  }

  update(env: EnvState, dt: number, cam: { x: number; y: number; z: number }, water: boolean): void { this.ways?.update(env.hour, dt); this.homes?.update(cam, this.r.planes); this.wood?.update(cam, this.r.planes); this.woods?.update(cam, this.r.planes); this.works?.update(env, dt, env.time, cam, this.r.planes); this.boats?.update(env, dt, cam, this.r.planes, water); }

  /** What grows wild in the Don Valley, and its shade. Nobody waits for it who cannot see it. */
  private async plant(): Promise<void> {
    const w = await fetchWoods(); if (!w) return; const { device, r } = this, { canopy: c } = w; await rest(); r.shade(filled(device, 'canopy', c.w, c.h, pc.PIXELFORMAT_RG8, c.px, { filter: false }));
    await rest(); this.woods = new Wood(device, w, r.frame.buffer, this.noise); r.gLayer.addMeshInstances([this.woods.plain, this.woods.near], true); console.info(`woods: ${w.trees.length / 4} plants in ${w.groves.length} groves`);
  }
  private async load(files: Promise<LandFiles>): Promise<void> {
    const { file, lines, maps, laid } = await files, t0 = performance.now(), { device, r, pack } = this, up = (n: number): number => Math.ceil(n / 4) * 4;
    const tex = async (name: string, px: Uint8Array, pw: number, ph: number, w = pw, h = ph): Promise<pc.Texture> => { const t = await pack.map(name, px, pw, ph, w, h, { aniso: 8 }); spent(px); return t; };
    // whole blocks: both pictures of a map are looked up at the same place, so they reach equally far beyond it
    const pair = async (n: string, m: LandMap, [x, z, cell, across, down]: readonly number[]) => { const u = up(m.uw), v = up(m.uh), w = (u * m.w) / m.uw, h = (v * m.h) / m.uh; return { [`cover${n}`]: await tex(`cover${n}`, m.cover, m.w, m.h, w, h), [`use${n}`]: await tex(`use${n}`, m.use, m.uw, m.uh, u, v), [`${n.toLowerCase()}Box`]: [x!, z!, m.w / (cell! * across! * w), m.h / (cell! * down! * h)] }; };
    const { town } = maps, plan = town ? { plan: await tex('plan', town.plan, TOWN[3] / HALF, TOWN[4] / HALF), planBox: [TOWN[0], TOWN[1], 1 / (TOWN[2] * TOWN[3]), 1 / (TOWN[2] * TOWN[4])] } : { plan: await tex('plan', new Uint8Array(4), 1, 1, 4, 4), planBox: [0, 0, 0, 0] };
    const bind: Record<string, unknown> = { ...plan, frame: r.frame.buffer, ...(await pair('Wide', maps.wide, WIDE)), ...(await pair('Fine', maps.fine, FINE)), leafNoise: this.noise, skyMap: r.sky.map };
    await rest(); const mat = wgslMaterial('Land', landSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aBank: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE }); for (const k in bind) mat.setParameter(k, bind[k] as any);
    await rest(); const g = await (laid ?? layLand(file)); await rest(); const mesh = rawMesh(device, g.v, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }], g.v.length / 5, g.idx, [-7e4, -3, -7e4], [7e4, 1, 7e4]);
    spent(g.v, g.idx); const triangles = (g.idx.length / 3) | 0, mi = new pc.MeshInstance(mesh, mat, new pc.GraphNode('Land')); mi.cull = false; mi.drawBucket = 250; this.parts.push(mi); // late: most of it lies behind the city
    await rest(); if (town) { this.homes = new Homes(device, town, { ...plan, frame: r.frame.buffer, leafNoise: this.noise, skyMap: r.sky.map }); this.parts.push(this.homes.mesh); }
    await rest(); if (town && lines) this.parts.push((this.ways = new Ways(device, lines, LAND_Y, { ...plan, frame: r.frame.buffer, leafNoise: this.noise, skyMap: r.sky.map })).mesh);
    await rest(); if (VALLEY) lifted(maps); this.wood = new Wood(device, maps, r.frame.buffer, this.noise); this.parts.push(this.wood.plain, this.wood.near);
    if (VALLEY) { if (unseen(HALVES.at(-1)!, whereabouts())) void lineFree('sight').then(() => this.plant()).catch((e) => { console.warn('no woods in the valley:', e); }); else await this.plant(); }
    await rest(); this.works = new Works(device, file, LAND_Y, { frame: r.frame.buffer, leafNoise: this.noise }, maps.lamps); this.parts.push(...this.works.parts);
    await rest(); if (DOWNTOWN) { this.boats = new Boats(device, { frame: r.frame.buffer, leafNoise: this.noise }, this.sea, this.wakes, this.calm); this.parts.push(...this.boats.parts); } // (their courses run between its quays)
    r.gLayer.addMeshInstances(this.parts, true);
    console.info(`land: ${triangles} triangles, ${maps.trees.length / 4} trees in ${maps.groves.length} groves, ${(town?.boxes.length ?? 0) / 4} boxes of houses, ${Math.round(performance.now() - t0)} ms on the main thread`);
  }
}
