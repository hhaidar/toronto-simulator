/** Draw the derived lane network:  bun src/sim/dev/net.ts [--fixture] --at x,z --span 80 --out /abs/file.png */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StreetsFile } from '../../shared/city-types.ts';
import { flags } from '../../../tools/lib/browser.ts';
import { CONN, F, Net, RULE, TURN } from '../lanes.ts';
import { Mask } from '../util.ts';
import { tramRoutes } from '../tracks.ts';
import { Canvas, drawBase } from './draw.ts';
import { makeFixture } from './fixture.ts';
import { dataPath } from '../../shared/at.ts';

export function loadStreets(fixture: boolean): StreetsFile {
  return fixture ? makeFixture() : (JSON.parse(readFileSync(join(import.meta.dirname, '../../../public', dataPath('/data/streets.json')), 'utf8')) as StreetsFile);
}
export function drawNet(c: Canvas, n: Net): void {
  for (let i = 0; i < n.n; i++) {
    const p: number[] = []; for (let k = 0; k < n.pn[i]!; k++) p.push(n.X[n.p0[i]! + k]!, n.Z[n.p0[i]! + k]!);
    const f = n.flag[i]!, conn = n.kind[i] === CONN;
    const col = f & F.Rail ? '#d0f' : f & F.Trap ? '#000' : f & F.Bike ? '#2c2' : conn ? (n.turn[i] === TURN.Left ? '#f22' : n.turn[i] === TURN.Right ? '#28f' : '#fa0') : f & F.Tram ? '#aef' : '#fff';
    c.line(p, col, 0.12, conn ? 'opacity="0.85"' : '');
    if (!conn) { const h = n.heading(i, n.len[i]!), k = p.length - 2, r = n.rule[i]!; c.line([p[k]! - h[1] * 1.2, p[k + 1]! + h[0] * 1.2, p[k]! + h[1] * 1.2, p[k + 1]! - h[0] * 1.2], r === RULE.Signal ? '#f00' : r === RULE.Stop ? '#f0f' : r === RULE.AllWay ? '#f8a' : r === RULE.Yield ? '#ff0' : '#0f0', 0.3); }
    if (n.waitS[i]! > 0) { const k = n.p0[i]! + Math.round(n.waitS[i]! / n.ds[i]!); c.dot(n.X[k]!, n.Z[k]!, 0.4, '#f0f'); }
  }
  for (const q of n.crossings) c.line([q.ax + q.dx * q.k0, q.az + q.dz * q.k0, q.ax + q.dx * q.k1, q.az + q.dz * q.k1], q.signal ? '#0ff' : '#f8f', q.half * 2, 'opacity="0.3"');
}
if (import.meta.main) {
  const { f } = flags();
  const s = loadStreets(f.fixture === 'true');
  let t = performance.now();
  const m = new Mask(0.5); for (const p of s.road) m.fill(p);
  const t1 = performance.now(); const n = new Net(s, m, tramRoutes(s)); const t2 = performance.now();
  const conn = n.kind.reduce((a, b) => a + b, 0);
  console.log(`mask ${(t1 - t).toFixed(0)} ms, net ${(t2 - t1).toFixed(0)} ms: ${n.n - conn} lanes, ${conn} connectors, ${n.X.length} samples, ${n.cfO.length} conflicts, ${n.xhC.length} crosswalk hits, ${n.crossings.length} crossings`);
  if (f.out) {
    const [x, z] = (f.at ?? '0,0').split(',').map(Number) as [number, number], h = Number(f.span ?? 80) / 2;
    const c = new Canvas(x - h, z - h, x + h, z + h, Number(f.px ?? 1400)); drawBase(c, s); drawNet(c, n); await c.save(f.out);
  }
}
