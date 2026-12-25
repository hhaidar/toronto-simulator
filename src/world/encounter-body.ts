/**
 * Draws somebody who has a body and movements of their own (encounters.ts): fetched for the occasion, and let go afterwards. Drawn with the crowd's program, so that
 * is ready when they turn up; the poses of their clips are read here on the processor, for one person at a time.
 */
import * as pc from 'playcanvas';
import { peopleOf, readManifest, readParts, type PeopleAssets, type PersonModel } from './people-assets.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { levelsOf, type Packer } from '../render/bc.ts';
import { storage, tex2D, upload } from '../render/gpu.ts';
import { paintTable } from './looks.ts';
import { markEyes } from './eyes.ts';
import { fetchFile } from '../shared/at.ts';
import crowdSrc from '../render/wgsl/crowd.wgsl' with { type: 'text' };
import '../render/chunks.ts';

const LOD = [9, 26, 62], V32 = [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_UINT8, asInt: true }, { semantic: pc.SEMANTIC_ATTR11, components: 4, type: pc.TYPE_UINT8, normalize: true }];
/** Shape, movements and picture of somebody. */ export interface OwnBody { assets: PeopleAssets; person: PersonModel; meshes: pc.Mesh[]; picture: pc.Texture; /** where the crowd's clothes take other colours: nowhere */ wear: pc.Texture; paint: pc.Texture }

export class EncounterBody {
  private readonly f = new Float32Array(16); private readonly u = new Uint32Array(this.f.buffer); private readonly peds: pc.StorageBuffer; private readonly pal: [pc.StorageBuffer, pc.StorageBuffer]; private flip = 0; private readonly mat: pc.ShaderMaterial; private readonly mi: pc.MeshInstance[] = []; private fresh = true; private put = false;
  /** Skinning matrices of this frame, 12 numbers per bone, by rows. */ private readonly rows: Float32Array; /** Drawn in the last frame. */ triangles = 0;

  private constructor(private readonly device: pc.GraphicsDevice, private readonly r: Renderer, w: WorldBuffers, readonly own: OwnBody) {
    const B = own.assets.bones; this.rows = new Float32Array(B * 12); this.peds = storage(device, 64); this.pal = [storage(device, this.rows.byteLength), storage(device, this.rows.byteLength)]; const vis = storage(device, new Uint32Array(1));
    const m = (this.mat = wgslMaterial('Crowd', crowdSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aJoint: pc.SEMANTIC_ATTR10, aWeight: pc.SEMANTIC_ATTR11 }, cull: pc.CULLFACE_NONE })), bind: Record<string, any> = { frame: r.frame.buffer, peds: this.peds, pedVis: vis, peopleTex: own.picture, bones: B, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, palette: this.pal[0], palettePrev: this.pal[1], wearTex: own.wear, paintTex: own.paint }; for (const k in bind) m.setParameter(k, bind[k]);
    [r.gLayer, ...r.shadowLayers].forEach((l) => { const i = new pc.MeshInstance(own.meshes[0]!, m, new pc.GraphNode()); i.cull = false; i.setInstancing(true as any); (i as any).instancingCount = 1; i.visible = false; i.setParameter('visBase', 0); this.mi.push(i); l.addMeshInstances([i], true); });
    this.buffers = [this.peds, vis, ...this.pal];
  }
  private readonly buffers: pc.StorageBuffer[];

  /** Fetches `/assets/encounters/<id>` and gets it ready. The colours stay compressed on the chip. */
  static async fetch(device: pc.GraphicsDevice, r: Renderer, w: WorldBuffers, pack: Packer, id: string): Promise<EncounterBody> {
    const urls: string[] = [], got = async (path: string): Promise<string> => { const q = await fetchFile(path); if (!q.ok) throw new Error(`${path}: HTTP ${q.status}`); const u = URL.createObjectURL(await q.blob()); urls.push(u); return u; };
    try {
      const dir = `/assets/encounters/${id}`, [json, bin, webp] = await Promise.all(['json', 'bin', 'webp'].map((e) => got(`${dir}.${e}`))), place = { dir: '', at: (p: string): string => (p.endsWith('.json') ? json! : p.endsWith('.bin') ? bin! : webp!) }, m = await readManifest(place), assets = peopleOf(m, await readParts(m, place), place), person = assets.people[0]!;
      const image = await createImageBitmap(await (await fetch(webp!)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), picture = pack.pictures(`encounter ${id}`, [image], { wrap: true, aniso: 8 }); pack.rest(); image.close();
      const meshes = person.lods.map((l, lod) => {
        const n = l.vertexCount, buf = new ArrayBuffer(n * 32), F = new Float32Array(buf), I = new Int8Array(buf), U = new Uint8Array(buf);
        for (let i = 0; i < n; i++) { F.set(l.positions.subarray(i * 3, i * 3 + 3), i * 8); for (let k = 0; k < 3; k++) I[i * 32 + 12 + k] = Math.round(l.normals[i * 3 + k]! * 127); F[i * 8 + 4] = l.uvs[i * 2]!; F[i * 8 + 5] = l.uvs[i * 2 + 1]!; for (let k = 0; k < 4; k++) { U[i * 32 + 24 + k] = l.joints[i * 4 + k]!; U[i * 32 + 28 + k] = l.weights[i * 4 + k]!; } }
        if (!lod) markEyes(l, buf); // he blinks like everybody else
        const mesh = rawMesh(device, buf, V32, n, l.indices, [-1, 0, -1], [1, 2, 1]); mesh.incRefCount(); return mesh;
      });
      const none = new Float32Array(0); for (const l of person.lods) Object.assign(l, { positions: none, normals: none, uvs: none, joints: new Uint8Array(0), weights: new Uint8Array(0), indices: new Uint32Array(0) }); 
      // nothing of this picture is dyed; only the skin is known, see looks.wgsl
      const none3: [number, number, number] = [0, 0, 0], skin = (m as { skin?: [number, number, number] }).skin ?? [0.5, 0.27, 0.18], table = paintTable([{ top: { kind: 'none', mean: none3 }, legs: { kind: 'none', mean: none3 }, hair: null, skin, grey: 0 }]), wear = pack.array('plain wear', 4, 4, 1, levelsOf(4, 4), 'colour'), paint = tex2D(device, 'plain paint', table.length / 4, 1, pc.PIXELFORMAT_RGBA16F, { filter: false }); (paint.lock() as Uint16Array).set(Uint16Array.from(table, (v) => pc.FloatPacking.float2Half(v))); paint.unlock();
      return new EncounterBody(device, r, w, { assets, person, meshes, picture, wear, paint });
    } finally { for (const u of urls) URL.revokeObjectURL(u); }
  }
  /** Lets go of everything. */
  destroy(): void { [this.r.gLayer, ...this.r.shadowLayers].forEach((l, v) => l.removeMeshInstances([this.mi[v]!], true)); for (const i of this.mi) i.destroy(); this.mat.destroy(); for (const m of this.own.meshes) m.destroy(); for (const q of [this.own.picture, this.own.wear, this.own.paint]) q.destroy(); for (const b of this.buffers) b.destroy(); }

  /** Where they are in this frame. Returns the matrices to fill in. */
  place(x: number, y: number, z: number, yaw: number): Float32Array { const { f, u } = this, now = [x, y, z, yaw]; for (let k = 0; k < 4; k++) { f[4 + k] = this.fresh ? now[k]! : f[k]!; f[k] = now[k]!; } f[8] = 1; u[15] = this.fresh ? 0x80000000 : 0; /* no colours but those of the picture, see `Colours` in looks.ts */ this.fresh = false; this.put = true; return this.rows; }
  /** After they were placed; not placed, they are not to be seen. */
  draw(cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, casc: readonly { x: number; z: number; r: number }[]): void {
    this.triangles = 0; if (!this.put) { for (const m of this.mi) m.visible = false; this.fresh = true; return; } this.put = false; this.flip = 1 - this.flip; upload(this.pal[this.flip]!, this.rows, 0, this.rows.length); upload(this.peds, this.f, 0, 16); this.mat.setParameter('palette', this.pal[this.flip]!); this.mat.setParameter('palettePrev', this.pal[1 - this.flip]!);
    const x = this.f[0]!, y = this.f[1]! + 0.9, z = this.f[2]!, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z) * lodScale, l = d < LOD[0]! ? 0 : d < LOD[1]! ? 1 : d < LOD[2]! ? 2 : 3, list = this.own.meshes;
    this.mi.forEach((m, v) => {
      let see = true; if (!v) { for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -1.5) { see = false; break; } } else { const c = casc[v - 1]!; see = (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + 2) ** 2 && d < (v === 1 ? 50 : 110); }
      m.visible = see; if (!see) return; const mesh = list[Math.min(list.length - 1, !v ? l : v === 1 ? (d < 14 ? 1 : 2) : 3)]!; if (m.mesh !== mesh) m.mesh = mesh; this.triangles += mesh.primitive[0]!.count / 3;
    });
  }
}
