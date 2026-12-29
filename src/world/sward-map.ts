/** The map of the grass within 128 m of the visitor (src/world/meadow.ts writes it): blades stand by it, and the ground below them knows from it what is mown, bare or in their shade. Phones do without. */
import * as pc from 'playcanvas';
import { LEAN } from '../shared/device.ts';
import { HALVES } from '../shared/halves.ts';
import { VALLEY } from '../shared/valley.ts';

/** Metres along it, a spot each: height of the grass in steps of 4 mm, how it stands, and the height of the ground in two bytes, in centimetres above -100 m. All zero = not known. */
export const SIZE = 256;
const made = new WeakMap<pc.GraphicsDevice, pc.Texture>();
export function swardMap(device: pc.GraphicsDevice): pc.Texture {
  let t = made.get(device); if (!t) made.set(device, (t = new pc.Texture(device, { name: 'meadow', width: SIZE, height: SIZE, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, minFilter: pc.FILTER_NEAREST, magFilter: pc.FILTER_NEAREST, levels: [new Uint8Array(SIZE * SIZE * 4)] }))); return t;
}
/** For the programs of part `k` that draw ground: does it look into this map? */
export const swarded = (k: number): Record<string, boolean> => (VALLEY && !LEAN && HALVES[k]!.valley ? { SWARD: true } : {});
