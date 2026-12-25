/**
 * How many rooms stand side by side behind a front that is wider than its room. A closed room has side walls, so it cannot go on like a hall, and pulled over the whole front its chairs become
 * benches: from `ROW` times its width on it stands there several times, each in its own size (or pulled a little, 1.25 times at most), with a wall between them. Nobody walks into that wall: no seam
 * stands in the way in. The only place for this rule: the pictures (lobby.wgsl, front.wgsl), the meshes (furnish.ts) and the people (lobbies.ts, guests.ts) must agree on it, else a room jumps where one
 * turns into the other. `roomRow` in front.wgsl says the same in WGSL; `bun tools/sim/room-row.ts` compares the two on every front of the city.
 */
export const ROW = 1.3;
/** Half the thickness of the wall between two rooms, and what must stay free beside a door, metres. */
export const ROW_WALL = 0.09, ROW_CLEAR = 0.35;

export interface RoomRow {
  /** how many rooms */ n: number; /** how much each of them is pulled along the front, 1..1.25 */ wide: number;
  /** left wall of the first room, metres from the left end of the front: 0 or less, a room at the end may be cut off there */ first: number; /** from one left wall to the next = wide × width of the room */ pace: number;
  /** the walls between them, n - 1 places, metres from the left end of the front */ seams: number[];
  /** which ones are turned round, on top of what the front itself says (its MIRROR flag): 0 0 1 1 0 0 …, so that the row neither repeats at every wall nor folds at every wall */ mirrored: boolean[];
}

/**
 * W = width of the front, w = width of the room, door and doorW = middle and width of the way in, metres from the left end (0 or less: none), cut = where the two ends of the room meet in a wide shop (its DOUBLE flag), 0 = no such shop.
 * null: no row. Then the old rule holds: a room at most `ROW` times pulled, a part of it in a narrow front, or two ends that meet.
 */
export function roomRow(W: number, w: number, door = 0, doorW = 0, cut = 0): RoomRow | null {
  if ((cut > 0 ? Math.max(cut, W - cut) : W) <= w * ROW) return null;
  const clear = doorW / 2 + ROW_CLEAR; let n = Math.max(Math.floor(W / w + 0.5), 2), wide = 1, pace = w, first = 0;
  for (let i = 0; i < 2; i++) { // if a seam cannot get out of the doorway, one room more gives it the space
    if (i) n++; wide = Math.max(W / (n * w), 1); pace = wide * w; const spare = 0.5 * (n * pace - W); let fits = true; first = -spare;
    if (door > 0) { const k = Math.min(Math.max(Math.floor((door - first) / pace + 0.5), 1), n - 1), off = first + k * pace - door; if (Math.abs(off) < clear) { const move = (off < -0.01 ? -clear : clear) - off; fits = Math.abs(move) <= spare; first += Math.min(Math.max(move, -spare), spare); } }
    if (fits) break;
  }
  return { n, wide, first, pace, seams: Array.from({ length: n - 1 }, (_, k) => first + (k + 1) * pace), mirrored: Array.from({ length: n }, (_, k) => (k >> 1) % 2 === 1) };
}
/** Where a place x metres from the left wall of the room lies in each of them, metres from the left end of the front; places cut off at the ends come out below 0 or above W. mirror = the flag of the front. */
export const rowPlaces = (r: RoomRow, w: number, mirror: boolean, x: number): number[] => r.mirrored.map((m, k) => r.first + k * r.pace + r.wide * (m !== mirror ? w - x : x));
