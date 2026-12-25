/**
 * Makes rules.json: which rules for traffic and parking the City has written down for the streets of the map. Not part of the usual chain, only
 * run when the lists are newer:
 *
 *   bun tools/data/rules-make.ts <by-law schedules, one JSON record per line> <red light cameras.csv> [--show]
 *
 * Source: City of Toronto, "Traffic and Parking By-law Schedules" (chapter 950) and "Red Light Cameras", Open Government Licence – Toronto.
 */
import { join } from 'node:path';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { toWorld, WORLD } from '../../src/shared/geo-ref.ts';
import { clean, RuleMap, type CurbKind, type RulesFile } from './rules.ts';
import { baked } from '../lib/where.ts';

const [list, cams] = process.argv.slice(2).filter((a) => !a.startsWith('--')) as [string, string], show = process.argv.includes('--show');
const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile, map = new RuleMap(streets), out: RulesFile = { source: 'City of Toronto, Traffic and Parking By-law Schedules (Municipal Code chapter 950) and Red Light Cameras. Contains information licensed under the Open Government Licence – Toronto.', curb: [], turns: [], stops: [], speed: [], safety: [], humps: [], snow: [], trucks: [], cameras: [] };
const lost = new Map<string, number>(), lose = (k: string, s: string): void => { lost.set(k, (lost.get(k) ?? 0) + 1); if (show && (lost.get(k) ?? 0) <= 12) console.log('  –', k, s); };

/** Name without the mark of the former city; null for streets of the same name in other parts of Toronto. */
const street = (s: string): string | null => { const t = s.replace(/\((?:TO|T\.O\.|Toronto)\)/gi, '').trim(); return /\((?:YK|NY|ET|SC|EY|York|North York)\)/i.test(t) ? null : clean(t); };
const D = (w: string): string => w[0]!.toUpperCase();
/** One place in the short form of rules.ts. */
function place(s: string, own: string): string | null {
  let t = s.trim().replace(/^between /i, '').replace(/^a point (opposite|approximately) /i, (m) => (/opp/i.test(m) ? '' : 'a point ')).replace(/\bmeters?\b|\bmetre\b|\bm\b/gi, 'metres').replace(/,$/, '');
  let m = /^(?:a )?point,? ([\d.]+) metres (?:further )?(north|south|east|west)(?:erly)?(?: thereof| of that point)?$/i.exec(t); if (m) return `+${m[1]}${D(m[2]!)}`;
  m = /^(?:a )?point,? ([\d.]+) metres (north|south|east|west)(?:erly)? of (?:the )?(.+)$/i.exec(t); let lead = ''; if (m) { lead = `${m[1]}${D(m[2]!)} `; t = m[3]!; }
  m = /^(?:the )?(?:public )?lane(?:way)? first (north|south|east|west) of (.+)$/i.exec(t) ?? /^(?:the )?first (?:public )?lane(?:way)? (north|south|east|west) of (.+)$/i.exec(t); if (m && !lead) { lead = `35${D(m[1]!)} `; t = m[2]!; } // lanes lie behind one row of houses
  t = t.replace(/^the /i, '').replace(/^projection of (?:the )?/i, '').replace(/^(?:projected )?(?:north|south|east|west)(?:erly)? (?:curb|street|lot|property)? ?(?:line|limit|side|curb|branch|leg|curb line) of (?:the )?/i, ''); m = /^(north|south|east|west)(?:erly)? (?:end|limit|terminus|dead end) of (.+)$/i.exec(t); if (m) { const n = street(m[2]!); return n === clean(own) ? `${lead}${D(m[1]!)} end` : n && map.has(n) ? lead + n : null; }
  m = /^(.+?) \((north|south|east|west)(?:erly)? (?:intersection|branch|leg|end)\)$/i.exec(t); let tail = ''; if (m) { t = m[1]!; tail = `#${D(m[2]!)}`; } if (t.includes('/')) { const l = t.split('/').map((q) => q.trim()), q = l.find((o) => map.has(o)) ?? l[0]!; t = /^(East|West)$/.test(l.at(-1)!) && !map.has(q) ? q : q; } const n = street(t); if (!n || !/^[A-Z][\w'’.\- ]+$/.test(n) || /^(Lane|Laneway|First|Point|A )/.test(n) || n.split(' ').length > 6) return null; return `${lead}${n}${tail}`;
}
/** "X and Y" at the "and" where both sides make sense. */
function pair(s: string, own: string): [string, string] | null { const t = s.replace(/^between /i, '').replace(/\s+/g, ' '); for (let i = t.indexOf(' and '); i > 0; i = t.indexOf(' and ', i + 1)) { const a = place(t.slice(0, i), own), b = place(t.slice(i + 5), own); if (a && b) return [a, b]; } const i = t.indexOf(' to '); if (i > 0) { const a = place(t.slice(0, i), own), b = place(t.slice(i + 4), own); if (a && b) return [a, b]; } return null; }
const sides = (s: string, own: string): string => { const l = [...new Set([...s.matchAll(/north|south|east|west/gi)].map((m) => D(m[0])))].join(''); return l || (/both|all/i.test(s) ? (map.axisOf(own) === 'x' ? 'NS' : 'EW') : ''); };

// ---- hours as they stand on a sign -------------------------------------------------------------------------------------------------------------
const DAY = { mon: 'MON', tue: 'TUE', wed: 'WED', thu: 'THU', fri: 'FRI', sat: 'SAT', sun: 'SUN' } as const, day = (s: string): string => DAY[s.slice(0, 3).toLowerCase() as keyof typeof DAY] ?? '';
function clock(h: string, m: string, ap: string): [string, string] { if (/noon/i.test(ap)) return ['12', 'NOON']; if (/mid/i.test(ap)) return ['12', 'AM']; return [m === '00' || !m ? String(Number(h)) : `${Number(h)}:${m}`, `${ap[0]!.toUpperCase()}M`]; }
/** Lines for the plate, '' = always. */
export function hours(raw: string): string | null {
  const s = raw.replace(/\([^)]*\)/g, ' ').replace(/,?\s*except (?:on )?public holidays|,?\s*inclusive|of one day|(?:of|on) the next(?: following)? day|public holidays excepted|daily/gi, ' ').replace(/midnight/gi, 'midnight').replace(/\s+/g, ' ').trim(), lines: string[] = [];
  for (const g of s.split(/;|(?<=(?:Fri|Sat|Sun)\.?),? (?:and )?(?=\d{1,2}:\d\d)/)) {
    const times = [...g.matchAll(/(\d{1,2}):?(\d\d)? ?(a\.? ?m\.?|p\.? ?m\.?|noon|midnight)\s*(?:to|and|-|–)\s*(\d{1,2}):?(\d\d)? ?(a\.? ?m\.?|p\.? ?m\.?|noon|midnight)/gi)].map((m) => { const [a, x] = clock(m[1]!, m[2] ?? '00', m[3]!), [b, y] = clock(m[4]!, m[5] ?? '00', m[6]!), later = (p: string, q: string): boolean => (Number(p.split(':')[0]) % 12) * 60 + Number(p.split(':')[1] ?? 0) >= (Number(q.split(':')[0]) % 12) * 60 + Number(q.split(':')[1] ?? 0); if (x === 'PM' && y === 'PM' && later(a, b)) return `${a} AM – ${b} PM`; /* a slip of the pen in the list */ return x === y && x !== 'NOON' ? `${a} – ${b} ${y}` : `${a} ${x} – ${b} ${y}`; });
    const span = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.? ?(?:to|-|–) ?(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i.exec(g), rest = g.replace(span?.[0] ?? '\u0000', ''), single = [...new Set([...rest.matchAll(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b/gi)].map((m) => day(m[0])))], days = span ? `${day(span[1]!)} – ${day(span[2]!)}` : single.join(' & ');
    const month = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})[a-z]*,? ?(?:to|-|–) ?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})/i.exec(g), half = /from the (\d+)(?:st|th|nd|rd) day.*?to the (last|\d+)/i.exec(g);
    if (/anytime|at all times|24 hours/i.test(g) && !days && !month && !half && !times.length) return lines.length ? lines.slice(0, 5).join(';') : ''; if (!times.length && !days && !month && !half) { if (g.trim()) return null; continue; }
    lines.push(...times.slice(0, 2)); if (half) lines.push(half[2] === 'last' ? `${half[1]}TH – LAST DAY` : `1ST – ${half[2]}TH DAY`); if (days) lines.push(times.length ? days : `ANYTIME ${days}`); if (month) lines.push(`${month[1]!.toUpperCase()} ${month[2]} – ${month[3]!.toUpperCase()} ${month[4]}`);
  }
  return lines.slice(0, 5).join(';');
}
/** Who need not care, as on the tabs. */
function free(raw: string): string | undefined {
  const t = raw.toLowerCase(); if (!/except/.test(t.replace(/except public holidays/g, ''))) return undefined; const ttc = /t\.?t\.?c|streetcar/.test(t), bike = /bicycle/.test(t), taxi = /taxi.*10:00 ?p/.test(t), bus = /buses|bus /.test(t);
  if (ttc && bike && taxi) return 'TTC & BICYCLES;TAXIS 10 PM – 5 AM;EXCEPTED'; if (ttc && bike) return 'TTC & BICYCLES;EXCEPTED'; if (ttc) return 'TTC VEHICLES;EXCEPTED'; if (bike) return 'BICYCLES;EXCEPTED'; if (/taxi/.test(t)) return 'TAXIS;EXCEPTED'; return bus ? 'BUSES;EXCEPTED' : undefined;
}
const stay = (s: string | undefined): string | undefined => { const m = /([\d.]+) ?(hour|hr|min)/i.exec(s ?? ''); return m ? `${m[1]} ${/min/i.test(m[2]!) ? 'MIN' : 'HR'}` : undefined; };
const heads = (s: string): string => { const l = new Set([...s.matchAll(/(north|south|east|west)bound/gi)].map((m) => D(m[0]))); return /all dir|both/i.test(s) ? 'NSEW' : [...'NSEW'].filter((d) => l.has(d)).join(''); };
/** "Dundas Street East/Dundas Street West and Yonge Street" → the streets that our net knows. */
function meet(s: string): string[] | null { if (/between|driveway|laneway|\blane\b|metres|private|access/i.test(s)) return null; const l = s.split(/ and |\/| at /).map((t) => street(t.replace(/\((?:north|south|east|west)[^)]*\)/gi, '')) ?? ''); const known = [...new Set(l.filter((n) => map.has(n)))]; return new Set(known.map((n) => n.replace(/ (East|West)$/, ''))).size > 1 ? known : null; }

// ---- the schedules -------------------------------------------------------------------------------------------------------------------------------
const CURB: Record<string, CurbKind> = { '13': 'nopark', '14': 'nostop', '16': 'nostand', '15': 'park', '05': 'taxi', '06': 'load', '07': 'pickup', '09': 'deliver', '10': 'coach', '37': 'schoolbus', '43': 'share', '44': 'charge' };
let rest = '', n = 0; const dec = new TextDecoder(), seen = new Set<string>(), once = (k: string, ...v: unknown[]): boolean => { const q = `${k}|${JSON.stringify(v)}`; if (seen.has(q)) return false; seen.add(q); return true; };
function take(r: { displayName?: string; latestRegulationActionByStatus?: string; byLawDetailFields?: Record<string, string> }): void {
  if (r.latestRegulationActionByStatus === 'Repealed') return; const sch = /Schedule (\w+)/.exec(r.displayName ?? '')?.[1] ?? '', f: Record<string, string> = {}; for (const [k, v] of Object.entries(r.byLawDetailFields ?? {})) f[k.replace(/^\d+[AB]?_/, '')] = String(v);
  const get = (re: RegExp): string => Object.entries(f).find(([k]) => re.test(k))?.[1] ?? '', name = street(get(/^Highway$/)), own = name && map.has(name) ? name : null, where = get(/^(Between|Location)/), time = get(/Time|Hours/);
  if (CURB[sch]) {
    if (!own) return; const p = pair(where, own); if (!p) return lose(`${sch} place`, `${own}: ${where}`); const s = sides(get(/Side/), own); if (!s) return lose(`${sch} side`, get(/Side/)); if (!map.zones(own, s, ...p).length) return; const h = hours(time); if (h === null) return lose(`${sch} hours`, time); if (/JUN \d+ – JUL \d+/.test(h)) return; /* football in the summer of 2026 */
    const most = sch === '05' ? get(/Number_of_Tax/).replace(/\D/g, '') : stay(get(/Maximum/)); if (once('c', CURB[sch], own, s, p, h, most)) out.curb.push([CURB[sch]!, own, s, ...p, h, ...(most ? [most] : [])] as RulesFile['curb'][number]);
  } else if (sch === '23') {
    const at = meet(get(/Intersection/)), t = get(/Turns/); if (!at || !map.nodes(at).length) return; const way = (/left/i.test(t) ? 'L' : '') + (/right/i.test(t) ? 'R' : '') + (/through|straight/i.test(t) ? 'T' : '') + (/u-turn/i.test(t) ? 'U' : ''), dir = heads(get(/Direction/)), red = /signal.*red|red signal/i.test(time), h = red ? 'RED' : hours(time); if (!way || !dir || h === null) return lose('23', JSON.stringify(f)); const x = free(time); if (once('t', at, dir, way, h, x)) out.turns.push([at, dir, way, h, ...(x ? [x] : [])] as RulesFile['turns'][number]);
  } else if (sch === '24') { // whoever comes out of the first street has to turn into the second: straight on is forbidden
    const from = get(/from_which/), no = get(/Not_To/), onto = get(/Being_Entered/), at = meet(`${from.replace(/,.*$/, '').replace(/\([^)]*\)/g, '')} and ${onto}`); if (!at || !map.nodes(at).length) return; const side = /\b(north|south|east|west) of/i.exec(from)?.[1], own1 = street(from.replace(/,.*$/, '').replace(/\([^)]*\)/g, '').trim())!; if (!map.has(own1)) return; const dir = side ? { N: 'S', S: 'N', E: 'W', W: 'E' }[D(side)]! : map.axisOf(own1) === 'x' ? 'EW' : 'NS', h = hours(/,? from (\d.*)$/i.exec(no)?.[1] ?? ''); if (h === null) return lose('24', no); const x = free(no); if (once('t', at, dir, 'T', h, x)) out.turns.push([at, dir, 'T', h, ...(x ? [x] : [])] as RulesFile['turns'][number]);
  } else if (sch === '27') {
    const at = meet(get(/Intersection/)), who = get(/Stop_Street/), w = street(who.replace(/\([^)]*bound[^)]*\)/gi, '').trim()); if (!at || !w || !map.has(w) || !map.nodes(at).length) return; const dir = heads(who); if (once('s', at, w, dir)) out.stops.push([at, w, ...(dir ? [dir] : [])] as RulesFile['stops'][number]);
  } else if (own && ['35', '33', '40', '17A', '30'].includes(sch)) {
    const p = pair(where, own); if (!p) return lose(`${sch} place`, `${own}: ${where}`); if (!map.stretch(own, ...p)) return; const k = { '35': 'speed', '33': 'safety', '40': 'humps', '17A': 'snow', '30': 'trucks' }[sch] as 'speed' | 'safety' | 'humps' | 'snow' | 'trucks'; if (k === 'speed') { const v = Number(get(/Speed/)); if (v && once(k, own, p, v)) out.speed.push([own, ...p, v]); } else if (k === 'trucks') { const h = hours(time); if (h !== null && once(k, own, p, h)) out.trucks.push([own, ...p, h]); } else if (once(k, own, [...p].sort())) out[k].push([own, ...p]);
  }
}
for await (const chunk of Bun.file(list).stream()) { rest += dec.decode(chunk, { stream: true }); const lines = rest.split('\n'); rest = lines.pop()!; for (const l of lines) if (l) { n++; take(JSON.parse(l)); } } if (rest.trim()) take(JSON.parse(rest));
for (const l of (await Bun.file(cams).text()).split('\n').slice(1)) { const m = /\[\[(-?[\d.]+), ?(-?[\d.]+)\]/.exec(l); if (!m) continue; const [x, z] = toWorld(Number(m[2]), Number(m[1])); if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) continue; const c = l.split(','); out.cameras.push([Math.round(x), Math.round(z), `${c[2]} & ${c[3]}`]); }

{ // one sign for each approach and turn: what holds always comes before what holds at times, more hours before fewer
  const most = (h: string): number => (h === '' ? 99 : h === 'RED' ? 50 : h.split(';').filter((l) => / – /.test(l) && /[AP]M/.test(l)).length * 10 + h.length / 100), best = new Map<string, RulesFile['turns'][number]>();
  for (const [at, dirs, ways, h, x] of out.turns) for (const d of dirs) for (const w of ways) { const k = `${[...at].sort().join('/')}|${d}|${w}`, had = best.get(k); if (!had || most(h) > most(had[3])) best.set(k, [at, d, w, h, ...(x ? [x] : [])] as RulesFile['turns'][number]); }
  const join = new Map<string, RulesFile['turns'][number]>(); for (const q of best.values()) { const k = JSON.stringify([[...q[0]].sort(), q[1], q[3], q[4]]), had = join.get(k); if (had) had[2] += q[2]; else join.set(k, q); }
  const both = new Map<string, RulesFile['turns'][number]>(); for (const q of join.values()) { const k = JSON.stringify([[...q[0]].sort(), q[2], q[3], q[4]]), had = both.get(k); if (had) had[1] = [...'NSEW'].filter((d) => had[1].includes(d) || d === q[1]).join(''); else both.set(k, q); } out.turns = [...both.values()];
}

const text = `{\n${Object.entries(out).map(([k, v]) => `"${k}": ${Array.isArray(v) ? `[\n${v.map((q) => JSON.stringify(q)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n')}\n}\n`; await Bun.write(join(import.meta.dir, 'rules.json'), text);
console.log(`${n} records; ${Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${(v as unknown[]).length}`).join(', ')}; ${Math.round(text.length / 1024)} KB; lost: ${[...lost].map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (show) { const h = new Map<string, number>(); for (const q of out.curb) h.set(`${q[0]}|${q[5]}|${q[6] ?? ''}`, (h.get(`${q[0]}|${q[5]}|${q[6] ?? ''}`) ?? 0) + 1); console.log(h.size, 'different plates'); console.log([...h].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join('\n')); }
