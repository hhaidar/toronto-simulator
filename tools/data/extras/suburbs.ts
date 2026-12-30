/**
 * What tools/valley/suburbs.ts has planned before the houses and at the plazas of the suburbs: garage doors, carports, steps, ways to the door, hedges and beds go into homes.json,
 * bins, meters and back doors into the extras. Only the valley has such a plan.
 */
import { existsSync, readFileSync } from 'node:fs';
import type { ExtrasFile } from '../../../src/world/extras-types.ts';
import { PART, type HomesFile } from '../../../src/world/homes-types.ts';
import { SPART } from '../../../src/world/suburb-types.ts';
import { VALLEY } from '../../../src/shared/valley.ts';
import { SUBURBS, type SuburbFile } from '../../valley/suburb-file.ts';

/** `claim` keeps others from putting something on the same spot. */
export function suburbYards(homes: HomesFile, extras: ExtrasFile, claim: (x: number, z: number, r: number) => void): void {
  if (!VALLEY || !existsSync(SUBURBS)) return; const p = JSON.parse(readFileSync(SUBURBS, 'utf8')) as SuburbFile;
  homes.parts.push(...p.parts); homes.hedges.push(...p.hedges); homes.beds.push(...p.beds); homes.plants.push(...p.plants); homes.yards.push(...p.yards); for (const id in p.props) (homes.props[id] ??= []).push(...p.props[id]!); for (const id in p.things) (extras.things[id] ??= []).push(...p.things[id]!);
  for (const [kind, x, , z, yaw, a = 0] of p.parts as [number, number, number, number, number, number?][]) { const [fx, fz] = [-Math.sin(yaw), -Math.cos(yaw)]; if (kind === PART.Path) for (let t = 0.5; t < a; t += 0.8) claim(x + fx * t, z + fz * t, 0.6); else if (kind === SPART.Stoop || kind === SPART.Garage) claim(x + fx * 0.8, z + fz * 0.8, Math.max(0.9, a / 2)); }
  for (const [, , x0, z0, x1, z1] of p.hedges as [number, number, number, number, number, number][]) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6); for (let i = 0; i <= n; i++) claim(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.4); } for (const l of Object.values(p.things)) for (const [x, , z] of l) claim(x!, z!, 0.6);
  console.log(`suburbs: ${p.parts.length} parts, ${p.hedges.length} hedges, ${p.beds.length} beds, ${Object.values(p.things).reduce((n, l) => n + l.length, 0)} things`);
}
