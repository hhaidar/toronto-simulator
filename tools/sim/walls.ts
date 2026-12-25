/**
 * Does anybody walk or stand inside something? The whole city is put together as the page does it (tools/data/extras/scene.ts) and cut at the height of
 * shins, hips and shoulders; everybody on foot, dogs too, is measured against these cuts and against the outlines of the buildings.
 *   bun tools/sim/walls.ts [seconds = 60] [--r 0.2] [--all] [--only harbour,dundas] [--at x,z,hour] [--max people]   (exit code 1 if there are more than --max)
 * Whoever goes through a door, sits, or is held by a movement at a car is left out.
 */
import { loadScene, place } from '../data/extras/scene.ts';
import { ACT } from '../../src/sim/types.ts';
import { BEAST } from '../../src/sim/beasts.ts';
import { CitySim } from '../../src/sim/index.ts';
import { BAKED } from '../lib/where.ts';
import { AREAS, env, load } from './town.ts';

/** What the page tells the clubs and the dogs about patios, see world.ts. */
const THINGS = ((await Bun.file(`${BAKED}/extras.json`).json()) as { things: Record<string, number[][]> }).things, RAILS = ['patio_rail', 'patio_box', 'patio_heater'].flatMap((k) => THINGS[k] ?? []);

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, T = Number(process.argv.slice(2).find((q) => /^\d+$/.test(q)) ?? 60), one = arg('--at')?.split(',').map(Number), only = arg('--only')?.split(','), max = arg('--max'), R = Number(arg('--r') ?? 0.2);
const S = await load(), scene = await loadScene();

// ---- what stands there, cut at these heights above the road
const CUTS = [0.45, 0.75, 1.1, 1.45, 1.75], LOW = CUTS[0]!, HIGH = CUTS[CUTS.length - 1]!, CELL = 1, W = 4096, key = (i: number, j: number) => (i + 2048) * W + j + 2048;
const seg: number[] = [], of: string[] = [], tag: number[] = [], names = new Map<string, number>(), grid = new Map<number, number[]>();
const cut = (what: number, a: number[], b: number[], c: number[]): void => {
  const lo = Math.min(a[1]!, b[1]!, c[1]!), hi = Math.max(a[1]!, b[1]!, c[1]!); if (hi < LOW || lo > HIGH) return;
  for (const h of CUTS) {
    if (h < lo || h > hi) continue; const p: number[] = []; for (const [s, t] of [[a, b], [b, c], [c, a]] as const) { if ((s[1]! < h) === (t[1]! < h)) continue; const k = (h - s[1]!) / (t[1]! - s[1]!); p.push(s[0]! + (t[0]! - s[0]!) * k, s[2]! + (t[2]! - s[2]!) * k); }
    if (p.length < 4) continue; const id = tag.length; seg.push(p[0]!, p[1]!, p[2]!, p[3]!); tag.push(what); const n = Math.max(1, Math.ceil(Math.hypot(p[2]! - p[0]!, p[3]! - p[1]!) / (CELL * 0.5))); let last = NaN;
    for (let q = 0; q <= n; q++) { const k = key(Math.floor((p[0]! + ((p[2]! - p[0]!) * q) / n) / CELL), Math.floor((p[1]! + ((p[3]! - p[1]!) * q) / n) / CELL)); if (k === last) continue; last = k; const l = grid.get(k); if (l) l.push(id); else grid.set(k, [id]); }
  }
};
const centres = one ? [[one[0]!, one[1]!]] : Object.entries(AREAS).filter(([k]) => !only || only.includes(k)).map(([, q]) => q), close = (x: number, z: number, r: number) => centres.some(([a, b]) => Math.hypot(a! - x, b! - z) < 290 + r);
for (const t of scene.things) {
  if (/leaves|snow|rink_mat|subway_grate|manhole/.test(t.what) || t.y + t.mesh.max[1]! * t.sy < LOW - 0.02 || t.y + t.mesh.min[1]! * t.sy > HIGH) continue; const big = Math.max(Math.abs(t.mesh.min[0]!), t.mesh.max[0]!, Math.abs(t.mesh.min[2]!), t.mesh.max[2]!) * t.sx * 1.5; if (!close(t.x, t.z, big)) continue;
  let w = names.get(t.what); if (w === undefined) { names.set(t.what, (w = of.length)); of.push(t.what); } const { idx } = t.mesh, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]; for (let i = 0; i < idx.length; i += 3) cut(w, place(t, idx[i]!, a), place(t, idx[i + 1]!, b), place(t, idx[i + 2]!, c));
}
/** Closest cut within r: metres to it and what it belongs to. */
const hit = { d: 0, what: '', x: 0, z: 0 };
const touch = (x: number, z: number, r: number): boolean => {
  hit.d = r; hit.what = ''; for (let i = Math.floor((x - r - 0.6) / CELL); i <= Math.floor((x + r + 0.6) / CELL); i++) for (let j = Math.floor((z - r - 0.6) / CELL); j <= Math.floor((z + r + 0.6) / CELL); j++) for (const id of grid.get(key(i, j)) ?? []) {
    const o = id * 4, x0 = seg[o]!, z0 = seg[o + 1]!, dx = seg[o + 2]! - x0, dz = seg[o + 3]! - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))), px = x0 + dx * t, pz = z0 + dz * t, d = Math.hypot(px - x, pz - z); if (d < hit.d) { hit.d = d; hit.what = of[tag[id]!]!; hit.x = px; hit.z = pz; }
  } return hit.what !== '';
};
// ---- outlines: whose middle is inside one is lost, however far the walls are
const rings = S.solid.map((r) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return { r, a, b, c, d }; }), cells = new Map<number, number[]>();
rings.forEach((q, i) => { for (let x = Math.floor(q.a / 32); x <= Math.floor(q.c / 32); x++) for (let z = Math.floor(q.b / 32); z <= Math.floor(q.d / 32); z++) { const k = key(x, z), l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); } });
const within = (x: number, z: number): boolean => { for (const i of cells.get(key(Math.floor(x / 32), Math.floor(z / 32))) ?? []) { const q = rings[i]!; if (x < q.a || x > q.c || z < q.b || z > q.d) continue; let on = false; const r = q.r; for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) if (r[k + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[k]!) * (z - r[k + 1]!)) / (r[j + 1]! - r[k + 1]!) + r[k]!) on = !on; if (on) return true; } return false; };

console.log(`${tag.length} cuts of ${names.size} kinds of things`);
interface Case { place: string; who: string; what: string; x: number; z: number; d: number; n: number; info: string }
const cases = new Map<string, Case>(); let samples = 0, bad = 0; const STATE = ['walks', 'to the kerb', 'at the kerb', 'pauses', 'post', 'boards', 'gets off', 'job'], POSTS = ['bench', 'stop', 'chat', 'photo', 'alone', 'vendor', 'shelter', 'queue', 'door staff', 'outside', 'after closing', 'window'];
const jobs: [string, number, number, number][] = one ? [['here', one[0]!, one[1]!, one[2] ?? 12]] : Object.entries(AREAS).filter(([k]) => !only || only.includes(k)).flatMap(([k, [x, z]]) => [8.4, 12.5, 23.6].map((h): [string, number, number, number] => [k, x, z, h]));
for (const [where, x, z, hour] of jobs) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sim = new CitySim(S.streets, { seed: 7 + Math.round(hour), maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }) as any, K = sim.folk, w = K.w, cam = { x, y: 1.7, z, yaw: 0 }, e = env(hour); sim.nights?.avoid(RAILS); sim.heaps?.avoid(RAILS);
  const note = (id: string, who: string, px: number, pz: number, r: number, info: () => string): void => { samples++; const inside = within(px, pz), t = touch(px, pz, r); if (!inside && !t) return; bad++; const what = inside ? `inside an outline${t ? ` (${hit.what})` : ''}` : hit.what, k = `${where}${hour}${id}${what}`, c = cases.get(k), d = inside ? -1 : hit.d; if (!c) cases.set(k, { place: `${where} ${hour}`, who, what, x: px, z: pz, d, n: 1, info: info() }); else { c.n++; if (d < c.d) { c.d = d; c.x = px; c.z = pz; c.info = info(); } } };
  for (let f = 0; f < T * 30; f++) {
    sim.update(1 / 30, cam, e); if (f % 15) continue;
    for (let i = 0; i < K.n; i++) {
      const st = K.st[i], p = K.post[i], kind = p >= 0 ? K.posts.kind[p] : -1; if (K.act[i] === ACT.Sit || K.pass[i] & (4 | 64)) continue; // (seated, through a door, held by a movement)
      const second = K.gk[i] > 0, run = K.trait[i] & 16, pair = K.trait[i] & 64, E = K.e[i];
      note(`p${K.id[i]}`, st === 4 ? `post: ${POSTS[kind]}` : `${STATE[st]}${run ? ', runs' : pair ? (second ? ', second of a couple' : ', leads a couple') : second ? ', beside a friend' : ''}`, K.x[i], K.z[i], R, () => {
        if (st === 4 || E < 0) return `act ${K.act[i]}`; const r = K.r[i], sg = r ? -1 : 1, n0 = r ? w.B[E] : w.A[E], dx = w.ux[E] * sg, dz = w.uz[E] * sg; return `path ${E}${w.kind[E] === 1 ? ' (crossing)' : ''} s ${((K.x[i] - w.X[n0]) * dx + (K.z[i] - w.Z[n0]) * dz).toFixed(1)}/${w.len[E].toFixed(1)} side ${(-(K.x[i] - w.X[n0]) * dz + (K.z[i] - w.Z[n0]) * dx).toFixed(2)} wants ${K.off[i].toFixed(2)} in ${(r ? -w.hi[E] : w.lo[E]).toFixed(2)}..${(r ? -w.lo[E] : w.hi[E]).toFixed(2)} v ${K.speed[i].toFixed(1)} stuck ${K.stuck[i].toFixed(1)} noGo ${w.noGo.at(K.x[i], K.z[i]) ? 1 : 0}`;
      });
    }
    const s = sim.wild.state; for (let i = 0; i < s.kind.length; i++) { if (s.kind[i] < BEAST.Dog) continue; note(`d${s.id[i]}`, 'dog', s.x[i], s.z[i], 0.1, () => `does ${s.does[i]}`); }
  }
}
const list = [...cases.values()], count = (f: (c: Case) => string): string => { const m = new Map<string, [number, number]>(); for (const c of list) { const k = f(c), q = m.get(k) ?? [0, 0]; q[0]++; q[1] += c.n; m.set(k, q); } return [...m].sort((a, b) => b[1][0] - a[1][0]).map(([k, [n, t]]) => `${String(n).padStart(6)} people ${(t / 2).toFixed(0).padStart(6)} s  ${k}`).join('\n'); };
console.log(`${samples} samples, ${bad} closer than ${R} m to something or inside it (${((100 * bad) / samples).toFixed(3)} %), ${list.length} cases\n--- what they are in\n${count((c) => c.what)}\n--- who\n${count((c) => c.who)}\n--- where from`);
list.sort((a, b) => b.n - a.n); for (const c of process.argv.includes('--all') ? list : list.slice(0, 40)) console.log(`${c.place.padEnd(16)} ${c.x.toFixed(2)}, ${c.z.toFixed(2)}  ${(c.n / 2).toFixed(1)} s  ${c.d < 0 ? 'inside' : `${c.d.toFixed(2)} m`}  ${c.what} | ${c.who} | ${c.info}`);
process.exit(max !== undefined && list.length > Number(max) ? 1 : 0);
