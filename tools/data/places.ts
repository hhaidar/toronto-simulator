/**
 * Brings what the districts have found out (tools/data/places/<district>.ts) into a city that is baked already.
 *
 *   bun tools/data/places.ts                         changes public/data/buildings.json; running it again changes nothing. After it: bun tools/signs/build.ts
 *   bun tools/data/places.ts --list x0 z0 x1 z1      prints the houses and shops of a rectangle as they stand there, one house a line, and changes nothing
 *
 * The shops are laid out twice, without the districts and with them, and only walls where the two differ are touched: so nothing moves on a street nobody has
 * written about. A wall whose shops are not what the first run gives was laid out by hand; it stays as it is and is named here, and `fronts` can change it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FacadeStyle, type BuildingRec, type BuildingsFile, type ShopRec } from '../../src/shared/city-types.ts';
import { lookOf } from '../signs/brands.ts';
import { giveGrounds } from './buildings-landmarks.ts';
import { loadOsm } from './buildings-osm.ts';
import { findFrontage, publicStreets, type Street } from './buildings-shops.ts';
import { OSM_PBF, RAW } from './buildings-source.ts';
import { validate } from './buildings-validate.ts';
import { DISTRICTS } from './places/all.ts';
import type { District } from './places/types.ts';
import { shopDoor } from '../../src/shared/shops.ts';
import { businesses, layoutShops } from './shops-real.ts';

const wallKey = (s: ShopRec): string => `${s.b}:${s.e}`;
const middle = (f: BuildingsFile, s: ShopRec): [number, number] => { const o = f.buildings[s.b]!.outer, i = s.e * 2, j = (i + 2) % o.length, L = Math.hypot(o[j]! - o[i]!, o[j + 1]! - o[i + 1]!) || 1, u = (s.u0 + s.u1) / 2 / L; return [o[i]! + (o[j]! - o[i]!) * u, o[i + 1]! + (o[j + 1]! - o[i + 1]!) * u]; };

/** The shops as the lists and the hand tables put them on the walls, with these districts. The file stays as it is. */
function laid(f: BuildingsFile, streets: Street[], more: readonly District[]): ShopRec[] {
  const g = structuredClone(f), kept = g.buildings.map((b) => b.frontage), { shops } = layoutShops(g.buildings, streets, findFrontage(g.buildings, streets), businesses(() => {}, more)); g.buildings.forEach((b, i) => { b.frontage = kept[i]!; });
  g.shops = shops.filter((s) => { const w = g.buildings[s.b]!.frontage; return !w || w.includes(s.e); }); giveGrounds(g); return g.shops;
}
const byWall = (l: readonly ShopRec[]): Map<string, ShopRec[]> => { const m = new Map<string, ShopRec[]>(); for (const s of l) { const q = m.get(wallKey(s)); if (q) q.push(s); else m.set(wallKey(s), [s]); } for (const q of m.values()) q.sort((a, b) => a.u0 - b.u0); return m; };
const same = (a: readonly ShopRec[] | undefined, b: readonly ShopRec[] | undefined): boolean => (a?.length ?? 0) === (b?.length ?? 0) && (a ?? []).every((s, i) => { const t = b![i]!; return s.name === t.name && s.kind === t.kind && s.type === t.type && s.real === t.real && Math.abs(s.u0 - t.u0) < 0.011 && Math.abs(s.u1 - t.u1) < 0.011; });

/** Beginning of a front from which its door comes to lie on this side. */
const doorAt = (s: ShopRec, side: 'l' | 'm' | 'r'): number => { const w = s.u1 - s.u0, on = (u0: number) => { const k = (shopDoor({ ...s, u0 }).u - u0) / (s.u1 - u0); return k < 0.4 ? 'l' : k > 0.6 ? 'r' : 'm'; }; return [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => Math.round((s.u0 + k / 10) * 100) / 100).find((u) => u >= 0 && w > 2 && on(u) === side) ?? s.u0; };

export function places(f: BuildingsFile, streets: Street[], districts: readonly District[], log: (m: string) => void = () => {}): void {
  const before = laid(f, streets, []); let n = 0;
  for (const d of districts) for (const q of d.houses) {
    const y0 = q.y0 ?? 0, b = f.buildings.find((r) => r.osm === q.osm && Math.abs(r.y0 - y0) < 0.5 && r.outer.some((_, i) => i % 2 === 0 && Math.hypot(r.outer[i]! - q.at[0], r.outer[i + 1]! - q.at[1]) < 0.06)); if (!b) { log(`NOT FOUND: house ${q.osm} at ${q.at} from ${y0} m up (${d.name})`); continue; }
    const top = b.y1; if (q.set.y1 !== undefined && Math.abs(q.set.y1 - top) > 0.01 && f.buildings.some((r) => r !== b && r.osm === b.osm && Math.abs(r.y0 - top) < 0.05)) { log(`LEFT AS IT IS: another part stands on ${q.osm} at ${q.at}; its height cannot change by itself`); continue; }
    if (Object.entries(q.set).some(([k, v]) => JSON.stringify(b[k as keyof BuildingRec]) !== JSON.stringify(v))) n++; Object.assign(b, q.set);
  }
  const now = byWall(f.shops), a = byWall(before), z = byWall(laid(f, streets, districts)), swap = new Map<string, ShopRec[]>(), hand: string[] = [];
  for (const k of new Set([...a.keys(), ...z.keys()])) { if (same(a.get(k), z.get(k)) || same(now.get(k), z.get(k))) continue; if (same(now.get(k), a.get(k))) swap.set(k, z.get(k) ?? []); else hand.push(k); }
  const put = new Set<string>(), out: ShopRec[] = []; for (const s of f.shops) { const k = wallKey(s), l = swap.get(k); if (!l) out.push(s); else if (!put.has(k)) { put.add(k); out.push(...l); } } for (const [k, l] of swap) if (!put.has(k)) out.push(...l); f.shops = out;
  let own = 0; for (const d of districts) for (const q of d.fronts) {
    const far = (s: ShopRec) => { const [x, y] = middle(f, s); return Math.hypot(x - q.at[0], y - q.at[1]); }, near = f.shops.filter((s) => far(s) < 6).sort((a, b) => far(a) - far(b)), s = near.find((t) => t.name === q.was); if (!s) { if (!q.gone && !near.some((t) => t.name === (q.name ?? q.was))) log(`NOT FOUND: ${q.was} at ${q.at} (${d.name})`); continue; }
    if (q.gone) { f.shops.splice(f.shops.indexOf(s), 1); own++; continue; } const t = { ...s, name: q.name ?? s.name, kind: q.kind ?? s.kind, type: q.type ?? s.type, ...(q.u && { u0: q.u[0], u1: q.u[1] }) } as ShopRec; if (q.door) t.u0 = doorAt(t, q.door); if (JSON.stringify(t) !== JSON.stringify(s)) own++; Object.assign(s, t);
  }
  log(`districts: ${n} houses, ${swap.size} walls with other shops, ${own} fronts changed; ${f.shops.length} shops`);
  for (const k of hand) { const [b, e] = k.split(':').map(Number) as [number, number]; log(`LAID OUT BY HAND, left as it is (use \`fronts\`): wall ${k} at ${f.buildings[b]!.outer.slice(e * 2, e * 2 + 2)}: ${(now.get(k) ?? []).map((s) => s.name).join(', ')}; the lists would give ${(z.get(k) ?? []).map((s) => s.name).join(', ')}`); }
}

const STYLE = Object.fromEntries(Object.entries(FacadeStyle).map(([k, v]) => [v, k])), hex = (c: readonly number[]): string => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
/** One line for every house that touches the ground in a rectangle: how it looks, and who is behind which wall. */
function table(f: BuildingsFile, streets: Street[], [x0, z0, x1, z1]: number[]): string[] {
  const street = new Map<string, string>(), kept = f.buildings.map((b) => b.frontage); for (const e of findFrontage(f.buildings, streets).edges) street.set(`${e.b}:${e.e}`, streets[e.street]!.name); f.buildings.forEach((b, i) => { b.frontage = kept[i]!; });
  const by = new Map<number, ShopRec[]>(); for (const s of f.shops) by.set(s.b, [...(by.get(s.b) ?? []), s]);
  return f.buildings.flatMap((b, i) => { const [x, z] = b.outer as [number, number]; if (b.y0 > 0.5 || x < Math.min(x0!, x1!) || x > Math.max(x0!, x1!) || z < Math.min(z0!, z1!) || z > Math.max(z0!, z1!)) return []; const top = Math.max(b.y1, ...f.buildings.filter((r) => r.osm && r.osm === b.osm).map((r) => r.y1));
    return [`${b.osm ?? '-'} at ${x},${z} | ${b.name ?? ''} | ${b.y1.toFixed(1)} m${top > b.y1 + 0.5 ? `, with what stands on it ${top.toFixed(1)}` : ''} | ${STYLE[b.style]} wall ${hex(b.wall)} trim ${hex(b.trim)} glass ${hex(b.glass)} | ${(by.get(i) ?? []).map((s) => { const [a, c] = middle(f, s); return `${street.get(wallKey(s)) ?? '?'}: "${s.name}" ${s.type ?? s.kind}${s.real ? '' : ' (invented)'}${lookOf(s.name) ? ' [own sign]' : ''} ${(s.u1 - s.u0).toFixed(1)} m at ${a.toFixed(0)},${c.toFixed(0)}`; }).join('; ') || (b.frontage.length ? 'no shop' : 'not on a street')}`]; });
}

if (import.meta.main) {
  const path = resolve(import.meta.dir, '../../public/data/buildings.json'), f = JSON.parse(readFileSync(path, 'utf8')) as BuildingsFile, streets = publicStreets(loadOsm(OSM_PBF, join(RAW, 'osm-crop.json'))), i = process.argv.indexOf('--list');
  if (i > 0) console.log(table(f, streets, process.argv.slice(i + 1, i + 5).map(Number)).join('\n'));
  else { places(f, streets, DISTRICTS, console.log); const v = validate(f); for (const e of v.errors) console.log('ERROR', e); if (v.errors.length) process.exit(1); const t = JSON.stringify(f); if (t !== readFileSync(path, 'utf8')) { writeFileSync(path, t); console.log(`wrote ${path}`); } else console.log('nothing to change'); }
}
