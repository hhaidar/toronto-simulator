//VERTEX
// The map on the screen of the car somebody drives (drive/navigator.ts): one pane, given by its middle and the ways to its right and upper edge, now and in the last frame.
#include "frame"
#include "common"
uniform nowO: vec4f;
uniform nowU: vec4f;
uniform nowV: vec4f;
uniform wasO: vec4f;
uniform wasU: vec4f;
uniform wasV: vec4f;
attribute aPos: vec2f;
varying vW: vec3f;
varying vP: vec3f;
varying vQ: vec2f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let c = input.aPos; let w = uniform.nowO.xyz + uniform.nowU.xyz * c.x + uniform.nowV.xyz * c.y;
  o.vW = w; o.vP = uniform.wasO.xyz + uniform.wasU.xyz * c.x + uniform.wasV.xyz * c.y; o.vQ = vec2f(c.x, -c.y) * 0.5 + 0.5; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
uniform nowU: vec4f;
uniform nowV: vec4f;
/** x: how bright, y: corner radius over the height, z: width over height. */ uniform look: vec4f;
var plan: texture_2d<f32>;
var planSampler: sampler;
varying vW: vec3f;
varying vP: vec3f;
varying vQ: vec2f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let half = vec2f(uniform.look.z, 1.0) * 0.5; let e = abs((input.vQ - 0.5) * vec2f(uniform.look.z, 1.0)) - half + uniform.look.y; if (length(max(e, vec2f(0.0))) > uniform.look.y) { discard; }
  let c = textureSample(plan, planSampler, input.vQ).rgb; let n = normalize(cross(uniform.nowU.xyz, uniform.nowV.xyz));
  // like the screens of real cars: matt, and coated so that it throws back about one per cent; a street lamp must not hide the map
  return writeSurf(Surf(vec3f(0.011), 0.38, n, 1.0, c * c * uniform.look.x, CLS_STD, 1.0, 1.0), n, velocityOf(input.vW, input.vP));
}
