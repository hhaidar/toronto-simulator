/** The modelled rectangle for the shaders (`#include "world"`), written from the one place that knows it, src/shared/geo-ref.ts. */
import { WORLD, worldGrid } from '../shared/geo-ref.ts';

const v2 = (x: number, z: number) => `vec2f(${x.toFixed(1)}, ${z.toFixed(1)})`, cells = worldGrid(16);
export const WORLD_WGSL = `
const WORLD_MIN: vec2f = ${v2(WORLD.minX, WORLD.minZ)};
const WORLD_SIZE: vec2f = ${v2(WORLD.sizeX, WORLD.sizeZ)};
/** Place (x, z) in the maps that cover the whole world: heights, shadows, ground, lamps, distances to kerbs. */
fn worldUV(p: vec2f) -> vec2f { return (p - WORLD_MIN) / WORLD_SIZE; }
/** Number of the cell of 16 m for the lists of lamps and of centrelines, -1 outside the world. */
fn worldCell(p: vec2f) -> i32 { let c = vec2i(floor((p - WORLD_MIN) / 16.0)); if (any(c < vec2i(0)) || any(c >= vec2i(${cells.w}, ${cells.h}))) { return -1; } return c.y * ${cells.w} + c.x; }
/** Farther than so many metres inside the edges? */
fn inWorld(p: vec2f, rim: f32) -> bool { return all(abs(p - WORLD_MIN - WORLD_SIZE * 0.5) < WORLD_SIZE * 0.5 - rim); }
`;
