/**
 * The stations of the subway as they are seen: dug by a worker when somebody comes near, set up piece by piece, taken away again when they are far.
 * What the screens say changes with the trains. Kerbs, railings and signs in the street: metro-street.ts.
 */
import { dig } from '../app/jobs.ts';
import { metroLocal, type MetroFile, type MetroStation } from '../shared/metro.ts';
import { isOpen } from '../models/metro/index.ts';
import { trainTimes } from '../models/metro/hall.ts';
import type { MetroDraw, Handle } from './metro-draw.ts';
import type { DugStation } from './metro-dig.ts';
import type { MetroWalk } from './metro-walk.ts';

/** What this needs of app/metro.ts. */
export interface MetroSide { readonly file: MetroFile; readonly draw: MetroDraw; readonly walk: MetroWalk; readonly trains: { next(station: number, track: number): number } }
interface Eye { x: number; y: number; z: number; yaw: number }
interface There { d: DugStation; todo: number; pieces: Handle[]; solids: ReturnType<MetroWalk['add']>[]; texts: (Handle | null)[]; said: string[] }
/** Metres from the box of a station at which it is dug while somebody rides towards it, and at which it is filled in again. */ const AHEAD = 230, BEHIND = 340;

export class MetroStations {
  /** The clock of the city, hours. */ hour = 12; private there = new Map<number, There>(); private asked = new Set<number>(); private slow = 0;
  constructor(private readonly metro: MetroSide) {}
  /** How people walk through the hall of a station. */ ways(station: number): DugStation['ways'] { return this.there.get(station)?.d.ways ?? []; }
  /** Where they stand about in it. */ stays(station: number): DugStation['stays'] { return this.there.get(station)?.d.stays ?? []; }
  /** What stands at a station where people can wait, once it is there. */ perches(station: number): DugStation['perches'] { return this.there.get(station)?.d.perches ?? []; }

  /** Metres from somebody to the box of a station. */
  private away(st: MetroStation, x: number, z: number): number { const [s, t] = metroLocal(st, x, z); return Math.hypot(Math.max(0, Math.abs(s) - st.half - 14), Math.max(0, Math.abs(t) - 12)); }

  update(dt: number, cam: Eye, near: number, eager: boolean): void {
    const S = this.metro.file.stations, below = cam.y < 0;
    S.forEach((st, i) => {
      const d = this.away(st, cam.x, cam.z), want = isOpen(st.id) && (i === near || (below && d < AHEAD));
      if (want && !this.there.has(i) && !this.asked.has(i)) { this.asked.add(i); void dig(st).then((q) => { this.asked.delete(i); this.set(i, q); }, (err: unknown) => console.warn(`${st.name} stays empty:`, err)); }
      if (i !== near && d > BEHIND && this.there.has(i)) this.clear(i);
    });
    // a few pieces a frame: a mesh of its own for each costs the main thread time
    for (const q of this.there.values()) { const t0 = performance.now(); while (q.todo < q.d.pieces.length && (eager || performance.now() - t0 < 1.5)) { const p = q.d.pieces[q.todo++]!; q.pieces.push(this.metro.draw.add(p.geo, q.d.at, p.far, p.from)); if (q.todo === q.d.pieces.length) for (const r of q.d.pieces) r.geo = null as never; } }
    if ((this.slow -= dt) < 0) { this.slow = 1; for (const [i, q] of this.there) this.tell(i, q); }
  }
  private set(i: number, d: DugStation): void {
    const m = this.metro, id = `station.${i}`; m.draw.light.rows(id, d.rows); m.draw.light.tree(id, d.rays);
    this.there.set(i, { d, todo: 0, pieces: [], solids: d.blocks.map((b) => m.walk.add(i, b[0], b[1], b[2], b[3], b[4], b[5], b[6])), texts: d.screens.map(() => null), said: d.screens.map(() => '') });
  }
  private clear(i: number): void { const q = this.there.get(i)!, m = this.metro, id = `station.${i}`; m.draw.light.rows(id, null); m.draw.light.tree(id, null); for (const h of q.pieces) m.draw.drop(h); for (const h of q.texts) if (h) m.draw.drop(h); for (const s of q.solids) m.walk.remove(i, s); this.there.delete(i); }
  /** The next trains, in real type: only what has changed is set anew. */
  private tell(i: number, q: There): void {
    q.d.screens.forEach((s, k) => {
      const t = this.metro.trains.next(i, s.track); if (!Number.isFinite(t)) return; const m = t < 25 ? 0 : Math.max(1, Math.round(t / 60)), h = Math.floor(this.hour) % 12 || 12, min = Math.floor((this.hour % 1) * 60), text = `${m} ${h}:${String(min).padStart(2, '0')}`; if (text === q.said[k]) return;
      q.said[k] = text; const old = q.texts[k]; if (old) this.metro.draw.drop(old); q.texts[k] = this.metro.draw.add(trainTimes(this.metro.file.tracks[s.track]!.to, [m, m + 4, m + 8], text.split(' ')[1]!), { x: s.x, y: s.y, z: s.z, yaw: s.yaw }, 40, 2);
    });
  }
}

