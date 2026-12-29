/** Where the window of fine heights (tall-window.ts) lies in its picture: for the page and for the shaders. */
import { HALVES } from '../shared/halves.ts';
import { ACROSS, SQUARE } from '../world/tall.ts';

/** Is the map joined out of parts, with a window of fine heights around the visitor? */ export const WINDOW = HALVES.length > 1;
/** Metres to a number, numbers to a side. */ export const CELL = 1.25, SIDE = (ACROSS * SQUARE) / CELL;
/** From here its squares are counted: a corner of the first part. */ export const FIRST_X = HALVES[0]!.minX + HALVES[0]!.dx, FIRST_Z = HALVES[0]!.minZ + HALVES[0]!.dz;
const at = `vec2f(${FIRST_X.toFixed(2)}, ${FIRST_Z.toFixed(2)})`, metres = (ACROSS * SQUARE).toFixed(1);
/** Reads a picture of the window at a place that lies in it. */
const reader = (map: string, fn: string, blends: boolean): string => blends
  ? `var ${map}: texture_2d<f32>;\nvar ${map}Sampler: sampler;\nfn ${fn}(p: vec2f) -> f32 { return textureSampleLevel(${map}, ${map}Sampler, fract((p - ${at}) / ${metres}), 0.0).r; }\n`
  : `var ${map}: texture_2d<uff>;
fn ${fn}(p: vec2f) -> f32 {
  let q = fract((p - ${at}) / ${metres}) * ${SIDE}.0 - 0.5; let i = vec2i(floor(q)); let f = q - vec2f(i); let a = (i + ${SIDE}) % ${SIDE}; let b = (a + 1) % ${SIDE};
  return mix(mix(textureLoad(${map}, a, 0).r, textureLoad(${map}, vec2i(b.x, a.y), 0).r, f.x), mix(textureLoad(${map}, vec2i(a.x, b.y), 0).r, textureLoad(${map}, b, 0).r, f.x), f.y);
}
`;
const INSIDE = `fn inFine(p: vec2f) -> bool { return all(p > frame.fine.xy) && all(p < frame.fine.zw); }\n`;
/** \`sunFloor\`: the height above which the sun reaches a place; \`sunGrain\`: how far a spot may be off in that. \`far\`: the text that reads the map of the whole city. The water makes do with that one, it has too many pictures as it is. */
export const sunChunk = (far: string, blends: boolean): string => WINDOW
  ? `${far}#ifdef FAR_SUN\nfn sunFloor(p: vec2f) -> f32 { return farSun(worldUV(p)); }\n#else\n${reader('shadowN', 'nearSun', blends)}${INSIDE}fn sunFloor(p: vec2f) -> f32 { if (inFine(p)) { return nearSun(p); } return farSun(worldUV(p)); }\nfn sunGrain(p: vec2f) -> f32 { return select(5.6, 2.6, inFine(p)); }\n#endif\n`
  : `${far}fn sunFloor(p: vec2f) -> f32 { return farSun(worldUV(p)); }\nfn sunGrain(p: vec2f) -> f32 { return 2.6; }\n`;
/** \`builtUp\`: how high it is built at a place of the map. */
export const heightChunk = (): string => { const far = `var cityHeight: texture_2d<uff>;\nfn farBuilt(p: vec2f) -> f32 { let s = vec2f(textureDimensions(cityHeight)); return textureLoad(cityHeight, clamp(vec2i(worldUV(p) * s), vec2i(0), vec2i(s) - 1), 0).r; }\n`; return WINDOW ? `${far}var cityNear: texture_2d<uff>;\n${INSIDE}fn builtUp(p: vec2f) -> f32 { if (inFine(p)) { return textureLoad(cityNear, vec2i(fract((p - ${at}) / ${metres}) * ${SIDE}.0), 0).r; } return farBuilt(p); }\n` : `${far}fn builtUp(p: vec2f) -> f32 { return farBuilt(p); }\n`; };
/** One step of the sweep over the window. Where it leads out, the finished map of the whole city tells the rest. */
export const fineSweep = (blends: boolean, out: string): string => WINDOW ? `${reader('src', 'swept', blends)}${blends ? 'var whole: texture_2d<f32>;\nvar wholeSampler: sampler;\nfn beyond(uv: vec2f) -> f32 { return textureSampleLevel(whole, wholeSampler, uv, 0.0).r; }' : 'var whole: texture_2d<uff>;\nfn beyond(uv: vec2f) -> f32 { return textureLoad(whole, vec2i(uv * vec2f(textureDimensions(whole))), 0).r; }'}
var outTex: texture_storage_2d<${out}, write>;
/** The place in the middle of a number, given a corner of the window. */
fn placeOf(id: vec2u, corner: vec2f) -> vec2f { let o = vec2i(round((corner - ${at}) / ${CELL})); let n = ${SIDE}; let g = o + (((vec2i(id) - o) % n) + n) % n; return ${at} + (vec2f(g) + 0.5) * ${CELL}; }
` : '';
