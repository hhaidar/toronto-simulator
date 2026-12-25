/** Tiling noise for mist, gusts, steam and water. Baked once at start-up, always identical. */
import { rng } from '../../core/geo.ts';
import { atOnce, inTurns } from '../../shared/breathe.ts';

export const NOISE_SIZE = 256;

/** One channel: cells per tile along u and v, octaves, salt, and whether to fold it into billows. */
export type NoiseChannel = [cellsU: number, cellsV: number, octaves: number, salt: number, fold: boolean];

/** RGBA8, wraps in both directions. r = soft clouds, g = streaks running along u, b = billows, a = fine clouds. */
const SMOKE: NoiseChannel[] = [[4, 4, 5, 1, false], [3, 18, 3, 11, false], [5, 5, 4, 21, true], [14, 14, 4, 31, false]]; let ahead: Uint8Array | null = null;
export const bakeNoise = (): Uint8Array => { const n = ahead ?? bakeChannels(NOISE_SIZE, SMOKE); ahead = null; return n; };
/** Prepares it for the next call of `bakeNoise`, in stretches. */
export async function noiseAhead(): Promise<void> { ahead = await inTurns(bake(NOISE_SIZE, SMOKE)); }

export const bakeChannels = (size: number, channels: NoiseChannel[]): Uint8Array => atOnce(bake(size, channels));
function* bake(size: number, channels: NoiseChannel[]): Generator<undefined, Uint8Array> {
  const rand = rng(0x70c0);
  const G = 256, gx = new Float32Array(G * G), gy = new Float32Array(G * G);
  for (let i = 0; i < G * G; i++) { const a = rand() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  /** Gradient noise on a lattice that repeats every px by py cells. */
  const grad = (x: number, y: number, px: number, py: number, salt: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fade(fx), v = fade(fy);
    const at = (ix: number, iy: number, dx: number, dy: number) => {
      const k = ((((iy % py) + py) % py) * 57 + (((ix % px) + px) % px) * 131 + salt * 7919) % (G * G);
      return gx[k]! * dx + gy[k]! * dy;
    };
    const a = at(x0, y0, fx, fy), b = at(x0 + 1, y0, fx - 1, fy), c = at(x0, y0 + 1, fx, fy - 1), d = at(x0 + 1, y0 + 1, fx - 1, fy - 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const out = new Uint8Array(size * size * 4), tmp = new Float32Array(size * size);
  for (const [c, [fx, fy, oct, salt, fold]] of channels.entries()) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (!x && !(y & 15)) yield;
      let s = 0, amp = 1;
      for (let o = 0; o < oct; o++, amp *= 0.5) { const n = grad((x / size) * (fx << o), (y / size) * (fy << o), fx << o, fy << o, salt + o); s += (fold ? 0.35 - Math.abs(n) : n) * amp; }
      tmp[y * size + x] = s;
    }
    yield; // stretch the middle 98 % over the full range so every channel uses all of 0..1
    const s = Float32Array.from(tmp).sort(), lo = s[Math.floor(s.length * 0.01)]!, hi = s[Math.floor(s.length * 0.99)]!;
    for (let i = 0; i < tmp.length; i++) out[i * 4 + c] = Math.max(0, Math.min(255, Math.round(((tmp[i]! - lo) / (hi - lo)) * 255)));
  }
  return out;
}
