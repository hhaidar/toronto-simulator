//VERTEX
#include "frame"
attribute aCorner: vec3f;
var<storage, read> lights: array<vec4f>; // three per light, see Lights in works.ts
uniform clock: f32;
varying vQ: vec2f;
varying vW: vec3f;
varying @interpolate(flat, either) vC: vec3f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let i = input.instanceIndex * 3u; let a = lights[i]; let c = lights[i + 1u]; let b = lights[i + 2u]; o.vQ = input.aCorner.xy; o.vW = a.xyz; o.vC = vec3f(0.0); o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  var on = 1.0; if (b.x > 0.0) { let t = fract(uniform.clock / b.x + b.z); on = smoothstep(0.0, 0.04, t) * smoothstep(b.y, b.y - min(0.06, b.y * 0.3), t); } on *= max(frame.sunDir.w, c.w); if (on < 0.004 || a.w <= 0.0) { return o; }
  // never smaller than a pixel, and then as much dimmer as it is larger than it should be; the eye does not lose quite that much
  let to = frame.camPos.xyz - a.xyz; let d = length(to); let v = to / d; let px = d * 2.0 * frame.camFwd.w * frame.res.w; let r = max(a.w, 0.78 * px); let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right);
  o.vC = c.rgb * on * pow(a.w / r, 1.62); let w = a.xyz + (right * o.vQ.x + up * o.vQ.y) * r + v * min(r + 0.15, d * 0.5); o.vW = w; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
varying vQ: vec2f;
varying vW: vec3f;
varying @interpolate(flat, either) vC: vec3f;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  if (dot(input.vQ, input.vQ) > 1.0) { discard; } let n = normalize(frame.camPos.xyz - input.vW); return writeSurf(Surf(vec3f(0.0), 1.0, n, 0.0, input.vC, CLS_STD, 0.0, 0.0), n, velocityOf(input.vW, input.vW));
}
