/** A Geo as the GPU wants it. Free of engine imports, so workers can use it. */
import type { Geo, PartDef } from '../core/geo.ts';
import { defineMaterial, materialTable, type Mat } from '../core/materials.ts';
import { isCabin, isCutout, isDoorway, isHall } from './mats.ts';

export interface PackedGeo {
  /** 28 bytes per vertex: position f32×3, normal i8×4, uv f32×2, material u16, part u16. */ buf: ArrayBuffer; n: number;
  min: [number, number, number]; max: [number, number, number];
  opaque: Uint16Array | Uint32Array | null; cut: Uint16Array | Uint32Array | null; tris: number;
  /** So many indices at the end of `opaque` belong to cabin glass, which has a shader of its own, so many behind them to the glass of halls, and so many before them to open doors. */ panes: number; halls: number; ways: number;
  /** Largest horizontal distance from the origin. */ r: number; parts: PartDef[];
}

/** Interleave the vertices and split the triangles into opaque and cut-out ones. */
/** What is drawn apart from the plain solid surfaces, by number of the material: 1 cut out or see-through, 2 glass of a cabin, 3 glass before a hall, 4 an open door of a vehicle. Thousands of models ask, so every material is looked at once. */
let known = new Uint8Array(4096), knows = 0;
function sorts(): Uint8Array {
  const T = materialTable(); if (T.length > known.length) { const more = new Uint8Array(T.length * 2); more.set(known); known = more; }
  for (; knows < T.length; knows++) { const m = T[knows]!; known[knows] = isCutout(m) ? 1 : isCabin(m) ? 2 : isHall(m) ? 3 : isDoorway(m) ? 4 : 0; } return known;
}
export function packGeo(g: Geo): PackedGeo {
  const n = g.vertexCount, buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), i8 = new Int8Array(buf), u16 = new Uint16Array(buf), sort = sorts(), { pos, nrm, uv, mat, part, idx } = g;
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, r = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 7, b = i * 28 + 12, x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!; f[o] = x; f[o + 1] = y; f[o + 2] = z;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; const h = x * x + z * z; if (h > r) r = h;
    i8[b] = Math.round(nrm[i * 3]! * 127); i8[b + 1] = Math.round(nrm[i * 3 + 1]! * 127); i8[b + 2] = Math.round(nrm[i * 3 + 2]! * 127);
    f[o + 4] = uv[i * 2]!; f[o + 5] = uv[i * 2 + 1]!; u16[i * 14 + 12] = mat[i]!; u16[i * 14 + 13] = part[i] ?? 0;
  }
  let c = 0, panes = 0, halls = 0, ways = 0; for (let t = 0; t < idx.length; t += 3) { const m = sort[mat[idx[t]!]!]!; if (m === 1) c += 3; else if (m === 2) panes += 3; else if (m === 3) halls += 3; else if (m === 4) ways += 3; }
  const make = (k: number) => (n < 65536 ? new Uint16Array(k) : new Uint32Array(k)), opaque = make(idx.length - c), cut = make(c); let a = 0, b = 0, h = opaque.length - halls, q = h - panes, d = q - ways;
  for (let t = 0; t < idx.length; t += 3) {
    const m = sort[mat[idx[t]!]!]!, i = idx[t]!, j = idx[t + 1]!, k = idx[t + 2]!;
    if (m === 1) { cut[b++] = i; cut[b++] = j; cut[b++] = k; } else if (m === 2) { opaque[q++] = i; opaque[q++] = j; opaque[q++] = k; } else if (m === 3) { opaque[h++] = i; opaque[h++] = j; opaque[h++] = k; } else if (m === 4) { opaque[d++] = i; opaque[d++] = j; opaque[d++] = k; } else { opaque[a++] = i; opaque[a++] = j; opaque[a++] = k; }
  }
  return { buf, n, min: [x0, y0, z0], max: [x1, y1, z1], opaque: opaque.length ? opaque : null, panes, halls, ways, cut: b ? cut : null, tris: g.triangleCount, r: Math.sqrt(r), parts: g.parts };
}
export const packed = (g: Geo | PackedGeo): PackedGeo => ('buf' in g ? g : packGeo(g));
/** Only the moving parts of the nearest level are kept. The others find theirs among them by kind and place, so they may have fewer of them, and in any order. */
export function sameParts(id: string, p: PackedGeo, p0: PackedGeo): void {
  if (p.parts === p0.parts || !p.parts.length) return; const free = new Set(p0.parts.keys());
  const to = p.parts.map((q) => { let at = -1, best = Infinity; for (const k of free) { const o = p0.parts[k]!, d = Math.hypot(o.pivot[0] - q.pivot[0], o.pivot[1] - q.pivot[1], o.pivot[2] - q.pivot[2]); if (o.kind === q.kind && d < best - 1e-4) { best = d; at = k; } } free.delete(at); if (at < 0) console.error(`model ${id}: a farther level moves something (${q.kind}) that the nearest does not have`); return at + 1; });
  if (to.some((v, k) => v !== k + 1)) { const u = new Uint16Array(p.buf); for (let i = 13; i < u.length; i += 14) if (u[i]) u[i] = to[u[i]! - 1]!; } p.parts = p0.parts;
}
/** Everything in a packed model that can change threads without a copy. */
export const buffersOf = (p: PackedGeo): ArrayBuffer[] => [p.buf, p.opaque?.buffer, p.cut?.buffer].filter((b): b is ArrayBuffer => !!b);

/** Material ids are handed out in load order, so a worker's ids mean nothing here: define its materials and translate. Returns their ids here. */
export function adopt(models: PackedGeo[], table: readonly Mat[]): Uint16Array {
  const ids = Uint16Array.from(table, ({ id: _, name, ...def }) => defineMaterial(name, def));
  for (const m of models) renumber(m.buf, ids); return ids;
}
/** Gives the vertices the numbers that their materials have here. */
export function renumber(buf: ArrayBuffer, ids: Uint16Array): void { const u = new Uint16Array(buf); for (let i = 12; i < u.length; i += 14) u[i] = ids[u[i]!]!; }
