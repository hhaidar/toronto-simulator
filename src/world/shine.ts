/** Eyes that shine in the dark: how much of the light of lamps and headlights the eyes of a raccoon throw back to whoever looks at it. Without a lamp near them they stay dark. */
const CELL = 20, WORDS = 12;

export class Shine {
  private readonly cells = new Map<number, number[]>();
  /** Headlights and other lights that move, in the same form, and how dark the night is. */ private cars: Float32Array = new Float32Array(0); private count = 0; private night = 0;
  /** `lamps`: 12 numbers each, see Renderer.setStaticLights. */
  constructor(private readonly lamps: Float32Array, n: number) { for (let i = 0; i < n; i++) { if (lamps[i * WORDS + 1]! > 16) continue; const k = this.cell(lamps[i * WORDS]!, lamps[i * WORDS + 2]!), l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); } }
  private cell(x: number, z: number): number { return Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); }
  /** Once per frame, before `at`. */
  set(cars: Float32Array, count: number, night: number): void { this.cars = cars; this.count = count; this.night = night; }

  /** How bright the lamps of the street make a face at a place that looks along (fx, fz). */
  lit(x: number, y: number, z: number, fx: number, fz: number): number {
    const L = this.lamps, i = Math.floor(x / CELL), j = Math.floor(z / CELL); let sum = 0;
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const k of this.cells.get(a * 4096 + b) ?? []) {
      const o = k * WORDS, dx = L[o]! - x, dy = L[o + 1]! - y, dz = L[o + 2]! - z, r = L[o + 3]!, d2 = dx * dx + dy * dy + dz * dz, front = (dx * fx + dz * fz) / (Math.sqrt(d2) + 1e-4); if (d2 > r * r || front < 0) continue; const w = 1 - (d2 / (r * r)) ** 2, cone = L[o + 7]!; let e = ((w * w * Math.min(1, front * 1.6)) / (d2 + 0.6)) * (0.35 * L[o + 4]! + 0.55 * L[o + 5]! + 0.1 * L[o + 6]!);
      if (cone > -0.99) { const t = Math.min(1, Math.max(0, (-(dx * L[o + 8]! + dy * L[o + 9]! + dz * L[o + 10]!) / (Math.sqrt(d2) + 1e-4) - cone) / 0.35)); e *= t * t * (3 - 2 * t); } sum += e;
    }
    return sum / Math.PI;
  }

  /** For eyes at a place that look along (fx, fz), seen by the camera. */
  at(x: number, y: number, z: number, fx: number, fz: number, cam: { x: number; y: number; z: number }): number {
    const vx = cam.x - x, vy = cam.y - y, vz = cam.z - z, d = Math.hypot(vx, vy, vz); if (this.night < 0.03 || d > 45 || d < 0.01) return 0;
    const one = (L: Float32Array, o: number, soft: number): number => {
      const lx = L[o]! - x, ly = L[o + 1]! - y, lz = L[o + 2]! - z, r = L[o + 3]!, d2 = lx * lx + ly * ly + lz * lz; if (d2 > r * r) return 0; const l = Math.sqrt(d2) + 1e-4, front = (lx * fx + lz * fz) / l; if (front < 0) return 0;
      const w = 1 - (d2 / (r * r)) ** 2, cone = L[o + 7]!; let e = ((w * w) / (d2 + 0.6)) * (0.35 * L[o + 4]! + 0.55 * L[o + 5]! + 0.1 * L[o + 6]!); if (cone > -0.99) { const t = Math.min(1, Math.max(0, (-(lx * L[o + 8]! + ly * L[o + 9]! + lz * L[o + 10]!) / l - cone) / soft)); e *= t * t * (3 - 2 * t); }
      // nearly all of it goes back to where it came from
      const back = Math.max(0, (lx * vx + ly * vy + lz * vz) / (l * d)); return e * Math.min(1, front * 4) * (1.4 + 13 * back ** 12);
    };
    let sum = 0; const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const k of this.cells.get(a * 4096 + b) ?? []) sum += one(this.lamps, k * WORDS, 0.35) * this.night;
    for (let k = 0; k < this.count; k++) sum += one(this.cars, k * WORDS, 0.13);
    return Math.min(12, sum / Math.PI);
  }
}
