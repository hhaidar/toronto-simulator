//VERTEX
#include "frame"
#include "common"
// All flags of the city. The mesh is only a net over the cloth; where each knot of it is, the wind says: in a calm the flag hangs down along its pole in
// folds, the more it blows the further it stands out, and waves run through it from the pole outwards.
struct Flag { foot: vec3f, h: f32, up: vec3f, kind: f32, seed: f32, long: f32, sock: f32, b: f32 } // long = length by height, sock = 1: not a cloth but a sleeve
var<storage, read> flags: array<Flag>;
var<storage, read> flagVis: array<u32>;
uniform visBase: f32;
attribute aPos: vec2f; // share of the length away from the pole, share of the height
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying vFold: f32;
varying @interpolate(flat, either) vFlag: u32;

/** What the wind does to one flag at one moment. `way`: where the cloth goes from the pole, `down`: how much of that is falling, `out`, `side`: level, with the wind and across. */
struct Air { way: vec3f, down: f32, out: vec3f, limp: f32, side: vec3f, flap: f32, t: f32, run: f32 }
fn airAt(F: Flag, t: f32, gone: f32, wind: f32, turn: f32) -> Air {
  let ph = dot(F.foot.xz, WIND_WAY) * -0.05 + F.seed * 2.0; let gust = 0.5 + 0.5 * sin(t * 0.53 + ph) * sin(t * 0.29 + ph * 1.7 + 1.0);
  let v = wind * (0.65 + 0.7 * gust) * (1.0 + 0.1 * log2(max(F.foot.y, 8.0) / 8.0)); // it blows harder further up
  let a = turn + 0.2 * sin(t * 0.41 + F.seed * 17.0) + 0.09 * sin(t * 1.07 + F.seed * 31.0); let out = vec3f(cos(a), 0.0, sin(a));
  let hang = 14.0 * (1.0 + 0.8 * frame.wx0.z) / max(v * v, 0.04); let c = 1.0 / sqrt(1.0 + hang * hang); // its weight, more when it is wet, against the push of the air
  return Air(out * c - vec3f(0.0, hang * c, 0.0), hang * c, out, smoothstep(0.75, 0.97, hang * c), vec3f(-out.z, 0.0, out.x), sat((v - 1.2) / 6.0), t, gone * round(1696.0 / F.h) / 800.0); // (whole numbers of waves until `gone` begins anew)
}
fn cloth(F: Flag, A: Air, u: f32, v: f32) -> vec3f {
  let long = F.h * F.long; let s = F.seed * 40.0;
  if (F.sock > 0.5) { // a ring that turns with the wind holds its mouth open; behind it the sleeve narrows, hangs down in a calm and goes flat
    let k = smoothstep(0.0, 0.3, u); let axis = normalize(mix(A.out, A.way, k)); let lift = cross(A.side, axis); let r = F.h * mix(0.5, 0.29, u); let a = v * 2.0 * PI; let sway = A.side * (0.05 * long * u * A.flap * sin(6.0 * u - A.run + s));
    return F.foot + F.up * (F.h * 0.5) + mix(A.out, A.way, 0.5 + 0.5 * k) * (u * long) + sway + A.side * (cos(a) * r) + lift * (sin(a) * r * (1.0 - 0.75 * A.limp * k));
  } let drawn = 1.0 - 0.76 * A.down * A.down * u; // hanging cloth gathers under its upper corner
  var p = F.foot + F.up * (F.h * (1.0 - (1.0 - v) * drawn)) + A.out * 0.06 + A.way * (u * long * (1.0 - 0.1 * A.flap * u));
  let fold = A.limp * smoothstep(0.0, 0.4, u) * F.h; p += (A.out * 0.1 * (1.0 + sin(v * 5.0 + s) + 0.4 * sin(A.t * 0.9 + s) * u) + A.side * 0.11 * sin(v * 10.1 + s * 1.7 + 1.3 * sin(u * 3.0 + s) + 0.3 * sin(A.t * 0.7 + s))) * fold;
  let wave = long * 0.08 * pow(A.flap, 0.8) * pow(u, 0.85); let x = 8.48 * u - A.run + v * 0.9 + s;
  return p + A.side * (wave * (sin(x) + 0.32 * sin(2.0 * x - v * 3.0 + s))) + vec3f(0.0, wave * 0.3 * sin(x + 1.3), 0.0);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let i = flagVis[u32(uniform.visBase) + pcInstanceIndex]; let F = flags[i]; let A = airAt(F, frame.camPos.w, frame.blow.x, frame.wx1.z, frame.wx1.w); let q = input.aPos;
  let w = cloth(F, A, q.x, q.y); o.vW = w; o.vUv = q; o.vFlag = i; o.vFold = A.limp * smoothstep(0.0, 0.4, q.x);
#if defined(SUNSHADOW0_PASS)
  o.vP = w; o.vN = A.side; o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.vP = w; o.vN = A.side; o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.vP = cloth(F, airAt(F, frame.camPos.w - frame.prevCamPos.w, frame.blow.y, frame.blow.z, frame.blow.w), q.x, q.y);
  let e = vec2f(select(0.03, -0.03, q.x > 0.5), select(0.06, -0.06, q.y > 0.5)); o.vN = cross(cloth(F, A, q.x + e.x, q.y) - w, cloth(F, A, q.x, q.y + e.y) - w) * sign(e.x * e.y) + vec3f(0.0, 1e-9, 0.0);
  o.position = frame.viewProj * onLand(w);
#endif
  return o;
}
//FRAGMENT
#include "frame"
#include "common"
struct Flag { foot: vec3f, h: f32, up: vec3f, kind: f32, seed: f32, long: f32, sock: f32, b: f32 } // long = length by height, sock = 1: not a cloth but a sleeve
var<storage, read> flags: array<Flag>;
uniform reach: f32;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying vFold: f32;
varying @interpolate(flat, either) vFlag: u32;
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput { var o: FragmentOutput; o.color = vec4f(0.0); return o; }
#else
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
var flagsTex: texture_2d_array<f32>;
var flagsTexSampler: sampler;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let uv = input.vUv; let F = flags[input.vFlag]; let dx = dpdx(uv) * finer(); let dy = dpdy(uv) * finer(); let toCam = frame.camPos.xyz - w; let d = length(toCam);
  let there = 1.0 - smoothstep(uniform.reach * 0.86, uniform.reach, d); if (there < 1.0 && noise1(vec2u(input.position.xy), frame.count.x, 31u) >= there) { discard; }
  var n = normalize(input.vN); if (dot(n, toCam) < 0.0) { n = -n; }
  var c = textureSampleGrad(flagsTex, flagsTexSampler, vec2f(uv.x, 1.0 - uv.y), u32(F.kind + 0.5), vec2f(dx.x, -dx.y), vec2f(dy.x, -dy.y)).rgb * 0.84;
  let fp = max(length(dx * vec2f(F.long, 1.0)), length(dy * vec2f(F.long, 1.0))) * F.h; let near = 1.0 - smoothstep(0.004, 0.02, fp); // white tape at the pole, a seam round the rest
  c = mix(c, vec3f(0.7, 0.69, 0.66), near * step(uv.x * F.long * F.h, 0.03)); let rim = min(min(uv.y, 1.0 - uv.y), (1.0 - uv.x) * F.long) * F.h; c *= 1.0 - 0.16 * near * smoothstep(0.022, 0.017, rim);
  c = mix(c, vec3f(dot(c, vec3f(0.2126, 0.7152, 0.0722)) * 0.85 + 0.05), 0.03 + 0.1 * F.seed); let wet = frame.wx0.z; c *= mix(1.0, 0.62, wet); // bleached by the sun, dark in the rain
  return writeSurf(Surf(c, mix(0.78, 0.6, wet), n, 0.0, vec3f(0.0), CLS_LEAF, 1.0, 1.0 - 0.3 * input.vFold), n, velocityOf(w, input.vP));
}
#endif
