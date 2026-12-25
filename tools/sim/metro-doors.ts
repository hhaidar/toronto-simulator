/**
 * Can one get into the subway, and only by the stairs? The real walker (Player, Collider, everything solid of the city) at all entrances in the street:
 *   outside  against every wall from sixteen directions, walking, running and jumping: not into the wall, the hole or onto the parapet, never thrown or lifted, never stopped where nothing is
 *   stairs   down and up along both walls, in the middle, aslant, running, jumping, turning round half way, and off the first step to the side
 *   beside   what the baked data put into the way in, or into the walls
 *   outlines all walls of landmarks whose outline is given the wrong way round (see Collider.ring), wherever they are: from outside, once along every side
 *   people   (--people [seconds]) everybody in the street round all stations, cars too: through no wall, over no hole
 * All of it with 60 and 30 frames a second, before the footholds of the landmarks are there and after.
 *   bun tools/sim/metro-doors.ts [--only queen] [--all] [--people 60]   (exit code 1 if anything is wrong)
 */
const G = globalThis as unknown as Record<string, unknown>; G.window = { addEventListener() {} }; G.document = { addEventListener() {}, pointerLockElement: null, baseURI: 'http://localhost/' }; G.innerWidth = 1000;
const { BAKED } = await import('../lib/where.ts'), { street } = await import('./street.ts'), { Player } = await import('../../src/app/player.ts'), { digStation } = await import('../../src/world/metro-dig.ts'), { surfaceNames } = await import('../../src/world/metro-surfaces.ts'), { flightRun, flightY } = await import('../../src/shared/metro.ts'), { wallsOf } = await import('../../src/models/metro/street.ts');
import type { MetroFlight, MetroStation } from '../../src/shared/metro.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, only = arg('--only')?.split(','), ALL = process.argv.includes('--all');
const S = await street(), { col, metro, file } = S, BODY = 0.32, UP = 0.15;
file.stations.forEach((st, i) => { for (const b of digStation(st, surfaceNames()).blocks) metro.walk.add(i, ...b); });
interface Door { st: MetroStation; f: MetroFlight; name: string; w: number; open: number; run: number; walls: ReturnType<typeof wallsOf> }
const doors = file.stations.filter((s) => !only || only.includes(s.id)).flatMap((st) => st.entrances.map((e, k): Door => { const f = st.flights[e.flight]!; return { st, f, name: `${st.id}.${k}`, w: f.width / 2, open: f.open, run: flightRun(f), walls: wallsOf({ width: f.width, open: f.open, name: '' }) }; }));
/** The frame of an entrance: metres down the stairs, metres off their middle. */
const world = (f: MetroFlight, d: number, c: number): [number, number] => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c], local = (f: MetroFlight, x: number, z: number): [number, number] => [(x - f.x) * f.dx + (z - f.z) * f.dz, (z - f.z) * f.dx - (x - f.x) * f.dz];
const wallGap = (q: Door, d: number, c: number): number => Math.min(...q.walls.map((w) => { const ax = w.x0, az = -w.z0, ex = w.x1 - w.x0, ez = -(w.z1 - w.z0), t = Math.max(0, Math.min(1, ((c - ax) * ex + (d - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(c - ax - ex * t, d - az - ez * t) - w.r; }));
const inHole = (q: Door, d: number, c: number): boolean => d > 0.02 && d < q.open && Math.abs(c) < q.w;

const found = new Map<string, { n: number; at: string[] }>(); let tries = 0;
const wrong = (what: string, q: Door, text: string): void => { let e = found.get(what); if (!e) found.set(what, (e = { n: 0, at: [] })); e.n++; if (e.at.length < (ALL ? 400 : 6)) e.at.push(`${q.name}: ${text}`); };
/** The walker with what is private in it. */ interface P { x: number; z: number; feet: number; yaw: number; sYaw: number; eyeHeight: number; air: boolean; up: unknown; vx: number; vz: number; keys: Set<string>; update(dt: number): void; set(x: number, y: number, z: number): void }
const walker = (): P => new Player({ addEventListener() {}, style: {} } as never, col) as unknown as P;
const press = (p: P, keys: string): void => { p.keys.clear(); if (keys.includes('w')) p.keys.add('KeyW'); if (keys.includes('r')) p.keys.add('ShiftLeft'); };
const face = (p: P, dx: number, dz: number): void => { p.yaw = p.sYaw = Math.atan2(-dx, -dz); };
/** What is near enough to stop somebody at a place, or null. */
const seg = (col as unknown as { seg: number[] }).seg, segCell = (col as unknown as { segCell: number[][] }).segCell, cellAt = (x: number, z: number): number => (col as unknown as { cellAt(x: number, z: number): number }).cellAt(x, z);
const thing = (x: number, z: number, pad: number): string | null => { for (const t of S.things) if (Math.abs(t.x - x) < t.r + pad && Math.hypot(t.x - x, t.z - z) < t.r + pad) return t.what; for (const i of segCell[cellAt(x, z)] ?? []) { const x0 = seg[i * 4]!, z0 = seg[i * 4 + 1]!, ex = seg[i * 4 + 2]! - x0, ez = seg[i * 4 + 3]! - z0, t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez))); if (Math.hypot(x - x0 - t * ex, z - z0 - t * ez) < pad) return 'wall'; } return null; };

/** Looks after one walker, frame by frame. */
function watch(q: Door, p: P, how: string, dt: number): { step(): void; end(): void } {
  let [d0, c0] = local(q.f, p.x, p.z), y0 = p.feet, e0 = p.eyeHeight, still = 0, air = false; const said = new Set<string>(), say = (what: string, text: string): void => { if (!said.has(what)) { said.add(what); wrong(what, q, `${text}, ${how}`); } };
  return { step(): void {
    const want = Math.hypot(p.vx, p.vz) * dt; p.update(dt); const [d, c] = local(q.f, p.x, p.z), at = `${d.toFixed(2)} down, ${c.toFixed(2)} aside, feet ${p.feet.toFixed(2)}`, moved = Math.hypot(d - d0, c - c0);
    if (!Number.isFinite(p.x + p.feet + p.z)) say('lost', at); if (p.up) { d0 = d; c0 = c; y0 = p.feet; e0 = p.eyeHeight; return; }
    if (moved > 5.4 * 1.25 * dt + 0.02) say('thrown aside', `${moved.toFixed(2)} m in a frame at ${at}`);
    if (p.feet - y0 > 0.2 && !p.air && !air) say('lifted', `${(p.feet - y0).toFixed(2)} m in a frame at ${at}`); if (Math.abs(p.eyeHeight - e0) > 0.19 && !p.air && !air) say('the eye jumps', `${(p.eyeHeight - e0).toFixed(2)} m at ${at}`);
    if (p.feet < 1.0 && p.feet > -0.5 && wallGap(q, d, c) < BODY - 0.03) say('in the wall', at);
    if (inHole(q, d, c) && !inHole(q, d0, c0) && d0 > 0.12 && d > 0.15 && !(d0 >= q.open && y0 < -1)) say('into the hole from the side', at); if (!inHole(q, d, c) && inHole(q, d0, c0) && d0 > 0.4 && p.feet > -1.2 && d < q.open) say('out of the hole to the side', at);
    if (p.feet > 0.85 && !p.air && wallGap(q, d, c) < BODY) say('on the parapet', at);
    const floor = inHole(q, d, c) || d >= q.open - 0.01 && p.feet < -1 ? (d > 0 && d < q.run && Math.abs(c) < q.w ? flightY(q.f, d) : NaN) : p.feet < -1 ? NaN : S.feet(p.x, p.z); if (p.feet < floor - 0.25 && !(d < 0.1 && d > -0.1)) say('below the ground', `${(floor - p.feet).toFixed(2)} m at ${at}`);
    if (want > 0.01 && moved < want * 0.25) still += dt; else still = 0; if (still > 0.1 && wallGap(q, d, c) > BODY + 0.05 && !thing(p.x, p.z, BODY + 0.12) && !(d > 0 && p.feet < 0.1)) say('stopped by nothing', at);
    d0 = d; c0 = c; y0 = p.feet; e0 = p.eyeHeight; air = p.air;
  }, end(): void { /* nothing yet */ } };
}

for (const [when, holds] of [['before the footholds', null], ['', S.holds]] as const) for (const dt of [1 / 60, 1 / 30]) {
  col.holds = holds; const how = (s: string): string => `${s}, ${dt < 0.02 ? 60 : 30} fps${when ? `, ${when}` : ''}`;
  for (const q of doors) {
    const { f, w, open } = q;
    // ---- from outside
    const marks: [number, number][] = []; for (const e of [-1, 1]) for (const d of [-0.1, 0.4, 1.5, 3, 4.5, 6, open]) marks.push([d, e * (w + 0.2)]); for (const c of [-w - 0.1, -w / 2, 0, w / 2, w + 0.1]) marks.push([open + 0.2, c]);
    for (const [md, mc] of marks) for (let a = 0; a < 16; a++) {
      const g = (a * Math.PI) / 8, sd = md + Math.cos(g) * 2.2, sc = mc + Math.sin(g) * 2.2; if (sd > -0.6 && sd < open + 0.7 && Math.abs(sc) < w + 0.7) continue; const [x, z] = world(f, sd, sc), [tx, tz] = world(f, md, mc); if (col.blocked(x, z)) continue;
      for (const mode of ['w', 'wr', 'wrj'] as const) { const p = walker(); p.set(x, S.feet(x, z), z); face(p, tx - x, tz - z); press(p, mode); const k = watch(q, p, how(`${mode === 'w' ? 'walking' : mode === 'wr' ? 'running' : 'jumping'} from ${sd.toFixed(1)}, ${sc.toFixed(1)}`), dt); tries++; for (let t = 0; t < (mode === 'w' ? 2.6 : 1.6); t += dt) { if (mode === 'wrj' && t % 0.3 < dt) p.keys.add('Space'); k.step(); } }
    }
    // ---- the stairs
    const lanes: [string, [number, number][]][] = [], s = w - 0.36, B = q.run + 0.6, H = -1.6; for (const [n, c] of [['left', -s], ['middle', 0], ['right', s]] as const) lanes.push([`down ${n}`, [[H, c], [B, c]]], [`up ${n}`, [[B, c], [H, c]]]);
    lanes.push(['down hugging the left wall', [[H, 0], [0.5, -s], [q.run + 0.2, -w - 0.4]]], ['down hugging the right wall', [[H, 0], [0.5, s], [q.run + 0.2, w + 0.4]]], ['up hugging the left wall', [[B, 0], [q.run - 1, -s], [0.4, -w - 0.4], [H, -s]]], ['up hugging the right wall', [[B, 0], [q.run - 1, s], [0.4, w + 0.4], [H, s]]], ['down aslant', [[H, -s], [q.run / 3, s], [(q.run * 2) / 3, -s], [B, s]]], ['up aslant', [[B, -s], [(q.run * 2) / 3, s], [q.run / 3, -s], [H, s]]], ['down, round and up', [[H, 0], [q.run / 2, 0.3], [H, 0]]], ['in from the left corner', [[-0.6, -w - 0.7], [-0.6, -s], [0.6, -s], [B, 0]]], ['in from the right corner', [[-0.6, w + 0.7], [-0.6, s], [0.6, s], [B, 0]]]);
    for (const [name, way] of lanes) for (const mode of ['w', 'wr', 'wrj'] as const) {
      if (way[0]![0] === H && col.blocked(...world(f, H, way[0]![1]))) way[0]![0] = -1; /* (a lamp at the edge: round it) */ const p = walker(), [x, z] = world(f, way[0]![0], way[0]![1]), y = way[0]![0] < 0 ? S.feet(x, z) : flightY(f, way[0]![0]), t0 = `${name}, ${mode === 'w' ? 'walking' : mode === 'wr' ? 'running' : 'jumping'}`; if (way[0]![0] < 0 && col.blocked(x, z)) { wrong('something stands before the stairs', q, `${thing(x, z, BODY + 0.15) ?? 'nothing I know'} at ${way[0]!.map((v) => v.toFixed(1)).join(', ')}`); continue; }
      p.set(x, y, z); const k = watch(q, p, how(t0), dt); tries++; let i = 1, best = 1e9, wait = 0, t = 0; press(p, mode);
      for (; i < way.length && wait < 1.2 && t < 40; t += dt) { const [tx, tz] = world(f, way[i]![0], way[i]![1]), e = Math.hypot(tx - p.x, tz - p.z), [d, off] = local(f, p.x, p.z), past = way[i]![0] > 0 && way[i - 1]![0] < 0 && Math.abs(off) > w ? false : (i < way.length - 1 && Math.abs(way[i]![0] - way[i - 1]![0]) > 0.3) || Math.abs(way[i]![1]) > w ? (way[i]![0] - d) * Math.sign(way[i]![0] - way[i - 1]![0]) < 0.15 : e < (i < way.length - 1 ? 0.15 : 0.45); if (past) { i++; best = 1e9; wait = 0; continue; } if (e < best - 0.03) { best = e; wait = 0; } else wait += dt; face(p, tx - p.x, tz - p.z); if (mode === 'wrj' && t % 0.7 < dt) p.keys.add('Space'); k.step(); }
      if (i < way.length) { const [d, c] = local(f, p.x, p.z); wrong('stuck on the stairs', q, `${d.toFixed(2)} down, ${c.toFixed(2)} aside, feet ${p.feet.toFixed(2)}, ${how(t0)}; next to ${thing(p.x, p.z, BODY + 0.15) ?? 'nothing I know'}`); }
    }
  }
}
// ---- outlines that run the other way
let sides = 0; const lie = S.solid.map((r) => { let b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < r.length; i += 2) b = [Math.min(b[0]!, r[i]!), Math.min(b[1]!, r[i + 1]!), Math.max(b[2]!, r[i]!), Math.max(b[3]!, r[i + 1]!)]; return { r, b }; }), taken = (x: number, z: number): boolean => lie.some(({ r, b }) => { if (x < b[0]! || x > b[2]! || z < b[1]! || z > b[3]!) return false; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; });
{ const { LANDMARKS } = await import('../../src/models/landmarks/index.ts'); col.holds = S.holds; for (const d of LANDMARKS) for (const r of d.build().solid) {
  const n = r.length; let a = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } if (a <= 0) continue; const inside = (x: number, z: number): boolean => { let c = false; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ex = r[j]! - r[i]!, ez = r[j + 1]! - r[i + 1]!, L = Math.hypot(ex, ez); if (L < 0.3) continue; const nx = ez / L, nz = -ex / L; /* outwards */
    for (let u = Math.min(1.5, L / 2); u < L; u += 3) for (const slant of [-0.7, 0, 0.7]) { const wx = r[i]! + (ex / L) * u, wz = r[i + 1]! + (ez / L) * u, x = wx + nx * 0.9, z = wz + nz * 0.9; if (inside(x, z) || inside(x + nx * 0.3, z + nz * 0.3) || taken(x, z) || S.heightAt(x, z) > 2.4) continue; const [bx, bz] = col.move(x, z, 0, 0, BODY, 0.57, 0.15); if (Math.hypot(bx - x, bz - z) > 0.01) continue; sides++;
      const p = walker(); p.set(x, S.feet(x, z), z); face(p, -nx + (ex / L) * slant, -nz + (ez / L) * slant); press(p, 'wr'); let was = [x, z]; for (let t = 0; t < 60; t++) { p.update(1 / 60); const m = Math.hypot(p.x - was[0]!, p.z - was[1]!), what = inside(p.x, p.z) && !S.holds.open(p.x, p.z) ? 'inside' : m > 0.3 ? 'thrown' : ''; if (what) { wrong(`${what === 'inside' ? 'inside' : 'thrown by'} an outline of ${d.id}`, doors[0]!, `${what}, ${m.toFixed(2)} m in a frame at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); break; } was = [p.x, p.z]; } } }
} }
// ---- what the data put there
for (const q of doors) for (const t of S.things) { if (Math.hypot(t.x - q.f.x, t.z - q.f.z) > 14) continue; const [d, c] = local(q.f, t.x, t.z), r = Math.min(t.r, 0.6); if (d > -2.5 && d < 0 && Math.abs(c) - r < q.w - 0.6) wrong('in the way in', q, `${t.what} ${(-d).toFixed(1)} m before the first step, ${c.toFixed(1)} aside`); if (d > -0.3 && (wallGap(q, d, c) < r || inHole(q, d, c))) wrong('cuts into the entrance', q, `${t.what} at ${d.toFixed(1)}, ${c.toFixed(1)}`); }

// ---- everybody else
let looks = 0; if (process.argv.includes('--people')) {
  const { CitySim } = await import('../../src/sim/index.ts'), { layFronts } = await import('../../src/sim/fronts.ts'), { layPaths, layRoads } = await import('../../src/sim/prebuilt.ts'), { VEHICLE_IDS, buildVehicle } = await import('../../src/models/vehicles/index.ts'), sizes = VEHICLE_IDS.map((id) => { const m = buildVehicle(id); return [m.length, m.width] as const; }), { PASS } = await import('../../src/sim/peds.ts'), { BEAST } = await import('../../src/sim/beasts.ts'), { env } = await import('./town.ts'), T = Number(arg('--people')) || 60, made = layPaths(S.streets, layRoads(S.streets), 7, S.solid, layFronts(S.buildings), await Bun.file(`${BAKED}/patios.json`).json());
  for (const st of file.stations.filter((q) => !only || only.includes(q.id))) for (const hour of [8.4, 12.5, 17.4, 22.6]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sim = new CitySim(S.streets, { seed: 7 + Math.round(hour), maxVehicles: 520, maxPeds: 620, solid: S.solid, made }) as any, K = sim.folk, V = sim.vehicles, W = sim.wild.state, cam = { x: st.x, y: 1.7, z: st.z, yaw: 0 }, e = env(hour), mine = doors.filter((q) => q.st === st), was = new Map<string, number>(); sim.stairs(metro.climbs);
    const see = (id: string, who: string, x: number, z: number, r: number, more: string, stairs = false): void => { for (const q of mine) { const [d, c] = local(q.f, x, z); if (d < -1.5 || d > q.open + 1.2 || Math.abs(c) > q.w + 1.2) continue; looks++; const what = !stairs && inHole(q, d, c) ? `${who} over the open stairs` : (stairs ? d < q.open && Math.abs(Math.abs(c) - q.w - 0.1) < r + 0.1 : wallGap(q, d, c) < r) ? `${who} in the wall` : !stairs && d > -0.9 && d < 0.3 && Math.abs(c) < q.w * 0.8 && more.includes('stands') ? `${who} stands in the way in` : ''; if (!what) continue; const k = `${id}${what}${q.name}`, n = (was.get(k) ?? 0) + 1; was.set(k, n); if (n === (what.includes('stands') ? 18 : 1)) wrong(what, q, `${d.toFixed(2)} down, ${c.toFixed(2)} aside at ${hour}, ${more}`); } };
    for (let f = 0; f < T * 30; f++) {
      sim.update(1 / 30, cam, e); if (f % 5) continue;
      for (let i = 0; i < K.n; i++) see(`p${K.id[i]}`, K.trait[i] & 16 ? 'runner' : 'somebody', K.x[i], K.z[i], 0.16, `state ${K.st[i]}${K.speed[i] < 0.1 ? ', stands' : ''}, pass ${K.pass[i]}, path ${K.e[i]}`, (K.pass[i] & PASS.Stairs) !== 0);
      for (let i = 0; i < W.kind.length; i++) if (W.kind[i] && W.y[i] < 0.6) see(`w${W.id[i]}`, W.kind[i] >= BEAST.Dog ? 'dog' : 'bird or squirrel', W.x[i], W.z[i], 0.08, `kind ${W.kind[i]} does ${W.does[i]}`);
      for (let i = 0; i < V.count; i++) { const [L, w] = sizes[V.type[i]!]!, s = Math.sin(V.yaw[i]!), c = Math.cos(V.yaw[i]!); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0.5], [0, -0.5], [0, 0]] as const) see(`v${V.id[i]}`, VEHICLE_IDS[V.type[i]!]!, V.x[i]! - s * L * a + c * w * b, V.z[i]! - c * L * a - s * w * b, 0.02, ''); }
    }
  }
}
console.log(`${doors.length} entrances, ${tries} walks, ${sides} runs against outlines, ${looks} looks at people, animals and cars`); let bad = 0; for (const [k, e] of [...found].sort((a, b) => b[1].n - a[1].n)) { bad += e.n; console.log(`=== ${k}: ${e.n}`); for (const l of e.at) console.log(`    ${l}`); } if (!bad) console.log('nothing wrong'); process.exit(bad ? 1 : 0);
