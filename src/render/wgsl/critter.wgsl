//VERTEX
#include "frame"
// Animals: skinned with two joints per corner. All frames of all movements lie in one buffer; an animal blends two of them, and while it changes
// from one movement to the next two more. Wings that are not in use are shrunk to nothing, so that blending unfolds them.
struct Critter { pos: vec3f, size: f32, prev: vec3f, look: u32, q: vec4f, q0: vec4f, fr: vec4u, ft: vec4f, mix_: vec4f }
var<storage, read> critters: array<Critter>;
var<storage, read> critVis: array<u32>;
var<storage, read> bones: array<vec4f>;
uniform visBase: f32;
uniform boneBase: f32;
uniform joints: f32;
uniform fine: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aUv: vec2f;
attribute aJoint: vec4u;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vInst: u32;
struct Bone { a: vec4f, b: vec4f, c: vec4f }
fn rot(q: vec4f, v: vec3f) -> vec3f { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
fn at(f: u32, j: u32) -> Bone { let o = u32(uniform.boneBase) + (f * u32(uniform.joints) + j) * 3u; return Bone(bones[o], bones[o + 1u], bones[o + 2u]); }
fn blend(p: Bone, q: Bone, t: f32) -> Bone { return Bone(mix(p.a, q.a, t), mix(p.b, q.b, t), mix(p.c, q.c, t)); }
fn pose(j: u32, now: u32, t: f32, old: u32, s: f32, k: f32) -> Bone { let m = blend(at(now & 0xffffu, j), at(now >> 16u, j), t); if (k < 0.004) { return m; } return blend(m, blend(at(old & 0xffffu, j), at(old >> 16u, j), s), k); }
fn skin(j: vec4u, now: u32, t: f32, old: u32, s: f32, k: f32) -> Bone { let m = pose(j.x, now, t, old, s, k); if (j.z > 252u) { return m; } return blend(pose(j.y, now, t, old, s, k), m, f32(j.z) / 255.0); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let i = critVis[u32(uniform.visBase) + pcInstanceIndex]; let C = critters[i]; let p = vec4f(input.aPos, 1.0);
  let m = skin(input.aJoint, C.fr.x, C.ft.x, C.fr.y, C.ft.y, C.mix_.x); let l = vec3f(dot(m.a, p), dot(m.b, p), dot(m.c, p)); let n = vec3f(dot(m.a.xyz, input.aNrm.xyz), dot(m.b.xyz, input.aNrm.xyz), dot(m.c.xyz, input.aNrm.xyz));
  let w = C.pos + rot(C.q, l * C.size); o.vW = w; o.vP = w; o.vN = rot(C.q, n); o.vUv = input.aUv; o.vInst = i;
#if defined(SUNSHADOW0_PASS)
  o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.position = frame.viewProj * onLand(w);
  var l0 = l; if (uniform.fine > 0.5) { let b = skin(input.aJoint, C.fr.z, C.ft.z, C.fr.w, C.ft.w, C.mix_.y); l0 = vec3f(dot(b.a, p), dot(b.b, p), dot(b.c, p)); }
  o.vP = C.prev + rot(C.q0, l0 * C.size);
#endif
  return o;
}
//FRAGMENT
#include "frame"
#include "common"
struct Critter { pos: vec3f, size: f32, prev: vec3f, look: u32, q: vec4f, q0: vec4f, fr: vec4u, ft: vec4f, mix_: vec4f }
var<storage, read> critters: array<Critter>;
var coats: texture_2d_array<f32>;
var coatsSampler: sampler;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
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
  let look = critters[input.vInst].look; let t = textureSample(coats, coatsSampler, input.vUv, look & 63u); let w = input.vW; let toCam = frame.camPos.xyz - w;
  var n = normalize(input.vN); if (dot(n, toCam) < 0.0) { n = -n; } let n0 = n; let far = length(toCam); let fur = t.a > 0.6;
  // fur and feathers are not smooth: their light and dark strokes stand for high and low
  let h = sqrt(lum(t.rgb)); let px = dpdx(w); let py = dpdy(w); let hx = dpdx(h); let hy = dpdy(h);
  if (fur && far < 9.0) { let r1 = cross(py, n); let r2 = cross(n, px); let det = dot(px, r1); let g = sign(det) * (hx * r1 + hy * r2) / max(abs(det), 1e-12) * 0.0035 * (1.0 - smoothstep(5.0, 9.0, far)); n = normalize(n - g * min(1.0, 0.8 / max(length(g), 1e-4))); }
  // no two of a kind are quite the same
  let warm = hash1(look, 3u) - 0.5; let c = t.rgb * (0.9 + 0.2 * hash1(look, 5u)) * (1.0 + vec3f(0.05, 0.0, -0.06) * warm);
  var s = Surf(min(c, vec3f(0.85)), t.a, n, 0.0, vec3f(0.0), select(CLS_STD, CLS_CLOTH, fur), 1.0, 0.72 + 0.28 * sat(n0.y * 0.6 + 0.65));
  gKeep = 0.2; s = applyWeather(s, w, n0, sat(0.4 + n0.y) * 0.7, far * 0.002);
  // the eyes of a raccoon throw back light that comes from where one stands (shine.ts); from afar they are smaller than a dot of the coat
  let back = critters[input.vInst].mix_.z; if (back > 0.0 && textureSampleLevel(coats, coatsSampler, input.vUv, look & 63u, 0.0).a < 0.15) { s.emissive = vec3f(0.86, 1.0, 0.44) * back * (0.25 + 0.75 * sat(dot(n0, toCam / far))); }
  return writeSurf(s, s.n, velocityOf(w, input.vP));
}
#endif
