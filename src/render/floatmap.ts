/**
 * Maps of the whole city with a 32-bit number per spot: how high it is built, and above which height the sun gets there. Many phones cannot blend neighbouring spots of such a map by
 * themselves ("float32-filterable"), and a shader that asks for it makes every frame invalid: the screen stays black. There the shader reads the four spots and blends them itself.
 */
import * as pc from 'playcanvas';
import { HF_H, HF_W } from '../world/city.ts';
import { filled, registerChunk } from './gpu.ts';
import { fineSweep, heightChunk, sunChunk, WINDOW } from './tall-wgsl.ts';
import { LEAN } from '../shared/device.ts';

const reader = (map: string, fn: string, blends: boolean): string => blends
  ? `var ${map}: texture_2d<f32>;\nvar ${map}Sampler: sampler;\nfn ${fn}(uv: vec2f) -> f32 { return textureSampleLevel(${map}, ${map}Sampler, uv, 0.0).r; }\n`
  : `var ${map}: texture_2d<uff>;
fn ${fn}(uv: vec2f) -> f32 {
  let top = vec2f(textureDimensions(${map})) - 1.0; let q = clamp(uv * (top + 1.0) - 0.5, vec2f(0.0), top); let i = vec2i(q); let j = min(i + 1, vec2i(top)); let f = q - vec2f(i);
  return mix(mix(textureLoad(${map}, i, 0).r, textureLoad(${map}, vec2i(j.x, i.y), 0).r, f.x), mix(textureLoad(${map}, vec2i(i.x, j.y), 0).r, textureLoad(${map}, j, 0).r, f.x), f.y);
}
`;
/** Half the numbers are enough for these maps: 25 cm at the top of the CN Tower, a centimetre or less on houses. But shaders may only write them where the chip has the first tier of formats. */
export const heightFormat = (device: pc.GraphicsDevice): number => (typeof Float16Array !== 'undefined' && (device as unknown as { supportsTextureFormatsTier1?: boolean }).supportsTextureFormatsTier1 ? pc.PIXELFORMAT_R16F : pc.PIXELFORMAT_R32F);
/** How high the city is built, for shaders. */
export const heightMap = (device: pc.GraphicsDevice, heights: Float32Array): pc.Texture => { const f = heightFormat(device); return filled(device, 'cityHeight', HF_W, HF_H, f, f === pc.PIXELFORMAT_R16F ? new Float16Array(heights) : heights); };
/** Rooms behind windows in depth need twenty pictures ready for one program; some chips hold no more than 16, and phones have no memory for them. The others show one flat picture per room. */
export const deepRooms = (device: pc.GraphicsDevice): boolean => !LEAN && (device as unknown as { wgpu: GPUDevice }).wgpu.limits.maxSampledTexturesPerShaderStage >= 20;
/** Before any program is made. `plain`: the lake mirrors the city without the grain of its walls and without its rooms, on phones and on chips that hold no more than 16 pictures ready. `sunfloor`: the height above which the sun reaches a spot of the city; `sweptmap`: the map that the sweep of renderer.ts reads; `cityheight`: how high the city is built; `finesweep`: the sweep around the visitor on a joined map (tall-wgsl.ts). */
export function floatMaps(device: pc.GraphicsDevice): void {
  registerChunk('plain', `${deepRooms(device) ? '' : '#define PLAIN\n'}${WINDOW ? '#define FAR_SUN\n' : ''}`);
  const blends = (device as unknown as { textureFloatFilterable: boolean }).textureFloatFilterable || heightFormat(device) === pc.PIXELFORMAT_R16F; registerChunk('sunfloor', sunChunk(reader('shadowH', 'farSun', blends), blends)); registerChunk('cityheight', heightChunk()); registerChunk('finesweep', fineSweep(blends, heightFormat(device) === pc.PIXELFORMAT_R16F ? 'r16float' : 'r32float')); registerChunk('sweptmap', `${reader('src', 'swept', blends)}var outTex: texture_storage_2d<${heightFormat(device) === pc.PIXELFORMAT_R16F ? 'r16float' : 'r32float'}, write>;\n`);
}
