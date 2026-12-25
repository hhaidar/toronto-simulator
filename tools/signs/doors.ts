/** Real house numbers for the shops, from the City's address points (tools/data/shops-doors.tsv, see tools/data/shops-merge.ts). */
export interface Door { /** street in front, as in streets.json */ street: string; /** the door on the wall */ x: number; z: number; /** unit vector along the front */ tx: number; tz: number; /** unit vector to the street */ nx: number; nz: number; width: number }

const SHORT: Record<string, string> = { street: 'st', avenue: 'ave', road: 'rd', boulevard: 'blvd', place: 'pl', square: 'sq', crescent: 'cres', court: 'crt', terrace: 'ter', gardens: 'gdns', drive: 'dr', saint: 'st', west: 'w', east: 'e', north: 'n', south: 's' };
/** "St. Patrick Street West" → "st patrick st w", the way the list writes streets. */
export const doorKey = (street: string): string => street.toLowerCase().replace(/[.'’]/g, '').split(/\s+/).map((w) => SHORT[w] ?? w).join(' ');

/** Every address point goes to the nearest door of its street and side; a shop shows the one closest to its door. Shops that share a house with others stay without. */
export function houseNumbers(list: string, shops: readonly (Door | null)[]): string[] {
  const rows = new Map(list.split('\n').filter((l) => l && l[0] !== '#').map((l) => { const [street, rest] = l.split('\t') as [string, string]; return [street, rest.split(' ').map((q) => /^(\d+)([^:]*):(-?\d+),(-?\d+)$/.exec(q)).filter((m) => m !== null).map((m) => ({ no: m[1]! + m[2]!.replace('1/2', '½'), x: Number(m[3]), z: Number(m[4]) }))]; }));
  const by = new Map<string, number[]>(); shops.forEach((s, i) => { if (!s?.street) return; const k = doorKey(s.street), l = by.get(k); if (l) l.push(i); else by.set(k, [i]); });
  const out = shops.map(() => ''), near = shops.map(() => Infinity);
  for (const [key, l] of by) for (const p of rows.get(key) ?? []) {
    let best = -1, d = Infinity; for (const i of l) { const s = shops[i]!, dx = p.x - s.x, dz = p.z - s.z, deep = -(dx * s.nx + dz * s.nz), along = Math.abs(dx * s.tx + dz * s.tz); if (deep < -9 || deep > 45 || along > s.width / 2 + 2.5 || along + deep * 0.05 >= d) continue; d = along + deep * 0.05; best = i; }
    if (best >= 0 && d < near[best]!) { near[best] = d; out[best] = p.no; }
  }
  return out;
}
