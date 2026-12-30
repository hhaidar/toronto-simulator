/**
 * Lake Ontario.
 *
 *   const lake = new Lake(device, renderer, streets, packer);   // before the first renderer.update
 *   lake.update(env, dt, cam);                          // once per frame, before PlayCanvas renders
 *
 * The mesh writes position, slope and motion to the G-buffer; a second pass, right after the deferred lighting, works out what
 * the waves mirror. Both cost next to nothing when no water is in view.
 */
import * as pc from 'playcanvas';
import { VALLEY, valleyNow } from '../../shared/valley.ts';
import { AROUND, edges } from '../../shared/around.ts';
import type { EnvState } from '../../shared/env.ts';
import { LAKE_Y, WORLD } from '../../shared/geo-ref.ts';
import { bedAt } from '../../shared/rail.ts';
import { DOWNTOWN, EAST_X } from '../../shared/sheets.ts';
import type { StreetsFile } from '../../shared/city-types.ts';
import type { Packer } from '../bc.ts';
import type { Renderer } from '../renderer.ts';
import { soon } from '../ahead.ts';
import { assemble, letGo, registerChunk, storage, tex2D, upload } from '../gpu.ts';
import { rawMesh, shareStructs, wgslMaterial } from '../material.ts';
import { buildGrid, CELL, SPAN } from './grid.ts';
import type { ShoreField } from './shore.ts';
import { buildSight, SIGHT } from './sight.ts';
import { SKYLINE } from './skyline.ts';
import { inland, openness, survey, surveyShores, toWater, type Survey } from './survey.ts';
import { Sea } from './waves.ts';
import { fetchLand, Land, type LandFiles } from './land.ts';
import { openLand } from './land-mesh.ts';
import { WAKE_CONSTS, Wakes } from './wakes.ts';
import shoreSrc from './shore.wgsl' with { type: 'text' };
import seaSrc from './sea.wgsl' with { type: 'text' };
import wakeSrc from './wake.wgsl' with { type: 'text' };
import lakeSrc from './lake.wgsl' with { type: 'text' };
import lightSrc from './waterlight.wgsl' with { type: 'text' };

const F = new Float32Array(1), B = new Uint32Array(F.buffer);
/** Float to half float; plenty for metres and shares. */
const half = (v: number): number => { F[0] = v; const x = B[0]!, s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; return e <= 0 ? s : e >= 31 ? s | 0x7bff : s | (e << 10) | ((x & 0x7fffff) >>> 13); };
/** Two filterable channels per texel; fills the first one only when the data has a single value per texel. */
const pairs = (device: pc.GraphicsDevice, name: string, w: number, h: number, data: Float32Array): pc.Texture => {
  const t = tex2D(device, name, w, h, pc.PIXELFORMAT_RG16F), px = t.lock() as unknown as Uint16Array, step = (w * h * 2) / data.length;
  for (let i = 0; i < data.length; i++) px[i * step] = half(data[i]!); t.unlock(); return letGo(t);
};
const QUAD = 'attribute aPosition: vec2f;\n@vertex fn vertexMain(input: VertexInput) -> VertexOutput { var o: VertexOutput; o.position = vec4f(input.aPosition, 0.0, 1.0); return o; }';

/** Share of the long waves that gets into a corner of the harbour; same as shelter() in shore.wgsl. */
const sheltered = (open: number): number => { const t = Math.min(1, Math.max(0, (open - 0.06) / 0.54)); return 0.2 + 0.8 * t * t * (3 - 2 * t); };

// here and not in the constructor, so that the programs can be compiled long before the lake is there
registerChunk('shore', `const LAKE_Y: f32 = ${LAKE_Y};\nconst QUAYS: f32 = ${AROUND.quays.toFixed(1)};\n${shoreSrc}`); registerChunk('sea', `const CELL: f32 = ${CELL};\nconst SPAN: f32 = ${SPAN}.0;\n${seaSrc}`); registerChunk('wake', `${WAKE_CONSTS}${wakeSrc}`);

/** The program of WaterLight. */
export const waterLight = (): { vertexWGSL: string; fragmentWGSL: string } => { const [vertexWGSL, fragmentWGSL] = shareStructs(QUAD, (VALLEY ? '#define WOODS\n' : '') + assemble(lightSrc)); return { vertexWGSL, fragmentWGSL }; };
/** Adds the light of the water to the lit image. */
export class LightPass extends pc.RenderPassShaderQuad {
  constructor(device: pc.GraphicsDevice) { super(device); this.name = 'WaterLight'; this.blendState = pc.BlendState.ADDBLEND; this.shader = pc.ShaderUtils.createShader(device, { uniqueName: 'WaterLight', attributes: { aPosition: pc.SEMANTIC_POSITION }, ...waterLight() } as any); }
}
class WaterLight extends LightPass {
  private lit: pc.Texture | null = null;
  constructor(private readonly r: Renderer, private readonly bind: Record<string, unknown>) { super(r.device); }
  override frameUpdate(): void {
    const { hdr } = this.r.images;
    if (hdr !== this.lit) { this.renderTarget?.destroy(); this.init(new pc.RenderTarget({ name: 'WaterLight', colorBuffer: hdr, depth: false } as any)); this.lit = hdr; }
    super.frameUpdate();
  }
  override before(): void {
    const i = this.r.images, scope = this.device.scope, now: Record<string, unknown> = { ...this.bind, gbA: i.gbA, gbN: i.gbN, gbV: i.gbV, gbDepth: i.depth, shadowTex: i.shadow, volTex: i.vol, history: i.history, shadowH: i.shadowH }; if (this.r.canopy) now.canopy = this.r.canopy;
    for (const k in now) scope.resolve(k).setValue(now[k]);
  }
}

/** Middle and radius of every pool and fountain basin in town. */
/** The river in the valley counts as a row of them, seen from farther off. */ const riverPools = (): [number, number, number][] => (valleyNow()?.river ?? []).flatMap((r) => { const out: [number, number, number][] = []; for (let i = 0; i < r.length; i += 5) { const l = out.at(-1); if (!l || Math.hypot(l[0] - r[i]!, l[1] - r[i + 1]!) > 90) out.push([r[i]!, r[i + 1]!, 700]); } return out; });
const poolsOf = (streets: StreetsFile): [number, number, number][] => [...riverPools(), ...(valleyNow()?.ponds ?? []).map((p) => [p[1]!, p[2]!, 500] as [number, number, number]), ...streets.pool.map(({ outer: o }) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]!); c = Math.max(c, o[i]!); b = Math.min(b, o[i + 1]!); d = Math.max(d, o[i + 1]!); } return [(a + c) / 2, (b + d) / 2, Math.hypot(c - a, d - b) / 2] as [number, number, number]; })];
/** Is the lake in sight from here? */ export const lakeSeen = (p: Eye): boolean => p.y > 12 || (DOWNTOWN && (p.z > 520 || p.x < WORLD.minX - 120 || p.x > WORLD.maxX + 120));
const poolsSeen = (pools: readonly [number, number, number][], p: Eye): boolean => pools.some(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 260);
/** Is any water in sight from here? */ export const waterSeen = (streets: StreetsFile, p: Eye): boolean => lakeSeen(p) || poolsSeen(poolsOf(streets), p);
interface Eye { readonly x: number; readonly y: number; readonly z: number }

export class Lake {
  readonly sea = new Sea();
  /** Islands, port lands and the ground beyond the modelled square; `land.ready` settles once they are there. */ readonly land: Land;
  private readonly mat: pc.ShaderMaterial; private readonly mesh: pc.MeshInstance; private readonly light: WaterLight;
  private readonly table: pc.StorageBuffer; private readonly near: ShoreField;
  private gx = 0; private gz = 0;
  /** Middle and radius of every pool and fountain basin in town; the road shader marks their water the same way. */ private readonly pools: [number, number, number][];

  /** `made`: shores and skyline from a worker, see survey.ts; without them they are worked out here. `land`: see fetchLand. */
  constructor(device: pc.GraphicsDevice, r: Renderer, streets: StreetsFile, pack: Packer, made?: Survey | null, land: Promise<LandFiles> = fetchLand()) {
    this.pools = poolsOf(streets);
    const here = () => survey(surveyShores(streets), r.world.heights);
    const known = made ?? here(), g = buildGrid(), big = 60000; this.near = known.near;
    for (const { outer: o } of streets.lake) { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < o.length; i += 2) { b[0] = Math.min(b[0]!, o[i]!); b[1] = Math.min(b[1]!, o[i + 1]!); b[2] = Math.max(b[2]!, o[i]!); b[3] = Math.max(b[3]!, o[i + 1]!); } if (inland(known, b[3]!)) this.brooks.push(b); }
    const noise = tex2D(device, 'seaNoise', 256, 256, pc.PIXELFORMAT_RGBA8, { mips: true, wrap: true, aniso: 8 });
    (noise.lock() as Uint8Array).set(known.noise); noise.unlock(); letGo(noise);
    this.table = storage(device, this.sea.table); this.sea.noise = known.noise;
    const box = (f: ShoreField) => [f.x0, f.z0, 1 / (f.w * f.cell), 1 / (f.h * f.cell)], field = (n: string, f: ShoreField) => pairs(device, n, f.w, f.h, f.data);
    const sight = pairs(device, 'sight', SIGHT, SIGHT, buildSight());
    const edge = { frame: r.frame.buffer, shoreNear: field('shoreNear', known.near), shoreFar: field('shoreFar', known.far), shoreA: box(known.near), shoreB: box(known.far), sight };
    const m = (this.mat = wgslMaterial('Lake', lakeSrc, { attributes: { aPos: pc.SEMANTIC_POSITION } })), wakes = new Wakes(device), own: Record<string, unknown> = { ...edge, waves: this.table, seaNoise: noise, sea: [0, 0, 0, 0], seaBreak: [0, 0, 0, 0], seaDrift: [0, 0, 0, 0], cutBox: this.cutBox(streets), ...wakes.bind };
    for (const k in own) m.setParameter(k, own[k] as any);
    const mesh = rawMesh(device, g.positions, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }], g.positions.length / 3, g.indices, [-big, LAKE_Y - 1, -big], [big, LAKE_Y + 1, big]);
    const mi = (this.mesh = new pc.MeshInstance(mesh, m, new pc.GraphNode('Lake'))); mi.cull = false; mi.drawBucket = 255; // last: most of it lies under the city
    r.gLayer.addMeshInstances([mi], true);
    const w = r.world, S = SKYLINE;
    const skyline = pairs(device, 'skyline', S.w * 8, S.h * 8, known.skyline), skylineBox = [S.x0, S.z0, 1 / S.cell, S.w];
    this.light = new WaterLight(r, { ...edge, skyline, skylineBox, bvhNodes: w.bvhNodes, bvhPrims: w.bvhPrims, bldgs: w.bldgs, walls: w.walls, shops: w.shops, mats: w.mats, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, groundKinds: w.groundKinds, lampMap: w.lampMap, skyMap: r.sky.map, skySH: r.sky.sh });
    r.litPasses.push(this.light); this.calm = (x, z) => sheltered(openness(known, x, z)); openLand(streets.decks.filter((d) => d.kind === 'cut')); this.land = new Land(device, r, noise, this.sea, wakes, this.calm, land, pack);
  }

  /** Around the part of the railway that lies below the lake's level: x0, z0, x1, z1. */
  private cutBox(s: StreetsFile): number[] { const b = [1e6, 1e6, -1e6, -1e6]; for (const { kind, poly: { outer: o } } of s.decks) if (kind === 'cut') for (let i = 0; i < o.length; i += 2) if (Math.min(bedAt(o[i]!), bedAt(o[i]!, o[i + 1]!)) < LAKE_Y + 0.4) { b[0] = Math.min(b[0]!, o[i]!); b[2] = Math.max(b[2]!, o[i]!); b[1] = Math.min(b[1]!, o[i + 1]!); b[3] = Math.max(b[3]!, o[i + 1]!); } return b; }

  /** How much of the long waves gets to a place, 0..1. */ private calm: (x: number, z: number) => number = () => 1;
  /** Height of the water's surface, for whatever swims on it. */ surfaceAt = (x: number, z: number): number => this.sea.heightAt(x, z, this.calm(x, z));

  /** Metres from a point to the water's edge, negative on land. Known near the modelled city only. */
  distanceToWater(x: number, z: number): number { return toWater(this.near, x, z); }

  /** Brooks and ponds inland that lie in walls of their own like the lake: x0, z0, x1, z1. */ private brooks: number[][] = [];
  /** From the street water shows up to this many metres away: farther off houses hide it. Downtown it lies in the south only, on other sheets it may be a brook in some corner; the lower Don reaches the harbour well north of that line. */
  private byWater(x: number, z: number): boolean {
    if (DOWNTOWN && (z > 520 || x < WORLD.minX - 120 || x > WORLD.maxX + 120)) return true; if (this.brooks.some(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0! - x, 0, x - x1!), Math.max(z0! - z, 0, z - z1!)) < 400)) return true; if (DOWNTOWN && !(VALLEY && x > EAST_X)) return false; const [x0, z0, x1, z1] = edges(AROUND.shore); return this.distanceToWater(x, z) - Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) > -500;
  }

  update(env: EnvState, dt: number, cam: { x: number; y: number; z: number }): void {
    const seen = cam.y > 12 || this.byWater(cam.x, cam.z); this.mesh.visible = seen; this.light.enabled = seen || poolsSeen(this.pools, cam); if (seen) soon('Lake'); if (this.light.enabled) soon('WaterLight');
    const s = this.sea; s.update(env.time, dt, env.wind * (1 - 0.5 * env.night), env.windDir); // the air over a harbour calms down at night
    const wx = Math.cos(env.windDir), wz = Math.sin(env.windDir); this.gx += wx * env.wind * 0.55 * dt; this.gz += wz * env.wind * 0.55 * dt; s.drift[0] = (this.gx * 0.25) % 23600; s.drift[1] = (this.gz * 0.25) % 23600;
    this.land.update(env, dt, cam, seen);
    if (!seen) return;
    upload(this.table, s.table);
    this.mat.setParameter('sea', [s.wind, s.tail, env.rain, 0]); this.mat.setParameter('seaBreak', [...s.breaking, Math.min(1, Math.max(0, (s.wind - 2.4) / 9))]); this.mat.setParameter('seaDrift', [this.gx % 61000, this.gz % 61000, ...s.drift]);
  }
}
