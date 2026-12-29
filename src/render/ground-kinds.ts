/**
 * What lies where on the ground, for whoever only needs to know roughly how bright and how green it is there: light that bounces off the streets, and the street in a pane of glass. A number for every place says
 * what it is (K in world/ground.ts), and here is how much light each of these gives back. A picture in colours would say no more and takes four times the room.
 */
import * as pc from 'playcanvas';

/** Share of the light that comes back, red green blue; at the end 1 for water. In the order of K. */
const WALK = [0.33, 0.32, 0.3, 0], CONCRETE = [0.3, 0.29, 0.27, 0], WATER = [0.031, 0.055, 0.059, 1], TONES = [
  /* road */ [0.092, 0.092, 0.09, 0], WALK, /* square */ [0.29, 0.285, 0.275, 0], /* grass */ [0.08, 0.11, 0.035, 0], /* yard */ [0.1, 0.1, 0.1, 0], /* boards */ [0.25, 0.2, 0.15, 0], WALK, CONCRETE, /* ballast */ [0.17, 0.16, 0.15, 0], WATER, WATER,
  /* nothing known */ CONCRETE, CONCRETE, /* rails */ [0.17, 0.16, 0.15, 0], CONCRETE, /* gravel and sand */ [0.29, 0.26, 0.21, 0], CONCRETE, CONCRETE, CONCRETE, CONCRETE, CONCRETE,
];
export const KINDS_FORMAT = pc.PIXELFORMAT_R8U;
/** Expects "world" before it. */
export const GROUND_KINDS_WGSL = `
var groundKinds: texture_2d<u32>;
const GROUND_TONES = array<vec4f, ${TONES.length}>(${TONES.map((t) => `vec4f(${t.map((v) => v.toFixed(3)).join(', ')})`).join(', ')});
fn toneOf(at: vec2i) -> vec4f { let size = vec2i(textureDimensions(groundKinds)); let k = textureLoad(groundKinds, clamp(at, vec2i(0), size - 1), 0).r & 31u; return GROUND_TONES[min(k, ${TONES.length - 1}u)]; }
/** At a place in the maps that lie over the whole world. */
fn groundTone(uv: vec2f) -> vec4f { return toneOf(vec2i(floor(uv * vec2f(textureDimensions(groundKinds))))); }
/** The same without steps. */
fn groundSoft(uv: vec2f) -> vec4f { let q = uv * vec2f(textureDimensions(groundKinds)) - 0.5; let i = vec2i(floor(q)); let f = fract(q); return mix(mix(toneOf(i), toneOf(i + vec2i(1, 0)), f.x), mix(toneOf(i + vec2i(0, 1)), toneOf(i + 1), f.x), f.y); }
`;
