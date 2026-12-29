/** Loads the packed photographic layers into GPU texture arrays. */
import { ask } from '../shared/ask.ts';
import * as pc from 'playcanvas';
import { TEX_LAYERS } from '../core/materials.ts';
import { at } from '../shared/at.ts';
import type { Packer } from '../render/bc.ts';
import type { Late } from '../render/late.ts';
import { letGo } from '../render/gpu.ts';
import type { FrameData } from '../render/frame.ts';

export interface TextureManifest { size: number; layers: Record<string, { metres: number; mean: number[]; rough: number }> }

function flat(size: number, rgba: [number, number, number, number]): ImageData {
  const d = new ImageData(size, size);
  new Uint32Array(d.data.buffer).fill(((rgba[3] << 24) | (rgba[2] << 16) | (rgba[1] << 8) | rgba[0]) >>> 0);
  return d;
}

/** Closes the pictures once they are on the graphics chip. */
export function arrayTexture(device: pc.GraphicsDevice, name: string, images: (ImageBitmap | Uint8Array)[], size: number, srgb: boolean, aniso = 8): pc.Texture {
  return letGo(new pc.Texture(device, {
    name, width: size, height: size, arrayLength: images.length, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
    mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, anisotropy: aniso,
    levels: [images],
  } as any));
}

/** Closes the picture once it is on the graphics chip. */
export function imageTexture(device: pc.GraphicsDevice, name: string, img: ImageBitmap, srgb: boolean, o: { wrap?: boolean; aniso?: number; mips?: boolean } = {}): pc.Texture {
  const wrap = o.wrap ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE, mips = o.mips ?? true;
  return letGo(new pc.Texture(device, {
    name, width: img.width, height: img.height, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8,
    mipmaps: mips, minFilter: mips ? pc.FILTER_LINEAR_MIPMAP_LINEAR : pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: wrap, addressV: wrap, anisotropy: o.aniso ?? 4,
    levels: [img],
  } as any));
}

/** The same as soon as it is known how large it will be: empty, until `img` is here. */
export function textureOf(device: pc.GraphicsDevice, name: string, [width, height]: readonly [number, number], img: Promise<ImageBitmap | null>, srgb: boolean): { texture: pc.Texture; done: Promise<void> } {
  const texture = new pc.Texture(device, { name, width, height, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, anisotropy: 4 } as any);
  return { texture, done: img.then((q) => { if (!q) return; texture.setSource(q as any); letGo(texture); }) };
}

export interface CityTextures { pbrA: pc.Texture; pbrB: pc.Texture; manifest: TextureManifest }

const pages = (kind: 'a' | 'b'): string[] => TEX_LAYERS.map((n) => `/textures/pack/${n}_${kind}.webp`);
/** Both go to the graphics chip as they arrive. facade.wgsl reads both through the sampler of A, so they get sharp together. */
export async function loadCityTextures(pack: Promise<Packer>, late: Late): Promise<CityTextures> {
  const o = { wrap: true, aniso: 8, small: true }, [manifest, [a, b]] = await Promise.all([ask(at('/textures/manifest.json')).then((r) => r.json() as Promise<TextureManifest>), late.textures(pack, [{ ...o, name: 'pbrA', paths: pages('a'), blank: [150, 150, 150, 128] }, { ...o, name: 'pbrB', paths: pages('b'), blank: [128, 128, 200, 255], data: true }])]);
  return { pbrA: a!, pbrB: b!, manifest };
}

export function applyTexInfo(frame: FrameData, m: TextureManifest): void {
  TEX_LAYERS.forEach((n, i) => { const l = m.layers[n]; frame.texInfo(i, l?.mean ?? [0.3, 0.3, 0.3], l?.metres ?? 2); });
}
