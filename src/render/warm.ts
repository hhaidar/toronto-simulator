/**
 * Keeps the city at hand for the graphics chip while somebody is below the street and nothing of it is drawn.
 *
 * What no picture has needed for a second or two is no longer kept ready by the system (macOS takes the memory out of the chip's reach), and the first picture that needs all of it
 * again waits for it: 50 to 380 ms on the stairs, at the very moment the street comes into view. So everything takes its turn once a second, some in each frame: it is
 * bound as always and asked for a single corner of a triangle, of which nothing gets drawn.
 */
import type * as pc from 'playcanvas';

/** Frames in which everything has had its turn. */ const ROUND = 45;
interface List { _meshInstances: pc.MeshInstance[] }
interface Was { m: pc.MeshInstance; visible: boolean; cull: boolean; many: number; prim: { count: number }; count: number; cmds: unknown }

export class Warm {
  private next = 0; private n = -1; private readonly was: Was[] = []; /** For tests. */ on = true;
  /** `cold` is the layer that is not drawn, `guest` one of the same pass that is. */
  constructor(app: pc.AppBase, private readonly cold: pc.Layer, private readonly guest: pc.Layer, private readonly needed: () => boolean) { app.on('framerender', () => this.lend()); app.on('frameend', () => this.back()); }
  /** Whatever the street would show from here: that is decided all the time, drawn or not. */
  private wanted(m: pc.MeshInstance): boolean { return m.visible && (!(m as unknown as { instancingData: unknown }).instancingData || m.instancingCount > 0); }
  private lend(): void {
    if (!this.on || !this.needed()) return; const from = this.cold.meshInstances, to = (this.guest as unknown as List)._meshInstances, share = Math.ceil(from.length / ROUND); if (!from.length || this.guest.meshInstances !== to) return; this.n = to.length;
    for (let i = 0; i < share; i++) {
      const m = from[(this.next = (this.next + 1) % from.length)]!; if (!this.wanted(m)) continue; const prim = m.mesh!.primitive[m.renderStyle] as { count: number }, x = m as unknown as { drawCommands: unknown };
      this.was.push({ m, visible: m.visible, cull: m.cull, many: m.instancingCount, prim, count: prim.count, cmds: x.drawCommands }); m.visible = true; m.cull = false; x.drawCommands = null; if (m.instancingCount > 1) m.instancingCount = 1; prim.count = 1; to.push(m);
    }
  }
  private back(): void {
    if (this.n < 0) return; (this.guest as unknown as List)._meshInstances.length = this.n; this.n = -1;
    for (let i = this.was.length - 1; i >= 0; i--) { const w = this.was[i]!; w.m.visible = w.visible; w.m.cull = w.cull; if (w.many > 1) w.m.instancingCount = w.many; w.prim.count = w.count; (w.m as unknown as { drawCommands: unknown }).drawCommands = w.cmds; } this.was.length = 0;
  }
}
