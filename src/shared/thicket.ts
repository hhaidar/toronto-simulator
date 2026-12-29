/**
 * What grows or stands in people's way without being a wall: shrubs, flower beds, hedges, fences. Cells of half a metre, worked out beforehand by
 * `bun tools/data/thicket.ts`, because only the finished planting knows them. That tool has to run again after a change of lawns, houses, fences or footpaths.
 * File: magic, then for every row that has any the distance to the last one, how many stretches it has, and for each the gap before it and its length, all as numbers of seven bits a byte.
 */
import { ask } from './ask.ts';
import { at } from './at.ts';
import { SHEET } from './sheets.ts';

export const THICKET = '/data/thicket.bin'; const MAGIC = 0x4b434854;
/** Rows of cells: number of the row (z / 0.5), then from and to (x / 0.5), sorted. */ export type Runs = readonly (readonly [number, number, number])[];
export const SIDE = 0.5;
export function packThicket(runs: Runs): Uint8Array {
  const out = [MAGIC & 255, (MAGIC >> 8) & 255, (MAGIC >> 16) & 255, (MAGIC >>> 24) & 255], put = (v: number): void => { if (v < 0) throw new Error('the stretches are not in order'); for (; v > 127; v = Math.floor(v / 128)) out.push((v & 127) | 128); out.push(v); };
  let row = -16384; for (let i = 0; i < runs.length; ) { let k = i; while (k < runs.length && runs[k]![0] === runs[i]![0]) k++; put(runs[i]![0] - row); row = runs[i]![0]; put(k - i); let x = -16384; for (; i < k; i++) { put(runs[i]![1] - x); put(runs[i]![2] - runs[i]![1]); x = runs[i]![2]; } } return Uint8Array.from(out);
}
/** One file for each part of the map, and how far that lies from its own zero. */ export type Thicket = readonly { cells: ArrayBuffer; dx: number; dz: number }[];
export const fetchThicket = (): Promise<Thicket> => Promise.all((SHEET.parts ?? [{ folder: undefined, dx: 0, dz: 0 }]).map(async ({ folder, dx, dz }) => { const r = await ask(at(THICKET, folder)).catch(() => null); return r?.ok ? [{ cells: await r.arrayBuffer(), dx, dz }] : []; })).then((l) => l.flat());
/** Calls `cell` with the middle of every cell. */
export function readThicket(buf: ArrayBuffer, cell: (x: number, z: number) => void, dx = 0, dz = 0): void {
  const b = new Uint8Array(buf); if (b.length < 4 || new DataView(buf).getUint32(0, true) !== MAGIC) return; let p = 4, row = -16384; const get = (): number => { let v = 0, m = 1; for (;;) { const q = b[p++]!; v += (q & 127) * m; if (q < 128) return v; m *= 128; } };
  while (p < b.length) { row += get(); let x = -16384; for (let n = get(); n > 0; n--) { x += get(); const to = x + get(); for (let i = x; i <= to; i++) cell((i + 0.5) * SIDE + dx, (row + 0.5) * SIDE + dz); x = to; } }
}
