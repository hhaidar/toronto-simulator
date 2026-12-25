/** public/data/parking.json: car parks by OpenStreetMap on the ground the street bake left them. Written by tools/data/parking.ts, shown by src/world/parking.ts. */
import type { MarkingRec } from './city-types.ts';

export interface ParkingFile {
  version: 1; attribution: string;
  /** Painted stalls: [x, z, yaw of the nose, rank 0…1: the lower, the earlier in the day it is taken]. */ stalls: [number, number, number, number][];
  /** Lines, stains and patches at kerb height. */ marks: MarkingRec[];
  /** [what, x, z, yaw]; what = a model of src/models/parking.ts or a prop. */ things: [string, number, number, number][];
  /** Multi-storey garages: outline, how many decks, the map's number (its building record is left out) and the entrance [x, z, yaw out of the wall]. */
  garages: { ring: number[]; levels: number; osm: string; gate: [number, number, number] | null }[];
}
