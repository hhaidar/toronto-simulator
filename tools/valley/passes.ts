/**
 * Streets of the table land that pass over one another. On the other maps the ground itself gives way there; on this one one of the two becomes a road with heights of its own, like those in the valley:
 * the upper one rises over the other, unless it is a main street and the other is not, which then goes down below it. That holds along the same street until it had room for its slope, or meets a crossing.
 */
import { lineLen, type Line } from '../data/streets-geom.ts';

interface Way { a: number; b: number; pts: Line; tags: Record<string, string | undefined>; cls: string; elevated: boolean }
/** Metres that a street needs to rise by six. */
const ROOM = 105;
/** Streets that climb onto a bridge for a railway, which is no street and is not found here: the name, and the box around the middle of the piece. */ const OVER_RAILS = [['Eastern Avenue', -1944, 3944, -1704, 3984]] as const;
const layer = (w: Way): number => Number(w.tags.layer) || (w.tags.bridge && w.tags.bridge !== 'no' ? 1 : w.tags.tunnel && w.tags.tunnel !== 'no' ? -1 : 0);

export function passes(raw: readonly Way[]): string[] {
  const all = raw.filter((r) => r.cls !== 'pedestrian'), at = new Map<number, Way[]>(), found: string[] = [], lift: Way[] = [], over = new Map<Way, number[]>(), note = (r: Way, s: number): void => { (over.get(r) ?? over.set(r, []).get(r)!).push(s); }; for (const r of all) for (const n of [r.a, r.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(r);
  const box = new Map(all.map((r) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < r.pts.length; i += 2) { x0 = Math.min(x0, r.pts[i]!); x1 = Math.max(x1, r.pts[i]!); z0 = Math.min(z0, r.pts[i + 1]!); z1 = Math.max(z1, r.pts[i + 1]!); } return [r, [x0, z0, x1, z1]] as const; }));
  for (const [i, e] of all.entries()) for (const g of all.slice(i + 1)) {
    const p = box.get(e)!, q = box.get(g)!; if ((e.elevated && g.elevated) || p[0] > q[2] || q[0] > p[2] || p[1] > q[3] || q[1] > p[3] || layer(e) === layer(g) || [g.a, g.b].some((n) => n === e.a || n === e.b)) continue;
    let run = 0; for (let a = 2; a < e.pts.length; a += 2) { const x = e.pts[a - 2]!, z = e.pts[a - 1]!, ux = e.pts[a]! - x, uz = e.pts[a + 1]! - z, l = Math.hypot(ux, uz); let far = 0; for (let b = 2; b < g.pts.length; b += 2) { const u = g.pts[b - 2]!, v = g.pts[b - 1]!, vx = g.pts[b]! - u, vz = g.pts[b + 1]! - v, d = ux * vz - uz * vx, m = Math.hypot(vx, vz);
      if (Math.abs(d) > 1e-9) { const t = ((u - x) * vz - (v - z) * vx) / d, k = ((u - x) * uz - (v - z) * ux) / d; if (t >= 0 && t < 1 && k >= 0 && k < 1) { note(e, run + l * t); note(g, far + m * k); if (!e.elevated && !g.elevated) { const [up, down] = layer(e) > layer(g) ? [e, g] : [g, e]; lift.push(up.cls === 'primary' && down.cls !== 'primary' ? down : up); found.push(`${up.tags.name ?? up.cls} over ${down.tags.name ?? down.cls} at ${(x + ux * t).toFixed(0)}, ${(z + uz * t).toFixed(0)}`); } } } far += m; } run += l; }
  }
  // on along the street, away from the crossing in both directions; whatever else it passes over on the way counts too
  const rest = (r: Way, from: number, left: number): number => { const L = lineLen(r.pts); let v = left - L; for (const s of over.get(r) ?? []) v = Math.max(v, ROOM - (from === r.a ? L - s : s)); return v; };
  const go = (r: Way, n: number, left: number, seen: Set<Way>): void => { if (left <= 0) return; const l = (at.get(n) ?? []).filter((q) => q !== r && !seen.has(q)); if (!l.length || l.some((q) => q.tags.name !== r.tags.name && !(q.tags.highway ?? '').endsWith('_link'))) return; for (const q of l) { seen.add(q); if (q.elevated && q.cls === 'motorway') continue; q.elevated = true; go(q, q.a === n ? q.b : q.a, rest(q, n, left), seen); } };
  for (const r of all) { const m = r.pts.length >> 2, x = (r.pts[0]! + r.pts.at(-2)!) / 2, z = r.pts[m * 2 + 1] ?? r.pts[1]!; if (!r.elevated && OVER_RAILS.some(([name, x0, z0, x1, z1]) => r.tags.name === name && x > x0 && x < x1 && z > z0 && z < z1)) { r.elevated = true; found.push(`${r.tags.name} over the railway at ${x.toFixed(0)}, ${z.toFixed(0)}`); } }
  for (const r of lift) { r.elevated = true; const seen = new Set([r]); go(r, r.b, rest(r, r.a, 0), seen); go(r, r.a, rest(r, r.b, 0), seen); }
  return found;
}
