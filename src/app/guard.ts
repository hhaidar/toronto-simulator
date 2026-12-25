/**
 * Never a black screen without a word. A graphics chip that refuses a program or has no room for a picture tells nobody but those who listen, and the canvas stays empty while the page runs on.
 */
import type { AppBase } from 'playcanvas';
import { LEAN } from '../shared/device.ts';

/** Listens to the chip from the start. The answer: did it complain (on phones and tablets: in any case), and is the canvas of one colour in several frames in a row? Ask once the city should be there. */
export function watchChip(chip: GPUDevice): (app: AppBase, canvas: HTMLCanvasElement) => Promise<boolean> {
  let complaints = 0; chip.addEventListener('uncapturederror', (e) => { if (++complaints <= 3) console.error(`graphics chip: ${(e as GPUUncapturedErrorEvent).error.message.slice(0, 600)}`); });
  return async (app, canvas) => {
    for (let look = 0; look < 4; look++) { if (!complaints && !LEAN) return false; if (!(await empty(app, canvas))) return false; await new Promise((r) => setTimeout(r, 400)); }
    return true;
  };
}

/** Whether the next frame has the same colour everywhere. The canvas can only be read in the task that has drawn it. */
const empty = (app: AppBase, canvas: HTMLCanvasElement): Promise<boolean> => new Promise((ok) => app.once('frameend', () => {
  try {
    const n = 24, g = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!; g.drawImage(canvas, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data;
    let lo = 255, hi = 0; for (let i = 0; i < d.length; i++) if ((i & 3) !== 3) { lo = Math.min(lo, d[i]!); hi = Math.max(hi, d[i]!); } ok(hi - lo < 12);
  } catch { ok(false); }
}));
