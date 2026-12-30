/** What shows once a vehicle is broken. Loaded with the page, because the table of materials goes to the GPU before anything breaks. */
import { defineMaterial } from '../core/materials.ts';

export const DM = {
  /** Lines in laminated glass: powder that scatters the light. */
  crack: defineMaterial('damage.crack', { color: [0.8, 0.84, 0.84], rough: 0.7, noSnow: true }),
  /** Behind a bumper and below a hood: whatever the light does not reach. */
  dark: defineMaterial('damage.dark', { color: [0.028, 0.029, 0.031], rough: 0.92, noSnow: true }),
  /** The beam behind the bumper, pressed out of bare steel; aluminium of radiators and gearboxes. */
  beam: defineMaterial('damage.beam', { color: [0.36, 0.365, 0.375], rough: 0.5, metal: 0.75, noSnow: true }),
  fins: defineMaterial('damage.fins', { color: [0.19, 0.192, 0.198], rough: 0.62, metal: 0.55, noSnow: true }),
  /** Foam that softens small knocks. */
  foam: defineMaterial('damage.foam', { color: [0.31, 0.31, 0.3], rough: 0.95, noSnow: true }),
  /** Covers of engines, boxes of fuses, hoses. */
  cover: defineMaterial('damage.cover', { color: [0.075, 0.077, 0.082], rough: 0.55, noSnow: true }),
  /** The bottle for the washers, which one sees through a little. */
  bottle: defineMaterial('damage.bottle', { color: [0.66, 0.67, 0.63], rough: 0.45, noSnow: true }),
  /** The inside of a panel: primer under a thin coat of paint. */
  inner: defineMaterial('damage.inner', { color: [0.3, 0.3, 0.3], rough: 0.6, tint: true, noSnow: true }),
  /** Tempered glass falls into crumbs. */
  crumb: defineMaterial('damage.crumb', { color: [0.5, 0.6, 0.58], rough: 0.08, coat: 1, noSnow: true }),
  /** Splinters: of rear lamps and of headlamps, of bumpers, and flakes of paint. */
  red: defineMaterial('damage.red', { color: [0.42, 0.012, 0.018], rough: 0.15, coat: 1, noSnow: true }),
  clear: defineMaterial('damage.clear', { color: [0.62, 0.65, 0.67], rough: 0.12, coat: 1, noSnow: true }),
  shard: defineMaterial('damage.shard', { color: [0.05, 0.05, 0.053], rough: 0.7, noSnow: true }),
  flake: defineMaterial('damage.flake', { color: [0.9, 0.9, 0.9], rough: 0.4, tint: true, noSnow: true }),
  /** Trunk: carpet. */
  carpet: defineMaterial('damage.carpet', { color: [0.07, 0.07, 0.073], rough: 1, noSnow: true }),
} as const;
