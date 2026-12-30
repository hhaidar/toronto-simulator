/**
 * Shader text for the ground of one part of the map (shared/halves.ts). Its lists of roads, its deck and its map of distances to the kerbs count in the part's own metres, so each part is drawn by programs of
 * its own: the same text with other constants. The first part has the plain names of the pieces (`#include "road"`), the second one `road.1` and so on.
 */
import { EDGE_CELL, EDGE_RIM, EDGE_SIDE } from '../world/ready-rings.ts';
import { TILE } from '../world/ready-ground.ts';
import { READY } from '../world/ready.ts';
import { type Half, HALVES } from '../shared/halves.ts';
import { EASTERN } from '../shared/sheets.ts';

/** Pieces that differ from part to part. */ const OWN = /#include "(part|concrete|road|viaduct)"/g;
/** The same shader for part `k`. */
export const ofPart = (src: string, k: number): string => (k ? src.replace(OWN, `#include "$1.${k}"`) : src);

/** Is a place `p` one of the second part (`behindSeam`)? */ const SEAM = `(${EASTERN.map(({ x, z0, z1 }) => `(${[`p.x > ${x.toFixed(1)}`, ...(z0 > -1e5 ? [`p.y > ${z0.toFixed(1)}`] : []), ...(z1 < 1e5 ? [`p.y < ${z1.toFixed(1)}`] : [])].join(' && ')})`).join(' || ')})`;
const v2 = (x: number, z: number): string => `vec2f(${x.toFixed(2)}, ${z.toFixed(2)})`;
/** The constants of a part; `IN_VALLEY`: it is drawn as the valley of the Don is, wherever that differs from downtown. */
export function partWgsl(h: Half): string {
  const w = Math.ceil(h.sizeX / 16), n = Math.ceil(h.sizeZ / 16);
  return `const IN_VALLEY: bool = ${h.valley};
/** What to take away from a place to have it in the metres of this part of the map; corner and size of the maps in these. */
const PART_AT: vec2f = ${v2(h.dx, h.dz)};
const PART_MIN: vec2f = ${v2(h.minX, h.minZ)};
const PART_SIZE: vec2f = ${v2(h.sizeX, h.sizeZ)};
/** Number of the cell of 16 m in the part's lists of centrelines, -1 outside. In its own metres. */
fn partCell(p: vec2f) -> i32 { let c = vec2i(floor((p - PART_MIN) / 16.0)); if (any(c < vec2i(0)) || any(c >= vec2i(${w}, ${n}))) { return -1; } return c.y * ${w} + c.x; }
fn valleyHere(p: vec2f) -> bool { return IN_VALLEY; }
/** Does a place belong to the valley? */
fn seamAt(p: vec2f) -> bool { return ${HALVES.length > 1 ? SEAM : 'IN_VALLEY'}; }
${READY ? squares() : 'var edges: texture_2d<f32>;\nvar edgesSampler: sampler;'}
/** Metres to the nearest kerb (x: positive on the pavement, negative on the road, -2 = further in) and to the nearest wall (y). 10 = far. */
fn edgeAt(p: vec2f) -> vec2f { return ${READY ? inSquare(h) : 'textureSampleLevel(edges, edgesSampler, (p - PART_AT - PART_MIN) / PART_SIZE, 0.0).xy'}; }
`;
}
/** In a city that lies ready every square of the ground has its own map of these distances, one layer each (world/ground-squares.ts). */
const squares = (): string => `var edges: texture_2d_array<f32>;
var edgesSampler: sampler;
var<storage, read> edgeSquares: array<u32>;
fn edgeIn(q: vec2f, cols: i32, rows: i32, first: i32) -> vec2f {
  let c = vec2i(floor(q)); if (any(c < vec2i(0)) || c.x >= cols || c.y >= rows) { return vec2f(10.0); } let l = edgeSquares[first + c.y * cols + c.x]; if (l == 0u) { return vec2f(10.0); }
  return textureSampleLevel(edges, edgesSampler, (fract(q) * ${(TILE / EDGE_CELL).toFixed(1)} + ${EDGE_RIM.toFixed(1)}) / ${EDGE_SIDE.toFixed(1)}, l - 1u, 0.0).xy;
}`;
const inSquare = (h: Half): string => { const of = (q: Half): [number, number] => [Math.ceil(q.sizeX / TILE), Math.ceil(q.sizeZ / TILE)], [c, r] = of(h), first = HALVES.slice(0, HALVES.indexOf(h)).reduce((n, q) => n + of(q)[0] * of(q)[1], 0); return `edgeIn((p - ${v2(h.minX + h.dx, h.minZ + h.dz)}) / ${TILE.toFixed(1)}, ${c}, ${r}, ${first})`; };

/** How far a place is from the kerb, for whatever grows on any part of the map: it takes the map of the part that the place belongs to. `edges1` is there only if there are two. */
export function edgesEverywhere(): string {
  if (READY) { const [a, b] = HALVES; return `${squares()}\nfn valleyHere(p: vec2f) -> bool { return ${b ? SEAM : String(a!.valley)}; }\nfn edgeAt(p: vec2f) -> vec2f { ${b ? `if (${SEAM}) { return ${inSquare(b)}; } ` : ''}return ${inSquare(a!)}; }`; }
  const at = (h: Half, map: string): string => `textureSampleLevel(${map}, ${map}Sampler, (p - ${v2(h.minX + h.dx, h.minZ + h.dz)}) / ${v2(h.sizeX, h.sizeZ)}, 0.0).xy`, [a, b] = HALVES;
  return `var edges: texture_2d<f32>;\nvar edgesSampler: sampler;\n${b ? 'var edges1: texture_2d<f32>;\nvar edges1Sampler: sampler;\n' : ''}fn valleyHere(p: vec2f) -> bool { return ${b ? SEAM : String(a!.valley)}; }
fn edgeAt(p: vec2f) -> vec2f { ${b ? `if (${SEAM}) { return ${at(b, 'edges1')}; } ` : ''}return ${at(a!, 'edges')}; }`;
}
