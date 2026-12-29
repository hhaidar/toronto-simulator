/**
 * The trees around the harbour, tens of thousands of them. Each is one card that faces the viewer; the shader finds where the
 * line of sight meets the leaf masses of its crown, so a tree has the right shape, light and shade from every side. The few
 * hundred nearest ones get trunk, limbs and leaves of their own, spread over the same masses.
 */
import * as pc from 'playcanvas';
import { rng } from '../../core/geo.ts';
import { AROUND } from '../../shared/around.ts';
import { VALLEY } from '../../shared/valley.ts';
import { storage, upload } from '../gpu.ts';
import { wgslMaterial } from '../material.ts';
import type { Grove, LandMaps } from './landmaps.ts';
import woodSrc from './wood.wgsl' with { type: 'text' };
import nearSrc from './woodnear.wgsl' with { type: 'text' };
import wildSrc from './wild.wgsl' with { type: 'text' };
import wildNearSrc from './wildnear.wgsl' with { type: 'text' };
import { WILD_KINDS, wildCrown, WILD_WGSL } from './wildkinds.ts';

const BATCH = 64;
/** Detailed trees at most, how far out, and leaf sprays per mass. */
const NEAREST = VALLEY ? 540 : 420, REACH = VALLEY ? 100 : 115, SPRAYS = 9;
/** In the Don Valley bushes and grass have a place of their own among the detailed ones, and end where nobody sees them any more. */
const LOWEST = VALLEY ? 520 : 0, REACH_LOW = 48, SEEN_LOW = 900;
/** Leaf masses per crown, crowns per kind of tree. */
export const MASSES = 9, SHAPES = 6;
export const KINDS = [
  // half width and half height of the crown and its middle, all as a share of the tree's height; trunk radius
  { name: 'broadleaf', r: 0.37, v: 0.41, mid: 0.585, trunk: 0.016 }, { name: 'willow', r: 0.44, v: 0.42, mid: 0.52, trunk: 0.022 }, { name: 'conifer', r: 0.2, v: 0.47, mid: 0.52, trunk: 0.012 }, { name: 'poplar', r: 0.19, v: 0.44, mid: 0.56, trunk: 0.012 }, { name: 'shrub', r: 0.62, v: 0.5, mid: 0.46, trunk: 0.008 }, ...(VALLEY ? WILD_KINDS : []),
];

/** Middle and radius of every leaf mass, as a share of the tree's height, relative to the middle of the crown. */
export function crowns(): Float32Array {
  const out = new Float32Array(KINDS.length * SHAPES * MASSES * 4), rand = rng(4711); let o = 0;
  KINDS.forEach((k, kind) => { for (let s = 0; s < SHAPES; s++) for (let i = 0; i < MASSES; i++) {
    const a = i * 2.39996 + rand() * 0.8; let x = 0, y = 0, z = 0, r = 0;
    if (kind === 2) { const t = i / (MASSES - 1), w = (1 - t) * 0.95 + 0.05; y = k.v * (-0.86 + 1.72 * t); r = k.r * (0.34 + 0.5 * w); x = Math.cos(a) * k.r * 0.32 * w; z = Math.sin(a) * k.r * 0.32 * w; } // stacked and tapering
    else { const t = (i + 0.5) / MASSES, lift = 1 - 2 * t, round = Math.sqrt(1 - lift * lift), out_ = i === 0 ? 0.1 : 0.5 + 0.16 * rand(); r = k.r * (i === 0 ? 0.66 : 0.4 + 0.2 * rand()); x = Math.cos(a) * round * k.r * out_ * 1.12; z = Math.sin(a) * round * k.r * out_ * 1.12; y = lift * k.v * out_ * 1.22 - (kind === 1 ? 0.06 : 0) + (rand() - 0.5) * 0.05; if (kind === 3) y = k.v * (0.72 - 1.44 * t); if (kind === 4) y = Math.max(y, -0.16); }
    if (VALLEY) [x, y, z, r] = wildCrown(kind, k, i, MASSES, a, rand, [x, y, z, r]); out.set([x, y, z, r], o); o += 4;
  } });
  return out;
}

const quads = (device: pc.GraphicsDevice, n: number): pc.Mesh => {
  const p = new Float32Array(n * 12), idx = new Uint16Array(n * 6);
  for (let i = 0; i < n; i++) { p.set([-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i], i * 12); idx.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6); }
  const m = new pc.Mesh(device); m.setPositions(p); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES); return m;
};

/** Height and ground of a tree: on the sheet of the Don Valley both are in one number (src/world/woods.ts), elsewhere all of them stand on the flat land. */
const TREES = VALLEY ? 'fn tree(t: vec4f) -> vec4f { return vec4f(t.xy, t.z - 64.0 * floor(t.z / 64.0), t.w); }\nfn treeFoot(t: vec4f) -> f32 { return floor(t.z / 64.0) * 0.1 - 60.0; }' : 'fn tree(t: vec4f) -> vec4f { return t; }\nfn treeFoot(t: vec4f) -> f32 { return LAND_Y; }';
const sizes = `const BATCH: u32 = ${BATCH}u;\nconst MASSES: u32 = ${MASSES}u;\nconst SHAPES: u32 = ${SHAPES}u;\nconst SPRAYS: u32 = ${SPRAYS}u;\nconst KIND = array<vec4f, ${KINDS.length}>(${KINDS.map((k) => `vec4f(${k.r}, ${k.v}, ${k.mid}, ${k.trunk})`).join(', ')});\n${TREES}${VALLEY ? WILD_WGSL : ''}`;
export const WOOD_WGSL = (VALLEY ? wildSrc : woodSrc).replaceAll('/*SIZES*/', sizes), WOODNEAR_WGSL = (VALLEY ? wildNearSrc : nearSrc).replaceAll('/*SIZES*/', sizes);

export class Wood {
  /** All plain trees in one draw; the detailed ones in another. */ readonly plain: pc.MeshInstance; readonly near: pc.MeshInstance;
  private readonly groves: Grove[]; /** first tree and number of trees of every batch to draw */ private readonly batches: Uint32Array; private readonly batchBuf: pc.StorageBuffer; private readonly order: { d: number; g: Grove }[]; private readonly shown: { d: number; g: Grove }[] = [];
  private readonly trees: Float32Array; private readonly list = new Uint32Array(NEAREST + LOWEST); private readonly picked: pc.StorageBuffer; private readonly last = [1e9, 1e9, 1e9]; /** How far the detailed ones reach now. */ private readonly now = [0, 0];
  constructor(device: pc.GraphicsDevice, maps: Pick<LandMaps, 'trees' | 'groves'>, frame: pc.StorageBuffer, noise: pc.Texture) {
    const mat = wgslMaterial('Wood', WOOD_WGSL, { attributes: { aCorner: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE });
    const bind: Record<string, unknown> = { frame, trees: storage(device, maps.trees), masses: storage(device, crowns()), leafNoise: noise }; for (const k in bind) mat.setParameter(k, bind[k] as any);
    this.groves = maps.groves; this.order = maps.groves.map((g) => ({ d: 0, g })); this.batches = new Uint32Array(maps.groves.reduce((n, g) => n + Math.ceil(g.count / BATCH), 0) * 2); this.batchBuf = storage(device, this.batches); mat.setParameter('batches', this.batchBuf as any); mat.setParameter('reach', 1); if (LOWEST) mat.setParameter('reachLow', 1);
    const one = (mesh: pc.Mesh, m: pc.ShaderMaterial, name: string) => { const mi = new pc.MeshInstance(mesh, m, new pc.GraphNode(name)); mi.setInstancing(true); mi.instancingCount = 0; mi.cull = false; mi.visible = false; return mi; }; this.plain = one(quads(device, BATCH), mat, 'Trees');
    const nm = wgslMaterial('WoodNear', WOODNEAR_WGSL, { attributes: { aCorner: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }); this.trees = maps.trees; this.picked = storage(device, this.list); for (const k in bind) nm.setParameter(k, bind[k] as any); nm.setParameter('nearest', this.picked as any); nm.setParameter('reach', REACH); if (LOWEST) nm.setParameter('reachLow', REACH_LOW);
    this.near = one(quads(device, 1 + MASSES * (1 + SPRAYS)), nm, 'NearTrees');
  }
  /** Far groves are left to the painted ground; the islands are worth drawing from everywhere. */
  update(cam: { x: number; y: number; z: number }, planes: ArrayLike<number>): void {
    const far = (g: Grove) => Math.hypot(Math.max(g.x0 - cam.x, 0, cam.x - g.x1), Math.max(g.z0 - cam.z, 0, cam.z - g.z1));
    // nearest first, so that the trees behind them cost next to nothing
    let n = 0; const B = this.batches; const show = this.shown; show.length = 0; for (const o of this.order) { const d = (o.d = far(o.g)), g = o.g; if (d > (g.low ? SEEN_LOW : g.z0 > AROUND.strand ? 5200 : 2600)) continue; const x = (g.x0 + g.x1) / 2, y = VALLEY ? -12 : g.top / 2, z = (g.z0 + g.z1) / 2, r = Math.hypot(g.x1 - g.x0, g.z1 - g.z0) / 2 + g.top * (VALLEY ? 2 : 1); let out = false;
      for (let k = 0; k < 20; k += 4) if (planes[k]! * x + planes[k + 1]! * y + planes[k + 2]! * z + planes[k + 3]! < -r) { out = true; break; } if (!out) show.push(o);
    }
    show.sort((a, b) => a.d - b.d); for (const { g } of show) {
      for (let i = 0; i < g.count; i += BATCH) { B[n * 2] = g.first + i; B[n++ * 2 + 1] = Math.min(BATCH, g.count - i); }
    }
    this.plain.visible = n > 0; this.plain.instancingCount = n; if (n) upload(this.batchBuf, B, 0, n * 2);
    const gone = Math.hypot(cam.x - this.last[0]!, cam.y - this.last[1]!, cam.z - this.last[2]!); if (gone < 4) return; [cam.x, cam.y, cam.z].forEach((v, i) => { this.last[i] = v; });
    const t = this.trees; let m = 0; const pick = (low: boolean, most: number, R: number): number => {
      const found: [number, number][] = []; if (cam.y < REACH) for (const g of this.groves) if (!!g.low === low && far(g) < R + 4) for (let i = g.first; i < g.first + g.count; i++) { const d = Math.hypot(t[i * 4]! - cam.x, t[i * 4 + 1]! - cam.z); if (d < R + 4) found.push([d, i]); }
      found.sort((a, b) => a[0] - b[0]); const n = Math.min(found.length, most); for (let i = 0; i < n; i++) this.list[m++] = found[i]![1]; return (found.length > most ? found[most - 1]![0] - 4 : cam.y < REACH ? R : 0) || 1;
    };
    // where fewer stand again the line goes out as slowly as one walks away from it, or a whole slope would change at once
    const calm = (k: number, R: number): number => (this.now[k] = gone > 60 ? R : Math.min(R, this.now[k]! + gone * 0.4)), reach = calm(0, pick(false, NEAREST, REACH)), low = LOWEST ? calm(1, pick(true, LOWEST, REACH_LOW)) : 0;
    if (LOWEST && m) { const far2 = (i: number): number => (t[i * 4]! - cam.x) ** 2 + (t[i * 4 + 1]! - cam.z) ** 2; this.list.subarray(0, m).sort((a, b) => far2(a) - far2(b)); } // grass at one's feet before the trees that it hides
    if (m) upload(this.picked, this.list); this.near.visible = m > 0; this.near.instancingCount = m; for (const q of [this.near, this.plain]) { q.setParameter('reach', reach); if (LOWEST) q.setParameter('reachLow', low); }
  }
}
