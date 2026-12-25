/** Car parks (public/data/parking.json): furniture on the lots, the mouths of the underground garages, and the open decks of the multi-storey ones. */
import { Geo, type V3 } from '../core/geo.ts';
import { M } from '../core/materials.ts';
import { PARKING_MODELS } from '../models/parking.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import type { ParkingFile } from '../shared/parking-types.ts';
import { rest } from '../shared/breathe.ts';
import { fetchLines } from '../shared/lines.ts';
import type { Objects } from './objects.ts';
import { addParking } from './streets-ready.ts';

const LEVEL = 3, DECK = 0.28;
export class Parking {
  /** Slots of the wheel stops, with x, z and height: the fair (fair.ts) takes away those on its ground. */ readonly stops: [slot: number, x: number, z: number, y: number][] = [];
  private winter: number[] = []; private objects: Objects | null = null;
  private constructor(readonly file: ParkingFile) {}

  /** Null without the file: the streets then have no car parks. Stalls and paint join those of the streets. */
  static async load(url: string, streets: StreetsFile): Promise<Parking | null> {
    try {
      const file = await fetchLines<ParkingFile>(url); await rest();
      addParking(streets, file);
      return new Parking(file);
    } catch (err) { console.warn('car parks were left out:', err); return null; }
  }

  /** The map's buildings that the decks replace. */
  get replaced(): Set<string> { return new Set(this.file.garages.map((g) => g.osm)); }
  get rings(): number[][] { return this.file.garages.map((g) => g.ring); }
  /** Where the lamps of the lots stand. */
  get lamps(): [number, number, number][] { return this.file.things.filter((t) => t[0] === 'lamp').map((t) => [t[1], t[2], t[3]]); }

  /** `car(t)` = a model of vehicle t that is cheap to draw many times, or -1. */
  place(obj: Objects, circle: (x: number, z: number, r: number) => void, car: (t: number) => number): void {
    this.objects = obj; const ids = new Map<string, number>();
    for (const [what, x, z, yaw] of this.file.things) {
      const d = PARKING_MODELS[what]; if (!d) continue; let id = ids.get(what);
      if (id === undefined) { ids.set(what, (id = obj.addModel(`parking.${what}`, [d.build()], { maxDist: d.maxDist, shadow: d.shadow }))); if (what === 'snowpile') this.winter.push(id); }
      const slot = obj.place(id, { x, y: what === 'dropkerb' || what === 'gate' ? 0 : what.startsWith('portal') ? 0 : CURB_H, z, yaw }); if (what === 'stop') this.stops.push([slot, x, z, CURB_H]); if (d.solid && what !== 'snowpile') circle(x, z, d.solid);
    }
    this.file.garages.forEach((q, n) => this.garage(obj, q, n, car));
    this.season(false);
  }
  season(cold: boolean): void { for (const id of this.winter) this.objects?.setHidden(id, !cold); }

  private garage(obj: Objects, q: ParkingFile['garages'][number], n: number, car: (t: number) => number): void {
    const r = q.ring, N = r.length / 2; let cx = 0, cz = 0, area = 0;
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; cx += r[i * 2]! / N; cz += r[i * 2 + 1]! / N; area += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; }
    const local = r.map((v, i) => v - (i & 1 ? cz : cx)), near = new Geo(), far = new Geo(), top = q.levels * LEVEL, sense = area > 0 ? 1 : -1;
    const gate = q.gate ? [q.gate[0] - cx, q.gate[1] - cz] : [1e9, 1e9];
    for (let L = 1; L < q.levels; L++) { const y = L * LEVEL; for (const g of [near, far]) g.use(M.concrete).extrude(local, y - DECK, y, { topMat: M.asphalt, bottom: true }); }
    near.use(M.asphalt).cap(local, 0.17, true);
    let cars = 0; const rnd = (): number => { const s = Math.sin((n + 1) * 91.7 + ++cars * 12.9898) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, x0 = local[i * 2]!, z0 = local[i * 2 + 1]!, x1 = local[j * 2]!, z1 = local[j * 2 + 1]!, len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.4) continue;
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len, ix = -uz * sense, iz = ux * sense; // inwards
      const P = (s: number, d: number, y: number): V3 => [x0 + ux * s + ix * d, y, z0 + uz * s + iz * d];
      /** A wall along the edge between s0 and s1, seen from both sides. */
      const wall = (g: Geo, s0: number, s1: number, y0: number, y1: number): void => { const a = P(s0, 0, y0), b = P(s1, 0, y0), c = P(s1, 0, y1), d = P(s0, 0, y1), e = P(s0, 0.2, y0), f = P(s1, 0.2, y0), h = P(s1, 0.2, y1), k = P(s0, 0.2, y1); if (sense > 0) { g.quad(b, a, d, c).quad(e, f, h, k).quad(c, d, k, h); } else { g.quad(a, b, c, d).quad(f, e, k, h).quad(d, c, h, k); } };
      const s = (gate[0]! - x0) * ux + (gate[1]! - z0) * uz, here = Math.abs((gate[0]! - x0) * ix + (gate[1]! - z0) * iz) < 0.6 && s > 0 && s < len;
      for (let L = 0; L <= q.levels - 1; L++) {
        const y = L === 0 ? 0 : L * LEVEL - DECK, h = L === 0 ? 1.15 : DECK + 1.07;
        for (const g of [near, far]) { g.use(M.concrete); if (L === 0 && here) { if (s - 3.2 > 0.1) wall(g, 0, s - 3.2, y, h); if (s + 3.2 < len - 0.1) wall(g, s + 3.2, len, y, h); } else wall(g, 0, len, y, y + h); }
      }
      const bays = Math.max(1, Math.round(len / 7.6));
      for (let k = 0; k < bays; k++) { const at = (k * len) / bays + 0.25; if (here && Math.abs(at - s) < 3.2) continue; const [x, , z] = P(at, 0.42, 0); for (const g of [near, far]) g.use(M.concreteDark).box(x, (top - LEVEL) / 2 + 0.55, z, 0.42, top - LEVEL + 1.1, 0.42); }
      if (len < 9) continue;
      for (let L = 1; L < q.levels; L++) for (let a = 2; a + 2.4 < len; a += 6) { const [x, , z] = P(a + 1.2, 2.6, 0); near.use(M.lampWhite).box(x, L * LEVEL - DECK - 0.04, z, Math.abs(ux) * 1.4 + 0.12, 0.05, Math.abs(uz) * 1.4 + 0.12); }
      for (let L = 0; L < q.levels; L++) for (let a = 4; a < len - 4; a += 2.7) {
        if (rnd() > (L === q.levels - 1 ? 0.3 : 0.45) || (L === 0 && here && Math.abs(a - s) < 5)) continue;
        const id = car([0, 0, 1, 2, 2, 2][Math.floor(rnd() * 6)]!); if (id < 0) continue; const [x, , z] = P(a, 3.1, 0);
        obj.place(id, { x: x + cx, y: L === 0 ? 0.17 : L * LEVEL, z: z + cz, yaw: Math.atan2(ix, iz), tint: ([0xe8e8e8, 0x202022, 0x8a8c90, 0x5a1c1c, 0x1c2c58, 0xb8bcc0][Math.floor(rnd() * 6)]!) >>> 0 });
      }
    }
    // the stair tower in one corner, with a slit of glass that is lit all night
    const tx = local[0]! + (0 - local[0]!) * (3.2 / Math.hypot(local[0]!, local[1]!)), tz = local[1]! + (0 - local[1]!) * (3.2 / Math.hypot(local[0]!, local[1]!));
    for (const g of [near, far]) g.use(M.concreteDark).box(tx, (top + 2.6) / 2, tz, 3.6, top + 2.6, 3.6);
    near.use(M.lampWhite).box(tx, (top + 1.6) / 2, tz, 0.35, top, 3.63).box(tx, (top + 1.6) / 2, tz, 3.63, top, 0.35);
    const id = obj.addModel(`parking.garage.${n}`, [near, far], { lodDist: [160], maxDist: 1500, shadow: 220 });
    obj.place(id, { x: cx, y: 0, z: cz, yaw: 0 });
    if (q.gate) { const g = PARKING_MODELS.gate!; obj.place(obj.addModel(`parking.gate.${n}`, [g.build()], { maxDist: g.maxDist, shadow: g.shadow }), { x: q.gate[0], y: 0, z: q.gate[1], yaw: q.gate[2] }); }
  }
}
