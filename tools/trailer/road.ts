/** The way of a car: a lane of the city's own streets, followed over all joints. SHEET has to be set before this is loaded, see lib/where.ts. */
import { layRoads } from '../../src/sim/prebuilt.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';

export interface Lane { /** Name of the street. */ name: string; /** The lane next to this point, */ x: number; z: number; /** and which way it runs. */ yaw: number }
export interface Spot { x: number; y: number; z: number; yaw: number; /** Slope, nose up. */ pitch: number }
/** Metres along it from the place beside the point that it was asked for; negative before that. */
export type Way = (metres: number) => Spot;

/** `soft`: over so many metres to both sides it is levelled out: a lane is made of short straight pieces. */
export async function wayOf(there: Lane, reach = 420, soft = 9): Promise<Way> {
  // on the whole map only the parkway is driven, and that is the one of the valley, which lies 4,320 m to the east and as many to the north there
  const by = process.env.SHEET === 'toronto' ? 4320 : 0, lane = { ...there, x: there.x - by, z: there.z + by }, s = (await Bun.file(baked(by ? 'valley/streets.json' : 'streets.json')).json()) as StreetsFile, { net } = layRoads(s), mine = (e: number): boolean => !net.kind[e] && net.edge[e]! >= 0 && s.edges[net.edge[e]!]!.name === lane.name, hx = -Math.sin(lane.yaw), hz = -Math.cos(lane.yaw);
  let best = -1, first = 0, near = 1e9; for (let e = 0; e < net.n; e++) if (mine(e)) for (let k = net.p0[e]!; k < net.p0[e]! + net.pn[e]!; k++) { const q = Math.min(k, net.p0[e]! + net.pn[e]! - 2), dx = net.X[q + 1]! - net.X[q]!, dz = net.Z[q + 1]! - net.Z[q]!; if (dx * hx + dz * hz <= 0) continue; const d = Math.hypot(net.X[k]! - lane.x, net.Z[k]! - lane.z); if (d < near) { near = d; best = e; first = k; } }
  if (best < 0 || near > 12) throw new Error(`no lane of ${lane.name} at ${lane.x}, ${lane.z}`);
  const before = new Map<number, number>(); for (let e = 0; e < net.n; e++) for (let k = net.outS[e]!; k < net.outS[e + 1]!; k++) { const l = net.outL[k]!; if (net.kind[l] && net.to[l]! >= 0 && !before.has(net.to[l]!)) before.set(net.to[l]!, l); }
  const from = new Map<number, number>(); for (let e = 0; e < net.n; e++) if (mine(e)) for (let k = net.outS[e]!; k < net.outS[e + 1]!; k++) from.set(net.outL[k]!, e);
  const P: [number, number, number][] = [], put = (e: number, a: number, b: number, front = false): void => { const q: [number, number, number][] = []; for (let k = a; k < b; k++) q.push([net.X[k]!, net.Y[k]!, net.Z[k]!]); if (front) P.unshift(...q); else P.push(...q); void e; }, length = (): number => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i]![0] - P[i - 1]![0], P[i]![2] - P[i - 1]![2]); return l; };
  put(best, first, net.p0[best]! + net.pn[best]!); for (let e = best; length() < reach; ) { let on = net.kind[e] ? net.to[e]! : -1; if (!net.kind[e]) for (let k = net.outS[e]!; k < net.outS[e + 1]!; k++) { const l = net.outL[k]!; if (net.to[l]! >= 0 && mine(net.to[l]!)) on = l; } if (on < 0) break; put(on, net.p0[on]!, net.p0[on]! + net.pn[on]!); e = on; }
  const ahead = P.splice(0), start = ahead[0]!; put(best, net.p0[best]!, first); for (let e = best; length() < reach; ) { const on = net.kind[e] ? from.get(e) ?? -1 : before.get(e) ?? -1; if (on < 0 || (!net.kind[on] && !mine(on))) break; put(on, net.p0[on]!, net.p0[on]! + net.pn[on]!, true); e = on; }
  const all = [...P, ...ahead].filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1]![0], p[2] - l[i - 1]![2]) > 0.05), M: number[] = [0]; for (let i = 1; i < all.length; i++) M.push(M[i - 1]! + Math.hypot(all[i]![0] - all[i - 1]![0], all[i]![2] - all[i - 1]![2])); const zero = M[all.findIndex((p) => p[0] === start[0] && p[2] === start[2])]!;
  const raw = (m: number): [number, number, number] => { const q = Math.max(0, Math.min(M[M.length - 1]!, m + zero)); let a = 0, b = M.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (M[c]! <= q) a = c; else b = c; } const f = (q - M[a]!) / (M[b]! - M[a]! || 1); return [0, 1, 2].map((k) => all[a]![k]! + (all[b]![k]! - all[a]![k]!) * f) as [number, number, number]; };
  const mean = (m: number): [number, number, number] => { const o: [number, number, number] = [0, 0, 0]; let w = 0; for (let i = -8; i <= 8; i++) { const q = 1 - (i / 9) ** 2, p = raw(m + (i / 8) * soft); w += q; for (const k of [0, 1, 2] as const) o[k] += p[k] * q; } return [o[0] / w, o[1] / w, o[2] / w]; };
  return (m) => { const p = mean(m), a = mean(m - 1), b = mean(m + 1); return { x: p[0] + by, y: p[1], z: p[2] - by, yaw: Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])), pitch: Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) }; };
}
