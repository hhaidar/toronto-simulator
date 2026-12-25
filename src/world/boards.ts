/** What the LED boards do to the city around them: rays find them, and the light they throw takes the colour of what they show. */
import * as pc from 'playcanvas';
import { kernelOf, KernelPass, storage } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import type { LightList } from './lights.ts';
import { panelId, screenLights, type ScreenPanel } from './screens.ts';
import glowSrc from '../render/wgsl/boards.wgsl' with { type: 'text' };

/** Candela per square metre of board at full white, in scene units. Brighter than the picture itself, like all electric light at night. */
const POWER = 1.7;

export class Boards {
  private first = 0;
  readonly panels: readonly ScreenPanel[];
  /** `theirs` hang on landmarks. */
  constructor(own: readonly ScreenPanel[], theirs: readonly ScreenPanel[] = []) { this.panels = [...own, ...theirs]; }

  addLights(list: LightList): void { this.first = list.count; for (const q of screenLights(this.panels)) list.add([q], 0, 0, 0, 0); }

  /** A small pass that averages every board's picture into its light, after dark. */
  attach(device: pc.GraphicsDevice, r: Renderer, atlas: pc.Texture, isNight: () => boolean): void {
    if (!this.panels.length) return;
    const data = new ArrayBuffer(this.panels.length * 16), u = new Uint32Array(data), f = new Float32Array(data);
    this.panels.forEach((p, i) => { u[i * 4] = panelId(p); u[i * 4 + 1] = this.first + i; f[i * 4 + 2] = p.w * p.h * POWER * (p.print ? 0.12 : 1); });
    const k = kernelOf(device, 'boardGlow', glowSrc).set({ frame: r.frame.buffer, screensAtlas: atlas, boards: storage(device, new Uint8Array(data)), lightsRW: r.lights }).threads(this.panels.length);
    r.prePasses.push(new KernelPass(device, 'boardGlow', [k], isNight));
  }
}

/** The board shader for rays: no screen derivatives, the size of a picture element comes from the ray's footprint. */
export function rayBoards(wgsl: string): string {
  const out = wgsl.replace(/#ifdef SCREENS_COMPUTE[\s\S]*?#endif/, 'var<private> scr_foot: vec2f = vec2f(0.002);\nfn scr_pixel(uv: vec2f) -> vec2f { return scr_foot; }');
  if (out === wgsl) throw new Error('the LED board shader has changed: no SCREENS_COMPUTE block');
  return out;
}
