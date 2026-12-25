/**
 * Checks public/data/buildings.json against the contract in src/shared/city-types.ts.
 *   bun tools/data/buildings-validate.ts [file]      exit code 1 and a list of problems if anything is off
 */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import type { BuildingsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { bounds, inRing, isSimple, ringArea, signedArea } from './buildings-geom.ts';
import { baked } from '../lib/where.ts';

const KINDS = new Set(['cafe', 'restaurant', 'fastfood', 'bar', 'fashion', 'grocery', 'convenience', 'pharmacy', 'bank', 'beauty', 'electronics', 'books', 'jewelry', 'home', 'bakery', 'gym', 'hotel', 'office', 'theatre', 'cannabis', 'gallery', 'other']);

export interface Verdict { errors: string[]; warnings: string[]; stats: Record<string, number> }

export function validate(f: BuildingsFile): Verdict {
  const errors: string[] = [], warnings: string[] = [];
  const bad = (m: string) => { if (errors.length < 60) errors.push(m); else if (errors.length === 60) errors.push('…more'); };
  const soft = (m: string) => { if (warnings.length < 40) warnings.push(m); };
  if (f.version !== 1) bad('version must be 1');
  if (!f.attribution) bad('attribution missing');
  let edges = 0, holes = 0, verts = 0;
  const M = 60;
  f.buildings.forEach((b, i) => {
    const id = `#${i} ${b.name ?? ''}`;
    const rings = [b.outer, ...(b.holes ?? [])];
    for (const [k, r] of rings.entries()) {
      if (r.length % 2 || r.length < 6) { bad(`${id} ring ${k} has ${r.length / 2} vertices`); continue; }
      if (!r.every(Number.isFinite)) { bad(`${id} ring ${k} has non-finite numbers`); continue; }
      const a = signedArea(r);
      if (k === 0 ? a >= 0 : a <= 0) bad(`${id} ring ${k} is wound the wrong way (area ${a.toFixed(2)})`);
      if (Math.abs(a) < (k ? 0.5 : 1)) bad(`${id} ring ${k} is a sliver (${Math.abs(a).toFixed(2)} m²)`);
      if (!isSimple(r)) bad(`${id} ring ${k} crosses itself near ${r[0]}, ${r[1]}`);
      for (let j = 0; j < r.length; j += 2) if (Math.hypot(r[(j + 2) % r.length]! - r[j]!, r[(j + 3) % r.length]! - r[j + 1]!) < 0.05) { bad(`${id} ring ${k} has a zero-length edge`); break; }
      if (k && !inRing(r[0]!, r[1]!, b.outer)) soft(`${id} hole ${k} touches or leaves the outline`);
      verts += r.length / 2; edges += r.length / 2;
    }
    holes += b.holes?.length ?? 0;
    const [x0, z0, x1, z1] = bounds(b.outer);
    if (x1 < WORLD.minX - M || x0 > WORLD.maxX + M || z1 < WORLD.minZ - M || z0 > WORLD.maxZ + M) bad(`${id} lies outside the world`);
    if (!(Number.isFinite(b.y0) && Number.isFinite(b.y1)) || b.y1 <= b.y0 + 0.2) bad(`${id} has y0 ${b.y0}, y1 ${b.y1}`);
    if (b.y0 < -8 || b.y1 > 560) bad(`${id} height out of range`);
    if (!Number.isInteger(b.style) || b.style < 0 || b.style > 13) bad(`${id} style ${b.style}`);
    if (![0, 1, 2].includes(b.tier)) bad(`${id} tier ${b.tier}`);
    if (b.tier === 0 && b.y0 > 0) soft(`${id} is a body but floats at ${b.y0}`);
    if (![0, 1, 2, 3, 4].includes(b.roof)) bad(`${id} roof ${b.roof}`);
    if (!Number.isInteger(b.seed) || b.seed < 0 || b.seed > 65535) bad(`${id} seed ${b.seed}`);
    if (!Number.isInteger(b.use) || b.use < 0 || b.use > 5) bad(`${id} use ${b.use}`);
    for (const [n, c] of [['wall', b.wall], ['glass', b.glass], ['trim', b.trim]] as const) if (c?.length !== 3 || !c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)) bad(`${id} ${n} colour ${c}`);
    if (!(b.floorH >= 2.2 && b.floorH <= 12) || !(b.groundH >= 2.2 && b.groundH <= 26)) bad(`${id} storeys ${b.floorH}/${b.groundH}`);
    if (!(b.bayW >= 0.8 && b.bayW <= 14) || !(b.balcony >= 0 && b.balcony <= 1)) bad(`${id} bay ${b.bayW} balcony ${b.balcony}`);
    const n = b.outer.length / 2, seen = new Set<number>();
    for (const e of b.frontage) { if (!Number.isInteger(e) || e < 0 || e >= n) bad(`${id} frontage edge ${e} of ${n}`); if (seen.has(e)) bad(`${id} frontage edge ${e} twice`); seen.add(e); }
    if (b.frontage.length && b.y0 > 0.5) bad(`${id} has street frontage but starts at ${b.y0}`);
    if (b.crest) {
      const c = b.crest, ys = c.filter((_, k) => k % 3 === 1); if (c.length !== n * 3 || !c.every(Number.isFinite)) bad(`${id} crest has ${c.length} numbers for ${n} corners`); if (b.holes || b.roof) bad(`${id} has a crest and holes or a pitched roof`);
      if (ys.some((y) => y < b.y0 - 0.01 || y > b.y1 + 0.01)) bad(`${id} crest leaves ${b.y0}..${b.y1}`);
      const a = signedArea(c.filter((_, k) => k % 3 !== 1)); if (a > 0.01) bad(`${id} crest is wound the wrong way (${a.toFixed(1)})`);
    }
    if (b.foot && (b.foot.length !== n || b.foot.some((y, k) => !(y >= b.y0 - 0.01 && y <= (b.crest?.[k * 3 + 1] ?? b.y1) + 0.01)))) bad(`${id} foot does not fit`);
  });
  const rows = new Map<string, { u0: number; u1: number; name: string }[]>();
  let real = 0;
  f.shops.forEach((s, i) => {
    const id = `shop #${i} ${s.name}`, b = f.buildings[s.b];
    if (!s.name) bad(`${id} has no name`);
    if (!KINDS.has(s.kind)) bad(`${id} kind ${s.kind}`);
    if (!b) return bad(`${id} building ${s.b}`);
    const n = b.outer.length / 2;
    if (!Number.isInteger(s.e) || s.e < 0 || s.e >= n) return bad(`${id} edge ${s.e} of ${n}`);
    if (!b.frontage.includes(s.e)) bad(`${id} is not on a frontage edge`);
    const j = ((s.e + 1) % n) * 2, L = Math.hypot(b.outer[j]! - b.outer[s.e * 2]!, b.outer[j + 1]! - b.outer[s.e * 2 + 1]!);
    if (!(s.u0 >= 0 && s.u1 <= L + 0.011 && s.u1 - s.u0 >= 3)) bad(`${id} spans ${s.u0}..${s.u1} on an edge of ${L.toFixed(2)}`);
    if (s.u1 - s.u0 > 14) soft(`${id} is ${(s.u1 - s.u0).toFixed(1)} m wide`);
    const k = `${s.b}/${s.e}`, l = rows.get(k) ?? [];
    for (const o of l) if (s.u0 < o.u1 - 1e-6 && o.u0 < s.u1 - 1e-6) bad(`${id} overlaps ${o.name}`);
    l.push(s); rows.set(k, l);
    if (s.real) real++;
  });
  let footprint = 0;
  for (const b of f.buildings) if (b.y0 < 0.5) footprint += ringArea(b.outer);
  return { errors, warnings, stats: { records: f.buildings.length, wallEdges: edges, holes, vertices: verts, shops: f.shops.length, realShops: real, inventedShops: f.shops.length - real, footprintHa: Math.round(footprint / 100) / 100, frontageEdges: f.buildings.reduce((a, b) => a + b.frontage.length, 0), named: f.buildings.filter((b) => b.name).length, tallest: Math.max(...f.buildings.map((b) => b.y1)) } };
}

if (import.meta.main) {
  const path = resolve(process.argv[2] ?? baked('buildings.json'));
  const v = validate(JSON.parse(await Bun.file(path).text()) as BuildingsFile);
  console.log(path, `${(statSync(path).size / 1e6).toFixed(2)} MB`);
  console.log(v.stats);
  for (const w of v.warnings) console.log('warn ', w);
  for (const e of v.errors) console.log('ERROR', e);
  console.log(v.errors.length ? `${v.errors.length} errors` : 'valid');
  process.exit(v.errors.length ? 1 : 0);
}
