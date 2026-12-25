/**
 * What things below ground are made of. A surface is a material of the registry, so tools and rays know its colour, and a line in a table
 * of its own (metro.wgsl) that says how it is laid: tiles and their joints, the chips of a terrazzo, studs, ribs. UVs are in metres.
 */
import { defineMaterial, materialTable, TEX_LAYERS, type TexName } from '../core/materials.ts';

type RGB = [number, number, number];
interface Joint { /** metres */ w: number; h?: number; joint: number; jointColor?: RGB }
export type Pattern =
  | ({ kind: 'tiles'; h: number; /** share of a tile by which every other row is shifted */ bond?: number; /** how different their colours are */ tone?: number; /** how much they lean, as a slope */ tilt?: number; /** rounded edge, metres */ edge?: number; grime?: number } & Joint)
  | { kind: 'terrazzo'; /** size of the larger chips, metres */ chip: number; /** 0..1 */ contrast?: number; /** share of dark chips */ dark?: number; warm?: number; w?: number; h?: number; joint?: number; jointColor?: RGB }
  | { kind: 'studs'; pitch: number; r: number; plate: number; joint?: number; jointColor?: RGB }
  | { kind: 'lamp'; w: number; h?: number; joint: number; jointColor?: RGB; /** length of one lamp */ each?: number }
  | ({ kind: 'cast'; tex: TexName; size?: number; /** how much of the photograph shows */ grain?: number; bump?: number; stain?: number } & Partial<Joint>)
  | ({ kind: 'paint'; uneven?: number; stain?: number } & Partial<Joint>)
  | { kind: 'holes'; w: number; h: number; r: number }
  | ({ kind: 'brushed' } & Partial<Joint>)
  | { kind: 'rings'; ring: number; segment: number; flange: number; stain?: number }
  /** face of a clock, uv from its middle, `r` its radius: shows the time of the city */ | { kind: 'dial'; r: number }
  /** next trains, uv from the lower left corner. u beyond 10 or 20 says for which track: 10 * (station * 2 + track) */ | { kind: 'board'; w: number; h: number };
export interface SurfaceDef { /** sRGB */ color: RGB; rough: number; metal?: number; /** what it shines with, sRGB, and how strongly */ glow?: RGB; power?: number; /** its light comes from a row of lamps (render/metro.ts), the surface only shows them */ lamp?: boolean; pattern?: Pattern }

const KIND = { tiles: 1, terrazzo: 2, studs: 3, lamp: 4, cast: 5, paint: 6, holes: 7, brushed: 8, rings: 9, dial: 10, board: 11 } as const, CLS_LAMP = 9, lin = (c: number) => Math.pow(Math.max(0, c), 2.2);
const table: number[] = [], index = new Map<number, number>(), lamps = new Set<number>();
/** Number of the surface behind a material, for metro.wgsl. */ export const surfaceOf = (material: number): number | undefined => index.get(material);
/** Is it the front of a lamp? Rays treat those differently. */ export const isLamp = (material: number): boolean => lamps.has(material);
export const surfaceTable = (): Float32Array => new Float32Array(table);
/** Every surface with its number, for a worker that has numbers of its own. */ export const surfaceNames = (): [string, number][] => { const T = materialTable(); return [...index.keys()].map((id) => [T[id]!.name, id]); };

/** Defines a surface; at module scope, like materials. Returns the number to `use` in a Geo. */
export function surface(name: string, d: SurfaceDef): number {
  const p = d.pattern, g = d.glow ?? [0, 0, 0], e = d.glow ? (d.power ?? 1) : 0, id = defineMaterial(`metro.${name}`, { color: d.color, rough: d.rough, metal: d.metal, noSnow: true, ...(p?.kind === 'cast' && { tex: p.tex, texSize: p.size }), ...(d.glow && { emissive: d.glow, emit: e }) });
  if (index.has(id)) return id; index.set(id, table.length / 24); if (d.lamp) lamps.add(id);
  let a = [0, 0, 0, 0], b = [0, 0, 0, 0], j: RGB = [0.4, 0.4, 0.4], layer = -1, size = 0;
  switch (p?.kind) {
    case 'tiles': a = [p.w, p.h, p.joint, p.bond ?? 0]; b = [p.tone ?? 0.05, p.tilt ?? 0.004, p.edge ?? 0.003, p.grime ?? 0.16]; break;
    case 'terrazzo': a = [p.chip, p.w ?? 1, p.h ?? 1, p.joint ?? 0]; b = [p.contrast ?? 0.8, p.dark ?? 0.16, p.warm ?? 0.5, 0]; break;
    case 'studs': a = [p.pitch, p.r, p.plate, p.joint ?? 0.004]; break;
    case 'lamp': a = [p.w, p.h ?? 0, p.joint, p.each ?? 1.2]; break;
    case 'cast': a = [p.w ?? 1, p.h ?? 0, p.joint ?? 0, 0]; b = [p.grain ?? 1, p.bump ?? 0.8, p.stain ?? 0.2, 0]; layer = TEX_LAYERS.indexOf(p.tex); size = p.size ?? 0; break;
    case 'paint': a = [p.w ?? 1, p.h ?? 0, p.joint ?? 0, 0]; b = [p.uneven ?? 0.006, 0, p.stain ?? 0.12, 0]; break;
    case 'holes': a = [p.w, p.h, p.r, 0]; break;
    case 'brushed': a = [p.w ?? 1, 0, p.joint ?? 0, 0]; break;
    case 'rings': a = [p.ring, p.segment, p.flange, 0]; b = [0, 0, p.stain ?? 0.4, 0]; break;
    case 'dial': a = [p.r, 0, 0, 0]; break;
    case 'board': a = [p.w, p.h, 0, 0]; break;
  }
  if (p && 'jointColor' in p && p.jointColor) j = p.jointColor;
  table.push(...d.color.map(lin), d.rough, ...g.map((c) => lin(c) * e), d.metal ?? 0, p ? KIND[p.kind] : 0, layer, size, d.lamp ? CLS_LAMP : 0, ...a, ...b, ...j.map(lin), 0); return id;
}
/** Lamps over platforms look this bright; everything else below ground is lit by them. A row of them is a foot wide. */
export const LAMP = 11;
const tube = (name: string, color: RGB, power: number, w: number, h: number, joint: number, each: number) => surface(name, { color: [0.86, 0.87, 0.88], rough: 0.4, glow: color, power, lamp: true, pattern: { kind: 'lamp', w, h, joint, jointColor: [0.62, 0.64, 0.66], each } });

/** Ready ones, for stations, tunnels and trains. */
export const S = {
  // floors
  terrazzoGrey: surface('terrazzo.grey', { color: [0.66, 0.66, 0.65], rough: 0.13, pattern: { kind: 'terrazzo', chip: 0.011, contrast: 0.85, dark: 0.18, w: 1.2, h: 1.2, joint: 0.003, jointColor: [0.42, 0.42, 0.41] } }),
  terrazzoCove: surface('terrazzo.cove', { color: [0.62, 0.62, 0.61], rough: 0.22, pattern: { kind: 'terrazzo', chip: 0.009, contrast: 0.8, dark: 0.18 } }),
  studs: surface('studs', { color: [0.93, 0.66, 0.05], rough: 0.5, pattern: { kind: 'studs', pitch: 0.06, r: 0.0175, plate: 0.61, jointColor: [0.35, 0.27, 0.08] } }),
  edge: surface('edge', { color: [0.55, 0.54, 0.51], rough: 0.7, pattern: { kind: 'cast', tex: 'concrete', stain: 0.35 } }),
  stairTread: surface('stair.tread', { color: [0.5, 0.49, 0.47], rough: 0.32, pattern: { kind: 'terrazzo', chip: 0.009, contrast: 0.7, dark: 0.2 } }), stairRiser: surface('stair.riser', { color: [0.46, 0.45, 0.43], rough: 0.4, pattern: { kind: 'terrazzo', chip: 0.009, contrast: 0.7, dark: 0.2 } }), nosing: surface('nosing', { color: [0.9, 0.68, 0.08], rough: 0.6, pattern: { kind: 'paint', uneven: 0.03, stain: 0.35 } }),
  // trackbed and tunnel
  slab: surface('slab', { color: [0.22, 0.2, 0.185], rough: 0.88, pattern: { kind: 'cast', tex: 'concrete', stain: 0.5 } }),
  ballast: surface('ballast', { color: [0.2, 0.185, 0.17], rough: 0.95, pattern: { kind: 'cast', tex: 'ballast', bump: 1.2 } }),
  tie: surface('tie', { color: [0.17, 0.14, 0.12], rough: 0.9, pattern: { kind: 'cast', tex: 'wood_planks', stain: 0.4 } }),
  railSide: surface('rail.side', { color: [0.24, 0.16, 0.12], rough: 0.75, metal: 0.3, pattern: { kind: 'paint', stain: 0.3 } }),
  railTop: surface('rail.top', { color: [0.68, 0.68, 0.68], rough: 0.22, metal: 1, pattern: { kind: 'brushed' } }),
  concrete: surface('concrete', { color: [0.42, 0.41, 0.39], rough: 0.85, pattern: { kind: 'cast', tex: 'concrete_wall', stain: 0.45 } }),
  concreteDark: surface('concrete.dark', { color: [0.2, 0.19, 0.18], rough: 0.88, pattern: { kind: 'cast', tex: 'concrete_wall', stain: 0.5 } }),
  rings: surface('rings', { color: [0.3, 0.29, 0.28], rough: 0.75, pattern: { kind: 'rings', ring: 0.61, segment: 1.5, flange: 0.07 } }),
  cable: surface('cable', { color: [0.05, 0.05, 0.05], rough: 0.6 }), cover: surface('cover', { color: [0.62, 0.6, 0.55], rough: 0.65, pattern: { kind: 'paint', stain: 0.4 } }),
  // ceilings, steel
  ceiling: surface('ceiling', { color: [0.86, 0.84, 0.79], rough: 0.62, pattern: { kind: 'paint', uneven: 0.02, stain: 0.1, w: 1.52, joint: 0.006, jointColor: [0.66, 0.64, 0.6] } }),
  orange: surface('orange', { color: [0.8, 0.33, 0.09], rough: 0.55, pattern: { kind: 'paint', uneven: 0.02, stain: 0.12, w: 1.52, joint: 0.006, jointColor: [0.6, 0.24, 0.06] } }),
  steelBrown: surface('steel.brown', { color: [0.115, 0.095, 0.085], rough: 0.5, pattern: { kind: 'paint', uneven: 0.02, stain: 0.3 } }),
  steelBlack: surface('steel.black', { color: [0.045, 0.045, 0.05], rough: 0.42, pattern: { kind: 'paint', uneven: 0.01, stain: 0.05 } }),
  steelGrey: surface('steel.grey', { color: [0.55, 0.56, 0.57], rough: 0.45, metal: 0.4, pattern: { kind: 'paint', uneven: 0.008 } }),
  conduit: surface('conduit', { color: [0.6, 0.61, 0.62], rough: 0.4, metal: 0.8 }), stainless: surface('stainless', { color: [0.66, 0.67, 0.68], rough: 0.28, metal: 1, pattern: { kind: 'brushed' } }),
  mesh: surface('mesh', { color: [0.6, 0.61, 0.63], rough: 0.36, metal: 0.9, pattern: { kind: 'holes', w: 0.014, h: 0.0122, r: 0.0042 } }),
  enamelWhite: surface('enamel.white', { color: [0.9, 0.9, 0.88], rough: 0.2 }), glossBlack: surface('gloss.black', { color: [0.02, 0.02, 0.024], rough: 0.12 }), red: surface('red', { color: [0.72, 0.05, 0.05], rough: 0.35 }), black: surface('black', { color: [0.03, 0.03, 0.035], rough: 0.4 }), signWhite: surface('sign.white', { color: [0.93, 0.93, 0.92], rough: 0.35 }), signBlue: surface('sign.blue', { color: [0.03, 0.22, 0.56], rough: 0.32 }), signGreen: surface('sign.green', { color: [0.05, 0.42, 0.2], rough: 0.35 }), lineYellow: surface('line.yellow', { color: [0.97, 0.76, 0.02], rough: 0.35 }), exitRed: surface('exit.red', { color: [0.75, 0.04, 0.03], rough: 0.4, glow: [1, 0.12, 0.06], power: 1.6 }), dial: surface('dial', { color: [0.93, 0.93, 0.9], rough: 0.18, glow: [1, 0.98, 0.93], power: 0.25, pattern: { kind: 'dial', r: 0.24 } }), yellow: surface('yellow', { color: [0.93, 0.7, 0.04], rough: 0.45, pattern: { kind: 'paint', stain: 0.25 } }),
  // lamps
  lampPlatform: tube('lamp.platform', [1, 0.985, 0.955], LAMP, 0.61, 0, 0.02, 1.22), lampSlim: tube('lamp.slim', [1, 0.975, 0.93], LAMP * 0.8, 1.22, 0, 0.012, 1.22), lampTunnel: tube('lamp.tunnel', [1, 0.93, 0.8], 5, 0.6, 0, 0.02, 0.6),
  // trains
  trainSilver: surface('train.silver', { color: [0.72, 0.73, 0.74], rough: 0.3, metal: 0.9, pattern: { kind: 'brushed' } }), trainRed: surface('train.red', { color: [0.76, 0.04, 0.05], rough: 0.28 }), trainBlack: surface('train.black', { color: [0.03, 0.03, 0.035], rough: 0.16 }), trainGrey: surface('train.grey', { color: [0.3, 0.31, 0.32], rough: 0.5 }),
  trainFloor: surface('train.floor', { color: [0.2, 0.2, 0.21], rough: 0.5, pattern: { kind: 'terrazzo', chip: 0.004, contrast: 0.5, dark: 0.3 } }), trainLining: surface('train.lining', { color: [0.86, 0.86, 0.84], rough: 0.35 }), seatRed: surface('seat.red', { color: [0.62, 0.05, 0.06], rough: 0.75, pattern: { kind: 'paint', uneven: 0.03 } }), lampTrain: tube('lamp.train', [1, 0.99, 0.97], 4, 1.4, 0, 0.02, 1.4),
} as const;
