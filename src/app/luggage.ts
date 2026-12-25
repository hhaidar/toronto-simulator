/** Suitcases on four wheels: at the side of whoever waits in the station, before the seat beside the knees of whoever sits, and rolling along beside whoever walks (PFLAG.Case). */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { ACT, PFLAG, type PedState } from '../sim/types.ts';
import type { Objects } from '../world/objects.ts';

/** How many there can be at once. */
export const LUGGAGE_SLOTS = 32;
const shell = defineMaterial('luggage.shell', { color: [1, 1, 1], rough: 0.42, tint: true, noSnow: true }), dark = defineMaterial('luggage.dark', { color: [0.03, 0.03, 0.033], rough: 0.6, noSnow: true }), steel = defineMaterial('luggage.steel', { color: [0.62, 0.63, 0.65], rough: 0.3, metal: 1, noSnow: true });
const W = 0.42, H = 0.58, D = 0.25, FOOT = 0.055, GRIP = 0.93;
/** Origin on the floor, front to -Z: ribbed shell, zip, wheels, the handle pulled out. */
export function luggageModel(): Geo[] {
  return [0, 1].map((lod) => {
    const g = new Geo(), y = FOOT + H / 2; g.use(shell); if (lod) g.box(0, y, 0, W, H, D); else { g.bevelBox(0, y, 0, W, H, D, 0.035); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) g.box(i * 0.07, y, s * (D / 2 + 0.002), 0.026, H - 0.12, 0.008, s < 0 ? 'Z' : 'z'); }
    g.use(steel); for (const x of [-0.1, 0.1]) g.box(x, (FOOT + H + GRIP) / 2, D / 2 - 0.045, 0.014, GRIP - FOOT - H, 0.014, 'yY'); g.use(dark).box(0, GRIP, D / 2 - 0.045, 0.235, 0.024, 0.03); if (lod) return g;
    g.box(0, y, 0, W + 0.003, H - 0.05, 0.012, 'yY').box(0, FOOT + H + 0.012, -0.02, 0.15, 0.018, 0.026, 'y'); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(x * (W / 2 - 0.06), FOOT / 2, z * (D / 2 - 0.05), 0.026, FOOT, 0.05, 'Y'); return g;
  });
}
/** Black, grey and blue most often, now and then a red or a yellow one (sRGB, 0xBBGGRR). */
const COLOURS = [0x24211f, 0x2b2826, 0x6b6560, 0x5a3a22, 0x3d332c, 0x9a948c, 0x2a2470, 0x24211f, 0x54606a, 0x3aa0c8, 0x6a5a34, 0x46302a];

export class Luggage {
  /** Whose it is, by slot, in this frame and in the one before; where it was then, its yaw, and how far in front of its owner. */
  private who = new Uint32Array(LUGGAGE_SLOTS); private had = new Uint32Array(LUGGAGE_SLOTS); private at = new Float32Array(LUGGAGE_SLOTS * 5); private was = new Float32Array(LUGGAGE_SLOTS * 5); private n = 0;
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number) {}
  update(p: PedState | null, dt: number): void {
    const f = this.obj.floats, u = this.obj.uints, old = this.n, who = this.had, at = this.was; this.had = this.who; this.was = this.at; this.who = who; this.at = at; const had = this.had, w = this.was; let m = 0;
    if (p) for (let i = 0; i < p.count && m < LUGGAGE_SLOTS; i++) {
      if (!(p.flags[i]! & PFLAG.Case)) continue; const id = p.id[i]!, yaw = p.yaw[i]!, s = Math.sin(yaw), c = Math.cos(yaw), goal = p.action[i] === ACT.Sit ? 0.46 : -0.02, step = dt * 0.7, o = (this.first + m) * 16, b = m * 5, k = (id * 0.61803) % 1; let q = 0; while (q < old && had[q] !== id) q++;
      const e = q * 5, ahead = q < old ? w[e + 4]! + Math.max(-step, Math.min(step, goal - w[e + 4]!)) : goal, x = p.x[i]! - c * 0.4 - s * ahead, y = p.y[i]!, z = p.z[i]! + s * 0.4 - c * ahead, same = q < old && Math.abs(w[e]! - x) + Math.abs(w[e + 1]! - y) + Math.abs(w[e + 2]! - z) < 0.6; // whoever sits down pushes it to where their knees will be
      f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = yaw; f[o + 4] = same ? w[e]! : x; f[o + 5] = same ? w[e + 1]! : y; f[o + 6] = same ? w[e + 2]! : z; f[o + 7] = same ? w[e + 3]! : yaw; f[o + 8] = 0.92 + 0.16 * ((id * 0.381966) % 1); f[o + 9] = 1; f[o + 10] = 0; f[o + 11] = 0; u[o + 12] = COLOURS[Math.floor(k * COLOURS.length)]!; u[o + 13] = 0; f[o + 14] = k; f[o + 15] = 0; at[b] = x; at[b + 1] = y; at[b + 2] = z; at[b + 3] = yaw; at[b + 4] = ahead; who[m++] = id;
    }
    this.n = m; this.obj.setDynamic(this.model, this.first, m);
  }
}
