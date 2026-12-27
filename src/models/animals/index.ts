/** Every animal in the order the simulation numbers them (BEAST in src/sim/wildlife.ts). Coats lie one after the other in the same order. */
import { BEASTS } from './beasts.ts';
import { BIRDS } from './birds.ts';
import { darwin } from './darwin.ts';
import { DOGS } from './dogs.ts';
import type { Creature } from './flesh.ts';

export const ANIMALS: (() => Creature)[] = [BIRDS.pigeon, BIRDS.gull, BIRDS.goose, BIRDS.mallard, BIRDS.swan, BIRDS.sparrow, BEASTS.squirrel, BEASTS.raccoon, DOGS.dog, DOGS.spitz, DOGS.terrier, DOGS.bulldog, darwin];
