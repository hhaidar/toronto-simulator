/** Builds PlayCanvas ShaderMaterials from single .wgsl files holding a //VERTEX and a //FRAGMENT section. */
import * as pc from 'playcanvas';
import { assemble } from './gpu.ts';

/**
 * PlayCanvas declares every resource of a shader in both stages, so struct types used by storage buffers of one stage
 * must exist in the other as well. Copies whatever is missing.
 */
export function shareStructs(vs: string, fs: string): [string, string] {
  const structs = (src: string) => new Map([...src.matchAll(/^struct\s+(\w+)\s*\{[^}]*\}\s*;?/gm)].map((m) => [m[1]!, m[0]]));
  const S = [structs(vs), structs(fs)] as const, src = [vs, fs];
  const out = src.map((code, i) => {
    const other = src[1 - i]!, have = S[i]!, theirs = S[1 - i]!, add = new Map<string, string>();
    const need = (type: string) => { for (const [n, d] of theirs) if (!have.has(n) && !add.has(n) && new RegExp(`\\b${n}\\b`).test(type)) { add.set(n, ''); need(d.slice(d.indexOf('{'))); add.delete(n); add.set(n, d); } };
    for (const m of other.matchAll(/^\s*var<storage[^>]*>\s*\w+\s*:\s*([^;]+);/gm)) need(m[1]!);
    return [...add.values()].join('\n') + '\n' + code;
  });
  return [out[0]!, out[1]!];
}

export interface MatOpts { attributes: Record<string, string>; cull?: number; defines?: Record<string, string | number | boolean>; blend?: pc.BlendState; depthWrite?: boolean; depthTest?: boolean }

/** The first name that a source went by, together with what its corners are called. */ const known = new Map<string, string>();
export function wgslMaterial(name: string, src: string, o: MatOpts): pc.ShaderMaterial {
  const [, vs, fs] = src.split(/^\/\/VERTEX\s*$|^\/\/FRAGMENT\s*$/m);
  if (!vs || !fs) throw new Error(`${name}: expected //VERTEX and //FRAGMENT sections`);
  const [vertexWGSL, fragmentWGSL] = shareStructs(assemble(vs), assemble(fs));
  // the engine takes a program with another name for another one and compiles it again, though it is the same to the letter
  const like = `${src} ${JSON.stringify(o.attributes)}`, first = known.get(like) ?? name; known.set(like, first);
  const m = new pc.ShaderMaterial({ uniqueName: first, attributes: o.attributes, vertexWGSL, fragmentWGSL } as any);
  for (const k in o.defines) if (o.defines[k] !== false) m.setDefine(k, o.defines[k] === true ? '' : String(o.defines[k]));
  m.name = name; m.cull = o.cull ?? pc.CULLFACE_BACK;
  if (o.blend) m.blendState = o.blend;
  m.depthWrite = o.depthWrite ?? true;
  m.depthTest = o.depthTest ?? true;
  m.update();
  return m;
}

const NOTHING = new ArrayBuffer(0);
/** Interleaved mesh from raw arrays, or on the vertices of another one. `layout` maps semantics to component counts of 32-bit floats. The arrays may go afterwards: only the graphics chip keeps them. */
export function rawMesh(device: pc.GraphicsDevice, data: Float32Array | ArrayBuffer | pc.VertexBuffer, layout: { semantic: string; components: number; type?: number; normalize?: boolean; asInt?: boolean }[], vertexCount: number, indices: Uint32Array | Uint16Array, min: number[], max: number[], /** its triangles will be copied elsewhere on the chip */ copied = false): pc.Mesh {
  const whole = (v: ArrayBufferView) => (v.byteLength === v.buffer.byteLength ? v.buffer : v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)) as ArrayBuffer;
  const vertices = () => { const fmt = new pc.VertexFormat(device, layout.map((l) => ({ semantic: l.semantic, components: l.components, type: l.type ?? pc.TYPE_FLOAT32, normalize: l.normalize ?? false, asInt: l.asInt ?? false })) as any); return new pc.VertexBuffer(device, fmt, vertexCount, { data: data instanceof ArrayBuffer ? data : whole(data as Float32Array) } as any); };
  const vb = data instanceof pc.VertexBuffer ? data : vertices(), is32 = indices instanceof Uint32Array;
  const ib = new pc.IndexBuffer(device, is32 ? pc.INDEXFORMAT_UINT32 : pc.INDEXFORMAT_UINT16, indices.length, pc.BUFFER_STATIC, copied ? undefined : whole(indices)); if (copied) { (ib as unknown as { impl: { usageFlags: number } }).impl.usageFlags |= GPUBufferUsage.COPY_SRC; ib.setData(whole(indices)); }
  for (const b of [vb, ib]) (b as unknown as { storage: ArrayBuffer }).storage = NOTHING;
  const mesh = new pc.Mesh(device);
  mesh.vertexBuffer = vb; mesh.indexBuffer[0] = ib;
  mesh.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, count: indices.length, indexed: true } as any;
  mesh.aabb = new pc.BoundingBox(new pc.Vec3((min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, (min[2]! + max[2]!) / 2), new pc.Vec3((max[0]! - min[0]!) / 2, (max[1]! - min[1]!) / 2, (max[2]! - min[2]!) / 2));
  return mesh;
}
