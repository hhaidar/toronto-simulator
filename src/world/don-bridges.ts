/**
 * Three more bridges over the lower Don: the arch of dark steel below Dundas Street, the two green ones below Gerrard Street, and the high footbridge between the two halves of Riverdale Park. The streets on top are
 * streets like any other, the footbridge is a trail (`tracks` in streets.json). Places after the map (© OpenStreetMap contributors, ODbL), proportions after photographs.
 */
import { defineMaterial } from '../core/materials.ts';
import type { V3 } from '../core/geo.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { DUNDAS, GERRARD, LEASIDE_RIM, onLeaside, onRiverdale, type ArchBridge } from '../shared/spans.ts';
import { walled, type Elevated } from './ramps.ts';
import { Site, type Column, type Place } from './spans.ts';

const DARK = defineMaterial('don.dark', { color: [0.062, 0.068, 0.072], rough: 0.6 }), GREEN = defineMaterial('don.green', { color: [0.105, 0.19, 0.15], rough: 0.58 }), STONE = defineMaterial('don.stone', { color: [0.55, 0.52, 0.45], rough: 0.92, tex: 'concrete_wall' }), PALE = defineMaterial('don.rail', { color: [0.58, 0.58, 0.55], rough: 0.55 });
/** Underside of a street. */
const DECK = -1.5;

/** A flat arch of plate girders from a to c, `low` at its feet and `high` at the crown, with posts up to `deck` and bars between the ribs. */
function arch(s: Site, m: number, a: number, c: number, low: number, high: number, deck: (t: number) => number, ribs: readonly number[], deep: number, wide: number): void {
  const W = c - a, n = Math.max(8, Math.round(W / 4.4 / 2) * 2), y = (k: number): number => low + (high - low) * (1 - ((2 * k) / n - 1) ** 2), t = (k: number): number => a + (W * k) / n, p = (k: number, o: number): V3 => [t(k), y(k), o];
  for (const o of ribs) for (let k = 0; k <= n; k++) { const thick = deep * (1 + 0.35 * Math.abs((2 * k) / n - 1)); if (k < n) s.bar(m, p(k, o), p(k + 1, o), wide, thick); const top = deck(t(k)); if (top - y(k) > deep * 0.7) s.bar(m, p(k, o), [t(k), top, o], wide * 0.7, wide * 0.7); }
  const first = ribs[0]!, last = ribs.at(-1)!; for (let k = 1; k < n; k++) { s.bar(m, p(k, first), p(k, last), 0.22, 0.26); if (deck(t(k)) - y(k) > 2.2 && ribs.length > 1) for (let i = 0; i + 1 < ribs.length; i++) s.bar(m, p(k, ribs[i]!), [t(k), deck(t(k)) - 0.3, ribs[i + 1]!], 0.14, 0.14); }
}
const RIBS = [-7.3, -2.5, 2.5, 7.3];
const foot = (s: Site, t: number, half: number): number => Math.min(...[-half, -half / 2, 0, half / 2, half].map((o) => s.floor(t, o))) - 1;
/** A wall of concrete across the bridge, as wide as it, with a cap. */
function pier(s: Site, t: number, thick: number, half: number, top: number, columns: Column[]): void {
  const ring = (a: number, b: number): [number, number][] => [[-a / 2, -b + a / 2], [0, -b], [a / 2, -b + a / 2], [a / 2, b - a / 2], [0, b], [-a / 2, b - a / 2]], low = foot(s, t, half); if (top - low < 0.6) return;
  s.block(STONE, t, 0, ring(thick * 1.15, half), low, top - 0.7, 0.96); s.block(STONE, t, 0, ring(thick * 1.35, half + 0.25), top - 0.7, top); const n = Math.ceil(half / thick); for (let i = -n; i <= n; i++) columns.push([...s.xz(t, (i / n) * (half - thick / 2)), thick * 0.62]);
}

export function donBridges(f: StreetsFile, roads: Elevated, at: Place, columns: Column[]): void {
  const street = (b: ArchBridge, m: number): void => {
    const s = new Site(b, at), ends = [0, ...b.piers, s.L]; for (const t of b.piers) pier(s, t, 2, b.half - 0.7, DECK - 0.9, columns);
    for (let i = 0; i + 1 < ends.length; i++) { const a = ends[i]! + (i ? 1 : 0), c = ends[i + 1]! - (i + 2 < ends.length ? 1 : 0), low = b.arches[i] ?? 0; for (const o of RIBS) s.bar(m, [a, DECK - 0.42, o], [c, DECK - 0.42, o], 0.4, 0.84); if (low) arch(s, m, a, c, low, DECK - 1.35, () => DECK - 0.8, RIBS, 0.75, 0.42); else for (const o of RIBS) s.bar(m, [a, DECK - 0.9, o], [c, DECK - 0.9, o], 0.3, 1.0); }
    for (let t = 2; t < s.L; t += 4.4) s.bar(m, [t, DECK - 0.3, -b.half + 0.6], [t, DECK - 0.3, b.half - 0.6], 0.24, 0.5);
  };
  street(DUNDAS, DARK); street(GERRARD, GREEN);
  // the railing on the low wall of the Leaside Bridge: square posts, a rail below and a broad one on top, thin bars between them
  for (const d of f.decks) if (d.kind === 'bridge') { const r = d.poly.outer, n = r.length / 2; for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, X0 = r[i * 2]!, Z0 = r[i * 2 + 1]!, X1 = r[j * 2]!, Z1 = r[j * 2 + 1]!, all = Math.hypot(X1 - X0, Z1 - Z0); if (all < 1.5 || Math.abs(Z1 - Z0) < 0.8 * all || !onLeaside((X0 + X1) / 2, (Z0 + Z1) / 2)) continue;
    for (const [p, q] of walled(roads, X0, Z0, X1, Z1)) { const x0 = X0 + (X1 - X0) * p, z0 = Z0 + (Z1 - Z0) * p, x1 = X0 + (X1 - X0) * q, z1 = Z0 + (Z1 - Z0) * q, L = all * (q - p); if (L < 1.2) continue;
    const s = new Site({ from: [x0, z0], to: [x1, z1] }, at), o = -0.15, posts = Math.max(1, Math.round(L / 2.4)), step = L / posts; s.bar(PALE, [0, LEASIDE_RIM + 0.44, o], [L, LEASIDE_RIM + 0.44, o], 0.13, 0.07); s.bar(PALE, [0, LEASIDE_RIM + 0.09, o], [L, LEASIDE_RIM + 0.09, o], 0.06, 0.045);
    for (let k = 0; k <= posts; k++) { s.bar(PALE, [k * step, LEASIDE_RIM - 0.02, o], [k * step, LEASIDE_RIM + 0.42, o], 0.1, 0.1); if (k < posts) { const bars = Math.max(2, Math.round(step / 0.17)); for (let q = 1; q < bars; q++) { const t = (k + q / bars) * step; s.bar(PALE, [t, LEASIDE_RIM + 0.1, o], [t, LEASIDE_RIM + 0.41, o], 0.022, 0.05); } } } }
  } }
  // the footbridge: two slender ribs under a deck that they carry on posts at the sides and on themselves in the middle
  for (const t of f.tracks ?? []) {
    if (t.kind !== 'trail' || !onRiverdale(t.pts)) continue; const b = { from: [-1903, 2661], to: [-1749, 2672] } as const, s = new Site(b, at), [ux, uz] = [(b.to[0] - b.from[0]) / s.L, (b.to[1] - b.from[1]) / s.L], along = t.elev.map((y, i) => [(t.pts[i * 2]! - b.from[0]) * ux + (t.pts[i * 2 + 1]! - b.from[1]) * uz, y] as const).sort((p, q) => p[0] - q[0]);
    const deck = (m: number): number => { const i = Math.max(1, along.findIndex(([d]) => d >= m)), [d0, y0] = along[i - 1]!, [d1, y1] = along[i]!; return y0 + (y1 - y0) * Math.max(0, Math.min(1, (m - d0) / (d1 - d0 || 1))) - 0.75; }, ribs = [-1.35, 1.35];
    for (const [a, c, sink] of [[59, 107.5, 8.2], [109.5, 139, 3.4]] as const) { const crown = deck((a + c) / 2) - 0.2; arch(s, GREEN, a, c, Math.max(crown - sink, Math.max(s.floor(a, 0), s.floor(c, 0)) + 0.4), crown, (m) => deck(m), ribs, 0.62, 0.36); }
    for (const [m, w] of [[25, 1.1], [37.5, 1.1], [58, 1.6], [108.5, 1.6], [140, 1.5]] as const) pier(s, m, w, 2.1, deck(m) - 0.1, columns);
    for (let m = 1; m < s.L - 4; m += 4) for (const o of ribs) s.bar(GREEN, [m, deck(m) - 0.12, o], [m + 4, deck(m + 4) - 0.12, o], 0.3, 0.55);
  }
}
