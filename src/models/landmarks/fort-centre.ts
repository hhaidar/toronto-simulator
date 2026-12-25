/**
 * Fort York Visitor Centre (Patkau and Kearns Mancini, 2014): under the edge of the expressway a wall of 136 m of weathering steel plates, each at its own
 * angle, where the shore of the lake once was; above and behind it a long hall of ribbed channel glass that glows after dark. On the other side the common
 * runs up to the glass as a bank of grass (`bankHeight` in src/shared/fort-ground.ts), and a path leads to the terrace at the eastern end.
 * Outline from OpenStreetMap, roof and terrace from the air photo of 2023. Guessed: all heights, the division of the plates, the two entrances.
 */
import { Geo, m4, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { HALL, TERRACE_WAY, bankHeight } from '../../shared/fort-ground.ts';
import { Face, beam, clean, doors, lerp, lookFrom, pathOffset, rail, slab, steps } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L, M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -2290, OZ = 380, { x: X, z: Z, ux: UX, uz: UZ, len: LEN, floor: FLOOR } = HALL;
const mat = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.fc.${n}`, { color, rough, ...o });
const RUST = ([[0.36, 0.185, 0.105], [0.3, 0.155, 0.095], [0.415, 0.215, 0.115]] as V3[]).map((c, i) => mat(`rust.${i}`, c, 0.88, { tex: 'plaster', texSize: 3.2, metal: 0.15 })), EDGE = mat('rust.edge', [0.2, 0.11, 0.075], 0.9);
const CHANNEL = mat('channel', [0.66, 0.73, 0.71], 0.3, { tex: 'metal_corrugated', texSize: 1.05, emissive: [1, 0.9, 0.74], emit: 1.5, channel: Emit.Night, noSnow: true }), DECK = mat('terrace', [0.56, 0.55, 0.52], 0.9, { tex: 'concrete' }), DIM = mat('dark', [0.06, 0.055, 0.05], 0.9), SIGN = mat('sign', [0.84, 0.82, 0.77], 0.5, { emissive: [1, 0.93, 0.8], emit: 1.6, channel: Emit.Night });
/** Point of the hall's own axes: along, towards the expressway, up. */
const at = (u: number, v: number, y = 0): V3 => [X + u * UX - v * UZ, y, Z + u * UZ + v * UX], flat = (...p: V2[]): number[] => p.flatMap(([u, v]) => { const q = at(u, v); return [q[0], q[2]]; });
/** The steel wall: from (−10.9, 16.25) to (125.2, 17.2); the roof terrace behind its top, the glass hall above. */
const S0: V2 = [-10.9, 16.25], S1: V2 = [125.2, 17.2], LOW = 5.35, HIGH = 7.9, BACK = 7.5;

function build(): LandmarkBuild {
  const solid = [flat([-10.9, 9.15], S0, [111.7, 17.1], [111.7, 0], [0, 0], [0, 8.9]), flat([111.7, 16.6], [111.7, 17.4], [125.3, 17.4], [125.3, 16.7])], lights: PropLight[] = [];
  const make = (lo: boolean): Geo => {
    const g = new Geo(), r = rng(2014);
    // bank of grass
    { const nu = lo ? 26 : 84, nv = lo ? 9 : 26, u0 = -11.9, u1 = 157, V = (j: number) => -50 + (j / nv) * 50.3, P: V3[][] = [], h = (u: number, v: number) => { const p = at(u, Math.min(v, 0.25)); return bankHeight(p[0], p[2]) ?? 0.1; };
      for (let j = 0; j <= nv; j++) P.push(Array.from({ length: nu + 1 }, (_, i) => { const u = lerp(u0, u1, i / nu), v = V(j); return at(u, v, h(u, v)); })); g.use(M.grass); const base = g.vertexCount, N = (u: number, v: number): V3 => { const e = 0.6, a = (h(u + e, v) - h(u - e, v)) / (2 * e), b = (h(u, v + e) - h(u, v - e)) / (2 * e); return v3.norm([-(a * UX - b * UZ), 1, -(a * UZ + b * UX)]); };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = P[j]![i]!; g.v(p, N(lerp(u0, u1, i / nu), Math.min(V(j), -0.4)), p[0], p[2]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; if (Math.max(P[j]![i]![1], P[j]![i + 1]![1], P[j + 1]![i]![1], P[j + 1]![i + 1]![1]) < 0.152) continue; g.tri(a, d, c); g.tri(a, c, b); }
      // and along the end of the terrace, where it runs out
      { const mu = lo ? 5 : 16, mv = lo ? 3 : 10, b0 = g.vertexCount, U = (i: number) => lerp(125.4, 137, i / mu), W = (j: number) => lerp(0.25, 11, j / mv), y = (u: number, v: number) => { const p = at(u, v); return bankHeight(p[0], p[2]) ?? 0.1; };
        for (let j = 0; j <= mv; j++) for (let i = 0; i <= mu; i++) { const u = U(i), v = W(j), a = (y(u + 0.6, v) - y(Math.max(125.41, u - 0.6), v)) / 1.2, b = (y(u, v + 0.6) - y(u, v - 0.6)) / 1.2, p = at(u, v, y(i ? u : u + 0.02, v)); g.v(p, v3.norm([-(a * UX - b * UZ), 1, -(a * UZ + b * UX)]), p[0], p[2]); }
        for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) { const a = b0 + j * (mu + 1) + i, d = a + mu + 1; g.tri(a, d, d + 1); g.tri(a, d + 1, a + 1); } } }
    // path up to the terrace
    { const mid = TERRACE_WAY.flatMap((q) => [q[0]!, q[1]!]), l = pathOffset(mid, -1.9), q = pathOffset(mid, 1.9), n = lo ? 1 : 4, A: V3[] = [], B: V3[] = []; for (let i = 0; i + 1 < TERRACE_WAY.length; i++) for (let k = 0; k < n + (i === TERRACE_WAY.length - 2 ? 1 : 0); k++) { const t = k / n, y = lerp(TERRACE_WAY[i]![2]!, TERRACE_WAY[i + 1]![2]!, t) + 0.05, f = (p: number[]): V3 => [lerp(p[i * 2]!, p[i * 2 + 2]!, t), y, lerp(p[i * 2 + 1]!, p[i * 2 + 3]!, t)]; A.push(f(q)); B.push(f(l)); } g.use(DECK); for (let i = 0; i + 1 < A.length; i++) g.quad(A[i]!, A[i + 1]!, B[i + 1]!, B[i]!); }
    // glass hall: ribbed channels, a band of clear glass low down, aluminium edges
    const hall = flat([0, 0], [0, BACK], [LEN, BACK], [LEN + 2.6, 3.4], [LEN + 2, 0]), F = Face.ring(hall, 0);
    F.forEach((f, i) => { const y0 = i === 1 ? LOW : 0, south = i === 1, n = Math.max(1, Math.round(f.len / 11)); g.use(CHANNEL); g.quad(f.p(0, y0 + 0.9), f.p(f.len, y0 + 0.9), f.p(f.len, HIGH - 0.12), f.p(0, HIGH - 0.12)); g.use(south ? GL.lobby : L.alu); g.quad(f.p(0, y0), f.p(f.len, y0), f.p(f.len, y0 + 0.9), f.p(0, y0 + 0.9)); g.use(L.alu); slab(g, f, 0, HIGH - 0.12, f.len, HIGH + 0.05, 0, 0.09); if (lo) return; slab(g, f, 0, y0 + 0.86, f.len, y0 + 0.96, 0, 0.06); for (let k = 0; k <= n; k++) slab(g, f, (k * f.len) / n - 0.03 + (k ? -0.03 : 0.03), y0, (k * f.len) / n + 0.03 + (k ? -0.03 : 0.03), HIGH - 0.12, 0, 0.05, 'tb'); if (south) for (let u = 1.4; u < f.len; u += 2.75) slab(g, f, u - 0.02, y0 + 0.05, u + 0.02, y0 + 0.86, 0, 0.04, 'tb'); });
    g.use(M.concrete).cap(hall, HIGH - 0.35); g.use(L.alu); if (!lo) for (const f of F) { const b = f.back(0.22); g.quad(b.p(0, HIGH - 0.35), b.p(b.len, HIGH - 0.35), b.p(b.len, HIGH + 0.05), b.p(0, HIGH + 0.05)); g.quad(f.p(0, HIGH + 0.05), f.p(f.len, HIGH + 0.05), f.p(f.len, HIGH + 0.05, -0.22), f.p(0, HIGH + 0.05, -0.22)); }
    { const s = Face.from(...(flat([87, 5.2], [98, 5.6]) as [number, number, number, number]), HIGH - 0.35); g.use(L.panelWhite); slab(g, s, 0, 0, s.len, 0.55, -2.8, 0.2, ''); g.use(GL.cool); g.quad(s.p(0.3, 0.56, -0.1), s.p(s.len - 0.3, 0.56, -0.1), s.p(s.len - 0.3, 0.56, -2.5), s.p(0.3, 0.56, -2.5)); g.use(L.panelGrey); const q = at(12, 4); g.box(q[0], HIGH + 0.15, q[2], 2.4, 1, 1.3, 'y'); }
    // lower building: roof terrace, west end, the dark wall behind the plates
    const low = flat([-10.9, 9.15], [S0[0], S0[1] - 0.6], [S1[0] - 13.5, S1[1] - 0.7], [111.7, BACK], [0, BACK], [0, 9]); g.use(DECK).cap(low, LOW); g.use(RUST[1]!); const lw = Face.ring(low, 0); for (const i of [0, 4, 5]) { const f = lw[i]!; g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, LOW + 0.02), f.p(0, LOW + 0.02)); } g.use(DIM); { const f = lw[1]!; g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, LOW), f.p(0, LOW)); const e = lw[2]!; g.quad(e.p(0, 0), e.p(e.len, 0), e.p(e.len, LOW), e.p(0, LOW)); }
    // the steel plates
    const W = Face.from(...(flat(S0, S1) as [number, number, number, number])), n = lo ? 14 : 42, w = W.len / n, door = new Set(lo ? [] : [12, 13, 33]);
    for (let i = 0; i < n; i++) {
      const u0 = i * w + 0.05, u1 = (i + 1) * w - 0.05, wave = Math.sin(i * 0.52) * 0.5 + 0.5, foot = lo ? 0.35 : 0.1 + 0.75 * wave * r(), head = lo ? -0.3 : -0.55 + 0.75 * r() * (1 - wave), top = LOW + 0.35 + (lo ? 0 : 0.5 * r()), free = i / n > 0.905;
      g.use(RUST[lo ? i % 3 : Math.floor(r() * 3)]!);
      if (door.has(i)) { // plate tipped up over an entrance
        const a = W.p(u0, 2.75, 1.9), b = W.p(u1, 2.75, 1.9), c = W.p(u1, top, head), d = W.p(u0, top, head); g.quad(a, b, c, d); const k: V3 = [0, -0.1, 0]; g.use(EDGE).quad(v3.add(b, k), v3.add(a, k), v3.add(d, k), v3.add(c, k)); g.quad(v3.add(a, k), v3.add(b, k), b, a); g.quad(v3.add(d, k), v3.add(a, k), a, d); g.quad(v3.add(b, k), v3.add(c, k), c, b); for (const u of [u0 + 0.15, u1 - 0.15]) beam(g, W.p(u, 0, 0.55), W.p(u, 2.95, 1.6), 0.12, 0.12, [1, 0, 0]);
        doors(g, W, u0 + 0.25, u1 - 0.25, 2.65, 2, { frame: L.frameDark, glass: GL.lobby, pull: L.alu, d: -0.4, transom: 0.35 }); g.use(EDGE); slab(g, W, u0, 2.65, u1, LOW, -0.45, -0.3); continue;
      }
      const c = (u: number, v: number, d: number): V3 => W.p(u, v * top + 0.02, lerp(foot, head, v) + d), t = 0.07; g.quad(c(u0, 0, 0), c(u1, 0, 0), c(u1, 1, 0), c(u0, 1, 0)); g.use(EDGE); g.quad(c(u0, 1, 0), c(u1, 1, 0), c(u1, 1, -t), c(u0, 1, -t)); g.quad(c(u0, 0, -t), c(u0, 0, 0), c(u0, 1, 0), c(u0, 1, -t)); g.quad(c(u1, 0, 0), c(u1, 0, -t), c(u1, 1, -t), c(u1, 1, 0)); if (free || !lo) g.quad(c(u1, 0, -t), c(u0, 0, -t), c(u0, 1, -t), c(u1, 1, -t));
      if (free && !lo) for (const u of [u0 + 0.4, u1 - 0.4]) beam(g, W.p(u, FLOOR, -1.7), W.p(u, top * 0.8, lerp(foot, head, 0.8) - 0.1), 0.12, 0.16, [1, 0, 0]);
    }
    if (!lo) { g.use(SIGN); const k = Math.floor(n * 0.45); letters(g, new Face(W.p(k * w + 0.4, 0, 0.95), W.ux, W.uz, 1), 'sans', 'FORT YORK', 0, 3.1, 0.95, { depth: 0.08, d: 0, face: SIGN, side: EDGE }); letters(g, new Face(W.p(k * w + 0.4, 0, 0.95), W.ux, W.uz, 1), 'sans', 'NATIONAL HISTORIC SITE', 0, 2.45, 0.34, { depth: 0.05, d: 0, face: SIGN, side: EDGE }); g.use(EDGE); for (const v of [2.3, 3]) slab(g, W, k * w + 0.2, v, k * w + 7.4, v + 0.08, 0.2, 0.95, ''); for (const u of [k * w + 0.3, k * w + 3.8, k * w + 7.3]) beam(g, W.p(u, 0.1, 0.9), W.p(u, 3, 0.9), 0.1, 0.1, [1, 0, 0]); }
    // terrace at the eastern end and the stairs down to the street side
    const T = flat([LEN, 0], [LEN, 16.4], [118.6, 16.5], [118.6, 11.4], [121.6, 11.4], [121.6, 16.5], [125.4, 16.5], [125.4, 0]); g.use(DECK).extrude(T, 0, FLOOR + 0.02); const sf = Face.from(...(flat([118.6, 11.4], [121.6, 11.4]) as [number, number, number, number])); g.use(DECK); if (lo) g.quad(sf.p(0, 0, 4.9), sf.p(3, 0, 4.9), sf.p(3, FLOOR, 0), sf.p(0, FLOOR, 0)); else steps(g, sf, 0, 3, 0.02, 14, (FLOOR) / 14, 0.34, 0, true);
    if (!lo) { const y = FLOOR + 0.02; rail(g, [at(118.5, 16.3, y), at(118.5, 11.3, y), at(121.7, 11.3, y), at(121.7, 16.3, y)].filter((_, i) => i !== 1 && i !== 2) as V3[], 1.05, { metal: L.frameDark, bars: 3 }); rail(g, [at(125.2, 16.2, y), at(125.2, 5, y)], 1.05, { metal: L.frameDark, bars: 3 }); rail(g, [at(LEN + 0.3, 16.1, y), at(118.4, 16.2, y)], 1.05, { metal: L.frameDark, bars: 3 }); const f = Face.from(...(flat([LEN + 2.6, 3.4], [LEN + 2, 0]) as [number, number, number, number]), y); doors(g, f, 0.5, 2.9, 2.5, 2, { frame: L.alu, glass: GL.lobby, pull: L.frameDark, d: 0.03, transom: 0.3 });
      rail(g, [at(-10.4, 9.6, LOW), at(-10.4, 15.2, LOW), at(111.2, 15.9, LOW), at(111.2, 8, LOW)], 1.05, { metal: L.frameDark, bars: 0, glass: GL.rail, every: 3 }); }
    return clean(g).transformed(m4.translate(-OX, 0, -OZ));
  };
  for (let i = 0; i < 7; i++) { const p = at(2 + i * 19, 20.4, 0.4); lights.push({ pos: [p[0] - OX, 0.4, p[2] - OZ], color: [1, 0.74, 0.46], intensity: 60, range: 11, dir: v3.norm([UZ * 0.8, 0.75, -UX * 0.8]), cone: 1 }); }
  return { geo: make(false), far: make(true), solid, lights };
}

export const fortCentre: LandmarkDef = {
  id: 'fort-york-visitor-centre', name: 'Fort York Visitor Centre', blurb: 'A cliff of rusting steel plates where Lake Ontario once came ashore', x: OX, z: OZ, yaw: 0, clear: [flat([-11, -1], [-11, 18], [150, 19], [150, -1])], bare: [flat([-11, -16], [-11, 24], [150, 26], [150, -34])], view: lookFrom(-2262, 408, -2285, 390), build,
};
