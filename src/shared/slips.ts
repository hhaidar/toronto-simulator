/**
 * Decks on piles over the heads of the harbour's slips. The survey of the shore takes them for land; the bake (tools/data/streets-ground.ts) and tools/data/slip-heads.ts turn the ground below
 * them back into water, up to the quay wall under the first timber, and the models of the decks stand on it. x0, z0, x1, z1 in world metres. Tools and the page share it.
 */
import { downtown } from './sheets.ts';

export type Head = readonly [x0: number, z0: number, x1: number, z1: number];
/** The Spadina WaveDeck, from its outline in OpenStreetMap (way 683024654): 58.9 by 10.7 metres. */
export const DECK: Head = [-1153.65, 756.6, -1094.75, 767.3];
export const HEADS: readonly Head[] = downtown([DECK]);
