/**
 * The golden spectators of the stadium's north corners, modelled anew after photographs of "The Audience" by Michael Snow (1989).
 * Every person is written down in soft volumes (clay.ts, audience-parts.ts) at the places read from photographs, then brought down to
 * at most 1,500 triangles near and 120 far. `bun tools/landmarks/audience.ts` writes src/models/landmarks/audience-data.ts.
 * Metres. x to the viewer's right (0 = outer edge of the slab), y up from the lower front edge of the slab's head, z out of the wall.
 */
import { NW } from './audience-nw.ts';
import { NE } from './audience-ne.ts';
import { filter, fit, mesh, noise, reduce, seen, type Clay, type Loupe, type P3, type Skin } from './clay.ts';
import { walls } from './audience-walls.ts';

const { min, max, hypot, floor, sin, cos, PI, abs } = Math;
export interface Figure { clay: Clay; ne: boolean; /** lower tray */ low: boolean; loupes: readonly Loupe[]; near?: number }
export const FIGURES: Record<string, Figure> = Object.fromEntries([...Object.entries(NW).map(([k, f]) => [k, { ne: false, low: k[0] === 'L', ...f() }]), ...Object.entries(NE).map(([k, f]) => [k, { ne: true, low: k[0] === 'B', ...f() }])]);
export interface Level { pos: Float32Array; nrm: Float32Array; idx: Uint32Array; /** per triangle, 0 (crease) to 1.2 (worn) */ tone: Float32Array }

/** Everywhere people stand or fly: from the pavement below, from the street, from the towers around. */
const VIEWS: P3[] = [-58, -40, -22, -4, 22, 50].flatMap((e, i) => (i === 5 ? [-50, 0, 50] : [-80, -55, -28, 0, 28, 55, 80]).map((a) => { const E = (e * PI) / 180, A = (a * PI) / 180; return [sin(A) * cos(E), sin(E), cos(A) * cos(E)] as P3; }));

/** Nearest corner of a mesh, by a grid of cells. */
function finder(pos: Float32Array, g: number): (p: P3) => number {
  const m = new Map<number, number[]>(), k = (i: number, j: number, l: number) => i + 2000 + (j + 2000) * 4000 + (l + 2000) * 16e6; for (let i = 0; i < pos.length / 3; i++) { const q = k(floor(pos[i * 3]! / g), floor(pos[i * 3 + 1]! / g), floor(pos[i * 3 + 2]! / g)); const l = m.get(q); if (l) l.push(i); else m.set(q, [i]); }
  return (p) => { let best = -1, bd = 1e9; const [a, b, c] = p.map((v) => floor(v / g)) as P3; for (let r = 1; r < 6 && best < 0; r++) for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (let l = c - r; l <= c + r; l++) for (const q of m.get(k(i, j, l)) ?? []) { const d = hypot(pos[q * 3]! - p[0], pos[q * 3 + 1]! - p[1], pos[q * 3 + 2]! - p[2]); if (d < bd) { bd = d; best = q; } } return best; };
}

/** How bright the paint is there: dark in the folds, brown on undersides, streaks where rain runs off, worn pale on top. */
function tones(c: Clay, s: Skin, open: Float32Array): Float32Array {
  const n = s.pos.length / 3, T = new Float32Array(n), cache = new Map<number, Clay>(), G = 0.6;
  for (let i = 0; i < n; i++) {
    const x = s.pos[i * 3]!, y = s.pos[i * 3 + 1]!, z = s.pos[i * 3 + 2]!, nx = s.nrm[i * 3]!, ny = s.nrm[i * 3 + 1]!, nz = s.nrm[i * 3 + 2]!, key = floor(x / G) + 100 + (floor(y / G) + 100) * 300 + (floor(z / G) + 100) * 9e4; let q = cache.get(key); if (!q) cache.set(key, (q = c.near([(floor(x / G) + 0.5) * G, (floor(y / G) + 0.5) * G, (floor(z / G) + 0.5) * G], G * 0.87 + 0.45)));
    const f = (r: number) => max(0, min(1, q!.d(x + nx * r, y + ny * r, z + nz * r) / r)), crease = f(0.08) * 0.3 + f(0.2) * 0.4 + f(0.45) * 0.3, dirt = max(0, min(1, (crease - 0.25) / 0.6)), run = noise(x * 5.5, y * 0.7, z * 5.5, 4), over = max(0, min(1, q.d(x + nx * 0.05, y + 0.4, z + nz * 0.05) / 0.4));
    let t = 0.12 + 0.76 * dirt; t *= 0.55 + 0.45 * open[i]!; t *= 1 + 0.16 * ny * (ny > 0 ? 1 : 1.35); if (dirt > 0.8 && ny > 0.1) t += 0.13 * ny * over; t *= 1 - (0.1 + 0.14 * (1 - over)) * max(0, run) * (1 - abs(ny)); t *= 1 + 0.05 * noise(x * 1.3, y * 1.3, z * 1.3, 5); T[i] = t;
  }
  return T;
}

const smooth = (s: Skin, v: Float32Array, times: number): Float32Array => { let a = v; for (let k = 0; k < times; k++) { const sum = new Float32Array(a.length), n = new Float32Array(a.length); for (let t = 0; t < s.idx.length; t += 3) for (let i = 0; i < 3; i++) { const p = s.idx[t + i]!, q = s.idx[t + ((i + 1) % 3)]!; sum[p]! += a[q]!; n[p]!++; sum[q]! += a[p]!; n[q]!++; } a = a.map((x, i) => (n[i] ? (x + (2 * sum[i]!) / n[i]!) / 3 : x)); } return a; };
const triNormal = (p: Float32Array, a: number, b: number, c: number): P3 => { const u = [p[b * 3]! - p[a * 3]!, p[b * 3 + 1]! - p[a * 3 + 1]!, p[b * 3 + 2]! - p[a * 3 + 2]!], v = [p[c * 3]! - p[a * 3]!, p[c * 3 + 1]! - p[a * 3 + 1]!, p[c * 3 + 2]! - p[a * 3 + 2]!]; return [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; };

/** Corners used by the list only, in the order of their first use. */
function pack(s: Skin, idx: Uint32Array, tone: Float32Array): Level {
  const id = new Map<number, number>(), P: number[] = [], N: number[] = [], out = new Uint32Array(idx.length); idx.forEach((i, k) => { let j = id.get(i); if (j === undefined) { id.set(i, (j = id.size)); P.push(s.pos[i * 3]!, s.pos[i * 3 + 1]!, s.pos[i * 3 + 2]!); N.push(s.nrm[i * 3]!, s.nrm[i * 3 + 1]!, s.nrm[i * 3 + 2]!); } out[k] = j; }); return { pos: new Float32Array(P), nrm: new Float32Array(N), idx: out, tone };
}

/** Nothing below the floor of a tray, except what hangs over its front wall. */
const above = (s: Skin, low: boolean): Skin => { const y = low ? -8.2 : -4.21; return filter(s, (t) => [0, 1, 2].every((k) => s.pos[s.idx[t * 3 + k]! * 3 + 1]! > y || s.pos[s.idx[t * 3 + k]! * 3 + 2]! > 3.3)); };

export async function build(f: Figure): Promise<{ near: Level; far: Level; full: { s: Skin; tone: Float32Array; open: Float32Array }; log: string }> {
  const W = walls(f.ne), floorY = f.low ? -8.3 : -4.3, keep = (_x: number, y: number, z: number) => y > floorY || z > 3; let s = above(mesh(f.clay, 0.03, keep), f.low); const dense = s.idx.length / 3;
  let cnt = seen(s, VIEWS, W); { const hit = new Uint8Array(s.pos.length / 3); for (let t = 0; t < cnt.length; t++) if (cnt[t]! > 1) for (let k = 0; k < 3; k++) hit[s.idx[t * 3 + k]!] = 1; s = filter(s, (t) => cnt[t]! > 1 || hit[s.idx[t * 3]!]! + hit[s.idx[t * 3 + 1]!]! + hit[s.idx[t * 3 + 2]!]! > 1); } cnt = seen(s, VIEWS, W, 520);
  const nv = s.pos.length / 3, open = new Float32Array(nv), wt = new Float32Array(nv); for (let t = 0; t < cnt.length; t++) { const n = triNormal(s.pos, s.idx[t * 3]!, s.idx[t * 3 + 1]!, s.idx[t * 3 + 2]!), l = hypot(...n) || 1; let front = 0; for (const v of VIEWS) if ((n[0] * v[0] + n[1] * v[1] + n[2] * v[2]) / l > 0.12) front++; const o = min(1, cnt[t]! / max(1, front)); for (let k = 0; k < 3; k++) { open[s.idx[t * 3 + k]!]! += o; wt[s.idx[t * 3 + k]!]!++; } } for (let i = 0; i < nv; i++) open[i]! /= wt[i] || 1;
  const { tone, near, rest } = await paint(f, s, smooth(s, open, 6)), find = finder(s.pos, 0.06), full = { s, tone, open }, far = await coarse(f, W, find, tone);
  return { near, far: far.level, full, log: `dense ${dense} seen ${s.idx.length / 3} near ${near.idx.length / 3} (${near.pos.length / 3} corners, off by ${(rest * 1000).toFixed(0)} mm) far ${far.level.idx.length / 3}, sticks out ${far.out.toFixed(3)} m` };
}
/** The full skin brought down to its few triangles, each with the middle tone of what it stands for; the steps from one to the next are softened, so that no triangle stands out alone. */
export async function paint(f: Pick<Figure, 'clay' | 'loupes' | 'near'>, s: Skin, open: Float32Array, wn = 0.12, wt = 0.2): Promise<{ tone: Float32Array; near: Level; rest: number }> {
  const tone = smooth(s, tones(f.clay, s, open), 7), idx = await reduce(s, tone, f.near ?? 1500, f.loupes, wn, wt), near = pack(s, idx, new Float32Array(idx.length / 3)), rest = fit(s, tone, near), by = new Map<number, number>(), n = idx.length / 3, K = 65536; for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) by.set(near.idx[t * 3 + k]! * K + near.idx[t * 3 + ((k + 1) % 3)]!, t);
  for (let it = 0; it < 2; it++) near.tone = near.tone.map((v, t) => { let a = 2 * v, w = 2; for (let k = 0; k < 3; k++) { const q = by.get(near.idx[t * 3 + ((k + 1) % 3)]! * K + near.idx[t * 3 + k]!); if (q !== undefined) { a += near.tone[q]!; w++; } } return a / w; }); return { tone, near, rest };
}

/** The far shape also casts the figure's shadow in the sun, onto the near one: it has to stay inside its skin everywhere. */
async function coarse(f: Figure, W: Float32Array, find: (p: P3) => number, tone: Float32Array): Promise<{ level: Level; out: number }> {
  const c = f.clay, thin = 0.05, inner: Clay = { c: c.c, r: c.r, d: (x: number, y: number, z: number) => c.d(x, y, z) + thin, near: (p: P3, R: number) => { const q = c.near(p, R); return { ...inner, d: (x: number, y: number, z: number) => q.d(x, y, z) + thin } as Clay; }, floor: (p: P3, R: number) => c.floor(p, R) } as Clay, fy = f.low ? -8.3 : -4.3;
  void W; const s = above(mesh(inner, 0.07, (_x, y, z) => y > fy || z > 3), f.low), flat = new Float32Array(s.pos.length / 3), idx = await reduce(s, flat, 120, [], 0.01, 0), L = pack(s, idx, new Float32Array(idx.length / 3)), P = L.pos, near = c;
  // pull corners in until no point of a triangle comes nearer than 2.5 cm to the skin
  const B = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]], m = 0.025, e = 0.02; let worst = 0;
  for (let it = 0; it < 60; it++) { const mv = new Float32Array(P.length), w = new Float32Array(P.length / 3); worst = -1; for (let t = 0; t < L.idx.length; t += 3) for (const b of B) { const p = [0, 1, 2].map((k) => b[0]! * P[L.idx[t]! * 3 + k]! + b[1]! * P[L.idx[t + 1]! * 3 + k]! + b[2]! * P[L.idx[t + 2]! * 3 + k]!) as P3, d = near.d(...p); worst = max(worst, d); if (d < -m) continue; const g: P3 = [near.d(p[0] + e, p[1], p[2]) - near.d(p[0] - e, p[1], p[2]), near.d(p[0], p[1] + e, p[2]) - near.d(p[0], p[1] - e, p[2]), near.d(p[0], p[1], p[2] + e) - near.d(p[0], p[1], p[2] - e)], l = hypot(...g) || 1; for (let k = 0; k < 3; k++) { const i = L.idx[t + k]!; w[i]! += b[k]!; for (let a = 0; a < 3; a++) mv[i * 3 + a]! -= (g[a]! / l) * (d + m) * b[k]!; } }
    if (worst < -m * 0.6) break; for (let i = 0; i < w.length; i++) if (w[i]) for (let a = 0; a < 3; a++) P[i * 3 + a]! += mv[i * 3 + a]! / max(0.5, w[i]!); }
  // the few that still come out go: a gap does not matter there, a wrong shadow would
  const keep: number[] = []; worst = -1; for (let t = 0; t < L.idx.length; t += 3) { let d = -1; for (const b of B) d = max(d, near.d(...([0, 1, 2].map((k) => b[0]! * P[L.idx[t]! * 3 + k]! + b[1]! * P[L.idx[t + 1]! * 3 + k]! + b[2]! * P[L.idx[t + 2]! * 3 + k]!) as P3))); if (d < -0.008) { keep.push(L.idx[t]!, L.idx[t + 1]!, L.idx[t + 2]!); worst = max(worst, d); } } L.idx = new Uint32Array(keep); L.tone = new Float32Array(keep.length / 3);
  for (let t = 0; t < L.tone.length; t++) { const p = [0, 1, 2].map((k) => (P[L.idx[t * 3]! * 3 + k]! + P[L.idx[t * 3 + 1]! * 3 + k]! + P[L.idx[t * 3 + 2]! * 3 + k]!) / 3) as P3, q = find(p); L.tone[t] = q < 0 ? 0.7 : tone[q]!; }
  return { level: L, out: worst };
}

/** Steps of the paint (GOLD in src/models/landmarks/audience.ts): 0 = soot in the folds, 7 = worn pale. */
const step = (t: number): number => max(0, min(7, Math.round((t - 0.2) / 0.1)));
export const STEP = 0.003;
/** A level as bits: corners (11 bits a place, 7 + 7 for the normal) in the order of their first use, then triangles that hang on an edge of one of the last ones. */
export function bits(l: Level, o: P3): [number, number, string] {
  const out: number[] = []; let buf = 0, have = 0; const put = (v: number, n: number): void => { if (v < 0 || v >= 2 ** n) throw new Error(`${v} does not fit into ${n} bits`); for (let i = n - 1; i >= 0; i--) { buf = (buf << 1) | ((v >> i) & 1); if (++have === 8) { out.push(buf); buf = 0; have = 0; } } };
  const nt = l.idx.length / 3, by = new Map<number, number>(), K = 4096, order: number[] = [], id = new Map<number, number>(), codes: [number, number][] = [], done = new Uint8Array(nt); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) by.set(l.idx[t * 3 + k]! * K + l.idx[t * 3 + ((k + 1) % 3)]!, t);
  const edges: [number, number][] = [], seenIds: number[] = [], corner = (v: number): void => { const n = id.get(v); if (n === undefined) { id.set(v, order.length); seenIds.push(order.length); order.push(v); codes.push([0, 4]); return; } const at = seenIds.lastIndexOf(n), c = seenIds.length - at; if (at >= 0 && c < 15) codes.push([c, 4]); else { codes.push([15, 4], [n, 11]); seenIds.push(n); } };
  let from = 0; for (let made = 0; made < nt; made++) {
    let e = 0, t = -1, a = 0, b = 0; for (; e < 15 && e < edges.length; e++) { [a, b] = edges[edges.length - 1 - e]!; const q = by.get(a * K + b); if (q !== undefined && !done[q]) { t = q; break; } }
    if (t < 0) { while (done[from]) from++; t = from; codes.push([15, 4]); [a, b] = [l.idx[t * 3]!, l.idx[t * 3 + 1]!]; corner(a); corner(b); edges.push([b, a]); } else codes.push([e, 4]);
    const c = [0, 1, 2].map((k) => l.idx[t * 3 + k]!).find((v) => v !== a && v !== b)!; corner(c); codes.push([step(l.tone[t]!), 3]); done[t] = 1; edges.push([a, c], [c, b]);
  }
  for (const v of order) { for (let k = 0; k < 3; k++) put(Math.round((l.pos[v * 3 + k]! - o[k]!) / STEP), 11); const [x, y, z] = [l.nrm[v * 3]!, l.nrm[v * 3 + 1]!, l.nrm[v * 3 + 2]!], s = abs(x) + abs(y) + abs(z) || 1; let a = x / s, b = y / s; if (z < 0) [a, b] = [(1 - abs(b)) * (a < 0 ? -1 : 1), (1 - abs(a)) * (b < 0 ? -1 : 1)]; put(Math.round((a + 1) * 63.5), 7); put(Math.round((b + 1) * 63.5), 7); }
  for (const [v, n] of codes) put(v, n); while (have) put(0, 1); return [order.length, nt, btoa(String.fromCharCode(...out))];
}
/** The module with all people in it. */
export function module(all: { id: string; ne: boolean; near: Level; far: Level }[]): string {
  const row = (p: (typeof all)[number]): string => { const o = [0, 1, 2].map((k) => { let m = 1e9; for (const l of [p.near, p.far]) for (let i = k; i < l.pos.length; i += 3) m = min(m, l.pos[i]!); return floor(m * 100 - 1) / 100; }) as P3; return `  { id: '${p.id}', ne: ${p.ne}, at: [${o.join(', ')}], near: ${JSON.stringify(bits(p.near, o)).replaceAll('"', "'")}, far: ${JSON.stringify(bits(p.far, o)).replaceAll('"', "'")} },`; };
  return `/**\n * Written by tools/landmarks/audience.ts, do not edit. The golden spectators as own sculptures after "The Audience" by Michael Snow (1989),\n * packed: [corners, triangles, bits as base64]; how to read them: unpack in audience.ts.\n */\nexport type Packed = readonly [corners: number, triangles: number, bits: string];\nexport const STEP = ${STEP};\nexport const PEOPLE: readonly { id: string; ne: boolean; at: readonly [number, number, number]; near: Packed; far: Packed }[] = [\n${all.map(row).join('\n')}\n];\n`;
}

if (import.meta.main) { const all = []; for (const [id, f] of Object.entries(FIGURES)) { const b = await build(f); console.log(id, b.log); all.push({ id, ne: f.ne, near: b.near, far: b.far }); } await Bun.write(new URL('../../src/models/landmarks/audience-data.ts', import.meta.url), module(all)); }
