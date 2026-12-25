/** Growth habit, bark and foliage settings per species. */
import { TreeSpecies } from '../../shared/city-types.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { CellName } from './atlas.ts';
import type { Habit } from './grow.ts';

/** Bark tints share one photographic layer; birch takes its bark from the leaf atlas. */
export const BARK = {
  grey: defineMaterial('tree.bark.grey', { color: [0.42, 0.385, 0.34], rough: 0.95, tex: 'bark', texSize: 1 }),
  brown: defineMaterial('tree.bark.brown', { color: [0.32, 0.27, 0.225], rough: 0.95, tex: 'bark', texSize: 1 }),
  pine: defineMaterial('tree.bark.pine', { color: [0.43, 0.32, 0.25], rough: 0.95, tex: 'bark', texSize: 1.2 }),
  /** Smooth young wood. */ twig: defineMaterial('tree.twig', { color: [0.3, 0.25, 0.21], rough: 0.8 }),
  twigRed: defineMaterial('tree.twig.red', { color: [0.28, 0.17, 0.14], rough: 0.7 }),
  birch: defineMaterial('tree.bark.birch', { color: [1, 1, 1], rough: 0.7, atlas: 'leaves' }),
  /** Finest twigs are single two-sided slivers, hence the token translucency. */
  sliver: defineMaterial('tree.twig.sliver', { color: [0.27, 0.225, 0.19], rough: 0.85, translucent: 0.02 }),
  sliverRed: defineMaterial('tree.twig.sliver.red', { color: [0.25, 0.155, 0.13], rough: 0.8, translucent: 0.02 }),
};
/** Three depths of the same foliage: sunlit shell, middle, shaded core. */
export const LEAF: [number, number, number] = [
  defineMaterial('tree.leaf.outer', { color: [1, 1, 1], rough: 0.64, atlas: 'leaves', translucent: 0.55, wind: 0.07 }),
  defineMaterial('tree.leaf.mid', { color: [0.94, 0.94, 0.92], rough: 0.7, atlas: 'leaves', translucent: 0.45, wind: 0.05 }),
  defineMaterial('tree.leaf.inner', { color: [0.86, 0.86, 0.83], rough: 0.86, atlas: 'leaves', translucent: 0.3, wind: 0.03 }),
];

export interface SpeciesDef {
  species: number;
  name: string;
  kind: 'broadleaf' | 'pine' | 'spruce';
  /** One entry per variant. */ variants: Habit[];
  bark: number; twig: number; sliver: number; birch?: boolean;
  clump: CellName; shoot: CellName;
  /** Winter twigs: opening angle in radians, opposite pairs, length in metres, weeping. */ twigs: { open: number; opposite: boolean; len: number; weep: number };
  /** Near leaf cards, share drawn as clumps, card lengths in metres. */ cards: number; clumpShare: number; clumpW: [number, number]; shootW: [number, number];
  /** Downward pull on leafy shoots. */ droop: number;
  /** No leaves below this multiple of the clear height, keeps vase-shaped trees open at the fork. */ fork: number;
}

const maple: Habit = {
  height: 10.4, clear: 2.5, radius: 3.7, profile: [[0, 0.42], [0.12, 0.8], [0.36, 1], [0.62, 0.92], [0.82, 0.62], [0.94, 0.34], [1, 0.1]], trunkR: 0.155, leader: 0.66,
  limbs: 8, limbAngle: [58, 30], limbLen: 0.78, lift: 0.07, crook: 0.1, clumps: 26, clumpR: [0.95, 1.35], flat: 0.82, inertia: 0.62, straight: 0.95, twigLift: 0.1, sweep: 0.12,
};
const oak: Habit = {
  height: 12.2, clear: 2.7, radius: 4.9, profile: [[0, 0.4], [0.14, 0.84], [0.4, 1], [0.66, 0.9], [0.86, 0.6], [1, 0.14]], trunkR: 0.215, leader: 0.78,
  limbs: 10, limbAngle: [74, 28], limbLen: 0.84, lift: 0.045, crook: 0.3, clumps: 25, clumpR: [1.05, 1.55], flat: 0.68, inertia: 0.5, straight: 0.9, twigLift: 0.05, sweep: 0.22,
};
const locust: Habit = {
  height: 10.2, clear: 2.6, radius: 4.4, profile: [[0, 0.2], [0.2, 0.62], [0.5, 0.96], [0.72, 1], [0.9, 0.7], [1, 0.3]], trunkR: 0.135, leader: 0.46,
  limbs: 6, limbAngle: [48, 24], limbLen: 1.02, lift: -0.05, crook: 0.2, clumps: 21, clumpR: [0.95, 1.4], flat: 0.5, inertia: 0.58, straight: 0.92, twigLift: 0.02, sweep: 0.2,
};
const linden: Habit = {
  height: 9.4, clear: 2.6, radius: 2.8, profile: [[0, 0.5], [0.1, 0.88], [0.28, 1], [0.52, 0.86], [0.76, 0.56], [0.92, 0.28], [1, 0.07]], trunkR: 0.14, leader: 0.9,
  limbs: 15, limbAngle: [60, 30], limbLen: 0.76, lift: 0.06, crook: 0.08, clumps: 28, clumpR: [0.75, 1.1], flat: 0.85, inertia: 0.64, straight: 0.955, twigLift: 0.06, sweep: 0.06,
};
const elm: Habit = {
  height: 13.4, clear: 3.3, radius: 5, profile: [[0, 0.12], [0.18, 0.36], [0.42, 0.7], [0.68, 1], [0.86, 0.86], [0.95, 0.6], [1, 0.3]], trunkR: 0.205, leader: 0.36,
  limbs: 7, limbAngle: [27, 11], limbLen: 1.75, lift: -0.05, crook: 0.14, clumps: 26, clumpR: [1.0, 1.5], flat: 0.62, inertia: 0.62, straight: 0.95, twigLift: -0.06, sweep: 0.14,
};
const birch: Habit = {
  height: 9.6, clear: 2.2, radius: 2.15, profile: [[0, 0.4], [0.2, 0.9], [0.45, 1], [0.7, 0.72], [0.9, 0.36], [1, 0.08]], trunkR: 0.082, leader: 0.93,
  limbs: 18, limbAngle: [46, 24], limbLen: 0.72, lift: 0.02, crook: 0.1, clumps: 25, clumpR: [0.6, 0.95], flat: 1.05, inertia: 0.6, straight: 0.945, twigLift: -0.06, sweep: 0.22, stems: 3,
};
/**
 * A quarter of the street trees were planted in the last fifteen years. A grown tree made smaller would hang its leaves
 * into people's faces; young ones have a slim stem, pruned up to where one can walk below, and a small, airy crown.
 */
const young = (h: Habit, o: Partial<Habit> = {}): Habit => ({ ...h, height: 5.5, clear: 2.35, radius: 1.35, trunkR: 0.052, limbs: 8, clumps: 13, clumpR: [0.42, 0.66], sweep: 0.05, stems: 1, cards: 0.34, leaf: 0.66, ...o });
/** Conifers use only the plain dimensions. */
const cone = (height: number, clear: number, radius: number, trunkR: number): Habit => ({ height, clear, radius, profile: [], trunkR, leader: 1, limbs: 0, limbAngle: [0, 0], limbLen: 0, lift: 0, crook: 0, clumps: 0, clumpR: [0, 0], flat: 1, inertia: 0, straight: 0, twigLift: 0, sweep: 0.05 });

export const SPECIES: SpeciesDef[] = [
  {
    species: TreeSpecies.Maple, name: 'maple', kind: 'broadleaf', bark: BARK.grey, twig: BARK.twig, sliver: BARK.sliver, clump: 'maple_a', shoot: 'maple_b', twigs: { open: 0.62, opposite: true, len: 0.62, weep: -0.1 },
    cards: 1750, clumpShare: 0.46, clumpW: [0.95, 1.25], shootW: [0.62, 0.8], droop: 0.12, fork: 0,
    variants: [maple, { ...maple, height: 8.6, clear: 2.2, radius: 3.1, trunkR: 0.125, limbs: 7, clumps: 22 }, { ...maple, height: 12, clear: 2.8, radius: 4.1, trunkR: 0.185, limbs: 9, clumps: 30, sweep: 0.2 }, young(maple)],
  },
  {
    species: TreeSpecies.Oak, name: 'oak', kind: 'broadleaf', bark: BARK.brown, twig: BARK.twig, sliver: BARK.sliver, clump: 'oak_a', shoot: 'oak_b', twigs: { open: 0.8, opposite: false, len: 0.6, weep: -0.02 },
    cards: 1750, clumpShare: 0.52, clumpW: [1.05, 1.35], shootW: [0.66, 0.86], droop: 0.05, fork: 0,
    variants: [oak, { ...oak, height: 10.4, clear: 2.6, radius: 4.1, trunkR: 0.18, limbs: 7, clumps: 21 }, young(oak, { height: 5.8, radius: 1.45, limbs: 9 })],
  },
  {
    species: TreeSpecies.HoneyLocust, name: 'locust', kind: 'broadleaf', bark: BARK.brown, twig: BARK.twig, sliver: BARK.sliver, clump: 'locust_a', shoot: 'locust_b', twigs: { open: 0.72, opposite: false, len: 0.66, weep: 0.05 },
    cards: 1400, clumpShare: 0.42, clumpW: [0.95, 1.2], shootW: [0.6, 0.8], droop: 0.25, fork: 1.2,
    variants: [locust, { ...locust, height: 8.6, clear: 2.4, radius: 3.6, trunkR: 0.11, limbs: 5, clumps: 17 }, { ...locust, height: 11.8, clear: 2.9, radius: 4.8, trunkR: 0.16, clumps: 25 }, young(locust, { radius: 1.6, clear: 2.3, leader: 0.7, cards: 0.27 })],
  },
  {
    species: TreeSpecies.Linden, name: 'linden', kind: 'broadleaf', bark: BARK.grey, twig: BARK.twig, sliver: BARK.sliver, clump: 'linden_a', shoot: 'linden_b', twigs: { open: 0.7, opposite: false, len: 0.55, weep: 0 },
    cards: 1750, clumpShare: 0.48, clumpW: [0.85, 1.15], shootW: [0.58, 0.74], droop: 0.18, fork: 0,
    variants: [linden, { ...linden, height: 7.6, clear: 2.4, radius: 2.35, trunkR: 0.11, limbs: 12, clumps: 23 }, { ...linden, height: 11, clear: 2.8, radius: 3.2, trunkR: 0.17, limbs: 17, clumps: 32 }, young(linden, { height: 5.3, radius: 1.2, limbs: 10 })],
  },
  {
    species: TreeSpecies.Elm, name: 'elm', kind: 'broadleaf', bark: BARK.brown, twig: BARK.twig, sliver: BARK.sliver, clump: 'elm_a', shoot: 'elm_b', twigs: { open: 0.55, opposite: false, len: 0.72, weep: 0.22 },
    cards: 1750, clumpShare: 0.5, clumpW: [1.05, 1.35], shootW: [0.66, 0.86], droop: 0.4, fork: 1.3,
    variants: [elm, { ...elm, height: 11.2, clear: 2.9, radius: 4.1, trunkR: 0.165, limbs: 5, clumps: 21 }, young(elm, { height: 5.9, radius: 1.45, leader: 0.55, limbs: 6 })],
  },
  {
    species: TreeSpecies.Pine, name: 'pine', kind: 'pine', bark: BARK.pine, twig: BARK.twig, sliver: BARK.sliver, clump: 'pine_a', shoot: 'pine_b', twigs: { open: 0.7, opposite: false, len: 0.4, weep: 0 },
    cards: 1150, clumpShare: 0.4, clumpW: [0.9, 1.15], shootW: [0.6, 0.78], droop: 0, fork: 0,
    variants: [cone(10.8, 2.3, 2.9, 0.16), cone(8.4, 1.8, 2.5, 0.13), cone(12.6, 3, 3.1, 0.19)],
  },
  {
    species: TreeSpecies.Spruce, name: 'spruce', kind: 'spruce', bark: BARK.brown, twig: BARK.twig, sliver: BARK.sliver, clump: 'spruce_a', shoot: 'spruce_b', twigs: { open: 0.7, opposite: false, len: 0.4, weep: 0 },
    cards: 1750, clumpShare: 0.4, clumpW: [0.8, 1.15], shootW: [0.55, 0.75], droop: 0.3, fork: 0,
    variants: [cone(11.4, 0.45, 2.35, 0.15), cone(8, 0.3, 1.85, 0.115)],
  },
  {
    species: TreeSpecies.Birch, name: 'birch', kind: 'broadleaf', bark: BARK.birch, twig: BARK.twigRed, sliver: BARK.sliverRed, birch: true, clump: 'birch_a', shoot: 'birch_b', twigs: { open: 0.42, opposite: false, len: 0.66, weep: 0.4 },
    cards: 1250, clumpShare: 0.4, clumpW: [0.8, 1.1], shootW: [0.56, 0.74], droop: 0.5, fork: 0,
    variants: [birch, { ...birch, height: 8, clear: 2.1, radius: 1.7, stems: 1, trunkR: 0.095, limbs: 15, clumps: 20 }, young(birch, { height: 5.2, clear: 2.2, radius: 1.0, trunkR: 0.045, limbs: 11 })],
  },
];
