/**
 * Plates for parking along the kerbs, by the City's own list (rules.json): where one may not stop, stand or park and when, where one may for a
 * while, who has a place of their own. Every stretch gets a plate at both ends of each block and some in between, arrows showing the way it
 * goes on; several that belong together share a pole, the strictest on top. Called by roadsigns.ts after the signs for the traffic.
 */
import type { Hanger, Hanging, V2 } from './hanger.ts';
import { clean, ParkLaw, type CurbKind, type RuleMap, type RulesFile, type Side, type Spot } from './rules.ts';
import { lineLen, pointAt } from './streets-geom.ts';

/** Strictest first, as on the pole. */
const ORDER: readonly CurbKind[] = ['nostop', 'nostand', 'taxi', 'coach', 'schoolbus', 'pickup', 'deliver', 'load', 'share', 'charge', 'nopark', 'park'];
/** Metres between two plates that say the same, and within which those of different stretches meet on one pole. */
const EVERY = 70, MEET = 15, MOST = 3;
/** Streets of houses: at night only those may park who live there. The City keeps these permits in another chapter (925), so this is from general knowledge and not from the list. */
const HOMES = /^(Huron|Sullivan|D'Arcy|Henry|Grange Av|Stephanie|Beverley|Cecil|Wales|Denison|Leonard|Carlyle|Bellevue|Nassau|Casimir|Vanauley|Wolseley|Cameron|Phoebe|Bulwer|Mutual|Pembroke|George Street$)/;
interface Want { v: number; kind: CurbKind; hours: string; most: string; /** the stretch lies towards lower, higher coordinates */ lo: boolean; hi: boolean; L: number }

export function hangCurb(c: Hanging, h: Hanger, law: RulesFile, map: RuleMap): void {
  const { site, tally } = c, { streets } = site, sides = new Map<string, RulesFile['curb'][number][]>();
  for (const q of law.curb) for (const s of q[2]) { const k = `${q[1]}|${s}`, l = sides.get(k); if (l) l.push(q); else sides.set(k, [q]); }
  const tow = (x: number, z: number): boolean => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) < 0.45; }, big = new Set(streets.edges.flatMap((e) => (e.cls === 'primary' || e.cls === 'secondary' ? [e.name] : [])));
  for (const [key, list] of [...sides].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const [street, side] = key.split('|') as [string, Side], K = map.kerb(street, side); if (!K.size) continue;
    // the blocks: rows of kerb without a gap
    const cells = [...K.keys()].sort((a, b) => a - b), blocks: [number, number][] = []; for (const k of cells) { const l = blocks.at(-1); if (l && k - l[1] <= 2) l[1] = k; else blocks.push([k, k]); }
    for (const [k0, k1] of blocks) {
      const b0 = k0 * 2, b1 = k1 * 2; if (b1 - b0 < 6) continue; const want: Want[] = [], held = new Map<string, { kind: CurbKind; hours: string; most: string; p: [number, number][] }>();
      for (const [kind, , , from, to, hours, most = ''] of list) for (const z of map.zones(street, side, from, to)) { const lo = Math.max(z.lo, b0), hi = Math.min(z.hi, b1); if (hi - lo < Math.min(5, (z.hi - z.lo) * 0.6)) continue; const k = `${kind}|${hours}|${most}`, q = held.get(k); if (q) q.p.push([lo, hi]); else held.set(k, { kind, hours, most, p: [[lo, hi]] }); }
      // stretches that say the same grow together; what is forbidden anyway needs no milder plate
      for (const q of held.values()) { q.p.sort((x, y) => x[0] - y[0]); const p: [number, number][] = []; for (const r of q.p) { const l = p.at(-1); if (l && r[0] < l[1] + 4) l[1] = Math.max(l[1], r[1]); else p.push([...r]); } q.p = p; }
      for (const [k, q] of held) if (!q.hours && /^no/.test(q.kind)) { q.p = q.p.filter(([x, y]) => { let n = 0, all = 0; for (let i = Math.ceil(x / 2); i <= y / 2; i++) { const o = K.get(i); if (o) { all++; if (o.park) n++; } } if (n > all * 0.4) tally('stretches left out where cars park'); return n <= all * 0.4; }); if (!q.p.length) held.delete(k); } // the map has its parking lanes from elsewhere: no plate may forbid what everybody does under it
      const over = (kind: CurbKind, v: number): boolean => [...held.values()].some((q) => !q.hours && !q.most && (q.kind === 'nostop' ? kind !== 'nostop' : q.kind === 'nostand' ? kind === 'nopark' || kind === 'park' : q.kind === 'nopark' && kind === 'park') && q.p.some(([x, y]) => v > x + 2 && v < y - 2));
      for (const { kind, hours, most, p } of held.values()) for (const [lo, hi] of p) {
        const L = hi - lo, add = (v: number, a: boolean, b: boolean): void => { if (!over(kind, v)) want.push({ v, kind, hours, most, lo: a, hi: b, L }); };
        if (L < 15) { add((lo + hi) / 2, true, true); continue; } const n = Math.max(1, Math.round(L / EVERY)); add(lo + 1, false, true); for (let i = 1; i < n; i++) add(lo + (L * i) / n, true, true); add(hi - 1, true, false);
      }
      if (!want.length) continue; want.sort((a, b) => a.v - b.v || b.L - a.L);
      // those that lie close together hang together
      const poles: Want[][] = []; for (const w of want) { const p = poles.at(-1); if (p && w.v - p[0]!.v < MEET) p.push(w); else poles.push([w]); }
      for (const p of poles) {
        const one = new Map<string, Want>(); for (const w of p) { const k = `${w.kind}|${w.hours}|${w.most}`, had = one.get(k); if (had) { had.lo ||= w.lo; had.hi ||= w.hi; had.L = Math.max(had.L, w.L); } else one.set(k, { ...w }); }
        const l = [...one.values()].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.hours.length - b.hours.length).slice(0, MOST), v = p.reduce((a, w) => a + w.v, 0) / p.length; let s: Spot | undefined; for (const o of [0, 1, -1, 2, -2, 3, -3]) if ((s = K.get(Math.round(v / 2) + o))) break; if (!s) { tally('plates without a kerb'); continue; }
        // turned towards those who come along beside it
        const look: V2 = [-s.nx * 0.59 - s.tx * 0.81, -s.nz * 0.59 - s.tz * 0.81], q = Math.hypot(...look); look[0] /= q; look[1] /= q; const up: V2 = side === 'N' || side === 'S' ? [1, 0] : [0, 1], right = up[0] * look[1] - up[1] * look[0] > 0;
        const ids = l.map((w) => `curb|${w.kind}|${w.hours}|${w.lo && w.hi ? 'b' : w.hi === right ? 'r' : 'l'}|${w.most}`), first = l[0]!; if (big.has(street) && l.length < MOST && ((first.kind === 'nostop' && first.hours) || first.kind === 'nostand') && tow(s.x, s.z)) ids.splice(1, 0, 'towaway');
        const at: V2 = [s.x + s.nx * 0.45, s.z + s.nz * 0.45]; if (h.mount(ids, at, look, { reach: 13, party: false, borrow: l.every((w) => w.lo && w.hi && w.L > 40) })) { tally('poles with plates for parking'); for (const w of l) tally(`plates ${w.kind}`); } else tally('no room for plates');
      }
    }
  }
  // paid parking, near the machines; and the streets that are cleared first when it snows
  const never = new ParkLaw(streets, law), rush = new Set(law.curb.filter((q) => q[0] === 'nostop' && /AM.*PM/.test(q[5])).map((q) => q[1]));
  streets.edges.forEach((e) => { if (e.elev || !e.name) return; const L = lineLen(e.pts); for (const s of [1, -1] as const) if (e.parking[s > 0 ? 0 : 1]) for (let d = 30; d < L - 20; d += 62) {
    const q = pointAt(e.pts, d), at = ParkLaw.side(e.pts, s > 0 ? 0 : 1); if (never.forbids(e.name, at, at === 'N' || at === 'S' ? q.x : q.z)) continue; const n: V2 = [-q.dz * s, q.dx * s], one = !e.back ? 1 : !e.fwd ? -1 : s, look: V2 = [-n[0] * 0.59 - q.dx * one * 0.81, -n[1] * 0.59 - q.dz * one * 0.81]; let t = e.width / 2 - 1; while (t < e.width / 2 + 5 && site.road.inside(q.x + n[0] * t, q.z + n[1] * t)) t += 0.2;
    if (h.mount([HOMES.test(clean(e.name)) ? 'curb|nopark|12:01 – 7 AM;EXCEPT BY;PERMIT|b|' : rush.has(clean(e.name)) ? 'curb|pay|10 AM – 3:30 PM;6:30 – 9 PM;MON – FRI|b|3 HR' : 'curb|pay|8 AM – 9 PM;MON – SAT;1 – 9 PM;SUN|b|3 HR'], [q.x + n[0] * (t + 0.45), q.z + n[1] * (t + 0.45)], look, { reach: 12, party: false, borrow: true })) tally(HOMES.test(clean(e.name)) ? 'plates permit' : 'plates pay');
  } });
  for (const [street, from, to] of law.snow) { const axis = map.axisOf(street), z = map.stretch(street, from, to); if (!z) continue; for (const side of (axis === 'x' ? ['N', 'S'] : ['E', 'W']) as Side[]) { const K = map.kerb(street, side); for (let v = z[0] + 60 + (side === 'N' || side === 'E' ? 0 : 90); v < z[1] - 20; v += 210) { const s = K.get(Math.round(v / 2)); if (s && h.mount(['snowroute'], [s.x + s.nx * 0.45, s.z + s.nz * 0.45], [-s.nx * 0.59 - s.tx * 0.81, -s.nz * 0.59 - s.tz * 0.81], { reach: 16, party: false, borrow: true })) tally('plates snow route'); } } }
}
