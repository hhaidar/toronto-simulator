//VERTEX
// Leaves on their way down (world/leaffall.ts).
#include "frame"
#include "common"
/** Where it is and half its size; where it was, 1 with lobes; its way, its tilt along the rib and across, a seed; middle of its tree's leaves on the leaf page. */
struct Leaf { at: vec4f, was: vec4f, turn: vec4f, cut: vec4f }
var<storage, read> fallen: array<Leaf>;
var leavesTex: texture_2d_array<f32>;
var leavesTexSampler: sampler;
attribute aPos: vec2f;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vC: vec4f;
varying @interpolate(flat, either) vS: vec2f; // seed, metres of half a leaf over metres of a pixel
fn posed(q: vec3f, turn: vec4f) -> vec3f { // rolls about its rib, tips along it, turns
  let r = vec2f(sin(turn.z), cos(turn.z)); let a = vec3f(q.x, q.y * r.y - q.z * r.x, q.y * r.x + q.z * r.y); let p = vec2f(sin(turn.y), cos(turn.y)); let b = vec3f(a.x * p.y - a.y * p.x, a.x * p.x + a.y * p.y, a.z); let y = vec2f(sin(turn.x), cos(turn.x)); return vec3f(b.x * y.y - b.z * y.x, b.y, b.x * y.x + b.z * y.y);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let L = fallen[input.instanceIndex]; let s = L.at.w * 1.3; let fold = 0.28 + 0.4 * fract(L.turn.w * 9.1); let c = input.aPos;
  let d = posed(vec3f(c.y * s, abs(c.x) * s * fold, c.x * s), L.turn); let w = L.at.xyz + d; o.vW = w; o.vP = L.was.xyz + d; o.vN = posed(normalize(vec3f(0.0, 1.0, -c.x * fold)), L.turn); o.vQ = vec2f(c.y, c.x) * 1.3;
  // the colour its tree has at the moment, a little of its own, and browner than those that are still up there
  let page = textureSampleLevel(leavesTex, leavesTexSampler, L.cut.xy, 1, 6.0); let k = fract(L.turn.w * 5.7); let c0 = page.rgb / max(page.a, 0.05); o.vC = vec4f(mix(c0, vec3f(0.16, 0.085, 0.036), 0.12 + 0.5 * k * k) * (0.8 + 0.4 * fract(L.turn.w * 3.3)), L.was.w);
  let px = distance(frame.camPos.xyz, w) * 2.0 * frame.camFwd.w * frame.res.w; o.vS = vec2f(L.turn.w, L.at.w / px); o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vC: vec4f;
varying @interpolate(flat, either) vS: vec2f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  // the same leaves as those that lie on the ground already (fallen() in road.wgsl): five pointed lobes, or a plain oval
  let o = input.vQ; let R = length(o); let t = abs(atan2(o.y, o.x)); let lobe = abs(fract(t / 1.02 + 0.5) - 0.5) * 2.0; let maple = mix(1.0, 0.52, smoothstep(1.4, 2.6, t)) * (1.0 - 0.60 * pow(lobe, 0.75)) + 0.05 * step(0.5, fract(lobe * 2.5)); let oval = 0.50 * sqrt(max(1.0 - cos(t) * cos(t), 0.0)) + 0.95 * pow(abs(cos(t)), 6.0) + 0.14;
  let lobed = input.vC.w > 0.5; let edge = select(oval, maple, lobed); let stem = o.x < -0.2 && o.x > -1.15 && abs(o.y - 0.12 * o.x * o.x) < 0.04; let fine = input.vS.y > 3.0;
  if (fine && R > edge && !stem) { discard; } if (!fine && (R > 1.0 || noise1(vec2u(input.position.xy), frame.count.x, 33u) > 0.5 * smoothstep(0.0, 1.2, input.vS.y))) { discard; } // smaller than a few pixels only its share of them counts
  var n = normalize(input.vN); if (dot(n, frame.camPos.xyz - input.vW) < 0.0) { n = -n; }
  let vein = smoothstep(0.05, 0.0, abs(o.y)) + 0.6 * smoothstep(0.06, 0.0, abs(lobe) * R) * f32(lobed); let c = input.vC.rgb * (0.8 + 0.4 * vnoise(o * 3.0 + input.vS.x * 30.0)) * (1.0 + 0.3 * vein) * mix(1.0, 0.62, frame.wx0.z);
  var out = writeSurf(Surf(c, mix(0.72, 0.4, frame.wx0.z), n, 0.0, vec3f(0.0), CLS_LEAF, 1.0, 1.0), n, velocityOf(input.vW, input.vP)); out.color3.a = swaying(out.color3.a); return out;
}
