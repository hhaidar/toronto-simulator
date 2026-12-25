//VERTEX
#include "frame"
#include "common"
// Butterflies. Each has a flower it comes back to; the rest is sines that never repeat.
struct Home { pos: vec3f, seed: f32, sort: f32, yaw: f32, a: f32, b: f32 }
var<storage, read> homes: array<Home>;
attribute aPos: vec4f;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vQ: vec4f;
varying @interpolate(flat, either) vSort: vec2f;
fn roam(s: f32, t: f32) -> vec3f { return vec3f(sin(t * 0.83 + s) * 1.0 + sin(t * 1.9 + s * 2.1) * 0.4 + sin(t * 4.7 + s * 1.3) * 0.09, 0.5 + 0.32 * sin(t * 1.31 + s * 1.7) + 0.11 * sin(t * 5.3 + s) + 0.04 * sin(t * 11.0 + s * 3.0), cos(t * 0.71 + s * 1.9) * 1.0 + sin(t * 2.3 + s * 0.7) * 0.4 + cos(t * 5.1 + s) * 0.09); }
/** 1 while it sits on its flower. */
fn rest(s: f32, t: f32) -> f32 { let c = fract(t * 0.047 + s * 0.731); return smoothstep(0.55, 0.61, c) * (1.0 - smoothstep(0.95, 1.0, c)); }
fn corner(H: Home, a: vec4f, t: f32) -> vec3f {
  let s = H.seed * 0.1; let r = rest(s, t); let R = select(select(0.055, 0.027, H.sort > 0.5), 0.058, H.sort > 1.5); let here = roam(s, t); let go = roam(s, t + 0.06) - here; let ground = normalize(mix(vec2f(go.x, go.z), vec2f(sin(H.yaw + t * 0.05), cos(H.yaw + t * 0.05)) * 0.02, r) + vec2f(1e-5)); // which way it looks
  let beat = select(0.25 + 1.0 * sin(t * 52.0 + s), 0.3, fract(t * 0.21 + s) > 0.86); let still = 1.38 - 1.25 * smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(t * 1.4 + s * 3.0)); let lift = mix(beat, still, r); let part = a.z; var q = vec3f(0.0);
  if (part < 2.5) { let k = abs(a.x); let g = lift * select(1.0, 0.86, part > 1.5); q = vec3f(sign(a.x) * cos(g) * k, sin(g) * k + 0.02, a.y); } else if (part < 3.5) { q = vec3f(a.x, 0.0, a.y); } else { q = vec3f(0.0, a.x, a.y); }
  let up = 0.35 * (1.0 - r); q = vec3f(q.x, q.y * cos(up) + q.z * sin(up), q.z * cos(up) - q.y * sin(up)) * R; let side = vec2f(ground.y, -ground.x); return H.pos + here * (1.0 - r) + vec3f(side.x * q.x + ground.x * q.z, q.y + 0.008, side.y * q.x + ground.y * q.z);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let H = homes[pcInstanceIndex]; let t = frame.camPos.w; let a = input.aPos; let w = corner(H, a, t); o.vW = w; o.vP = corner(H, a, t - frame.prevCamPos.w); let e = 0.12; let dx = corner(H, a + vec4f(e * select(-1.0, 1.0, a.x >= 0.0), 0.0, 0.0, 0.0), t) - w; let dy = corner(H, a + vec4f(0.0, e, 0.0, 0.0), t) - w; o.vN = normalize(cross(dy, dx) + vec3f(0.0, 1e-9, 0.0)); o.vQ = a; o.vSort = vec2f(H.sort, H.seed); o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vQ: vec4f;
varying @interpolate(flat, either) vSort: vec2f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let q = input.vQ; let sort = input.vSort.x; let x = abs(q.x); let rim = q.w; var n = normalize(input.vN); if (dot(n, frame.camPos.xyz - input.vW) < 0.0) { n = -n; } var c = vec3f(0.012, 0.01, 0.009);
  if (q.z < 2.5) {
    let root = q.xy - vec2f(0.0, select(0.1, -0.05, q.z > 1.5)); let vein = smoothstep(0.1, 0.04, abs(fract(atan2(root.y, x) * 3.1 + 0.3) - 0.5)) * smoothstep(0.2, 0.45, x);
    if (sort < 0.5) { let edge = max(smoothstep(0.66, 0.74, rim), vein * 0.9); let dots = smoothstep(0.78, 0.8, rim) * step(0.6, vnoise(q.xy * vec2f(17.0, 23.0))); c = mix(mix(vec3f(0.74, 0.235, 0.022), vec3f(0.013, 0.01, 0.008), edge), vec3f(0.7), dots); }
    else if (sort < 1.5) { let tip = smoothstep(0.62, 0.8, x * 0.6 + q.y * 0.75) * step(q.z, 1.5); let spot = smoothstep(0.07, 0.05, length(vec2f(x - 0.6, q.y - 0.4))); c = mix(vec3f(0.74, 0.74, 0.63), vec3f(0.06, 0.06, 0.055), max(tip * 0.9, spot)); }
    else { let bar = smoothstep(0.24, 0.16, abs(fract(x * 3.3 - q.y * 0.5) - 0.5)) * step(q.z, 1.5); let edge = smoothstep(0.68, 0.76, rim); c = mix(vec3f(0.76, 0.52, 0.055), vec3f(0.013, 0.012, 0.012), max(bar, edge)); }
  }
  return writeSurf(Surf(c, 0.75, n, 0.0, vec3f(0.0), CLS_LEAF, 1.0, 1.0), n, velocityOf(input.vW, input.vP));
}
