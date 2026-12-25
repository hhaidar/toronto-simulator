/** Skates on the feet of those on the ice (src/world/skating.ts): a stiff boot with laces over the ankle, a holder and a blade. The shoes that people came in are not drawn meanwhile (Crowd.skating). */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import type { PedState } from '../sim/types.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';
import { BLADE, onSkates } from '../world/skating.ts';

/** How many single skates are drawn at once, and how near one has to be. */
export const SKATES = 72; const NEAR = 46;
const boot = defineMaterial('skate.boot', { color: [1, 1, 1], rough: 0.46, tint: true, noSnow: true }), dark = defineMaterial('skate.sole', { color: [0.035, 0.035, 0.04], rough: 0.6, noSnow: true }), lace = defineMaterial('skate.lace', { color: [0.78, 0.77, 0.73], rough: 0.85, noSnow: true }), steel = defineMaterial('skate.blade', { color: [0.86, 0.88, 0.9], rough: 0.34, metal: 0.6, noSnow: true });
/** Length of the foot that the model is made for, half its width, and how high the shaft reaches. */ export const FOOT = { long: 0.27, half: 0.046, high: 0.172 };

/** Outline of the boot from above at a height: from the heel round the ball of the foot to the toe and back. `n` points, toe to -Z, origin below the ankle. */
const cut = (back: number, front: number, w: number, y: number, n: number): [number, number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), m = (back - front) / 2, z = (back + front) / 2 + m * Math.sign(c) * Math.abs(c) ** 0.8; return [w * (c < 0 ? 1 : 0.86) * Math.sign(s) * Math.abs(s) ** 0.75, y, z]; });
/** Origin on the sole below the ankle, toe to -Z, the ice BLADE below it. */
export function skateModel(): Geo[] {
  return [18, 9].map((n) => {
    const g = new Geo(), H = FOOT.half + 0.004, rings = [cut(0.082, -0.196, H * 0.9, 0, n), cut(0.086, -0.2, H, 0.016, n), cut(0.086, -0.196, H * 1.02, 0.045, n), cut(0.082, -0.165, H * 0.98, 0.07, n), cut(0.07, -0.098, H * 0.9, 0.1, n), cut(0.06, -0.064, H * 0.86, 0.13, n), cut(0.056, -0.056, H * 0.86, FOOT.high, n), cut(0.044, -0.044, H * 0.7, FOOT.high + 0.003, n)];
    g.use(boot); for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rings[k]!, b = rings[k + 1]!; g.quad(a[i]!, a[j]!, b[j]!, b[i]!); }
    g.use(dark); const sole = cut(0.088, -0.202, H * 0.94, -0.006, n), top = cut(0.088, -0.202, H * 0.94, 0.004, n); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(sole[i]!, sole[j]!, top[j]!, top[i]!); g.quad([0, -0.006, sole[i]![2]], [0, -0.006, sole[j]![2]], sole[j]!, sole[i]!); }
    const box = (x: number, y0: number, y1: number, z0: number, z1: number): void => { const P = (i: number, j: number, k: number): [number, number, number] => [i ? x : -x, j ? y1 : y0, k ? z1 : z0]; g.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)); g.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0)); g.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1)); g.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)); g.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0)); g.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)); };
    box(0.014, -0.038, -0.004, 0.012, 0.074); box(0.014, -0.038, -0.004, -0.172, -0.095); box(0.008, -0.044, -0.034, -0.192, 0.082); g.use(steel); box(0.003, -BLADE, -0.04, -0.205, 0.088);
    if (n > 9) { g.use(lace); for (let k = 0; k < 6; k++) { const t = k / 5, y = 0.068 + 0.085 * t, z = -0.168 + 0.106 * Math.min(1, t * 1.35); g.cylinder([-0.021, y, z], [0.021, y + 0.006, z], 0.0028, 0.0028, 5); } }
    return g;
  });
}
/** Black, white, black, brown, white, black, grey (sRGB, 0xBBGGRR). */
const COLOURS = [0x1e1c1b, 0xe0e3e5, 0x1e1c1b, 0x263850, 0xe0e3e5, 0x201e1d, 0x4c4a48];
/** A blade stays nearly level on the ice, whatever the foot does in a step: toes down and up at most, radians; and no higher above it, m. */ const DOWN = -0.2, UP = 0.12, LIFT = 0.11;
export class Skates {
  private readonly at: [number, number, number] = [0, 0, 0]; private readonly look: [number, number, number] = [0, 0, 0]; private readonly was = new Map<number, [number, number, number, number]>();
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number, private readonly most: number) {}
  update(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }): void {
    const f = this.obj.floats, u = this.obj.uints, { at, look } = this; let n = 0; crowd.skating.clear();
    for (let i = 0; i < s.count && n + 1 < this.most; i++) {
      const id = s.id[i]!; if (!onSkates(id) || Math.abs(s.x[i]! - cam.x) > NEAR || Math.abs(s.z[i]! - cam.z) > NEAR) continue; const k = crowd.sizeOf(i); crowd.skating.add(id);
      for (const side of [0, 1] as const) {
        const fit = crowd.foot(i, side, at, look), t = Math.max(DOWN, Math.min(UP, Math.asin(Math.max(-1, Math.min(1, look[1]))))), c = Math.cos(t), q = Math.sin(t), flat = Math.hypot(look[0], look[2]) || 1, ice = s.y[i]! - BLADE, low = ice + k * (BLADE * c + (t < 0 ? 0.205 * -q : 0.088 * q) * fit.size);
        // from the ankle down along the shaft, and never into the ice
        at[0] += (look[0] / flat) * q * fit.high * k; at[2] += (look[2] / flat) * q * fit.high * k; at[1] = Math.max(low, Math.min(low + LIFT, at[1] - c * fit.high * k));
        const o = (this.first + n++) * 16, key = id * 2 + side, yaw = Math.atan2(-look[0], -look[2]), w = this.was.get(key), old = w && Math.abs(w[0] - at[0]) + Math.abs(w[1] - at[1]) + Math.abs(w[2] - at[2]) < 0.6 ? w : null; let py = old ? old[3] : yaw; if (py - yaw > Math.PI) py -= Math.PI * 2; else if (yaw - py > Math.PI) py += Math.PI * 2;
        f[o] = at[0]; f[o + 1] = at[1]; f[o + 2] = at[2]; f[o + 3] = yaw; f[o + 4] = old ? old[0] : at[0]; f[o + 5] = old ? old[1] : at[1]; f[o + 6] = old ? old[2] : at[2]; f[o + 7] = py; f[o + 8] = k * fit.size; f[o + 9] = k; f[o + 10] = t; f[o + 11] = 0;
        u[o + 12] = COLOURS[id % COLOURS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0; if (w) { w[0] = at[0]; w[1] = at[1]; w[2] = at[2]; w[3] = yaw; } else this.was.set(key, [at[0], at[1], at[2], yaw]);
      }
    }
    if (this.was.size > SKATES * 4) this.was.clear(); this.obj.setDynamic(this.model, this.first, n);
  }
}
