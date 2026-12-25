/**
 * Everything that hangs over the streets as a line: streetcar wires and the cables between wooden poles. The lines become pieces for strands.ts;
 * what holds them (collars, insulators, hangers) becomes small models. Runs in a worker, so nothing here may touch the page.
 */
import { rng, v3, type V3 } from '../core/geo.ts';
import { POLE } from '../models/props/overhead.ts';
import { END, WIRE, type ExtrasFile } from './extras-types.ts';
import { wireHeight } from './wire-height.ts';

/** Kinds of line, as wire.wgsl knows them. */
const CONTACT = 0, SPAN = 1, CABLE = 2, BARE = 3;
/** How far a line can be seen (m). Thin ones fade out much earlier by themselves. */
const FAR = 440, MID = 190, TILE = 224;
/** Radius of the lamp pole of street.ts at height y. */
const lampRadius = (y: number) => 0.158 - 0.0078 * y;

/** Model, x, y, z, yaw, pitch, size. */
export type Hold = [id: string, x: number, y: number, z: number, yaw: number, pitch: number, size: number];
/** All pieces of line: ax ay az radius, bx by bz, kind | reach / 4 m << 8. Tiles: first piece, number of pieces, then the box around them. */
export interface Strands { data: ArrayBuffer; tiles: number[][] }

export function buildWires(f: ExtrasFile, lamps: readonly (readonly number[])[]): { holds: Hold[]; strands: Strands } {
  const cells = new Map<string, number[]>(), holds: Hold[] = [];
  /** Puts a small model at p with its front (-Z) towards d. */
  const hold = (id: string, p: V3, d: V3, size = 1): void => { const n = v3.norm(d); holds.push([id, ...p, Math.atan2(-n[0], -n[2]), Math.asin(n[1]), size]); };
  const piece = (kind: number, r: number, a: V3, b: V3, reach: number): void => { const k = `${Math.floor((a[0] + b[0]) / 2 / TILE)},${Math.floor((a[2] + b[2]) / 2 / TILE)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(...a, r, ...b, kind | (Math.round(reach / 4) << 8)); };
  /** Straight run, cut so that each piece can live in its own tile. */
  const run = (kind: number, r: number, a: V3, b: V3, reach: number): void => { const n = Math.max(1, Math.ceil(v3.len(v3.sub(b, a)) / 32)); for (let i = 0; i < n; i++) piece(kind, r, v3.lerp(a, b, i / n), v3.lerp(a, b, (i + 1) / n), reach); };
  const hang = (kind: number, r: number, a: V3, b: V3, sag: number, reach: number): void => { const n = Math.hypot(b[0] - a[0], b[2] - a[2]) < 14 ? 6 : 10, on = (k: number): V3 => { const p = v3.lerp(a, b, k); return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]]; }; for (let i = 0; i < n; i++) piece(kind, r, on(i / n), on((i + 1) / n), reach); };
  /** Where a wire is tied to something. */
  const tie = (end: number, p: V3, d: V3): void => { if (end === END.Lamp) hold('wire_collar', p, [d[0], 0, d[2]], (lampRadius(p[1]) + 0.012) / 0.124); if (end === END.Wall) hold('wire_plate', p, d); };

  const low = f.low ?? [];
  for (const w of f.wires) {
    const [kind, e0, e1] = w as [number, number, number], P: V3[] = []; for (let i = 3; i < w.length; i += 3) P.push([w[i]!, w[i + 1]!, w[i + 2]!]);
    const first = P[0]!, last = P.at(-1)!, d0 = v3.norm(v3.sub(P[1]!, first)), d1 = v3.norm(v3.sub(P.at(-2)!, last));
    if (kind === WIRE.Contact) { for (let i = 1; i < P.length; i++) run(CONTACT, 0.0085, P[i - 1]!, P[i]!, FAR); continue; }
    if (kind === WIRE.Feeder) { hang(CABLE, 0.019, first, last, 0.1 + 0.011 * v3.len(v3.sub(last, first)), FAR); tie(e0, first, d0); tie(e1, last, d1); continue; }
    if (kind === WIRE.Drop) { const along: V3 = [last[0] - first[0], 0, last[2] - first[2]]; hold('wire_plate', first, [0, -1, 0]); hold('wire_bell', [last[0], Math.min(first[1] - 0.05, last[1] + 0.13), last[2]], along); hold('wire_ear', [last[0], last[1] + 0.014, last[2]], along); piece(SPAN, 0.011, first, [last[0], last[1] + 0.02, last[2]], MID); continue; }
    for (let i = 1; i < P.length; i++) run(SPAN, 0.006, P[i - 1]!, P[i]!, FAR);
    tie(e0, first, d0); if (e1 !== END.Wire) tie(e1, last, d1);
    if (v3.len(v3.sub(P[1]!, first)) > 2.4) hold('wire_insulator', v3.add(first, v3.scale(d0, 1.1)), d0); if (kind === WIRE.Span && v3.len(v3.sub(P.at(-2)!, last)) > 2.4) hold('wire_insulator', v3.add(last, v3.scale(d1, 1.1)), d1);
    for (const p of kind === WIRE.Span ? P.slice(1, -1) : [last]) { // the hanger: a bell on the span wire, a rod, and the ear that grips the contact wire
      const top = p[1] + (kind === WIRE.Span ? 0 : 0.17), y = kind === WIRE.Span ? wireHeight(low, p[0], p[2]) : p[1], along: V3 = [-d0[2], 0, d0[0]]; hold('wire_bell', [p[0], top, p[2]], along); hold('wire_ear', [p[0], y + 0.014, p[2]], along); piece(SPAN, 0.011, [p[0], top + 0.02, p[2]], [p[0], y + 0.02, p[2]], MID);
    }
  }

  // ---- between wooden poles
  const poles = [...f.wooden.map(([i, v]) => { const l = lamps[i]!; return { x: l[0]!, z: l[1]!, yaw: l[2]!, v }; }), ...f.poles.map(([x, z, yaw, v]) => ({ x, z, yaw, v }))];
  const at = (i: number, x: number, y: number, z: number): V3 => { const p = poles[i]!, s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [p.x + c * x + s * z, y + POLE.base, p.z - s * x + c * z]; };
  for (const [a, b, what] of f.lines) {
    const pa = poles[a]!, pb = poles[b]!, dx = pb.x - pa.x, dz = pb.z - pa.z, L = Math.hypot(dx, dz), R = rng(a * 7919 + b * 13), S = (k: number) => (0.15 + 0.0135 * L) * k;
    /** Do both poles look to the same side of the line? If not, the wires of the cross-arms would change places on the way. */
    const facing = (i: number): number => { const p = poles[i]!; return Math.sin(p.yaw) * -dz + Math.cos(p.yaw) * dx >= 0 ? 1 : -1; }, turn = facing(a) * facing(b), arm = (y: number) => (y > 11.4 ? 0 : 0.13);
    if (what & 1) for (const [w, y] of POLE.high) hang(BARE, 0.0075, at(a, arm(y), y, w), at(b, arm(y), y, w * turn), S(0.9), FAR);
    if (what & 2) for (const [y, r] of POLE.low) hang(CABLE, r, at(a, 0, y, POLE.lowAt), at(b, 0, y, POLE.lowAt), S(1 + 0.12 * R()), FAR);
    if (what & 4) for (const [y, r] of POLE.phone) {
      const s = S(1.25 + 0.3 * R()), A = at(a, 0, y, POLE.phoneAt), B = at(b, 0, y, POLE.phoneAt); hang(CABLE, r, A, B, s, FAR);
      if (R() < 0.3 && L > 18) { const t = 0.12 + 0.1 * R(), p = v3.lerp(A, B, t); p[1] -= s * 4 * t * (1 - t) + 0.06; hold('wire_splice', p, [dx, 0, dz]); }
    }
    if (what & 8) hang(CABLE, 0.009, at(a, 0, 8.1, 0), at(b, 0, 8.1, 0), S(1.1), MID);
  }
  for (const [i, x, y, z, nx, nz] of f.drops as [number, number, number, number, number, number][]) { // from the pole to a house
    const p = poles[i]!, d = Math.hypot(x - p.x, z - p.z), B: V3 = [x + nx * 0.12, y, z + nz * 0.12]; hang(CABLE, 0.011, [p.x + ((x - p.x) / d) * 0.14, 8.42 + POLE.base, p.z + ((z - p.z) / d) * 0.14], B, 0.12 + 0.016 * d, MID); hold('wire_entry', B, [nx, 0, nz]);
  }

  const all = [...cells.values()], out = new Float32Array(all.reduce((n, l) => n + l.length, 0)), look = new Uint32Array(out.buffer), strands: Strands = { data: out.buffer, tiles: [] }; let o = 0;
  for (const l of all) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], first = o / 8;
    for (let i = 0; i < l.length; i += 8, o += 8) { for (let k = 0; k < 7; k++) out[o + k] = l[i + k]!; look[o + 7] = l[i + 7]!; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, l[i + k]!, l[i + 4 + k]!); hi[k] = Math.max(hi[k]!, l[i + k]!, l[i + 4 + k]!); } }
    strands.tiles.push([first, l.length / 8, ...lo.map((v) => v - 0.1), ...hi.map((v) => v + 0.1)]);
  }
  return { holds, strands };
}
