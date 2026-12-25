/**
 * Signs of public transport: which lines call at a stop, how a shelter is called, over which stairs the name of which station stands, where the
 * boxes with the letters of the subway hang before a building, and the railways' panels round Union Station. Called by roadsigns.ts.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { CURB_H } from '../../src/shared/geo-ref.ts';
import { TransitForm, type TransitSign } from '../../src/world/roadsigns-types.ts';
import { splitStreet } from '../signs/road-names.ts';
import type { Corridor } from './extras/corridor.ts';
import { yawOf, type Site } from './extras/site.ts';
import { r2, r3 } from './streets-geom.ts';
import { realStairs } from './streets-sites.ts';
import { downtown } from '../../src/shared/sheets.ts';

export const SUBWAY_POLE = 'subway_pole';
export interface MapStop { x: number; z: number; t: Record<string, string> }
/** A place where lines call, from the relations of the map: a stop on the pavement or the point on the rails beside it. */
export interface Called { x: number; z: number; /** numbers with their branch: 504A */ no: string[] }
export interface Calling { site: Site; way: Corridor; /** stops of the map with their tags */ map: MapStop[]; lines: Called[]; posts: StreetsFile['furniture']; order(id: string): number; tally(k: string): void; stands(x: number, z: number, r: number, y0: number, y1: number): void }

/** Streets with rails and their streetcar where the map knows no line at a stop. What the city's data calls a streetcar stop elsewhere is one for buses. */
const RAILS: [street: RegExp, lines: string][] = [[/^Queen Street|^Richmond|^Adelaide/, '501'], [/^King Street/, '504'], [/^Dundas/, '505'], [/Spadina|^Queens Quay Loop/, '510'], [/^Queens Quay W/, '509'], [/^Bathurst|^Fleet/, '511'], [/^(Church|Wellington|York Street)/, '503']];
/** Stops the map gives no line, from the way the lines take past them (south of the given z). */
const GAPS: [stop: RegExp, south: number, line: string][] = [[/^Front Street (West|East) at Yonge/, 0, '121'], [/^Bay Street at Front Street West/, 150, '114'], [/^Bathurst Street at (Fleet|Front)/, 0, '511'], [/^Lower Sherbourne Street at Lake Shore/, 0, '75']];
/** Lines of a relation or of a tag, without those of the subway, of the past and of the rush hour from the far suburbs. */
const numbers = (ref: string): string[] => ref.split(/[;,]/).map((r) => r.trim()).filter((r) => /^\d+[A-Z]?$/.test(r) && !/^(1|2|72|14[1-5])[A-Z]?$/.test(r));
export const linesOf = (t: Record<string, string>): string[] => (/^(bus|tram|light_rail|trolleybus)$/.test(t.route ?? '') && /TTC|Toronto Transit/.test(`${t.network} ${t.operator}`) ? numbers(t.ref ?? '') : []);
/**
 * What the map does not say and the TTC's service summary does: the streetcars of the night run on the rails of the day, the 508 to Long Branch comes
 * along King Street in the rush hour, the 320 along Yonge Street after the last train. The 303 is suspended.
 */
function called(no: readonly string[], street: string): string[] {
  const l = new Set(no.map((n) => n.replace(/[A-Z]$/, ''))), has = (n: string): boolean => no.includes(n); if (l.has('501')) l.add('301'); if (has('504A') || has('504')) { l.add('304'); l.add('508'); } if (l.has('505')) l.add('305'); if (l.has('506')) l.add('306'); if (l.has('29')) l.add('329'); if (has('510A') || has('510')) l.add('310'); if (/^Yonge/.test(street)) l.add('320'); l.delete('303');
  const rank = (n: string): number => (/^3\d\d$/.test(n) ? 2 : /^9\d\d$/.test(n) ? 1 : 0); return [...l].sort((a, b) => rank(a) - rank(b) || Number(a) - Number(b)).slice(0, 7); // days, expresses, nights, as on the real ones
}
/** Order for the sign on a pole, see tools/signs/transit-art.ts. (ux, uz) points to the street. */
function flagOf(name: string, kind: string, x: number, z: number, uz: number, ux: number, lines: readonly Called[], t: Record<string, string> = {}): string {
  const said = [t.operator, t.note, t.description, t.route_ref, name].join(' '), [on = '', at = ''] = name.split(' at '), street = t.name && t.name === on && at ? at : on; // stops are named after the street they come to
  if (/Wheel-Trans/.test(said)) return 'ttc|wheel'; if (/Porter|Air Canada/.test(said)) return 'ttc|airport'; if (/Fairmont/.test(said)) return 'ttc|coach';
  // where the subway runs below, only its replacement calls. Traffic keeps right, so the kerb tells the direction
  if (/^University/.test(street)) return `ttc|shuttle|${Math.abs(ux) > Math.abs(uz) ? (ux < 0 ? 'N' : 'S') : uz < 0 ? 'E' : 'W'}`;
  const near_ = (r: number): string[] => lines.filter((q) => Math.hypot(q.x - x, q.z - z) < r).flatMap((q) => q.no), own = [6, 9, 14].map(near_).find((l) => l.length) ?? [], rail = (n: string): boolean => /^5\d\d/.test(n);
  const main = kind === 'streetcar' ? RAILS.find(([re]) => re.test(street))?.[1] : undefined, hand = GAPS.find(([re, south]) => re.test(name) && z > south)?.[2], known = own.length ? [...own] : hand ? [hand] : main ? [] : numbers(t.route_ref ?? '').map((n) => n.replace(/^6$/, '19'));
  if (main && !known.some(rail)) { const by = near_(14).filter(rail); known.push(...(by.length ? by : [main])); } if (/^(Bay|Front)|^Queens Quay W at Bay/.test(name)) known.splice(0, known.length, ...known.filter((n) => !rail(n))); // those of the station below
  if (/^Dufferin/.test(street) && z > -200) known.push('504B'); const list = called(known, street);
  return list.length ? `ttc|stop|${list.join(',')}` : `ttc|${kind === 'streetcar' ? 'tram' : 'bus'}`;
}
const short = (street: string): string => { const { main, type, dir } = splitStreet(street); return [main, type, dir].filter(Boolean).join(' '); };

export function hangTransit(c: Calling): TransitSign[] {
  const { site, way, map, lines, order, tally } = c, { streets, solid, road, land } = site, out: TransitSign[] = [], poles = streets.furniture.filter((q) => q[0] === 'stop_pole'), stairs = streets.furniture.filter((q) => q[0] === 'subway_entrance'), put = (form: TransitSign[0], x: number, y: number, z: number, yaw: number, id: string): void => { out.push([form, r3(x), r3(y), r3(z), r3(yaw), order(id)]); };
  const calls = streets.stops.filter((q) => q.kind !== 'subway'), stations = streets.stops.filter((q) => q.kind === 'subway'), near = <T>(l: readonly T[], at: (q: T) => [number, number], x: number, z: number, max: number): T | undefined => { let b: T | undefined, d = max; for (const q of l) { const [a, e] = at(q), s = Math.hypot(a - x, e - z); if (s < d) { d = s; b = q; } } return b; };
  // flags at the stops
  for (const [, x, z, yaw] of poles) { const q = near(calls, (s) => [s.x, s.z], x, z, 3); if (!q) { tally('stop poles without a stop'); continue; } const id = flagOf(q.name, q.kind, x, z, -Math.cos(yaw), -Math.sin(yaw), lines, near(map, (m) => [m.x, m.z], x, z, 18)?.t); put(TransitForm.Flag, x, CURB_H, z, yaw, id); tally('stops of buses and streetcars'); if (/^ttc.(tram|bus)$/.test(id)) tally('stops without a line'); if (process.env.LIST) console.log([q.kind, r2(x), r2(z), q.name, id].join('\t')); }
  /** The street that a stop is called after; the map names one after the other half of its own street. */
  const crossing = (on: string, at: string | undefined, x: number, z: number): string | undefined => {
    const root = (n: string): string => n.replace(/^(Lower|Upper) /, '').replace(/ (West|East|North|South)$/, ''); if (!at || root(at) !== root(on)) return at; let best: string | undefined, d = 160;
    for (const n of streets.nodes) { const l = [...new Set(n.edges.map((i) => streets.edges[i]!).filter((e) => e.name && !e.elev).map((e) => e.name))], s = Math.hypot(n.x - x, n.z - z); if (s < d && l.some((e) => root(e) === root(on))) { const o = l.find((e) => root(e) !== root(on)); if (o) { d = s; best = o; } } } return best;
  };
  // shelters bear the name of their stop
  for (const [id, x, z, yaw] of streets.furniture) if (id === 'transit_shelter') { const q = near(calls, (s) => [s.x, s.z], x, z, 32), [on, at] = q?.name.split(' at ') ?? []; if (!q || !on) { tally('shelters without a stop'); continue; } const cross = crossing(on, at?.split(',')[0], x, z); put(TransitForm.Band, x, CURB_H, z, yaw, `band|${short(on)}${cross ? ` at ${short(cross)}` : ''}|${q.kind === 'streetcar' ? 'tram' : 'bus'}`); tally('shelters'); }
  // the subway: names over the stairs, and a box on a pole before every building with a way down; stairs that really lead down (realStairs) bring their own signs
  const real = realStairs();
  const nameOf = (n: string): string => n.replace(/ Station$/, ''), deep = (n: string): string => (/Queens Quay/.test(n) ? '|tram' : ''); // the streetcars stop underground there
  for (const [, x, z, yaw] of stairs) { const q = near(stations, (s) => [s.x, s.z], x, z, 6); if (!q) continue; const n = nameOf(q.name); put(TransitForm.Lintel, x, CURB_H, z, yaw, `lintel|${n}${deep(n)}`); put(TransitForm.Pylon, x, CURB_H, z, yaw, `pylon|${n}${deep(n)}`); tally('stairs to the subway'); }
  for (const q of stations) {
    if (near(stairs, (s) => [s[1], s[2]], q.x, q.z, 22) || near(real, (s) => [s.x, s.z], q.x, q.z, 40)) continue; let best: [number, number, number, number] | null = null, ex = q.x, ez = q.z;
    if (solid.inside(ex, ez)) { let d = 30; for (let i = 0; i < 48; i++) for (let r = 0.25; r < d; r += 0.25) { const x = q.x + Math.cos((i / 48) * Math.PI * 2) * r, z = q.z + Math.sin((i / 48) * Math.PI * 2) * r; if (!solid.inside(x, z) && land.inside(x, z)) { d = r; ex = x; ez = z; } } } // the map puts some doors inside the house: go out the shortest way
    for (let a = 0; a < 48; a++) for (let r = 1; r < 17; r += 0.6) { const t = (a / 48) * Math.PI * 2, x = ex + Math.cos(t) * r, z = ez + Math.sin(t) * r; if (best && r >= best[2]) break; if (!site.fits(x, z, 0.12, { lane: 0.12, wall: 0.42, kerb: 0.42 }) || way.body.at(x, z) < 255 || solid.crosses(ex + Math.cos(t) * Math.min(r, 1.2), ez + Math.sin(t) * Math.min(r, 1.2), x, z)) continue; const w = solid.near(x, z, 9), k = road.near(x, z, 14); best = [x, z, r, k.d < Infinity ? k.d : w.d]; }
    if (!best) { tally('entrances without room for a pole'); continue; } const [x, z] = best;
    // read from along the pavement: across the nearest kerb
    let dx = 0, dz = 1, kd = 1e9; for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2, d = road.ray(x, z, Math.cos(t), Math.sin(t), 16) ?? Infinity; if (d < kd) { kd = d; dx = Math.cos(t); dz = Math.sin(t); } }
    const yaw = yawOf(-dz, dx), n = nameOf(q.name); c.posts.push([SUBWAY_POLE, r3(x), r3(z), r2(yaw)]); site.claim(x, z, 0.45); c.stands(x, z, 0.06, 0, 3.6); c.stands(x, z, 0.42, 2.6, 3.6); put(TransitForm.Pole, x, CURB_H, z, r2(yaw), `pylon|${n}${deep(n)}`); tally('boxes of the subway on poles');
  }
  // round Union Station: panels on the wall, found by looking from the pavement
  const RAIL: [x: number, z: number, dx: number, dz: number, y: number, id: string][] = downtown<[x: number, z: number, dx: number, dz: number, y: number, id: string]>([
    [104, 193.9, -1, 0, 5.1, 'rail|Union Station|GO,VIA|3.6'], [-150, 193, 1, 0, 5.1, 'rail|Union Station|GO,UP,VIA|4.2'], [126, 366, 1, 0, 4.7, 'rail|Union Station|BUS,GO|4'], [-190, 209, 0, 1, 5.84, 'rail|UP Express|UP|2.6'], // between the rows of windows, over the string course
  ]);
  for (const [x, z, dx, dz, y, id] of RAIL) { const d = solid.ray(x, z, dx, dz, 30); if (d === Infinity || !land.inside(x, z)) { tally('panels without a wall'); continue; } put(TransitForm.Wall, x + dx * d, CURB_H + y, z + dz * d, yawOf(-dx, -dz), id); tally('panels of the railways'); }
  return out;
}
