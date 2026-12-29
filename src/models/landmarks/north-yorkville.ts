/** Yorkville and Avenue Road: library and fire hall of the old village, the hotel beside them, churches along the avenue, a theatre on Yonge Street. */
import { caaTheatre } from './caa-theatre.ts';
import { churchMessiah } from './church-messiah.ts';
import { fire312 } from './fire-312.ts';
import { fourSeasonsHotel } from './four-seasons-hotel.ts';
import { hareKrishna } from './hare-krishna.ts';
import { heliconian } from './heliconian.ts';
import { redeemer } from './redeemer.ts';
import type { LandmarkDef } from './types.ts';
import { yorkvilleLibrary } from './yorkville-library.ts';

export const NORTH_YORKVILLE: LandmarkDef[] = [yorkvilleLibrary, fire312, fourSeasonsHotel, redeemer, heliconian, caaTheatre, hareKrishna, churchMessiah];
