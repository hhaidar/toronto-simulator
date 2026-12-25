/** Reads the OpenStreetMap extract once and keeps what tools/data/harbour.ts needs, in world metres. */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PbfReader } from 'pbf';
import { toWorld } from '../../src/shared/geo-ref.ts';

export type Tags = Record<string, string>;
export interface Way { id: number; pts: number[]; closed: boolean; tags: Tags }
export interface Area { tags: Tags; rings: number[][] }
export interface Crop { ways: Way[]; areas: Area[]; points: { x: number; z: number; tags: Tags }[]; /** relations of type route that `want` asks for, with their stops inside the box */ routes: { tags: Tags; stops: [x: number, z: number][] }[] }

function* blobs(path: string): Generator<Uint8Array> {
  const fd = openSync(path, 'r'), size = statSync(path).size, read = (n: number, at: number) => { const b = Buffer.alloc(n); readSync(fd, b, 0, n, at); return b; };
  try {
    for (let pos = 0; pos < size;) {
      const hl = read(4, pos).readUInt32BE(0), h = new PbfReader(read(hl, pos + 4)); let type = '', len = 0, f = 0;
      while ((f = h.nextField())) { if (f === 1) type = h.readString(); else if (f === 3) len = h.readVarint(); else h.skip(h.type); }
      const body = new PbfReader(read(len, pos + 4 + hl)); let data: Uint8Array | null = null;
      while ((f = body.nextField())) { if (f === 1) data = body.readBytes(); else if (f === 3) data = inflateSync(body.readBytes()); else body.skip(body.type); }
      if (type === 'OSMData' && data) yield data; pos += 4 + hl + len;
    }
  } finally { closeSync(fd); }
}

/** `want` decides by tags; relations of type multipolygon become areas with all their rings, routes keep their stops. */
export function readOsm(path: string, box: [number, number, number, number], want: (t: Tags, kind: 'n' | 'w' | 'r') => boolean): Crop {
  let ids = new Float64Array(1 << 23), px = new Float32Array(1 << 23), pz = new Float32Array(1 << 23), n = 0; const dec = new TextDecoder();
  const inside = (x: number, z: number) => x > box[0] && z > box[1] && x < box[2] && z < box[3];
  const find = (id: number) => { let a = 0, b = n - 1; while (a <= b) { const m = (a + b) >> 1, v = ids[m]!; if (v === id) return m; if (v < id) a = m + 1; else b = m - 1; } return -1; };
  const ways: Way[] = [], points: Crop['points'] = [], areas: Area[] = [], routes: Crop['routes'] = [], byId = new Map<number, number[]>(), later: { tags: Tags; outer: number[]; inner: number[] }[] = [];
  for (const data of blobs(path)) {
    const p = new PbfReader(data), strings: string[] = [], groups: [number, number][] = []; let gran = 100, lat0 = 0, lon0 = 0, f = 0;
    while ((f = p.nextField())) {
      if (f === 1) { const end = p.readVarint() + p.pos; let g = 0; while ((g = p.nextField(end))) { if (g === 1) strings.push(dec.decode(p.readBytes())); else p.skip(p.type); } }
      else if (f === 2) { const l = p.readVarint(); groups.push([p.pos, p.pos + l]); p.pos += l; } else if (f === 17) gran = p.readVarint(); else if (f === 19) lat0 = p.readVarint(true); else if (f === 20) lon0 = p.readVarint(true); else p.skip(p.type);
    }
    const tagsOf = (K: number[], V: number[]) => { const t: Tags = {}; for (let i = 0; i < K.length; i++) t[strings[K[i]!]!] = strings[V[i]!]!; return t; };
    for (const [start, end] of groups) {
      p.pos = start;
      while (p.pos < end && (f = p.nextField(end))) {
        if (f === 2) {
          const e = p.readVarint() + p.pos; let I: number[] = [], La: number[] = [], Lo: number[] = [], kv: number[] = [], g = 0;
          while ((g = p.nextField(e))) { if (g === 1) I = p.readPackedSVarint(); else if (g === 8) La = p.readPackedSVarint(); else if (g === 9) Lo = p.readPackedSVarint(); else if (g === 10) kv = p.readPackedVarint(); else p.skip(p.type); }
          if (n + I.length > ids.length) { const c = ids.length * 2, a = new Float64Array(c), b = new Float32Array(c), d = new Float32Array(c); a.set(ids); b.set(px); d.set(pz); ids = a; px = b; pz = d; }
          let id = 0, la = 0, lo = 0, k = 0;
          for (let i = 0; i < I.length; i++) {
            id += I[i]!; la += La[i]!; lo += Lo[i]!; const [x, z] = toWorld((lat0 + gran * la) * 1e-9, (lon0 + gran * lo) * 1e-9); ids[n] = id; px[n] = x; pz[n] = z; n++;
            let t: Tags | null = null; while (k < kv.length && kv[k] !== 0) { if (inside(x, z)) (t ??= {})[strings[kv[k]!]!] = strings[kv[k + 1]!]!; k += 2; } k++;
            if (t && want(t, 'n')) points.push({ x, z, tags: t });
          }
        } else if (f === 3) {
          const e = p.readVarint() + p.pos; let id = 0, K: number[] = [], V: number[] = [], R: number[] = [], g = 0;
          while ((g = p.nextField(e))) { if (g === 1) id = p.readVarint(); else if (g === 2) K = p.readPackedVarint(); else if (g === 3) V = p.readPackedVarint(); else if (g === 8) R = p.readPackedSVarint(); else p.skip(p.type); }
          const pts: number[] = []; let ref = 0, hit = false, first = 0;
          for (let i = 0; i < R.length; i++) { ref += R[i]!; if (!i) first = ref; const at = find(ref); if (at < 0) continue; pts.push(px[at]!, pz[at]!); hit ||= inside(px[at]!, pz[at]!); }
          if (!hit) continue; byId.set(id, pts); const t = tagsOf(K, V); if (want(t, 'w')) ways.push({ id, pts, closed: R.length > 3 && ref === first, tags: t });
        } else if (f === 4) {
          const e = p.readVarint() + p.pos; let K: number[] = [], V: number[] = [], ro: number[] = [], M: number[] = [], T: number[] = [], g = 0;
          while ((g = p.nextField(e))) { if (g === 2) K = p.readPackedVarint(); else if (g === 3) V = p.readPackedVarint(); else if (g === 8) ro = p.readPackedVarint(); else if (g === 9) M = p.readPackedSVarint(); else if (g === 10) T = p.readPackedVarint(); else p.skip(p.type); }
          const t = tagsOf(K, V); if ((t.type !== 'multipolygon' && t.type !== 'route') || !want(t, 'r')) continue;
          if (t.type === 'route') {
            const stops: [number, number][] = []; let ref = 0; for (let i = 0; i < M.length; i++) { ref += M[i]!; if (!/stop|platform/.test(strings[ro[i]!]!)) continue; const at = T[i] === 0 ? find(ref) : -1, w = T[i] === 1 ? byId.get(ref) : undefined, q: [number, number] | null = at >= 0 ? [px[at]!, pz[at]!] : w ? [w[0]!, w[1]!] : null; if (q && inside(...q)) stops.push(q); }
            if (stops.length) routes.push({ tags: t, stops }); continue;
          }
          const outer: number[] = [], inner: number[] = []; let ref = 0;
          for (let i = 0; i < M.length; i++) { ref += M[i]!; if (T[i] === 1) (strings[ro[i]!] === 'inner' ? inner : outer).push(ref); } later.push({ tags: t, outer, inner });
        } else p.skip(p.type);
      }
    }
  }
  /** Joins way pieces end to end into closed rings. */
  const join = (list: number[]): number[][] => {
    const open = list.map((i) => byId.get(i)).filter((q): q is number[] => !!q && q.length > 3).map((q) => q.slice()), out: number[][] = [], same = (a: number[], i: number, b: number[], j: number) => Math.abs(a[i]! - b[j]!) < 0.01 && Math.abs(a[i + 1]! - b[j + 1]!) < 0.01;
    while (open.length) {
      const r = open.pop()!;
      for (let more = true; more && !same(r, 0, r, r.length - 2);) { more = false; for (let i = 0; i < open.length; i++) { const q = open[i]!, e = r.length - 2; let add: number[] | null = null; if (same(r, e, q, 0)) add = q; else if (same(r, e, q, q.length - 2)) { add = []; for (let k = q.length - 2; k >= 0; k -= 2) add.push(q[k]!, q[k + 1]!); } if (add) { for (let k = 2; k < add.length; k++) r.push(add[k]!); open.splice(i, 1); more = true; break; } } }
      if (r.length >= 8) out.push(r);
    }
    return out;
  };
  for (const q of later) { const rings = [...join(q.outer), ...join(q.inner)]; if (rings.length) areas.push({ tags: q.tags, rings }); }
  return { ways, areas, points, routes };
}
