/** Materials shared by all street furniture. Painted metal stays texture-free (the shared layers would dull its gloss). */
import { defineMaterial, Emit, M, type MatDef } from '../../core/materials.ts';

type C3 = [number, number, number];
const paint = (name: string, color: C3, rough = 0.42, o: Partial<MatDef> = {}): number => defineMaterial(`prop.${name}`, { color, rough, ...o });
const lit = (name: string, color: C3, emissive: C3, emit: number, channel: MatDef['channel'], rough = 0.35): number => defineMaterial(`prop.${name}`, { color, rough, emissive, emit, channel, noSnow: true });

export const P = {
  // metal
  pole: paint('pole', [0.52, 0.535, 0.54], 0.46, { metal: 0.55 }),
  concretePole: paint('pole.concrete', [0.64, 0.63, 0.6], 0.85, { tex: 'concrete', texSize: 1.4 }),
  castIron: paint('iron', [0.17, 0.165, 0.16], 0.62, { metal: 0.7, noSnow: true }),
  wornIron: paint('iron.worn', [0.4, 0.385, 0.365], 0.42, { metal: 0.8, noSnow: true }),
  stainless: paint('stainless', [0.72, 0.73, 0.74], 0.3, { metal: 1 }),
  rust: paint('rust', [0.34, 0.19, 0.11], 0.9),
  // paint
  charcoal: paint('paint.charcoal', [0.115, 0.12, 0.128], 0.46),
  grey: paint('paint.grey', [0.43, 0.445, 0.45], 0.5),
  greyLight: paint('paint.grey.light', [0.66, 0.67, 0.665], 0.5),
  greyGreen: paint('paint.grey.green', [0.42, 0.47, 0.44], 0.52),
  yellow: paint('paint.yellow', [0.95, 0.68, 0.05], 0.42),
  red: paint('paint.red', [0.74, 0.055, 0.065], 0.38, { coat: 0.3 }),
  orange: paint('paint.orange', [0.96, 0.33, 0.04], 0.5),
  blue: paint('paint.blue', [0.05, 0.2, 0.52], 0.42),
  green: paint('paint.green', [0.05, 0.36, 0.2], 0.45),
  teal: paint('paint.teal', [0.06, 0.4, 0.42], 0.42),
  cream: paint('paint.cream', [0.9, 0.85, 0.72], 0.5),
  /** Takes the instance colour: news boxes, bicycle frames. */ tint: paint('paint.tint', [0.95, 0.95, 0.95], 0.35, { tint: true, coat: 0.3 }),
  reflective: paint('reflective', [0.93, 0.93, 0.92], 0.28),
  // timber, stone, cloth, paper
  /** Ipe after some winters outdoors. */ ipe: paint('wood.ipe', [0.42, 0.375, 0.33], 0.72, { tex: 'wood_planks', texSize: 2 }),
  slat: paint('wood.slat', [0.43, 0.3, 0.205], 0.62, { tex: 'wood_planks', texSize: 2 }),
  greyWood: paint('wood.grey', [0.55, 0.5, 0.44], 0.85, { tex: 'wood_planks', texSize: 2 }),
  ply: paint('wood.ply', [0.64, 0.54, 0.41], 0.8, { tex: 'plaster', texSize: 1.6 }),
  whiteWood: paint('wood.white', [0.86, 0.86, 0.83], 0.62),
  paper: paint('paper', [0.89, 0.87, 0.8], 0.85),
  ink: paint('ink', [0.05, 0.055, 0.07], 0.7),
  frost: paint('glass.frost', [0.8, 0.86, 0.87], 0.35, { translucent: 0.6, noSnow: true }),
  clothRed: paint('cloth.red', [0.72, 0.07, 0.07], 0.85, { translucent: 0.35 }),
  clothCream: paint('cloth.cream', [0.9, 0.86, 0.76], 0.85, { translucent: 0.4 }),
  clothYellow: paint('cloth.yellow', [0.97, 0.72, 0.08], 0.8, { translucent: 0.4 }),
  clothNavy: paint('cloth.navy', [0.08, 0.12, 0.24], 0.85, { translucent: 0.25 }),
  shellYellow: paint('shell.yellow', [0.98, 0.76, 0.05], 0.4, { translucent: 0.2 }),
  shellPink: paint('shell.pink', [0.95, 0.36, 0.55], 0.35, { translucent: 0.3 }),
  net: paint('net.green', [0.19, 0.4, 0.3], 0.95, { translucent: 0.55, wind: 0.05 }),
  plant: defineMaterial('prop.plant', { color: [1, 1, 1], rough: 0.82, atlas: 'leaves', translucent: 0.4, wind: 0.02 }),
  stucco: paint('stucco', [0.62, 0.59, 0.53], 0.9, { tex: 'plaster', texSize: 2 }),
  greenPipe: paint('paint.pipe', [0.2, 0.36, 0.33], 0.5),
  mulch: paint('mulch', [0.2, 0.14, 0.1], 1, { tex: 'soil', texSize: 0.8 }),
  // small life
  featherGrey: paint('feather.grey', [0.4, 0.43, 0.47], 0.8), featherPale: paint('feather.pale', [0.58, 0.6, 0.63], 0.82), featherSlate: paint('feather.slate', [0.12, 0.13, 0.155], 0.6),
  featherNeck: paint('feather.neck', [0.1, 0.27, 0.22], 0.34), featherPurple: paint('feather.purple', [0.26, 0.17, 0.3], 0.36), gullWhite: paint('gull.white', [0.92, 0.92, 0.9], 0.8), gullWing: paint('gull.wing', [0.63, 0.67, 0.71], 0.8), birdLeg: paint('bird.leg', [0.66, 0.25, 0.22], 0.7),
  fur: paint('fur', [0.5, 0.36, 0.23], 0.95), furPale: paint('fur.pale', [0.58, 0.45, 0.32], 0.95), furDark: paint('fur.dark', [0.37, 0.25, 0.155], 0.95),
  // light
  globe: lit('globe', [0.93, 0.91, 0.85], [1, 0.8, 0.55], 9, Emit.Night),
  led: lit('led', [0.87, 0.88, 0.86], [1, 0.9, 0.78], 22, Emit.Night),
  sigRed: lit('signal.red', [0.2, 0.012, 0.012], [1, 0.006, 0.003], 8, Emit.SigRed, 0.25),
  sigAmber: lit('signal.amber', [0.22, 0.1, 0.01], [1, 0.5, 0], 8, Emit.SigAmber, 0.25),
  sigGreen: lit('signal.green', [0.01, 0.12, 0.075], [0, 1, 0.45], 7, Emit.SigGreen, 0.25),
  sigHand: lit('signal.hand', [0.15, 0.07, 0.03], [1, 0.24, 0.01], 9, Emit.SigDont, 0.3),
  sigWalk: lit('signal.walk', [0.13, 0.14, 0.15], [0.86, 0.94, 1], 9, Emit.SigWalk, 0.3),
  boxWhite: lit('lit.white', [0.88, 0.89, 0.88], [1, 0.97, 0.92], 4.5, Emit.Night),
  boxRed: lit('lit.red', [0.78, 0.06, 0.07], [1, 0.09, 0.07], 3, Emit.Night),
  boxBlue: lit('lit.blue', [0.07, 0.24, 0.62], [0.1, 0.36, 1], 2.6, Emit.Night),
  boxTeal: lit('lit.teal', [0.05, 0.47, 0.5], [0.08, 0.7, 0.78], 2.2, Emit.Night),
  boxCoral: lit('lit.coral', [0.95, 0.42, 0.3], [1, 0.4, 0.26], 3.2, Emit.Night),
  boxGold: lit('lit.gold', [0.98, 0.76, 0.24], [1, 0.72, 0.22], 3.4, Emit.Night),
  boxGreen: lit('lit.green', [0.44, 0.68, 0.38], [0.4, 0.74, 0.3], 3, Emit.Night), boxGrey: lit('lit.grey', [0.64, 0.66, 0.67], [0.66, 0.72, 0.78], 2.2, Emit.Night),
  boxInk: lit('lit.ink', [0.06, 0.09, 0.17], [0.03, 0.05, 0.12], 1.2, Emit.Night),
  glow: lit('glow.warm', [0.62, 0.55, 0.44], [1, 0.76, 0.46], 5, Emit.Interior),
  screen: lit('screen', [0.16, 0.2, 0.24], [0.42, 0.6, 0.74], 1.4, Emit.Always, 0.2),
  hazard: lit('hazard', [0.75, 0.3, 0.04], [1, 0.36, 0.02], 9, Emit.Night),
  // shared basics
  black: M.paintBlack, white: M.paintWhite, chrome: M.chrome, steel: M.steel, galv: M.galvanised, dark: M.steelDark, rubber: M.rubber, plastic: M.plasticBlack,
  glass: M.glass, concrete: M.concrete, concreteDark: M.concreteDark, stone: M.limestone, granite: M.granite, soil: M.soil, beacon: M.beacon,
};
