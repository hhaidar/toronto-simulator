/**
 * Walls of cut stone. A material that is named here is not one even colour: src/render/wgsl/ashlar.wgsl lays it in blocks with joints, gives every block
 * its own tone, rounds the edges, and lets weather work on it: soot and runs of rain below the ledges, dark feet with a tide mark of road salt.
 * It is worked out per pixel from the place on the building, so it costs no triangles, and nothing where no such stone is in the picture.
 */
export interface Stone {
  /** `wall`: courses with staggered joints; `drums`: level joints only, round a column; `mould`: upright joints only, along a cornice; `slabs`: a floor; `herring`: a floor of slabs twice as long as wide that meet at right angles. */ kind: 'wall' | 'drums' | 'mould' | 'slabs' | 'herring';
  /** Length and height of a block (of a slab: across and along). */ len: number; high: number;
  /** Half the width of a joint. */ joint: number;
  /** Height of the first level joint above the foot of the model. */ lift?: number;
  /** How far the tones of the blocks lie apart. */ tone: number;
  /** Dirt at the feet, soot and runs below the ledges: 0 to 1. */ feet?: number; soot?: number;
  /** How far some blocks lean to purple, others to green. */ hue?: number;
  /** Rock-faced blocks, left rough by the chisel: how far they swell out, 0 to 1. */ rough?: number;
  /** Heights of up to four ledges that rain runs down from. */ ledges?: readonly number[];
}

/** Heights of Union Station that its stones and its mouldings share, in metres above the pavement. */
export const US = { plinth: 1.55, top: 12.65, cornice: 15.52, wing: 18.6, attic: 20.5, hall: 29.3 } as const;
const LEDGES = [US.top + 0.95, US.cornice, US.attic - 0.35, US.hall - 0.1];

const STONES: Record<string, Stone> = {
  'lm.rom.stone': { kind: 'wall', len: 0.78, high: 0.205, joint: 0.006, lift: 0.1, tone: 0.24, feet: 0.4, soot: 0.4, rough: 0.45, ledges: [17.9] },
  'lm.rom.cut': { kind: 'wall', len: 1.1, high: 0.56, joint: 0.004, lift: 0.1, tone: 0.06, feet: 0.5, soot: 0.4, ledges: [6.6, 15.2] },
  'lm.us.limestone': { kind: 'wall', len: 1.34, high: 0.555, joint: 0.004, lift: 0.1, tone: 0.075, feet: 0.55, soot: 0.8, ledges: LEDGES },
  'lm.us.limestone.smooth': { kind: 'mould', len: 1.96, high: 99, joint: 0.004, tone: 0.055, feet: 0.4, soot: 0.5, ledges: LEDGES },
  'lm.us.shaft': { kind: 'drums', len: 99, high: 3.45, joint: 0.005, lift: 1.55, tone: 0.05, feet: 0.5, soot: 0.5, ledges: [12.05] },
  'lm.us.plinth': { kind: 'drums', len: 99, high: 99, joint: 0.004, lift: -9, tone: 0.09, feet: 1, soot: 0.25, ledges: [1.5] },
  'lm.us.base': { kind: 'wall', len: 1.7, high: 0.78, joint: 0.004, lift: 0.02, tone: 0.06, feet: 0.8, soot: 0.55, ledges: [1.55] },
  'lm.us.paving': { kind: 'slabs', len: 1.2, high: 0.6, joint: 0.004, tone: 0.1 },
  'lm.ht.panel': { kind: 'wall', len: 0.95, high: 0.472, joint: 0.006, lift: 0.05, tone: 0.045, soot: 0.35, ledges: [5.4, 13.9, 19.6, 25.2] },
  'lm.oc.sandstone': { kind: 'wall', len: 0.74, high: 0.36, joint: 0.007, lift: 0.1, tone: 0.13, feet: 0.4, soot: 0.5, rough: 1, ledges: [9.6, 19.6, 25.6, 60.2] },
  'lm.oc.brownstone': { kind: 'wall', len: 0.86, high: 0.36, joint: 0.007, lift: 0.1, tone: 0.1, feet: 0.5, soot: 0.4, rough: 1, ledges: [9.6, 19.6, 25.6, 60.2] },
  'lm.uc.stone': { kind: 'wall', len: 0.56, high: 0.2, joint: 0.009, lift: 0.1, tone: 0.24, feet: 0.45, soot: 0.45, rough: 0.8, ledges: [10.3, 15.4, 22, 30.5] },
  'lm.ut.setts': { kind: 'slabs', len: 0.5, high: 0.2, joint: 0.003, tone: 0.08, hue: 1 },
  'lm.kx.stone': { kind: 'wall', len: 0.62, high: 0.19, joint: 0.008, lift: 0.1, tone: 0.27, feet: 0.35, soot: 0.3, rough: 0.7, ledges: [12.2, 7.4, 18.2, 24] },
  'lm.ax.stone': { kind: 'wall', len: 0.75, high: 0.13, joint: 0.007, lift: 0.05, tone: 0.3, feet: 0.2, soot: 0.25, rough: 0.6, ledges: [8.95, 4.55, 0.75, 9] },
  'lm.gl.rubble': { kind: 'wall', len: 0.6, high: 0.22, joint: 0.008, lift: 0.1, tone: 0.2, feet: 0.3, soot: 0.25, rough: 0.45, ledges: [10, 11.4, 7, 9] },
  'lm.ch.stone': { kind: 'wall', len: 0.52, high: 0.155, joint: 0.006, lift: 0.0, tone: 0.2, feet: 0.45, soot: 0.25, rough: 0.8, ledges: [1.45, 0.7] },
  'lm.gt.stone': { kind: 'wall', len: 0.96, high: 0.615, joint: 0.006, lift: 0.34, tone: 0.07, feet: 0.4, soot: 0.35 },
  'lm.ms.panel': { kind: 'mould', len: 1.24, high: 99, joint: 0.011, tone: 0.06, feet: 0.35, soot: 0.4, ledges: [12.9, 11.5, 34, 28.4] },
  'lm.in.stone': { kind: 'wall', len: 1.9, high: 0.92, joint: 0.0035, lift: 0.17, tone: 0.085 },
  'lm.in.trim': { kind: 'mould', len: 2.4, high: 99, joint: 0.0025, tone: 0.045 },
  'lm.in.floor': { kind: 'herring', len: 0.92, high: 0.46, joint: 0.0014, tone: 0.13 },
};
const NAMES = Object.keys(STONES), KIND = { wall: 0, drums: 1, mould: 2, slabs: 3, herring: 4 } as const;
/** Which stone a material is, or -1. */
export const stoneIndex = (name: string): number => NAMES.indexOf(name);
/** In the table of materials a stone says so by the number that stands for wind elsewhere: STONE - its index. */
export const STONE = -16;
/** The table for the shader. */
export function stonesWgsl(): string {
  const f = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return `struct Stone { kind: u32, len: f32, high: f32, gap: f32, lift: f32, tone: f32, feet: f32, soot: f32, rough: f32, hue: f32, ledge: vec4f }\nconst STONES = array<Stone, ${NAMES.length}>(${NAMES.map((n) => { const s = STONES[n]!, l = s.ledges ?? []; return `Stone(${KIND[s.kind]}u, ${[s.len, s.high, s.joint, s.lift ?? 0, s.tone, s.feet ?? 0, s.soot ?? 0, s.rough ?? 0, s.hue ?? 0].map(f).join(', ')}, vec4f(${[0, 1, 2, 3].map((i) => f(l[i] ?? -99)).join(', ')}))`; }).join(', ')});`;
}
