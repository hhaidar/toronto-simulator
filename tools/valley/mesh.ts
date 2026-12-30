/**
 * The ground of the valley with its roads in it: cuts and banks beside them, a bed below them, open ground under their bridges. Large even parts become few large triangles (src/shared/valley.ts says how they
 * are written down). `lay` puts it into rise.json, so that everybody who knows the land knows the valley, and says where the flat ground of the streets has to make room for it.
 */
import { LAKE_Y, WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt, type RiseFile } from '../../src/shared/rise.ts';
import { V_BOX, V_CELL, V_H, V_TILE, V_W, setValley, valley, walkValley, type ValleyFile } from '../../src/shared/valley.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { buffer, diff, type Field, lineLen, polySet, tidy, union, type Line, type Paths } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import type { Edge } from './align.ts';
import type { Span } from './heights.ts';
import { spread } from '../../src/shared/flare.ts';
import { shelve } from './ledges.ts';
import { banks, relief, reliefAt } from './relief.ts';
import { digPonds, packPonds, type Pond } from './ponds.ts';
import { dig, packRivers, type Station } from './river.ts';
import { terrace } from './terraces.ts';
import { bank, type Track } from './tracks.ts';

/** The bed lies that much below the road; banks fall and rise that steeply, a ditch's width from the pavement where the land is higher. */
const BED = 0.42, /* (it is drawn a kerb higher than the number says, like all ground beside a street) */ BANK = 0.55, DITCH = 5.6, VERGE = 1.6;
/** Metres that the drawn ground may be off, near a road and elsewhere. */
const FINE = 0.05, ROUGH = 0.28;

/** The rim of the valley without steps: as measured it begins from one point of the grid to the next, and its outline ran in squares. Here it goes down over a few metres, along a rounded line. */
function rounded(g: Float32Array): Float32Array {
  const W = [0.054, 0.242, 0.408, 0.242, 0.054], R = 2; let a = new Float32Array(g.length), b = new Float32Array(g.length); for (let o = 0; o < g.length; o++) a[o] = Math.abs(g[o]!) > (WORLD.minZ + Math.floor(o / V_W) * V_CELL > 4690 ? 0.3 : 0.05) ? 1 : 0; // (at the harbour a hand's breadth of old bank would keep the water out)
  for (let round = 0; round < 2; round++) for (const [dx, dz] of [[1, 0], [0, 1]] as const) { for (let j = 0; j < V_H; j++) for (let i = 0; i < V_W; i++) { let s = 0; for (let k = -R; k <= R; k++) s += W[k + R]! * a[Math.max(0, Math.min(V_H - 1, j + k * dz)) * V_W + Math.max(0, Math.min(V_W - 1, i + k * dx))]!; b[j * V_W + i] = s; } [a, b] = [b, a]; }
  return g.map((v, o) => { const t = Math.max(0, Math.min(1, (a[o]! - 0.4) / 0.5)); return v * t * t * (3 - 2 * t); });
}

/** Heights of the ground after the roads went in, and how close to a road each place is. */
export function carve(low: readonly Edge[], spans: ReadonlyMap<Edge, readonly Span[]>, water: readonly Station[][] = [], still: readonly Pond[] = [], ways: readonly Track[] = [], street: (x: number, z: number) => boolean = () => false, open?: Field): { h: Float32Array; tol: Float32Array } {
  const h = rounded(relief()), n = h.length, cut = new Float32Array(n).fill(1e6), fill = new Float32Array(n).fill(-1e6), near = new Float32Array(n).fill(1e6), R = 60;
  const met = new Map<number, Edge[]>(); for (const e of low) for (const n of [e.a, e.b]) (met.get(n) ?? met.set(n, []).get(n)!).push(e);
  for (const e of low) {
    const long = lineLen(e.pts), wide = spread(e, (k) => met.get(k)!, long), half = e.width / 2 + 0.35, own = spans.get(e) ?? [], best = new Map<number, [d: number, y: number, open: boolean, x: number, z: number]>(); let run = 0; // (of every road the nearest place counts: farther along it is higher or lower)
    for (let i = 1; i < e.elev!.length; i++) {
      const x0 = e.pts[i * 2 - 2]!, z0 = e.pts[i * 2 - 1]!, x1 = e.pts[i * 2]!, z1 = e.pts[i * 2 + 1]!, y0 = e.elev![i - 1]!, y1 = e.elev![i]!, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), s0 = run; run += L; if (L < 1e-6) continue;
      const open = own.some(([a, b]) => s0 + L / 2 > a && s0 + L / 2 < b), deep = Math.max(Math.abs(y0), Math.abs(y1)); if (deep < 0.01 && L > 200) continue;
      for (let j = Math.max(0, Math.ceil((Math.min(z0, z1) - R - WORLD.minZ) / V_CELL)); j <= Math.min(V_H - 1, (Math.max(z0, z1) + R - WORLD.minZ) / V_CELL); j++) for (let k = Math.max(0, Math.ceil((Math.min(x0, x1) - R - V_BOX.minX) / V_CELL)); k <= Math.min(V_W - 1, (Math.max(x0, x1) + R - V_BOX.minX) / V_CELL); k++) {
        const x = V_BOX.minX + k * V_CELL, z = WORLD.minZ + j * V_CELL, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (L * L))), d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t) - half - wide(s0 + L * t)[-(x - x0) * dz + (z - z0) * dx > 0 ? 1 : 0]!, o = j * V_W + k; if (d > R) continue; const b = best.get(o); if (b && b[0] <= d) continue; best.set(o, [d, y0 + (y1 - y0) * t, open, x0 + dx * t, z0 + dz * t]);
      }
    }
    for (const [o, [d, y, open, x, z]] of best) {
      // below a bridge there is air, but where one ends at the height of the street the ground comes up to it: a pit beside the lane would hold every car
      if (open && !(Math.abs(y) < 1.7 && h[o]! > y - 1.7)) { if (d < 8) cut[o] = Math.min(cut[o]!, y - 1.7); continue; } const bed = y - BED * Math.min(1, Math.abs(y) / 0.12);
      const [lo, hi] = banks(bed, d, DITCH, VERGE, BANK, h[o]!, bed - reliefAt(x, z)); near[o] = Math.min(near[o]!, d); cut[o] = Math.min(cut[o]!, hi); fill[o] = Math.max(fill[o]!, lo);
    }
  }
  const tol = new Float32Array(n); for (let o = 0; o < n; o++) { h[o] = Math.min(cut[o]!, Math.max(fill[o]!, h[o]!)); tol[o] = near[o]! < 9 || Math.abs(h[o]!) < 0.8 ? FINE : ROUGH; }
  // apart from the river nothing is lower than the lake, or the lake would stand there
  for (let j = 0; j < V_H; j++) for (let i = 0; i < V_W; i++) { const o = j * V_W + i; if (h[o]! < LAKE_Y - 0.1) h[o] = Math.max(h[o]!, LAKE_Y + 0.3 - riseAt(V_BOX.minX + i * V_CELL, WORLD.minZ + j * V_CELL)); }
  const held = terrace(h, near, tol, DITCH, FINE); console.log(`valley: the ground cut back to the floor of ${held} houses that stand on a slope`);
  bank(h, near, tol, ways, street, FINE); dig(h, near, tol, water, open); digPonds(h, near, tol, still); shelve(h, near, tol, FINE); return { h, tol };
}

/** How far the ground would be off if a triangle's long side were not halved there, the worst of everything below it included, as a share of what is allowed. */
function errors(h: Float32Array, tol: Float32Array): Float32Array {
  const E = new Float32Array(h.length), at = (x: number, y: number) => y * V_W + x, get = (x: number, y: number): number => (x < 0 || y < 0 || x >= V_W || y >= V_H ? 0 : E[at(x, y)]!), own = (m: number, a: number, b: number) => Math.abs(h[m]! - (h[a]! + h[b]!) / 2) / tol[m]!;
  for (let s = 2; s <= V_TILE; s *= 2) {
    const r = s / 2, q = s / 4;
    // long sides along the axes, their middle at r; below them the diagonals of the squares of half the size
    for (let y = 0; y < V_H; y += s) for (let x = 0; x + s < V_W; x += s) { const m = at(x + r, y); E[m] = Math.max(own(m, at(x, y), at(x + s, y)), ...(s > 2 ? [get(x + q, y - q), get(x + q, y + q), get(x + s - q, y - q), get(x + s - q, y + q)] : [])); }
    for (let x = 0; x < V_W; x += s) for (let y = 0; y + s < V_H; y += s) { const m = at(x, y + r); E[m] = Math.max(own(m, at(x, y), at(x, y + s)), ...(s > 2 ? [get(x - q, y + q), get(x + q, y + q), get(x - q, y + s - q), get(x + q, y + s - q)] : [])); }
    // long sides along the diagonals of squares, in turns this way and that, but all the same way in the largest
    for (let y = 0; y + s < V_H; y += s) for (let x = 0; x + s < V_W; x += s) { const m = at(x + r, y + r), main = s === V_TILE || ((x + y) / s) % 2 === 0; E[m] = Math.max(main ? own(m, at(x, y), at(x + s, y + s)) : own(m, at(x + s, y), at(x, y + s)), E[at(x + r, y)]!, E[at(x, y + r)]!, E[at(x + s, y + r)]!, E[at(x + r, y + s)]!); }
  }
  return E;
}

export function packed(h: Float32Array, tol: Float32Array): ArrayBuffer {
  const E = errors(h, tol), bits: number[] = [], used = new Uint8Array(h.length); walkValley((x, y) => { const on = E[y * V_W + x]! > 1; bits.push(on ? 1 : 0); return on; }, (ax, ay, bx, by, cx, cy) => { used[ay * V_W + ax] = used[by * V_W + bx] = used[cy * V_W + cx] = 1; });
  const steps: number[] = []; for (let o = 0, was = 0; o < h.length; o++) if (used[o]) { const v = Math.round(h[o]! * 100); steps.push(v - was); was = v; }
  const flags = (bits.length + 7) >> 3, out = new ArrayBuffer(8 + flags + 2 * steps.length), b = new Uint8Array(out); new Uint32Array(out, 0, 2).set([bits.length, steps.length]); bits.forEach((v, i) => { if (v) b[8 + (i >> 3)]! |= 1 << (i & 7); }); steps.forEach((v, i) => { b[8 + flags + i] = v & 255; b[8 + flags + steps.length + i] = (v >> 8) & 255; }); return out;
}

/** Outlines of where the drawn ground lies more than `least` above or below the streets, traced through the smallest triangles. */
export function hollow(h: Float32Array, least = 0.05): Paths {
  const PW = V_W + 2, PH = V_H + 2, pad = new Float32Array(PW * PH); for (let j = 0; j < V_H; j++) pad.set(h.subarray(j * V_W, (j + 1) * V_W), (j + 1) * PW + 1); // (one row more all around, level: so every outline closes, along the edge of the map if it has to)
  const f = (o: number): number => Math.abs(pad[o]!) - least, next = new Map<string, [string, number, number]>(), rings: Line[] = [];
  const at = (a: number, b: number): [string, number, number] => { const [p, q] = a < b ? [a, b] : [b, a], u = f(p), t = Math.max(0.001, Math.min(0.999, u / (u - f(q)))), X = (o: number) => Math.max(V_BOX.minX, Math.min(WORLD.maxX, V_BOX.minX + ((o % PW) - 1) * V_CELL)), Z = (o: number) => Math.max(WORLD.minZ, Math.min(WORLD.maxZ, WORLD.minZ + (Math.floor(o / PW) - 1) * V_CELL)); return [`${p},${q}`, X(p) + (X(q) - X(p)) * t, Z(p) + (Z(q) - Z(p)) * t]; };
  const tri = (a: number, b: number, c: number): void => { // (clockwise as seen from above: the hollow lies to one side of each piece)
    const n = (f(a) > 0 ? 1 : 0) + (f(b) > 0 ? 1 : 0) + (f(c) > 0 ? 1 : 0); if (n === 0 || n === 3) return; for (const [p, q, r] of [[a, b, c], [b, c, a], [c, a, b]] as const) { if (n === 1 && f(p) > 0) { const s = at(p, q), e = at(p, r); next.set(s[0], e); start.set(s[0], s); } if (n === 2 && f(p) <= 0) { const s = at(p, r), e = at(p, q); next.set(s[0], e); start.set(s[0], s); } }
  };
  const start = new Map<string, [string, number, number]>();
  for (let j = 0; j + 1 < PH; j++) for (let i = 0; i + 1 < PW; i++) { const a = j * PW + i, b = a + 1, c = a + PW, d = c + 1; if (!pad[a] && !pad[b] && !pad[c] && !pad[d]) continue; if ((i + j) & 1) { tri(a, b, c); tri(b, d, c); } else { tri(a, b, d); tri(a, d, c); } }
  while (next.size) { const first = next.keys().next().value!, ring: Line = []; for (let k = first; ;) { const s = start.get(k)!, e = next.get(k); if (!e) break; ring.push(s[1], s[2]); next.delete(k); k = e[0]; if (k === first) break; } if (ring.length >= 6) rings.push(ring); }
  // a ring inside an odd number of others is an island in the hollow, or a hollow on such an island
  const box = rings.map((r) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d] as const; }), holds = (r: Line, x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  const levels: Line[][] = []; rings.forEach((r, i) => { let k = 0; const b = box[i]!; rings.forEach((q, j) => { const c = box[j]!; if (j !== i && c[0] <= b[0] && c[1] <= b[1] && c[2] >= b[2] && c[3] >= b[3] && holds(q, r[0]!, r[1]!)) k++; }); (levels[k] ??= []).push(r); });
  let all: Paths = []; for (const [k, l] of levels.entries()) if (l) { const s = union(polySet(l.map((r) => [r]))); all = k & 1 ? diff(all, s) : union(all, s); } return tidy(all, 0.05, 6);
}

/** Writes the valley into rise.json and makes it the land of this process; `spans`: outlines of the street bridges over it. */
export async function lay(low: readonly Edge[], bridges: ReadonlyMap<Edge, readonly Span[]>, water: readonly Station[][] = [], still: readonly Pond[] = [], ways: readonly Track[] = [], street?: (x: number, z: number) => boolean, open?: Field): Promise<{ mask: Paths; triangles: number; corners: number; bytes: number }> {
  const { h, tol } = carve(low, bridges, water, still, ways, street, open), file = packed(h, tol), rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley?: ValleyFile }; rise.valley = { mesh: Buffer.from(file).toString('base64'), spans: [], river: packRivers(water), ponds: packPonds(still) };
  await Bun.write(baked('rise.json'), JSON.stringify(rise)); setValley(rise.valley); const { valleyTris } = await import('../../src/shared/valley.ts');
  return { mask: hollow(valley!), triangles: valleyTris.length / 3, corners: (file.byteLength - 8) / 2, bytes: file.byteLength };
}
/** Adds the outlines of the street bridges, below which the valley goes on. */
export async function bridged(spans: Line[]): Promise<void> { const rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }; rise.valley.spans = spans; await Bun.write(baked('rise.json'), JSON.stringify(rise)); setValley(rise.valley); }
/** Where the ground of the streets makes room for the valley, as `lay` has said it: read from what is baked. */
export async function valleyMask(): Promise<Paths> { setValley(((await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }).valley); return hollow(valley!); }
/** A road of the valley that comes up to a street is the ground itself for its last metres: nothing else lies there. */
export const levelRoads = (s: Pick<StreetsFile, 'edges'>): Paths => union(...s.edges.flatMap((e) => (e.elev ?? []).flatMap((y, i, l) => (i && Math.min(Math.abs(y), Math.abs(l[i - 1]!)) < 0.6 ? [buffer([e.pts.slice(i * 2 - 2, i * 2 + 2)], e.width / 2, 'round')] : []))));
