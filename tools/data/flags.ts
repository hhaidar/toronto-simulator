/**
 * What flies on the flagpoles. OpenStreetMap knows where they stand and names most of the flags (`flag:name`), down to the province on every one of the 36 poles in front of City Hall.
 *   bun tools/data/flags.ts [streets.json]     puts the flags into a streets.json that is there already, without baking the streets anew
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FlagKind } from '../../src/shared/flags.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { downtown } from '../../src/shared/sheets.ts';

type Tags = Record<string, string | undefined>; type Node = { x: number; z: number; tags: Tags };
const NAMES: [RegExp, FlagKind][] = [
  [/^canada$/i, 'canada'], [/^toronto$/i, 'toronto'], [/^ontario$/i, 'ontario'], [/^qu[eé]bec$/i, 'quebec'], [/^nova scotia$/i, 'nova_scotia'], [/^new brunswick$/i, 'new_brunswick'], [/^manitoba$/i, 'manitoba'],
  [/^british columbia$/i, 'british_columbia'], [/^prince edward/i, 'prince_edward_island'], [/^saskatchewan$/i, 'saskatchewan'], [/^alberta$/i, 'alberta'], [/^newfoundland/i, 'newfoundland'],
  [/^northwest/i, 'northwest_territories'], [/^yukon$/i, 'yukon'], [/^nunavut$/i, 'nunavut'], [/^haudenosaunee/i, 'haudenosaunee'], [/^m[eé]tis/i, 'metis'], [/^mississaugas/i, 'mississaugas'], [/wendat/i, 'wendat'], [/^inuit/i, 'inuit'],
  [/^italy$/i, 'italy'], [/^france$/i, 'france'], [/^germany$/i, 'germany'], [/^japan$/i, 'japan'], [/^(union jack|united kingdom)$/i, 'united_kingdom'], [/^united states/i, 'united_states'],
];
/** 'none' = a flag of its own (a hotel, a club) that we do not draw; undefined = the map does not say. */
const kindOf = (t: Tags): string | undefined => { const n = t['flag:name']; return n ? (NAMES.find(([r]) => r.test(n))?.[1] ?? 'none') : t['flag:type'] === 'organisation' ? 'none' : undefined; };
/** On a roof, not beside the street. */
export const raised = (t: Tags): boolean => t.location === 'roof' || Number(t.level) > 0;
/** Roofs of landmark models, which buildings.json does not know: the terrace on the podium of City Hall, both ends of the Canada Life building. */
const ROOFS: [number, number, number][] = downtown([[30.1, -692.9, 7.45], [-348.2, -625.7, 52.1], [-349, -676.2, 52.1]]);
const r2 = (v: number): number => Math.round(v * 100) / 100, far = (a: Node, b: Node): number => Math.hypot(a.x - b.x, a.z - b.z);
const inside = (p: number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > z !== p[j + 1]! > z && x < ((p[j]! - p[i]!) * (z - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) c = !c; return c; };

/** `poles`: where the bake has put the poles that stand on the ground, they may have been moved a little. For StreetsFile.flags. */
export function flagsOf(nodes: Node[], poles: [number, number][], built?: BuildingsFile): NonNullable<StreetsFile['flags']> {
  const N = nodes.filter((n) => n.tags.man_made === 'flagpole').map((n) => ({ ...n, kind: kindOf(n.tags) })), out: NonNullable<StreetsFile['flags']> = [];
  // beside Canada's flag usually hang the province's and the City's
  for (const n of N) if (!n.kind) { const near = N.filter((q) => q !== n && far(q, n) < 15); n.kind = near.some((q) => q.kind === 'canada') ? (['ontario', 'toronto'].find((k) => !near.some((q) => q.kind === k)) ?? 'canada') : 'canada'; }
  const pairs = N.filter((n) => !raised(n.tags)).flatMap((n) => poles.map((p, i) => ({ n, i, d: Math.hypot(p[0] - n.x, p[1] - n.z) }))).filter((q) => q.d < 2.6).sort((a, b) => a.d - b.d), had = new Set<unknown>();
  for (const { n, i } of pairs) { if (had.has(n) || had.has(i)) continue; had.add(n).add(i); out.push([r2(poles[i]![0]), r2(poles[i]![1]), n.kind!]); }
  for (const n of N) if (raised(n.tags)) { const y = ROOFS.find((q) => Math.hypot(q[0] - n.x, q[1] - n.z) < 1)?.[2] ?? Math.max(0, ...(built?.buildings ?? []).filter((b) => inside(b.outer, n.x, n.z)).map((b) => b.y1)); if (y > 2) out.push([r2(n.x), r2(n.z), n.kind!, r2(y)]); }
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

if (import.meta.main) {
  const { loadOsm } = await import('./streets-osm.ts'), root = resolve(import.meta.dir, '../..'), path = resolve(process.argv[2] ?? resolve(root, 'public/data/streets.json')), raw = readFileSync(path, 'utf8'), s = JSON.parse(raw) as StreetsFile;
  if (JSON.stringify(s) !== raw.trimEnd()) throw new Error(`${path} would be written differently as a whole`);
  const osm = await loadOsm(), nodes = osm.nodes as Node[], up = nodes.filter((n) => n.tags.man_made === 'flagpole' && raised(n.tags)), had = s.furniture.length;
  // poles that belong on a roof and were put beside the house
  s.furniture = s.furniture.filter((f) => f[0] !== 'flagpole' || !up.some((n) => Math.hypot(n.x - f[1], n.z - f[2]) < 2.6) || nodes.some((n) => n.tags.man_made === 'flagpole' && !raised(n.tags) && Math.hypot(n.x - f[1], n.z - f[2]) < 2.6));
  const poles = s.furniture.filter((f) => f[0] === 'flagpole').map((f): [number, number] => [f[1], f[2]]); s.flags = flagsOf(nodes, poles, JSON.parse(readFileSync(resolve(root, 'public/data/buildings.json'), 'utf8')) as BuildingsFile);
  writeFileSync(path, JSON.stringify(s) + (raw.endsWith('\n') ? '\n' : '')); const count: Record<string, number> = {}; for (const f of s.flags) count[f[2]] = (count[f[2]] ?? 0) + 1;
  console.log(`${poles.length} poles on the ground (${had - s.furniture.length} taken away, they belong on a roof), ${s.flags.length} flags, ${s.flags.filter((f) => f[3] !== undefined).length} of them on roofs; poles without a flag: ${poles.filter((p) => !s.flags!.some((f) => f[3] === undefined && Math.hypot(f[0] - p[0], f[1] - p[1]) < 0.1)).length}`); console.log(Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', '));
}
