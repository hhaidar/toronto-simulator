/**
 * Who has the line first. On a slow one a file is here the later the more others are asked for with it, and everything that is worked out about the city waits for the last file of the map. So
 * app/first.ts fetches those before all others, and of them the plan of the streets and houses first of all, which the start screen draws; people come next, and the small copies of the pictures last: the page builds on
 * without them, only nobody may see the city before they are here. On phones nobody waits: there the order is made by the memory.
 */
/** What comes one after the other: the plan of the city; what everything stands on; the rest of the map with the lanes and footpaths; pictures that clothes are cut from; the people; what surrounds the city; and when it is there, everything else. */
type Stage = 'plan' | 'stands' | 'map' | 'clothes' | 'people' | 'around' | 'sight';
let held: Partial<Record<Stage, Promise<unknown>>> = {}, seen: () => void = () => {}, came: () => void;
/** The files of the people are here. */ export const peopleCame = new Promise<void>((ok) => { came = ok; }), peopleAreHere = (): void => came();
/** Says when nearly all of each stage is here. */
export const hold = (stages: Record<Exclude<Stage, 'sight'>, Promise<unknown>>): void => { held = { ...stages, sight: new Promise<void>((ok) => { seen = ok; }) }; };
/** The city is there: what nobody would have missed until now, such as every sound, may come. */ export const inSight = (): void => seen();
/** When it is the turn of whoever comes after this stage; the small copies of the pictures come after all that the first view is made of. */
export const lineFree = async (after: Stage = 'around'): Promise<void> => { await held[after]; };
