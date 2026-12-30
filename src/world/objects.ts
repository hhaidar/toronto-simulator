/**
 * Everything that is a `Geo`: vehicles, street furniture, trees, landmarks, signs. Instances live in one storage buffer;
 * each frame the CPU picks a level of detail per instance and writes index lists for the main view and both sun cascades.
 * Nothing jumps: around the distance where one level takes over from another both draw a share of the pixels, and at the edge of
 * its reach a thing comes up out of nothing in the same way. The picture is rebuilt over several frames, which makes it a soft change.
 */
import * as pc from 'playcanvas';
import { rest } from '../shared/breathe.ts';
import type { Geo, PartDef } from '../core/geo.ts';
import { LEAN } from '../shared/device.ts';
import { isLarge, Shelf } from './shelf.ts';
import { materialTable } from '../core/materials.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import { some } from '../render/some.ts';
import { cabinData } from '../models/vehicles/kit/cabins.ts';
import { hallData } from '../models/landmarks/halls.ts';
import { LOOSE } from './knocked.ts';
import { uploadedMats } from './mats.ts';
import { packed, type PackedGeo, sameParts } from './pack.ts';
import uberSrc from '../render/wgsl/uber.wgsl' with { type: 'text' };

export const TREE_BIT = 0x80000000;
const VIEWS = 3; // main, cascade 0, cascade 1

/** `solid` is the whole opaque part, for shadows; the main view draws it in pieces, because cabin glass, open doors and the glass of halls have shaders of their own. */
interface Level { solid: pc.Mesh | null; opaque: pc.Mesh | null; cabin: pc.Mesh | null; hall: pc.Mesh | null; way: pc.Mesh | null; cut: pc.Mesh | null; tris: number }
/** `part`: draws what is there as a whole, what is there in part, or both. */
interface Draw { mi: pc.MeshInstance; view: number; lod: number; base: number; part: 0 | 1 | 2 }
interface Model {
  id: string; lods: Level[]; lodDist: number[]; soft?: number; maxDist: number; partBase: number; /** Large ones: all its levels and their distances, and the first level that is on the chip. */ shelf?: { /** see ModelOpts */ cuts: boolean; all: Shelf[]; dist: number[]; from: number };
  /** Bounding sphere around (0, cy, 0). */ radius: number; cy: number; /** half its width, its lower end, its top */ r: number; foot: number; top: number; shadow: number; standIn: boolean;
  /** Its moving parts, and a level finer than all others, see `refine`. */ moves: PartDef[]; fine: Level | null; /** of a mould: how many moving parts it has room for */ room?: number;
  /** built later, see `late` */ late: boolean; /** see ModelOpts */ later: boolean; list: number[]; inst: Uint32Array; dyn0: number; dynN: number; draws: Draw[]; hidden: boolean; /** Does anything of it change with the distance? */ blends: boolean;
  /** 0: it may be seen from around here; 1: it is too far away, but its draws are still to be switched off; 2: they are. */ far: number; /** Which of its cells may be seen from around here. */ about: number[];
  /** Neighbouring instances: centre xyz, radius around all of their bounding spheres, first and end index into `inst`. */ cells: Float32Array; /** For each of them the box that says whether other things hide it, see render/unseen.ts; and what the model covers on the ground: least and greatest x and z. */ box: Int32Array; flat: readonly [number, number, number, number];
}
export interface ModelOpts { lodDist?: number[]; /** over which share of such a distance two levels change places, to both sides of it; without it BLEND */ soft?: number; maxDist?: number; /** metres: how far away it still casts a mapped shadow */ shadow?: number; /** beyond maxDist something else stands for it (fartrees.ts), and it still casts its shadow */ standIn?: boolean; /** parts of it can come loose, see `cutOut` */ cuts?: boolean; /** it moves about, and its finest shape has time until the city is there, see `bring` */ later?: boolean }
export interface Placement { x: number; y: number; z: number; yaw: number; /** of a crane: how far it may turn to either side, how far its hook may come down */ arc?: number; drop?: number; sx?: number; sy?: number; tint?: number; bits?: number; seed?: number; pitch?: number }

/** Two levels share a thing from this much before their distance to this much behind it; it comes up over this share of its whole reach, or this many metres. */
/** What can be seen from so many metres around the visitor is on the chip; who has gone half of them has it looked through again. */ const AROUND = LEAN ? 90 : 170; /** How many shapes come at a time while somebody walks. */ const STEP = LEAN ? 2 : 6; /** The smallest `lodScale` there is, see app/quality.ts: so much farther away the levels change then. */ const SHARPEST = LEAN ? 1 : 0.8;
const MARGIN = 40, BLEND = 0.06, RISE = 0.14, RISE_MAX = 60; /** The same share where something else stands for it farther out: whoever drives past at 100 km/h should not see the two change places. */ export const CHANGE = 0.34;
/** How much there is of something with radius R that comes up at the edge of sight: 1 = all of it. */
export const coming = (reach: number, R: number, dist: number, rise = RISE): number => Math.min(1, (reach + R - dist) / Math.min(reach * rise, RISE_MAX));

const NOWHERE = [0, 0, 0, 0] as const, SPAN = 2 ** 21;
/** Side of the patches of the city in which neighbours are kept together, metres. What stands on the ground there and is no wider than SMALL shares its box with everything up to one of these heights; so far it may reach over the edge of the patch. */
const PATCH = 72, SMALL = 24, TIERS = [6, 26], OVER = 9;
const PART_KIND = { wheel: 0, steer: 1, spin: 2, rigid: 3, jet: 4, swing: 5, roll: 6, door: 7, hang: 8, skirt: 9, hand: 10, lift: 11, wipe: 12, slew: 13, fall: 14, /** src/models/ride.ts */ ride: 15, blade: 16 } as const;
/** How far a wiper goes stands behind the point: a quarter of what is missing to 2. */ const kindOf = (p: PartDef): number => PART_KIND[p.kind] + (p.kind === 'wipe' || p.kind === 'blade' ? 0.5 - (p.turn ?? 1) / 4 : 0);

/** What the shader knows of a moving part. */
const def = (p: PartDef): number[] => { const h = p.level; return [...p.pivot, kindOf(p), p.radius ?? 0.3, p.rate ?? p.when ?? (h ? 1 : 0), h ? h[1] - p.pivot[1] : p.rise?.[0] ?? 0, h ? h[2] - p.pivot[2] : p.rise?.[1] ?? 0]; };

const FORMAT = [
  { semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true },
  { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }, { semantic: pc.SEMANTIC_ATTR10, components: 2, type: pc.TYPE_UINT16, asInt: true },
];
function meshes(device: pc.GraphicsDevice, p: PackedGeo, copied = false): Level {
  let shared: pc.VertexBuffer | null = null; const mk = (idx: PackedGeo['cut']) => { if (!idx) return null; const m = rawMesh(device, shared ?? p.buf, FORMAT, p.n, idx, p.min, p.max, copied); shared = m.vertexBuffer; return m; };
  const solid = mk(p.opaque), n = p.opaque?.length ?? 0, part = (base: number, count: number) => { // a stretch of the same buffers
    if (!solid || !count) return null; const m = new pc.Mesh(device); m.vertexBuffer = solid.vertexBuffer; m.indexBuffer[0] = solid.indexBuffer[0]!; m.primitive[0] = { ...solid.primitive[0]!, base, count }; m.aabb = solid.aabb; return m;
  };
  const own = p.ways + p.panes + p.halls; return { solid, opaque: own ? part(0, n - own) : solid, way: part(n - own, p.ways), cabin: part(n - p.panes - p.halls, p.panes), hall: part(n - p.halls, p.halls), cut: mk(p.cut), tris: p.tris };
}

/** An index buffer of the engine, from inside. */
interface Chip { bytesPerIndex: number; impl: { usageFlags: number; buffer: GPUBuffer; allocate(d: pc.GraphicsDevice, bytes: number): void } }
const partsOf = (l: Level): pc.Mesh[] => [l.solid, l.opaque, l.cabin, l.hall, l.way, l.cut].filter((q) => q !== null);

export class Objects {
  private models: Model[] = [];
  private f = new Float32Array(16 * 1024); private u = new Uint32Array(this.f.buffer);
  private n = 0;
  private parts: number[] = [];
  private insts!: pc.StorageBuffer; private vis!: pc.StorageBuffer; private visData!: Uint32Array;
  private mats: pc.ShaderMaterial[] = [];
  /** What the finest level of a model is drawn from, with its width, height and bounding radius, for whoever takes its picture. */
  shape(id: number): { meshes: pc.Mesh[]; r: number; foot: number; top: number; radius: number } { const { lods: [l], r, foot, top, radius } = this.models[id]!; return { meshes: [l!.solid, l!.cut].filter((q) => q !== null), r, foot, top, radius }; }
  /** Glass of vehicles, and what an open door shows (occupants.ts). */ get panes(): pc.ShaderMaterial[] { return [this.mats[2]!, this.mats[4]!]; } /** All instances. */ get slots(): pc.StorageBuffer { return this.insts; } /** Their cabins, at the end those who sit in them. */ cabs!: pc.StorageBuffer;
  /** Glass of landmarks with a hall behind it. */ get halls(): pc.ShaderMaterial { return this.mats[3]!; }
  private lodTmp!: Uint8Array; private live!: Uint32Array; private readonly cnt = new Int32Array(16); private readonly off = new Int32Array(16); // two lists per level: whole, in part
  /** People right before the eye, see `Crowd.giving`: what is carried gives way with them. */ giving: readonly { x: number; z: number; share: number }[] = [];
  /** For moving things: how much of them is there, 0 to 1, from whoever writes them. By slot, counted from the first that `reserve` gave out. */ private there!: Float32Array;
  private dynStart = 0;
  stats = { instances: 0, triangles: 0 };

  constructor(readonly device: pc.GraphicsDevice, readonly r: Renderer, readonly w: WorldBuffers, tex: { leaves: pc.Texture; signs: pc.Texture; /** where these lie in cards (render/cards.ts) */ cards: pc.Texture | null; screens: pc.Texture; /** rooms with depth, for the glass of landmarks */ near: Record<string, pc.Texture>; /** record of the first of them, see hallData */ panes: number }) {
    const attributes = { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aMat: pc.SEMANTIC_ATTR10 };
    this.mats = [wgslMaterial('Uber', uberSrc, { attributes }), wgslMaterial('UberCut', uberSrc, { attributes, cull: pc.CULLFACE_NONE, defines: { CUTOUT: true, CARDS: !!tex.cards } }), wgslMaterial('UberCabin', uberSrc, { attributes, defines: { CABIN: true } }), wgslMaterial('UberHall', uberSrc, { attributes, defines: { HALL: true, ROOMS: !!tex.near.roomA } }), wgslMaterial('UberDoorway', uberSrc, { attributes, defines: { CABIN: true, DOORWAY: true } }), wgslMaterial('UberSome', uberSrc, { attributes, defines: { SOME: true } })];
    const bind: Record<string, any> = { frame: r.frame.buffer, mats: w.mats, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, leavesTex: tex.leaves, signsTex: tex.signs, screensAtlas: tex.screens };
    for (const m of this.mats) for (const k in bind) m.setParameter(k, bind[k]); if (tex.cards) this.mats[1]!.setParameter('cardTable', tex.cards);
    const cabs = (this.cabs = storage(device, cabinData())); for (const k of [2, 4]) this.mats[k]!.setParameter('cabs', cabs); this.halls.setParameter('halls', storage(device, hallData(tex.panes))); for (const k in tex.near) this.halls.setParameter(k, tex.near[k]!);
  }

  /** A level may already lie on the shelf. */
  addModel(id: string, lods: (Geo | PackedGeo | Shelf)[], o: ModelOpts = {}): number {
    const ps = lods.map((q) => (q instanceof Shelf ? q.head : packed(q))), p0 = ps[0]!, partBase = this.parts.length / 4, u = new Uint16Array(p0.buf);
    for (let i = 12; i < u.length; i += 14) if (u[i]! >= uploadedMats) { console.error(`model ${id} uses material ${materialTable()[u[i]!]?.name}, which was defined after the table went to the GPU`); break; }
    for (const p of ps) if (p !== p0) sameParts(id, p, p0);
    for (const p of p0.parts) this.parts.push(...def(p));
    const lo = p0.min[1], hi = p0.max[1], cy = (lo + hi) / 2, wide = p0.parts.reduce((r, { kind, pivot: a, level: b }) => (kind === 'slew' && b ? Math.max(r, Math.hypot(a[0], a[2]) + Math.hypot(b[0] - a[0], b[2] - a[2])) : r), p0.r), radius = Math.hypot(wide, (hi - lo) / 2);
    const shelf = !o.standIn && (lods[0] instanceof Shelf || isLarge(ps)) ? { cuts: !!o.cuts, all: lods.map((q, i) => (q instanceof Shelf ? q : new Shelf(ps[i]!))), dist: o.lodDist ?? [], from: ps.length } : undefined;
    this.models.push({ id, moves: p0.parts, fine: null, late: false, later: !!o.later, lods: shelf ? [] : ps.map((p) => meshes(this.device, p, o.cuts)), lodDist: o.lodDist ?? [], soft: o.soft, maxDist: o.maxDist ?? 1e9, partBase, shelf, radius, cy, r: p0.r, foot: lo, top: hi, shadow: o.shadow ?? 160, standIn: o.standIn ?? false, list: [], inst: new Uint32Array(0), dyn0: 0, dynN: 0, draws: [], hidden: false, blends: false, cells: new Float32Array(0), box: new Int32Array(0), flat: [Math.min(...ps.map((p) => p.min[0])), Math.min(...ps.map((p) => p.min[2])), Math.max(...ps.map((p) => p.max[0])), Math.max(...ps.map((p) => p.max[2]))], far: 0, about: [] });
    return this.models.length - 1;
  }

  /** A model that is not there yet, because hardly anybody gets to see it: only a name, until `fill` gives it a shape. It moves in reserved slots, casts no mapped shadow and has one level. */
  late(id: string, maxDist: number, /** its moving parts, in the order of the shape: 'wheel', 'steer' or 'spin' */ parts: readonly PartDef[] = []): number {
    const partBase = parts.length ? this.parts.length / 4 : 0; for (const p of parts) this.parts.push(...p.pivot, PART_KIND[p.kind], p.radius ?? 0.3, 0, 0, 0);
    this.models.push({ id, moves: [], fine: null, late: true, later: false, lods: [], lodDist: [], maxDist, partBase, radius: 0, cy: 0, r: 0, foot: 0, top: 0, shadow: 0, standIn: false, list: [], inst: new Uint32Array(0), dyn0: 0, dynN: 0, draws: [], hidden: false, blends: true, cells: new Float32Array(0), box: new Int32Array(0), flat: NOWHERE, far: 0, about: [] }); return this.models.length - 1;
  }
  /** Its shape, any time after `finish`, out of materials that were there from the start. */
  fill(model: number, geo: Geo): void {
    const m = this.models[model]!; if (!m.late || m.lods.length) return; const p = packed(geo), u = new Uint16Array(p.buf), lo = p.min[1], hi = p.max[1]; for (let i = 12; i < u.length; i += 14) if (u[i]! >= uploadedMats) { console.error(`model ${m.id} uses a material that was defined too late`); return; }
    m.cy = (lo + hi) / 2; m.r = p.r; m.foot = lo; m.top = hi; m.radius = Math.hypot(p.r, (hi - lo) / 2); m.lods = [meshes(this.device, p)]; const add: pc.MeshInstance[][] = [[], [], []]; this.drawn(m, add); this.r.gLayer.addMeshInstances(add[0]!, true);
  }
  /** Models without a shape of their own that can each show what has come loose from another one (cuts.ts). Before `finish`. */
  loosePieces(n: number): number[] { return Array.from({ length: n }, (_, k) => this.models.push({ id: `piece.${k}`, moves: [], fine: null, late: true, later: false, lods: [], lodDist: [], maxDist: 1e9, partBase: 0, radius: 2.4, cy: 1.8, r: 1, foot: 0, top: 3.6, shadow: 90, standIn: false, list: [], inst: new Uint32Array(0), dyn0: 0, dynN: 0, draws: [], hidden: false, blends: false, cells: new Float32Array(0), box: new Int32Array(0), flat: NOWHERE, far: 0, about: [] }) - 1); }
  /** Models that can be given another shape at any time (app/damage.ts), with up to `parts` moving parts. They move in reserved slots. Before `finish`. */
  moulds(id: string, n: number, parts: number): number[] { return Array.from({ length: n }, (_, k) => { const partBase = this.parts.length / 4; for (let i = 0; i < parts * 8; i++) this.parts.push(0); return this.models.push({ id: `${id}.${k}`, moves: [], fine: null, late: false, later: false, lods: [], lodDist: [], maxDist: 0, partBase, radius: 0, cy: 0, r: 0, foot: 0, top: 0, shadow: 0, standIn: false, list: [], inst: new Uint32Array(0), dyn0: 0, dynN: 0, draws: [], hidden: false, blends: true, cells: new Float32Array(0), box: new Int32Array(0), flat: NOWHERE, far: 0, about: [], room: parts }) - 1; }); }
  /** Another shape for such a model, out of materials that were there from the start; without any it is empty again. */
  recast(model: number, lods: readonly PackedGeo[], o: ModelOpts = {}): void {
    const m = this.models[model]!, old = m.lods, layers = [this.r.gLayer, ...this.r.shadowLayers], drop: pc.MeshInstance[][] = [[], [], []], p0 = lods[0], f: number[] = [];
    for (const p of lods) { const u = new Uint16Array(p.buf); for (let i = 12; i < u.length; i += 14) if (u[i]! >= uploadedMats) { console.error(`model ${m.id} uses a material that was defined too late`); return; } if (p !== p0) sameParts(m.id, p, p0!); }
    if (p0 && p0.parts.length > m.room!) { console.error(`model ${m.id} has ${p0.parts.length} moving parts, there is room for ${m.room}`); return; }
    for (const d of m.draws) drop[d.view]!.push(d.mi); layers.forEach((l, i) => { if (drop[i]!.length) l.removeMeshInstances(drop[i]!, true); }); for (const { mi } of m.draws) { (mi as unknown as { clearShaders(): void }).clearShaders(); mi.destroy(); } m.draws = [];
    const gone = new Set<{ destroy(): void }>(); for (const l of old) for (const q of partsOf(l)) { gone.add(q.vertexBuffer); gone.add(q.indexBuffer[0]!); } for (const b of gone) b.destroy(); m.lods = []; if (!p0) return;
    for (const p of p0.parts) f.push(...def(p)); if (f.length) this.partBuf.write(m.partBase * 16, new Float32Array(f), 0, f.length);
    const lo = p0.min[1], hi = p0.max[1]; m.moves = p0.parts; m.cy = (lo + hi) / 2; m.r = p0.r; m.foot = lo; m.top = hi; m.radius = Math.hypot(p0.r, (hi - lo) / 2); m.lodDist = o.lodDist ?? []; m.maxDist = o.maxDist ?? 520; m.shadow = o.shadow ?? 150;
    m.lods = lods.map((p) => meshes(this.device, p)); for (const l of m.lods) for (const q of partsOf(l)) q.incRefCount(); const add: pc.MeshInstance[][] = [[], [], []]; this.drawn(m, add); layers.forEach((l, i) => { if (add[i]!.length) l.addMeshInstances(add[i]!, true); });
  }
  /** Models of which something has come loose. They stay on the chip as they are until it is back. */ private readonly sawn = new Set<Model>();
  private readonly kept = new Map<number, { from: number; ib: pc.IndexBuffer; ranges: readonly Int32Array[]; levels: number }>();
  /**
   * Takes triangles out of a model and shows those of its finest level as the piece `into`, from the same vertices. Each of `ranges`: for every level the first index and the count of solid triangles, then the same of those with
   * holes, all even. The indices are moved on the chip, nobody else has them any more: one buffer keeps all of them, the finest level first, and empty triangles take their places.
   */
  cutOut(from: number, into: number, ranges: readonly Int32Array[], levels: number): void {
    const src = this.models[from]!, dst = this.models[into]!, one = src.lods[0], any = one?.solid ?? one?.cut; if (!any || this.kept.has(into) || src.shelf?.from) return; const count = (l: number, k: number): number => ranges.reduce((n, r) => n + r[l * 4 + k]!, 0), wide = (l: number): number => { const q = src.lods[l]; return ((q?.solid ?? q?.cut)?.indexBuffer[0] as pc.IndexBuffer & Chip | undefined)?.bytesPerIndex ?? 0; }; let bytes = 0; for (let l = 0; l < levels; l++) bytes += (count(l, 1) + count(l, 3)) * wide(l); if (!bytes) return;
    const ib = new pc.IndexBuffer(this.device, any.indexBuffer[0]!.getFormat(), bytes / wide(0), pc.BUFFER_STATIC), chip = (ib as unknown as Chip).impl; chip.usageFlags |= GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST; chip.allocate(this.device, bytes); this.sawn.add(src); this.kept.set(into, { from, ib, ranges, levels }); this.move(into, true);
    const mesh = (base: number, k: number): pc.Mesh | null => { if (!k) return null; const m = new pc.Mesh(this.device); m.vertexBuffer = any.vertexBuffer; m.indexBuffer[0] = ib; m.primitive[0] = { ...any.primitive[0]!, base, count: k }; m.aabb = any.aabb; m.incRefCount(); return m; }, a = count(0, 1), solid = mesh(0, a);
    dst.lods = [{ solid, opaque: solid, cabin: null, hall: null, way: null, cut: mesh(a, count(0, 3)), tris: (a + count(0, 3)) / 3 }]; const add: pc.MeshInstance[][] = [[], [], []]; this.drawn(dst, add); this.hand(add);
  }
  private move(into: number, out: boolean): void {
    const q = this.kept.get(into)!, lods = this.models[q.from]!.lods, gpu = (this.device as unknown as { wgpu: GPUDevice }).wgpu, e = gpu.createCommandEncoder(), keep = (q.ib as unknown as Chip).impl.buffer, empty: [GPUBuffer, number, number][] = []; let at = 0;
    for (let l = 0; l < q.levels; l++) for (const k of [0, 2]) { const ib = (k ? lods[l]?.cut : lods[l]?.solid)?.indexBuffer[0] as unknown as Chip | undefined; if (ib) for (const r of q.ranges) { const w = ib.bytesPerIndex, a = r[l * 4 + k]! * w, n = r[l * 4 + k + 1]! * w, b = ib.impl.buffer; if (!n) continue; if (out) { e.copyBufferToBuffer(b, a, keep, at, n); empty.push([b, a, n]); } else e.copyBufferToBuffer(keep, at, b, a, n); at += n; } }
    gpu.queue.submit([e.finish()]); for (const [b, a, n] of empty) gpu.queue.writeBuffer(b, a, new Uint8Array(n));
  }
  /** Back into the model they came from. */
  putBack(into: number): void {
    const q = this.kept.get(into); if (!q) return; this.move(into, false); this.kept.delete(into); if (![...this.kept.values()].some((o) => o.from === q.from)) { this.sawn.delete(this.models[q.from]!); this.seat.late = true; } const m = this.models[into]!, drop: pc.MeshInstance[][] = [[], [], []]; for (const d of m.draws) drop[d.view]!.push(d.mi); [this.r.gLayer, ...this.r.shadowLayers].forEach((l, i) => { if (drop[i]!.length) l.removeMeshInstances(drop[i]!, true); });
    for (const { mi } of m.draws) { (mi as unknown as { clearShaders(): void }).clearShaders(); mi.destroy(); } m.draws = []; m.lods = []; q.ib.destroy();
  }
  /** One moving thing may have a level finer than all others: the slot of the vehicle that the visitor drives, and how much of it is drawn that way (app/finest.ts). Only in the picture: its shadow stays that of the ordinary levels. */
  readonly best = { slot: -1, share: 0 };
  /** The finest level of a model, any time after `finish`, out of materials that were there from the start and with moving parts that the near level has too. */
  refine(model: number, p: PackedGeo): void {
    const m = this.models[model]!; if (m.fine || m.shelf?.from || !m.lods.length) return; const u = new Uint16Array(p.buf); for (let i = 12; i < u.length; i += 14) if (u[i]! >= uploadedMats) { console.error(`model ${m.id} uses a material that was defined too late`); return; }
    sameParts(m.id, p, { ...p, parts: m.moves }); m.fine = meshes(this.device, p); const add: pc.MeshInstance[][] = [[], [], []]; this.draw(m, m.fine, m.lods.length, 1, add); this.r.gLayer.addMeshInstances(add[0]!, true);
  }
  /** Holds the `k`th lift of a model at a height, now and in the last frame; `null`: it goes by its timetable again; 'gone': it is not drawn. */
  lift(model: number, k: number, at: readonly [now: number, before: number] | null | 'gone'): void { const o = this.models[model]!.partBase * 4 + k * 8 + 6, f = this.held; f[0] = at === 'gone' ? -1 : at ? at[0] + 1 : 0; f[1] = at && at !== 'gone' ? at[1] + 1 : 0; this.partBuf.write(o * 4, f, 0, 2); }
  private partBuf!: pc.StorageBuffer; private readonly held = new Float32Array(2);

  /** Add a permanent instance. Returns its slot, usable with `poke`. */
  place(model: number, p: Placement): number {
    const i = this.alloc(1); this.write(i, p); this.models[model]!.list.push(i); return i;
  }
  /** Reserve consecutive slots at the end for objects that move. Call after all `place` calls. */
  reserve(count: number): number { const i = this.alloc(count); if (!this.dynStart) this.dynStart = i; return i; }
  /** Places, out of sight for now, for what comes when everything else has long been there. Before the first `reserve`. */
  spare(count: number): number { const i = this.alloc(count); for (let k = 0; k < count; k++) this.write(i + k, { x: 0, y: -100, z: 0, yaw: 0 }); return i; }
  /** Such a model, without moving parts, and its instances in spare places from `first` on; without any it can be used with `setDynamic`. */
  join(id: string, lods: PackedGeo[], o: ModelOpts, first: number, list: readonly Placement[]): number {
    const k = this.addModel(id, lods, o), md = this.models[k]!; list.forEach((p, i) => { this.write(first + i, p); this.poke(first + i); md.list.push(first + i); }); const add: pc.MeshInstance[][] = [[], [], []]; this.ready(md, add); this.hand(add); if (md.shelf) this.seat.late = true; return k;
  }
  private alloc(c: number): number {
    while ((this.n + c) * 16 > this.f.length) { const g = new Float32Array(this.f.length * 2); g.set(this.f); this.f = g; this.u = new Uint32Array(g.buffer); }
    const i = this.n; this.n += c; return i;
  }
  private write(i: number, p: Placement): void {
    const o = i * 16, f = this.f, sx = p.sx ?? 1;
    f[o] = p.x; f[o + 1] = p.y; f[o + 2] = p.z; f[o + 3] = p.yaw; f[o + 4] = p.x; f[o + 5] = p.y; f[o + 6] = p.z; f[o + 7] = p.yaw;
    f[o + 8] = sx; f[o + 9] = p.sy ?? sx; f[o + 10] = p.pitch ?? 0; f[o + 11] = p.drop ?? 0; this.u[o + 12] = p.tint ?? 0xffffff; this.u[o + 13] = (p.bits ?? 0) >>> 0; f[o + 14] = p.seed ?? 0.5; f[o + 15] = p.arc ?? 0;
  }
  /** Direct access for per-frame writers (vehicles, signals). 16 words per slot. */
  get floats(): Float32Array { return this.f; }
  get uints(): Uint32Array { return this.u; }
  private readonly dirty: number[] = [];
  /** Mark a static slot as changed (for example a signal lamp). */
  poke(i: number): void { this.dirty.push(i); }
  /** Uploads what has changed: slots that lie close together in one go, those far apart on their own. */
  private changed(): void {
    const l = this.dirty.sort((a, b) => a - b); for (let k = 0; k < l.length; ) { const a = l[k]!; let b = a; while (k < l.length && l[k]! - b <= 48) b = l[k++]!; this.insts.write(a * 64, this.f, a * 16, (b - a + 1) * 16); } l.length = 0;
  }
  /** Uploads everything that models draw out of reserved slots in this frame, neighbours in one go: it moves. All other slots are as they were. */
  private moved(): void {
    const l = this.runs; let n = 0; for (const m of this.models) if (m.dynN) l[n++] = m.dyn0 * SPAN + m.dynN; const s = l.subarray(0, n).sort(); // (the first slot and how many, in one number that sorts fast)
    for (let k = 0; k < n; ) { const a = Math.floor(s[k]! / SPAN); let b = a; for (; k < n; k++) { const c = Math.floor(s[k]! / SPAN); if (c > b + 48 && b > a) break; b = Math.max(b, c + (s[k]! % SPAN)); } this.insts.write(a * 64, this.f, a * 16, (b - a) * 16); }
  }
  private readonly runs = new Float64Array(2 ** 14);
  /** One of its instances goes up to `by` metres farther from where it was placed than it is looked for (knocked.ts), or less again. */
  stray(model: number, slot: number, by: number): void { const m = this.models[model]; if (!m) return; for (let q = 0; q < m.cells.length; q += 6) { const a = m.cells[q + 4]!, b = m.cells[q + 5]!; for (let k = a; k < b; k++) if (m.inst[k] === slot) { m.cells[q + 3]! += by; m.box[q / 6] = -1; return; } } }
  hides(model: number): boolean { return model >= 0 && this.models[model]!.hidden; }
  /** How much of a moving thing is there: below 1 only some of its pixels are drawn. */
  setThere(slot: number, share: number): void { this.there[slot - this.dynStart] = share; }
  setHidden(model: number, on: boolean): void { this.models[model]!.hidden = on; }

  async finish(): Promise<void> {
    if (!this.dynStart) this.dynStart = this.n;
    this.insts = storage(this.device, this.f.subarray(0, this.n * 16));
    this.visData = new Uint32Array(this.n * (VIEWS + 1) + 1024); this.vis = storage(this.device, this.visData.byteLength); this.lodTmp = new Uint8Array(this.n * 2); this.live = new Uint32Array(this.n * 2); this.there = new Float32Array(this.n - this.dynStart + 1).fill(1);
    if (this.n >= 1 << 20) console.error('too many things for the 20 bits of a slot, see some.wgsl');
    const partBuf = this.partBuf = storage(this.device, new Float32Array(this.parts.length ? this.parts : [0, 0, 0, 0]));
    for (const m of this.mats) { m.setParameter('insts', this.insts); m.setParameter('visIdx', this.vis); m.setParameter('partDefs', partBuf); }
    await this.show(this.models);
  }
  /** Hands models over to the layers, one draw for every level, view and kind of surface. */
  private async show(models: readonly Model[]): Promise<void> {
    const add: pc.MeshInstance[][] = [[], [], []]; for (const md of models) { this.ready(md, add); const r = rest(); if (r) await r; } this.hand(add);
  }
  private ready(md: Model, add: pc.MeshInstance[][]): void { this.group(md); md.blends = (md.shelf?.all ?? md.lods).length > 1 || md.maxDist < 1e9; this.drawn(md, add); }
  private hand(add: pc.MeshInstance[][]): void { [this.r.gLayer, ...this.r.shadowLayers].forEach((l, i) => l.addMeshInstances(add[i]!, true)); }
  /** Where the shapes were last chosen for, and how often that has begun. */ private seat = { x: Infinity, z: Infinity, turn: 0, /** something has joined since */ late: false };
  /** Brings the shapes from the shelf that can be seen from around here, and takes the others off the chip. A few at a time while somebody walks, so that no frame waits for it. */
  async stock(x: number, z: number, /** only what can be seen from this very place, and not what is farther away than this: the rest comes as soon as there are frames */ first = 0): Promise<void> {
    const s = this.seat, turn = ++s.turn, step = !first && Math.hypot(x - s.x, z - s.z) < 4 * AROUND ? STEP : 24; s.x = x; s.z = z; s.late = false; this.veiled = first > 0;
    const todo = this.models.filter((m) => m.shelf && !this.sawn.has(m)).map((m) => ({ m, h: m.shelf!, k: this.least(m, x, z, first) })).filter((q) => q.k !== q.h.from).sort((a, b) => b.k - b.h.from - (a.k - a.h.from)); // what goes makes room first
    for (let i = 0; i < todo.length; i += step) {
      const some = todo.slice(i, i + step), got = await Promise.all(some.map(({ h, k }) => Promise.all(h.all.slice(k, h.from).map((q) => q.take())).catch((err: unknown) => { console.warn('a shape did not come back:', err); return null; }))); if (turn !== s.turn) return;
      some.forEach(({ m, k }, j) => { if (got[j] && !this.sawn.has(m)) this.swap(m, k, got[j]!); });
    }
  }
  /** All levels of these models, whatever is near: what moves can be anywhere the next moment. */
  async bring(models: readonly number[]): Promise<void> {
    await Promise.all(models.map(async (k) => { const m = this.models[k]!, h = m.shelf, from = h?.from; if (!h || !from) return; const got = await Promise.all(h.all.slice(0, from).map((q) => q.take())).catch((err: unknown) => { console.warn('a shape did not come:', err); return null; }); if (got && h.from === from) this.swap(m, 0, got); }));
  }
  /** Nobody sees anything yet: what the first picture does not show has time. */ private veiled = false; reveal(): void { if (this.veiled) { this.veiled = false; this.seat.late = true; } }
  /** The finest level of a model that anybody within AROUND of a place could see; the number of its levels if it is out of sight. Whatever moves counts as near. */
  private least(m: Model, x: number, z: number, first: number): number {
    const f = this.f, { all, dist } = m.shelf!; if (!m.list.length) return first && m.later ? Math.min(1, all.length - 1) : 0; let k = all.length;
    for (const i of m.list) {
      const o = i * 16, s = f[o + 8]!, R = m.radius * Math.max(s, f[o + 9]!), d = Math.hypot(f[o]! - x, f[o + 2]! - z) - (first ? 0 : AROUND); if ((!m.standIn && d > m.maxDist / SHARPEST + R) || (first && d - R > first)) continue;
      const near = (Math.max(0, d - R * 0.5) * SHARPEST) / Math.max(s, 0.5); let l = 0; while (l < all.length - 1 && near > dist[l]! * (1 + (m.soft ?? BLEND))) l++; if (l < k) k = l; if (!k) break;
    }
    return k;
  }
  /** A model with its levels from the `k`th on; `more` are those that were not there yet. */
  private swap(m: Model, k: number, more: PackedGeo[]): void {
    const h = m.shelf!, gone = m.lods.slice(0, Math.max(0, k - h.from)), layers = [this.r.gLayer, ...this.r.shadowLayers], add: pc.MeshInstance[][] = [[], [], []], drop: pc.MeshInstance[][] = [[], [], []];
    for (const d of m.draws) drop[d.view]!.push(d.mi); layers.forEach((l, i) => { if (drop[i]!.length) l.removeMeshInstances(drop[i]!, true); });
    const fresh = more.map((p) => meshes(this.device, p, h.cuts)); for (const l of fresh) for (const q of partsOf(l)) q.incRefCount(); // (or the buffers would go with the first thing that draws them)
    m.lods = [...fresh, ...m.lods.slice(gone.length)]; m.lodDist = h.dist.slice(k); h.from = k; for (const { mi } of m.draws) { (mi as unknown as { clearShaders(): void }).clearShaders(); mi.destroy(); } m.draws = []; this.drawn(m, add); layers.forEach((l, i) => { if (add[i]!.length) l.addMeshInstances(add[i]!, true); });
    const old = new Set<{ destroy(): void }>(); for (const l of gone) for (const q of partsOf(l)) { old.add(q.vertexBuffer); old.add(q.indexBuffer[0]!); } for (const b of old) b.destroy();
  }
  /** What draws a model, for each of the views. */
  private drawn(md: Model, add: pc.MeshInstance[][]): void {
      md.lods.forEach((l, lod) => this.draw(md, l, lod, md.shadow > 0 ? VIEWS : 1, add));
  }
  private draw(md: Model, l: Level, lod: number, views: number, add: pc.MeshInstance[][]): void {
      [l.opaque, l.cut, l.cabin, l.hall, l.way].forEach((main, k) => {
        for (let view = 0; view < views; view++) {
          const mesh = !view ? main : k === 0 ? l.solid : k === 1 ? l.cut : null, first = Math.min(md.lods.length - 1, 1); if (!mesh || (view && lod < first) || (view === 1 && lod > first)) continue;
          const mi = new pc.MeshInstance(mesh, this.mats[k]!, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false;
          mi.setParameter('visBase', 0); mi.setParameter('partBase', md.partBase);
          // solid surfaces have a shader of their own for what is there in part, because dropping pixels costs all the others their early test of depth
          md.draws.push({ mi, view, lod, base: 0, part: k === 0 ? 0 : 2 }); add[view]!.push(mi); if (view === 1 || k || !md.blends) continue;
          const half = new pc.MeshInstance(mesh, this.mats[5]!, new pc.GraphNode()); half.cull = false; half.setInstancing(true as any); (half as any).instancingCount = 0; half.visible = false; half.setParameter('visBase', 0); half.setParameter('partBase', md.partBase); md.draws.push({ mi: half, view, lod, base: 0, part: 1 }); add[view]!.push(half);
        }
      });
  }

  /** Tell a model which reserved slots it should draw this frame. Slots must be consecutive. */
  setDynamic(model: number, first: number, count: number): void { const m = this.models[model]!; m.dyn0 = first; m.dynN = count; if (m.far === 2) m.far = 1; }

  /** Sort a model's fixed instances into patches of the city, so that far or hidden ones are skipped together. */
  private group(m: Model): void {
    // patch and slot in one number, which a typed array sorts far faster than pairs: there are hundreds of thousands
    const f = this.f, S = PATCH, MOST = 2 ** 20, n = m.list.length, l = new Float64Array(n), cells: number[] = [], boxes: number[] = []; for (let k = 0; k < n; k++) { const i = m.list[k]!; l[k] = ((Math.floor(f[i * 16]! / S) + 2048) * 4096 + Math.floor(f[i * 16 + 2]! / S) + 2048) * MOST + i; } l.sort();
    const inst = (m.inst = new Uint32Array(n)), of = new Uint32Array(n); for (let k = 0; k < n; k++) { of[k] = Math.floor(l[k]! / MOST); inst[k] = l[k]! - of[k]! * MOST; }
    for (let a = 0; a < n; ) {
      let b = a; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (; b < n && of[b] === of[a]; b++) { const o = inst[b]! * 16; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, f[o + k]!); hi[k] = Math.max(hi[k]!, f[o + k]!); } }
      const c = [0, 1, 2].map((k) => (lo[k]! + hi[k]!) / 2); let r = 0;
      for (let q = a; q < b; q++) { const o = inst[q]! * 16, s = Math.max(f[o + 8]!, f[o + 9]!); r = Math.max(r, Math.hypot(f[o]! - c[0]!, f[o + 1]! + m.cy * f[o + 9]! - c[1]!, f[o + 2]! - c[2]!) + m.radius * s); }
      cells.push(c[0]!, c[1]!, c[2]!, r, a, b); boxes.push(this.boxed(m, of[a]!, a, b)); a = b;
    }
    m.cells = new Float32Array(cells); m.box = new Int32Array(boxes); this.outlook.x = Infinity;
  }
  /** The boxes that small things share, by patch and height. */ private readonly shared = new Map<number, number>();
  /** The box for a patch of a model. Nothing for small things up on walls and roofs: they are never drawn from far away. */
  private boxed(m: Model, patch: number, a: number, b: number): number {
    const un = this.r.unseen, f = this.f, [u0, v0, u1, v1] = m.flat; if (!un.pass) return -1; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, big = 0;
    for (let q = a; q < b; q++) {
      const o = m.inst[q]! * 16, x = f[o]!, y = f[o + 1]!, z = f[o + 2]!, s = f[o + 8]!, sy = f[o + 9]!, R = m.radius * Math.max(s, sy), c = Math.cos(f[o + 3]!), d = Math.sin(f[o + 3]!); big = Math.max(big, (u1 - u0) * s, (v1 - v0) * s);
      if (m.moves.length || f[o + 10] || f[o + 11]) { const h = y + m.cy * sy; x0 = Math.min(x0, x - R); x1 = Math.max(x1, x + R); y0 = Math.min(y0, h - R); y1 = Math.max(y1, h + R); z0 = Math.min(z0, z - R); z1 = Math.max(z1, z + R); continue; } // (it leans, or something of it turns)
      for (let k = 0; k < 4; k++) { const u = (k & 1 ? u1 : u0) * s, v = (k & 2 ? v1 : v0) * s, X = x + u * c + v * d, Z = z + v * c - u * d; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); } y0 = Math.min(y0, y + m.foot * sy); y1 = Math.max(y1, y + m.top * sy);
    }
    if (big > SMALL) return un.add([x0, y0, z0, x1, y1, z1]);
    const px = (Math.floor(patch / 4096) - 2048) * PATCH, pz = ((patch % 4096) - 2048) * PATCH, tier = TIERS.findIndex((h) => y1 <= h); if (tier < 0 || y0 > 4 || y0 < -1 || x0 < px - OVER || z0 < pz - OVER || x1 > px + PATCH + OVER || z1 > pz + PATCH + OVER) return -1;
    const k = patch * 4 + tier; let i = this.shared.get(k); if (i === undefined) this.shared.set(k, (i = un.add([px - OVER, -1, pz - OVER, px + PATCH + OVER, TIERS[tier]!, pz + PATCH + OVER]))); return i;
  }

  /** Where the models that are out of reach were last told apart from the others. */ private readonly outlook = { x: Infinity, z: Infinity };
  /** Most of a large town is farther away than it is ever drawn: that is passed over until somebody has gone MARGIN metres. */
  private lookAbout(x: number, z: number): void {
    this.outlook.x = x; this.outlook.z = z;
    for (const m of this.models) {
      const D = Math.max(m.maxDist / 0.8, m.standIn ? m.shadow : 0) + MARGIN, c = m.cells, l = m.about; l.length = 0; for (let q = 0; q < c.length; q += 6) { const dx = c[q]! - x, dz = c[q + 2]! - z, R = D + c[q + 3]!; if (dx * dx + dz * dz <= R * R) l.push(q); } m.far = l.length ? 0 : m.far || 1;
    }
  }

  /** Cull, choose LODs, upload. `planes` = 5 inward world-space planes (left, right, bottom, top, near) as [nx, ny, nz, d]. */
  update(cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, casc: { x: number; z: number; r: number }[]): void {
    if (!this.veiled && (this.seat.late || Math.hypot(cam.x - this.seat.x, cam.z - this.seat.z) > AROUND / 2)) void this.stock(cam.x, cam.z); if (!(Math.hypot(cam.x - this.outlook.x, cam.z - this.outlook.z) < MARGIN)) this.lookAbout(cam.x, cam.z);
    const views = Math.min(VIEWS, 1 + this.r.sunShadows); // main view and the shadow maps that are drawn
    const unseen = this.r.unseen, f = this.f, V = this.visData, tmp = this.lodTmp, live = this.live, cnt = this.cnt, off = this.off; let top = 0, tris = 0, inst = 0, n = 0;
    const put = (entry: number | null, level: number, part: boolean): void => { if (entry === null) return; const at = level * 2 + (part ? 1 : 0); live[n] = entry; tmp[n++] = at; cnt[at]!++; };
    for (const m of this.models) {
      if (m.far) { if (m.far === 2 && !m.dynN) continue; m.far = 2; }
      const L = m.lods.length, cells = m.cells, about = m.about, C = m.hidden || !L ? 0 : about.length;
      for (let view = 0; view < views; view++) {
        if (view > 0 && m.shadow <= 0) continue;
        const all = view === 0 && m.fine ? L + 1 : L; for (let l = 0; l < all * 2; l++) cnt[l] = 0; const given = view === 0 && this.giving.length > 0 && m.radius < 1;
        const c = view > 0 ? casc[view - 1]! : null, maxD = view === 0 ? m.maxDist / lodScale : Math.min(m.standIn ? Infinity : m.maxDist / lodScale, view === 1 ? 60 : m.shadow); n = 0;
        // the first map with one level for all, so that nothing changes there; the second changes as softly as the picture. Both make do with the next coarser level
        const first = c ? Math.min(L - 1, 1) : 0, last = view === 1 ? 0 : L - 1 - first;
        // the last round takes the moving instances, which have no cell
        for (let t = 0; t <= C; t++) {
          let a = m.dyn0, b = m.dyn0 + (m.hidden || !L ? 0 : m.dynN), fixed = false;
          if (t < C) {
            const q = about[t]!, x = cells[q]!, y = cells[q + 1]!, z = cells[q + 2]!, R = cells[q + 3]!, dx = x - cam.x, dz = z - cam.z; if (dx * dx + dz * dz > (maxD + R) * (maxD + R)) continue;
            if (c) { const ex = x - c.x, ez = z - c.z, rr = c.r + R + m.cy * 1.5; if (ex * ex + ez * ez > rr * rr) continue; }
            else { let out = false; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -R) { out = true; break; } if (out) continue; }
            if (view === 0 && unseen.hides(m.box[q / 6]!)) continue; a = cells[q + 4]!; b = cells[q + 5]!; fixed = true;
          }
          for (let k = a; k < b; k++) {
            const i = fixed ? m.inst[k]! : k, o = i * 16, x = f[o]!, z = f[o + 2]!, s = f[o + 8]!, R = m.radius * Math.max(s, f[o + 9]!), dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz; if (d2 > (maxD + R) * (maxD + R)) continue;
            const y = f[o + 1]! + m.cy * f[o + 9]!;
            if (c) { const ex = x - c.x, ez = z - c.z, rr = c.r + R + m.cy * 1.5; if (ex * ex + ez * ez > rr * rr) continue; }
            else { let out = false; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -R) { out = !(this.u[o + 13]! & LOOSE) || planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -R - m.cy * 2; if (out) break; } if (out) continue; } // (the middle of what lies on its side is not above its origin)
            const dy = y - cam.y, d = Math.max(0, Math.sqrt(d2 + dy * dy) - R * 0.5) * lodScale / Math.max(s, 0.5);
            let l = 0; while (l < last && d > m.lodDist[l]!) l++;
            let up = coming(maxD, R, Math.sqrt(d2), m.standIn ? CHANGE : RISE) * (fixed ? 1 : this.there[i - this.dynStart]!); if (given && !fixed) for (const g of this.giving) if ((x - g.x) ** 2 + (z - g.z) ** 2 < 0.3) up *= g.share;
            if (all > L && !fixed && i === this.best.slot) { const k = this.best.share; put(some(i, k, false), L, k < 1); put(some(i, k, true), l, true); continue; }
            if (view === 1 || !m.blends) { if (up > 0) put(i, first + l, false); continue; }
            if (up < 1) { put(some(i, up, false), first + l, true); continue; }
            const soft = m.soft ?? BLEND, near = l < last && d > m.lodDist[l]! * (1 - soft) ? l : l > 0 && d < m.lodDist[l - 1]! * (1 + soft) ? l - 1 : -1; // (the nearer one of the two that share it)
            if (near < 0) { put(i, first + l, false); continue; }
            const share = (d / m.lodDist[near]! - 1 + soft) / (2 * soft), a = some(i, share, true), b = some(i, share, false); put(a, first + near, a !== i); put(b, first + near + 1, b !== i);
          }
        }
        for (let l = 0; l < all * 2; l++) { off[l] = top; top += cnt[l]!; }
        for (const d of m.draws) if (d.view === view) { const a = d.lod * 2 + (d.part === 1 ? 1 : 0), k = cnt[a]! + (d.part === 2 ? cnt[a + 1]! : 0); if (d.mi.visible !== k > 0) d.mi.visible = k > 0; if (k > 0) { (d.mi as any).instancingCount = k; if (d.base !== off[a]) d.mi.setParameter('visBase', (d.base = off[a]!)); } }
        for (let l = 0; l < all; l++) { const k = cnt[l * 2]! + cnt[l * 2 + 1]!; tris += k * (m.lods[l] ?? m.fine!).tris; if (view === 0) inst += k; }
        for (let k = 0; k < n; k++) V[off[tmp[k]!]!++] = live[k]!;
      }
    }
    if (top) upload(this.vis, V, 0, top);
    this.moved(); if (this.dirty.length) this.changed();
    this.stats.instances = inst; this.stats.triangles = tris;
  }
}
