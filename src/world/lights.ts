/** Static street lighting: the light list for the deferred pass and a top-down map of lamp light on the ground. */
import * as pc from 'playcanvas';
import { rest } from '../shared/breathe.ts';
import { letGo } from '../render/gpu.ts';
import { DEVICE, LEAN } from '../shared/device.ts';
import { WORLD, worldGrid } from '../shared/geo-ref.ts';
import { EAST, SHEET } from '../shared/sheets.ts';
import { footing, VALLEY } from '../shared/valley.ts';
import type { PropLight } from '../models/props/types.ts';

/** Fixed lights and those of cars that the renderer takes, and how often they may be listed in the cells of the street grid: what goes beyond stays dark without a word. */
const WIDE = WORLD.sizeX > 3000, BOTH = WIDE && WORLD.sizeZ > 4000;
export const MAX_LIGHTS = EAST ? 48_000 : BOTH ? 32_000 : WIDE ? 16_000 : 12_000, MAX_LISTED = EAST ? 1_100_000 : BOTH ? 650_000 : WIDE ? 400_000 : 300_000;
/** The map of lamp light: metres per texel, columns, rows. */
export const LAMPS = worldGrid((DEVICE === 'phone' ? 5 : 2.5) * (SHEET.texel ? 2 : 1));
const lin = (c: number) => Math.pow(Math.max(0, c), 2.2);

const fb = new Float32Array(1), ib = new Int32Array(fb.buffer);
export function toHalf(v: number): number {
  fb[0] = v; const x = ib[0]!, s = (x >> 16) & 0x8000; let e = ((x >> 23) & 255) - 112, m = (x >> 13) & 0x3ff;
  if (e <= 0) return s; if (e > 30) { e = 30; m = 1023; } return s | (e << 10) | m;
}

export class LightList {
  data: number[] = []; count = 0;
  /** Adds a model's lamps for an instance at (x, y, z, yaw). */
  add(lights: PropLight[] | undefined, x: number, y: number, z: number, yaw: number, scale = 1): void {
    for (const l of lights ?? []) {
      const s = Math.sin(yaw), c = Math.cos(yaw), px = l.pos[0] * scale, pz = l.pos[2] * scale, d = l.dir ?? [0, -1, 0], k = l.intensity;
      this.data.push(x + c * px + s * pz, y + l.pos[1] * scale, z - s * px + c * pz, l.range, lin(l.color[0]) * k, lin(l.color[1]) * k, lin(l.color[2]) * k, l.dir && l.cone ? Math.cos(l.cone) : -1, c * d[0] + s * d[2], d[1], -s * d[0] + c * d[2], l.wide ? 1 : 0);
      this.count++;
    }
  }
  /** Irradiance / PI on the ground from every lamp, RGBA16F over WORLD; the last channel is 1, in the valley of the Don it is the height of that ground (lampRise in common.ts). */
  async bake(device: pc.GraphicsDevice): Promise<pc.Texture> {
    const { cell: T, w: N, h: H } = LAMPS, acc = new Float32Array(N * H * 3), D = this.data;
    for (let i = 0; i < this.count; i++) {
      const o = i * 12, x = D[o]!, z = D[o + 2]!, y = D[o + 1]! - (VALLEY ? footing(x, z) : 0), r = D[o + 3]!, cone = D[o + 7]!; if (y > 60) continue; if (!(i & 7)) await rest();
      const x0 = Math.max(0, Math.floor((x - r - WORLD.minX) / T)), x1 = Math.min(N - 1, Math.ceil((x + r - WORLD.minX) / T)), z0 = Math.max(0, Math.floor((z - r - WORLD.minZ) / T)), z1 = Math.min(H - 1, Math.ceil((z + r - WORLD.minZ) / T));
      for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
        const dx = x - (WORLD.minX + (k + 0.5) * T), dz = z - (WORLD.minZ + (j + 0.5) * T), h = Math.max(0.5, y), d2 = dx * dx + dz * dz + h * h; if (d2 > r * r) continue;
        const d = Math.sqrt(d2), w = 1 - (d2 / (r * r)) ** 2; let a = (w * w * (h / d)) / (d2 + 0.6) / Math.PI;
        if (cone > -0.99) { const cs = (dx * -D[o + 8]! + h * -D[o + 9]! + dz * -D[o + 10]!) / d, wide = D[o + 11]! > 0, t = Math.min(1, Math.max(0, (cs - cone) / (wide ? 0.27 : 0.35))); a *= t * t * (3 - 2 * t); if (wide) a *= Math.min(4, 1 / (cs * cs)); }
        const q = (j * N + k) * 3; acc[q] = acc[q]! + D[o + 4]! * a; acc[q + 1] = acc[q + 1]! + D[o + 5]! * a; acc[q + 2] = acc[q + 2]! + D[o + 6]! * a;
      }
    }
    const h = new Uint16Array(N * H * 4), one = toHalf(1);
    for (let i = 0; i < N * H; i++) { if (!(i & 4095)) await rest(); h[i * 4] = toHalf(acc[i * 3]!); h[i * 4 + 1] = toHalf(acc[i * 3 + 1]!); h[i * 4 + 2] = toHalf(acc[i * 3 + 2]!); h[i * 4 + 3] = VALLEY ? toHalf(footing(WORLD.minX + ((i % N) + 0.5) * T, WORLD.minZ + (Math.floor(i / N) + 0.5) * T)) : one; }
    const map = new pc.Texture(device, { name: 'lampMap', width: N, height: H, format: pc.PIXELFORMAT_RGBA16F, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [h] } as any); return letGo(map);
  }
}
