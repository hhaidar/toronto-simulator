/**
 * Ground before a landmark that furnishes it itself: tables under the City's licences, rails, heaters and signs that the baked files put there are left out. Everybody who reads those files
 * (the page and its workers) asks here, so they agree.
 */
import type { StreetsFile } from './city-types.ts';
import { downtown } from './sheets.ts';

/** x0, z0, x1, z1 */
const OWN: readonly (readonly [number, number, number, number])[] = downtown([
  [-414.4, -171.3, -388.4, -168.4], [-389.3, -216, -387.7, -181.4], // Union Building, 212 King Street West: porch, landing and terrace on King Street, terrace on Simcoe Street
]);
export const ownGround = (x: number, z: number): boolean => OWN.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
/** Takes the tables off the list of the street's furniture itself. */
export function clearTables(furniture: StreetsFile['furniture']): void { for (let i = furniture.length - 1; i >= 0; i--) { const [id, x, z] = furniture[i]!; if ((id === 'patio_set' || id === 'patio_umbrella') && ownGround(x, z)) furniture.splice(i, 1); } }
/** The same for things and papers of extras.json. */
export function clearThings(file: { things: Record<string, number[][]>; papers: number[][] }): void { for (const id in file.things) file.things[id] = file.things[id]!.filter(([x, , z]) => !ownGround(x!, z!)); file.papers = file.papers.filter((p) => !ownGround(p[2]!, p[4]!)); }
