/** The earth of flower beds and planters, made of their outlines: a raised sheet with a sloping rim, and the stone round it. Runs wherever plants are opened (plant-squares.ts). */
import earcut from 'earcut';
import { STUFF, type PlantMesh } from '../models/plants/kit.ts';
import { CURB_H as G } from '../shared/geo-ref.ts';

/** An outline that carries earth, with the height of its rim if that is of stone. */
export interface Bed { ring: number[]; stone?: number }
/** Beds of a square as one raised sheet of earth; `plant`: number of the record that says where it lies. */
export interface Sheet { x: number; z: number; r: number; plant: number; mesh: PlantMesh; /** walled planters: seen from afar, and they cast shadows */ tall: boolean }

/** A rim that is higher than a kerb is a wall. */ const walled = (stone = 0): boolean => stone > G;
const area = (r: readonly number[]): number => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return a / 2; };

/** Beds as raised sheets of earth with a sloping rim, seen from the middle of the square in which they lie. */
export function sheets(beds: readonly Bed[], ox: number, oz: number): Sheet[] {
  const out: Sheet[] = []; let P: number[] = [], N: number[] = [], I: number[] = [], S: number[] = [];
  const flush = (tall: boolean): void => { const n = P.length / 3; if (!n) return; const data = new ArrayBuffer(n * 24), f = new Float32Array(data), i8 = new Int8Array(data), u8 = new Uint8Array(data); let r = 0; for (let i = 0; i < n; i++) { f.set([P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!], i * 6); r = Math.max(r, Math.hypot(P[i * 3]!, P[i * 3 + 2]!)); const o = i * 24; for (let e = 0; e < 3; e++) i8[o + 12 + e] = Math.round(N[i * 3 + e]! * 127); u8.set([128, 128, 128, S[i]!, 0, 0, 235, 0], o + 16); } out.push({ x: ox, z: oz, r, plant: 0, tall, mesh: { data, n, idx: Uint16Array.from(I), tris: I.length / 3 } }); P = []; N = []; I = []; S = []; };
  for (const tall of [false, true]) {
    for (const { ring, stone } of beds) {
      if (walled(stone) !== tall) continue; const n = ring.length / 2, sg = area(ring) > 0 ? 1 : -1, inner: number[] = []; if (P.length / 3 + n * 28 > 60000) flush(tall);
      if (stone) kerb(ring, sg, ox, oz, P, N, I, S, stone); const lift = tall ? stone! - 0.09 : stone ? 0.1 : 0.05, edge = tall ? 0.36 : stone ? 0.2 : 0.1, foot = stone ? lift : 0.004, out = tall ? 0.25 : stone ? 0.12 : -0.012;
      const at = P.length / 3; for (let e = 0; e < n; e++) { const p = (e + n - 1) % n, q = (e + 1) % n, x = ring[e * 2]!, z = ring[e * 2 + 1]!, a = Math.atan2(z - ring[p * 2 + 1]!, x - ring[p * 2]!), b = Math.atan2(ring[q * 2 + 1]! - z, ring[q * 2]! - x), nx = -(Math.sin(a) + Math.sin(b)) * sg, nz = (Math.cos(a) + Math.cos(b)) * sg, m = Math.hypot(nx, nz) || 1, k2 = Math.min(2.2, 2 / Math.max(0.6, m)), w = edge * k2, X = x + (nx / m) * w, Z = z + (nz / m) * w; P.push(x - ox + (nx / m) * out, G + foot, z - oz + (nz / m) * out, X - ox, G + lift, Z - oz); S.push(STUFF.Soil, STUFF.Soil); N.push((-nx / m) * 0.5, 0.86, (-nz / m) * 0.5, 0, 1, 0); inner.push(X, Z); }
      for (let e = 0; e < n; e++) { const q = (e + 1) % n; I.push(at + e * 2, at + q * 2, at + e * 2 + 1, at + e * 2 + 1, at + q * 2, at + q * 2 + 1); } for (const t of earcut(inner)) I.push(at + t * 2 + 1);
    } flush(tall);
  } return out;
}

/** The stone rim of a raised bed: outer face, a rounded edge, the top, and a step down to the earth. A wall has a coping that stands out a little. */
function kerb(ring: readonly number[], sg: number, ox: number, oz: number, P: number[], N: number[], I: number[], S: number[], H: number): void {
  const n = ring.length / 2, prof: [number, number, number, number][] = walled(H) ? [[0.03, 0, -1, 0], [0.03, H - 0.09, -1, 0], [0.03, H - 0.09, 0, -1], [0, H - 0.09, 0, -1], [0, H - 0.09, -1, 0], [0, H - 0.014, -1, 0], [0.014, H, 0, 1], [0.276, H, 0, 1], [0.29, H - 0.014, 1, 0], [0.29, H - 0.16, 1, 0]] : [[0, 0, -1, 0], [0, 0.13, -1, 0], [0.012, 0.146, -0.7, 0.7], [0.03, 0.15, 0, 1], [0.13, 0.15, 0, 1], [0.142, 0.14, 0.7, 0.7], [0.145, 0.08, 1, 0]]; // inwards, up, and the normal in that plane
  for (let e = 0; e < n; e++) { const q = (e + 1) % n, h = (e + n - 1) % n, k = (q + 1) % n, x = ring[e * 2]!, z = ring[e * 2 + 1]!, X = ring[q * 2]!, Z = ring[q * 2 + 1]!, l = Math.hypot(X - x, Z - z) || 1, nx = (-(Z - z) / l) * sg, nz = ((X - x) / l) * sg, mitre = (i: number, j: number): [number, number] => { const a = [-(ring[j * 2 + 1]! - ring[i * 2 + 1]!) * sg, (ring[j * 2]! - ring[i * 2]!) * sg], b = Math.hypot(a[0]!, a[1]!) || 1, ux = a[0]! / b + nx, uz = a[1]! / b + nz, m = Math.hypot(ux, uz) || 1, s = Math.min(2, 1 / Math.max(0.4, (ux / m) * nx + (uz / m) * nz)); return [(ux / m) * s, (uz / m) * s]; }, m0 = mitre(h, e), m1 = mitre(q, k), at = P.length / 3;
    for (const [o, y, a, b] of prof) { P.push(x - ox + m0[0] * o, G + y, z - oz + m0[1] * o, X - ox + m1[0] * o, G + y, Z - oz + m1[1] * o); N.push(nx * a, b, nz * a, nx * a, b, nz * a); S.push(STUFF.Stone, STUFF.Stone); } for (let i = 0; i + 1 < prof.length; i++) { const v = at + i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
  }
}
