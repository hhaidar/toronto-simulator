/** Shows the bin that the raccoon sits in (src/sim/den.ts). While it is at home the cart that stands there anyway makes room for one that can be opened, in the same colour; nobody is near enough then to see the change. */
import { BINS, PAPERS, type Bin, type Den } from '../sim/den.ts';
import { HINGE } from './extras-types.ts';
import type { Objects } from './objects.ts';

/** Places among the moving things that it needs. */
export const DEN_SLOTS = 2 + PAPERS;

export class DenView {
  private at = -1; private readonly size = [1, 1];
  /** `slots`: where the bins stand among all instances, in the order of `bins`; `tub`, `lid`, `paper`: models. */
  constructor(private readonly o: Objects, private readonly first: number, readonly bins: readonly Bin[], private readonly slots: readonly number[], private readonly tub: number, private readonly lid: number, private readonly paper: number) {}

  update(d: Den): void {
    if (d.at !== this.at) { this.swap(d.at); this.at = d.at; } if (d.at < 0) return; const b = this.bins[d.at]!, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw);
    if (BINS[b.kind].lid) this.put(this.first + 1, b.x + sin * HINGE.z, b.y + HINGE.y, b.z + cos * HINGE.z, b.yaw, d.lid);
    for (let i = 0; i < d.papers; i++) this.put(this.first + 2 + i, d.paper[i * 4]!, d.paper[i * 4 + 1]!, d.paper[i * 4 + 2]!, d.paper[i * 4 + 3]!, 0); this.o.setDynamic(this.paper, this.first + 2, d.papers);
  }

  /** Puts one cart back and takes the next away. */
  private swap(to: number): void {
    const { o } = this, f = o.floats, u = o.uints, was = this.at; if (was >= 0 && BINS[this.bins[was]!.kind].lid) { const s = this.slots[was]!; f[s * 16 + 8] = this.size[0]!; f[s * 16 + 9] = this.size[1]!; o.poke(s); }
    const lid = to >= 0 && BINS[this.bins[to]!.kind].lid; o.setDynamic(this.tub, this.first, lid ? 1 : 0); o.setDynamic(this.lid, this.first + 1, lid ? 1 : 0); o.setDynamic(this.paper, this.first + 2, 0); if (!lid) return;
    const b = this.bins[to]!, s = this.slots[to]!; this.size[0] = f[s * 16 + 8]!; this.size[1] = f[s * 16 + 9]!; for (let i = 0; i < DEN_SLOTS; i++) { const q = (this.first + i) * 16; f[q + 8] = f[q + 9] = 1; u[q + 12] = i < 2 ? u[s * 16 + 12]! : 0xffffff; u[q + 13] = 0; f[q + 14] = 0.5; f[q + 15] = 0; }
    this.put(this.first, b.x, b.y, b.z, b.yaw, 0); this.put(this.first, b.x, b.y, b.z, b.yaw, 0); f[s * 16 + 8] = f[s * 16 + 9] = 0; o.poke(s);
  }
  /** Now, and where it was in the last frame. */
  private put(slot: number, x: number, y: number, z: number, yaw: number, pitch: number): void { const f = this.o.floats, q = slot * 16; f.copyWithin(q + 4, q, q + 4); f[q] = x; f[q + 1] = y; f[q + 2] = z; f[q + 3] = yaw; f[q + 10] = pitch; }
}
