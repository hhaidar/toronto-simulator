/**
 * The planters in the middle of University Avenue without anything in them, for whoever has no plants (phones save the memory). Their walls are solid in any case
 * (models/landmarks/university-avenue.ts), and nobody should run into something that is not drawn.
 */
import { AVENUE } from '../models/landmarks/beds.ts';
import { Greens, type PlantSource } from './greens.ts';
import { bare, cornerOf } from './plant-squares.ts';
import type { Bed } from './soil.ts';

export function emptyPlanters(): PlantSource { const by = new Map<number, Bed[]>(); for (const { ring, high } of AVENUE) { const k = Greens.at(ring[0]!, ring[1]!), l = by.get(k); if (l) l.push({ ring, stone: high }); else by.set(k, [{ ring, stone: high }]); } return { has: (k) => by.has(k), square: async (k) => bare(by.get(k)!, ...cornerOf(k)) }; }
