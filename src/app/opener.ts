/** The page's side of workers/open.ts: whatever lies ready (world/ready.ts) is asked for here and comes as soon as one of two workers has it open. */
import type { PackedGeo } from '../world/pack.ts';
import { Desk } from '../shared/desk.ts';
import { HALVES } from '../shared/halves.ts';
import { FLEET, type Head, plantFile, readyPath, SIGNS } from '../world/ready.ts';
import type { Hung } from '../world/ready-signs.ts';
import { isFine } from '../world/ready-shapes.ts';
import { Coming, type Shelf } from '../world/shelf.ts';
import type { PlantSquare } from '../world/plant-squares.ts';
import type { Far, Square, Told, Vehicles, Wish } from '../workers/open.ts';

const HANDS = 2;
/** Number of the signs among the parts of the map: they hang all over it. */ export const OF_SIGNS = HALVES.length, /** and of the vehicles */ OF_FLEET = OF_SIGNS + 1;
export class Opener {
  private readonly desk = new Desk('open', HANDS);
  /** Tells the workers what the materials of a part are called on this page. Until then they fetch, but open nothing in which there are any. */
  know(half: number, { mats }: Pick<Head, 'mats'>, ids: Uint16Array): void { const sharp = Uint8Array.from(mats, (m) => (isFine(m) ? 1 : 0)); this.desk.tell({ names: { half, ids, sharp } } satisfies Told); }
  private url(half: number, name: string): string { return new URL(half === OF_SIGNS ? SIGNS + name : half === OF_FLEET ? FLEET + name : readyPath(HALVES[half]!, name), document.baseURI).href; }
  /** What is known of all signs, and all vehicles as they look from a few steps away. */
  signs(): Promise<Hung> { return this.desk.ask({ url: this.url(OF_SIGNS, 'base.bin'), what: 'signs' } satisfies Wish); }
  fleet(): Promise<Vehicles> { return this.desk.ask({ url: this.url(OF_FLEET, 'base.bin'), what: 'fleet' } satisfies Wish); }
  square(half: number, i: number): Promise<Square> { const { dx, dz } = HALVES[half]!, url = this.url(half, `ground/${i}.bin`); return this.desk.ask({ url, half, what: 'square', dx, dz } satisfies Wish); }
  far(half: number): Promise<Far> { const { dx, dz } = HALVES[half]!, url = this.url(half, 'far.bin'); return this.desk.ask({ url, half, what: 'far', dx, dz } satisfies Wish); }
  /** What grows in a square; `x`, `z`: its corner. */
  plants(k: number, x: number, z: number): Promise<PlantSquare> { return this.desk.ask({ url: new URL(plantFile(k), document.baseURI).href, what: 'plants', x, z } satisfies Wish); }
  /** The `k`th shape in a file. Always the same worker for one file, which keeps it open for a while. */
  shape(half: number, name: string, k: number): Promise<PackedGeo> { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; const url = this.url(half, name); return this.desk.ask({ url, half, what: 'shape', k } satisfies Wish, h); }
  /** A shape that is known but not here: `Objects.stock` fetches it when somebody comes near. */
  shelf(head: PackedGeo, half: number, name: string, k: number): Shelf { return new Coming(head, () => this.shape(half, name, k)); }
}
