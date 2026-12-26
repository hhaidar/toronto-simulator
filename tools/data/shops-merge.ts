/**
 * One entry per business out of four lists that each know a part: the map knows the spot and the spelling, the City who was open at the last
 * inspection and in which unit, Overture the shops that need no licence. What a newer list contradicts is dropped.
 *   bun tools/data/shops-merge.ts      reads data/raw/businesses and the map extract, writes the two small tables that the city is baked from:
 *   shops-lists.tsv (who does business where) and shops-doors.tsv (where every house number is). Corrections by hand belong into shops-known.ts, not there.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ShopKind } from '../../src/shared/city-types.ts';
import type { ShopType } from '../../src/shared/shops.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { loadOsm, type OsmCrop } from './buildings-osm.ts';
import { OSM_PBF } from './buildings-source.ts';
import { alike, hasTrade, oneName, sameHouse, Spelling, squash } from './shops-names.ts';
import { editedOn, ensureLists, floorOf, loadLists, mapped, type Addr, type From, type Rec } from './shops-source.ts';
import { COURT, HIDDEN, tradeOf, type Trade } from './shops-trades.ts';
import { DOWNTOWN, SHEET } from '../../src/shared/sheets.ts';
import { listFor } from '../lib/where.ts';

export interface Biz {
  name: string; /** the name in Chinese, if a sign has it */ zh?: string; kind: ShopKind; type: ShopType; /** see `Trade` */ tier: 1 | 2 | 3;
  no: number; suf: string; street: string; /** 0 = at the street, null = not said */ level: number | null;
  x: number; z: number; /** x, z is the shop itself, not just its house */ exact: boolean;
  /** m map, f food inspection, c hair and body care inspection, l licence, p Overture, h by hand */ from: string; /** yyyy-mm */ seen: string; trust: number;
  /** many businesses share the address, so the address alone does not say where it is */ crowd?: boolean; /** empty shop */ vacant?: boolean;
  /** the map draws the business as the outline of its building */ house?: boolean;
}
interface Draft { recs: Rec[] }

/** The lists are from this month; "a year ago" counts from here. */
const NOW = '2026-12-22', months = (day: string): number => (day ? (Date.parse(NOW) - Date.parse(day)) / 2.63e9 : 240);
/** Lists that chains keep themselves. */
const OWN = /AllThePlaces|Uberall|DAC|RenderSEO|PinMeTo/;
const EATS = /^(cafe|restaurant|fastfood|bar|bakery|grocery)$/, FEEDS = /^(cafe|restaurant|fastfood|bar|bakery|grocery|convenience)$/;
/** Kitchens, canteens, carts and stands inside something bigger: the inspectors go there, nobody walks in from the street. */
const BACK = /\b(main|banquet|pastry|staff|production|prep|serving|commissary|satellite) (kitchen|cafeteria)|\bcafeteria\b|child ?care|day ?care|early learning|\bschool\b|- ?sn[ap]m?\b|nutrition program|\bcater(ing|ers?)\b|compass group|sodexo|aramark|dana hospitality|legends hospitality|hotel group|luggage storage|\batm( only)?\b|food court|hot ?dogs?( &[^,]*)? (stand|cart)|^\d* ?level\b|\blevel \d|^\d{3} [a-z]|plate no|hot ?dog cart|\bcart\b|\btruck\b|\bmess\b|\bchurch\b|\bhospital\b|\bshelter\b|\bwinter market\b|vending|\bsuites? level|auditorium|event space|\buniversity\b|\bcampus\b|foundation|\bbanquets?\b|\b(food|union) (bank|summer)\b|student|residence|\(pk\)|stor(e|age) room|general partnership|\bg\.?p\.?$|holdings|realty/i;

export function merge(osm: OsmCrop, edited: Record<string, string>, log: (s: string) => void = () => {}): { list: Biz[]; dropped: { biz: Biz; why: string }[]; doors: Addr[] } {
  const { recs, addrs } = loadLists(log), map = mapped(osm, edited), brands = [...map.flatMap((r) => (r.tags.brand ? [r.tags.brand] : [])), ...recs.flatMap((r) => (r.from === 'place' && r.tags.brand && OWN.test(r.tags.list ?? '') ? [r.tags.brand] : []))];
  const spell = new Spelling([...map.map((r) => r.tags['name:en'] ?? r.tags.name ?? ''), ...recs.filter((r) => r.from === 'place' && r.sure > 0.7).map((r) => r.name)], brands);
  // how many City businesses share an address: malls, towers with a food court, markets
  const crowd = new Map<string, Set<string>>(), door = (r: { no: number; street: string }) => `${r.no} ${r.street}`; for (const r of recs) if (r.from !== 'place') { const k = door(r); (crowd.get(k) ?? crowd.set(k, new Set()).get(k)!).add(squash(r.name).slice(0, 7)); }
  const crowded = (r: { no: number; street: string }) => (crowd.get(door(r))?.size ?? 0) >= 9;

  const drafts: Draft[] = [], C = 60, grid = new Map<number, Draft[]>(), key = (x: number, z: number) => Math.floor((x + 4000) / C) * 1000 + Math.floor((z + 4000) / C), byDoor = new Map<string, Draft[]>();
  const file = (d: Draft, r: Rec) => { const k = key(r.x, r.z), l = grid.get(k); if (l) { if (!l.includes(d)) l.push(d); } else grid.set(k, [d]); if (r.no) { const q = door(r), m = byDoor.get(q); if (m) { if (!m.includes(d)) m.push(d); } else byDoor.set(q, [d]); } };
  const near = (r: Rec): Set<Draft> => { const out = new Set<Draft>(r.no ? byDoor.get(door(r)) ?? [] : []); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of grid.get(key(r.x + i * C, r.z + j * C)) ?? []) out.add(d); return out; };
  /** How well a line fits a business that others have named before. */
  const fit = (d: Draft, r: Rec): number => {
    let best = 0; for (const q of d.recs) {
      const far = Math.hypot(q.x - r.x, q.z - r.z), same = r.no > 0 && q.no === r.no && q.street === r.street, beside = r.no > 0 && q.no > 0 && q.street === r.street && Math.abs(q.no - r.no) <= 6; if (!same && far > 90) continue;
      const other = r.no > 0 && q.no > 0 && !same && !beside && far > 25, s = Math.max(alike(q.name, r.name), same ? sameHouse(q.name, r.name) : 0, q.tags.alt_name ? alike(q.tags.alt_name, r.name) : 0, q.tags.name && q.tags.name !== q.name ? alike(q.tags.name, r.name) : 0), need = same ? 0.68 : far < 14 ? 0.72 : beside && far < 60 ? 0.8 : far < 45 && !other ? 0.84 : far < 70 && !r.no ? 0.95 : 9;
      if (s >= need) best = Math.max(best, s + (same ? 0.3 : 0) + (1 - Math.min(far, 90) / 90) * 0.2);
    } return best;
  };
  const place = (r: Rec): void => { let to: Draft | null = null, best = 0; for (const d of near(r)) { const s = fit(d, r); if (s > best) { best = s; to = d; } } if (to) { to.recs.push(r); file(to, r); } else { const d = { recs: [r] }; drafts.push(d); file(d, r); } };
  for (const r of map) if (!r.gone) place(r);
  // chains file their shops under the name of the street: "DUNDAS & SPADINA", brand BMO
  for (const r of recs) if (r.from === 'place' && r.tags.brand && OWN.test(r.tags.list ?? '') && alike(r.name, r.tags.brand) < 0.7) r.name = r.tags.brand;
  const order: From[] = ['food', 'care', 'licence', 'place']; for (const f of order) for (const r of recs.filter((q) => q.from === f).sort((a, b) => b.sure - a.sure || (a.id < b.id ? -1 : 1))) if (!(f === 'place' && r.gone) && !/^\d{5,}\s+(ontario|canada)|^[A-Z'-]+, [A-Z' .-]+$/i.test(r.name)) place(r);

  /** down some steps from the pavement; which of them have a sign up there is said in shops-known.ts */ const below: Biz[] = [];
  const list: Biz[] = [], dropped: { biz: Biz; why: string }[] = [];
  for (const d of drafts) {
    const of = (f: From) => d.recs.filter((r) => r.from === f), m = of('map').sort((a, b) => (a.seen < b.seen ? 1 : -1))[0], city = d.recs.filter((r) => /^(food|care|licence)$/.test(r.from)).sort((a, b) => (a.seen < b.seen ? 1 : -1)), p = of('place').sort((a, b) => b.sure - a.sure)[0], cats = city.map((r) => r.tags.cat ?? '');
    const name = m ? spell.clean(m.name, true) : p && p.name !== p.name.toUpperCase() && city.length ? spell.clean(p.name, true) : spell.clean(d.recs[0]!.name, d.recs[0]!.from === 'place'); if (!/[A-Za-z0-9\u3040-\u9fff]/.test(name)) continue;
    const t: Trade | null = tradeOf(name, m?.tags, p?.tags.cat, cats); if (!t) continue; const eats = EATS.test(t.kind);
    // "#1902" in an office tower is the 19th floor, but a snack bar in unit 3021 is not on the 30th; "C4" is the concourse in a mall, but the fourth commercial unit under a block of flats
    const lift = (r: Rec): number | null => { const v = r.from === 'map' ? r.level : floorOf(r.unit); if (v !== null && v < 0 && r.from !== 'map' && !crowded(r) && !/\b(BSMT|BASEMENT|BMT|LOWER|LOWR|LWR|LOW|LL|CONC|CONCOURSE|PATH)\b/i.test(r.unit)) return null; return v !== null && v > (t.tier === 1 ? 1 : 60) && !/\b(FLR|FLOOR|FL|LEVEL|TH)(?![A-Z])/i.test(r.unit.replace(/(\d)(ST|ND|RD|TH|FL)/gi, '$1 TH ')) && r.from !== 'map' ? null : v; };
    const spot = m ?? city[0] ?? p!, addr = (m?.no && city[0]?.no && m.street !== city[0].street ? city[0] : [m, ...city, p].find((r) => r?.no)) ?? spot, // where the map and the City name different streets, the City sends the bills
       levels = [m ? lift(m) : null, ...city.map(lift), p ? lift(p) : null].filter((v) => v !== null), age = Math.min(...city.map((r) => months(r.seen)), 240), mAge = m ? months(m.seen) : 240,
       under = m?.level && m.level < 0 && !city.some((r) => /\b(MAIN|GRD|GROUND|GRND|STREET|MN)\b/i.test(r.unit)); // "#28" alone says nothing about the floor: whoever stood in the concourse knows better
    let trust = 0; if (m) trust += mAge < 18 ? 3 : mAge < 30 ? 2.2 : mAge < 60 ? 1.4 : 0.8; if (city.length) trust += age < 19 ? 3 : age < 30 ? 1.6 : 0.6; if (p) trust += OWN.test(p.tags.list ?? '') ? 2.5 : p.sure >= 0.9 ? 1 : p.sure >= 0.75 ? 0.6 : 0.2;
    // everybody who sells food is on the City's list; who is not there has closed, unless the map saw it a few months ago
    if (eats && !city.length && t.type !== 'liquor') trust -= mAge < 7 ? 0.5 : mAge < 14 ? 1.7 : m || !p ? 2.6 : 1.4; if (/^(hair|barber|spa)$/.test(t.type) && !city.length) trust -= mAge < 14 ? 0.5 : m ? 1.2 : 0.2;
    const zh = m?.tags['name:zh-Hant'] ?? m?.tags['name:zh'], b: Biz = { name, ...(zh ? { zh: zh.split(';')[0]!.trim() } : {}), kind: t.kind, type: t.type, tier: t.tier, no: addr.no, suf: addr.suf, street: addr.street, level: under ? m!.level : levels.includes(0) ? 0 : levels[0] ?? null, x: spot.x, z: spot.z, exact: spot.exact, from: [...new Set(d.recs.map((r) => r.from[0]!))].join(''), seen: d.recs.map((r) => r.seen).sort().at(-1)!.slice(0, 7), trust: Math.round(trust * 10) / 10, ...(crowded(addr) ? { crowd: true } : {}), ...(of('map').some((r) => r.id[0] === 'w' && r.tags.building) ? { house: true } : {}) };
    const out = (why: string) => dropped.push({ biz: b, why });
    if (!m && (cats.some((c) => HIDDEN.test(c)) || d.recs.some((r) => BACK.test(r.name))) || m && /^(hot dog stand|food court)$/i.test(m.name)) { out('not open to the street'); continue; } if (city.some((r) => COURT.test(r.tags.cat ?? '')) && !m) { out('food court'); continue; } const deep = b.level !== null && b.level < 0; if (deep && (b.crowd || b.level! < -1 || !b.no)) { out('below the street'); continue; } if (b.level !== null && b.level > 2 && !b.house || /\b\d+(st|nd|rd|th) floor\b/i.test(name)) { out('far upstairs'); continue; }
    // a licence may carry nothing but the name of a person: only what sounds like a shop, or what others know too, is a sign
    if (/^[cl]+$/.test(b.from) && !hasTrade(name) && t.exact < 3) { out('no name for a sign'); continue; }
    // private people: the name of a doctor, an artist's studio
    if (/^dr\.? (?!martens)|[ ,]dr\.?$/i.test(name) || m && !city.length && !p && t.exact === 0 && t.tier === 2 && !hasTrade(name)) { out('no name for a sign'); continue; }
    // Overture alone still knows HMV and Payless: only the lists that chains keep themselves count without a second word
    if (!m && !city.length && !(p!.sure >= 0.5 && OWN.test(p!.tags.list ?? ''))) { out('one doubtful list'); continue; } if (t.tier === 3) { out('an office'); continue; }
    // the City calls on every kitchen once to three times a year: nobody there for a year, and neither a new licence nor the map since, means the door is shut
    if (eats && t.kind !== 'grocery') { const last = (l: Rec[]) => l.map((r) => r.seen).sort().at(-1), f = last(city.filter((r) => r.from === 'food')), since = (s?: string) => !!s && months(s) < 10 && months(f!) - months(s) >= 3; if (f && months(f) > 12.1 && !since(m?.seen) && !since(last(city.filter((r) => r.from === 'licence')))) { out('not seen for a year'); continue; } }
    if (trust < 0.95) { out('not confirmed'); continue; } (deep ? below : list).push(b);
  }
  // the same house may be on the lists twice, under two spellings or with two kitchens
  const doors = new Map<string, Biz[]>(); for (const b of list) if (b.no) { const q = `${door(b)}${b.suf}`; (doors.get(q) ?? doors.set(q, []).get(q)!).push(b); }
  const cut = (b: Biz, why: string) => { const i = list.indexOf(b); if (i >= 0) { list.splice(i, 1); dropped.push({ biz: b, why }); } };
  // the counter of the post office at the back of a chemist's has no sign of its own on the street
  for (const b of list.filter((q) => q.name === 'Canada Post')) { const host = list.find((q) => q !== b && /^(pharmacy|convenience|books|grocery)$/.test(q.type) && Math.hypot(q.x - b.x, q.z - b.z) < 32 && (!b.no || !q.no || (q.no === b.no && q.street === b.street))); if (host) cut(b, `inside ${host.name}`); }
  for (const l of doors.values()) { l.sort((a, b) => b.trust - a.trust || Number(b.exact) - Number(a.exact)); for (let i = 0; i < l.length; i++) for (let j = l.length - 1; j > i; j--) { const a = l[i]!, b = l[j]!; if (EATS.test(a.kind) !== EATS.test(b.kind) && a.name !== b.name || Math.max(alike(a.name, b.name), sameHouse(a.name, b.name)) < 0.68) continue; if (b.level === 0 && a.level !== 0 && !a.exact) a.level = 0; cut(b, `listed twice: ${a.name}`); l.splice(j, 1); } }
  // one shop on two streets of its corner, or with the address it had before: no list knows both, or one only by its licence
  for (const b of list.slice().sort((p, q) => p.trust - q.trust)) { if (b.vacant || !list.includes(b)) continue; const kin = list.filter((q) => q !== b && !q.vacant && oneName(q.name, b.name) && (q.kind === b.kind || FEEDS.test(q.kind) && FEEDS.test(b.kind)) && Math.hypot(q.x - b.x, q.z - b.z) < 130), a = kin.find((q) => ![...q.from].some((f) => b.from.includes(f)) && Math.hypot(q.x - b.x, q.z - b.z) < 90) ?? kin.find((q) => b.from === 'l' && q.from !== 'l' && list.filter((o) => o.name === q.name).length < 6);
    if (a) { if (b.exact && !a.exact) { a.x = b.x; a.z = b.z; a.exact = true; if (b.no) { a.no = b.no; a.suf = b.suf; a.street = b.street; } } if (b.from !== 'l') { a.from = [...'mfclp'].filter((f) => (a.from + b.from).includes(f)).join(''); a.trust = Math.round((a.trust + b.trust) * 10) / 10; } cut(b, `listed twice: ${a.name}`); } }
  // two eateries at one small door: the one seen last has replaced the other
  for (const l of doors.values()) { const q = l.filter((b) => !b.crowd && EATS.test(b.kind) && list.includes(b)); if (q.length < 2) continue; const newest = q.map((b) => b.seen).sort().at(-1)!; for (const b of q) if (b.trust < 3 && months(`${b.seen}-15`) - months(`${newest}-15`) > 12) cut(b, 'somebody newer at this door'); }
  for (const b of below) if (list.some((q) => alike(q.name, b.name) >= 0.8 && Math.hypot(q.x - b.x, q.z - b.z) < 90)) dropped.push({ biz: b, why: 'below the street' }); else list.push(b);
  for (const r of map) if (r.gone && (r.level === null || r.level === 0) && !r.tags['disused:railway'] && !r.tags['disused:highway'] && !r.tags['disused:tourism'] && (r.tags.shop === 'vacant' || r.tags['disused:shop'] || r.tags['disused:amenity'] || r.tags.amenity === 'vacant') && months(r.seen) < 36) list.push({ name: 'For Lease', kind: 'office', type: 'bureau', tier: 2, no: r.no, suf: r.suf, street: r.street, level: 0, x: r.x, z: r.z, exact: true, from: 'm', seen: r.seen.slice(0, 7), trust: 1.5, vacant: true, ...(crowded(r) ? { crowd: true } : {}) });
  log(`${map.length + recs.length} lines → ${list.length} businesses, ${dropped.length} left out`); return { list, dropped, doors: addrs.list };
}

// ---------------------------------------------------------------------------------------------------------- the two tables

export const LIST = listFor(join(import.meta.dir, 'shops-lists')), DOORS = listFor(join(import.meta.dir, 'shops-doors'));
const HEAD = '# Businesses of ' + (DOWNTOWN ? 'downtown Toronto' : SHEET.name) + ', December 2026. Made by tools/data/shops-merge.ts, not by hand; corrections: shops-known.ts. Sources and licences: docs/credits/businesses.md\n# street\tnumber\tname\tin Chinese\tkind\ttype\ttier\tlevel\tx\tz\tflags (x = position of the shop itself, c = crowded address, h = whole house, v = empty)\ttrust\tlists\tlast seen\n';
export const write = (list: Biz[]): string => HEAD + list.slice().sort((a, b) => (a.street < b.street ? -1 : a.street > b.street ? 1 : a.no - b.no || (a.suf < b.suf ? -1 : a.suf > b.suf ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : a.x - b.x))).map((b) => [b.street, b.no ? `${b.no}${b.suf}` : '', b.name, b.zh ?? '', b.kind, b.type, b.tier, b.level ?? '', Math.round(b.x * 10) / 10, Math.round(b.z * 10) / 10, `${b.exact ? 'x' : ''}${b.crowd ? 'c' : ''}${b.house ? 'h' : ''}${b.vacant ? 'v' : ''}`, b.trust, b.from, b.seen].join('\t')).join('\n') + '\n';
export const read = (text: string): Biz[] => text.split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [street, no, name, zh, kind, type, tier, level, x, z, f, trust, from, seen] = l.split('\t') as string[], n = /^(\d*)(.*)$/.exec(no!)!; return { street: street!, no: Number(n[1]) || 0, suf: n[2]!, name: name!, ...(zh ? { zh } : {}), kind: kind as ShopKind, type: type as ShopType, tier: Number(tier) as Biz['tier'], level: level === '' ? null : Number(level), x: Number(x), z: Number(z), exact: f!.includes('x'), ...(f!.includes('c') ? { crowd: true } : {}), ...(f!.includes('h') ? { house: true } : {}), ...(f!.includes('v') ? { vacant: true } : {}), trust: Number(trust), from: from!, seen: seen! }; });

/** House numbers of one street in one line: "12:-34,-160". The best point of an address: its door before the middle of its lot. */
export const writeDoors = (list: Addr[]): string => {
  const by = new Map<string, Map<string, Addr>>(); for (const a of list) { const s = by.get(a.street) ?? by.set(a.street, new Map()).get(a.street)!, k = `${a.no}${a.suf}`, o = s.get(k); if (!o || a.rank > o.rank) s.set(k, a); }
  return `# Where the house numbers are, by street: number:x,z in metres of the world. From the City's address points, made by tools/data/shops-merge.ts. Licence: docs/credits/businesses.md\n${[...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, s]) => `${k}\t${[...s].sort((a, b) => a[1].no - b[1].no || (a[0] < b[0] ? -1 : 1)).map(([n, a]) => `${n}:${Math.round(a.x)},${Math.round(a.z)}`).join(' ')}`).join('\n')}\n`;
};
export const readDoors = (text: string): Map<string, { no: number; suf: string; x: number; z: number }[]> => new Map(text.split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [street, rest] = l.split('\t') as [string, string]; return [street, rest.split(' ').map((q) => { const m = /^(\d+)([^:]*):(-?\d+),(-?\d+)$/.exec(q)!; return { no: Number(m[1]), suf: m[2]!, x: Number(m[3]), z: Number(m[4]) }; })]; }));

if (import.meta.main) {
  await ensureLists(); const osm = loadOsm(OSM_PBF, join(import.meta.dir, SHEET.band ? '../../data/raw/osm-shops.json' : `../../data/osm-shops${WORLD.minX}.json`)), { list, dropped, doors } = merge(osm, editedOn(OSM_PBF, osm), console.log), why = new Map<string, number>(), text = write(list), nums = writeDoors(doors);
  for (const d of dropped) { const w = d.why.split(':')[0]!; why.set(w, (why.get(w) ?? 0) + 1); } console.log([...why].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', '));
  writeFileSync(LIST, text); writeFileSync(DOORS, nums); console.log(`${LIST}: ${(text.length / 1e3).toFixed(0)} kB, ${DOORS}: ${(nums.length / 1e3).toFixed(0)} kB`);
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ list, dropped }));
}
