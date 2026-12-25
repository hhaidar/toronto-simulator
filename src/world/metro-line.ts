/**
 * The line itself, drawn with MetroDraw: rails, ties, third rail and lamps along both tracks, the tunnels between the stations, and the trains. (Stations: metro-stations.ts.)
 * Everything comes in pieces of a train's length or less, made while somebody comes nearer and dropped behind them, one in a frame.
 */
import { cutModelToLand } from '../shared/rise.ts';
import { Geo, type V2, type V3 } from '../core/geo.ts';
import { buildBvh, PrimList } from '../render/bvh.ts';
import type { CarBox, LampRow } from '../render/metro.ts';
import { BORE, BOX, DECK, ROUND, TRACK_STEP, TRAIN, trackAt, trackLength, type MetroFile, type MetroTrack } from '../shared/metro.ts';
import type { MetroTrains } from '../sim/metro-trains.ts';
import { board, BOARD_AT, CAR_BOX, CAR_LAMPS, trainCar } from '../models/metro/train.ts';
import type { Handle, MetroDraw } from './metro-draw.ts';
import { raysOf } from './metro-rays.ts';
import { S } from './metro-surfaces.ts';

/** Metres: length of a piece, from where on it is made, from where on it is given up. */ const PIECE = 48, MAKE = 230, KEEP = 320;
/** Middle of a running rail, its foot; the third rail from the middle of the track. */ const RAIL = 0.7825, FOOT = 0.15, THIRD = 1.335;
const TUBE = ROUND.r, MID = ROUND.mid;
/** A lamp on the wall every so many metres; its length. */ const LAMP_EVERY = 14, LAMP_LONG = 0.6;
/** Trains that can be seen at once. */ const TRAINS = 6;

type Kind = 'station' | 'box' | 'tube';
interface Piece { k: number; s0: number; s1: number; kind: Kind; /** The third rail lies on this side: -1 left, 1 right. */ third: -1 | 1; x: number; y: number; z: number; r: number; h: Handle | null; id: string }

/** The cross-section of something, pushed along a stretch of track. Points are (to the right, up); a wall that goes up looks to the right, a line to the left looks up. */
class Sweep {
  readonly g = new Geo(); private readonly at: { x: number; y: number; z: number; rx: number; rz: number; s: number }[] = [];
  constructor(private readonly t: MetroTrack, readonly s0: number, readonly s1: number, readonly ox: number, readonly oy: number, readonly oz: number) {
    // long steps where it is straight, short ones in a curve
    let s = s0; this.put(s); const a = trackAt(t, s0), b = { ...a }; while (s < s1 - 1e-6) { let step = Math.min(12, s1 - s); trackAt(t, s + 0.01, a); for (; step > TRACK_STEP; step -= TRACK_STEP) { trackAt(t, Math.min(s1, s + step) - 0.01, b); if (Math.abs(a.dx * b.dz - a.dz * b.dx) < 0.012 && Math.abs(a.grade - b.grade) < 0.003) break; } s = Math.min(s1, s + Math.max(TRACK_STEP, step)); this.put(s); }
  }
  private put(s: number): void { const p = this.frame(s); this.at.push({ ...p, s }); }
  frame(s: number): { x: number; y: number; z: number; rx: number; rz: number; dx: number; dz: number } { const a = trackAt(this.t, Math.max(0, s - 1)), ax = a.dx, az = a.dz, b = trackAt(this.t, s + 1), dx = ax + b.dx, dz = az + b.dz, l = Math.hypot(dx, dz), p = trackAt(this.t, s); return { x: p.x - this.ox, y: p.y - this.oy, z: p.z - this.oz, rx: -dz / l, rz: dx / l, dx: dx / l, dz: dz / l }; }
  run(mat: number, profile: V2[], closed = false): this {
    const g = this.g.use(mat), l = this.at, P = (i: number, q: V2): V3 => { const a = l[i]!; return [a.x + a.rx * q[0], a.y + q[1], a.z + a.rz * q[0]]; }; let v = 0;
    for (let k = 1; k < profile.length + (closed ? 1 : 0); k++) { const a = profile[k - 1]!, b = profile[k % profile.length]!, w = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 1; i < l.length; i++) g.quad(P(i - 1, a), P(i, a), P(i, b), P(i - 1, b), [[l[i - 1]!.s, v], [l[i]!.s, v], [l[i]!.s, v + w], [l[i - 1]!.s, v + w]]); v += w; }
    return this;
  }
  /** A block across the track at s: from t0 to t1, y0 to y1, `len` along the track; no bottom. */
  block(mat: number, s: number, t0: number, t1: number, y0: number, y1: number, len: number, ends = true): this {
    const g = this.g.use(mat), f = this.frame(s), h = len / 2, P = (d: number, t: number, y: number): V3 => [f.x + f.dx * d + f.rx * t, f.y + y, f.z + f.dz * d + f.rz * t];
    g.quad(P(-h, t0, y1), P(-h, t1, y1), P(h, t1, y1), P(h, t0, y1)); g.quad(P(-h, t1, y0), P(h, t1, y0), P(h, t1, y1), P(-h, t1, y1)); g.quad(P(h, t0, y0), P(-h, t0, y0), P(-h, t0, y1), P(h, t0, y1)); if (ends) { g.quad(P(-h, t0, y0), P(-h, t1, y0), P(-h, t1, y1), P(-h, t0, y1)); g.quad(P(h, t1, y0), P(h, t0, y0), P(h, t0, y1), P(h, t1, y1)); } return this;
  }
}

export class MetroLine {
  private readonly pieces: Piece[] = []; private cars: { end: Handle; mid: Handle; boards: Handle[] } | null = null; private readonly slot = new Map<number, number>();
  constructor(private readonly draw: MetroDraw, private readonly file: MetroFile, private readonly trains: MetroTrains) {
    file.tracks.forEach((t, k) => {
      const L = trackLength(t), st = file.stations.map((q) => ({ q, a: q.stops[k]!.at - q.half - BOX, b: q.stops[k]!.at + q.half + BOX, third: -q.stops[k]!.side as -1 | 1 })).sort((p, r) => p.a - r.a), P = { x: 0, y: 0, z: 0, dx: 1, dz: 0, grade: 0 };
      const cut = (s0: number, s1: number, kind: Kind, third: -1 | 1) => { const n = Math.max(1, Math.ceil((s1 - s0) / PIECE)); for (let i = 0; i < n; i++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n; trackAt(t, (a + b) / 2, P); this.pieces.push({ k, s0: a, s1: b, kind, third, x: P.x, y: P.y, z: P.z, r: (b - a) / 2, h: null, id: `line.${k}.${a.toFixed(0)}` }); } };
      // the stretch under University Avenue north of Osgoode was bored, all the others were dug from the street
      let s = 0; st.forEach((q, i) => { const before = st[i - 1], bored = q.q.id === 'stpatrick' || before?.q.id === 'stpatrick', kind: Kind = bored ? 'tube' : 'box'; if (!before) cut(s, q.a, kind, q.third); else if (before.third === q.third) cut(s, q.a, kind, q.third); else { const m = (s + q.a) / 2; cut(s, m, kind, before.third); cut(m, q.a, kind, q.third); } cut(q.a, q.b, 'station', q.third); s = q.b; }); cut(s, L, st[st.length - 1]!.q.id === 'stpatrick' ? 'tube' : 'box', st[st.length - 1]!.third);
    });
  }

  /** Makes what is missing nearby, one piece in a frame, and gives up what is far. `eager`: all at once, behind a cut. */
  private stream(cam: { x: number; z: number }, eager: boolean): void {
    for (;;) {
      let best: Piece | null = null, d = MAKE; for (const p of this.pieces) { const e = Math.hypot(p.x - cam.x, p.z - cam.z) - p.r; if (p.h !== null && e > KEEP) this.give(p); else if (p.h === null && e < d) { d = e; best = p; } }
      if (!best) { this.ready = true; return; } this.make(best); if (!eager || d > 90) return;
    }
  }
  /** Everything near is there. */ ready = false;
  private give(p: Piece): void { if (p.h !== null) { this.draw.drop(p.h); this.draw.light.rows(p.id, null); this.draw.light.tree(p.id, null); p.h = null; } }
  /** Nobody near: give the memory back. The cars stay, they take long to make. */
  clear(): void { for (const p of this.pieces) this.give(p); this.ready = false; }

  private make(p: Piece): void {
    const t = this.file.tracks[p.k]!, w = new Sweep(t, p.s0, p.s1, p.x, p.y, p.z), q = p.third, side = (l: V2[], m: 1 | -1): V2[] => (m > 0 ? l : l.map(([a, b]): V2 => [-a, b]).reverse());
    // running rails: head, web and foot; bright only where the wheels run
    for (const s of [-1, 1]) { const o = s * RAIL, at = (l: V2[]): V2[] => l.map(([a, b]) => [a + o, b]); w.run(S.railTop, at([[0.034, 0], [-0.034, 0]])); w.run(S.railSide, at([[0.065, -FOOT], [0.06, -FOOT + 0.02], [0.012, -0.11], [0.012, -0.045], [0.035, -0.03], [0.034, 0]])); w.run(S.railSide, at([[-0.034, 0], [-0.035, -0.03], [-0.012, -0.045], [-0.012, -0.11], [-0.06, -FOOT + 0.02], [-0.065, -FOOT]])); }
    // short blocks under each rail
    for (let s = Math.ceil(p.s0 / 0.6) * 0.6; s < p.s1; s += 0.6) for (const o of [-RAIL, RAIL]) w.block(S.tie, s, o - 0.215, o + 0.215, -BORE.bed, -FOOT, 0.23);
    // third rail under its board, on brackets; where it changes sides it ends for a stretch
    const a = q * THIRD; w.run(S.railTop, side([[THIRD + 0.03, 0.15], [THIRD - 0.03, 0.15]], q)); w.run(S.railSide, side([[THIRD + 0.045, 0.03], [THIRD + 0.03, 0.05], [THIRD + 0.03, 0.15]], q)); w.run(S.railSide, side([[THIRD - 0.03, 0.15], [THIRD - 0.03, 0.05], [THIRD - 0.045, 0.03]], q));
    w.run(S.cover, side([[THIRD + 0.15, 0.255], [THIRD + 0.15, 0.285], [THIRD - 0.1, 0.285], [THIRD - 0.1, 0.255]], q), true); for (let s = Math.ceil(p.s0 / 3) * 3; s < p.s1; s += 3) { const x0 = Math.min(a + q * 0.1, a + q * 0.15), x1 = Math.max(a + q * 0.1, a + q * 0.15); w.block(S.cover, s, x0, x1, -BORE.bed, 0.26, 0.07); w.block(S.enamelWhite, s, a - 0.05, a + 0.05, -BORE.bed, 0.03, 0.12); }
    for (let s = Math.ceil(p.s0 / 5) * 5; s < p.s1; s += 5) w.block(S.yellow, s, -0.125, 0.125, -BORE.bed, -BORE.bed + 0.12, 0.45);

    const rows: LampRow[] = [];
    if (p.kind !== 'station') {
      const H = BORE.half, B = -BORE.bed, T = BORE.top, coarse: V2[] = p.kind === 'box' ? [[-H, B], [-H, T], [H, T], [H, B], [-H, B]] : [], ring: V2[] = []; let ends: V2[] = [];
      if (p.kind === 'box') {
        w.run(S.concrete, [[-H, B], [-H, T]]); w.run(S.concreteDark, [[-H, T], [H, T]]); w.run(S.concrete, [[H, T], [H, B]]); w.run(S.slab, [[H, B], [-H, B]]);
        // a narrow ledge to walk on, away from the third rail, and a haunch under the ceiling
        w.run(S.concrete, side([[-q * H * q, 0.3], [-1.68, 0.3], [-1.68, B]].map(([x, y]) => [-Math.abs(x!), y!] as V2).reverse(), -q as 1 | -1)); for (const s of [-1, 1] as const) w.run(S.concreteDark, side([[H, T - 0.28], [H - 0.28, T]].reverse().map(([x, y]) => [x!, y!] as V2), s));
      } else {
        const n = 20, low = Math.asin((B - MID) / TUBE), foot = TUBE * Math.cos(low); for (let i = 0; i <= n; i++) { const f = Math.PI - low + ((2 * low - Math.PI) * i) / n; ring.push([TUBE * Math.cos(f), MID + TUBE * Math.sin(f)]); } w.run(S.rings, ring); w.run(S.slab, [[foot, B], [-foot, B]]); for (let i = 0; i <= n; i += 4) coarse.push(ring[i]!); coarse.push(coarse[0]!); ends = ring; void ends;
        w.run(S.concrete, side([[1.62, B], [1.62, 0.3], [2.1, 0.3]].map(([x, y]) => [x!, y!] as V2).reverse().map(([x, y]) => [x, y] as V2), -q as 1 | -1));
      }
      // cables on racks along the wall over the third rail, a pipe on the other side
      const wallAt = (y: number) => (p.kind === 'box' ? H : Math.sqrt(Math.max(0, TUBE ** 2 - (y - MID) ** 2))), round = (x: number, y: number, r: number): V2[] => Array.from({ length: 6 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3)] as V2);
      for (const y of [1.35, 1.5, 1.65, 2.35]) w.run(S.cable, round(q * (wallAt(y) - 0.08), y, y > 2 ? 0.045 : 0.032), true); for (let s = Math.ceil(p.s0 / 2) * 2; s < p.s1; s += 2) { const x = q * (wallAt(1.5) - 0.03); w.block(S.steelBrown, s, Math.min(x, x - q * 0.1), Math.max(x, x - q * 0.1), 1.28, 1.72, 0.05); }
      w.run(S.steelGrey, round(-q * (wallAt(1.1) - 0.11), 1.1, 0.06), true);
      // lamps over the ledge
      const lx = -q * (wallAt(2.75) - 0.07), A = w.frame((p.s0 + p.s1) / 2); void A;
      for (let s = Math.ceil(p.s0 / LAMP_EVERY) * LAMP_EVERY; s < p.s1; s += LAMP_EVERY) {
        w.block(S.steelGrey, s, Math.min(lx, lx - q * 0.07), Math.max(lx, lx - q * 0.07), 2.68, 2.82, LAMP_LONG + 0.08); w.block(S.lampTunnel, s, Math.min(lx + q * 0.004, lx + q * 0.05), Math.max(lx + q * 0.004, lx + q * 0.05), 2.71, 2.79, LAMP_LONG); const f = w.frame(s), X = f.x + p.x + f.rx * (lx + q * 0.05), Z = f.z + p.z + f.rz * (lx + q * 0.05), Y = f.y + p.y + 2.75, h = LAMP_LONG / 2, left = -q * H > 0;
        rows.push({ a: [X - f.dx * h, Y, Z - f.dz * h], b: [X + f.dx * h, Y, Z + f.dz * h], width: 0.09, color: [5, 4.25, 3.05], down: 0.1, room: [Y - 3.3, Y + 1.7, left ? -2 * TUBE : -0.35, left ? 0.35 : 2 * TUBE], ends: [11, 11] });
      }
      const c = new Sweep(t, p.s0, p.s1, p.x, p.y, p.z).run(S.concrete, coarse), list = new PrimList(); raysOf(c.g, { x: p.x, y: p.y, z: p.z, yaw: 0 }, list); this.draw.light.tree(p.id, buildBvh(list));
    }
    cutModelToLand(w.g, p.x, p.z, 0); p.h = this.draw.add(w.g, { x: p.x, y: p.y, z: p.z, yaw: 0 }); this.draw.light.rows(p.id, rows.length ? rows : null);
  }

  /** Once per frame while somebody is near. `seen`: the camera is below, there is something to look at. */
  update(cam: { x: number; y: number; z: number }, seen: boolean, eager = false): void {
    this.stream(cam, eager); for (const p of this.pieces) if (p.h !== null) this.draw.show(p.h, seen);
    const box: CarBox[] = [], rows: LampRow[] = []; if (!seen) { this.draw.light.cars(box, rows); return; }
    let m = this.cars; if (!m) { m = { end: this.draw.mover(trainCar(true), TRAINS * 2), mid: this.draw.mover(trainCar(false), TRAINS * 4), boards: this.file.tracks.map((t) => this.draw.mover(board(t.to.toUpperCase(), 0.024), TRAINS)) }; this.cars = m; }
    for (const id of this.slot.keys()) if (!this.trains.close.some((t) => t.id === id)) this.slot.delete(id);
    for (const t of this.trains.close) {
      let n = this.slot.get(t.id); if (n === undefined) { const used = new Set(this.slot.values()); n = 0; while (used.has(n)) n++; if (n >= TRAINS) continue; this.slot.set(t.id, n); } const last = t.cars.length - 1, [l, r] = t.open;
      t.cars.forEach((c, i) => {
        if (i === 0) this.draw.set(m.end, n! * 2, c.x, c.y, c.z, c.yaw, c.pitch, l, r); else if (i === last) this.draw.set(m.end, n! * 2 + 1, c.x, c.y, c.z, c.yaw + Math.PI, -c.pitch, r, l); else this.draw.set(m.mid, n! * 4 + i - 1, c.x, c.y, c.z, c.yaw, c.pitch, l, r);
        const d = Math.hypot(c.x - cam.x, c.z - cam.z); if (d < 150) box.push({ x: c.x, y: c.y + DECK, z: c.z, yaw: c.yaw, pitch: c.pitch, ...CAR_BOX }); if (d > 110) return;
        for (const s of [-1, 1]) { const q = CAR_LAMPS, X = c.x + c.c * s * q.x, Z = c.z - c.s * s * q.x, up = c.grade * q.l; rows.push({ a: [X + c.s * q.l, c.y + q.y - up, Z + c.c * q.l], b: [X - c.s * q.l, c.y + q.y + up, Z - c.c * q.l], width: q.width, color: [4, 3.96, 3.84], down: 0.9, room: [c.y + DECK - 0.35, c.y + 3.6, s > 0 ? -2.12 : -0.86, s > 0 ? 0.86 : 2.12], ends: [0.8, 0.8] }); }
      });
      const c = t.cars[0]!, [bx, by, bz] = BOARD_AT, u = Math.cos(c.pitch); this.draw.set(m.boards[t.track]!, n, c.x + c.c * bx + c.s * bz * u, c.y + by - Math.sin(c.pitch) * bz, c.z - c.s * bx + c.c * bz * u, c.yaw, c.pitch);
    }
    box.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z)); this.draw.light.cars(box, rows);
  }
  get trainHalf(): number { return (TRAIN.cars * TRAIN.pitch) / 2; }
}
