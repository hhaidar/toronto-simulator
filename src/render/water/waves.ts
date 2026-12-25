/**
 * The state of the lake: 64 directional waves, longest first, drawn from a wind spectrum for the short fetch of an enclosed
 * harbour. Directions never change, only their strengths do, so a turning or freshening wind re-shapes the water without a jump.
 */
import { rng } from '../../core/geo.ts';

export const WAVES = 64, BATCHES = WAVES / 4, ROWS = 7;
const G = 9.81, SURFACE_TENSION = 7.28e-5, FETCH = 2600, LONGEST = 15, SHORTEST = 0.036, PREVAILING = -0.6;
const DLNK = Math.log(LONGEST / SHORTEST) / WAVES;

interface Wave { k: number; dx: number; dz: number; angle: number; omega: number; phase: number }

/**
 * Slope variance per unit ln(k) for wind U in m/s (Elfouhaily et al. 1997). The peak follows from fetch and wind; the short
 * end depends on friction and vanishes in light air, which is what leaves calm water glassy.
 */
export function saturation(k: number, U: number): number {
  const k0 = G / (U * U), om = 0.84 * Math.tanh(((k0 * FETCH) / 2.2e4) ** 0.4) ** -0.75, kp = k0 * om * om;
  const speed = (q: number) => Math.sqrt(G / q + SURFACE_TENSION * q), c = speed(k), r = Math.sqrt(k / kp);
  const gamma = 1.7 + 6 * Math.log10(Math.max(1, om)), sig = 0.08 * (1 + 4 / om ** 3);
  const peak = Math.exp(-1.25 * (kp / k) ** 2) * gamma ** Math.exp(-((r - 1) ** 2) / (2 * sig * sig)) * Math.exp((-om / Math.sqrt(10)) * (r - 1));
  const long = 0.5 * 0.006 * Math.sqrt(om) * (speed(kp) / c) * peak;
  const friction = U * Math.sqrt(0.001 * (0.8 + 0.065 * U)), cm = 0.23, km = 370, q = Math.log(friction / cm);
  const short = 0.5 * 0.01 * Math.max(0.06, 1 + (q < 0 ? q : 3 * q)) * (cm / c) * Math.exp(-0.25 * (k / km - 1) ** 2);
  return long + short;
}

export class Sea {
  /** ROWS × vec4 per batch: kx, kz, phase, slope amplitude, 1/k, cos and sin of the noise mix. */
  readonly table = new Float32Array(BATCHES * ROWS * 4);
  /** Slope variance of everything shorter than the shortest wave. */ tail = 0;
  /** Whitecaps: how many standard deviations steeper than usual a crest must be to break, 1 / that deviation, share of the lake covered. */
  readonly breaking: [number, number, number] = [9, 0, 0];
  private waves: Wave[] = [];
  private slow = -1; private fast = -1; private last = -1;
  private mix: number[] = [];

  constructor() {
    const R = rng(0x1a4e);
    for (let i = 0; i < WAVES; i++) {
      const k = ((2 * Math.PI) / LONGEST) * Math.exp((i + 0.15 + 0.7 * R()) * DLNK);
      // neighbours in length get very different headings; long waves keep closer to the wind than ripples do
      const u = 2 * ((i * 0.618034 + 0.27) % 1) - 1, wide = 1.15 + 1.1 * (i / WAVES), angle = PREVAILING + Math.sign(u) * Math.abs(u) ** 1.35 * wide;
      this.waves.push({ k, dx: Math.cos(angle), dz: Math.sin(angle), angle, omega: Math.sqrt(G * k + SURFACE_TENSION * k ** 3), phase: R() * 2 * Math.PI });
      this.mix.push(R() * 2 * Math.PI);
    }
    const t = this.table;
    this.waves.forEach((w, i) => {
      const o = Math.floor(i / 4) * ROWS * 4 + (i % 4);
      t[o] = w.k * w.dx; t[o + 4] = w.k * w.dz; t[o + 16] = 1 / w.k; t[o + 20] = Math.cos(this.mix[i]!); t[o + 24] = Math.sin(this.mix[i]!);
    });
  }

  /** Smoothed wind the long waves have had time to answer to. */ get wind(): number { return this.slow; }

  update(time: number, dt: number, wind: number, windDir: number): void {
    const U = Math.max(0.8, wind); if (this.last < 0 || Math.abs(U - this.last) > 1.5) this.slow = this.fast = U; // first frame, or somebody picked another weather
    this.last = U;
    this.slow += (U - this.slow) * (1 - Math.exp(-dt / 14)); this.fast += (U - this.fast) * (1 - Math.exp(-dt / 2.5));
    const t = this.table, w = this.waves, weight = w.map((q) => 0.14 + 0.86 * Math.cos((q.angle - windDir) / 2) ** 6), mean = weight.reduce((a, b) => a + b, 0) / WAVES;
    for (let i = 0; i < WAVES; i++) {
      const q = w[i]!, o = Math.floor(i / 4) * ROWS * 4 + (i % 4), f = i / WAVES, u = this.slow + (this.fast - this.slow) * Math.min(1, Math.max(0, (f - 0.35) / 0.3));
      const catching = Math.min(1, (u / 4) ** 1.6); // a breath of air slides over the water without raising waves
      const swell = 0.0008 * Math.exp(-((Math.log(q.k / 0.85) / 0.5) ** 2)) + 0.0007 * Math.exp(-((Math.log(q.k / 5) / 0.85) ** 2)); // what boats and quay walls leave behind, whatever the wind
      const p = (q.phase - q.omega * time) % (2 * Math.PI);
      t[o + 8] = p; t[o + 12] = Math.sqrt(2 * DLNK * ((saturation(q.k, u) * weight[i]! * catching) / mean + swell));
    }
    let steep = 0; for (let i = 0; i < 24; i++) steep += t[Math.floor(i / 4) * ROWS * 4 + (i % 4) + 12]! ** 2 / 2;
    // the first caps show at about 5 m/s, and a gale streaks the harbour white
    const limit = 3.75 - 0.15 * this.slow; this.breaking[0] = limit; this.breaking[1] = 1 / Math.sqrt(steep); this.breaking[2] = this.slow < 4.5 ? 0 : 0.95 * Math.exp(-0.5 * limit * limit) / limit;
    this.tail = saturation(260, Math.max(2, this.fast)) * 1.6 * Math.min(1, (this.fast / 4) ** 1.6);
  }

  /** The tiling noise that sea.wgsl mixes into the phases, 256² RGBA8, and how far wave groups have drifted. */ noise: Uint8Array | null = null; readonly drift: [number, number] = [0, 0];
  /** Surface height above the mean level, for things that float. Matches the drawn water to within its small ripples. */
  heightAt(x: number, z: number, calm = 1): number {
    const t = this.table, n = this.noise; let h = 0, gx = 0, gz = 0;
    if (n) { const s = 256 / 236, u = (x - this.drift[0]) * s - 0.5, v = (z - this.drift[1]) * s - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, at = (a: number, b: number, c: number) => n[(((j + b) & 255) * 256 + ((i + a) & 255)) * 4 + c]!, mix = (c: number) => (((at(0, 0, c) * (1 - fu) + at(1, 0, c) * fu) * (1 - fv) + (at(0, 1, c) * (1 - fu) + at(1, 1, c) * fu) * fv) / 255 - 0.5) * 9; gx = mix(0); gz = mix(1); }
    for (let i = 0; i < 20; i++) { const o = Math.floor(i / 4) * ROWS * 4 + (i % 4); h += t[o + 12]! * t[o + 16]! * Math.cos(t[o]! * x + t[o + 4]! * z + t[o + 8]! + t[o + 20]! * gx + t[o + 24]! * gz); }
    return h * calm;
  }
}
