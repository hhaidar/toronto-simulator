/** The vehicle the visitor drives, once more and with everything on it. Built in the background as soon as somebody stands beside one (app/finest.ts); see kit/fine.ts. */
import type { Geo } from '../../core/geo.ts';
import { assembled, type ModelId } from './index.ts';
import { FINE, optics } from './kit/fine.ts';

export function buildFinest(id: ModelId): Geo { FINE.on = true; FINE.id = id; try { const g = assembled(id, 0); optics(g); return g; } finally { FINE.on = false; } }
