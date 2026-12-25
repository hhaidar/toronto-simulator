/**
 * The streetcars' overhead line: a contact wire above every track, held by span wires between street lamps, house walls and, where neither
 * is near, poles of its own; pull-offs in the curves; hangers under bridges, where the wire comes down as far as it has to; a pair of feeder
 * cables along one side of the street.
 */
import { belowTracks } from '../rail-west.ts';
import { CURB_H } from '../../../src/shared/geo-ref.ts';
import { END, WIRE, type ExtrasFile } from '../../../src/world/extras-types.ts';
import { wireHeight, WIRE_Y } from '../../../src/world/wire-height.ts';
import { PointGrid, clamp, lineLen, pointAt, r2, simplifyLine } from '../streets-geom.ts';
import type { Corridor } from './corridor.ts';
import type { Ceiling } from './low.ts';
import { yawOf, type Site } from './site.ts';

/** Lowest part of a span wire, right above the tracks: so much higher than the contact wire. */
const SPAN = 0.195;
/** Metres between hangers under a bridge. */
const HANG = 6;
/** Metres between supports: as they come, and when a new one is needed. */
const MAX_GAP = 43;

interface Anchor { x: number; z: number; end: number; /** Highest place to tie something to. */ top?: number }
interface Sample { line: number; s: number; dx: number; dz: number; /** 1 / radius, signed: positive = turning right */ bend: number }

/** `way`: where the pantographs go. In tight curves that is not above the middle of the track, since the car cuts the corner, and the wire goes with them. */
export function tramLines(site: Site, out: ExtrasFile, way: Corridor, roof: Ceiling): void {
  const { streets, solid, fits, claim, wallBeyond } = site, heads = new PointGrid<{ dx: number; dz: number }>(2); for (const h of way.heads) heads.add(h.x, h.z, h);
  const follow = (l: number[]): number[] => {
    const L = lineLen(l), n = Math.max(2, Math.round(L) + 1), at = Array.from({ length: n }, (_, i) => pointAt(l, (L * i) / (n - 1)));
    const off = at.map((p) => { let s = 0, w = 0; for (const h of heads.within(p.x, p.z, 0.7)) { if (Math.abs(h.v.dx * p.dx + h.v.dz * p.dz) < 0.95 * Math.hypot(h.v.dx, h.v.dz)) continue; s += (h.x - p.x) * -p.dz + (h.z - p.z) * p.dx; w++; } return w ? s / w : 0; });
    return at.flatMap((p, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += off[clamp(i + k, 0, n - 1)]! / 5; return [p.x - p.dz * s, p.z + p.dx * s]; });
  };
  const low = (out.low = roof.low), high = (x: number, z: number): number => wireHeight(low, x, z), lines = streets.tram.map((l) => simplifyLine(follow(l), 0.015)), grid = new PointGrid<Sample>(8), all: (Sample & { x: number; z: number })[][] = [];
  lines.forEach((l, line) => {
    // corner by corner, with more points where the wire goes down and up again
    const P: number[][] = [[l[0]!, high(l[0]!, l[1]!), l[1]!]];
    for (let i = 2; i < l.length; i += 2) {
      const ax = l[i - 2]!, az = l[i - 1]!, ex = l[i]! - ax, ez = l[i + 1]! - az, n = Math.max(1, Math.ceil(Math.hypot(ex, ez) / 0.4)), y = Array.from({ length: n + 1 }, (_, k) => high(ax + (ex * k) / n, az + (ez * k) / n)), put = (k: number) => P.push([ax + (ex * k) / n, y[k]!, az + (ez * k) / n]); let from = 0;
      for (let k = 2; k <= n; k++) { let bent = false; for (let m = from + 1; m < k; m++) if (Math.abs(y[from]! + ((y[k]! - y[from]!) * (m - from)) / (k - from) - y[m]!) > 0.002) { bent = true; break; } if (bent) { put(k - 1); from = k - 1; } }
      put(n);
    }
    out.wires.push([WIRE.Contact, END.Wire, END.Wire, ...P.flatMap(([x, y, z]) => [r2(x!), Math.round(y! * 1000) / 1000, r2(z!)])]);
    const L = lineLen(l), row: (Sample & { x: number; z: number })[] = [];
    for (let s = 1; s < L; s += 2) { const p = pointAt(l, s), a = pointAt(l, Math.max(0, s - 4)), b = pointAt(l, Math.min(L, s + 4)), q = { line, s, dx: p.dx, dz: p.dz, bend: (a.dx * b.dz - a.dz * b.dx) / 8 }; grid.add(p.x, p.z, q); row.push({ ...q, x: p.x, z: p.z }); }
    all.push(row);
  });
  const track = (x: number, z: number, max: number, straight = true) => { let b: { x: number; z: number; v: Sample; d: number } | null = null; for (const q of grid.within(x, z, max)) if ((!straight || Math.abs(q.v.bend) < 0.006) && (!b || q.d < b.d)) b = q; return b; };
  const height = (d: number) => r2(clamp(WIRE_Y + SPAN + 0.25 + 0.1 * d, 6.3, 7.9));
  /** Supports by track line and metre along it. */
  const held: number[][] = lines.map(() => []);

  /** A wire from a to b, level above the tracks it crosses. False when it would run through a house. */
  const span = (a: Anchor, b: Anchor): boolean => {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L; if (L < 5 || L > 44 || solid.ray(a.x + ux * 0.4, a.z + uz * 0.4, ux, uz, L - 0.8) < Infinity) return false;
    const cross: { t: number; line: number; s: number }[] = [];
    lines.forEach((l, line) => { let s = 0; for (let i = 2; i < l.length; i += 2) { const px = l[i - 2]!, pz = l[i - 1]!, ex = l[i]! - px, ez = l[i + 1]! - pz, len = Math.hypot(ex, ez), den = ux * ez - uz * ex; if (Math.abs(den) > len * 0.4) { const t = ((px - a.x) * ez - (pz - a.z) * ex) / den, k = ((px - a.x) * uz - (pz - a.z) * ux) / den; if (t > 1 && t < L - 1 && k >= 0 && k <= 1) cross.push({ t, line, s: s + k * len }); } s += len; } });
    if (!cross.length || cross.some((c) => roof.over(a.x + ux * c.t, a.z + uz * c.t) !== null)) return false; cross.sort((p, q) => p.t - q.t);
    const t0 = cross[0]!.t, t1 = cross.at(-1)!.t, at = (t: number, y: number) => [r2(a.x + ux * t), r2(y), r2(a.z + uz * t)];
    for (const c of cross) held[c.line]!.push(c.s);
    out.wires.push([WIRE.Span, a.end, b.end, ...at(0, height(t0)), ...cross.flatMap((c, i) => (i && c.t - cross[i - 1]!.t < 0.3 ? [] : at(c.t, high(a.x + ux * c.t, a.z + uz * c.t) + SPAN))), ...at(L, height(L - t1))]);
    return true;
  };

  // ---- between the lamps on both sides of a street
  const lamps = streets.lamps.flatMap(([x, z, , kind], lamp) => { const t = kind === 0 ? track(x, z, 21) : null; return t && t.d > 2 ? [{ x, z, lamp, t, side: Math.sign(t.v.dx * (z - t.z) - t.v.dz * (x - t.x)), end: END.Lamp as number }] : []; });
  const near = new PointGrid<number>(12); lamps.forEach((l, i) => near.add(l.x, l.z, i)); const pairs: { a: number; b: number; cost: number }[] = [];
  lamps.forEach((l, a) => { const { dx, dz } = l.t.v; for (const q of near.within(l.x, l.z, 42)) { if (q.v <= a) continue; const o = lamps[q.v]!, along = (o.x - l.x) * dx + (o.z - l.z) * dz, over = Math.abs((o.x - l.x) * -dz + (o.z - l.z) * dx); if (Math.sign(dx * (o.z - l.t.z) - dz * (o.x - l.t.x)) === l.side || over < 8 || Math.abs(along) > 9 || Math.abs(along) > over * 0.55) continue; pairs.push({ a, b: q.v, cost: Math.abs(along) + over * 0.05 }); } });
  pairs.sort((p, q) => p.cost - q.cost); const spent = new Set<number>();
  for (const p of pairs) if (!spent.has(p.a) && !spent.has(p.b) && span(lamps[p.a]!, lamps[p.b]!)) { spent.add(p.a); spent.add(p.b); }
  // a lamp without a partner reaches for the house across the street
  lamps.forEach((l, i) => {
    if (spent.has(i)) return; const { line, s, dx, dz } = l.t.v; if (held[line]!.some((q) => Math.abs(q - s) < 15)) return;
    const nx = -dz * -l.side, nz = dx * -l.side, w = wallBeyond(l.x, l.z, nx, nz, 34, 8.5); if (w && w.d > l.t.d + 3 && span(l, { x: l.x + nx * (w.d - 0.02), z: l.z + nz * (w.d - 0.02), end: END.Wall })) spent.add(i);
  });

  // ---- under a bridge it hangs from the concrete
  let drops = 0; lines.forEach((l, line) => {
    const L = lineLen(l); let last = -HANG; for (let s = 0.5; s < L; s += 0.5) { if (s - last < HANG) continue; const p = pointAt(l, s), top = roof.over(p.x, p.z); if (top === null) continue; const y = high(p.x, p.z); if (top - y < 0.1 || held[line]!.some((q) => Math.abs(q - s) < HANG / 2)) continue; out.wires.push([WIRE.Drop, END.Wall, END.Wire, r2(p.x - p.dx * 0.02), r2(top), r2(p.z - p.dz * 0.02), r2(p.x + p.dx * 0.02), Math.round(y * 1000) / 1000, r2(p.z + p.dz * 0.02)]); held[line]!.push(s); last = s; drops++; }
  });

  // ---- long gaps get walls or poles
  const below = belowTracks(streets); let poles = 0; const own = new PointGrid<Anchor>(12), pole = (x: number, z: number, dx: number, dz: number): Anchor => { (out.things.tram_pole ??= []).push([r2(x), CURB_H, r2(z), r2(yawOf(dx, dz)), 1, r2(site.R())]); claim(x, z, 0.35); poles++; const a = { x, z, end: END.Pole as number }; own.add(x, z, a); return a; };
  const anchor = (x: number, z: number, nx: number, nz: number, dx: number, dz: number): (() => Anchor) | null => {
    for (const q of own.within(x + nx * 6, z + nz * 6, 9)) if (Math.abs((q.x - x) * dx + (q.z - z) * dz) < 5 && (q.x - x) * nx + (q.z - z) * nz > 1.8) return () => q.v;
    const w = wallBeyond(x, z, nx, nz, 15, 8.5); if (w && w.d > 3) return () => ({ x: x + nx * (w.d - 0.02), z: z + nz * (w.d - 0.02), end: END.Wall });
    for (let d = 2.1; d < 17; d += 0.35) for (const o of [0, 1.5, -1.5, 3, -3]) { const px = x + nx * d + dx * o, pz = z + nz * d + dz * o; if (!grid.within(px, pz, 2.4).next().done) continue; if (fits(px, pz, 0.16, { lane: 0.25, kerb: 0.3 }) && !below(px, pz)) return () => pole(px, pz, -nx, -nz); }
    for (const q of near.within(x, z, 22)) { const l = lamps[q.v]!, ox = l.x - x, oz = l.z - z; if (ox * nx + oz * nz > 2.5 && Math.abs(ox * dx + oz * dz) < 11) return () => l; }
    return null;
  };
  let filled = 0, open = 0;
  lines.forEach((l, line) => {
    const row = all[line]!, L = lineLen(l); if (L < 30) return; // (nothing to hold on short links)
    for (let round = 0; round < 60; round++) {
      const at = [0, ...held[line]!, L].sort((a, b) => a - b); let gap = -1; for (let i = 1; i < at.length; i++) if (at[i]! - at[i - 1]! > MAX_GAP && !tried.has(`${line},${Math.round((at[i]! + at[i - 1]!) / 2)}`)) { gap = i; break; }
      if (gap < 0) break; const a = at[gap - 1]!, b = at[gap]!, n = Math.ceil((b - a) / 32), mid = a + (b - a) / n; tried.add(`${line},${Math.round((a + b) / 2)}`); let done = false;
      for (const o of [0, 3, -3, 6, -6, 9, -9]) {
        const q = row[Math.round((mid + o - 1) / 2)]; if (!q || Math.abs(q.bend) > 0.006) continue; const A = anchor(q.x, q.z, -q.dz, q.dx, q.dx, q.dz), B = anchor(q.x, q.z, q.dz, -q.dx, q.dx, q.dz); if (!A || !B) continue;
        if (span(A(), B())) { done = true; filled++; break; }
      }
      if (done) tried.clear(); else open++;
    }
  });

  // ---- curves are pulled outwards, towards whatever stands at the corner
  let pulls = 0; const posts = new PointGrid<Anchor>(12); lamps.forEach((l) => posts.add(l.x, l.z, l)); streets.signals.forEach(([x, z]) => posts.add(x, z, { x, z, end: END.Pole, top: 6.2 }));
  for (const row of all) {
    let since = 5; for (const q of row) {
      if (Math.abs(q.bend) < 0.012) { since = 5; continue; } if ((since += 2) < 8.5) continue; const o = Math.sign(-q.bend), nx = -q.dz * o, nz = q.dx * o; // away from the centre of the curve
      let best: Anchor | null = null, cost = 34; for (const p of posts.within(q.x, q.z, 30)) { const ux = (p.x - q.x) / p.d, uz = (p.z - q.z) / p.d, c = ux * nx + uz * nz; if (p.d < 4 || c < 0.5 || solid.ray(q.x, q.z, ux, uz, p.d - 0.6) < Infinity) continue; const k = p.d + 22 * (1 - c); if (k < cost) { cost = k; best = p.v; } }
      const w = wallBeyond(q.x, q.z, nx, nz, 26, 8.5); if (w && w.d + 6 < cost) best = { x: q.x + nx * (w.d - 0.02), z: q.z + nz * (w.d - 0.02), end: END.Wall };
      if (!best || roof.over(q.x, q.z) !== null) continue; const d = Math.hypot(best.x - q.x, best.z - q.z); out.wires.push([WIRE.Pull, best.end, END.Wire, r2(best.x), Math.min(height(d), best.top ?? 9), r2(best.z), r2(q.x), r2(high(q.x, q.z) + 0.03), r2(q.z)]); since = 0; pulls++;
    }
  }

  // ---- feeder cables along the side of the street that has more lamps
  let feeders = 0; const by = new Map<string, { x: number; z: number; s: number; side: number }[]>();
  for (const l of lamps) { const k = Math.abs(l.t.v.dx) > 0.7 ? `x${Math.round(l.t.z / 60)}` : `z${Math.round(l.t.x / 60)}`, e = Math.abs(l.t.v.dx) > 0.7 ? { x: l.x, z: l.z, s: l.x, side: Math.sign(l.z - l.t.z) } : { x: l.x, z: l.z, s: l.z, side: Math.sign(l.x - l.t.x) }; const g = by.get(k); if (g) g.push(e); else by.set(k, [e]); }
  for (const g of by.values()) {
    const chain = (side: number) => { const c = g.filter((q) => q.side === side).sort((a, b) => a.s - b.s), o: [number, number][] = []; for (let i = 1; i < c.length; i++) { const a = c[i - 1]!, b = c[i]!, d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 12 && d < 52 && solid.ray(a.x, a.z, (b.x - a.x) / d, (b.z - a.z) / d, d) === Infinity) o.push([i - 1, i]); } return { c, o }; }, p = chain(1), q = chain(-1), best = p.o.length >= q.o.length ? p : q;
    for (const [i, j] of best.o) { const a = best.c[i]!, b = best.c[j]!; for (const y of [8.3, 8.02]) out.wires.push([WIRE.Feeder, END.Lamp, END.Lamp, r2(a.x), y, r2(a.z), r2(b.x), y, r2(b.z)]); feeders++; }
  }
  const gaps = held.flatMap((h, i) => { const at = [0, ...h, lineLen(lines[i]!)].sort((a, b) => a - b); return at.slice(1).map((v, k) => v - at[k]!); }).filter((v) => v > 55);
  console.log(`tram wires: ${lines.length} contact lines, ${out.wires.filter((w) => w[0] === WIRE.Span).length} spans (${pairs.length} pairs of lamps to choose from, ${filled} added in gaps, ${open} given up), ${poles} poles, ${pulls} pull-offs, ${drops} hangers under bridges, wire lowered in ${low.length} places${low.map((q) => ` (${q[0]!.toFixed(0)}, ${q[1]!.toFixed(0)}: ${q[4]} m)`).join('')}, ${feeders} feeder spans; gaps over 55 m: ${gaps.length}${gaps.length ? `, longest ${Math.max(...gaps).toFixed(0)}` : ''}`);
}
const tried = new Set<string>();
