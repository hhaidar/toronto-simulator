/**
 * Does anything stand or hang in the way of the streetcars, and does the contact wire run where their pantographs are?
 *
 *   bun tools/data/tram-clear.ts [--air 0.3] [--sway 0.15] [--json file] [--all]
 *
 * Moves the car along every path of the simulation (tramRoutes) through the finished city (extras/scene.ts) and lists what is inside its room:
 * the body with some air on each side, the plant on the roof, the head of the pantograph up to the wire. Then follows the wire itself: above the
 * track, at the right height, held often enough, and not through anything on its way.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { tramRoutes } from '../../src/sim/tracks.ts';
import { WIRE, type ExtrasFile } from '../../src/world/extras-types.ts';
import { wireHeight, type LowWire } from '../../src/world/wire-height.ts';
import { CAR, Corridor, LIMIT, type Part } from './extras/corridor.ts';
import { loadScene, type Thing } from './extras/scene.ts';
import { baked } from '../lib/where.ts';

const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; }, AIR = Number(arg('air') ?? 0.3), SWAY = Number(arg('sway') ?? 0.15), ALL = process.argv.includes('--all');
const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile, extras = (await Bun.file(baked('extras.json')).json()) as ExtrasFile & { low?: LowWire[] };
const low = extras.low ?? [], routes = tramRoutes(streets), way = new Corridor(routes, AIR, SWAY), scene = await loadScene();
const at = (x: number, z: number) => `(${x.toFixed(1)}, ${z.toFixed(1)})`;

/** Something in the way. `mid` = its distance from the middle of the car (m), y from … to. */
interface Find { what: string; of: string; part: Part; x: number; z: number; mid: number; y0: number; y1: number; n: number }
const finds: Find[] = [];
/** Meshes that hold many things are told apart by the place. */
const many = (t: Thing) => t.mesh.max[0]! - t.mesh.min[0]! > 60 || /sign or awning|cornice|balcony|building|blade|screen|landmark|ground|expressway/.test(t.what);
for (const t of scene.things) {
  const by = new Map<string, Find>(), add = (part: Find['part'], x: number, y: number, z: number, mid: number): void => {
    const k = many(t) ? `${part},${Math.round(x / 4)},${Math.round(z / 4)}` : part; let f = by.get(k); if (!f) by.set(k, (f = { what: t.what, of: t.of, part, x, z, mid, y0: y, y1: y, n: 0 }));
    f.n++; if (mid < f.mid) { f.mid = mid; f.x = x; f.z = z; } if (y < f.y0) f.y0 = y; if (y > f.y1) f.y1 = y;
  };
  way.meets(t, low, add);
  finds.push(...by.values());
}
// lines that hang too low: cables between poles and to houses
const f = new Float32Array(scene.strands.data), u = new Uint32Array(scene.strands.data), slack = new Map<string, Find>();
for (let i = 0; i < f.length; i += 8) {
  const [ax, ay, az, r, bx, by, bz] = f.subarray(i, i + 7) as unknown as [number, number, number, number, number, number, number]; if (Math.min(ay, by) > 5.7 || !way.body.near(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) continue;
  const n = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.1); for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, p = way.pan.at(x, z) / 100, b = way.body.at(x, z) / 100, over = wireHeight(low, x, z) - 0.012; const part = b < 2.5 && y - r < CAR.roof ? 'body' : p < 2.5 && y - r > CAR.roof && y - r < over - 0.001 ? 'pantograph' : null; if (!part) continue; const key = `${part},${Math.round(x / 4)},${Math.round(z / 4)}`, q = slack.get(key), m = part === 'body' ? b : p; if (q) { q.n++; if (m < q.mid) { q.mid = m; q.x = x; q.z = z; } q.y0 = Math.min(q.y0, y); q.y1 = Math.max(q.y1, y); } else slack.set(key, { what: ['contact wire', 'span wire', 'cable', 'bare line'][u[i + 7]! & 255]!, of: 'extras.json', part, x, z, mid: m, y0: y, y1: y, n: 1 }); }
}
finds.push(...slack.values());

const hits = (q: Find) => q.mid < LIMIT[q.part];
finds.sort((a, b) => Number(hits(b)) - Number(hits(a)) || a.what.localeCompare(b.what) || a.x - b.x);
console.log(`${routes.length} paths, ${routes.reduce((n, r) => n + r.n, 0)} m, ${scene.things.length} things; car ${(CAR.half * 2).toFixed(2)} m wide + ${AIR} m on each side, roof ${CAR.roof} m, pantograph ${(CAR.panHalf * 2).toFixed(1)} m + ${SWAY} m`);
const print = (list: Find[]) => { const groups = Map.groupBy(list, (q) => `${q.what} in the way of the ${q.part}`); for (const [k, l] of groups) { console.log(`  ${k}: ${l.length}`); for (const q of ALL ? l : l.slice(0, 12)) console.log(`     ${at(q.x, q.z)}  ${q.mid.toFixed(2)} m from the middle, ${q.y0.toFixed(2)} … ${q.y1.toFixed(2)} m high  [${q.of}]`); if (!ALL && l.length > 12) console.log(`     … ${l.length - 12} more, see --all`); } };
const touching = finds.filter(hits), tight = finds.filter((q) => !hits(q));
console.log(`\nTHE CAR HITS ${touching.length} THINGS`); print(touching); console.log(`\n${tight.length} THINGS ARE CLOSER THAN THE AIR AROUND IT`); print(tight);

// ---- the wire over the pantograph
const contact = extras.wires.filter((w) => w[0] === WIRE.Contact), G = 6, segs = new Map<string, number[][]>(); for (const w of contact) for (let i = 6; i < w.length; i += 3) { const s = [w[i - 3]!, w[i - 2]!, w[i - 1]!, w[i]!, w[i + 1]!, w[i + 2]!]; for (let a = Math.floor(Math.min(s[0]!, s[3]!) / G) ; a <= Math.floor(Math.max(s[0]!, s[3]!) / G); a++) for (let b = Math.floor(Math.min(s[2]!, s[5]!) / G); b <= Math.floor(Math.max(s[2]!, s[5]!) / G); b++) { const k = `${a},${b}`, l = segs.get(k); if (l) l.push(s); else segs.set(k, [s]); } }
/** Nearest contact wire: sideways distance and height there. */
const above = (x: number, z: number): { d: number; y: number } => { let d = 99, y = 0; const a = Math.floor(x / G), b = Math.floor(z / G); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of segs.get(`${a + i},${b + j}`) ?? []) { const ex = s[3]! - s[0]!, ez = s[5]! - s[2]!, t = Math.max(0, Math.min(1, ((x - s[0]!) * ex + (z - s[2]!) * ez) / (ex * ex + ez * ez || 1))), q = Math.hypot(s[0]! + ex * t - x, s[2]! + ez * t - z); if (q < d) { d = q; y = s[1]! + (s[4]! - s[1]!) * t; } } return { d, y }; };
const runs: string[] = []; let from: typeof way.heads[number] | null = null, worst = 0, side = 0, dy = 0, last = way.heads[0]!;
const close = () => { if (from) runs.push(`path ${from.route}, metre ${from.s.toFixed(0)}–${last.s.toFixed(0)} ${at(from.x, from.z)} … ${at(last.x, last.z)}: ${worst > 90 ? 'no wire' : `up to ${worst.toFixed(2)} m beside it`}`); from = null; };
for (const h of way.heads) { const { d, y } = above(h.x, h.z), bad = d > 0.45; if (!bad) { side = Math.max(side, d); dy = Math.max(dy, Math.abs(y - wireHeight(low, h.x, h.z))); } if (from && (!bad || h.route !== last.route)) close(); if (bad) { if (!from) { from = h; worst = 0; } worst = Math.max(worst, d); } last = h; } close();
console.log(`\nWIRE: elsewhere at most ${side.toFixed(2)} m beside the middle of the pantograph (its strips reach 0.52 m), height off by at most ${(dy * 100).toFixed(1)} cm; lowered in ${low.length} places\n  out of reach in ${runs.length} stretches${runs.map((q) => `\n     ${q}`).join('')}`);

// ---- what carries it
const ties: { x: number; z: number }[] = extras.wires.flatMap((w) => (w[0] === WIRE.Span ? Array.from({ length: w.length / 3 - 3 }, (_, i) => ({ x: w[6 + i * 3]!, z: w[8 + i * 3]! })) : w[0] === WIRE.Pull || w[0] === WIRE.Drop ? [{ x: w[6]!, z: w[8]! }] : [])), cell = new Map<string, typeof ties>(); for (const t of ties) { const k = `${Math.floor(t.x / 4)},${Math.floor(t.z / 4)}`, l = cell.get(k); if (l) l.push(t); else cell.set(k, [t]); }
const held = (x: number, z: number) => { const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of cell.get(`${a + i},${b + j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) < 0.6) return true; return false; };
const gaps: { len: number; x: number; z: number; q: number }[] = []; routes.forEach((r, q) => { let s = 0; for (let i = 0; i < r.n; i++) if (held(r.x[i]!, r.z[i]!) || i === r.n - 1) { const m = (i + s) >> 1; if (i - s > 36 && !gaps.some((g) => Math.hypot(g.x - r.x[m]!, g.z - r.z[m]!) < 8)) gaps.push({ len: i - s, x: r.x[m]!, z: r.z[m]!, q }); s = i; } });
gaps.sort((a, b) => b.len - a.len); console.log(`\nCARRIED: ${ties.length} hangers; ${gaps.length} stretches longer than 36 m${gaps.map((g) => `\n     ${g.len} m around ${at(g.x, g.z)}, path ${g.q}`).join('')}`);
const out = arg('json'); if (out) await Bun.write(out, JSON.stringify({ finds, runs, gaps }, null, 1));
process.exitCode = touching.length || runs.length ? 1 : 0;
