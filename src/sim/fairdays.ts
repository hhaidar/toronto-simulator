/** What the days of the Exhibition mean for the streets: Princes' Boulevard and the lanes on the grounds belong to those on foot, and people on the city's own pavements walk round what stands there. */
import { CLOSED, FAIR_DAYS } from '../models/fair/plan.ts';
import { obstacles } from '../models/fair/ways.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { DOWNTOWN } from '../shared/sheets.ts';
import type { SideStreets } from './side.ts';
import type { Walk } from './walk.ts';

/** Does the fair stand on this day? Its grounds are on the downtown map. */
export const fairStands = (env: Pick<EnvState, 'season' | 'day'>): boolean => DOWNTOWN && env.season === Season.Summer && env.day >= FAIR_DAYS[0] && env.day <= FAIR_DAYS[1];
export class FairDays {
  private on = false; private readonly shut: Uint8Array;
  constructor(streets: StreetsFile, private readonly side: SideStreets, private readonly walk: Walk) {
    this.shut = Uint8Array.from(streets.edges, (e) => { const p = e.pts; let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]!; z += p[i + 1]!; } x /= p.length / 2; z /= p.length / 2; return +(z > 380 && z < 870 && CLOSED.some(([name, x0, x1]) => (e.name ?? '') === name && x > x0 && x < x1)); });
  }
  /** Is edge e closed to traffic just now? */ closed(e: number): boolean { return this.on && this.shut[e] === 1; }
  update(env: EnvState): void { const on = fairStands(env); if (on === this.on) return; this.on = on; this.side.closed = on ? this.shut : null; this.walk.detour(on ? obstacles([]).filter((q) => q[2] > 0.2) : null); }
}
