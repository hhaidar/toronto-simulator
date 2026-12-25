/** On-disk schema of public/data/extras.json: what stands, hangs and is painted along the streets besides the furniture. Written by tools/data/extras.ts. */

/** Overhead line kinds. */
export const WIRE = { /** what the streetcar's pantograph slides along */ Contact: 0, /** carries the contact wire across the street */ Span: 1, /** pulls it sideways in curves */ Pull: 2, /** thick black power cable from pole to pole */ Feeder: 3, /** holds the contact wire under a bridge: from the underside down to the wire, leaning by a hair along the track */ Drop: 4 } as const;

/** Hinge of the lid of a house's black cart (`cart_black` in models/props/carts.ts): height, and how far behind its middle. */
export const HINGE = { y: 0.885, z: 0.24 } as const;

/** Something a wire ends on. */
export const END = { /** round pole of a street lamp: needs a clamp */ Lamp: 0, /** wall: needs an eye bolt */ Wall: 1, /** our own pole, which has its clamps already */ Pole: 2, /** another wire */ Wire: 3 } as const;

export interface ExtrasFile {
  version: 1;
  /** Each [kind, endA, endB, x0, y0, z0, x1, y1, z1, …]: straight from point to point. */ wires: number[][];
  /** Where the contact wire has to duck under a bridge, see wire-height.ts. */ low?: number[][];
  /** Fingerprint of the lamps this was made for, see lampsKey. */ lamps: string;
  /** Street lamps (index into StreetsFile.lamps) that hang on a wooden pole instead of a concrete one: [lamp, variant]. */ wooden: [number, number][];
  /** Wooden poles of their own: [x, z, yaw, variant]. */ poles: [number, number, number, number][];
  /**
   * Lines between wooden poles, numbered lamps first (as in `wooden`), then `poles`. [a, b, what]: bit 1 = high voltage on top, 2 = low voltage,
   * 4 = telephone and television, 8 = only a lamp's feed across the street.
   */ lines: [number, number, number][];
  /** Feeds from a pole into a house: [pole, x, y, z on the wall, outward normal x, z]. */ drops: number[][];
  /** Models by name: [x, y, z, yaw, size, colour as 0xBBGGRR]; without a colour the seed that picks one comes from the place. */ things: Record<string, number[][]>;
  /** The same, shown only in winter. */ winter: Record<string, number[][]>;
  /** Walls that are painted: [x, z of the start, angle atan2(z, x) of the direction], as in Wall of facade.wgsl. */ walls: [number, number, number][];
  /** Ground floors that differ from what src/world/backs.ts gives them, because something hangs or stands there: [x, z, angle as in `walls`, word of packFloor]. */ floors?: number[][];
  /** Base coats for paintings: 0xAARRGGBB with red in the lowest byte, A = how much covers. */ coats: number[];
  /** Paint on walls: [picture, wall, metres along the wall, y, width, height, layer, base coat (index + 1, 0 = none), turn of the hue]. Pictures are numbered as in art.json, -1 is only a base coat. Zeros at the end are left out. */ prints: number[][];
  /**
   * Sheets on things: [picture, what it is made of (SHEET in prints.ts), x, y, z of its middle, yaw it looks to, width, height, radius of the pole it goes
   * around (then x, z are the pole's axis) or 0, roll, turn of the hue, 0 = always / 1 = only in winter / 2 = not in winter]. Zeros at the end are left out.
   */ papers: number[][];
  /** Where steam rises in the cold: [x, y, z]. */ vents: [number, number, number][];
  /** Trees with small lights in winter: [x, z] exactly as in StreetsFile.trees. */ litTrees: [number, number][];
  /** Snowflakes of light on lamp poles in winter: [x, y, z of the middle, yaw]. */ flakes: [number, number, number, number][];
  /** Strings of bulbs over a street or a terrace, all year: [x0, y0, z0, x1, y1, z1, sag]. */ festoons: number[][];
  /** The big tree of the square in winter: x, z, height. */ spruce: [number, number, number] | null;
  /** Closed loop for skaters on the rink of City Hall, places to sit and to put skates on [x, z, yaw], and where buskers would play [x, z, yaw]. For whoever adds the people. */
  people: { rink: [number, number][]; benches: [number, number, number][]; buskers: [number, number, number][] };
}

/** public/data/murals.json, written by tools/data/murals.ts: paintings of Kensington Market. Same records as in ExtrasFile; `prints` and `papers` count the pictures of market-art.json, `old` are prints with pictures of art.json. */
export type MuralsFile = Pick<ExtrasFile, 'walls' | 'coats' | 'prints' | 'papers'> & { old: number[][] };

/** public/data/art.json: where each picture lies on public/textures/art.webp, in pixels. */
export interface ArtFile { size: number; pictures: { id: string; x: number; y: number; w: number; h: number; cut: boolean }[] }

/** Poles, wires and banners name lamps by number. After any change of the lamps in streets.json, run `bun tools/data/extras.ts` again. */
export const lampsKey = (lamps: readonly (readonly number[])[]): string => { let h = 7; for (const l of lamps) h = (Math.imul(h, 31) + Math.round(l[0]! * 100) * 17 + Math.round(l[1]! * 100)) | 0; return `${lamps.length}:${h}`; };
