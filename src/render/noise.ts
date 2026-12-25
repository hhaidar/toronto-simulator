/** The table of random numbers behind vnoise() and fbm2(), see wgsl/vnoise.wgsl. Shaders find it by its name. */
import * as pc from 'playcanvas';
import { letGo } from './gpu.ts';

const N = 512;
const pcg = (v: number): number => { const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
export function noiseTable(device: pc.GraphicsDevice): void {
  const d = new Uint8Array(N * N); for (let y = 0; y < N; y++) { const row = pcg((y + 0x9e3779b9) >>> 0); for (let x = 0; x < N; x++) d[y * N + x] = Math.round((pcg((x ^ row) >>> 0) / 4294967296) * 255); }
  device.scope.resolve('noiseTab').setValue(letGo(new pc.Texture(device, { name: 'noiseTab', width: N, height: N, format: pc.PIXELFORMAT_R8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, levels: [d] } as any)));
}
