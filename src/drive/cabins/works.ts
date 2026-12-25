/** Vehicles that somebody works in: police, pickup, van, truck, ambulance, fire engine and bus. See `Room` in ../cabins.ts. */
import type { CabinKind } from '../../models/vehicles/kit/cabins.ts';
import type { Room } from '../cabins.ts';
import { PICKUP, POLICE } from './works-cars.ts';
import { AMBULANCE, VAN } from './works-vans.ts';
import { BOXTRUCK, FIREENGINE } from './works-heavy.ts';
import { BUS } from './works-bus.ts';
import { tuck } from './works-fit.ts';

/** Every corner of a cabin that would stand out of the curved body is brought back inside. */
const kept = (kind: Parameters<typeof tuck>[1], room: Room, skin?: number): Room => ({ ...room, body: (c) => tuck(room.body(c), kind, skin) });
export const WORKS: Partial<Record<CabinKind, Room>> = { pickup: kept('pickup', PICKUP), police: kept('police', POLICE), van: kept('van', VAN), ambulance: kept('ambulance', AMBULANCE), boxtruck: kept('boxtruck', BOXTRUCK, 0.024), fireengine: kept('fireengine', FIREENGINE, 0.034), bus: kept('bus', BUS) };
