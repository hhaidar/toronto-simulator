/** What stands between you and a sound, and what stands around you: rays through the map of heights that the collisions use. */
import type { StreetsFile } from '../shared/city-types.ts';

/** The place you are in. */
export interface Around {
  /** How much of the horizon is walled in, 0 an open field … 1. */ closed: number;
  /** How far up the walls go, 0 none … 1 to the zenith: a residential street has about 0.2, King and Bay 0.8. */ deep: number;
  /** 1 under a bridge, the expressway or a deck. */ roof: number;
  /** Nearest wall towards +x, +z, −x, −z, metres; 99 = none. */ walls: [number, number, number, number];
}
const CELL = 2, STEP = 2.4, REACH = 72, key = (x: number, z: number): number => (Math.floor(x / CELL) + 32768) * 65536 + Math.floor(z / CELL) + 32768;

export class Space {
  /** Undersides of what one can walk below, by cell. The map of heights knows only their tops. */ private readonly roofs = new Map<number, number>();
  constructor(private readonly heightAt: (x: number, z: number) => number, decks: StreetsFile['decks']) {
    for (const d of decks) {
      const below = d.top - d.thickness, r = d.poly.outer; if (below < 2.2 || (d.kind !== 'expressway' && d.kind !== 'rail')) continue;
      let z0 = Infinity, z1 = -Infinity; for (let i = 1; i < r.length; i += 2) { z0 = Math.min(z0, r[i]!); z1 = Math.max(z1, r[i]!); }
      for (let z = (Math.floor(z0 / CELL) + 0.5) * CELL; z < z1; z += CELL) { // filled row by row
        const xs: number[] = []; for (const ring of [r, ...(d.poly.holes ?? [])]) for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, za = ring[i + 1]!, zb = ring[j + 1]!; if (za > z !== zb > z) xs.push(ring[i]! + ((ring[j]! - ring[i]!) * (z - za)) / (zb - za)); }
        xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = (Math.floor(xs[i]! / CELL) + 0.5) * CELL; x < xs[i + 1]!; x += CELL) this.roofs.set(key(x, z), below);
      }
    }
  }
  /** Height of what stands in the way at a point, or 0. */
  private block(x: number, y: number, z: number): number { const h = this.heightAt(x, z); if (h <= y + 0.4 || h < 2.6) return 0; const under = this.roofs.get(key(x, z)); return under !== undefined && y < under ? 0 : h; }
  private clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / STEP); for (let i = 1; i < n; i++) { const t = i / n; if (this.block(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) return false; } return true; }
  under(x: number, z: number): boolean { return this.roofs.has(key(x, z)); }

  /** How many metres longer the way around the corner or over the roof is than the straight line; 0 = in sight. */
  detour(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const dx = bx - ax, dz = bz - az, D = Math.hypot(dx, dz); if (D < 3) return 0; const n = Math.ceil(D / STEP), h = (i: number): number => { const t = i / n; return this.block(ax + dx * t, ay + (by - ay) * t, az + dz * t); };
    let a = 0, b = n, top = 0, at = 0, from = -1, to = -1; while (a < n && h(a)) a++; while (b > a && h(b)) b--; // (a wall either end touches does not count)
    for (let i = a; i <= b; i++) { const v = h(i); if (!v) continue; if (from < 0) from = i; to = i; if (v > top) { top = v; at = i / n; } } if (from < 0) return 0;
    let best = Math.hypot(D * at, top - ay) + Math.hypot(D * (1 - at), top - by) - Math.hypot(D, by - ay); const m = (from + to) / 2 / n, nx = -dz / D, nz = dx / D;
    for (const w of [4, 9, 18, 36]) { let q = Infinity; for (const s of [w, -w]) { const x = ax + dx * m + nx * s, z = az + dz * m + nz * s, y = ay + (by - ay) * m; if (!this.block(x, y, z) && this.clear(ax, ay, az, x, y, z) && this.clear(x, y, z, bx, by, bz)) q = Math.min(q, Math.hypot(x - ax, z - az) + Math.hypot(bx - x, bz - z) - D); } if (q < Infinity) { best = Math.min(best, q); break; } }
    return Math.min(60, Math.max(0.05, best));
  }

  /** Looks around: twelve rays, in place of `out`. */
  look(x: number, y: number, z: number, out: Around): Around {
    let closed = 0, deep = 0; out.walls.fill(99); const inside = this.block(x, y, z) > 0;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6, c = Math.cos(a), s = Math.sin(a); let d = 1.2, out0 = !inside; for (; d < REACH; d += 1.4) { const v = this.block(x + c * d, y, z + s * d); if (!v) out0 = true; else if (out0) break; } if (d >= REACH) continue;
      let h = 0; for (let k = 0; k < 4; k++) h = Math.max(h, this.heightAt(x + c * (d + k * 2.5), z + s * (d + k * 2.5))); closed += 1 - (d / REACH) ** 1.5; deep += Math.atan2(h - y, d) / (Math.PI / 2);
      const side = i % 3 === 0 ? i / 3 : -1; if (side >= 0) out.walls[side] = Math.min(out.walls[side]!, d); else { const k = i % 3 === 1 ? (i - 1) / 3 : ((i + 1) / 3) % 4; out.walls[k] = Math.min(out.walls[k]!, d * 0.866); } // (a wall across the ray that leans by 30°)
    }
    out.closed = closed / 12; out.deep = deep / 12; out.roof = this.under(x, z) && y < (this.roofs.get(key(x, z)) ?? 0) ? 1 : 0; return out;
  }
}
