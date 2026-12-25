/**
 * Minimal OpenStreetMap PBF reader for the buildings bake: decodes the city extract, keeps what touches the modelled
 * square and caches the crop as JSON (data/raw/buildings/osm-crop.json) so later runs start in milliseconds.
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { inflateSync } from 'node:zlib';
import { PbfReader } from 'pbf';
import { toWorld, WORLD } from '../../src/shared/geo-ref.ts';
import { cropName } from '../lib/where.ts';

export type Tags = Record<string, string>;
/** Tagged node in world metres. */
export interface OsmNode { id: number; x: number; z: number; tags: Tags }
/** pts is flat [x,z,…]; closed ways repeat the first point. */
export interface OsmWay { id: number; pts: number[]; closed: boolean; tags: Tags }
export interface OsmMember { type: 'n' | 'w' | 'r'; ref: number; role: string }
export interface OsmRelation { id: number; tags: Tags; members: OsmMember[] }
export interface OsmCrop { stamp: string; nodes: OsmNode[]; ways: OsmWay[]; relations: OsmRelation[] }

/** Extra metres kept around WORLD so ways crossing the border stay whole. */
const MARGIN = 160;
const r2 = (v: number) => Math.round(v * 1000) / 1000;

export function loadOsm(pbfPath: string, cachePath: string): OsmCrop {
  cachePath = cropName(cachePath);
  const stamp = `v3:${statSync(pbfPath).size}:${MARGIN}`;
  if (existsSync(cachePath)) {
    const c = JSON.parse(readFileSync(cachePath, 'utf8')) as OsmCrop;
    if (c.stamp === stamp) return c;
  }
  const crop = decode(pbfPath, stamp);
  mkdirSync(dirname(cachePath), { recursive: true });
  const tmp = `${cachePath}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(crop));
  renameSync(tmp, cachePath);
  return crop;
}

function* blobs(path: string): Generator<{ type: string; data: Uint8Array }> {
  const fd = openSync(path, 'r'), size = statSync(path).size;
  const read = (n: number, at: number) => { const b = Buffer.alloc(n); readSync(fd, b, 0, n, at); return b; };
  try {
    for (let pos = 0; pos < size;) {
      const hl = read(4, pos).readUInt32BE(0);
      const h = new PbfReader(read(hl, pos + 4));
      let type = '', len = 0, f = 0;
      while ((f = h.nextField())) { if (f === 1) type = h.readString(); else if (f === 3) len = h.readVarint(); else h.skip(h.type); }
      const body = new PbfReader(read(len, pos + 4 + hl));
      let data: Uint8Array | null = null;
      while ((f = body.nextField())) {
        if (f === 1) data = body.readBytes();
        else if (f === 3) data = inflateSync(body.readBytes());
        else body.skip(body.type);
      }
      if (!data) throw new Error('unsupported OSM blob compression');
      yield { type, data };
      pos += 4 + hl + len;
    }
  } finally { closeSync(fd); }
}

function decode(path: string, stamp: string): OsmCrop {
  const inside = (x: number, z: number) => x > WORLD.minX - MARGIN && x < WORLD.maxX + MARGIN && z > WORLD.minZ - MARGIN && z < WORLD.maxZ + MARGIN;
  const nodes: OsmNode[] = [], ways: OsmWay[] = [], relations: OsmRelation[] = [];
  // every node position, sorted by id as the format guarantees; ways look theirs up by bisection
  let ids = new Float64Array(1 << 22), px = new Float32Array(1 << 22), pz = new Float32Array(1 << 22), n = 0;
  const keep = new Set<number>(); // ways that touch the square, for relation membership
  const find = (id: number) => {
    let a = 0, b = n - 1;
    while (a <= b) { const m = (a + b) >> 1, v = ids[m]!; if (v === id) return m; if (v < id) a = m + 1; else b = m - 1; }
    return -1;
  };
  const dec = new TextDecoder();
  for (const { type, data } of blobs(path)) {
    if (type !== 'OSMData') continue;
    const p = new PbfReader(data);
    const strings: string[] = [], groups: [number, number][] = [];
    let gran = 100, lat0 = 0, lon0 = 0, f = 0;
    while ((f = p.nextField())) {
      if (f === 1) {
        const end = p.readVarint() + p.pos;
        let g = 0;
        while ((g = p.nextField(end))) { if (g === 1) strings.push(dec.decode(p.readBytes())); else p.skip(p.type); }
      } else if (f === 2) { const l = p.readVarint(); groups.push([p.pos, p.pos + l]); p.pos += l; }
      else if (f === 17) gran = p.readVarint();
      else if (f === 19) lat0 = p.readVarint(true);
      else if (f === 20) lon0 = p.readVarint(true);
      else p.skip(p.type);
    }
    const S = (i: number) => strings[i]!;
    for (const [start, end] of groups) {
      p.pos = start;
      while (p.pos < end && (f = p.nextField(end))) {
        if (f === 2) { // DenseNodes
          const e = p.readVarint() + p.pos;
          let I: number[] = [], La: number[] = [], Lo: number[] = [], kv: number[] = [], g = 0;
          while ((g = p.nextField(e))) {
            if (g === 1) I = p.readPackedSVarint(); else if (g === 8) La = p.readPackedSVarint(); else if (g === 9) Lo = p.readPackedSVarint(); else if (g === 10) kv = p.readPackedVarint(); else p.skip(p.type);
          }
          if (n + I.length > ids.length) {
            const cap = ids.length * 2, a = new Float64Array(cap), b = new Float32Array(cap), c = new Float32Array(cap);
            a.set(ids); b.set(px); c.set(pz); ids = a; px = b; pz = c;
          }
          let id = 0, la = 0, lo = 0, k = 0;
          for (let i = 0; i < I.length; i++) {
            id += I[i]!; la += La[i]!; lo += Lo[i]!;
            const [x, z] = toWorld((lat0 + gran * la) * 1e-9, (lon0 + gran * lo) * 1e-9);
            ids[n] = id; px[n] = x; pz[n] = z; n++;
            let tags: Tags | null = null;
            while (k < kv.length && kv[k] !== 0) { if (inside(x, z)) (tags ??= {})[S(kv[k]!)] = S(kv[k + 1]!); k += 2; }
            k++;
            if (tags) nodes.push({ id, x: r2(x), z: r2(z), tags });
          }
        } else if (f === 3) { // Way
          const e = p.readVarint() + p.pos;
          let id = 0, K: number[] = [], V: number[] = [], R: number[] = [], g = 0;
          while ((g = p.nextField(e))) { if (g === 1) id = p.readVarint(); else if (g === 2) K = p.readPackedVarint(); else if (g === 3) V = p.readPackedVarint(); else if (g === 8) R = p.readPackedSVarint(); else p.skip(p.type); }
          const pts: number[] = [];
          let ref = 0, hit = false, first = 0;
          for (let i = 0; i < R.length; i++) {
            ref += R[i]!;
            if (!i) first = ref;
            const at = find(ref);
            if (at < 0) continue;
            pts.push(r2(px[at]!), r2(pz[at]!));
            hit ||= inside(px[at]!, pz[at]!);
          }
          if (!hit) continue;
          keep.add(id);
          const tags: Tags = {};
          for (let i = 0; i < K.length; i++) tags[S(K[i]!)] = S(V[i]!);
          ways.push({ id, pts, closed: R.length > 3 && ref === first, tags });
        } else if (f === 4) { // Relation
          const e = p.readVarint() + p.pos;
          let id = 0, K: number[] = [], V: number[] = [], ro: number[] = [], M: number[] = [], T: number[] = [], g = 0;
          while ((g = p.nextField(e))) { if (g === 1) id = p.readVarint(); else if (g === 2) K = p.readPackedVarint(); else if (g === 3) V = p.readPackedVarint(); else if (g === 8) ro = p.readPackedVarint(); else if (g === 9) M = p.readPackedSVarint(); else if (g === 10) T = p.readPackedVarint(); else p.skip(p.type); }
          const members: OsmMember[] = [];
          let ref = 0, hit = false;
          for (let i = 0; i < M.length; i++) {
            ref += M[i]!;
            const type = (['n', 'w', 'r'] as const)[T[i]!]!;
            if (type === 'w' && keep.has(ref)) hit = true;
            members.push({ type, ref, role: S(ro[i]!) });
          }
          if (!hit) continue;
          const tags: Tags = {};
          for (let i = 0; i < K.length; i++) tags[S(K[i]!)] = S(V[i]!);
          if (tags.type === 'route' || tags.type === 'boundary' || tags.type === 'restriction') continue;
          relations.push({ id, tags, members });
        } else p.skip(p.type);
      }
    }
  }
  return { stamp, nodes, ways, relations };
}
