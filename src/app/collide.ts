/** What stops the walker and what carries them: building outlines, landmark footprints, the edge of the lake, and street furniture and vehicles, which have heights. */
import { CURB_H, WORLD, worldGrid } from '../shared/geo-ref.ts';
import { FacadeStyle, type BuildingRec } from '../shared/city-types.ts';
import type { Footholds } from '../world/footholds.ts';
import { K } from '../world/ground.ts';
import { pushOut, topOf, type Block, type Carrier, type Relief, type Storey } from '../world/relief.ts';
import { landAt } from '../shared/land.ts';
import { kept, outside } from '../shared/core.ts';
import { inValley, spanned, VALLEY, valleyAt } from '../shared/valley.ts';
import type { Skyway } from './skyway.ts';

const { cell: CELL, w: N, h: H } = worldGrid(8);
const put = (m: Map<number, number[]>, c: number, id: number): void => { const l = m.get(c); if (l) l.push(id); else m.set(c, [id]); };
/** Radius of a foot. */ const FOOT = 0.12;
/** Somebody whose feet are this far below the ground, and on nothing that belongs to a landmark, is in the subway: nothing of the street is in the way, and the ground is a ceiling. */ const DEEP = 0.6;
/** Where somebody stands who has pulled themselves up. */
export interface Ledge { x: number; y: number; z: number; on: Carrier | null }

/** What the walker asks of whatever they walk on. */
export type Footing = Pick<Collider, 'free' | 'floor' | 'roof' | 'ground' | 'move' | 'ledge' | 'mover' | 'on' | 'raised'>;

/** Solid for somebody on foot, and it moves: a vehicle has a number, and what was knocked over and lies about is `loose`. */ export type Mover = Block & { readonly loose?: true };

export class Collider {
  private seg: number[] = []; // x0 z0 x1 z1
  private circ: number[] = []; // x z r
  /** Which of them stand for a landmark: where its steps, terraces and low walls can be got onto, `holds` knows better. */ private readonly segMark: boolean[] = []; private readonly circMark: boolean[] = [];
  /** Steps, decks and low walls of the landmarks; fetched when the city has opened. */ holds: Footholds | null = null;
  /** Per cell of the grid, only where there is anything. */ private readonly segCell = new Map<number, number[]>(); private readonly circCell = new Map<number, number[]>();
  private blocks: Block[] = []; private blockCell = new Map<number, number[]>();
  /** Vehicles close to the walker, what lies about, and stands, new in every frame. */ readonly movers: Mover[] = [];
  /** Other floors and walls, see relief.ts. */ readonly storeys: Storey[] = [];
  /** Ramps, the expressway and the flyover. */ sky: Skyway | null = null;
  /** The vehicle that `floor` found last. */ on: Carrier | null = null; /** It found street furniture. */ raised = false;
  private readonly way: [number, number] = [0, 0];

  /** `heightAt` is the city height field: anything well above the ground there is the inside of a building. */
  constructor(private kindAt: (x: number, z: number) => number, private heightAt: (x: number, z: number) => number = () => 0) {}

  private span(x0: number, z0: number, x1: number, z1: number, pad: number, f: (cell: number) => void): void {
    const c = (v: number, o: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / CELL)));
    const a = c(Math.min(x0, x1) - pad, WORLD.minX, N), b = c(Math.max(x0, x1) + pad, WORLD.minX, N), d = c(Math.min(z0, z1) - pad, WORLD.minZ, H), e = c(Math.max(z0, z1) + pad, WORLD.minZ, H);
    for (let j = d; j <= e; j++) for (let i = a; i <= b; i++) {
      // skip cells a long diagonal wall does not come near
      const cx = WORLD.minX + (i + 0.5) * CELL, cz = WORLD.minZ + (j + 0.5) * CELL, dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cz - z0) * dz) / l2));
      if (Math.hypot(cx - x0 - t * dx, cz - z0 - t * dz) < CELL * 0.71 + pad) f(j * N + i);
    }
  }
  /** Solid on the inside of a ring that is counter-clockwise from above. `mark`: it belongs to a landmark. */
  ring(r: number[], mark = false): void {
    const n = r.length / 2; let area = 0; for (let i = 0, j = n - 1; i < n; j = i++) area += r[j * 2]! * r[i * 2 + 1]! - r[i * 2]! * r[j * 2 + 1]!;
    if (area > 0) { const q: number[] = []; for (let i = n - 1; i >= 0; i--) q.push(r[i * 2]!, r[i * 2 + 1]!); r = q; } // `move` tells outside from inside by the way an outline runs: the wrong way round, a wall draws people in
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = r[i * 2]!, z0 = r[i * 2 + 1]!, x1 = r[j * 2]!, z1 = r[j * 2 + 1]!;
      if (Math.hypot(x1 - x0, z1 - z0) < 0.02) continue;
      const id = this.seg.length / 4; this.seg.push(x0, z0, x1, z1); this.segMark.push(mark);
      this.span(x0, z0, x1, z1, 0.8, (c) => put(this.segCell, c, id));
    }
  }
  buildings(list: BuildingRec[]): void { for (const b of list) if (b.y0 < 2.1 && (b.y1 > 0.6 || (b.y0 < -1 && inValley(b.outer[0]!, b.outer[1]!) && b.tier !== 2 && b.style !== FacadeStyle.Blank))) this.ring(b.outer); }
  circle(x: number, z: number, r: number, mark = false): void {
    if (r <= 0) return;
    const id = this.circ.length / 3; this.circ.push(x, z, r); this.circMark.push(mark); this.span(x, z, x, z, r + 0.5, (c) => put(this.circCell, c, id));
  }

  /** A pier below a street bridge: it stops those who are down there, not those on the bridge. */
  pier(x: number, z: number, r: number): void { this.piers.add(this.circ.length / 3); this.circle(x, z, r); }
  private readonly piers = new Set<number>();

  /** Where the list stands now, and a way to take what was added between two such marks out of the world and back (patios in winter). */
  mark(): [number, number] { return [this.circ.length / 3, this.blocks.length]; }
  stow(from: [number, number], to: [number, number], away: boolean): void { const k = away ? 1 : -1; for (let i = from[0]; i < to[0]; i++) this.circ[i * 3] = this.circ[i * 3]! + 1e7 * k; for (let i = from[1]; i < to[1]; i++) this.blocks[i]!.y -= 1e4 * k; }

  /** Something with heights, see relief.ts. */
  block(shape: Relief, x: number, y: number, z: number, yaw: number, size = 1): void {
    const id = this.blocks.length; this.blocks.push({ shape, x, y, z, c: Math.cos(yaw), s: Math.sin(yaw), size }); this.span(x, z, x, z, shape.reach * size + 0.6, (c) => { const l = this.blockCell.get(c); if (l) l.push(id); else this.blockCell.set(c, [id]); });
  }
  private cellAt(x: number, z: number): number { return Math.floor((x - WORLD.minX) / CELL) + N * Math.floor((z - WORLD.minZ) / CELL); }
  private each(x: number, z: number, f: (b: Mover) => void): void { for (const i of this.blockCell.get(this.cellAt(x, z)) ?? []) f(this.blocks[i]!); if (!this.calm) for (const m of this.movers) f(m); }
  private calm = false;
  /** Is there anything within r of that point that a car without a visitor cannot drive through or over? Other vehicles do not count. `y`: height of the road it is on. */
  bars(x: number, z: number, r: number, y = 0): boolean {
    const up = (y > 0.25 || (y < -0.25 && inValley(x, z))) && (this.sky?.up(x, z, y) ?? false); if (!up) { if (y > 1.5) return true; const k = this.kindAt(x, z); if (k === K.Quay || k === K.Outer || k === K.Ballast || k === K.Retain || this.heightAt(x, z) > 2.4 || this.pit(x, z) || this.ground(x, z) < -1) return true; }
    this.calm = true; const [a, b] = up ? this.move(x, z, 0, 0, r, y + 0.3, y) : this.move(x, z, 0, 0, r); this.calm = false; return Math.hypot(a - x, b - z) > 0.04;
  }
  mover(id: number): Carrier | undefined { return this.movers.find((m) => m.id === id) ?? this.storeys.reduce<Carrier | undefined>((a, s) => a ?? s.mover?.(id), undefined); }
  /** Highest place that a foot at height `feet` gets onto with a step: the ground, a landmark, street furniture, a vehicle (then it is in `on`), a floor of the subway. -Infinity: there is nothing below, nobody may go there. */
  floor(x: number, z: number, feet: number, step: number): number {
    const p = this.valleyFloor(x, z, feet) ?? this.ground(x, z), h = this.holds?.top(x, z, FOOT, feet + step) ?? -Infinity, deep = this.under(p, h, feet); let g = deep ? -Infinity : p > feet + step && h > -Infinity ? h : Math.max(p, h); /* somebody deep down has the pavement overhead */ this.on = null; this.raised = false;
    if (!deep) { this.each(x, z, (b) => { const y = topOf(b, x, z, FOOT, feet + step); if (y > g + 0.01) { g = y; this.on = b.id === undefined ? null : b; this.raised = b.id === undefined; } }); if (!this.on && !this.raised && this.pit(x, z)) g = -Infinity; }
    for (const s of this.storeys) { const y = s.floor(x, z, feet + step); if (y > g + 0.01) { g = y; this.on = s.on ?? null; this.raised = false; } } const up = this.sky?.at(x, z, feet) ?? NaN; if (up <= feet + step && (up > g || (up < 0 && this.sky!.sunk))) g = up; // (where the expressway goes down into its cut there is no pavement above it)
    const bar = this.sky?.crest(x, z, FOOT, feet + step) ?? -Infinity; if (bar > g) { g = bar; this.on = null; this.raised = true; } return g;
  }
  private under(ground: number, held: number, feet: number): boolean { return feet < ground - DEEP && held === -Infinity && this.storeys.length > 0; }
  private below(x: number, z: number, feet: number): boolean { return this.storeys.length > 0 && this.under(this.ground(x, z), this.holds?.top(x, z, FOOT, feet + 0.42) ?? -Infinity, feet); }
  /** How high the feet may get in a jump before the head meets something. */
  roof(x: number, z: number, r: number, feet: number): number { let y = Infinity; for (const s of this.storeys) y = Math.min(y, s.roof?.(x, z, r, feet) ?? Infinity); return y; }
  private pit(x: number, z: number): boolean { return this.storeys.some((s) => s.pit?.(x, z)); }
  /** What one can pull oneself up onto in direction (dx, dz): higher than a step, no higher than `reach` above the feet. */
  ledge(x: number, z: number, dx: number, dz: number, feet: number, step: number, reach: number): Ledge | null {
    for (const d of [0.4, 0.52, 0.66]) {
      const px = x + dx * d, pz = z + dz * d; let top = -Infinity, on: Carrier | null = null; const deep = this.below(x, z, feet); if (!deep) this.each(px, pz, (b) => { const y = topOf(b, px, pz, FOOT, Infinity); if (y > top) { top = y; on = b.id === undefined ? null : b; } });
      const q = deep ? null : this.holds; if (q) { if (q.wall(px, pz, feet, reach)) return null; const y = q.top(px, pz, FOOT, feet + reach); if (y > top) { top = y; on = null; } }
      for (const s of this.storeys) { const y = s.climb === false ? -Infinity : s.floor(px, pz, feet + reach); if (y > top) { top = y; on = null; } }
      const bar = this.sky?.crest(px, pz, FOOT, feet + reach) ?? -Infinity; if (bar > top) { top = bar; on = null; }
      if (top <= feet + step) continue; if (top > feet + reach) return null;
      const qx = px + dx * 0.24, qz = pz + dz * 0.24, y = this.floor(qx, qz, top, 0.3), to = y > top - 0.5 ? { x: qx, y, z: qz, on: this.on } : { x: px, y: top, z: pz, on }, [ax, az] = this.move(to.x, to.z, 0, 0, 0.3, to.y + step, to.y); // no wall in the way
      return Math.hypot(ax - to.x, az - to.z) < 0.02 ? to : null;
    }
    return null;
  }

  /** Feet height of the surface under a point. */
  ground(x: number, z: number): number { if (this.holds?.hole(x, z)) return -9; const k = this.kindAt(x, z); return k === K.Road ? 0 : k === K.Outer ? CURB_H - 0.05 : CURB_H + landAt(x, z); }
  /** The same for somebody whose feet are at that height: up on a ramp or the expressway it is the road there. */
  level(x: number, z: number, feet: number): number { const h = this.sky?.at(x, z, feet) ?? NaN; return h === h ? h : this.valleyFloor(x, z, feet) ?? this.ground(x, z); }
  /** The ground of the valley below a street bridge, for somebody who is down there. */
  private valleyFloor(x: number, z: number, feet: number): number | null { if (!VALLEY || feet > -1.2 || !spanned(x, z)) return null; const y = valleyAt(x, z); return y < -1.2 ? CURB_H + y : null; }
  surface(x: number, z: number): number { return this.kindAt(x, z); }
  /** Water, the railway in its cut, the end of the world. */
  private wet(x: number, z: number): boolean { const k = this.kindAt(x, z); return k === K.Quay || k === K.Outer || k === K.Ballast; }

  /** Is that inside an outline, however far from its edge? `move` and `blocked` only know the edges. */
  within(x: number, z: number): boolean {
    const j = Math.floor((z - WORLD.minZ) / CELL), g = this.seg; let turns = 0; // (all outlines run the same way round, so those that lie in each other add up)
    for (let i = Math.max(0, Math.floor((x - WORLD.minX) / CELL)); i < N; i++) for (const k of this.segCell.get(j * N + i) ?? []) {
      const o = k * 4, az = g[o + 1]!, bz = g[o + 3]!; if (az > z === bz > z) continue; const X = g[o]! + ((g[o + 2]! - g[o]!) * (z - az)) / (bz - az); if (X > x && Math.floor((X - WORLD.minX) / CELL) === i) turns += bz > az ? 1 : -1; // (each in the one cell where it is met)
    }
    return turns !== 0;
  }
  /** Is the view from one place to the other free of houses and landmarks? What is lower than a person does not count, nor do trees and lamps. `feet`: how high whoever looks stands, on a raised road for example. */
  sees(x0: number, z0: number, x1: number, z1: number, feet = 0): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 1; i < n; i++) if (this.heightAt(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n) > 2.4 + Math.max(0, feet)) return false; return !this.crosses(x0, z0, x1, z1, feet, true);
  }
  /** Does the straight way from one place to the other lead into an outline, however thin what it goes around? Then the way out of it, else null. `move` alone would push something small out on the far side. `mark`: only those of landmarks count. */
  crosses(x0: number, z0: number, x1: number, z1: number, feet: number, mark = false): [number, number] | null {
    if (this.sky?.up(x0, z0, feet)) return null; let out: [number, number] | null = null;
    this.span(x0, z0, x1, z1, 0.05, (c) => { for (const i of this.segCell.get(c) ?? []) {
      const g = this.seg, o = i * 4, ax = g[o]!, az = g[o + 1]!, ex = g[o + 2]! - ax, ez = g[o + 3]! - az, a = (x0 - ax) * -ez + (z0 - az) * ex, b = (x1 - ax) * -ez + (z1 - az) * ex; if (a < 0 || b >= 0 || (mark && !this.segMark[i])) continue;
      const k = a / (a - b), X = x0 + (x1 - x0) * k, Z = z0 + (z1 - z0) * k, l2 = ex * ex + ez * ez, t = ((X - ax) * ex + (Z - az) * ez) / l2; if (t < 0 || t > 1 || (this.segMark[i] && this.holds?.open(X, Z))) continue; const l = Math.sqrt(l2); out = [-ez / l, ex / l];
    } }); return out;
  }
  /**
   * Move a disc of radius r from (x, z) by (dx, dz), sliding along whatever it meets; what is not higher than `over` can be stepped onto. `feet`: how high it is. `walks`: somebody on foot, for whom vehicles and
   * what lies about are in the way too; not for what slides or tumbles itself: that meets them by rules of its own (drive/shove.ts, world/knocked.ts), and here it would be thrown out of the vehicle that it has just come off, or out of
   * the shape that it had itself a moment ago.
   */
  move(x: number, z: number, dx: number, dz: number, r: number, over = 0.3, feet = over - 0.15, walks = true): [number, number] {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.15)); dx /= steps; dz /= steps; /** Somebody walks below the pavement: trees, lamps, furniture and cars up there are in nobody's way. */ const deep = over < landAt(x, z) - 2; /** In the subway nothing of the street is. */ const under = this.below(x, z, feet);
    for (let s = 0; s < steps; s++) {
      let nx = x + dx, nz = z + dz; /** Up on the expressway nothing that stands on the ground is in the way. */ const up = this.sky?.up(x, z, feet) ?? false;
      for (let it = 0; it < 3; it++) {
        const c = under || up ? -1 : Math.floor((nx - WORLD.minX) / CELL) + N * Math.floor((nz - WORLD.minZ) / CELL); let hit = false;
        for (const i of this.segCell.get(c) ?? []) {
          const o = i * 4, x0 = this.seg[o]!, z0 = this.seg[o + 1]!, ex = this.seg[o + 2]! - x0, ez = this.seg[o + 3]! - z0, l2 = ex * ex + ez * ez;
          const t = Math.max(0, Math.min(1, ((nx - x0) * ex + (nz - z0) * ez) / l2)), px = nx - x0 - t * ex, pz = nz - z0 - t * ez, d = Math.hypot(px, pz);
          const side = (nx - x0) * -ez + (nz - z0) * ex, l = Math.sqrt(l2); // > 0 outside
          if (this.segMark[i] && d < 0.5 && this.holds?.open(x0 + t * ex, z0 + t * ez)) { // steps lie here, the outline only keeps people from falling down
            if (d < r && d > 1e-6 && this.holds.sheer(x0 + t * ex - (px / d) * 0.2, z0 + t * ez - (pz / d) * 0.2, over)) { nx += (px / d) * (r - d); nz += (pz / d) * (r - d); hit = true; } continue;
          }
          if (t > 0 && t < 1 && side < 0 && -side / l < 0.45) { nx += (-ez / l) * (r - side / l); nz += (ex / l) * (r - side / l); hit = true; } // slipped through: push back out
          else if (d < r && d > 1e-6 && (side >= 0 || t === 0 || t === 1)) { nx += (px / d) * (r - d); nz += (pz / d) * (r - d); hit = true; }
        }
        if (up && this.sky!.push(nx, nz, r, feet, this.way)) { nx += this.way[0]; nz += this.way[1]; hit = true; }
        if ((!deep || this.piers.size) && !under && !up) for (const i of this.circCell.get(c) ?? []) {
          if (this.piers.size && this.piers.has(i) ? feet > -1.2 : deep) continue;
          const o = i * 3, px = nx - this.circ[o]!, pz = nz - this.circ[o + 1]!, d = Math.hypot(px, pz), R = r + this.circ[o + 2]!;
          if (d < R && d > 1e-6 && !(this.circMark[i] && this.holds?.open(this.circ[o]!, this.circ[o + 1]!))) { nx += (px / d) * (R - d); nz += (pz / d) * (R - d); hit = true; }
        }
        if (!under && !up && this.holds?.push(nx, nz, r, over, this.way)) { nx += this.way[0]; nz += this.way[1]; hit = true; }
        if (!under) (up ? (f: (b: Mover) => void) => { if (!this.calm) this.movers.forEach(f); } : (f: (b: Mover) => void) => this.each(nx, nz, f))((b) => { if ((walks || (b.id === undefined && !b.loose)) && !(deep && b.y > over + 1.5) && pushOut(b, nx, nz, r, over, this.way)) { nx += this.way[0]; nz += this.way[1]; hit = true; } });
        const room = this.storeys.find((q) => q.holds?.(nx, nz, feet)); for (const q of this.storeys) if ((!room || q === room) && q.push(nx, nz, r, feet, over, this.way)) { nx = this.way[0]; nz = this.way[1]; hit = true; }
        if (!hit) break;
      }
      if (under) { x = nx; z = nz; continue; }
      if (outside(nx, nz) > -6) [nx, nz] = kept(nx, nz, 6);
      if (!up && this.wet(nx, nz) && !this.wet(x, z)) { if (!this.wet(nx, z)) nz = z; else if (!this.wet(x, nz)) nx = x; else break; }
      x = nx; z = nz;
    }
    return [x, z];
  }

  /** True when the point is inside a solid outline nearby. Used to nudge teleport targets into the open. */
  blocked(x: number, z: number, r = 0.4): boolean { if (this.wet(x, z) || this.heightAt(x, z) > 2.4 || this.pit(x, z)) return true; const [a, b] = this.move(x, z, 0, 0, r); return Math.hypot(a - x, b - z) > 0.05; }
  /** Nearest free standing point, searching outwards in a spiral. */
  free(x: number, z: number): [number, number] {
    for (let i = 0; i < 9000; i++) { const a = i * 2.39996, d = 0.45 * Math.sqrt(i), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!this.blocked(px, pz)) return [px, pz]; }
    return [x, z];
  }
}
