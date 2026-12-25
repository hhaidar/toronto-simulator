/** Stations of the subway below ground, built on demand by a worker (workers/build.ts) when somebody comes near. */
import type { MetroId, MetroStation } from '../../shared/metro.ts';
import { Site } from './kit.ts';
import { king } from './king.ts';
import { queen } from './queen.ts';
import { tmu } from './tmu.ts';
import { union } from './union.ts';
import { osgoode, standrew, stpatrick } from './university.ts';

const BUILD: Partial<Record<MetroId, (s: Site) => void>> = { stpatrick, osgoode, standrew, union, king, queen, tmu };
/** Is this one finished? The others stay closed. */ export const isOpen = (id: MetroId): boolean => id in BUILD;
export function buildStation(st: MetroStation): Site | null { const f = BUILD[st.id]; if (!f) return null; const s = new Site(st); f(s); return s; }
