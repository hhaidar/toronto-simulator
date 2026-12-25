/**
 * Who does business where: reads the City's lists (food inspections, hair and body care inspections, business licences, address points),
 * OpenStreetMap and Overture Places, and brings all of them into one shape, `Rec`.
 *
 * Downloads go to data/raw/businesses/ once (330 MB). Nothing here runs when the city is baked: shops-merge.ts makes one small table of it, shops-lists.tsv.
 * Names of licence holders, telephone numbers and the like are never copied: only the name on the door.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { PbfReader } from 'pbf';
import { toWorld, WORLD } from '../../src/shared/geo-ref.ts';
import type { OsmCrop, Tags } from './buildings-osm.ts';

export const LISTS = resolve(import.meta.dir, '../../data/raw/businesses');
const CITY = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset', AGENT = 'Mozilla/5.0 (compatible; data-bake/1.0)';
/** Open Government Licence – Toronto. The City replaces these files every day under the same address. */
const FILES = {
  food: ['dinesafe/dinesafe.csv', `${CITY}/b6b4f3fb-2e2c-47e7-931d-b87d22806948/resource/af0f5b8a-4b73-4a50-8781-65e949792b40/download/dinesafe.csv`],
  foodOld: ['dinesafe/dinesafe-historical-data.zip', `${CITY}/b6b4f3fb-2e2c-47e7-931d-b87d22806948/resource/c0a5f6b0-534a-47c3-867d-d4b5cc84a656/download/dinesafe-historical-data.zip`],
  care: ['bodysafe/bodysafe-4326.csv', `${CITY}/c4052ff7-a09d-4eaf-84e6-6669519f413d/resource/05f7edf5-df38-4ca8-b46d-fcd40b10c0e6/download/bodysafe-4326.csv`],
  licences: ['licences/business-licences-data.csv', `${CITY}/57b2285f-4f80-45fb-ae3e-41a02c3a137f/resource/54bddc5e-92d9-4102-89c1-43e82f8f4d2d/download/business-licences-data.csv`],
  addresses: ['addresses/address-points-4326.csv', `${CITY}/abedd8bc-e3dd-4d45-8e69-79165a76e4fa/resource/64d4e54b-738f-4cd9-a9e7-8050fac8a52f/download/address-points-4326.csv`],
} as const;
/** Cut out of a release of Overture Maps by tools/data/shops-places.ts. Optional: without it, chains and shops that need no licence rest on OpenStreetMap alone. */
export const PLACES = 'places/overture-downtown.json';

export type From = 'known' | 'map' | 'food' | 'care' | 'licence' | 'place';
/** One line of one list. */
export interface Rec {
  from: From; id: string; name: string;
  /** What the list says it is, in the words of OpenStreetMap where there are any; `cat` = the list's own word. */ tags: Tags;
  no: number; suf: string; /** see `streetKey` */ street: string; unit: string;
  /** 0 = at the street, below zero = cellar or concourse, above = upstairs, null = not said */ level: number | null;
  x: number; z: number; /** true: x, z is the shop itself; false: only its house */ exact: boolean;
  /** Last time the list confirmed it, yyyy-mm-dd. */ seen: string;
  /** The list says it is closed or empty now. */ gone?: boolean;
  /** 0..1, how sure the list is. */ sure: number;
}
export interface Addr { no: number; suf: string; hi: number; street: string; x: number; z: number; /** 0 lot, 1 entrance to the lot, 2 building, 3 door */ rank: number }

// ------------------------------------------------------------------------------------------------------------- reading

/** Rows of a CSV file as arrays; quoted fields may hold commas, quotes and line breaks. */
export function* csv(text: string): Generator<string[]> {
  let row: string[] = [], at = 0; const n = text.length;
  while (at < n) {
    let v = '';
    if (text.charCodeAt(at) === 34) {
      for (at++; ;) { const q = text.indexOf('"', at); if (q < 0) { v += text.slice(at); at = n; break; } v += text.slice(at, q); at = q + 1; if (text.charCodeAt(at) !== 34) break; v += '"'; at++; }
    } else { let e = at; for (; e < n; e++) { const c = text.charCodeAt(e); if (c === 44 || c === 10 || c === 13) break; } v = text.slice(at, e); at = e; }
    row.push(v);
    const c = text.charCodeAt(at); if (c === 44) { at++; if (at === n) row.push(''); continue; }
    while (at < n && (text.charCodeAt(at) === 10 || text.charCodeAt(at) === 13)) at++;
    yield row; row = [];
  }
  if (row.length) yield row;
}
function* table(path: string): Generator<(column: string) => string> {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, ''); let head: Map<string, number> | null = null, row: string[] = []; const get = (c: string) => { const v = row[head!.get(c) ?? -1] ?? ''; return v === 'None' ? '' : v.trim(); };
  for (const r of csv(text)) { if (!head) { head = new Map(r.map((c, i) => [c.trim(), i])); continue; } row = r; yield get; }
}

const TYPE: Record<string, string> = { street: 'st', st: 'st', avenue: 'ave', ave: 'ave', av: 'ave', road: 'rd', rd: 'rd', boulevard: 'blvd', blvd: 'blvd', square: 'sq', sq: 'sq', place: 'pl', pl: 'pl', court: 'crt', crt: 'crt', ct: 'crt', lane: 'lane', ln: 'lane', drive: 'dr', dr: 'dr', terrace: 'ter', ter: 'ter', crescent: 'cres', cres: 'cres', gardens: 'gdns', gdns: 'gdns', circle: 'cir', cir: 'cir', parkway: 'pkwy', pkwy: 'pkwy', way: 'way', quay: 'quay' }, SIDE: Record<string, string> = { west: 'w', w: 'w', east: 'e', e: 'e', north: 'n', n: 'n', south: 's', s: 's' };
/** "St. Andrew Street", "ST ANDREW ST" → "st andrew st"; the same for King Street West, KING ST. W … */
export function streetKey(name: string): string {
  const w = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.'’]/g, '').replace(/\bsaint\b/g, 'st').replace(/\bmc\s+(?=caul|gill)/, 'mc').replace(/\bqueen'?s quay\b/, 'queens quay').split(/[\s-]+/).filter(Boolean); let end = w.length - 1, side = '';
  if (end > 0 && SIDE[w[end]!]) { side = SIDE[w[end]!]!; end--; }
  if (end > 0 && TYPE[w[end]!]) w[end] = TYPE[w[end]!]!;
  const s = w.slice(0, end + 1).join(' ') + (side ? ` ${side}` : ''); return s === 'yonge dundas sq' || s === 'sankofa sq' ? 'dundas sq' : s.replace(/^(king|queen|wellington|adelaide|richmond|front|dundas|gerrard) ([ew])$/, '$1 st $2').replace(/^(university|spadina)$/, '$1 ave').replace(/^(yonge|bay)$/, '$1 st').replace(/^the esplanade st$/, 'the esplanade');
}

/** Floor from what stands behind the house number: "Flr-2", "Unit-C12" (concourse), "Unit-FC5" (food court), "#304", "Bsmt", "#300 FL2". */
export function floorOf(unit: string): number | null {
  const all = unit.toUpperCase(), said = /\b(?:FLR|FLOOR|FL|LEVEL)[\s\-#.]*(\d+)\b/.exec(all) ?? /\b(\d+)\s*(?:ST|ND|RD|TH)\b[\s-]*(?:FLR|FLOOR|FL|LEVEL)?/.exec(all); if (said) { const v = Number(said[1]), n = v >= 100 ? Math.floor(v / 100) : v; return n <= 1 ? 0 : n - 1; }
  const u = all.replace(/\b(UNIT|SUITE|STE|FLR|FLOOR|FL|LEVEL|RM|ROOM|BLDG|NO|CRU)\b\.?|\bCRU(?=\d)/g, ' ').replace(/[#\-_.]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!u || u === '0' || u === 'NA' || u === 'N/A') return null;
  if (/^(MAIN|GRD|GROUND|GRND|GR|GE|STREET|MN)\b/.test(u)) return 0; if (/^(BSMT|BASEMENT|LOWER|LOWR|LWR|LOW|BMT|CONCOURSE|CONC|PATH|SUBWAY|UNDERGROUND)\b/.test(u)) return -1; if (/^(UPPER|UPR|MEZZ|MEZZANINE|ROOF|ROOFTOP|PH|SF\s?\d+)\b/.test(u)) return 1;
  if (/^(YG|UG|G|GF|R|RU|RET|S|A|MAIN)\s?\d/.test(u)) return 0; if (/^(B|BF|BSMT|C|CL|CN|CS|CU|CUFC|CW|D|F|FA|FC|H|J|K|KIOSK|L|LL|LG|M|MM|N|P|T|W|WM|WS|Y)\s?\d/.test(u)) return -1; // letters of the malls and of the concourse under the towers
  const n = /^(\d+)/.exec(u); if (!n) return /^[A-H]$/.test(u) ? 0 : null; const v = Number(n[1]); return v < 200 ? 0 : Math.floor(v / 100) - 1;
}
/** "21 DALHOUSIE ST, Flr-MAIN None M5B 2A5", "595-603 KING ST W", "10 DUNDAS ST E, #402", "650 1/2 QUEEN ST W". */
export function splitAddress(raw: string): { no: number; suf: string; street: string; unit: string } | null {
  let s = raw.replace(/\s+/g, ' ').replace(/\s*\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\s*$/i, '').replace(/(\s*,?\s*\bNone\b)+\s*$/g, '').trim(), unit = '';
  const u = /,?\s*((?:\b(?:Unit|Flr|Bldg|Suite|Ste|Rm|Apt|Bsmt|Basement)\b|#)[\s-]?.*)$/i.exec(s) ?? /,\s*([^,]+)$/.exec(s); if (u && u.index > 3) { unit = u[1]!.trim(); s = s.slice(0, u.index).trim(); }
  const m = /^(\d+)\s*(1\/2)?\s*([A-Z])?(?:\s*[-–&/]\s*\d+\s*[A-Z]?)?\s+(.+)$/i.exec(s.replace(/^(\d+)([A-Z])\s/i, '$1 $2 ')); if (!m) return null;
  let suf = (m[2] ? '1/2' : '') + (m[3] ?? '').toUpperCase(), street = m[4]!; if (/^(st|ave|rd)$/i.test(street)) { street = `${m[3]} ${street}`; suf = ''; }
  const f = /[\s,]+((?:\d+(?:st|nd|rd|th)\s+(?:floor|flr|fl|level)|level\s*\d+|(?:main|ground|lower|upper|concourse)\s+(?:floor|level)|lower|[a-z]{0,2}\d{2,4}[a-z]?)\b.*)$/i.exec(street); if (f) { unit ||= f[1]!.trim(); street = street.slice(0, f.index); } street = street.split(/,/)[0]!.replace(/\s+(frnt [ew]|(old )?toronto( eaton centre)?( ontario)?|cn tower)\s*$/i, '').replace(/[,\s]+$/, '').replace(/\bharbr\b/i, 'harbour').replace(/^rue bay$/i, 'bay st');
  // whatever still stands behind "King St W" says where in the building it is: "lg", "space", "units g1 and g4"
  const t = /^(\S+.*?\s(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|way|square|sq|crescent|cres|court|crt|quay)\b\.?(?:\s+(?:west|east|north|south|[wens])\b\.?)?)\s+(?!(?:west|east|north|south|[wens])\.?$)(.+)$/i.exec(street); if (t) { unit ||= t[2]!.trim(); street = t[1]!; }
  return { no: Number(m[1]), suf, street: streetKey(street), unit };
}

const M = 60, inside = (x: number, z: number) => x > WORLD.minX - M && x < WORLD.maxX + M && z > WORLD.minZ - M && z < WORLD.maxZ + M, r1 = (v: number) => Math.round(v * 10) / 10;
const point = (geometry: string): [number, number] | null => { const m = /\[\[?\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/.exec(geometry); return m ? toWorld(Number(m[2]), Number(m[1])) : null; };

// --------------------------------------------------------------------------------------------------------------- lists

async function download(url: string, to: string): Promise<void> {
  console.log('downloading', url); const res = await fetch(url, { headers: { 'User-Agent': AGENT } }); if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  mkdirSync(dirname(to), { recursive: true }); await Bun.write(`${to}.part`, res); renameSync(`${to}.part`, to);
}
export async function ensureLists(): Promise<void> {
  for (const [file, url] of Object.values(FILES)) if (!existsSync(join(LISTS, file))) await download(url, join(LISTS, file));
  const old = join(LISTS, 'dinesafe/historical'); if (!existsSync(old)) { mkdirSync(old, { recursive: true }); const p = Bun.spawnSync(['unzip', '-q', '-o', join(LISTS, FILES.foodOld[0]), '-d', old]); if (p.exitCode) throw new Error(`unzip: ${p.stderr.toString()}`); }
}

/** Address points of the square, and a look-up by house number and street. */
class Addresses {
  private by = new Map<string, Addr[]>(); private roads = new Map<string, Addr[]>();
  constructor(readonly list: Addr[]) { for (const a of list) { const k = `${a.no}${a.suf} ${a.street}`, l = this.by.get(k); if (l) l.push(a); else this.by.set(k, [a]); const r = this.roads.get(a.street); if (r) r.push(a); else this.roads.set(a.street, [a]); } for (const l of this.by.values()) l.sort((a, b) => b.rank - a.rank); }
  /** The best point of an address; the nearest number of the same street and side when that one is not on the list. */
  find(no: number, suf: string, street: string): Addr | null {
    const hit = this.by.get(`${no}${suf} ${street}`)?.[0] ?? this.by.get(`${no} ${street}`)?.[0]; if (hit) return hit;
    let best: Addr | null = null, d = 13; for (const a of this.roads.get(street) ?? []) { if ((a.no & 1) !== (no & 1)) continue; const q = no >= a.no && no <= a.hi ? 0.5 : Math.abs(a.no - no); if (q < d) { d = q; best = a; } } return best;
  }
}

/** Reads all lists and keeps what lies in the square: about ten seconds. */
export function loadLists(log: (s: string) => void = () => {}): { recs: Rec[]; addrs: Addresses } {
  const at = (f: string) => join(LISTS, f), dir = at(dirname(PLACES)), places = existsSync(dir) ? readdirSync(dir).filter((f) => /^overture-.*\.json$/.test(f)).sort().map((f) => join(dir, f)) : []; // every cut of Overture there is: downtown, and what was fetched later for more of the city
  const list: Addr[] = [], RANK: Record<string, number> = { Land: 0, 'Land Entrance': 1, Structure: 2, 'Structure Entrance': 3 };
  for (const g of table(at(FILES.addresses[0]))) {
    const p = point(g('geometry')); if (!p || !inside(...p)) continue; const no = Number(g('LO_NUM')); if (!no) continue;
    list.push({ no, suf: g('LO_NUM_SUF').toUpperCase(), hi: Number(g('HI_NUM')) || no, street: streetKey(g('LINEAR_NAME_FULL')), x: r1(p[0]), z: r1(p[1]), rank: RANK[g('ADDRESS_CLASS_DESC')] ?? 0 });
  }
  const addrs = new Addresses(list), recs: Rec[] = []; log(`${list.length} address points`);
  const put = (from: From, id: string, name: string, address: string, tags: Tags, seen: string, p: [number, number] | null, sure: number): void => {
    const a = splitAddress(address), q = a && addrs.find(a.no, a.suf, a.street); if (!q && (!p || !inside(...p))) return; if (!name || !a) return;
    const unit = a.unit || (/\b\d+(?:st|nd|rd|th)\s+(?:floor|flr|fl)\b|\bfl\.?\s*\d+\b/i.exec(name)?.[0] ?? ''); // some kitchens carry the floor in the name: "ARIANNA (4TH FL)"
    recs.push({ from, id, name: name.replace(/\s+/g, ' ').trim(), tags, no: a.no, suf: a.suf, street: a.street, unit, level: floorOf(unit), x: q ? q.x : r1(p![0]), z: q ? q.z : r1(p![1]), exact: false, seen, sure });
  };
  // food: one line per remark of an inspector; the newest visit counts
  const kinds = new Map<string, string>(); for (const dir of readdirSync(at('dinesafe/historical'))) for (const y of ['2019', '2021', '2022', '2023']) { const f = join(at('dinesafe/historical'), dir, `dinesafe_hist_${y}.csv`); if (existsSync(f)) for (const m of readFileSync(f, 'utf8').matchAll(/^"?\d+"?,"?(\d+)"?,"?\d+"?,(?:"(?:[^"]|"")*"|[^,]*),(?:"([^"]*)"|([^,]*)),/gm)) kinds.set(m[1]!, (m[2] ?? m[3])!); }
  const visits = new Map<string, { name: string; address: string; seen: string; p: [number, number]; kind: string }>();
  for (const g of table(at(FILES.food[0]))) { const id = g('estId'), seen = g('inspectionDate').slice(0, 10), o = visits.get(id); if (o) { if (seen > o.seen) o.seen = seen; continue; } visits.set(id, { name: g('estName'), address: g('address'), seen, p: toWorld(Number(g('latitude')), Number(g('longitude'))), kind: kinds.get(g('oldEstId')) ?? '' }); }
  for (const [id, v] of visits) put('food', id, v.name, v.address, v.kind ? { cat: v.kind } : {}, v.seen, Number.isFinite(v.p[0]) ? v.p : null, 1);
  log(`${recs.length} places that sell food`);
  const care = new Map<string, { name: string; address: string; seen: string; p: [number, number] | null; does: Set<string> }>();
  for (const g of table(at(FILES.care[0]))) { const id = g('estId'), seen = g('insDate').slice(0, 10), o = care.get(id); if (o) { if (seen > o.seen) o.seen = seen; o.does.add(g('srvType')); continue; } care.set(id, { name: g('estName'), address: g('addrFull'), seen, p: point(g('geometry')), does: new Set([g('srvType')]) }); }
  let n = recs.length; for (const [id, v] of care) put('care', id, v.name, v.address, { cat: [...v.does].join(', ') }, v.seen, v.p, 1); log(`${recs.length - n} places for hair, nails and skin`);
  // licences: only trades with a door of their own, and only those not handed back
  const TRADES = /^(EATING OR DRINKING|TAKE-OUT OR RETAIL|PERSONAL SERVICES|ENTERTAINMENT|LAUNDRY|SECOND-HAND SHOP|PRECIOUS METAL|PAWN|SMOKE SHOP|VAPOUR|HOLISTIC|AMUSEMENT|PET SHOP|BODY RUB|ADULT|PAYDAY|DRIVE-SELF)/; n = recs.length;
  for (const g of table(at(FILES.licences[0]))) { if (g('Cancel Date') || !TRADES.test(g('Category')) || !/TORONTO/i.test(g('Licence Address Line 2'))) continue; const name = g('Operating Name'), who = g('Client Name').toUpperCase(); if (!name || /^[A-Z'-]+, [A-Z' -]+$/.test(name)) continue; if (!/\d|\b(INC|LTD|LIMITED|CORP\w*|CO|COMPANY|LLP|LP|ULC|GROUP|HOLDINGS?|ENTERPRISES?|THE|OF|&|AND)\b/.test(who) && who.split(/[ ,]+/).filter((w) => w.length > 1 && name.toUpperCase().includes(w)).length > 1) /* a private person trades under their own name */ continue; put('licence', g('Licence No.'), name, g('Licence Address Line 1'), { cat: g('Category'), more: g('Endorsements').slice(0, 80) }, g('Last Record Update').slice(0, 10), null, 0.9); }
  log(`${recs.length - n} licences`);
  if (places.length) { n = recs.length; const had = new Set<string>(); for (const p of places.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Place[])) { if (had.has(p.id)) continue; had.add(p.id); const [x, z] = toWorld(p.lat, p.lon); if (!inside(x, z)) continue; const a = splitAddress(p.address); recs.push({ from: 'place', id: p.id, name: p.name, tags: { cat: p.cat, ...(p.brand ? { brand: p.brand } : {}), ...(p.list ? { list: p.list } : {}) }, no: a?.no ?? 0, suf: a?.suf ?? '', street: a?.street ?? '', unit: a?.unit ?? '', level: a ? floorOf(a.unit) : null, x: r1(x), z: r1(z), exact: false, seen: p.seen, sure: p.sure, ...(p.closed ? { gone: true } : {}) }); } log(`${recs.length - n} places of Overture Maps`); }
  return { recs, addrs };
}
/** One line of `PLACES`. */
export interface Place { id: string; name: string; cat: string; brand?: string; /** where Overture has it from */ list?: string; address: string; lat: number; lon: number; sure: number; seen: string; closed?: boolean }

// ------------------------------------------------------------------------------------------------------ OpenStreetMap

const NOT_A_SHOP = /^(bench|waste_basket|bicycle_parking|motorcycle_parking|atm|vending_machine|post_box|telephone|bicycle_rental|parking|parking_entrance|parking_space|toilets|fountain|drinking_water|recycling|charging_station|clock|shelter|parcel_locker|taxi|loading_dock|grit_bin|waste_disposal|car_sharing|smoking_area|trolley_bay|water_point|ticket_validator|bicycle_repair_station|public_bookcase|lounger|table|kiosk|locker|device_charging_station|photo_booth|boat_rental|bus_station|stage|place_of_worship|grave_yard|school|university|hospital|fire_station|police|courthouse|embassy|townhall|fuel|car_wash|shower|social_centre|public_building|prison|animal_boarding|monastery|mortuary|studio|marketplace)$/;
/** Everything the map knows that has a door to customers; also what it calls empty. */
export function mapped(osm: OsmCrop, edited: Record<string, string> = {}): Rec[] {
  const out: Rec[] = [], add = (id: string, t: Tags, x: number, z: number) => {
    const was = t['disused:shop'] ?? t['disused:amenity'] ?? t['disused:office'] ?? t['disused:leisure'] ?? t['was:amenity'] ?? t['was:shop'] ?? t['abandoned:shop'] ?? t['abandoned:amenity'], empty = t.shop === 'vacant' || t.office === 'vacant' || t.amenity === 'vacant', gone = !!was && !(t.shop && t.shop !== 'vacant') && !(t.amenity && t.amenity !== 'vacant') || empty || t.disused === 'yes' || t.abandoned === 'yes' || t.opening_hours === 'closed';
    const door = (t.shop && t.shop !== 'no' && t.shop !== 'mall') || (t.amenity && !NOT_A_SHOP.test(t.amenity)) || (t.office && t.office !== 'no') || /^(fitness_centre|sports_centre|dance|adult_gaming_centre|amusement_arcade|escape_game|bowling_alley|sauna|tanning_salon|trampoline_park)$/.test(t.leisure ?? '') || /^(hotel|hostel|gallery|museum|guest_house)$/.test(t.tourism ?? '') || t.craft || t.healthcare; if (!door && !gone) return; if (t.highway || t.railway || t.public_transport || t.route) return;
    const raw = t['name:en'] ?? t.name ?? t.brand ?? t.operator ?? ''; if (!raw && !gone) return;
    const lv = (t.level ?? '').split(/[;,]/).map(Number).filter((v) => Number.isFinite(v)), level = lv.length && t.level ? (lv.includes(0) ? 0 : Math.min(...lv.map((v) => (v < 0 ? v : Math.abs(v))))) : t.location === 'underground' ? -1 : null, no = parseInt(t['addr:housenumber'] ?? '', 10) || 0;
    out.push({ from: 'map', id, name: raw, tags: t, no, suf: no ? ((t['addr:housenumber'] ?? '').replace(/^\d+\s*/, '').toUpperCase().match(/^(1\/2)?[A-Z]?(?![A-Z0-9])/)?.[0] ?? '') : '', street: t['addr:street'] ? streetKey(t['addr:street']) : '', unit: t['addr:unit'] ?? '', level: level ?? (t['addr:unit'] ? floorOf(t['addr:unit']) : null), x, z, exact: true, seen: [t.check_date ?? '', edited[id] ?? ''].sort().at(-1)!, sure: 1, ...(gone ? { gone: true } : {}) });
  };
  for (const n of osm.nodes) add(`n${n.id}`, n.tags, n.x, n.z);
  for (const w of osm.ways) { if (!w.closed || w.tags['building:part'] || w.tags.shop === 'mall' || w.tags.amenity === 'parking') continue; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < w.pts.length; i += 2) { x0 = Math.min(x0, w.pts[i]!); x1 = Math.max(x1, w.pts[i]!); z0 = Math.min(z0, w.pts[i + 1]!); z1 = Math.max(z1, w.pts[i + 1]!); } add(`w${w.id}`, w.tags, (x0 + x1) / 2, (z0 + z1) / 2); }
  return out;
}

/** Day of the last edit of every shop, office and the like in the map extract, by "n<id>" or "w<id>". The crop does not keep it, so it is read from the extract itself. */
export function editedOn(pbf: string, osm: OsmCrop): Record<string, string> {
  const wanted = (t: Tags) => Object.keys(t).some((k) => /^(shop|amenity|office|tourism|leisure|craft|healthcare|(disused|was|abandoned):)/.test(k)), nodes = new Set(osm.nodes.filter((n) => wanted(n.tags)).map((n) => n.id)), ways = new Set(osm.ways.filter((w) => wanted(w.tags)).map((w) => w.id)), on: Record<string, string> = {}, day = (s: number) => new Date(s * 1000).toISOString().slice(0, 10);
  const file = readFileSync(pbf); for (let pos = 0; pos < file.length;) {
    const hl = file.readUInt32BE(pos), h = new PbfReader(file.subarray(pos + 4, pos + 4 + hl)); let type = '', len = 0, f = 0; while ((f = h.nextField())) { if (f === 1) type = h.readString(); else if (f === 3) len = h.readVarint(); else h.skip(h.type); }
    const body = new PbfReader(file.subarray(pos + 4 + hl, pos + 4 + hl + len)); pos += 4 + hl + len; if (type !== 'OSMData') continue; let data: Uint8Array | null = null; while ((f = body.nextField())) { if (f === 1) data = body.readBytes(); else if (f === 3) data = inflateSync(body.readBytes()); else body.skip(body.type); }
    const p = new PbfReader(data!), groups: [number, number][] = []; let gran = 1000; while ((f = p.nextField())) { if (f === 2) { const l = p.readVarint(); groups.push([p.pos, p.pos + l]); p.pos += l; } else if (f === 18) gran = p.readVarint(); else p.skip(p.type); }
    const time = (end: number, dense: boolean): number[] => { let t: number[] = [], q = 0; while ((q = p.nextField(end))) { if (q === 2) t = dense ? p.readPackedSVarint() : [p.readVarint()]; else p.skip(p.type); } return t; };
    for (const [a, b] of groups) { p.pos = a; while (p.pos < b && (f = p.nextField(b))) {
      if (f === 2) { const e = p.readVarint() + p.pos; let ids: number[] = [], t: number[] = [], g = 0; while ((g = p.nextField(e))) { if (g === 1) ids = p.readPackedSVarint(); else if (g === 5) t = time(p.readVarint() + p.pos, true); else p.skip(p.type); } let id = 0, s = 0; for (let i = 0; i < ids.length; i++) { id += ids[i]!; s += t[i] ?? 0; if (nodes.has(id)) on[`n${id}`] = day((s * gran) / 1000); } }
      else if (f === 3) { const e = p.readVarint() + p.pos; let id = 0, t: number[] = [], g = 0; while ((g = p.nextField(e))) { if (g === 1) id = p.readVarint(); else if (g === 4) t = time(p.readVarint() + p.pos, false); else p.skip(p.type); } if (ways.has(id)) on[`w${id}`] = day(((t[0] ?? 0) * gran) / 1000); } else p.skip(p.type);
    } }
  }
  return on;
}
