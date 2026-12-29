/**
 * How far it is to the kerb and to the nearest wall, for one square of the finished ground (ready-ground.ts): the outlines that matter there travel with the square, and the worker that opens it works out the
 * distances. Every map of a square reaches EDGE_RIM cells over its borders, so that whoever reads between the cells finds the next ones.
 */
import { Crate, Opened, plain, Row, steps } from '../shared/dense.ts';
import { distances, type EdgeRings, FAR } from './edges.ts';
import { TILE } from './ready-ground.ts';

/** Metres per cell, cells beyond a border, cells along the side of a map. */
export const EDGE_CELL = 1.25, EDGE_RIM = 1, EDGE_SIDE = TILE / EDGE_CELL + 2 * EDGE_RIM;
/** Steps to a metre. */ const FINE = 256;
/** From a square's corner to the corner of what has to be known around it. */ const AROUND = FAR + 2 * EDGE_CELL;

type Ring = { pts: number[]; /** by corners: the side that begins there is none */ open: number[]; inside: boolean };
/** What lies within a rectangle, cut along its borders. The sides that this makes are open: nothing is measured from them. */
function within(r: EdgeRings, x0: number, z0: number, x1: number, z1: number): Ring[] {
  const out: Ring[] = [];
  for (let q = 0; q + 1 < r.at.length; q++) {
    const from = r.at[q]!, end = r.at[q + 1]!; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = from; i < end; i += 2) { const x = r.pts[i]!, z = r.pts[i + 1]!; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; }
    if (end - from < 6 || c < x0 || a > x1 || d < z0 || b > z1) continue; let pts: number[] = Array.from(r.pts.subarray(from, end)), open: number[] = []; for (let i = from; i < end; i += 2) open.push(r.open?.[i] ? 1 : 0);
    for (const [axis, line, more] of [[0, x0, true], [0, x1, false], [1, z0, true], [1, z1, false]] as const) {
      const p: number[] = [], o: number[] = [], n = open.length; for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, A = more ? pts[i * 2 + axis]! - line : line - pts[i * 2 + axis]!, B = more ? pts[j * 2 + axis]! - line : line - pts[j * 2 + axis]!, cut = (): void => { const t = A / (A - B); p.push(pts[i * 2]! + (pts[j * 2]! - pts[i * 2]!) * t, pts[i * 2 + 1]! + (pts[j * 2 + 1]! - pts[i * 2 + 1]!) * t); p[p.length - 2 + axis] = line; };
        if (A >= 0) { p.push(pts[i * 2]!, pts[i * 2 + 1]!); o.push(A === 0 && B < 0 ? 1 : open[i]!); if (A > 0 && B < 0) { cut(); o.push(1); } } else if (B > 0) { cut(); o.push(open[i]!); }
      } pts = p; open = o;
    }
    if (open.length > 2) out.push({ pts, open, inside: !!r.inside[q] });
  } return out;
}

/** `x`, `z`: the corner of a square. */
export function packNear(all: readonly EdgeRings[], x: number, z: number): Uint8Array {
  const c = new Crate(); for (const r of all) {
    const l = within(r, x - AROUND, z - AROUND, x + TILE + AROUND, z + TILE + AROUND), n = new Row(), inside = new Row(), open = new Row(), px = new Row(), pz = new Row(); let run = 0, last = 0;
    for (const q of l) { n.put(q.open.length); inside.put(q.inside ? 1 : 0); for (const o of q.open) { if (o !== last) { open.put(run); run = 0; last = o; } run++; } for (let i = 0; i < q.pts.length; i += 2) { px.step(Math.round((q.pts[i]! - x) * FINE)); pz.step(Math.round((q.pts[i + 1]! - z) * FINE)); } } open.put(run);
    c.note([l.length, l.reduce((s, q) => s + q.open.length, 0)]).add(n, inside, open, px, pz);
  } return c.bytes;
}
/** The distances for one square, two half floats to a cell: to the kerb, to the wall. */
export function openNear(b: Uint8Array<ArrayBuffer>): Uint16Array<ArrayBuffer> {
  const o = new Opened(b), one = (): EdgeRings => {
    const [k, corners] = o.note<[number, number]>(), n = plain(o.next(), k), inside = plain(o.next(), k), runs = o.next(), px = steps(o.next(), corners), pz = steps(o.next(), corners), at = new Uint32Array(k + 1), pts = new Float32Array(corners * 2), open = new Uint8Array(corners * 2);
    for (let i = 0; i < k; i++) at[i + 1] = at[i]! + n[i]! * 2; for (let i = 0; i < corners; i++) { pts[i * 2] = px[i]! / FINE; pts[i * 2 + 1] = pz[i]! / FINE; }
    for (let i = 0, r = 0, is = 0; r < runs.length; is ^= 1) { let z = 0; for (let s = 0; ; s += 7) { const q = runs[r++]!; z |= (q & 127) << s; if (q < 128) break; } if (is) open.fill(1, i * 2, (i + z) * 2); i += z; } return { at, pts, inside: Uint8Array.from(inside), open };
  }, kerbs = one(), walls = one(); return distances(kerbs, walls, { x: -EDGE_RIM * EDGE_CELL, z: -EDGE_RIM * EDGE_CELL, cell: EDGE_CELL, w: EDGE_SIDE, h: EDGE_SIDE });
}
