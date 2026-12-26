/** What the simulation tells the renderer about animals: plain numbers, one slot each. Filled by wildlife.ts and dogs.ts, drawn by src/world/critters.ts. */

/** Kinds in the order of src/models/animals/index.ts. The four dog breeds must stay together, starting at Dog. */
export const BEAST = { Pigeon: 0, Gull: 1, Goose: 2, Mallard: 3, Swan: 4, Sparrow: 5, Squirrel: 6, Raccoon: 7, Dog: 8, Spitz: 9, Terrier: 10, Bulldog: 11, Darwin: 12, None: 255 } as const;
export const KINDS = 13;
/** What an animal does; the names of the movements in src/models/animals follow the same order, see critters.ts. */
export const DOES = { Stand: 0, Walk: 1, Run: 2, Feed: 3, Preen: 4, Sit: 5, Alert: 6, Forage: 7, Swim: 8, Dip: 9, Fly: 10, Glide: 11, Land: 12, Climb: 13, Cling: 14, Eat: 15, Reach: 16, /** looking around, with `dist` setting the head angle */ Peek: 17, /** down inside of it */ Duck: 18, /** a bird leaves the ground, wings clapping */ Rise: 19, /** a dog that has to go */ Squat: 20 } as const;
/** Height of the bin rim above the raccoon’s feet (m), and the head turn to either side for Peek (radians). */
export const RIM = 0.45, LOOK = 1.25;
/** Slots for wild animals, and after them for dogs. */
export const WILD_MAX = 177, DOG_MAX = 32;

export interface WildState {
  /** Slots, gaps included: an animal keeps its slot for life, `id` changes with every new one. */ readonly n: number; readonly id: Uint32Array; /** BEAST, None = empty */ readonly kind: Uint8Array; readonly coat: Uint8Array;
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array; readonly yaw: Float32Array; /** nose up */ readonly pitch: Float32Array; /** right side up; on a trunk: turned about its own back */ readonly roll: Float32Array;
  readonly does: Uint8Array; /** metres covered, for the feet */ readonly dist: Float32Array; /** seconds it has been doing this */ readonly age: Float32Array; readonly size: Float32Array;
  /** 1 on the water, rides the waves; 2 on a trunk */ readonly on: Uint8Array;
  /** Dogs only: place of their person in PedState, or -1, the hand that holds the lead (1 right, -1 left), and where the person stands. */ readonly lead: Int16Array; readonly hold: Int8Array; readonly ox: Float32Array; readonly oz: Float32Array;
}
export const makeState = (n: number): WildState => { const f = (): Float32Array => new Float32Array(n), b = (): Uint8Array => new Uint8Array(n); return { n, id: new Uint32Array(n), kind: b().fill(BEAST.None), coat: b(), x: f(), y: f(), z: f(), yaw: f(), pitch: f(), roll: f(), does: b(), dist: f(), age: f(), size: f(), on: b(), lead: new Int16Array(n).fill(-1), hold: new Int8Array(n).fill(1), ox: f(), oz: f() }; };
