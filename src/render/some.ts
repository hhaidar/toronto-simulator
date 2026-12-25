/** Things of which only some pixels are drawn: while two levels of detail share one, or while it comes up at the edge of sight. The picture is rebuilt over several frames, which makes it a soft change. */
import { registerChunk } from './gpu.ts';
import src from './wgsl/some.wgsl' with { type: 'text' };
registerChunk('some', src);

/** Entry for a list of what to draw: slot `i` with this share of its pixels, or (`rest`) with all the others; `missing` in some.wgsl reads it. Null: nothing is left of it. */
export const some = (i: number, share: number, rest: boolean): number | null => {
  const q = Math.round(Math.max(0, Math.min(1, share)) * 2047);
  return rest ? (q === 0 ? i : q === 2047 ? null : (i | (q << 20) | 0x80000000) >>> 0) : q === 0 ? null : q === 2047 ? i : (i | (q << 20)) >>> 0;
};
