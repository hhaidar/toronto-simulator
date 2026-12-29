/** What a street musician has set down (`busker_spot` of extras.json) is there as long as somebody plays in the middle of it: an amplifier and an open case alone on a square only puzzle people. Who plays where and when: src/sim/spare.ts. */
import { SPARE } from '../sim/spare.ts';
import { looking } from '../sim/util.ts';
import type { Objects } from './objects.ts';

/** Seconds that setting up and packing take. */ const SET_UP = 1.6;
export interface Spot { x: number; y: number; z: number; yaw: number; /** Takes it out of the way of whoever walks there, or puts it back. */ stow: (away: boolean) => void }

export class BuskerThings {
  private readonly share: Float32Array; private readonly here: Uint8Array; private readonly out: Uint8Array; private wait = 0;
  /** `first`: as many moving slots as there are spots. */
  constructor(private readonly o: Objects, private readonly model: number, private readonly spots: readonly Spot[], private readonly first: number) {
    this.share = new Float32Array(spots.length); this.here = new Uint8Array(spots.length); this.out = new Uint8Array(spots.length).fill(1); for (const s of spots) s.stow(true);
    const f = o.floats, u = o.uints; for (let k = 0; k < spots.length; k++) { const q = (first + k) * 16; f[q + 8] = f[q + 9] = 1; f[q + 10] = f[q + 11] = 0; u[q + 12] = 0xffffff; u[q + 13] = 0; f[q + 14] = 0.5; f[q + 15] = 0; }
  }

  update(p: { count: number; x: Float32Array; z: Float32Array; action: Uint8Array }, dt: number): void {
    dt = looking(dt); if ((this.wait -= dt) < 0) { // four times a second is plenty
      this.wait = 0.25; this.here.fill(0); for (let i = 0; i < p.count; i++) if (p.action[i] === SPARE.Guitar) { const k = this.spots.findIndex((s) => Math.abs(s.x - p.x[i]!) + Math.abs(s.z - p.z[i]!) < 1.2); if (k >= 0) this.here[k] = 1; }
    }
    let n = 0; const f = this.o.floats;
    this.spots.forEach((s, k) => {
      const v = (this.share[k] = Math.max(0, Math.min(1, this.share[k]! + (this.here[k] ? dt : -dt) / SET_UP))), away = v < 0.5 ? 1 : 0; if (away !== this.out[k]) { this.out[k] = away; s.stow(!!away); } if (v <= 0) return;
      const slot = this.first + n++, q = slot * 16; f[q] = f[q + 4] = s.x; f[q + 1] = f[q + 5] = s.y; f[q + 2] = f[q + 6] = s.z; f[q + 3] = f[q + 7] = s.yaw; this.o.setThere(slot, v);
    });
    this.o.setDynamic(this.model, this.first, n);
  }
}
