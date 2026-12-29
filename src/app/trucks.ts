/**
 * The food trucks at their places along the kerb. Every morning they are dealt anew (shared/food-trucks.ts), late at night their shutters are down, and
 * in winter or when the day begins wet some stay at home. A truck only comes, goes or shuts while nobody is near, or when somebody has set the clock.
 */
import { shutTruck, solidTruck, roofFan } from '../models/props/food-trucks.ts';
import type { PropModel } from '../models/props/types.ts';
import { TRUCK_IDS, TRUCKS_NOW, truckAt, truckHere, truckOpen } from '../shared/food-trucks.ts';
import type { EnvState } from '../shared/env.ts';
import type { Objects } from '../world/objects.ts';
import type { Props } from './modules.ts';
import { packed, type PackedGeo } from '../world/pack.ts';
import { reliefOf, type Block, type Relief } from '../world/relief.ts';

/** Places that one kind can take at the same time: there are fewer than twice as many places as trucks. */ const TWICE = 2, NEAR = 130, /** the same for a shutter */ SHUT = 70;

export class Trucks {
  private readonly open: number[]; private readonly shut: number[]; private first = 0; private wait = 0;
  /** Which truck stands at each place, or -1. */ private readonly kind: Int8Array; private readonly fill = new Uint8Array(TRUCK_IDS.length); /** Whose shutter is down. */ private readonly down: Uint8Array; private hour = -1;
  private readonly lit: (PropModel['lights'] | undefined)[];
  private readonly shape: (Relief | null)[] = TRUCK_IDS.map(() => null);
  /** Called with the fans on the roofs when something has changed. */ onSteam: ((p: [number, number, number, number][]) => void) | null = null;

  constructor(private readonly obj: Objects, props: Props, private readonly places: [number, number, number][], shut: PackedGeo[][] | null = null) {
    this.lit = TRUCK_IDS.map((id) => props[id]?.lights); const o = { lodDist: [18, 60], maxDist: 420, shadow: 130 }; this.open = TRUCK_IDS.map((id) => obj.addModel(id, props[id]!.lods, o)); this.shut = TRUCK_IDS.map((id, i) => obj.addModel(`${id}.shut`, shut?.[i] ?? shutTruck(id), o)); this.kind = new Int8Array(places.length).fill(-1); this.down = new Uint8Array(places.length);
  }
  /** Takes its slots. Call after everything that stands still has been placed. */
  reserve(): void { this.first = this.obj.reserve(TRUCK_IDS.length * TWICE); }

  update(env: EnvState, dt: number, cam: { x: number; z: number }): void {
    if ((this.wait -= dt) > 0 && dt > 0) return; const gone = Math.abs(env.hour - this.hour), start = !this.done || (gone > 0.25 && gone < 23.75); this.hour = env.hour; this.wait = 0.5; let change = false;
    const c = { day: env.day, hour: env.hour, rain: env.rain, snow: env.snow, temp: env.temperature }, late = truckOpen(env.hour) ? 0 : 1;
    this.places.forEach(([x, z], i) => { const far = Math.hypot(x - cam.x, z - cam.z); if (this.down[i] !== late && (start || far > SHUT)) { this.down[i] = late; change = true; } const want = truckHere(i, c) ? TRUCK_IDS.indexOf(truckAt(i, env.day)) : -1; if (want === this.kind[i] || !(start || far > NEAR)) return; this.kind[i] = want; change = true; });
    this.done = true; if (!change) return; this.fill.fill(0); const shut = new Uint8Array(TRUCK_IDS.length); const f = this.obj.floats, u = this.obj.uints, steam: [number, number, number, number][] = [];
    this.places.forEach(([x, z, yaw], i) => {
      const k = this.kind[i]!, n = k < 0 ? TWICE : this.fill[k]!; TRUCKS_NOW.here[i] = n < TWICE ? 1 : 0; TRUCKS_NOW.open[i] = n < TWICE && !this.down[i] ? 1 : 0; if (n >= TWICE) return; this.fill[k] = n + 1;
      const o = (this.first + k * TWICE + (this.down[i] ? TWICE - 1 - shut[k]!++ : n - shut[k]!)) * 16; // (open ones from the first slot on, shut ones from the last one back)
      f[o] = f[o + 4] = x; f[o + 1] = f[o + 5] = 0; f[o + 2] = f[o + 6] = z; f[o + 3] = f[o + 7] = yaw; f[o + 8] = f[o + 9] = 1; f[o + 10] = f[o + 11] = 0; u[o + 12] = 0xffffff; u[o + 13] = 0; f[o + 14] = (i * 0.618) % 1; f[o + 15] = 0;
      if (!this.down[i]) { const [a, y, b] = roofFan(TRUCK_IDS[k]!); steam.push([x + Math.cos(yaw) * a + Math.sin(yaw) * b, y, z - Math.sin(yaw) * a + Math.cos(yaw) * b, 2]); }
    });
    TRUCK_IDS.forEach((_, k) => { this.obj.setDynamic(this.open[k]!, this.first + k * TWICE, this.fill[k]! - shut[k]!); this.obj.setDynamic(this.shut[k]!, this.first + (k + 1) * TWICE - shut[k]!, shut[k]!); }); this.onSteam?.(steam);
  }
  private done = false;

  /** Lamps over the windows of the trucks that serve; hand them in every frame, before the moving lights go to the renderer. */
  lamps(put: { lamp(x: number, y: number, z: number, range: number, r: number, g: number, b: number, k: number): void }, night: number, cam: { x: number; z: number }): void {
    this.places.forEach(([x, z, yaw], i) => {
      const k = this.kind[i]!, l = k < 0 || this.down[i] ? undefined : this.lit[k]?.[0], d = Math.hypot(x - cam.x, z - cam.z); if (!l || d > 90) return; const [a, y, b] = l.pos, c = Math.cos(yaw), s = Math.sin(yaw);
      put.lamp(x + c * a + s * b, y, z - s * a + c * b, l.range, l.color[0], l.color[1], l.color[2], l.intensity * Math.max(0.3, night) * Math.min(1, (90 - d) / 25));
    });
  }

  /** Adds those near the walker to what is in the way, or carries. */
  solid(out: Block[], cam: { x: number; z: number }): void {
    this.places.forEach(([x, z, yaw], i) => { const k = this.kind[i]!; if (k < 0 || (x - cam.x) ** 2 + (z - cam.z) ** 2 > 324) return; const shape = (this.shape[k] ??= reliefOf(packed(solidTruck(TRUCK_IDS[k]!)))); out.push({ shape, x, y: 0, z, c: Math.cos(yaw), s: Math.sin(yaw), size: 1 }); });
  }
}
