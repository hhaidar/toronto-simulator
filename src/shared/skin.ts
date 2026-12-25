/**
 * What makes one tower differ from the next: how its balconies run, what their guards are made of, the colour of the slab edges, solid panels,
 * fins, the frame drawn over the storeys, dark plant floors, the light on the crown.
 *
 * Towers people know get theirs from tools/data/buildings-towers.ts; everything else draws one from its seed here, in the mix of the real city.
 * `packSkin` writes it into three words of the building record (struct Bldg in facade.wgsl takes them apart), so the shaders look nothing up and
 * guess nothing; src/world/trim.ts builds balconies, fins and frames from the same skin.
 */
import { FacadeStyle as S, type BuildingRec, type RGB } from './city-types.ts';
import { rng } from '../core/geo.ts';

/** What stands at the edge of a balcony: clear glass, milky white glass, smoked glass, glass in the colour of the windows, steel bars, concrete, perforated metal, nothing. */
export const GUARDS = ['clear', 'white', 'grey', 'tint', 'pickets', 'solid', 'mesh', 'none'] as const;
/** Paint of slab edges: raw concrete, the wall's colour, white, the colour `tone`. */
export const SLABS = ['raw', 'wall', 'white', 'tone'] as const;
/** Where the solid panels between the panes sit: in columns from bottom to top, anywhere, whole storeys, in clouds that drift up the tower. */
export const LAYS = ['columns', 'scatter', 'storeys', 'drift'] as const;
/** Colour of those panels. */
export const PANELS = ['tone', 'wall', 'trim', 'black'] as const;
/** Posts between the panes: butt-jointed glass, thin, normal, wide. */
export const MULLIONS = ['flush', 'thin', 'normal', 'wide'] as const;
/** Light on the highest storey after dark. */
export const CROWNS = ['none', 'white', 'warm', 'blue', 'green', 'red', 'violet', 'gold'] as const;
/** Storeys of dark louvres: the highest one, half-way up too, at every third, at every quarter; or right above the podium, alone or with those. */
export const PLANTS = ['none', 'top', 'half', 'thirds', 'quarters', 'foot', 'foot-top', 'foot-half'] as const;

/**
 * How balconies are spread over a wall. `ring` runs round the building without a gap, `bands` from corner to corner of each wall, `columns` are stacked,
 * `chequer` changes sides every few storeys, `corners` sit at both ends of a wall, `wave` swells in and out.
 */
export type Balconies = 'none' | 'ring' | 'bands' | 'columns' | 'chequer' | 'corners' | 'wave';

export interface Skin {
  guard?: (typeof GUARDS)[number]; slab?: (typeof SLABS)[number];
  /** Height of the opaque band at the foot of every storey of a glass condo, metres, up to 1.2. */ band?: number;
  /** Share of solid panels among the panes, 0 to 0.75, how they are laid out and painted. */ share?: number; lay?: (typeof LAYS)[number]; panel?: (typeof PANELS)[number];
  mull?: (typeof MULLIONS)[number];
  /** 0 = plain clear glass … 7 = nearly a mirror. */ gloss?: number;
  crown?: (typeof CROWNS)[number]; plant?: (typeof PLANTS)[number];
  /** Share of a storey that is spandrel, curtain walls only, 0 to 0.75. */ spandrel?: number;
  tone?: RGB; tone2?: RGB;
  /** Width of a window as a share of its bay (1 = ribbon) and height of its sill in metres; masonry, stone and concrete only. */ win?: [number, number];
  /** Frame in `tone2` standing out from the wall: a band every so many storeys, a post every so many bays, up to 15 each. 0 = none. */ grid?: [number, number];

  bal?: Balconies;
  /** How far balconies stand out, metres. */ deep?: number;
  /** `columns`: bays with, bays in all. `chequer`: the same and after how many storeys it changes. `wave`: bays of one swell, how far it moves on per storey in 1/32 of a swell. */ beat?: number[];
  /** Sides that have balconies, by the way they face on the street grid: any of N E S W. All if left out. */ sides?: string;
  /** Or, for an outline drawn by hand, the numbers of the walls that have them. */ walls?: readonly number[];
  /** The glass is folded into tall diamonds with a white line along every second fold; curtain walls only. */ fold?: boolean;
  /** Fins on the mullions of a curtain wall: how far they stand out, one at every how many bays. */ fins?: [number, number];
}

type Rand = () => number;
const one = <T>(r: Rand, list: readonly (readonly [T, number])[]): T => { let t = r() * list.reduce((a, q) => a + q[1], 0); for (const [v, w] of list) if ((t -= w) <= 0) return v; return list[0]![0]; };
type Guard = NonNullable<Skin['guard']>; type Slab = NonNullable<Skin['slab']>; type Panel = NonNullable<Skin['panel']>;

/** A likely skin for a building nobody described. The years show: white bands and clear glass, then charcoal frames, then boxes that change sides. */
function likely(b: BuildingRec): Skin {
  const r = rng(b.seed * 31 + 7), q = r(), dark = b.trim[0] + b.trim[1] + b.trim[2] < 330;
  if (b.style === S.GlassCondo) {
    const bal = one<Balconies>(r, [['ring', 3.4], ['bands', 2], ['columns', 3], ['chequer', 1], ['corners', 1], ['wave', 0.2]]);
    return {
      bal, guard: one<Guard>(r, [['clear', 4], ['white', 2.4], ['grey', dark ? 2.6 : 0.7], ['tint', dark ? 0.5 : 1.8]]), slab: one<Slab>(r, [['raw', dark ? 2 : 1], ['wall', 3], ['white', 3.4]]), band: 0.16 + 0.08 * Math.floor(r() * 4), deep: 1.4 + 0.1 * Math.floor(r() * 5),
      beat: bal === 'chequer' ? [2 + Math.floor(r() * 2), 5, 1 + Math.floor(r() * 3)] : bal === 'wave' ? [3 + Math.floor(r() * 4), 1 + Math.floor(r() * 3)] : r() < 0.5 ? [2, 3] : [2, 4],
      share: one(r, [[0.1, 2], [0.2, 3], [0.3, 1.4], [0, 1]]), lay: one<NonNullable<Skin['lay']>>(r, [['columns', 6], ['scatter', 1.2], ['drift', 0.5]]),
      panel: dark ? one<Panel>(r, [['trim', 3], ['black', 1], ['tone', 1]]) : one<Panel>(r, [['tone', 3], ['wall', 2], ['trim', 1]]), tone: dark ? [92, 96, 100] : [176, 181, 184], mull: dark ? 'normal' : 'thin', gloss: 1 + Math.floor(r() * 3), plant: b.y1 - b.y0 > 90 ? one<NonNullable<Skin['plant']>>(r, [['none', 5], ['top', 3], ['half', 0.8]]) : 'none',
      ...(q > 0.84 ? { grid: [3 + Math.floor(r() * 4), r() < 0.4 ? 3 : 0] as [number, number], tone2: (dark ? [226, 227, 224] : [62, 65, 69]) as RGB } : {}),
    };
  }
  if (b.style === S.ConcreteSlab) return {
    bal: one<Balconies>(r, [['bands', 4], ['columns', 4], ['chequer', 0.4]]), guard: one<Guard>(r, [['pickets', 3.4], ['solid', 3], ['mesh', 1.2], ['grey', 0.8]]), slab: r() < 0.55 ? 'raw' : 'wall', deep: 1.4 + 0.1 * Math.floor(r() * 4), beat: r() < 0.5 ? [2, 3] : [1, 2], win: r() > 0.45 ? [0.76, 0.95] : [1, 0.95],
  };
  // brick and precast blocks of the nineties: stacked balconies with bars or plain glass
  if (b.style === S.StoneGrid && b.use === 1) return { bal: one<Balconies>(r, [['columns', 3], ['corners', 1]]), guard: one<Guard>(r, [['pickets', 3], ['clear', 2], ['grey', 1]]), slab: r() < 0.5 ? 'raw' : 'wall', deep: 1.4 + 0.1 * Math.floor(r() * 3), beat: r() < 0.6 ? [1, 3] : [1, 4] };
  if (b.style === S.GlassCurtain) {
    const fin = r() < 0.4;
    return { mull: fin ? 'normal' : one<NonNullable<Skin['mull']>>(r, [['flush', 1.4], ['thin', 3], ['normal', 1.6]]), gloss: 2 + Math.floor(r() * 4), spandrel: 0.2 + 0.05 * Math.floor(r() * 5), plant: b.y1 - b.y0 > 70 ? 'top' : 'none', ...(fin ? { fins: [0.12 + 0.02 * Math.floor(r() * 11), 1] as [number, number] } : {}) };
  }
  return {};
}

const cache = new WeakMap<BuildingRec, Skin>();
/** The skin of a record: its own, filled up with what is likely. */
export function skinOf(b: BuildingRec): Skin {
  let s = cache.get(b); if (!s) cache.set(b, (s = b.skin ? { ...likely(b), grid: undefined, fins: undefined, plant: undefined, ...b.skin } : likely(b))); return s;
}

/** Is this storey of n louvred? The same sum stands in facade.wgsl. */
export function plantAt(b: BuildingRec, f: number, n: number): boolean {
  const p = Math.max(0, PLANTS.indexOf(skinOf(b).plant ?? 'none')), k = p >= 5 ? p - 5 : p; return p > 0 && b.tier < 2 && n > 7 && (Math.floor(((f + 1) * k) / n) > Math.floor((f * k) / n) || (p >= 5 && f < 1));
}

const rgb = (c: RGB) => (c[0] & 255) | ((c[1] & 255) << 8) | ((c[2] & 255) << 16), step = (v: number, unit: number, bits: number) => Math.max(0, Math.min((1 << bits) - 1, Math.round(v / unit)));
const at = (list: readonly string[], v: string | undefined, d: string) => Math.max(0, list.indexOf(v ?? d));

/** The three words `skin`, `tone`, `tone2` of struct Bldg; the same bits are taken apart in facade.wgsl (the top byte of `tone`: windows of solid walls, or 1 = folded glass). `top` = the highest part of its building, the only one with a lit crown. */
export function packSkin(b: BuildingRec, top: boolean): [number, number, number] {
  const s = skinOf(b);
  const a = at(GUARDS, s.guard, 'clear') | (at(SLABS, s.slab, 'wall') << 3) | (step(s.band ?? 0.24, 0.08, 4) << 5) | (step(s.share ?? 0, 0.05, 4) << 9) | (at(LAYS, s.lay, 'columns') << 13) | (at(PANELS, s.panel, 'tone') << 15)
    | (at(MULLIONS, s.mull, 'normal') << 17) | (step(s.gloss ?? 2, 1, 3) << 19) | ((top ? at(CROWNS, s.crown, 'none') : 0) << 22) | (step(s.spandrel ?? 0.35, 0.05, 4) << 25) | (at(PLANTS, s.plant, 'none') << 29);
  const win = s.fold ? 1 : s.win ? step(s.win[0], 1 / 15, 4) | (step(s.win[1], 0.15, 4) << 4) : 0, grid = s.grid ? step(s.grid[0], 1, 4) | (step(s.grid[1], 1, 4) << 4) : 0;
  return [a >>> 0, (rgb(s.tone ?? [150, 155, 158]) | (win << 24)) >>> 0, (rgb(s.tone2 ?? [226, 227, 224]) | (grid << 24)) >>> 0];
}
