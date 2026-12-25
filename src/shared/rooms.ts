/** Pictures of the rooms behind windows: what tools/textures/interiors/build.ts writes and src/world/rooms.ts reads. */
import type { Ride } from './rides.ts';
import { ROOM_NAMES } from './shops.ts';

/** The eye the pictures are taken from: this far in front of the glass and above the floor, in the middle of the room. Same numbers in rooms.wgsl. */
export const EYE_Z = 4, EYE_Y = 1.65;
/** How far the eye stands in front of the glass: 4 m for a shop; a hall that is wider than 13 m is seen from farther away (roomEye in rooms.wgsl). */
export const eyeZ = (width: number): number => EYE_Z + Math.max(0, width - 13.2) * 0.4;
/** Nearness 1 / (1 + distance / EYE_Z) runs from here to 1 in the red channel; green = square root of the thickness, 1 = THICK_MAX metres. */
export const NEAR_MIN = 0.25, THICK_MAX = 1.5;
/** Rooms deeper than twelve metres need smaller numbers: the least nearness in the pictures of a room of this depth. Same rule in rooms.wgsl. */
export const nearMin = (depth: number, width = 7): number => Math.min(NEAR_MIN, eyeZ(width) / (eyeZ(width) + depth));
/** One pixel of the daylight share stands for this many of the picture in each direction. */
export const DAYLIGHT_DIV = 8;
/** Sheet of a room: width, height, height of the depth sheet; `share` = corner of the small pictures and the width of the first one. */
export const ROOM_SHEET = { w: 1536, h: 1536 / 2 + 1536 / 4 + 1536 / 16, hd: 1536 / 2 + 1536 / 4, share: [0, 1536 / 2 + 1536 / 4, 1536 / 8] } as const;
/** Rooms behind the windows of upper floors: offices, then homes. */
export const UPPER = ['openplan', 'meeting', 'corner', 'lobby', 'living', 'bedroom', 'kitchen', 'study'] as const;
/** Halls behind the glazed ground floor of buildings without shops there: bank towers, stations, markets, museums. Which building has which: tools/data/buildings-halls.ts. */
export const HALLS = ['travertine', 'marble', 'granite', 'bankhall', 'greathall', 'galleria', 'market', 'foyer', 'campus', 'hospital', 'aquarium', 'trophies', 'brewery', 'concourse', 'grandhotel'] as const;
/** Ground floors of ordinary buildings: two more lobbies of apartment towers beside `lobby`, an old factory full of studios, the stairs between two shops, a shop to let. */
export const LOBBIES = ['lobby_walnut', 'lobby_tile', 'loft', 'stairway', 'vacant'] as const;
/** Lobbies of great houses in their true size, one for one building: they stand there once, and one looks into them from every side that is glass. */
export const STAGES = ['cityroom', 'cinema', 'storehall'] as const;
/** Great shops that go on to the left and right like a hall: the floor of a supermarket. */
export const STORES = ['supermarket'] as const;
/** Bars that are known by name (rooms/pubs.ts), for the fronts of landmarks. New rooms join at the end: the pictures of the others keep their places. */
export const PUBS = ['tavern', 'videobar'] as const;
/** An open hall goes on for so many metres at least past both ends of its glass. The only place for this number: `furnishHall` lays the copies out by it, and lobby.wgsl reads it as HALL_PAST
 *  to know where the last copy ends: the first one starts at -begin - ceil(max(0, HALL_PAST - begin) / w) * w, others every w metres while they start before W + HALL_PAST. */
export const HALL_PAST = 20;
/** All rooms in the order of their pictures; the shaders count on it. */
export const ROOM_ORDER: readonly string[] = [...ROOM_NAMES, ...UPPER, ...HALLS, ...LOBBIES, ...STAGES.slice(0, 2), ...PUBS, ...STAGES.slice(2), ...STORES];

export interface RoomSpot { kind: string; /** from the left wall */ x: number; /** behind the glass */ z: number; yaw: number; y?: number; staff?: boolean; role?: string; /** hours at which somebody is there: from, to, from, to … */ when?: number[]; /** a way through the room for whoever walks: x, height, metres behind the glass; then speed from there on (below 0.8 they stand and are carried), seconds they stop there, what they do meanwhile (see `walk` in tools/textures/interiors/scene.ts) */ path?: number[][] }
export interface RoomFacts { /** width, height, depth in metres */ room: [number, number, number]; /** mean light of the lamps, of the day */ lamp: number[]; day: number[]; mirror?: false; pulse?: true; /** screens with moving pictures: metres from the left wall, above the floor, behind the glass, width */ shows?: [number, number, number, number][]; /** goes on to the left and right */ open?: true; /** in its true size (STAGES): one picture and a mesh */ whole?: true; /** height of the ceiling, where that is above the upper edge of the front */ top?: number; /** there is a picture twice as fine, <room>.hd.webp */ hd?: true; /** there is a mesh, <room>.solid.bin; 2: and tiles for it, <room>.t.webp */ solid?: 1 | 2; /** where people come in, metres from the left */ way?: number; /** things that a building has only one of: places on the floor, from the left and behind the glass */ once?: [number, number, number?][]; spots?: RoomSpot[]; /** escalators, whose steps move while the room stands there as a mesh (rides.ts) */ rides?: Ride[] }
export interface RoomsFile { far: string[]; /** rooms in the order of the far pictures */ order: string[]; rooms: Record<string, RoomFacts> }
