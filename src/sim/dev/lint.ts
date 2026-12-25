/** Checks the derived lane network for kinks and other nonsense:  bun src/sim/dev/lint.ts */
import { CONN, F, LANE, Net, RULE, TURN } from '../lanes.ts';
import { Mask, wrap } from '../util.ts';
import { loadStreets } from './net.ts';

const s = loadStreets(process.argv.includes('--fixture')), m = new Mask(0.5); for (const p of s.road) m.fill(p);
const n = new Net(s, m), yawOfH = (h: [number, number]) => Math.atan2(-h[0], -h[1]);
const joins: [number, string][] = [], rates: [number, string][] = [], off: [number, string][] = [];
for (let i = 0; i < n.n; i++) {
  const name = (e: number) => { const l = n.kind[e] === CONN ? n.from[e]! : e; return s.edges[n.edge[l]!]!.name || '(ramp)'; }, o = n.p0[i]!, k = n.pn[i]!, bike = n.flag[i]! & F.Bike;
  if (n.flag[i]! & F.Trap) continue;
  if (n.kind[i] === CONN) for (const [a, b, sa, sb] of [[n.from[i]!, i, n.len[n.from[i]!]!, 0], [i, n.to[i]!, n.len[i]!, 0]] as const) {
    const d = Math.abs(wrap(yawOfH(n.heading(a, sa)) - yawOfH(n.heading(b, sb)))); joins.push([d, `${(d * 57.3).toFixed(0)}° ${bike ? 'bike' : 'car'} ${'SLR'[n.turn[i]!]} ${name(i)} @ ${n.X[n.p0[i]!]!.toFixed(0)},${n.Z[n.p0[i]!]!.toFixed(0)}`]);
  }
  let w = 0, at = 0; const K = Math.max(1, Math.round(1.2 / n.ds[i]!));
  for (let q = K; q < k - K; q++) { const a = Math.atan2(n.X[o + q]! - n.X[o + q - K]!, n.Z[o + q]! - n.Z[o + q - K]!), b = Math.atan2(n.X[o + q + K]! - n.X[o + q]!, n.Z[o + q + K]! - n.Z[o + q]!), r = (Math.abs(wrap(b - a)) / (K * n.ds[i]!)) * n.V[o + q]!; if (r > w) { w = r; at = q; } }
  rates.push([w, `${w.toFixed(2)} rad/s ${bike ? 'bike' : 'car'} ${n.kind[i] === LANE ? 'lane' : 'conn ' + 'SLR'[n.turn[i]!]} ${name(i)} @ ${n.X[o + at]!.toFixed(0)},${n.Z[o + at]!.toFixed(0)}`]);
  if (!(n.flag[i]! & F.Elevated)) { let c = 0; for (let q = 0; q < k; q++) if (!m.at(n.X[o + q]!, n.Z[o + q]!)) c++; if (c * n.ds[i]! > 1.5) off.push([c * n.ds[i]!, `${(c * n.ds[i]!).toFixed(0)} m off the asphalt: ${bike ? 'bike' : 'car'} ${n.kind[i] === LANE ? 'lane' : 'conn ' + 'SLR'[n.turn[i]!]} ${name(i)} @ ${n.X[o + (k >> 1)]!.toFixed(0)},${n.Z[o + (k >> 1)]!.toFixed(0)}`]); }
}
const show = (t: string, l: [number, string][], bad: number) => { l.sort((a, b) => b[0] - a[0]); console.log(`${t}: ${l.filter((q) => q[0] > bad).length} of ${l.length} above ${bad}`); for (const q of l.slice(0, 14)) console.log('   ', q[1]); };
show('heading jump at joins (rad)', joins, 0.15); show('yaw rate by curvature × speed limit', rates, 1.2); show('off the road', off, 3);
let trap = 0, dead = 0, shortL = 0; for (let i = 0; i < n.n; i++) if (n.kind[i] === LANE) { if (n.flag[i]! & F.Trap) trap++; else if (n.outS[i] === n.outS[i + 1] && !(n.flag[i]! & F.Exit)) dead++; if (n.len[i]! < 7) shortL++; }
const rules: Record<string, number> = {}; for (let i = 0; i < n.n; i++) if (n.kind[i] === LANE) { const k = Object.keys(RULE)[n.rule[i]!]!; rules[k] = (rules[k] ?? 0) + 1; }
console.log({ lanes: n.nLanes, trap, dead, shortL, rules, turns: Object.fromEntries(Object.entries(TURN).map(([k, v]) => [k, n.turn.filter((q, i) => q === v && n.kind[i] === CONN).length])) });
