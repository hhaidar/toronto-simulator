/**
 * Does it hold 60 frames a second on the parkway? Rides down the Don Valley Parkway at the speed of its traffic, a stretch at a time, with the automatic picture quality and the normal frame limit,
 * and counts the frames that come late.
 *
 *   SHEET=valley bun tools/valley/ride.ts [--base http://localhost:3000] [--kmh 100] [--secs 8] [--parts 6] [--north true] [--width 1512 --height 860 --dpr 2]
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { fair, others } from '../bench.ts';
import { flags, launch, relay } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
const { f } = flags(), secs = Number(f.secs ?? 8), parts = Number(f.parts ?? 6), kmh = Number(f.kmh ?? 100), base = f.base ?? `http://localhost:${process.env.PORT ?? 3000}`, north = f.north === 'true';
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, { net } = layRoads(s), main = (e: number): boolean => !net.kind[e] && net.edge[e]! >= 0 && s.edges[net.edge[e]!]!.name === 'Don Valley Parkway';
/** The way of one car, a point every few metres: the longest that begins at the end of the map. */
let way: [number, number, number][] = []; for (let e = 0; e < net.n; e++) { if (!main(e) || (net.Z[net.p0[e]!]! > net.Z[net.p0[e]! + net.pn[e]! - 1]!) !== north) continue; const p: typeof way = [], was = new Set<number>(); for (let at = e; at >= 0 && !was.has(at);) { was.add(at); for (let k = net.p0[at]!; k < net.p0[at]! + net.pn[at]!; k++) p.push([net.X[k]!, net.Y[k]!, net.Z[k]!]); let on = -1; for (let k = net.outS[at]!; k < net.outS[at + 1]!; k++) { const t = net.outL[k]!, to = net.to[t]!; if (to >= 0 && main(to)) on = t; } if (net.kind[at]) on = net.to[at]!; at = on; } if (p.length > way.length) way = p; }
const run = [0]; for (let i = 1; i < way.length; i++) run.push(run[i - 1]! + Math.hypot(way[i]![0] - way[i - 1]![0], way[i]![2] - way[i - 1]![2])); const L = run.at(-1)!, before = others(), { page, close } = await launch({ width: Number(f.width ?? 1512), height: Number(f.height ?? 860), dpr: Number(f.dpr ?? 2), patient: true }), errors = relay(page, false);
let all = 0, late = 0, cpu = 0;
try {
  await page.goto(`${base}/?ui=0&clock=0&hour=14&sheet=valley`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => ((window as any).__frames ?? 0) > 240, { timeout: 90000, polling: 100 });
  console.log(`${(L / 1000).toFixed(1)} km, ${kmh} km/h, ${secs} s on each of ${parts} stretches`);
  for (let i = 0; i < parts; i++) {
    const r = await page.evaluate(async (way: number[][], run: number[], from: number, v: number, secs: number) => {
      const w = window as any, S = w.__sim, P = S.player, t: number[] = []; P.mode = 'fly'; let k = 0, t0 = 0;
      const put = (d: number): void => { while (k < run.length - 2 && run[k + 1]! < d) k++; while (k > 0 && run[k]! > d) k--; const a = way[k]!, b = way[k + 1]!, u = Math.max(0, Math.min(1, (d - run[k]!) / (run[k + 1]! - run[k]! || 1))), x = a[0]! + (b[0]! - a[0]!) * u, z = a[2]! + (b[2]! - a[2]!) * u, j = Math.min(way.length - 1, k + 8), dx = way[j]![0]! - x, dz = way[j]![2]! - z; P.x = x; P.z = z; P.y = a[1]! + (b[1]! - a[1]!) * u + 2.6; P.yaw = P.sYaw = Math.atan2(-dx, -dz); P.pitch = P.sPitch = 0; P.vx = P.vy = P.vz = 0; };
      put(from); S.world.renderer.cut(); await new Promise((r) => setTimeout(r, 1500));
      await new Promise<void>((done) => { const step = (now: number): void => { t0 ||= now; t.push(now); put(from + ((now - t0) / 1000) * v); if (now - t0 > secs * 1000) done(); else requestAnimationFrame(step); }; requestAnimationFrame(step); });
      const g = t.slice(1).map((x, i) => x - t[i]!), sum = g.reduce((a, b) => a + b, 0), [iw, ih] = S.world.renderer.renderSize; return { fps: (1000 * g.length) / sum, late: g.filter((x) => x > 20).length, frames: g.length, longest: Math.max(...g), cpu: S.state.cpuMs, inside: `${iw}x${ih}`, at: `${P.x.toFixed(0)}, ${P.z.toFixed(0)}` };
    }, way, run, (L - (secs * kmh) / 3.6 - 60) * (parts > 1 ? i / (parts - 1) : 0) + 30, kmh / 3.6, secs);
    all += r.frames; late += r.late; cpu = Math.max(cpu, r.cpu); console.log(`to ${r.at.padEnd(14)} ${r.fps.toFixed(1)} frames a second, ${r.late} of ${r.frames} late, longest ${r.longest.toFixed(0)} ms, script ${r.cpu.toFixed(1)} ms, drawn at ${r.inside}`);
  }
} finally { await close(); }
console.log(`${late} of ${all} frames were late (${((100 * late) / all).toFixed(2)} %)`); fair(before, cpu); if (errors.length) console.log(`${errors.length} messages in the console, first: ${String(errors[0]).slice(0, 200)}`); process.exit(0);
