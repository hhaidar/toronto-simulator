import { north, northern } from '../shared/northern.ts';
import { LAWN } from '../models/landmarks/uoft-circle-plan.ts';
import { DOWNTOWN } from '../shared/sheets.ts';
import { VALLEY } from '../shared/valley.ts';
import common from './wgsl/common.wgsl' with { type: 'text' };

/** The part that every shader begins with. DOWNTOWN is false on the other sheets of the map (shared/sheets.ts), where nothing of the places that a shader knows by their metres exists. */
/** A lawn that is never worn: middle and half axes. */
const TENDED = (northern<readonly [number, number, number, number]>([LAWN], ([x, z, a, b]) => [...north(x, z), a, b])[0] ?? [0, 0, 0, 0]).map((v) => v.toFixed(2)).join(', ');
/** How high something at height y is above the ground that the map of lamp light was made for (world/lights.ts); `a` is the last channel of that map. */
const LAMP_RISE = `fn lampRise(y: f32, a: f32) -> f32 { return max(${VALLEY ? 'y - a' : 'y'}, 0.0); }`;
export const COMMON = `const DOWNTOWN: bool = ${DOWNTOWN};\nconst VALLEY: bool = ${VALLEY};\nconst TENDED = vec4f(${TENDED});\n${LAMP_RISE}\n${common}`;
