/** Lamps of the Don Valley Parkway: from here (z) southwards poles of some thirteen metres on both sides, as photographs from the bridges show them, north of it single high masts. South of the Queen Street ramps the masts begin again. */
export const POLES_FROM = 2360;
export const lowPole = (z: number): boolean => z > POLES_FROM && z < 3900;
