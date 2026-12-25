/**
 * Railway lines and expressways beyond the modelled square: embankments with openings for the streets, viaducts on
 * columns, ramps down to the ground. Lines and heights come from tools/data/ways.ts, the look from ways.wgsl.
 */
import * as pc from 'playcanvas';
import { AROUND, edges, WAYS_RIM } from '../../shared/around.ts';
import { cutToLand } from '../../shared/rise.ts';
import { rawMesh, wgslMaterial } from '../material.ts';
import src from './ways.wgsl' with { type: 'text' };

/** public/data/ways.json */
export interface WaysFile {
  version: 1; attribution: string;
  /** Lengths in units of 5 cm. Each line: x, z, height, bridge (1 = open below, from here to the next point); then steps from the point before (bridge stays absolute). */
  unit: number; rail: number[][];
  /** The same with the number of lanes in front. Traffic runs along the line. */ road: number[][];
  /** Ends of the viaducts of the square that lie outside its ground: height, then corners. */ decks: number[][];
}
/** A lane, and the strip beside the outer lanes. */
const LANE = 3.6, EDGE = 1.1;
const Kind = { Track: 0, Stone: 1, Slope: 2, Concrete: 3, Deck: 4 } as const;
interface Line { n: number; x: number[]; z: number[]; y: number[]; open: number[]; run: number[]; nx: number[]; nz: number[]; half: number; lanes: number }

export class Ways {
  readonly mesh: pc.MeshInstance;
  readonly triangles: number;
  private readonly mat: pc.ShaderMaterial; private gone = 0;

  /** `ground`: height of the land; `bind`: frame, plan and sky, as for the land itself. */
  constructor(device: pc.GraphicsDevice, file: WaysFile, private readonly ground: number, bind: Record<string, unknown>) {
    const rail = file.rail.map((l) => this.line(l, 0, file.unit)), road = file.road.map((l) => this.line(l.slice(1), l[0]!, file.unit));
    rail.forEach((l, i) => this.track(l, i)); road.forEach((l, i) => this.deck(l, i, road));
    const mat = wgslMaterial('Ways', src, { attributes: { aPos: pc.SEMANTIC_POSITION, aDat: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE }); for (const k in bind) mat.setParameter(k, bind[k] as any); mat.setParameter('gone', 0); this.mat = mat;
    const [x0, z0, x1, z1] = edges(AROUND.plan), cut = cutToLand(new Float32Array(this.v), 6, new Uint32Array(this.i)), mesh = rawMesh(device, cut.v, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 3 }], cut.v.length / 6, cut.idx, [x0 - 120, -1, z0 - 120], [x1 + 140, 14, z1 + 180]);
    this.triangles = this.i.length / 3; this.v = []; this.i = [];
    this.mesh = new pc.MeshInstance(mesh, mat, new pc.GraphNode('Ways')); this.mesh.drawBucket = 248;
  }

  /** Adds up how far the traffic has gone since the start; it is slower in the rush hours, as `v` in ways.wgsl says. Time * speed would race on with every change of the speed. */
  update(hour: number, dt: number): void { const near = (h: number, w: number) => Math.exp(-(((hour - h) / w) ** 2)); this.gone = (this.gone + (25 - 11 * Math.min(1, 0.8 * (near(8.3, 1.4) + near(17.3, 1.7)))) * dt) % (38 * 4096); this.mat.setParameter('gone', this.gone); }

  private v: number[] = []; private i: number[] = [];
  /** Four corners, each x, y, z and two numbers the shader wants: metres across, metres along. */
  private quad(kind: number, a: number[], b: number[], c: number[], d: number[]): void { const o = this.v.length / 6; for (const q of [a, b, c, d]) this.v.push(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, kind); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }

  private line(l: number[], lanes: number, unit: number): Line {
    const n = l.length / 4, x: number[] = [], z: number[] = [], y: number[] = [], open: number[] = [], run = [0], nx: number[] = [], nz: number[] = []; let a = 0, b = 0, c = 0;
    for (let i = 0; i < n; i++) { a += l[i * 4]!; b += l[i * 4 + 1]!; c += l[i * 4 + 2]!; x.push(a * unit); z.push(b * unit); y.push(c * unit); open.push(l[i * 4 + 3]!); if (i) run.push(run[i - 1]! + Math.hypot(x[i]! - x[i - 1]!, z[i]! - z[i - 1]!)); }
    const dir = (i: number): [number, number] => { const dx = x[i + 1]! - x[i]!, dz = z[i + 1]! - z[i]!, q = Math.hypot(dx, dz) || 1; return [dx / q, dz / q]; };
    for (let i = 0; i < n; i++) { const [ax, az] = dir(Math.max(0, i - 1)), [bx, bz] = dir(Math.min(n - 2, i)), k = 1 / Math.max(0.6, 1 + ax * bx + az * bz); nx.push(-(az + bz) * k); nz.push((ax + bx) * k); }
    return { n, x, z, y, open, run, nx, nz, half: lanes ? (lanes * LANE) / 2 + EDGE : 0, lanes };
  }

  /** Corner of a cross-section: `o` metres to the right of the line at point i, at height y. */
  private at(l: Line, i: number, o: number, y: number, across = o): number[] { return [l.x[i]! + l.nx[i]! * o, y, l.z[i]! + l.nz[i]! * o, across, l.run[i]!]; }
  private band(l: Line, i: number, kind: number, o0: number, o1: number, y0: (i: number) => number, y1: (i: number) => number, spread?: (i: number) => [number, number]): void {
    const j = i - 1, [a0, a1] = spread?.(j) ?? [o0, o1], [b0, b1] = spread?.(i) ?? [o0, o1]; this.quad(kind, this.at(l, j, a0, y0(j)), this.at(l, i, b0, y0(i)), this.at(l, i, b1, y1(i)), this.at(l, j, a1, y1(j)));
  }
  /** Where a line starts at the end of the square's viaduct it reaches a little below it, so that no gap shows. */
  private reach(l: Line, metres: number): void { for (const [i, j] of [[0, 1], [l.n - 1, l.n - 2]] as const) if (l.y[i]! > 5 && WAYS_RIM.some((v, k) => Math.abs((k & 1 ? l.z : l.x)[i]! - v) < 0.6)) { const dx = l.x[i]! - l.x[j]!, dz = l.z[i]! - l.z[j]!, q = metres / (Math.hypot(dx, dz) || 1); l.x[i]! += dx * q; l.z[i]! += dz * q; l.y[i]! -= 0.02; } }

  private track(l: Line, id: number): void {
    this.reach(l, 5); const G = this.ground, low = 0.03 + (id % 5) * 0.004, y = (i: number) => Math.max(l.y[i]!, G) + low, wide = (i: number) => 2.3 + 2.4 * Math.min(1, l.y[i]! / 0.8), foot = () => G - 0.05, tag = 64 * id;
    for (let i = 1; i < l.n; i++) {
      const j = i - 1; this.band(l, i, Kind.Stone + tag, 0, 0, y, y, (k) => [-wide(k), wide(k)]); const up = (k: number) => y(k) + 0.022; this.band(l, i, Kind.Track + tag, -1.75, 1.75, up, up);
      if (l.y[i]! < 0.4 && l.y[j]! < 0.4) continue;
      if (!l.open[j]) { for (const s of [-1, 1]) this.band(l, i, Kind.Slope + tag, 0, 0, y, foot, (k) => [s * wide(k), s * (wide(k) + 0.5 * Math.max(0, y(k) - G))]); continue; }
      const under = (k: number) => y(k) - 1.15; for (const s of [-1, 1]) this.band(l, i, Kind.Concrete, s * 4.7, s * 4.7, y, under, undefined); this.band(l, i, Kind.Concrete, -4.7, 4.7, under, under);
      for (const [k, at] of [[j - 1, j], [i, i]] as const) if (k < 0 || !l.open[k]) this.quad(Kind.Concrete, this.at(l, at, -4.7, under(at)), this.at(l, at, 4.7, under(at)), this.at(l, at, 4.7, G - 0.05), this.at(l, at, -4.7, G - 0.05)); // the wall the bridge rests on
    }
  }

  private deck(l: Line, id: number, all: Line[]): void {
    this.reach(l, 2); const G = this.ground, h = l.half, low = 0.045 + (l.lanes > 1 ? 0.012 : 0) + (id % 3) * 0.003, y = (i: number) => (l.y[i]! > 5 ? l.y[i]! - 0.02 : Math.max(l.y[i]!, G)) + low, tag = Kind.Deck + 8 * l.lanes + 64 * id, foot = () => G - 0.05; let next = 11;
    /** Is there more road on the other side of this edge? */
    const joins = (i: number, s: number) => { const j = i - 1, x = (l.x[i]! + l.x[j]!) / 2 + (l.nx[i]! + l.nx[j]!) * 0.5 * h * s, z = (l.z[i]! + l.z[j]!) / 2 + (l.nz[i]! + l.nz[j]!) * 0.5 * h * s, hy = (l.y[i]! + l.y[j]!) / 2; for (const o of all) { if (o === l) continue; for (let k = 1; k < o.n; k++) { const ax = o.x[k - 1]!, az = o.z[k - 1]!; if (Math.abs(ax - x) > 60 || Math.abs(az - z) > 60) continue; const dx = o.x[k]! - ax, dz = o.z[k]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < o.half + 0.5 && Math.abs(o.y[k - 1]! + (o.y[k]! - o.y[k - 1]!) * t - hy) < 1.3) return true; } } return false; };
    for (let i = 1; i < l.n; i++) {
      const j = i - 1; this.band(l, i, tag, -h, h, y, y); if (l.y[i]! < 0.35 && l.y[j]! < 0.35) continue; const open = l.open[j] === 1, rail = (k: number) => y(k) + 0.95, under = (k: number) => Math.max(G - 0.05, y(k) - 1.7);
      for (const s of [-1, 1]) {
        if (joins(i, s)) { if (!open) this.band(l, i, Kind.Slope, s * h, s * h, y, foot); continue; }
        this.band(l, i, Kind.Concrete, s * h, s * h, rail, open ? under : y); this.band(l, i, Kind.Concrete, s * (h - 0.3), s * (h - 0.3), y, rail); this.band(l, i, Kind.Concrete, s * (h - 0.3), s * h, rail, rail);
        if (!open) this.band(l, i, Kind.Slope, 0, 0, y, foot, (k) => [s * h, s * (h + 0.6 * Math.max(0, y(k) - G))]);
      }
      if (!open) { next = l.run[i]! + 11; continue; } this.band(l, i, Kind.Concrete, -h, h, under, under);
      for (; next <= l.run[i]!; next += 23) { // a beam on two columns
        const t = (next - l.run[j]!) / (l.run[i]! - l.run[j]! || 1), top = y(j) + (y(i) - y(j)) * t - 1.7, x = l.x[j]! + (l.x[i]! - l.x[j]!) * t, z = l.z[j]! + (l.z[i]! - l.z[j]!) * t, nx = l.nx[i]!, nz = l.nz[i]!; if (top < 2.2) continue;
        this.block(x, z, nx, nz, h - 0.3, 0.65, top - 1.2, top); for (const s of h > 3.5 ? [-1, 1] : [0]) this.block(x + nx * s * (h - 1.6), z + nz * s * (h - 1.6), nx, nz, 0.58, 0.58, G - 0.05, top - 1.2);
      }
    }
  }
  /** Upright box: half its length along (nx, nz), half its depth, bottom, top. */
  private block(x: number, z: number, nx: number, nz: number, a: number, b: number, y0: number, y1: number): void {
    const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, w]) => [x + nx * u! - nz * w!, z + nz * u! + nx * w!]); for (let k = 0; k < 4; k++) { const p = c[k]!, q = c[(k + 1) % 4]!, L = k & 1 ? 2 * b : 2 * a; this.quad(Kind.Concrete, [p[0]!, y1, p[1]!, 0, 0], [q[0]!, y1, q[1]!, 0, L], [q[0]!, y0, q[1]!, 0, L], [p[0]!, y0, p[1]!, 0, 0]); }
    if (y0 > 1) this.quad(Kind.Concrete, [c[0]![0]!, y0, c[0]![1]!, 0, 0], [c[1]![0]!, y0, c[1]![1]!, 0, 0], [c[2]![0]!, y0, c[2]![1]!, 0, 0], [c[3]![0]!, y0, c[3]![1]!, 0, 0]);
  }
}
