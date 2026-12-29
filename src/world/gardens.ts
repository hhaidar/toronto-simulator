/** The page's side of workers/gardens.ts: the tiles before the houses are known from the start, their shapes come when somebody is near (`Objects.stock`). */
import type { Mat } from '../core/materials.ts';
import type { Lod } from '../models/props/kit.ts';
import { Desk } from '../shared/desk.ts';
import type { Wish } from '../workers/gardens.ts';
import { adopt, type PackedGeo } from './pack.ts';
import { Coming } from './shelf.ts';

/** Numbers of a tile: its middle, how far it reaches around it, from which height to which. */ const TILE = 5;
export class Gardens {
  private constructor(private readonly desk: Desk, private readonly tiles: Float32Array) {}
  static async open(): Promise<Gardens> {
    const desk = new Desk('gardens', 1, true); try { const { tiles, mats } = await desk.ask<{ tiles: Float32Array; mats: readonly Mat[] }>({ page: document.baseURI } satisfies Wish); desk.tell({ ids: adopt([], mats) }); return new Gardens(desk, tiles); } catch (err) { desk.leave(); throw err; }
  }
  /** All of them, with nothing on the graphics chip yet. */
  *[Symbol.iterator](): Generator<{ x: number; z: number; lods: Coming[] }> {
    for (let i = 0; i < this.tiles.length / TILE; i++) { const [x, z, r, lo, hi] = this.tiles.subarray(i * TILE, (i + 1) * TILE) as unknown as [number, number, number, number, number], head: PackedGeo = { buf: new ArrayBuffer(0), n: 0, min: [-r, lo, -r], max: [r, hi, r], opaque: null, cut: null, tris: 0, panes: 0, halls: 0, ways: 0, r, parts: [] }; yield { x, z, lods: ([0, 1, 2] as const).map((lod) => new Coming(head, () => this.desk.ask<PackedGeo>({ tile: i, lod } satisfies Wish))) }; }
  }
}
