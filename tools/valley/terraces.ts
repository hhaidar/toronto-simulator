/**
 * Houses that are built into a slope of the valley. Their floor lies where most of their outline stands, not at the top of the slope; so the ground on the uphill side is cut back to it, a few metres wide and with
 * a bank behind, or that side would stand in the earth up to its roof. mesh.ts cuts the ground after the roads were laid, which win; settle.ts puts the houses on the floors that were written down here.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { BuildingsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { SHEET } from '../../src/shared/sheets.ts';
import { V_BOX, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import { baked } from '../lib/where.ts';

/** Only down in the valley, and only where the ground falls by more than that along the outline. */ const LOW = -3, FALL = 5;
/** Level ground around such a house, metres from its walls; how steep the bank behind it is; so much lower than the floor the ground lies. */ const YARD = 5.5, BANK = 0.95, SILL = 0.12;
const DIR = `data/raw/${SHEET.folder}`, FILE = `${DIR}terraces.json`, STEP = 3;
/** The buildings as the survey has them, before settle.ts moves them down. */ export const LEVEL = `${DIR}buildings-level.json`;

/** Heights along an outline, a place every few metres. */
export function along(r: readonly number[], at: (x: number, z: number) => number): number[] {
  const all: number[] = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(r[i]! - r[j]!, r[i + 1]! - r[j + 1]!) / STEP)); for (let k = 0; k < n; k++) all.push(at(r[j]! + ((r[i]! - r[j]!) * k) / n, r[j + 1]! + ((r[i + 1]! - r[j + 1]!) * k) / n)); } return all;
}
/** The floor of a house whose outline stands on this ground, or null where it is no such house. */
function floorOn(all: number[]): number | null { const s = [...all].sort((p, q) => p - q), lo = s[0]!, hi = s.at(-1)!; return hi < LOW && hi - lo > FALL ? s[Math.floor(s.length * 0.45)]! : null; }
/** How one of them is known again: its number on the map and where its outline begins. */
const key = (b: { osm?: string; outer: readonly number[] }): string => `${b.osm ?? ''} ${b.outer[0]!.toFixed(1)} ${b.outer[1]!.toFixed(1)}`;

/** Cuts them into the ground `h`; `near`: metres to the next road, and nearer than `keep` nothing is touched. Says how many there are. */
export function terrace(h: Float32Array, near: Float32Array, tol: Float32Array, keep: number, fine: number): number {
  const now = JSON.parse(readFileSync(baked('buildings.json'), 'utf8')) as BuildingsFile & { settled?: true }, list = (now.settled && existsSync(LEVEL) ? (JSON.parse(readFileSync(LEVEL, 'utf8')) as BuildingsFile) : now).buildings, floors: Record<string, number> = {}, was = h.slice();
  const at = (x: number, z: number): number => { const u = Math.max(0, Math.min(V_W - 1.001, (x - V_BOX.minX) / V_CELL)), v = Math.max(0, Math.min(V_H - 1.001, (z - WORLD.minZ) / V_CELL)), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, o = j * V_W + i; return (was[o]! * (1 - p) + was[o + 1]! * p) * (1 - q) + (was[o + V_W]! * (1 - p) + was[o + V_W + 1]! * p) * q; };
  for (const b of list) {
    if (b.y0 > 0.5) continue; const r = b.outer, own = along(r, at), floor = floorOn(own); if (floor === null) continue; floors[key(b)] = Math.round(floor * 100) / 100; let a = Infinity, c = -Infinity, d = Infinity, e = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); d = Math.min(d, r[i + 1]!); e = Math.max(e, r[i + 1]!); }
    const far = YARD + (Math.max(...own) - floor + 6) / BANK, I = (x: number): number => (x - V_BOX.minX) / V_CELL, J = (z: number): number => (z - WORLD.minZ) / V_CELL;
    for (let j = Math.max(0, Math.floor(J(d - far))); j <= Math.min(V_H - 1, J(e + far)); j++) for (let i = Math.max(0, Math.floor(I(a - far))); i <= Math.min(V_W - 1, I(c + far)); i++) {
      const o = j * V_W + i, m = apart(r, V_BOX.minX + i * V_CELL, WORLD.minZ + j * V_CELL); if (m > far) continue; if (m < YARD + V_CELL) tol[o] = fine; const top = floor - SILL + Math.max(0, m - YARD) * BANK; if (h[o]! <= top || near[o]! < keep) continue; h[o] = top; tol[o] = fine;
    }
  }
  mkdirSync(DIR, { recursive: true }); writeFileSync(FILE, JSON.stringify(floors)); return Object.keys(floors).length;
}
/** Metres from an outline, zero inside of it. */
function apart(r: readonly number[], x: number, z: number): number {
  let best = Infinity, inside = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j]!, az = r[j + 1]!, dx = r[i]! - ax, dz = r[i + 1]! - az; if (az + dz > z !== az > z && x < (dx * (z - az)) / dz + ax) inside = !inside; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return inside ? 0 : best;
}

/** The floor that `terrace` has cut for a building, or nothing. */
export function terraceOf(): (b: { osm?: string; outer: readonly number[] }) => number | undefined { const all = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, number>) : {}; return (b) => all[key(b)]; }
