/** Headphones over the ears of young people, runners and some on their way to work. */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { ACT, type PedState, WHO } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';

/** How many are drawn at once, and how near one has to be. */
export const HEADPHONES = 28; const NEAR = 42;
const shell = defineMaterial('headphones.shell', { color: [1, 1, 1], rough: 0.42, tint: true, noSnow: true }), pad = defineMaterial('headphones.pad', { color: [0.03, 0.03, 0.034], rough: 0.8, noSnow: true });
/** Where the ears are from the middle of the head, half the width of the head there, and how high its crown is, for the head that the model is made for. */
const EAR = { y: -0.038, z: 0.016, x: 0.09, top: 0.088 };
/** Made for the grip `helmet`: a cup over either ear and a band over the crown, which stands a little off the hair. */
export function headphoneModel(): Geo[] {
  return ([[20, 18], [9, 8]] as const).map(([n, arc]) => {
    const g = new Geo(), { x, y, z, top } = EAR; for (const s of [-1, 1]) {
      const at = (d: number): [number, number, number] => [s * (x + d), y, z]; g.use(pad).cylinder(at(-0.01), at(0.008), 0.034, 0.036, n); g.use(shell).cylinder(at(0.008), at(0.02), 0.037, 0.037, n, false).cylinder(at(0.02), at(0.027), 0.037, 0.026, n);
    }
    // the band: a flat strip along half an ellipse, from the middle of one cup to the other
    const w = 0.011, t = 0.004, foot = y + 0.03, P = Array.from({ length: arc + 1 }, (_, k) => { const a = (k / arc) * Math.PI, c = Math.cos(a), q = Math.sin(a) ** 0.8; return [c * (x + 0.0125), foot + (top + 0.006 - foot) * q] as const; });
    g.use(shell); for (let k = 0; k < arc; k++) {
      const [ax, ay] = P[k]!, [bx, by] = P[k + 1]!, l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l, o = nx * (ax + bx) + ny * (ay + by - 2 * foot) < 0 ? -1 : 1, u = nx * o * t, v = ny * o * t;
      const a0: [number, number, number] = [ax + u, ay + v, z - w], a1: [number, number, number] = [ax + u, ay + v, z + w], b0: [number, number, number] = [bx + u, by + v, z - w], b1: [number, number, number] = [bx + u, by + v, z + w], c0: [number, number, number] = [ax - u, ay - v, z - w], c1: [number, number, number] = [ax - u, ay - v, z + w], d0: [number, number, number] = [bx - u, by - v, z - w], d1: [number, number, number] = [bx - u, by - v, z + w];
      g.quad(a0, b0, b1, a1); g.quad(c1, d1, d0, c0); g.quad(c0, d0, b0, a0); g.quad(a1, b1, d1, c1); // outside, inside, front, back
    }
    return g;
  });
}
/** Black, black, white, silver, navy, sage, rose (sRGB, 0xBBGGRR). */
const COLOURS = [0x1c1a19, 0x1c1a19, 0xe9ebec, 0xb4b1ae, 0x4a2f22, 0x8b9c86, 0xb3a5d6];
/** How many of those who are out for this wear some. */
const SHARE: Readonly<Record<number, number>> = { [WHO.Young]: 0.36, [WHO.Runner]: 0.3, [WHO.Commuter]: 0.1, [WHO.Shopper]: 0.05 };
export class Headphones {
  private readonly at: [number, number, number] = [0, 0, 0]; private readonly look: [number, number, number] = [0, 0, 0]; private readonly was = new Map<number, [number, number, number, number]>();
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number, private readonly most: number) {}
  update(s: PedState, crowd: Crowd, cam: { x: number; z: number }): void {
    const f = this.obj.floats, u = this.obj.uints, at = this.at, look = this.look; let n = 0;
    for (let i = 0; i < s.count && n < this.most; i++) {
      const share = SHARE[s.who[i]!]; if (!share) continue; const id = s.id[i]!; if ((id * 0.7548776662) % 1 >= share || Math.abs(s.x[i]! - cam.x) > NEAR || Math.abs(s.z[i]! - cam.z) > NEAR || s.action[i] === ACT.Drink) continue;
      if (crowd.tagsOf(i).some((t) => t === 'cap' || t === 'beanie' || t === 'hijab' || t === 'sikh' || t === 'dry' || t === 'child')) continue; const fit = crowd.earFit(i); if (!fit || crowd.progress(i, 'phone_call') >= 0 || crowd.progress(i, 'call_walk') >= 0 || !crowd.grip(i, 'helmet', at, look)) continue;
      const o = (this.first + n++) * 16, yaw = Math.atan2(-look[0], -look[2]), w = this.was.get(id), old = w && Math.abs(w[0] - at[0]) + Math.abs(w[1] - at[1]) + Math.abs(w[2] - at[2]) < 0.5 ? w : null; let py = old ? old[3] : yaw; if (py - yaw > Math.PI) py -= Math.PI * 2; else if (yaw - py > Math.PI) py += Math.PI * 2;
      f[o] = at[0]; f[o + 1] = at[1]; f[o + 2] = at[2]; f[o + 3] = yaw; f[o + 4] = old ? old[0] : at[0]; f[o + 5] = old ? old[1] : at[1]; f[o + 6] = old ? old[2] : at[2]; f[o + 7] = py; const k = crowd.sizeOf(i); f[o + 8] = (k * fit[0]) / EAR.x; f[o + 9] = (k * fit[1]) / EAR.top; f[o + 10] = Math.asin(Math.max(-1, Math.min(1, look[1]))); f[o + 11] = 0;
      u[o + 12] = COLOURS[id % COLOURS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0; if (w) { w[0] = at[0]; w[1] = at[1]; w[2] = at[2]; w[3] = yaw; } else this.was.set(id, [at[0], at[1], at[2], yaw]);
    }
    if (this.was.size > HEADPHONES * 4) this.was.clear(); this.obj.setDynamic(this.model, this.first, n);
  }
}
