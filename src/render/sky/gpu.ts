/** Small helpers around PlayCanvas compute: shader + parameters + dispatch size, 3-D storage targets, float textures. */
import * as pc from 'playcanvas';

export type ParamValue = Parameters<pc.Compute['setParameter']>[1] | pc.Texture | pc.TextureView | pc.StorageBuffer | Float32Array;

export interface KernelOptions {
  includes: Map<string, string>;
  defines?: Record<string, string>;
  /** Format of a write-only 3-D storage texture called `outTex` at group 0 binding 0 (PlayCanvas only reflects 2-D ones). */
  volumeOut?: number;
}

export function kernel(device: pc.GraphicsDevice, name: string, source: string, o: KernelOptions): pc.Compute {
  const computeBindGroupFormat = o.volumeOut === undefined ? undefined
    : new pc.BindGroupFormat(device, [new pc.BindStorageTextureFormat('outTex', o.volumeOut, pc.TEXTUREDIMENSION_3D, true, false)]);
  const shader = new pc.Shader(device, {
    name: `sky-${name}`, shaderLanguage: pc.SHADERLANGUAGE_WGSL, cshader: source,
    cincludes: o.includes, cdefines: new Map(Object.entries(o.defines ?? {})),
    ...(computeBindGroupFormat ? { computeBindGroupFormat } : {}),
  });
  return new pc.Compute(device, shader, `sky-${name}`);
}

export function bind(c: pc.Compute, params: Record<string, ParamValue>): pc.Compute {
  for (const k in params) c.setParameter(k, params[k] as never);
  return c;
}

interface TexOptions { w: number; h: number; d?: number; layers?: number; mips?: boolean; format?: number; repeat?: boolean; repeatU?: boolean; nearestMip?: boolean }

export function storageTexture(device: pc.GraphicsDevice, name: string, o: TexOptions): pc.Texture {
  const wrap = o.repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE;
  return new pc.Texture(device, {
    name, width: o.w, height: o.h, format: o.format ?? pc.PIXELFORMAT_RGBA16F, storage: true, mipmaps: !!o.mips,
    ...(o.d ? { volume: true, depth: o.d } : {}), ...(o.layers ? { arrayLength: o.layers } : {}),
    minFilter: o.mips ? (o.nearestMip ? pc.FILTER_LINEAR_MIPMAP_NEAREST : pc.FILTER_LINEAR_MIPMAP_LINEAR) : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: o.repeatU ? pc.ADDRESS_REPEAT : wrap, addressV: wrap, addressW: wrap,
  });
}

/** Full mip chain of a texture that is written once (uses the engine's blit renderer). */
export function buildMips(device: pc.GraphicsDevice, t: pc.Texture): void {
  (device as unknown as { generateMipmaps(t: pc.Texture): void }).generateMipmaps(t);
}

/** A block of vec4f parameters shared by all shaders: names on both sides come from one list. */
export class ParamBlock<K extends string> {
  readonly data: Float32Array;
  constructor(readonly names: readonly K[]) { this.data = new Float32Array(names.length * 4); }
  set(k: K, x: number, y = 0, z = 0, w = 0): void {
    const i = this.names.indexOf(k) * 4;
    this.data[i] = x; this.data[i + 1] = y; this.data[i + 2] = z; this.data[i + 3] = w;
  }
  get(k: K): [number, number, number, number] {
    const i = this.names.indexOf(k) * 4, d = this.data;
    return [d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!];
  }
  wgsl(): string {
    return `uniform P: array<vec4f, ${this.names.length}>;\n${this.names.map((n, i) => `fn P_${n}() -> vec4f { return uniform.P[${i}]; }`).join('\n')}\n`;
  }
}
