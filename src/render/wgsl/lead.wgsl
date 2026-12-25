//VERTEX
#include "frame"
// Dog leads: a thin cord between a hand and a collar that hangs through when there is slack, and bows out around the body it would cut through.
struct Lead { a: vec4f, b: vec4f, a0: vec4f, b0: vec4f, bow: vec4f }
var<storage, read> leads: array<Lead>;
attribute aPos: vec3f;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying @interpolate(flat, either) vInst: u32;
fn cord(a: vec3f, b: vec3f, sag: f32, bow: vec2f, u: f32) -> vec3f { return mix(a, b, u) + vec3f(bow.x, -sag, bow.y) * 4.0 * u * (1.0 - u); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let L = leads[pcInstanceIndex]; let u = input.aPos.z; let c = cord(L.a.xyz, L.b.xyz, L.a.w, L.bow.xy, u); let d = normalize(cord(L.a.xyz, L.b.xyz, L.a.w, L.bow.xy, u + 0.02) - cord(L.a.xyz, L.b.xyz, L.a.w, L.bow.xy, u - 0.02) + vec3f(0.0, 1e-5, 0.0));
  let x = normalize(cross(d, vec3f(0.31, 0.12, 0.94))); let y = cross(d, x); let n = x * input.aPos.x + y * input.aPos.y;
  let r = max(0.0045, length(c - frame.camPos.xyz) * frame.camFwd.w * frame.res.w * 0.7); let w = c + n * r; o.vW = w; o.vN = n; o.vInst = pcInstanceIndex; o.vP = cord(L.a0.xyz, L.b0.xyz, L.a0.w, L.bow.zw, u) + n * r;
#if defined(SUNSHADOW0_PASS)
  o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.position = frame.viewProj * onLand(w);
#endif
  return o;
}
//FRAGMENT
#include "frame"
#include "common"
struct Lead { a: vec4f, b: vec4f, a0: vec4f, b0: vec4f, bow: vec4f }
var<storage, read> leads: array<Lead>;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying @interpolate(flat, either) vInst: u32;
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput { var o: FragmentOutput; o.color = vec4f(0.0); return o; }
#else
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let mark = leads[input.vInst].b.w; let k = fract(mark); if (mark >= 1.0 && noise1(vec2u(input.position.xy), frame.count.x, 31u) >= 1.0 - floor(mark) / 255.0) { discard; } var c = vec3f(0.02); if (k > 0.78) { c = vec3f(0.24, 0.02, 0.02); } else if (k > 0.6) { c = vec3f(0.02, 0.05, 0.16); } else if (k > 0.48) { c = vec3f(0.16, 0.09, 0.045); }
  var s = Surf(c, 0.7, normalize(input.vN), 0.0, vec3f(0.0), CLS_CLOTH, 1.0, 1.0); gKeep = 0.0; s = applyWeather(s, input.vW, s.n, 0.6, 0.01); return writeSurf(s, s.n, velocityOf(input.vW, input.vP));
}
#endif
