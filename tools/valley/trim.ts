/**
 * Trims the ground of the valley where a street lies over it. Its triangles are cut out of a grid of 5 m, the edge of the asphalt runs across them, and within a hand's breadth of the street's height the grass would
 * come up through the road. What is left of those triangles goes into rise.json as `trim`.
 *
 *   SHEET=valley bun tools/valley/trim.ts        after lane-room.ts, which has the last word about the edges of the roads, and after woods.ts
 */
import earcut from 'earcut';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { RiseFile } from '../../src/shared/rise.ts';
import { V_BOX, setValley, V_CELL, V_W, valley, valleyTris, VALLEY, type ValleyFile } from '../../src/shared/valley.ts';
import { buffer, diff, fromPath, inter, pieces, polySet, setArea, shoelace, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** Down to here, metres below the street, the ground makes way; deeper it goes on under the bridge. */
const DEEP = -0.3, CELL = 60;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }; delete rise.valley.trim; setValley(rise.valley);
const h = valley!, X = (o: number) => V_BOX.minX + (o % V_W) * V_CELL, Z = (o: number) => WORLD.minZ + Math.floor(o / V_W) * V_CELL;

/** Raised roads near the height of the street, over which the ground would come up just the same. */
const raised = toPolys(union(...s.edges.flatMap((e) => (e.elev ?? []).flatMap((y, i, l) => (i && Math.min(Math.abs(y), Math.abs(l[i - 1]!)) < 0.35 ? [buffer([e.pts.slice(i * 2 - 2, i * 2 + 2)], e.width / 2 - 0.05, 'butt')] : []))), ...(s.pads ?? []).filter((t) => Math.min(Math.abs(t[1]!), Math.abs(t[4]!), Math.abs(t[7]!)) < 0.35).map((t) => { const l: Line = [t[0]!, t[2]!, t[3]!, t[5]!, t[6]!, t[8]!]; return polySet([[shoelace(l) < 0 ? [l[0]!, l[1]!, l[4]!, l[5]!, l[2]!, l[3]!] : l]]); })), 0.3);
const polys = [...s.road, ...s.sidewalk, ...raised].map((p) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.outer.length; i += 2) { a = Math.min(a, p.outer[i]!); c = Math.max(c, p.outer[i]!); b = Math.min(b, p.outer[i + 1]!); d = Math.max(d, p.outer[i + 1]!); } return { rings: [p.outer, ...(p.holes ?? [])], box: [a, b, c, d] as const }; });
/** What is paved within one square of the city: the streets are one outline of some hundred thousand corners. */
const cells = new Map<string, Paths>(), paved = (i: number, j: number): Paths => { const k = `${i},${j}`; let p = cells.get(k); if (!p) { const x = i * CELL, z = j * CELL, sq = polySet([[[x, z, x + CELL, z, x + CELL, z + CELL, x, z + CELL]]]); p = []; for (const q of polys) if (q.box[0] < x + CELL && q.box[2] > x && q.box[1] < z + CELL && q.box[3] > z) p.push(...inter(polySet([q.rings]), sq)); cells.set(k, p); } return p; };

const gone: number[] = [], of: number[] = [], at: number[] = [], known = new Map<string, number>(); let area = 0;
const corner = (x: number, z: number, y: number): number => { const q = [x - V_BOX.minX, z - WORLD.minZ, y].map((v) => Math.round(v * 100)), k = q.join(); let i = known.get(k); if (i === undefined) { known.set(k, (i = known.size)); at.push(...q); } return i; };
for (let t = 0, last = 0; t < valleyTris.length; t += 3) {
  const v = [valleyTris[t]!, valleyTris[t + 1]!, valleyTris[t + 2]!], y = v.map((o) => h[o]!), x = v.map(X), z = v.map(Z); if (Math.max(...y) <= DEEP) continue;
  // the part of it that comes up so high
  const top: Line = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = y[i]! - DEEP, b = y[j]! - DEEP; if (a > 0) top.push(x[i]!, z[i]!); if (a > 0 !== b > 0) { const k = a / (a - b); top.push(x[i]! + (x[j]! - x[i]!) * k, z[i]! + (z[j]! - z[i]!) * k); } } if (top.length < 6) continue; if (shoelace(top) < 0) { const r: Line = []; for (let i = top.length - 2; i >= 0; i -= 2) r.push(top[i]!, top[i + 1]!); top.splice(0, top.length, ...r); }
  const x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z), over: Paths = []; for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++) for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) over.push(...paved(i, j)); if (!over.length) continue;
  const cut = inter(polySet([[top]]), over), size = setArea(cut); if (size < 0.02) continue; area += size;
  const whole: Line = [x[0]!, z[0]!, x[1]!, z[1]!, x[2]!, z[2]!], d = (x[1]! - x[0]!) * (z[2]! - z[0]!) - (x[2]! - x[0]!) * (z[1]! - z[0]!), high = (px: number, pz: number): number => { const p = ((px - x[0]!) * (z[2]! - z[0]!) - (x[2]! - x[0]!) * (pz - z[0]!)) / d, q = ((x[1]! - x[0]!) * (pz - z[0]!) - (px - x[0]!) * (z[1]! - z[0]!)) / d; return y[0]! + (y[1]! - y[0]!) * p + (y[2]! - y[0]!) * q; };
  gone.push(t / 3 - last); last = t / 3; if (shoelace(whole) < 0) whole.splice(2, 4, x[2]!, z[2]!, x[1]!, z[1]!);
  for (const piece of pieces(diff(polySet([[whole]]), cut))) { if (setArea(piece) < 0.02) continue; const rings = piece.map(fromPath), flat = rings.flat(), holes: number[] = []; let n = 0; for (const r of rings) { if (n) holes.push(n); n += r.length / 2; } const l = earcut(flat, holes); for (let k = 0; k < l.length; k += 3) { const [a, b, c] = [l[k]!, l[k + 1]!, l[k + 2]!], turn = (flat[b * 2]! - flat[a * 2]!) * (flat[c * 2 + 1]! - flat[a * 2 + 1]!) - (flat[c * 2]! - flat[a * 2]!) * (flat[b * 2 + 1]! - flat[a * 2 + 1]!); if (Math.abs(turn) < 1e-3) continue; for (const o of turn > 0 === d > 0 ? [a, b, c] : [a, c, b]) of.push(corner(flat[o * 2]!, flat[o * 2 + 1]!, high(flat[o * 2]!, flat[o * 2 + 1]!))); } }
}
const steps = (l: number[], n: number): number[] => l.map((v, i) => (i < n ? v : v - l[i - n]!)); rise.valley.trim = { gone, at: steps(at, 3), of: steps(of, 1) }; await Bun.write(baked('rise.json'), JSON.stringify(rise));
console.log(`${gone.length} triangles trimmed to ${of.length / 3}, ${area.toFixed(0)} m² taken away, ${(JSON.stringify(rise.valley.trim).length / 1024).toFixed(0)} kB`);
