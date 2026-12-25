/**
 * Does everybody get on? Follows all people on foot in eight parts of the city at two hours and lists, with place, path and reason:
 *   still   runners who stay within 1.2 m for more than 8 s, others within 0.8 m for more than 20 s, counting only the time in which they mean to walk (not at a red light)
 *   repeat  whoever walks 7 m and more in 15 s and never leaves a circle of 2 m, or turns round three times in 40 s
 *   pair    two strangers who mean to walk and stay within 1.5 m of each other for more than 10 s, while neither gets further than 3 m
 *   bun tools/sim/stuck.ts [seconds = 150] [--all] [--at x,z,hour] [--date 20645 (days since 1970, this one is a Saturday)] [--only harbour,dundas] [--stations: round the subway stations instead] [--max runners,others,repeat,pair]   (exit code 1 if there are more than --max)
 */
import { CitySim } from '../../src/sim/index.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, T = Number(process.argv.slice(2).find((q, i, l) => /^\d+$/.test(q) && !l[i - 1]?.startsWith('--')) ?? 150), one = arg('--at')?.split(',').map(Number), only = arg('--only')?.split(','), day = arg('--date'), max = arg('--max')?.split(',').map(Number), S = await load();
const KINDS = ['runners who stay within 1.2 m for more than 8 s', 'others who walk but stay within 0.8 m for more than 20 s', 'people who walk in circles or to and fro', 'pairs of strangers who hold each other up for more than 10 s'];
interface Held { kind: number; place: string; x: number; z: number; why: string; info: string }
const list: Held[] = []; /** Who turned to the stairs of the subway and got onto them, gave up before, arrived below; who came up. */ let down = 0, lost = 0, gone = 0, up = 0; let runs = 0, people = 0, walked = 0;
const jobs: [string, number, number, number][] = one ? [['here', one[0]!, one[1]!, one[2] ?? 12]] : Object.entries(process.argv.includes('--stations') ? S.stations : AREAS).filter(([k]) => !only || only.includes(k)).flatMap(([k, [x, z]]) => [7.2, 18.3].map((h): [string, number, number, number] => [k, x, z, h]));
/** Twice a second; so many places are remembered. */ const EVERY = 15, BACK = 30;
interface Man { x: number; z: number; on: number; seen: number; told: number; px: number[]; pz: number[]; turns: number[]; r: number; e: number; with: Map<number, [number, number, number, number, number]> }
for (const [place, x, z, hour] of jobs) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sim = new CitySim(S.streets, { seed: 7 + Math.round(hour), maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }) as any, K = sim.folk, w = K.w, cam = { x, y: 1.7, z, yaw: 0 }, e = env(hour, day ? { date: Number(day) } : {}), men = new Map<number, Man>(), trips = new Uint8Array(sim.visits?.step.length ?? 0); sim.stairs(S.stairs);
  const say = (kind: number, i: number, more = ''): void => {
    const E = K.e[i], r = K.r[i], sg = r ? -1 : 1, n0 = r ? w.B[E] : w.A[E], dx = w.ux[E] * sg, dz = w.uz[E] * sg, s = (K.x[i] - w.X[n0]) * dx + (K.z[i] - w.Z[n0]) * dz, lat = -(K.x[i] - w.X[n0]) * dz + (K.z[i] - w.Z[n0]) * dx, nx = K.nx[i], ng = K.nr[i] ? -1 : 1, bend = nx < 0 ? 0 : (Math.acos(Math.max(-1, Math.min(1, (dx * w.ux[nx] + dz * w.uz[nx]) * ng))) * 180) / Math.PI;
    let folk = 0, posts = 0, things = 0; for (let j = 0; j < K.n; j++) if (j !== i && Math.hypot(K.x[j] - K.x[i], K.z[j] - K.z[i]) < 1) { if (K.st[j] === 0) folk++; else posts++; } for (let j = 0; j < w.obX.length; j++) if (Math.hypot(w.obX[j] - K.x[i], w.obZ[j] - K.z[i]) < w.obR[j] + 0.6) things++;
    let walls = 0, road = 0; for (let q = 0; q < 12; q++) { const g = (q * Math.PI) / 6, X = K.x[i] + Math.sin(g) * 0.6, Z = K.z[i] - Math.cos(g) * 0.6; if (w.noGo.at(X, Z)) walls++; if (w.net.road.at(X, Z)) road++; } const cars = w.cross[E] >= 0 && road > 6;
    const why = cars ? 'on a crossing' : K.speed[i] > 0.6 ? (bend > 60 ? 'circles at a bend' : 'circles') : folk + posts > 2 ? 'crowd' : walls ? 'wall' : things ? 'thing' : posts ? 'somebody who stands' : folk ? 'somebody who walks' : road ? 'kerb' : 'nothing';
    list.push({ kind, place: `${place} ${hour}`, x: K.x[i], z: K.z[i], why, info: `${more}path ${E} s ${s.toFixed(1)}/${w.len[E].toFixed(1)} turns at ${K.turnAt[i] > 1e8 ? '-' : K.turnAt[i].toFixed(1)} side ${lat.toFixed(1)} wants ${K.off[i].toFixed(1)} in ${(r ? -w.hi[E] : w.lo[E]).toFixed(1)}..${(r ? -w.lo[E] : w.hi[E]).toFixed(1)}${w.shut[E] ? ' SHUT' : ''}${w.lane[E] ? ' lane' : ''} then ${nx} by ${bend.toFixed(0)}° v ${K.speed[i].toFixed(1)}/${K.speedT[i].toFixed(1)} stuck ${K.stuck[i].toFixed(1)} near: ${folk} walking ${posts} standing ${things} things ${walls}/12 wall ${road}/12 road${K.grp[i] >= 0 ? ` group ${K.gk[i]}` : ''}` });
  };
  for (let f = 0; f < T * 30; f++) {
    sim.update(1 / 30, cam, e); sim.visits?.step.forEach((s: number, k: number) => { const o = trips[k]!; if (s === o) return; trips[k] = s; if (o === 5) gone++; if (s === 5) down++; else if (s === 6) up++; else if (o === 4) lost++; }); if (f % EVERY) continue; const dt = EVERY / 30, now = f / 30;
    for (let i = 0; i < K.n; i++) {
      const key = K.id[i], run = (K.trait[i] & 16) !== 0; let m = men.get(key); if (!m) { men.set(key, (m = { x: K.x[i], z: K.z[i], on: 0, seen: f, told: 0, px: [], pz: [], turns: [], r: K.r[i], e: K.e[i], with: new Map() })); people++; if (run) runs++; } m.seen = f;
      const walks = K.st[i] === 0; if (K.st[i] === 4 || K.st[i] === 7) { m.on = 0; m.px.length = 0; m.pz.length = 0; m.x = K.x[i]; m.z = K.z[i]; continue; } if (walks) walked++;
      if (Math.hypot(K.x[i] - m.x, K.z[i] - m.z) > (run ? 1.2 : 0.8)) { m.x = K.x[i]; m.z = K.z[i]; m.on = 0; } else if (walks) m.on += dt; if (m.on > (run ? 8 : 20) && !(m.told & 1)) { m.told |= 1; say(run ? 0 : 1, i); }
      // the last quarter of a minute
      m.px.push(K.x[i]); m.pz.push(K.z[i]); if (m.px.length > BACK) { m.px.shift(); m.pz.shift(); } if (K.e[i] === m.e && K.r[i] !== m.r) m.turns.push(now); m.e = K.e[i]; m.r = K.r[i]; while (m.turns.length && m.turns[0]! < now - 40) m.turns.shift();
      if (m.px.length === BACK && !(m.told & 2)) { let way = 0, ax = 0, az = 0; for (let q = 0; q < BACK; q++) { ax += m.px[q]!; az += m.pz[q]!; if (q) way += Math.hypot(m.px[q]! - m.px[q - 1]!, m.pz[q]! - m.pz[q - 1]!); } ax /= BACK; az /= BACK; let far = 0; for (let q = 0; q < BACK; q++) far = Math.max(far, Math.hypot(m.px[q]! - ax, m.pz[q]! - az)); if ((way > 7 && far < 2) || m.turns.length > 2) { m.told |= 2; say(2, i, m.turns.length > 2 ? 'turned round three times; ' : `walked ${way.toFixed(0)} m within ${far.toFixed(1)} m; `); } }
      // who is always there
      if (!walks) { m.with.clear(); continue; } for (let j = 0; j < i; j++) {
        if (K.st[j] !== 0 || Math.abs(K.x[j] - K.x[i]) > 1.5 || (K.grp[i] >= 0 && K.grp[i] === K.grp[j]) || Math.hypot(K.x[j] - K.x[i], K.z[j] - K.z[i]) > 1.5) continue; const o = m.with.get(K.id[j]);
        if (!o || o[4] < f - EVERY) { m.with.set(K.id[j], [now, K.x[i], K.z[i], 0, f]); continue; } o[4] = f; if (Math.hypot(K.x[i] - o[1], K.z[i] - o[2]) > 3) { o[0] = now; o[1] = K.x[i]; o[2] = K.z[i]; } if (now - o[0] > 10 && !o[3]) { o[3] = 1; const a = K.yaw[i] - K.yaw[j]; say(3, i, `with #${K.id[j]} at ${(K.x[j] - K.x[i]).toFixed(1)}, ${(K.z[j] - K.z[i]).toFixed(1)}, ${Math.cos(a) < -0.3 ? 'face to face' : Math.cos(a) > 0.5 ? 'the same way' : 'across'}; `); }
      }
    }
    if (f % 900 === 0) for (const [k, m] of men) if (m.seen < f) men.delete(k);
  }
}
console.log(`${people} people, ${runs} of them runners, walked for ${(walked / 7200).toFixed(1)} hours`); console.log(`stairs of the subway: ${down} went down (${gone} of them arrived so far), ${lost} turned to them and gave up, ${up} came up`);
let bad = 0; KINDS.forEach((name, q) => {
  const l = list.filter((h) => h.kind === q), by = new Map<string, number>(); for (const h of l) by.set(h.why, (by.get(h.why) ?? 0) + 1); if (max && l.length > (max[q] ?? 0)) bad = 1;
  console.log(`=== ${name}: ${l.length}   ${[...by].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  for (const h of process.argv.includes('--all') ? l : l.slice(0, 16)) console.log(`${h.place.padEnd(16)} ${h.x.toFixed(1)}, ${h.z.toFixed(1)}  ${h.why}: ${h.info}`);
});
process.exit(bad);
