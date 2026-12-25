/**
 * Do three or four who are out together stay together? Follows every such group in eight parts of the city for some minutes and measures, twice a second: how far everybody is from the next one of
 * them, how often somebody is lost, whether they get stuck, stand in a wall, are in the road at a red hand, or stand inside each other or somebody else; what they stop for; what kind they are and
 * which share of all who are out together or alone they make. Works on older versions as well (there: three who happen to walk side by side).
 *   bun tools/sim/groups.ts [seconds = 300] [--hour 12.5,18.3] [--only harbour,dundas] [--date days since 1970] [--rain 0.6] [--temp 20] [--all] [--let: they may vanish out of sight, as in the game] [--max lost,stuck,wall,red]
 */
import { CitySim } from '../../src/sim/index.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, T = Number(process.argv.slice(2).find((q) => /^\d+$/.test(q)) ?? 300), only = arg('--only')?.split(','), hours = arg('--hour')?.split(',').map(Number) ?? [12.5, 18.3], max = arg('--max')?.split(',').map(Number), S = await load();
const more = { rain: Number(arg('--rain') ?? 0), temperature: Number(arg('--temp') ?? 20), ...(arg('--date') ? { date: Number(arg('--date')) } : {}) };
const NAMES = (await import('../../src/sim/party.ts').catch(() => null)) as { CREW_NAMES: string[]; HALT_NAMES: string[] } | null;
interface Group { ids: number[]; since: number; kind: number; place: string; still: Map<number, [number, number, number]>; told: number; far: number; last?: string }
interface Case { what: string; place: string; x: number; z: number; info: string }
const cases: Case[] = [], count: Record<string, number> = {}, add = (k: string, n = 1): void => { count[k] = (count[k] ?? 0) + n; }, near: number[] = [], span: number[] = [], kinds: Record<string, number> = {}, halts: Record<string, number> = {}, share: Record<string, [number, number, number]> = {}; let groups = 0, secs = 0, ms = 0, steps = 0;
const D = { X: 0, Z: 0 };
for (const [at, [place, [x, z]]] of Object.entries(AREAS).entries()) {
  if (only && !only.includes(place)) continue; const hour = hours[at % hours.length]!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sim = new CitySim(S.streets, { seed: 19 + at, maxVehicles: 520, maxPeds: 620, solid: S.solid, made: S.made }) as any, K = sim.folk, w = K.w, P = K.party, M = K.gm.length / K.gn.length, cam = { x, y: 1.7, z, yaw: 0 }, e = env(hour, more), all = new Map<number, Group>(), idx = new Map<number, number>(); sim.stairs(S.stairs);
  if (P) { const u = P.update.bind(P), v = P.write.bind(P), away = P.dismiss.bind(P); if (!process.argv.includes('--let')) P.dismiss = (i: number): void => { if (Math.hypot(K.x[i] - x, K.z[i] - z) > 205) away(i); }; /* (out of sight they come and go all the time; here they stay until they are out of reach) */ P.update = (dt: number): void => { const t = performance.now(); u(dt); ms += performance.now() - t; steps++; }; P.write = (o: unknown, m: number): void => { const t = performance.now(); v(o, m); ms += performance.now() - t; }; }
  const kindOf = (g: number): number => (P ? P.kind[g] : K.gn[g] >= 3 && !(K.trait[K.gm[g * M]] & 80) ? 1 : 0), say = (what: string, i: number, info: string): void => { add(what); cases.push({ what, place: `${place} ${hour}`, x: K.x[i], z: K.z[i], info }); }, sum = (share[place] = [0, 0, 0]);
  for (let f = 0; f < T * 30; f++) {
    sim.update(1 / 30, cam, e); if (f % 15) continue; const now = f / 30; idx.clear(); for (let i = 0; i < K.n; i++) idx.set(K.id[i], i);
    if (f % 300 === 0) { let one = 0, two = 0, crew = 0; for (let i = 0; i < K.n; i++) { if (K.st[i] === 4 || (K.st[i] === 7 && !(P && P.on(i)))) continue; if (K.grp[i] < 0) one++; else if (!K.gk[i]) { if (kindOf(K.grp[i])) crew++; else two++; } } sum[0] += one; sum[1] += two; sum[2] += crew; }
    for (let g = 0; g < K.gn.length; g++) {
      const kind = K.gn[g] ? kindOf(g) : 0; let G = all.get(g); if (!kind) { if (G) { all.delete(g); fate(G, g); } continue; }
      const n = K.gn[g], ids = Array.from({ length: n }, (_, k) => K.id[K.gm[g * M + k]] as number); if (G && !ids.some((q) => G!.ids.includes(q))) { all.delete(g); fate(G, g); G = undefined; }
      if (!G) { all.set(g, (G = { ids, since: now, kind, place, still: new Map(), told: 0, far: 0 })); if (n >= 3) { groups++; const k = NAMES ? NAMES.CREW_NAMES[kind]! : 'three'; kinds[k] = (kinds[k] ?? 0) + 1; add(`of ${n}`); } }
      if (ids.length < G.ids.length) { fate(G, g); G.ids = ids; } secs += 0.5; const stands = P ? P.stage[g] : 0, what = P ? P.what[g] : 0; if (stands && !(G.told & 64)) { G.told |= 64; const k = NAMES!.HALT_NAMES[what]!; halts[k] = (halts[k] ?? 0) + 1; } else if (!stands) G.told &= ~64;
      G.last = Array.from({ length: n }, (_, k) => { const i = K.gm[g * M + k]; return `st ${K.st[i]} act ${K.act[i]} pass ${K.pass[i]} ${Math.hypot(K.x[i] - x, K.z[i] - z).toFixed(0)} m away`; }).join(' | '); let wide = 0; for (let k = 0; k < n; k++) {
        const i = K.gm[g * M + k]; let d = 1e9; for (let q = 0; q < n; q++) { if (q === k) continue; const j = K.gm[g * M + q], l = K.apart(i, j); d = Math.min(d, l); wide = Math.max(wide, l); if (q > k && l < 0.36) { add('inside each other, s', 0.5); if (!(G.told & 1)) { G.told |= 1; say('inside each other', i, `${l.toFixed(2)} m, stage ${stands} ${what} speeds ${K.speed[i].toFixed(1)} ${K.speed[j].toFixed(1)}`); } } }
        near.push(d); D.X = K.x[i]; D.Z = K.z[i]; const E = K.e[i], cr = w.cross[E] >= 0, r = K.r[i], s = ((D.X - w.X[r ? w.B[E] : w.A[E]]) * w.ux[E] + (D.Z - w.Z[r ? w.B[E] : w.A[E]]) * w.uz[E]) * (r ? -1 : 1), info = (): string => `#${K.id[i]} ${NAMES ? NAMES.CREW_NAMES[kind] : ''} place ${k}/${n} st ${K.st[i]} path ${E}${cr ? ' crossing' : ''} s ${s.toFixed(1)}/${w.len[E].toFixed(1)} next ${K.nx[i]} v ${K.speed[i].toFixed(1)}/${K.speedT[i].toFixed(1)} stuck ${K.stuck[i].toFixed(1)} to the next ${d.toFixed(1)} stage ${stands} ${what}`;
        if (K.pass[i] & 4) continue; // (through a door)
        for (let j = 0; j < K.n; j++) if (K.grp[j] !== g && Math.abs(K.x[j] - D.X) < 0.3 && Math.abs(K.z[j] - D.Z) < 0.3 && K.apart(i, j) < 0.3) { add('inside a stranger, s', 0.5); break; }
        if (w.noGo.at(D.X, D.Z)) { add('in a wall, s', 0.5); if (!(G.told & 2)) { G.told |= 2; say('in a wall', i, info()); } }
        const end = w.crossEnd[E]; if (cr && K.st[i] === 0 && s > w.k0[E] + 0.3 && s < w.len[E] - (w.len[E] - w.k1[E]) - 0.3) { add('on crossings, s', 0.5); if (end >= 0 && K.sig.walk(end) === 0) { add('red hand, s', 0.5); if (K.sig.pedTime(end) <= 0) { add('red and the others drive, s', 0.5); if (!(G.told & 4)) { G.told |= 4; say('in the road at red', i, info()); } } } } else if (!cr && w.net.road.at(D.X, D.Z) && !w.lane[E]) add('on asphalt beside a crossing, s', 0.5);
        const o = G.still.get(K.id[i]); if (!o || K.st[i] !== 0 || Math.hypot(o[0] - D.X, o[1] - D.Z) > 0.8) G.still.set(K.id[i], [D.X, D.Z, now]); else if (now - o[2] > 20) { if (!(G.told & 8)) { G.told |= 8; say('stuck', i, info()); } }
      }
      span.push(wide); if (wide > 6) { add('more than 6 m apart, s', 0.5); if (wide > 12 && !(G.told & 16)) { G.told |= 16; let a = K.gm[g * M]; for (let k = 1; k < n; k++) { const i = K.gm[g * M + k]; if (K.gk[i] >= 0 && K.apart(i, K.gm[g * M]) > 6) a = i; } say('more than 12 m apart', a, Array.from({ length: n }, (_, k) => { const i = K.gm[g * M + k]; return `st ${K.st[i]} e ${K.e[i]}${w.cross[K.e[i]] >= 0 ? 'x' : ''} v ${K.speed[i].toFixed(1)}/${K.speedT[i].toFixed(1)} stuck ${K.stuck[i].toFixed(0)} (${(K.x[i] - x).toFixed(0)},${(K.z[i] - z).toFixed(0)})`; }).join(' | ')); } }
    }
  }
  function fate(G: Group, g: number): void { // somebody of them is not in the group any more
    const gone = G.ids.filter((q) => { const i = idx.get(q); return i !== undefined && K.grp[i] !== g; }), here = G.ids.filter((q) => idx.has(q)); if (G.ids.length < 3 && !P) return; if (!here.length) { add('vanished together'); return; } if (here.length < G.ids.length) { add('vanished one by one'); const i = idx.get(here[0]!)!; cases.push({ what: 'vanished alone', place: `${place} ${hour}`, x: K.x[i], z: K.z[i], info: `${G.ids.length} -> ${here.length}, ${G.last}` }); } if (!gone.length) return;
    if (P && P.age[g] < -100) { add('said goodbye'); return; } add('split'); const i = idx.get(gone[0]!)!; cases.push({ what: 'split', place: `${place} ${hour}`, x: K.x[i], z: K.z[i], info: `${G.ids.length} -> ${G.ids.length - gone.length} st ${K.st[i]} e ${K.e[i]}${w.cross[K.e[i]] >= 0 ? ' crossing' : ''}` });
  }
  if (P) for (const k of ['formed', 'byes', 'lost', 'turned'] as const) add(`(${k})`, P.stats[k]);
}
const q = (a: number[], p: number): string => { a.sort((u, v) => u - v); return (a[Math.floor((a.length - 1) * p)] ?? 0).toFixed(2); };
console.log(`${groups} groups of three or four, followed for ${(secs / 3600).toFixed(1)} hours; ${ms ? `${(ms / steps).toFixed(3)} ms a step` : ''}`); console.log(`to the next one of them: middle ${q(near, 0.5)} m, 90 % ${q(near, 0.9)}, 99 % ${q(near, 0.99)}, most ${q(near, 1)}; from end to end: middle ${q(span, 0.5)}, 90 % ${q(span, 0.9)}, 99 % ${q(span, 0.99)}`);
console.log('kinds:', Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')); console.log('stops:', Object.entries(halts).map(([k, n]) => `${k} ${n}`).join(', '));
console.log('one group among so many parties:', Object.entries(share).map(([k, [a, b, c]]) => `${k} ${c ? ((a + b + c) / c).toFixed(0) : '-'}`).join(', ')); console.log(Object.entries(count).map(([k, n]) => `  ${k}: ${Math.round(n * 10) / 10}`).join('\n'));
const seen: Record<string, number> = {}; for (const c of cases) { seen[c.what] = (seen[c.what] ?? 0) + 1; if (!process.argv.includes('--all') && seen[c.what]! > 7) continue; console.log(`${c.what} | ${c.place} ${c.x.toFixed(1)}, ${c.z.toFixed(1)} | ${c.info}`); }
process.exit(max && [(count.split ?? 0), count.stuck ?? 0, count['in a wall'] ?? 0, count['in the road at red'] ?? 0].some((n, k) => n > (max[k] ?? 0)) ? 1 : 0);
