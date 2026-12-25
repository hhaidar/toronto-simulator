//VERTEX
#include "frame"
struct Bead { p: vec3f, c: u32 }
var<storage, read> beads: array<Bead>;
uniform first: f32;
uniform bulb: vec2f; // radius, brightness
attribute aPos: vec2f;
varying @interpolate(flat, either) vC: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vN: vec3f;
varying vW: vec3f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let b = beads[u32(uniform.first) + pcInstanceIndex]; var p = b.p; let seed = f32(b.c >> 24u) / 255.0;
  if (seed < 1.0) { // hangs in a tree: the same bend as in uber.wgsl
    let wind = frame.wx1.z; let dir = vec2f(cos(frame.wx1.w), sin(frame.wx1.w)); let t = frame.camPos.w; let ph = dot(p.xz, WIND_WAY) * -0.06 + seed * 3.0; let gust = 0.55 + 0.45 * sin(t * 0.7 + ph) * sin(t * 0.31 + ph * 1.7 + 1.0); let h = max(p.y - 0.13, 0.0); let bend = 0.00034 * wind * gust * h * h; p += vec3f(dir.x * bend, -bend * bend * 0.4 / max(h, 1.0), dir.y * bend);
  }
  let to = frame.camPos.xyz - p; let d = length(to); let v = to / max(d, 0.01); let right = normalize(cross(vec3f(0.0, 1.0, 0.0), v) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right);
  // never smaller than a pixel: what it gains in size it loses in brightness
  let r = uniform.bulb.x; let px = r * frame.res.y / (2.0 * frame.camFwd.w * max(d, 0.3)); let grow = max(1.0, 0.68 / px); let on = frame.sunDir.w > 0.04 && d < 230.0;
  let w = p + v * 0.02 + (right * input.aPos.x + up * input.aPos.y) * r * grow; let c = vec3f(f32(b.c & 255u), f32((b.c >> 8u) & 255u), f32((b.c >> 16u) & 255u)) / 255.0;
  o.position = select(vec4f(0.0, 0.0, -1.0, 1.0), frame.viewProj * onLand(w), on); o.vC = c * c * (uniform.bulb.y / (grow * grow)) * frame.sunDir.w * smoothstep(230.0, 150.0, d) * (0.75 + 0.5 * fract(p.x * 13.7 + p.y * 7.1)); o.vQ = input.aPos; o.vN = v; o.vW = w; return o;
}
//FRAGMENT
#include "frame"
#include "common"
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
const CLS_STD: u32 = 0u;
#include "gbuffer"
varying @interpolate(flat, either) vC: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vN: vec3f;
varying vW: vec3f;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  if (dot(input.vQ, input.vQ) > 1.0) { discard; }
  let l = lum(input.vC); if (l < 1.2 && l / 1.2 < noise1(vec2u(input.position.xy), frame.count.x, 35u)) { discard; } // too faint to cover what is behind it
  return writeSurf(Surf(vec3f(0.05), 0.5, input.vN, 0.0, input.vC * max(1.0, 1.2 / max(l, 1e-3)), CLS_STD, 1.0, 1.0), input.vN, velocityOf(input.vW, input.vW));
}
