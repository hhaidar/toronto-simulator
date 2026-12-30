/** What a damaged vehicle sounds like, for whoever makes the sounds (audio/drive.ts): the words that damage and sound have in common. */

/** What one goes on hearing, all 0..1: sheet metal that scrapes along something, a part that drags over the road, steam out of the radiator, parts that rattle, an engine that misfires, a flat tyre. */
export interface Hurt { grind: number; drag: number; steam: number; rattle: number; misfire: number; flat: number }
export const unhurt = (): Hurt => ({ grind: 0, drag: 0, steam: 0, rattle: 0, misfire: 0, flat: 0 });
/** What there is to hear once: sheet metal folds, a pane bursts into crumbs, a windshield cracks, a lamp breaks, a bumper cracks or comes off, a part of metal or of plastic hits the road, a tyre bursts. */
export type Break = 'crunch' | 'glass' | 'crack' | 'lamp' | 'plastic' | 'metalpart' | 'plasticpart' | 'burst';
