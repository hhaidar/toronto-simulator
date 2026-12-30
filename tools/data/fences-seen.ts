/**
 * Who has seen the fence? In this city one stands only where OpenStreetMap has it, where a photograph shows it, or where it guards the railway or a building
 * site; what the ground is used for is no witness. This list holds what a closer look adds to that map: lines of it that are left out, empty lots that do have
 * a fence, and the streets where a photograph shows fences before the houses. Read by fences.ts and extras/homes.ts.
 */

/** Barriers of the map that do not stand here: its number for the way, and what speaks against it. */
export const LEFT_OUT: readonly { osm: number; why: string }[] = [
  { osm: 178583121, why: 'kerb of Bay Street beside Nathan Phillips Square: "black railing", last touched in 2022; no photograph of the square shows it' },
  { osm: 115569512, why: 'the other kerb of Bay Street, before Old City Hall: "black railing", last touched in 2015; no photograph shows it' },
  { osm: 850497983, why: 'Hagerman Street behind City Hall: a line of 2020 that does not say what it is' },
  { osm: 1364392685, why: 'garden of the children\'s hospital at University Avenue and Gerrard Street: rim of a ramp' },
  { osm: 1364392686, why: 'the same garden: rim of the lawn by the ramp' },
  { osm: 1364392687, why: 'the same garden: rim of a flower bed' },
  { osm: 1364392691, why: 'the same garden: handrail of the ramp, and the ground is level here' },
  { osm: 1488131587, why: 'works for the new subway station: James Street, which is open in this city (streets-graph.ts)' },
  { osm: 1488131588, why: 'the same works: James Street and the north side of Queen Street' },
  { osm: 1488131589, why: 'the same works: south side of Queen Street' },
];
export const LEFT_OUT_IDS: ReadonlySet<number> = new Set(LEFT_OUT.map((q) => q.osm));

/** Empty lots of the map (landuse=brownfield) with a fence all round: its number for the way, and who says so. */
export const LOTS: readonly { osm: number; kind: 'chain' | 'chain-cloth' | 'fence_board'; h: number; why: string }[] = [
  { osm: 1160305538, kind: 'chain-cloth', h: 2.1, why: 'south side of Moss Park: a building site, the map has the station Moss Park of the new subway line under construction in it' },
  { osm: 686963906, kind: 'chain', h: 1.8, why: 'between Cameron Street and Spadina Avenue, north of Queen Street; note of the map: "fenced with chain-link fence"' },
  { osm: 690971709, kind: 'fence_board', h: 1.8, why: 'Baldwin Street west of Spadina Avenue; note of the map: "now hoarded up"' },
];

/** What stands before houses, by street. Everywhere else a low hedge or nothing at all parts a front garden from the pavement. */
export const GARDENS: Readonly<Record<string, readonly ('iron' | 'picket' | 'brick')[]>> = {
  /** white pickets and a low railing before the old houses, photograph of 2007 */ 'Kensington Avenue': ['picket', 'iron'],
  /** Mackenzie House at number 82: black railing round its lawn, photograph of 2009 */ 'Bond Street': ['iron'],
  /** Cabbagetown, whose guides all speak of the iron railings before its gardens */
  'Metcalfe Street': ['iron'], 'Winchester Street': ['iron'], 'Sackville Street': ['iron'], 'Sumach Street': ['iron'], 'Amelia Street': ['iron'], 'Spruce Street': ['iron'],
  'Aberdeen Avenue': ['iron'], 'Salisbury Avenue': ['iron'], 'Geneva Avenue': ['iron'], 'Wellesley Avenue': ['iron'], 'Laurier Avenue': ['iron'], 'Rawlings Avenue': ['iron'],
  'Nasmith Avenue': ['iron'], 'Flagler Street': ['iron'], 'Gifford Street': ['iron'], 'Berkeley Street': ['iron'], 'Seaton Street': ['iron'],
};
