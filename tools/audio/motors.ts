/** The engine of src/audio/engine.ts outside a browser: for loops of cars that pass by (build.ts) and for looking at it. */
import { DIALS, text, type Birth, type Dial } from '../../src/audio/engine.ts';
import type { Voicing } from '../../src/drive/voices.ts';

interface Works { process(i: Float32Array[][], o: Float32Array[][], p: Record<string, Float32Array>): boolean }
/** An engine that knows nothing but its own text, as in the audio thread. */
export function build(voice: Voicing, rate: number, { code = text(), ...o }: Partial<Birth> & { code?: string } = {}): Works {
  let K: (new (o: { processorOptions: Birth }) => Works) | null = null; new Function('sampleRate', 'registerProcessor', 'AudioWorkletProcessor', code)(rate, (_: string, c: typeof K) => { K = c; }, class { readonly port = {}; });
  return new (K! as new (o: { processorOptions: Birth }) => Works)({ processorOptions: { voice, seed: 3, swap: 0.3, cold: false, ...o } });
}
/** Lets it run; `dials` says how, second by second. */
export function run(m: Works, rate: number, seconds: number, dials: (t: number) => Partial<Record<Dial, number>>): [Float32Array, Float32Array] {
  const n = Math.floor((seconds * rate) / 128), l = new Float32Array(n * 128), r = new Float32Array(n * 128), p = Object.fromEntries(DIALS.map((d) => [d, new Float32Array(1)])) as Record<Dial, Float32Array>;
  for (let b = 0; b < n; b++) { const q: Partial<Record<Dial, number>> = { run: 1, gain: 1, ...dials((b * 128) / rate) }; for (const d of DIALS) p[d][0] = q[d] ?? 0; m.process([], [[l.subarray(b * 128, b * 128 + 128), r.subarray(b * 128, b * 128 + 128)]], p); } return [l, r];
}
