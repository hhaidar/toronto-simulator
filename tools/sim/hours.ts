/**
 * Who is out when: hour by hour, on a working day and at the weekend, in eight kinds of places: how many people, what they are out for and what they wear. Then it looks for what makes no
 * sense: suits in the small hours, evening clothes in the morning, children at night, sports clothes in a bar, offices full on a Sunday. No page and no graphics needed.
 *   bun tools/sim/hours.ts [--place bars,offices] [--day 188,192] [--hour 2,9,21] [--temp 22] [--rows] [--out file]     (exit code 1 if something makes no sense)
 * Days: 188 is a Tuesday, 191 a Friday, 192 a Saturday, 193 a Sunday in July; 20 a Tuesday in January.
 */
import { DAYS, weekdayOf } from '../../src/shared/calendar.ts';
import type { PeopleManifest } from '../../src/world/people-assets.ts';
import { KIND, KINDS, kindOf, weightOf } from '../../src/world/wardrobe.ts';
import { CitySim } from '../../src/sim/index.ts';
import { SCENE } from '../../src/sim/fronts.ts';
import { POST } from '../../src/sim/posts.ts';
import { PFLAG, WHO } from '../../src/sim/types.ts';
import { env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, numbers = (k: string, d: number[]): number[] => arg(k)?.split(',').map(Number) ?? d;
const SPOTS: Record<string, [number, number]> = { offices: [97, -147], shopping: [350, -927], bars: [-684, -314], waterfront: [-318, 948], homes: [0, 0], station: [-93, 149], park: [-600, -930], stadium: [-720, 300] }, /** The date of a day of 2026, which has the weekday. */ dated = (day: number): number => Date.UTC(2026, 0, 1) / 864e5 + day - 1;
const S = await load(), P = ((await Bun.file(`${import.meta.dir}/../../public/assets/people/people.json`).json()) as PeopleManifest).people, kinds = P.map((p) => kindOf(p.name, p.tags)), WORDS = new Map(Object.entries(WHO).map(([k, v]) => [v as number, k.toLowerCase()]));
const racks = new Map<string, number[]>(), rack = (who: number, winter: boolean, drinks: boolean): number[] => { const key = `${who} ${winter} ${drinks}`; let w = racks.get(key); if (!w) { w = P.map((p) => weightOf(p, who, winter, drinks)); const sum = w.reduce((a, v) => a + v, 0) || 1; w = w.map((v) => v / sum); racks.set(key, w); } return w; };
const sim = new CitySim(S.streets, { seed: 11, maxVehicles: 520, maxPeds: 640, solid: S.solid, made: S.made }), F = sim.folk, W = F.w, C = sim.ctx;
{ // homes: where the most people live
  let best = 0; for (let a = -1500; a <= 1000; a += 60) for (let b = -1200; b <= 900; b += 60) { let v = 0; for (let e = 0; e < W.pull.length; e++) if (W.pull[e] === 3 && W.dens[e]! > 0) { const x = (W.X[W.A[e]!]! + W.X[W.B[e]!]!) / 2, z = (W.Z[W.A[e]!]! + W.Z[W.B[e]!]!) / 2; if (Math.hypot(x - a, z - b) < 110) v += W.dens[e]! * W.len[e]!; } if (v > best) { best = v; SPOTS.homes = [a, b]; } }
}
/** The woman in a hijab, the man in a kurta with a cap. */ const FAITH = P.flatMap((p, k) => (p.tags.includes('hijab') || p.name === 'Male_Adult_15' ? [k] : []));
interface Row { n: number; who: Map<string, number>; kind: Map<string, number>; /** sports clothes among those who are out for the evening */ sporty: number; evening: number; /** dark suits at the door of a club, where they belong */ door: number; /** at a bar or on the way to one, tipsy or smoking, and how many of them are dressed by their faith */ bar: number; faith: number; /** people expected per figure */ faces: Float64Array }
const add = (m: Map<string, number>, k: string, v = 1): void => void m.set(k, (m.get(k) ?? 0) + v), share = (r: Row, m: Map<string, number>, ...k: string[]): number => (r.n ? k.reduce((a, q) => a + (m.get(q) ?? 0), 0) / r.n : 0), say = (r: Row, m: Map<string, number>): string => [...m].filter(([, v]) => v / r.n > 0.015).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((100 * v) / r.n)}`).join(', ');
/** The share of the figure one meets most often. */ const most = (r: Row): [string, number] => { let b = 0; r.faces.forEach((v, k) => { if (v > r.faces[b]!) b = k; }); return [P[b]!.id, r.faces[b]! / Math.max(1, r.n)]; };
function count(place: string, hour: number, day: number, temp: number): Row {
  const [x, z] = SPOTS[place]!, winter = temp < 6, r: Row = { n: 0, who: new Map(), kind: new Map(), sporty: 0, evening: 0, door: 0, bar: 0, faith: 0, faces: new Float64Array(P.length) };
  for (let turn = 0; turn < 2; turn++) {
    C.begin(0, { x, y: 1.7, z, yaw: 0 }, env(hour, { day, date: dated(day), temperature: temp })); C.clock = 5000 + turn * 1900 + hour * 60; F.fill(); F.write(sim.peds);
    for (let i = 0; i < F.n; i++) { // what they wear as it is to be expected, not as the dice fall
      if (Math.hypot(F.x[i]! - x, F.z[i]! - z) > 130) continue; const who = F.who[i]!, drinks = (sim.peds.flags[i]! & PFLAG.Drinks) !== 0, w = rack(who, winter, drinks), post = F.post[i]! >= 0 ? F.posts.kind[F.post[i]!]! : -1, out = who === WHO.Night || who === WHO.Dinner || who === WHO.Date || who === WHO.DateHer || post === POST.Spill, scene = post >= 0 ? F.posts.scene[F.post[i]!]! : 0;
      if ((scene > 0 && scene <= SCENE.Cocktail) || who === WHO.Night || drinks) { r.bar++; r.faith += FAITH.reduce((a, k) => a + w[k]!, 0); }
      r.n++; add(r.who, WORDS.get(who) ?? String(who)); w.forEach((v, k) => { if (!v) return; if (who === WHO.Door) r.door += v * +(kinds[k] === KIND.Suit); add(r.kind, KINDS[kinds[k]!]!, v); r.faces[k] = r.faces[k]! + v; if (out && (kinds[k] === KIND.Sport || (kinds[k] === KIND.Hood && !(winter && P[k]!.tags.includes('winter'))))) r.sporty += v; }); if (out) r.evening++;
    }
  } return r;
}
const places = arg('--place')?.split(',') ?? Object.keys(SPOTS), days = numbers('--day', [188, 192]), hours = numbers('--hour', Array.from({ length: 24 }, (_, h) => h)), temp = Number(arg('--temp') ?? 22), wrong: string[] = [], faults = new Map<string, number>(), text: string[] = [], rows = process.argv.includes('--rows'); let worst: [number, string] = [0, ''], sum = 0, lines = 0, bars = 0, evening = 0, devout = 0;
for (const place of places) for (const day of days) {
  const w = weekdayOf(dated(day)), name = DAYS[w]!, off = w === 0 || w === 6, big = w === 5 || w === 6; text.push(`\n${place.toUpperCase()}, ${name}, ${temp} degrees (people within 130 m; shares in %)`);
  for (const h of hours) {
    const r = count(place, h + 0.5, day, temp), at = `${place}, ${name} ${h}:30`, no = (bad: boolean, what: string): void => { if (bad) { wrong.push(`${at}: ${what}`); add(faults, what.replace(/ ?[\d.]+ %/, '')); } }, pct = (v: number): string => `${(v * 100).toFixed(1)} %`, night = h < 5, [face, part] = most(r), seen = r.n > 24;
    text.push(`${String(h).padStart(2)}:30 ${String(Math.round(r.n / 2)).padStart(4)} people | ${say(r, r.who)} | ${say(r, r.kind)} | most seen ${face} ${Math.round(100 * part)}`); if (seen) { sum += part; lines++; if (part > worst[0]) worst = [part, `${face}, ${at}`]; }
    const suit = share(r, r.kind, 'suit') - r.door / Math.max(1, r.n), gown = share(r, r.kind, 'evening'), child = share(r, r.kind, 'child'), office = share(r, r.who, 'office', 'commuter');
    no(r.faith > 0, 'dressed by their faith in a bar'); bars += r.bar; if (h > 17 || h < 2) { evening += r.n; devout += FAITH.reduce((a, k) => a + r.faces[k]!, 0); }
    no(night && h > 0 && suit > 0.05, `suits ${pct(suit)}`); no(h > 4 && h < 17 && gown > 0.005, `evening clothes ${pct(gown)}`); no((h > 20 || h < 6) && child > 0, `children ${pct(child)}`); no(r.evening > 5 && r.sporty / r.evening > 0.001, `sports clothes in bars and at dinner ${pct(r.sporty / Math.max(1, r.evening))}`);
    no(seen && (h === 3 || h === 4) && share(r, r.who, 'shift', 'late', 'night', 'date', 'dateher', 'couple', 'coupleher', 'runner', 'dog') < 0.9, 'others than night workers, people going home and the first runners'); no(off && office > 0.2, `at work or on the way there ${pct(office)}`); no(place === 'offices' && off && h === 8 && r.n > 300, `as full as on a working day`); no(place === 'offices' && !off && h === 8 && office < 0.6, `only ${pct(office)} on the way to work`);
    no(place === 'offices' && !off && h === 12 && share(r, r.who, 'office') < 0.4, 'hardly anybody at lunch'); no(place === 'shopping' && h === 15 && share(r, r.who, 'shopper') < 0.3, 'hardly anybody shopping'); no(place === 'bars' && temp > 14 && (h === 23 || h === 0) && gown + share(r, r.kind, 'smart') < (big ? 0.4 : 0.3), `only ${pct(gown + share(r, r.kind, 'smart'))} dressed for the evening`);
  }
}
text.push(wrong.length ? `\nMAKES NO SENSE (${wrong.length}):\n${wrong.join('\n')}` : '\nall of it makes sense', `the figure one meets most often: ${((100 * sum) / Math.max(1, lines)).toFixed(1)} % of the people on average, at most ${(100 * worst[0]).toFixed(1)} % (${worst[1]})`, `${bars} people at bars or on the way there, tipsy or smoking; dressed by their faith elsewhere from 18:00 to 2:00: ${((100 * devout) / Math.max(1, evening)).toFixed(1)} %`);
const out = arg('--out'); if (out) await Bun.write(out, `${text.join('\n').trim()}\n`);
if (rows) console.log(text.join('\n').trim()); else console.log(`${places.length * days.length * hours.length} rows, ${wrong.length} faults${wrong.length ? `: ${[...faults].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('; ')}\n  such as ${wrong.filter((_, k) => k % Math.ceil(wrong.length / 6) === 0).join('\n  ')}` : ', all of it makes sense'}\n${text.slice(-2).join('\n')}`); process.exit(wrong.length ? 1 : 0);
