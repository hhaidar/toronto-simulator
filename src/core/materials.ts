/**
 * Material registry. Every surface that is not a procedural building facade, the ground, water or a skinned person is
 * drawn by one "uber" shader that looks its parameters up in a table built from this registry.
 *
 * Register with `defineMaterial('vehicle.paint', {...})` at module scope and keep the returned id.
 */

/** Which switch drives a material's emission. Per-instance channels come from the vehicle / signal state. */
export const Emit = {
  /** Always on. */ Always: 0,
  /** Ramps up at dusk (street lamps, lit signage). */ Night: 1,
  /** Vehicle headlights / DRL. */ Head: 2,
  /** Vehicle tail lights: dim at night, bright when braking. */ Tail: 3,
  BlinkL: 4,
  BlinkR: 5,
  /** Traffic signal lenses. */ SigRed: 6, SigAmber: 7, SigGreen: 8,
  /** Pedestrian signal. */ SigWalk: 9, SigDont: 10,
  /** Vehicle cabin / shop interior glow: on at night. */ Interior: 11,
  /** Neon tube with slight buzz, on at night. */ Neon: 12,
  /** Slow red aviation beacon. */ Beacon: 13,
  /** CN Tower programmable LEDs (colour comes from the shader). */ Led: 14,
  /** Animated LED advertising screen (content comes from the shader; uv 0..1 across the screen). */ Screen: 15,
  /** The same two numbers on vehicles, which have neither: the third brake lamp, dark until somebody brakes, and the white lamps for backing up. */ Stop: 14, Reverse: 15,
} as const;
export type EmitChannel = (typeof Emit)[keyof typeof Emit];

/** Photographic PBR layers. Sizes and files are produced by the textures pipeline (public/textures/manifest.json). */
export const TEX_LAYERS = [
  'asphalt', 'asphalt_worn', 'concrete', 'concrete_wall', 'pavers_granite', 'pavers_brick', 'brick_red', 'brick_buff',
  'brick_dark', 'limestone', 'granite', 'marble', 'metal_brushed', 'metal_corrugated', 'roof_gravel', 'grass',
  'soil', 'ballast', 'wood_planks', 'bark', 'snow', 'copper_patina', 'plaster', 'rock',
] as const;
export type TexName = (typeof TEX_LAYERS)[number];

export interface MatDef {
  /** Base colour, sRGB 0..1. Multiplied with the texture (normalised by its mean) when `tex` is set. */
  color: [number, number, number];
  /** Perceptual roughness 0..1. */ rough: number;
  /** 0 dielectric … 1 metal. */ metal?: number;
  tex?: TexName;
  /** Metres covered by one repeat of the texture. Defaults to the manifest's real-world size. */ texSize?: number;
  /** Multiply colour by the instance tint (car paint, awnings, clothes). */ tint?: boolean;
  /** Emission colour (sRGB) and strength. 1 = a surface that reads as gently lit, 8 = lamp lens, 30+ = headlight/filament. */
  emissive?: [number, number, number];
  emit?: number;
  channel?: EmitChannel;
  /** Glazing: dark, mirror-like, strongly Fresnel. Rendered opaque with ray-traced reflections. */ glass?: boolean;
  /** Car-paint style coat strength 0..1. */ coat?: number;
  /** Paint on the body of a vehicle: clear coat, flakes, dirt (wear.wgsl). Its uv is its place on the body, see models/vehicles/kit/wear.ts. */ body?: boolean;
  /** A number plate: plates.wgsl writes on it. */ plate?: boolean;
  /** The lens of a lamp with something behind it: lamps.wgsl. Its uv says what, see models/vehicles/kit/fine.ts. */ optic?: boolean;
  /** Two-sided, light bleeds through (leaves, awning cloth, flags). */ translucent?: number;
  /** Wind sway amplitude in metres at uv.y = 1 … used by leaves and flags. */ wind?: number;
  /**
   * Take base colour + alpha cut-out from an atlas texture instead of `tex`. UVs are 0..1 across a page, and the page
   * number is the integer part of u (u = page + u01). 'signs' = shop signs, 'leaves' = foliage cards.
   * 'spray' needs no texture: water in the air, soft across u (0..1) and torn into drops along v (0..1).
   */
  atlas?: 'signs' | 'leaves' | 'spray';
  /** Never collects snow (hot, vertical, interior). */ noSnow?: boolean;
  /** Parts that buyers choose: every vehicle has its own finish on them, `finished` in wear.wgsl. */ choice?: 'rim' | 'bright';
}

export interface Mat extends MatDef { id: number; name: string }

const table: Mat[] = [];
const byName = new Map<string, number>();
/** Names that two places in the program give different looks: the later one wins for both. tools/sheets/check.ts wants none. */
export const CLASHES: string[] = [];

export function defineMaterial(name: string, def: MatDef): number {
  const hit = byName.get(name);
  if (hit !== undefined) { const { id: _, name: __, ...was } = table[hit]!; if (JSON.stringify(was) !== JSON.stringify(def)) CLASHES.push(name); table[hit] = { ...def, id: hit, name }; return hit; }
  const id = table.length;
  table.push({ ...def, id, name });
  byName.set(name, id);
  return id;
}
export const materialTable = (): readonly Mat[] => table;
export const materialId = (name: string): number => {
  const id = byName.get(name);
  if (id === undefined) throw new Error(`unknown material ${name}`);
  return id;
};

/** Shared basics. Prefer these over near-duplicates. */
export const M = {
  concrete: defineMaterial('concrete', { color: [0.62, 0.61, 0.58], rough: 0.88, tex: 'concrete' }),
  concreteDark: defineMaterial('concrete.dark', { color: [0.42, 0.42, 0.41], rough: 0.9, tex: 'concrete_wall' }),
  concreteWhite: defineMaterial('concrete.white', { color: [0.8, 0.79, 0.76], rough: 0.8, tex: 'concrete_wall' }),
  asphalt: defineMaterial('asphalt', { color: [0.2, 0.2, 0.21], rough: 0.93, tex: 'asphalt' }),
  limestone: defineMaterial('limestone', { color: [0.74, 0.69, 0.59], rough: 0.82, tex: 'limestone' }),
  sandstone: defineMaterial('sandstone', { color: [0.66, 0.53, 0.41], rough: 0.86, tex: 'limestone' }),
  granite: defineMaterial('granite', { color: [0.45, 0.42, 0.41], rough: 0.35, tex: 'granite' }),
  brickRed: defineMaterial('brick.red', { color: [0.5, 0.25, 0.19], rough: 0.9, tex: 'brick_red' }),
  brickBuff: defineMaterial('brick.buff', { color: [0.7, 0.58, 0.41], rough: 0.9, tex: 'brick_buff' }),
  copper: defineMaterial('copper.patina', { color: [0.36, 0.56, 0.48], rough: 0.7, tex: 'copper_patina' }),
  steel: defineMaterial('steel', { color: [0.66, 0.67, 0.68], rough: 0.34, metal: 1, tex: 'metal_brushed' }),
  steelDark: defineMaterial('steel.dark', { color: [0.1, 0.1, 0.11], rough: 0.45, metal: 0.6 }),
  galvanised: defineMaterial('steel.galvanised', { color: [0.58, 0.6, 0.61], rough: 0.5, metal: 0.85 }),
  chrome: defineMaterial('chrome', { color: [0.86, 0.87, 0.88], rough: 0.08, metal: 1 }),
  paintBlack: defineMaterial('paint.black', { color: [0.035, 0.035, 0.04], rough: 0.42, coat: 0.3 }),
  paintWhite: defineMaterial('paint.white', { color: [0.88, 0.88, 0.86], rough: 0.5 }),
  rubber: defineMaterial('rubber', { color: [0.035, 0.035, 0.037], rough: 0.86 }),
  plasticBlack: defineMaterial('plastic.black', { color: [0.05, 0.05, 0.055], rough: 0.6 }),
  glass: defineMaterial('glass', { color: [0.06, 0.08, 0.09], rough: 0.03, glass: true, noSnow: true }),
  wood: defineMaterial('wood', { color: [0.52, 0.37, 0.24], rough: 0.75, tex: 'wood_planks' }),
  bark: defineMaterial('bark', { color: [0.33, 0.27, 0.22], rough: 0.95, tex: 'bark' }),
  soil: defineMaterial('soil', { color: [0.22, 0.17, 0.12], rough: 1, tex: 'soil' }),
  grass: defineMaterial('grass', { color: [0.25, 0.36, 0.13], rough: 0.95, tex: 'grass' }),
  lampWarm: defineMaterial('lamp.warm', { color: [0.9, 0.85, 0.75], rough: 0.4, emissive: [1, 0.78, 0.52], emit: 14, channel: Emit.Night, noSnow: true }),
  lampWhite: defineMaterial('lamp.white', { color: [0.9, 0.9, 0.9], rough: 0.4, emissive: [1, 0.93, 0.84], emit: 14, channel: Emit.Night, noSnow: true }),
  beacon: defineMaterial('beacon.red', { color: [0.4, 0.03, 0.02], rough: 0.4, emissive: [1, 0.06, 0.03], emit: 24, channel: Emit.Beacon, noSnow: true }),
};
