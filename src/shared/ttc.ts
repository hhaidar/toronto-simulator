/**
 * The lines of the TTC as their streetcars write them, and how their numbers look on the signs at the stops. Which way a line runs is in src/sim/services.ts.
 * Normal service of 2025/26, without the detours of the day: the 504B to Broadview while it is cut back for works, the 503 as a streetcar while buses stand
 * in for it, the 501 on Queen Street and not round the building site of the Ontario Line. From the TTC's service summary of January 2026 and
 * OpenStreetMap; the wording on the cars from photographs of 2025 and 2026 where `seen` says so, elsewhere in the same style.
 */

export interface Face {
  line: number; /** small, at the foot of the number */ letter?: string; name: string; /** the second line of the display */ to: string;
  /** where it goes, in the words of services.ts; '' = any other place */ goes: string; /** seen word for word on a photograph */ seen?: boolean; /** only used from one hour to another */ hours?: readonly [number, number];
}
const f = (no: string, name: string, goes: string, to: string, o: Partial<Face> = {}): Face => ({ line: parseInt(no, 10) || 0, ...(/[A-Z]$/.test(no) && { letter: no.at(-1)! }), name, goes, to, ...o });
const seen = { seen: true };
/** The place in this list is the small number a car carries, 0 is a dark display. At most 64, see FACE_TINTS. */
export const FACES: readonly Face[] = [
  f('', '', '', ''),
  // (501A to Humber by day; the trips to Long Branch are the 501C, late in the evening)
  f('501', 'QUEEN', 'Neville Park', 'TO NEVILLE PARK'), f('501', 'QUEEN', 'Long Branch', 'TO HUMBER'), f('501', 'QUEEN', 'Long Branch', 'TO LONG BRANCH', { hours: [22, 1.5] }), f('501', 'QUEEN', 'McCaul', 'TO MCCAUL'),
  f('503', 'KINGSTON RD', 'Victoria Park', 'TO VICTORIA PK', seen), f('503', 'KINGSTON RD', 'York', 'TO YORK ST'),
  f('504A', 'KING', 'Distillery', 'Distillery', seen), f('504A', 'KING', 'Dundas West Stn', 'Dundas W Stn', seen), f('504B', 'KING', 'Broadview Stn', 'Broadview Stn'), f('504B', 'KING', 'Dufferin Gate', 'Dufferin Gate'),
  f('505', 'DUNDAS', 'Broadview Stn', 'TO BROADVIEW STN'), f('505', 'DUNDAS', 'Dundas West Stn', 'TO DUNDAS W STN'),
  f('506', 'CARLTON', 'Main Street Stn', 'TO MAIN ST STN'), f('506', 'CARLTON', 'High Park', 'TO HIGH PARK'),
  f('508', 'LAKE SHORE', 'Long Branch', 'TO LONG BRANCH', seen), f('508', 'LAKE SHORE', 'Distillery', 'TO DISTILLERY'),
  f('509', 'HARBOURFRONT', 'Union Stn', 'TO UNION STN'), f('509', 'HARBOURFRONT', 'Exhibition', 'TO EXHIBITION'),
  f('510', 'SPADINA', 'Spadina Stn', 'TO SPADINA STN'), f('510', 'SPADINA', 'Union Stn', 'TO UNION STN'), f('510', 'SPADINA', 'Queens Quay', 'TO QUEENS QUAY', seen),
  f('511', 'BATHURST', 'Bathurst Stn', 'TO BATHURST STN', seen), f('511', 'BATHURST', 'Exhibition', 'TO EXHIBITION', seen),
  // Blue Night
  f('301', 'QUEEN', 'Neville Park', 'TO NEVILLE PARK'), f('301', 'QUEEN', 'Long Branch', 'TO LONG BRANCH'), f('304', 'KING', 'Distillery', 'Distillery'), f('304', 'KING', 'Dundas West Stn', 'Dundas W Stn'),
  f('305', 'DUNDAS', 'Broadview Stn', 'TO BROADVIEW STN'), f('305', 'DUNDAS', 'Dundas West Stn', 'TO DUNDAS W STN'), f('306', 'CARLTON', 'Main Street Stn', 'TO MAIN ST STN'), f('306', 'CARLTON', 'High Park', 'TO HIGH PARK'),
  f('310', 'SPADINA', 'Spadina Stn', 'TO SPADINA STN'), f('310', 'SPADINA', 'Union Stn', 'TO UNION STN'),
  // turned back on the way
  f('501', 'QUEEN', '', 'SHORT TURN'), f('504', 'KING', '', 'SHORT TURN'), f('505', 'DUNDAS', '', 'SHORT TURN'), f('510', 'SPADINA', '', 'SHORT TURN'), f('511', 'BATHURST', '', 'SHORT TURN'),
];

/** The same rails at night, half past one to five. 503, 508, 509 and 511 have no car then: one that is still out keeps its number. */
const NIGHT: Record<number, number> = { 501: 301, 504: 304, 505: 305, 506: 306, 510: 310 };
const look = (line: number, goes: string, hour: number): number => {
  let usual = 0; for (let i = 1; i < FACES.length; i++) { const q = FACES[i]!; if (q.line !== line || q.goes !== goes) continue; if (!q.hours) usual = usual || i; else { const [a, b] = q.hours; if (a < b ? hour >= a && hour < b : hour >= a || hour < b) return i; } } return usual;
};
/** What a car of this service (its number in services.ts, like '504A') shows on its way to `goes`. */
export function faceOf(no: string, goes: string, hour: number): number {
  const line = parseInt(no, 10) || 0, night = hour >= 1.5 && hour < 5 ? NIGHT[line] : undefined; return (night !== undefined && look(night, goes, hour)) || look(line, goes, hour) || look(line, '', hour);
}
/** A section of a car carries its face in its tint, for the shader: no paint on a streetcar takes that colour. */
export const FACE_TINTS = Array.from({ length: 64 }, (_, i) => ({ rgb: [i / 255, 0, 0] as [number, number, number], w: 1 }));
export const faceTint = (face: number): number => (face + 0.5) / 64;
