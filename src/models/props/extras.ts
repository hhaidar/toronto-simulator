/** Every model that public/data/extras.json can name. Built in the worker of src/workers/extras.ts, never on the page. */
import * as lane from './backlane.ts';
import { cart, cart_black, cart_blue, cart_green } from './carts.ts';
import * as den from './den-parts.ts';
import * as homes from './homes.ts';
import * as kerb from './kerbside.ts';
import type { PropSpec } from './kit.ts';
import * as market from './market.ts';
import * as kingWest from './king-west.ts';
import * as queenWest from './queen-west.ts';
import * as adelaide from './adelaide.ts';
import * as adelaideBlocks from './adelaide-blocks.ts';
import * as shuls from './shuls.ts';
import { tram_pole, wire_bell, wire_collar, wire_ear, wire_entry, wire_insulator, wire_plate, wire_splice, wooden } from './overhead.ts';
import * as rink from './rink.ts';
import * as sculpture from './sculpture.ts';
import * as waste from './waste.ts';
import { risingModels } from './rising.ts';
import { tub_winter, tub_winter_square } from './winter-tubs.ts';

export const EXTRA_SPECS: Record<string, PropSpec> = {
  ...Object.fromEntries(wooden.map((s, i) => [`wooden_${i}`, s])),
  tub_winter, tub_winter_square, tram_pole, wire_bell, wire_collar, wire_ear, wire_entry, wire_insulator, wire_plate, wire_splice, ...lane, ...den, ...waste, cart, cart_black, cart_blue, cart_green, ...kerb, ...rink, ...sculpture, ...homes, ...market, ...shuls, ...kingWest, ...queenWest, ...adelaide, ...adelaideBlocks, ...risingModels,
};
