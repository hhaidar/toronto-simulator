/**
 * The hot dog carts at their places: out from the late morning on, gone at night and in bad weather (sim/stalls.ts decides, and only while nobody looks). Who works there
 * is somebody of the crowd in work clothes, see `crewWeight`; what they hold is drawn by app/serving.ts.
 */
import type { PropModel } from '../models/props/types.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { SHADES, STANDS_NOW } from '../shared/stands.ts';
import { WHO } from '../sim/types.ts';
import type { Objects } from '../world/objects.ts';
import { packed } from '../world/pack.ts';
import { reliefOf, type Block, type Relief } from '../world/relief.ts';

export class Stands {
  private readonly model: number; private readonly shape: Relief; private first = 0; private serial = -1;
  constructor(private readonly obj: Objects, private readonly spec: PropModel, private readonly places: [number, number, number][]) { this.model = obj.addModel('hotdog_cart', spec.lods, { lodDist: spec.lodDist, maxDist: spec.maxDist, shadow: 130 }); this.shape = reliefOf(packed(spec.lods[1] ?? spec.lods[0]!)); }
  /** Takes its slots. Call after everything that stands still has been placed. */
  reserve(): void { this.first = this.obj.reserve(this.places.length); }
  update(): void {
    if (this.serial === STANDS_NOW.serial) return; this.serial = STANDS_NOW.serial; const f = this.obj.floats, u = this.obj.uints; let n = 0;
    this.places.forEach(([x, z, yaw], i) => { if (!STANDS_NOW.here[i]) return; const o = (this.first + n++) * 16; f[o] = f[o + 4] = x; f[o + 1] = f[o + 5] = CURB_H + landAt(x, z); f[o + 2] = f[o + 6] = z; f[o + 3] = f[o + 7] = yaw; f[o + 8] = f[o + 9] = 1; f[o + 10] = f[o + 11] = 0; u[o + 12] = SHADES[i % SHADES.length]!; u[o + 13] = 0; f[o + 14] = (i * 0.618) % 1; f[o + 15] = 0; });
    this.obj.setDynamic(this.model, this.first, n);
  }
  /** The small lamp under the umbrella; hand it in every frame, before the moving lights go to the renderer. */
  lamps(put: { lamp(x: number, y: number, z: number, range: number, r: number, g: number, b: number, k: number): void }, night: number, cam: { x: number; z: number }): void {
    const l = this.spec.lights?.[0]; if (!l || night < 0.02) return; this.places.forEach(([x, z, yaw], i) => { const d = Math.hypot(x - cam.x, z - cam.z); if (!STANDS_NOW.here[i] || d > 90) return; const [a, y, b] = l.pos, c = Math.cos(yaw), s = Math.sin(yaw); put.lamp(x + c * a + s * b, CURB_H + landAt(x, z) + y, z - s * a + c * b, l.range, l.color[0], l.color[1], l.color[2], l.intensity * night * Math.min(1, (90 - d) / 25)); });
  }
  /** Adds those near the walker to what is in the way. */
  solid(out: Block[], cam: { x: number; z: number }): void { this.places.forEach(([x, z, yaw], i) => { if (STANDS_NOW.here[i] && (x - cam.x) ** 2 + (z - cam.z) ** 2 < 200) out.push({ shape: this.shape, x, y: CURB_H + landAt(x, z), z, c: Math.cos(yaw), s: Math.sin(yaw), size: 1 }); }); }
}

/** Nobody works at the counters of the station dressed like this (WHO.Clerk). */ const NOT_CLERK = new Set(['child', 'staff', 'party', 'summer', 'shorts', 'sport', 'hoodie', 'beanie', 'cap', 'worker', 'winter', 'jacket', 'bare', /* the same faces as others with another figure: no two alike at the counters */ 'rare']);
/** How often somebody of the crowd is the one who works at a cart (WHO.Vendor) or in a food truck (WHO.Cook): grown-ups in everyday clothes, warm ones in winter. */
export const crewWeight = (name: string, tags: string[], winter: boolean, who: number): number => {
  const is = (t: string) => tags.includes(t); if (who === WHO.Clerk) return tags.some((t) => NOT_CLERK.has(t)) ? 0 : is('business') ? 0.5 : 1; if (is('chef')) return who === WHO.Cook ? 1.4 : 0; if (is('child') || is('staff') || is('business') || is('party') || is('worker') || is('slim') || is('smart') || is('summer') || is('shorts') || (is('beanie') && !winter) || name === 'Female_Adult_11' || name === 'Female_Adult_04') return 0;
  return (who === WHO.Cook ? (is('jacket') || is('beanie') ? 0.15 : 1) : winter ? (is('winter') ? 1 : 0.04) : is('winter') ? 0.12 : 1) * (is('rare') ? 0.7 : 1);
};
