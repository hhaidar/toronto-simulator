/** Cartons: those that stand at the edge of the hold of a van or a truck that is being unloaded (sim/deliver.ts), and those in the arms of the driver (world/arms.ts). */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import type { Deliveries } from '../sim/deliver.ts';
import { PARCELS, TAKEN, type VehicleState } from '../sim/types.ts';
import { BOXES } from '../world/arms.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';

/** How many there can be at once. */
export const PARCEL_SLOTS = BOXES + 20;
const card = defineMaterial('parcel.card', { color: [1, 1, 1], rough: 0.92, tint: true, noSnow: true }), tape = defineMaterial('parcel.tape', { color: [0.62, 0.5, 0.34], rough: 0.3, noSnow: true }), label = defineMaterial('parcel.label', { color: [0.88, 0.88, 0.86], rough: 0.6, noSnow: true }), ink = defineMaterial('parcel.ink', { color: [0.06, 0.055, 0.05], rough: 0.8, noSnow: true });
/** The size that the model is made in; the others are stretched. */ const [W, H, D] = PARCELS[2]!;
/** Origin in the middle, front to -Z: a carton with tape along its seam, a shipping label on the lid and on the front, and two arrows that say which way is up. */
export function parcelModel(): Geo[] {
  return [0, 1].map((lod) => {
    const g = new Geo(), x = W / 2, y = H / 2, z = D / 2, e = 0.0012; g.use(card); if (lod) g.box(0, 0, 0, W, H, D); else g.bevelBox(0, 0, 0, W, H, D, 0.004);
    g.use(tape).box(0, y, 0, W + 0.002, e * 2, 0.05, 'yxX'); for (const s of [1, -1]) g.box(s * x, y - 0.034, 0, e * 2, 0.07, 0.05, 'yY'); if (lod) return g;
    // the seam under the tape, the edges of the flaps
    g.use(ink).box(0, y - 0.0005, 0, W - 0.01, 0.0016, 0.0016, 'yxX');
    const lid = (m: number, a: number, b: number, c: number, d: number, up: number) => g.use(m).quad([a, y + up, d], [b, y + up, d], [b, y + up, c], [a, y + up, c]), front = (m: number, a: number, b: number, c: number, d: number, up: number) => g.use(m).quad([b, c, -z - up], [a, c, -z - up], [a, d, -z - up], [b, d, -z - up]);
    lid(label, 0.03, 0.18, 0.04, 0.145, e); lid(ink, 0.04, 0.1, 0.05, 0.056, e * 2); lid(ink, 0.04, 0.12, 0.062, 0.068, e * 2); for (let i = 0; i < 9; i++) lid(ink, 0.045 + i * 0.0135, 0.045 + i * 0.0135 + (i % 3 ? 0.005 : 0.009), 0.09, 0.13, e * 2);
    front(label, -0.17, -0.04, -0.03, 0.06, e); front(ink, -0.16, -0.09, 0.04, 0.046, e * 2); for (let i = 0; i < 8; i++) front(ink, -0.16 + i * 0.014, -0.16 + i * 0.014 + (i % 3 ? 0.005 : 0.009), -0.02, 0.012, e * 2);
    for (const a of [0.09, 0.14]) { front(ink, a - 0.006, a + 0.006, -0.06, -0.012, e); g.quad([a + 0.018, -0.012, -z - e], [a - 0.018, -0.012, -z - e], [a - 0.0005, 0.018, -z - e], [a + 0.0005, 0.018, -z - e]); }
    front(ink, 0.066, 0.164, -0.073, -0.068, e); return g;
  });
}
/** Mostly brown, now and then a white one (sRGB, 0xBBGGRR). */
const CARD = [0x5b84ad, 0x5379a2, 0x638cb4, 0x4c7098, 0xdfe5e8, 0x5b84ad, 0x6a92b8];

/** What is needed of the simulation. */ interface Sim { vehicles: VehicleState; loads?: Deliveries | null }
export class Parcels {
  /** By number of the slot, while the same parcel is in it: where it was in the last frame. */ private readonly was = new Float32Array(PARCEL_SLOTS * 4); private readonly q = [0, 0, 0, 0]; private n = 0;
  constructor(private readonly obj: Objects, private readonly model: number, private readonly first: number) {}
  /** Parcel n of delivery k where it stands in its vehicle: its middle, yaw and pitch. Its number in the list of vehicles is needed because that one knows the slope. */
  private stands(s: Sim, k: number, n: number, out: number[]): boolean {
    const V = s.vehicles, q = this.q; if (!s.loads!.parcel(k, n, q)) return false; const id = s.loads!.car[k]!; let i = 0; while (i < V.count && V.id[i] !== id) i++; if (i === V.count) return false;
    const yaw = V.yaw[i]!, p = V.pitch[i]!, sn = Math.sin(yaw), cs = Math.cos(yaw), y0 = q[2]! + PARCELS[q[0]!]![1] / 2, y = Math.cos(p) * y0 - Math.sin(p) * q[3]!, z = Math.sin(p) * y0 + Math.cos(p) * q[3]!; out[0] = V.x[i]! + cs * q[1]! + sn * z; out[1] = V.y[i]! + y; out[2] = V.z[i]! - sn * q[1]! + cs * z; out[3] = yaw; out[4] = p; return true;
  }
  private put(id: number, kind: number, x: number, y: number, z: number, yaw: number, pitch: number): void {
    if (this.n >= PARCEL_SLOTS) return; const f = this.obj.floats, u = this.obj.uints, w = this.was, m = this.n++, o = (this.first + m) * 16, b = m * 4, near = w[b + 3] === id && Math.abs(w[b]! - x) + Math.abs(w[b + 1]! - y) + Math.abs(w[b + 2]! - z) < 0.6, size = PARCELS[kind]!;
    f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = f[o + 7] = yaw; f[o + 4] = near ? w[b]! : x; f[o + 5] = near ? w[b + 1]! : y; f[o + 6] = near ? w[b + 2]! : z; f[o + 8] = size[0] / W; f[o + 9] = size[1] / H; f[o + 10] = pitch; f[o + 11] = 0; u[o + 12] = CARD[id % CARD.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0; w[b] = x; w[b + 1] = y; w[b + 2] = z; w[b + 3] = id;
  }
  update(crowd: Crowd, s: Sim | null): void {
    const L = s?.loads, at = [0, 0, 0, 0, 0]; this.n = 0; if (!L) return;
    crowd.stood = (id, out) => { const k = L.by(id); if (k < 0 || !this.stands(s, k, L.now[k]!, at)) return false; out[0] = at[0]!; out[1] = at[1]!; out[2] = at[2]!; return true; };
    // which parcel it is: the same in the hold and in the arms
    const B = crowd.parcels, name = (k: number, n: number) => ((L.car[k]! & 0xffff) * 8 + n) % 1048573; for (let m = 0; m < B.n; m++) { if (B.kind[m]! >= TAKEN) continue; const b = m * 5, k = L.by(B.id[m]!), id = k < 0 ? 0 : name(k, L.now[k]!); B.tint[m] = CARD[id % CARD.length]!; this.put(id, B.kind[m]!, B.at[b]!, B.at[b + 1]!, B.at[b + 2]!, B.at[b + 3]!, B.at[b + 4]!); }
    for (let k = 0; k < L.step.length; k++) for (let n = 1; n <= L.left[k]!; n++) if (this.stands(s, k, n, at)) this.put(name(k, n), this.q[0]!, at[0]!, at[1]!, at[2]!, at[3]!, at[4]!); this.obj.setDynamic(this.model, this.first, this.n);
  }
}
