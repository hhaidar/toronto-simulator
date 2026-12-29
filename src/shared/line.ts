/**
 * Who has the line first. On a slow one a file is here the later the more others are asked for with it, and everything that is worked out about the city waits for the last file of the map. So
 * app/first.ts fetches those before all others, and of them the plan of the streets and houses first of all, which the start screen draws; the small copies of the pictures come next, without them the page
 * cannot go on building, and people last. On phones nobody waits: there the order is made by the memory.
 */
let held: { plan?: Promise<unknown>; map?: Promise<unknown>; pictures?: Promise<unknown>; sight?: Promise<unknown> } = {}, seen: () => void = () => {};
/** Keeps pictures off the line until nearly all of the map is here, and people until nearly all of the small pictures are. */
export const hold = (plan: Promise<unknown>, map: Promise<unknown>, pictures: Promise<unknown>): void => { held = { plan, map, pictures, sight: new Promise<void>((ok) => { seen = ok; }) }; };
/** The city is there: what nobody would have missed until now, such as every sound, may come. */ export const inSight = (): void => seen();
/** When it is the turn of whoever comes after these. */
export const lineFree = async (after: 'plan' | 'map' | 'pictures' | 'sight' = 'map'): Promise<void> => { await held[after]; };
