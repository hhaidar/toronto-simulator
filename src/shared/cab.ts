/**
 * Getting into the back of a taxi: what the simulation (src/sim/fares.ts), the car (its rear doors) and the movement (`board`, made by
 * tools/people/board.ts) have to agree on. Metres from the middle of the car on the road, x to the right, z to the back; seconds from the
 * moment somebody stands beside the closed door until they sit behind it with the door shut. Getting out is the same thing backwards.
 */
export const BOARD = {
  /** Where one stands beside the shut door, and which way one faces: this is the origin of the clip. */ at: [1.34, 1.33] as const, turn: 0.95,
  /** The kerb must be nearer to the middle of the car than this. */ kerb: 1.24,
  seconds: 5.2, /** The door begins to open and to shut again; it takes DOOR seconds for either. */ open: 0.4, shut: 3.85,
};
/** Seconds a cabin door takes from shut to open. */
export const DOOR = 0.95;
/** The rear door of a taxi: its hinge seen from above (distance from the middle, z), how wide it opens, where one takes hold of it outside and inside while it is shut. */
export const REAR_DOOR = { hinge: [0.872, 0.152] as const, swing: 1.06, handle: [0.93, 0.915, 1.06] as const, rest: [0.7, 0.745, 0.5] as const };
/** Where somebody behind on the right has their hips, and the floor in front of the seat. */
export const REAR_SEAT = { hip: [0.37, 0.525, 0.745] as const, floor: 0.225 };
/**
 * A courier gets in and out in front, on the side of the kerb, with the same movement: beside a van or a box truck one stands as far from the seat as
 * beside a taxi, but the seat is higher, so the whole figure is lifted by `lift` on the way in. `leaf` = the far part of the open door. The hips are
 * those of CABINS (models/vehicles/kit/cabins.ts).
 */
const front = (x: number, y: number, z: number, leaf: readonly [number, number]) => ({ at: [x + BOARD.at[0] - REAR_SEAT.hip[0], z + BOARD.at[1] - REAR_SEAT.hip[2]] as const, lift: y - REAR_SEAT.hip[1], leaf });
export const VAN_SEAT = front(0.46, 1.1, -1.03, [1.7, -1.2]), TRUCK_SEAT = front(0.48, 1.18, -2.87, [1.8, -3.05]);
/** The bench in the back of the police SUV and of the large black one: the same movement, with a higher seat. Hips as in CABINS. */
export const SUV_SEAT = front(0.4, 0.84, 0.74, [1.55, 0.6]), WAGON_SEAT = front(0.44, 0.9, 0.77, [1.6, 0.6]);
/** VehicleState.tint of the black police SUV with white doors that the province drives (PATROL in models/vehicles/index.ts): the last of 64. */
export const PROVINCE = 63.5 / 64;
