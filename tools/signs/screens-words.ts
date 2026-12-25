/** Lettering on the screens page: what each strip says and the typeface it is set in. The heights are ink heights in texels. */
import type { Face } from './draw.ts';

export interface Word { t: string; f: Face; h: number }
const w = (t: string, h: number, f: string, weight = 400, o: Partial<Face> = {}): Word => ({ t, h, f: { f, w: weight, ...o } });

export const WORDS: Record<string, Word> = {
  // Northlight, a telephone
  nl_name: w('NORTHLIGHT', 72, 'unbounded', 500), nl_head: w('See in the dark.', 60, 'mont', 600), nl_sub: w('The night camera. In stores now.', 40, 'mont', 500),
  // Fizzley, sparkling water
  fz_name: w('Fizzley', 150, 'pacifico'), fz_head: w('ZERO EVERYTHING', 62, 'archivo', 900, { st: 'condensed' }), fz_sub: w('ALL THE FIZZ', 62, 'archivo', 900, { st: 'condensed' }),
  // Boreal Run, shoes
  br_name: w('BOREAL RUN CO.', 44, 'archivo', 800, { st: 'expanded', ls: 0.06 }), br_head: w('RUN COLD', 120, 'archivo', 900, { st: 'expanded' }), br_sub: w('Grip for slush, ice and Tuesdays', 42, 'archivo', 700),
  // Aurelia, perfume
  au_name: w('Aurelia', 130, 'playfair', 500), au_head: w('EAU DE PARFUM', 40, 'cinzel', 600, { ls: 0.18 }), au_sub: w('Wear the last hour of light', 44, 'playfair', 500),
  // Lark Air
  la_name: w('lark air', 96, 'jost', 700), la_head: w('Go on, then.', 60, 'jost', 500), la_sub: w('ONE WAY FROM', 34, 'jost', 600, { ls: 0.12 }),
  // Midnight Market
  mm_1: w('MIDNIGHT', 104, 'bungee'), mm_2: w('MARKET', 104, 'bungee'), mm_sub: w('FRI · SAT · SUN  6 PM TILL LATE', 42, 'archivo', 800, { st: 'semi-condensed' }), mm_3: w('60 stalls, one square', 46, 'fredoka', 600),
  // Kestrel, an electric car
  ke_name: w('KESTREL', 72, 'mont', 300, { ls: 0.34 }), ke_head: w('Zero to quiet in 3.9 seconds', 46, 'mont', 500), ke_sub: w('ALL-ELECTRIC', 34, 'mont', 700, { ls: 0.2 }),
  // Bloom & Barley, burgers
  bb_name: w('Bloom & Barley', 104, 'lobster'), bb_1: w('STACK', 120, 'alfa'), bb_2: w('IT UP', 120, 'alfa'), bb_sub: w('SMASHED TO ORDER UNTIL 3 AM', 40, 'archivo', 800, { st: 'condensed' }),
  // Odile, fashion
  od_name: w('ODILE', 150, 'abril'), od_sub: w('THE NEW SEASON IS HERE', 38, 'jost', 600, { ls: 0.2 }),
  // Sona, headphones
  so_name: w('sona', 90, 'righteous'), so_head: w('Hear the room disappear', 56, 'jost', 500), so_sub: w('48 HOURS OF QUIET', 34, 'jost', 700, { ls: 0.16 }),
  // Glowlab, paint
  gl_name: w('GLOWLAB', 104, 'dela'), gl_head: w('1,204 colours. One is yours.', 50, 'mont', 700), gl_sub: w('PAINT · MIXED WHILE YOU WAIT', 34, 'mont', 800, { ls: 0.08 }),
  // The Paper Lanterns, a concert
  pl_1: w('THE PAPER', 92, 'anton', 400, { ls: 0.03 }), pl_2: w('LANTERNS', 92, 'anton', 400, { ls: 0.03 }), pl_sub: w('LIVE IN THE SQUARE', 44, 'archivo', 800, { st: 'expanded', ls: 0.06 }), pl_in: w('DOORS OPEN IN', 36, 'archivo', 700, { ls: 0.14 }),
  // city information
  ci_name: w('DOWNTOWN NOW', 40, 'overpass', 800, { ls: 0.08 }), ci_sub: w('Look up. It is a nice one.', 44, 'overpass', 600),
  tk_1: w('FREE CONCERT IN THE SQUARE TONIGHT', 44, 'archivo', 800, { st: 'semi-condensed' }), tk_2: w('THE LAST ISLAND FERRY LEAVES AT 11:45 PM', 44, 'archivo', 800, { st: 'semi-condensed' }),
  tk_3: w('MIND THE STREETCAR TRACKS', 44, 'archivo', 800, { st: 'semi-condensed' }), tk_4: w('BEST DUMPLINGS IN TOWN? ASK ANYONE ON SPADINA', 44, 'archivo', 800, { st: 'semi-condensed' }),
};
/** Equal cells: large figures and the split-flap alphabet. */
export const FIGURES = { t: '0123456789:°$-', w: 64, h: 96 };
export const FLAPS = { t: ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$', w: 44, h: 64 };
/** Letters drawn dot by dot, seven rows high. */
export const DOTS: Record<string, string> = { pp_1: 'PIXEL', pp_2: 'PALACE', pp_sub: 'INSERT COIN', pp_hi: 'HI-SCORE' };
