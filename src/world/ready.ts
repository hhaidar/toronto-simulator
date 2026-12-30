/**
 * The city as tools/build.ts has raised it once for everybody (tools/ready.ts): one folder for each part of a map that is put together, everything in the metres of that part. `base.bin` is what there is to know of
 * all of it, and how its landmarks look from afar; near shapes lie in files of their own (bridges from afar in one, bridges/far.bin), and the ground in squares, so that a visitor gets what is around him and no more. While developing there is none of this,
 * and workers build the city anew every time (workers/site.ts).
 */
import type { Mat } from '../core/materials.ts';
import { FILES } from '../shared/files.ts';
import { HALVES, type Half } from '../shared/halves.ts';
import type { PackedSite, PackedTop } from '../workers/site.ts';

/** Letters of a mark. */ const MARK = 8;
/** Marks of these folders in the list of files. */ export const folderOf = (h: Half): string => `ready/${h.part?.of ?? 'whole'}`;
/** Is there a city that only has to be fetched? */
export const READY = HALVES.every((h) => h.part && !!FILES[folderOf(h)]);
/** Address of a file of it, next to the page. */
export const readyPath = (h: Half, name: string): string => `f/${folderOf(h)}/${FILES[folderOf(h)]!.slice(0, 8)}/${name}`;
/** Room for what light can hit among the houses of a part (tools/ready-rays.ts), and a little more: no two engines round a sine alike, and so one browser cuts a wall more than another. */
export const raysOf = (h: Half): { nodes: number; prims: number } => { const [, nodes, prims] = FILES[folderOf(h)]!.split('-').map((v) => parseInt(v, 36)) as [number, number, number], ample = (n: number): number => Math.ceil(n * 1.01) + 500; return { nodes: ample(nodes), prims: ample(prims) }; };

/** The same for a file that is called '/ready/<folder>/<file>', as in app/first.ts. */
export const readyAt = (path: string): string => path.replace(/^\/ready\/([^/]+)\//, (_, f: string) => `f/ready/${f}/${FILES[`ready/${f}`]?.slice(0, MARK)}/`);

/** Lanes and footpaths, which the build lays out for the whole map at once (sim/ways.ts); null while developing. */
export const WAYS: string | null = READY && FILES['ready/ways'] ? `f/ready/ways/${FILES['ready/ways']}/ways.bin` : null;

/** Folder of the streets, which the build puts in order for the whole map at once (world/ready-streets.ts); null while developing. */
export const STREETS: string | null = READY && FILES['ready/streets'] ? `f/ready/streets/${FILES['ready/streets']}/` : null;

/** Folder of the signs, which the build hangs up for the whole map at once (world/ready-signs.ts); null while developing. */
export const SIGNS: string | null = READY && FILES['ready/signs'] ? `f/ready/signs/${FILES['ready/signs']}/` : null;

/** Folder of the vehicles, which the build makes once for everybody (tools/ready-fleet.ts); null while developing. */
export const FLEET: string | null = READY && FILES['ready/fleet'] ? `f/ready/fleet/${FILES['ready/fleet']}/` : null;

/** What grows, which the build plants for the whole map at once (world/plant-squares.ts): the folder, and behind its mark, a bit for each, which squares there are. */
const planted = READY ? FILES['ready/plants'] : undefined;
/** Has the build done the gardener's work? */ export const PLANTED = !!planted;
export const hasPlants = (k: number): boolean => ((parseInt(planted![MARK + (k >> 2)] ?? '0', 16) >> (k & 3)) & 1) === 1, plantFile = (k: number): string => `f/ready/plants/${planted!.slice(0, MARK)}/${k}.bin`;

/** What stands at the head of base.bin. */
export interface Head {
  /** The materials with the numbers that they have in these files. */ mats: Mat[]; /** Number of the boards' one, and of those through which light passes from behind (world/model-prims.ts). */ screen: number; open: number[];
  /** Squares of the ground, row after row: 0 where there is nothing, or one more than the triangles in it that rays can hit. */ cols: number; rows: number; squares: number[];
}
/** What is known of the city without its houses. Shapes that lie in files of their own have no corners here. */
export interface Facts {
  rings: number[][]; /** houses of the map that make room for landmarks */ gone: number[]; site: Omit<PackedSite, 'height' | 'city' | 'ground' | 'over' | 'edges' | 'mats'>;
  ground: Pick<PackedSite['ground'], 'vents' | 'solids'>; /** see Spy in workers/site.ts */ under: number[]; track: PackedTop['track']; paint?: PackedTop['paint'];
}
/** One number for the heights before there are houses, a centimetre each. */ export const RISE = 100;
