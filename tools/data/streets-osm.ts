/**
 * Minimal OpenStreetMap PBF reader: decodes the city extract, keeps what touches the modelled area (everything) or the
 * harbour around it (water, shoreline and islands only), converts to world metres and caches the crop.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { PbfReader } from 'pbf';
import { toWorld } from '../../src/shared/geo-ref.ts';
import { RAW, ensureOsm, lonLatBox } from './streets-fetch.ts';
import { cropName } from '../lib/where.ts';

export type Tags = Record<string, string>;
export interface OsmNode { id: number; x: number; z: number; tags: Tags }
export interface OsmWay { id: number; tags: Tags; refs: number[] }
export interface OsmRel { id: number; tags: Tags; members: { t: 0 | 1 | 2; ref: number; role: string }[] }
export interface Osm {
  /** Tagged nodes only. */ nodes: OsmNode[];
  ways: OsmWay[];
  rels: OsmRel[];
  /** World position of every node used by a kept way. */ pos: Map<number, [number, number]>;
  way: Map<number, OsmWay>;
}

const VERSION = 4;
const NEAR = 260, WIDE = 7000;

interface Cache { nodes: [number, number, number, Tags][]; ways: [number, Tags, number[]][]; rels: [number, Tags, [number, number, string][]][]; pos: [number, number, number][] }

/** Tags that make a feature worth keeping well outside the world square: they shape the horizon across the harbour. */
function horizon(t: Tags): boolean {
  return !!(t.natural && /^(coastline|water|beach|sand|wetland|wood)$/.test(t.natural)) || t.place === 'island' || t.place === 'islet'
    || !!(t.man_made && /^(pier|breakwater|groyne)$/.test(t.man_made)) || t.waterway === 'riverbank' || t.waterway === 'dock' || t.water !== undefined;
}

function decode(path: string): Cache {
  const buf = readFileSync(path);
  const near = lonLatBox(NEAR), wide = lonLatBox(WIDE);
  const inBox = (la: number, lo: number, b: [number, number, number, number]) => la >= b[0] && la <= b[2] && lo >= b[1] && lo <= b[3];

  let cap = 1 << 24, n = 0;
  let ids = new Float64Array(cap), lat = new Float64Array(cap), lon = new Float64Array(cap);
  const grow = () => {
    cap *= 2;
    const a = new Float64Array(cap), b = new Float64Array(cap), c = new Float64Array(cap);
    a.set(ids); b.set(lat); c.set(lon); ids = a; lat = b; lon = c;
  };
  let sorted = true;
  const find = (id: number): number => {
    let lo = 0, hi = n - 1;
    while (lo <= hi) { const m = (lo + hi) >> 1, v = ids[m]!; if (v === id) return m; if (v < id) lo = m + 1; else hi = m - 1; }
    return -1;
  };

  const nodes: Cache['nodes'] = [], ways: Cache['ways'] = [], rels: Cache['rels'] = [];
  const keepRel: Cache['rels'] = [];
  const spareWays = new Map<number, [number, Tags, number[]]>(); // wide-area ways, wanted only if a kept relation uses them
  const keptWays = new Set<number>();

  const block = (data: Uint8Array) => {
    const strings: Uint8Array[] = [], cache: (string | undefined)[] = [];
    const dec = new TextDecoder();
    const str = (i: number) => (cache[i] ??= dec.decode(strings[i]));
    const groups: [number, number][] = [];
    let gran = 100, latOff = 0, lonOff = 0;
    const p = new PbfReader(data);
    p.readFields((tag, _r, q) => {
      if (tag === 1) q.readMessage((t, _x, s) => { if (t === 1) strings.push(s.readBytes()); }, null);
      else if (tag === 2) { const len = q.readVarint(); groups.push([q.pos, q.pos + len]); q.pos += len; }
      else if (tag === 17) gran = q.readVarint();
      else if (tag === 19) latOff = q.readVarint(true);
      else if (tag === 20) lonOff = q.readVarint(true);
    }, null);
    const scale = 1e-9;
    const tagsOf = (k: number[], v: number[]): Tags => { const t: Tags = {}; for (let i = 0; i < k.length; i++) t[str(k[i]!)] = str(v[i]!); return t; };
    for (const [s, e] of groups) {
      const g = new PbfReader(data.subarray(s, e));
      g.readFields((tag, _r, q) => {
        if (tag === 2) {
          const d = q.readMessage<{ id: number[]; la: number[]; lo: number[]; kv: number[] }>((t, o, m) => {
            if (t === 1) m.readPackedSVarint(o.id);
            else if (t === 8) m.readPackedSVarint(o.la);
            else if (t === 9) m.readPackedSVarint(o.lo);
            else if (t === 10) m.readPackedVarint(o.kv);
          }, { id: [], la: [], lo: [], kv: [] });
          let id = 0, la = 0, lo = 0, kp = 0;
          for (let i = 0; i < d.id.length; i++) {
            id += d.id[i]!; la += d.la[i]!; lo += d.lo[i]!;
            const LA = scale * (latOff + gran * la), LO = scale * (lonOff + gran * lo);
            if (n === cap) grow();
            if (n && ids[n - 1]! > id) sorted = false;
            ids[n] = id; lat[n] = LA; lon[n] = LO; n++;
            let tags: Tags | null = null;
            while (kp < d.kv.length && d.kv[kp] !== 0) { (tags ??= {})[str(d.kv[kp]!)] = str(d.kv[kp + 1]!); kp += 2; }
            kp++;
            if (tags && inBox(LA, LO, near)) { const [x, z] = toWorld(LA, LO); nodes.push([id, x, z, tags]); }
          }
        } else if (tag === 1) {
          const d = q.readMessage<{ id: number; la: number; lo: number; k: number[]; v: number[] }>((t, o, m) => {
            if (t === 1) o.id = m.readSVarint(); else if (t === 2) m.readPackedVarint(o.k); else if (t === 3) m.readPackedVarint(o.v);
            else if (t === 8) o.la = m.readSVarint(); else if (t === 9) o.lo = m.readSVarint();
          }, { id: 0, la: 0, lo: 0, k: [], v: [] });
          const LA = scale * (latOff + gran * d.la), LO = scale * (lonOff + gran * d.lo);
          if (n === cap) grow();
          if (n && ids[n - 1]! > d.id) sorted = false;
          ids[n] = d.id; lat[n] = LA; lon[n] = LO; n++;
          if (d.k.length && inBox(LA, LO, near)) { const [x, z] = toWorld(LA, LO); nodes.push([d.id, x, z, tagsOf(d.k, d.v)]); }
        } else if (tag === 3) {
          const w = q.readMessage<{ id: number; k: number[]; v: number[]; r: number[] }>((t, o, m) => {
            if (t === 1) o.id = m.readVarint(); else if (t === 2) m.readPackedVarint(o.k); else if (t === 3) m.readPackedVarint(o.v);
            else if (t === 8) m.readPackedSVarint(o.r);
          }, { id: 0, k: [], v: [], r: [] });
          let id = 0, nearHit = false, wideHit = false;
          const refs: number[] = new Array(w.r.length);
          for (let i = 0; i < w.r.length; i++) {
            id += w.r[i]!; refs[i] = id;
            if (!nearHit) {
              const j = find(id);
              if (j >= 0) { if (inBox(lat[j]!, lon[j]!, near)) nearHit = true; else if (!wideHit && inBox(lat[j]!, lon[j]!, wide)) wideHit = true; }
            }
          }
          if (!nearHit && !wideHit) return;
          const tags = tagsOf(w.k, w.v);
          if (nearHit || horizon(tags)) { ways.push([w.id, tags, refs]); keptWays.add(w.id); }
          else spareWays.set(w.id, [w.id, tags, refs]);
        } else if (tag === 4) {
          const r = q.readMessage<{ id: number; k: number[]; v: number[]; role: number[]; mem: number[]; ty: number[] }>((t, o, m) => {
            if (t === 1) o.id = m.readVarint(); else if (t === 2) m.readPackedVarint(o.k); else if (t === 3) m.readPackedVarint(o.v);
            else if (t === 8) m.readPackedVarint(o.role); else if (t === 9) m.readPackedSVarint(o.mem); else if (t === 10) m.readPackedVarint(o.ty);
          }, { id: 0, k: [], v: [], role: [], mem: [], ty: [] });
          let id = 0;
          const mem: [number, number, string][] = r.mem.map((d, i) => { id += d; return [r.ty[i]!, id, str(r.role[i]!)]; });
          rels.push([r.id, tagsOf(r.k, r.v), mem]);
        }
      }, null);
    }
  };

  let o = 0;
  while (o < buf.length) {
    const hl = buf.readUInt32BE(o); o += 4;
    const h = new PbfReader(buf.subarray(o, o + hl)).readFields<{ type: string; size: number }>((t, r, p) => { if (t === 1) r.type = p.readString(); else if (t === 3) r.size = p.readVarint(); }, { type: '', size: 0 });
    o += hl;
    if (h.type === 'OSMData') {
      const b = new PbfReader(buf.subarray(o, o + h.size)).readFields<{ raw?: Uint8Array; z?: Uint8Array }>((t, r, p) => { if (t === 1) r.raw = p.readBytes(); else if (t === 3) r.z = p.readBytes(); }, {});
      const data = b.raw ?? (b.z ? inflateSync(b.z) : null);
      if (!data) throw new Error('unsupported blob compression');
      block(data);
    }
    o += h.size;
  }
  if (!sorted) throw new Error('node ids are not sorted; lookup by bisection would be wrong');

  // relations: keep those with a kept member; pull in the other rings of multipolygons that matter
  for (const r of rels) {
    const [, tags, mem] = r;
    const hit = mem.some(([t, ref]) => t === 1 && keptWays.has(ref));
    if (!hit) continue;
    const kind = tags.type;
    if (kind !== 'multipolygon' && kind !== 'boundary' && kind !== 'restriction' && kind !== 'route' && kind !== 'site' && kind !== 'public_transport') continue;
    if (kind === 'boundary') continue;
    keepRel.push(r);
    if (kind === 'multipolygon') for (const [t, ref] of mem) if (t === 1 && !keptWays.has(ref)) { const w = spareWays.get(ref); if (w) { ways.push(w); keptWays.add(ref); } }
  }
  const pos: Cache['pos'] = [], seen = new Set<number>();
  for (const [, , refs] of ways) for (const id of refs) if (!seen.has(id)) {
    seen.add(id);
    const j = find(id);
    if (j >= 0) { const [x, z] = toWorld(lat[j]!, lon[j]!); pos.push([id, Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000]); }
  }
  for (const q of nodes) { q[1] = Math.round(q[1] * 1000) / 1000; q[2] = Math.round(q[2] * 1000) / 1000; }
  console.log(`OSM: ${n} nodes scanned, kept ${nodes.length} tagged nodes, ${ways.length} ways, ${keepRel.length} relations`);
  return { nodes, ways, rels: keepRel, pos };
}

export async function loadOsm(): Promise<Osm> {
  const path = await ensureOsm();
  const st = statSync(path), file = join(RAW, 'crop', cropName(`osm.v${VERSION}.${st.size}.json`));
  let c: Cache;
  if (existsSync(file)) c = JSON.parse(readFileSync(file, 'utf8')) as Cache;
  else {
    c = decode(path);
    mkdirSync(join(RAW, 'crop'), { recursive: true });
    writeFileSync(`${file}.part`, JSON.stringify(c));
    renameSync(`${file}.part`, file);
  }
  const ways = c.ways.map(([id, tags, refs]) => ({ id, tags, refs }));
  return {
    nodes: c.nodes.map(([id, x, z, tags]) => ({ id, x, z, tags })),
    ways, rels: c.rels.map(([id, tags, m]) => ({ id, tags, members: m.map(([t, ref, role]) => ({ t: t as 0 | 1 | 2, ref, role })) })),
    pos: new Map(c.pos.map(([id, x, z]) => [id, [x, z]])),
    way: new Map(ways.map((w) => [w.id, w])),
  };
}

/** Flat coordinates of a way; closed ways drop the repeated last point when `ring`. Missing nodes are skipped. */
export function wayLine(o: Osm, w: OsmWay, ring = false): number[] {
  const out: number[] = [];
  const m = ring && w.refs.length > 2 && w.refs[0] === w.refs[w.refs.length - 1] ? w.refs.length - 1 : w.refs.length;
  for (let i = 0; i < m; i++) { const p = o.pos.get(w.refs[i]!); if (p) out.push(p[0], p[1]); }
  return out;
}
export const isClosed = (w: OsmWay) => w.refs.length > 3 && w.refs[0] === w.refs[w.refs.length - 1];

/** Join member ways of a multipolygon into closed rings. Open chains (cut by the extract) are returned separately. */
export function assemble(o: Osm, ids: number[]): { rings: number[][]; open: number[][] } {
  const pool = ids.map((i) => o.way.get(i)).filter((w): w is OsmWay => !!w && w.refs.length > 1).map((w) => w.refs.slice());
  const rings: number[][] = [], open: number[][] = [];
  const toFlat = (refs: number[], closed: boolean) => { const out: number[] = []; const m = closed ? refs.length - 1 : refs.length; for (let i = 0; i < m; i++) { const p = o.pos.get(refs[i]!); if (p) out.push(p[0], p[1]); } return out; };
  while (pool.length) {
    let cur = pool.pop()!;
    for (let grown = true; grown && cur[0] !== cur[cur.length - 1];) {
      grown = false;
      for (let i = 0; i < pool.length; i++) {
        const q = pool[i]!, a = cur[0], b = cur[cur.length - 1];
        if (q[0] === b) cur = cur.concat(q.slice(1));
        else if (q[q.length - 1] === b) cur = cur.concat(q.slice(0, -1).reverse());
        else if (q[q.length - 1] === a) cur = q.slice(0, -1).concat(cur);
        else if (q[0] === a) cur = q.slice(1).reverse().concat(cur);
        else continue;
        pool.splice(i, 1); grown = true; break;
      }
    }
    if (cur[0] === cur[cur.length - 1] && cur.length > 3) rings.push(toFlat(cur, true)); else open.push(toFlat(cur, false));
  }
  return { rings, open };
}

if (import.meta.main) {
  const t = performance.now(), o = await loadOsm();
  console.log(`${((performance.now() - t) / 1000).toFixed(1)} s; nodes ${o.nodes.length}, ways ${o.ways.length}, rels ${o.rels.length}, pos ${o.pos.size}`);
  const count = new Map<string, number>();
  for (const w of o.ways) for (const k of ['highway', 'railway', 'natural', 'leisure', 'landuse', 'man_made', 'place', 'amenity', 'waterway', 'water']) if (w.tags[k]) { const s = `${k}=${w.tags[k]}`; count.set(s, (count.get(s) ?? 0) + 1); }
  console.log([...count].sort((a, b) => b[1] - a[1]).slice(0, 120).map(([k, v]) => `${k}:${v}`).join('  '));
  const nc = new Map<string, number>();
  for (const w of o.nodes) for (const k of ['highway', 'railway', 'natural', 'amenity', 'public_transport', 'emergency', 'crossing', 'traffic_signals', 'barrier', 'man_made', 'tourism']) if (w.tags[k]) { const s = `${k}=${w.tags[k]}`; nc.set(s, (nc.get(s) ?? 0) + 1); }
  console.log([...nc].sort((a, b) => b[1] - a[1]).slice(0, 90).map(([k, v]) => `${k}:${v}`).join('  '));
}
