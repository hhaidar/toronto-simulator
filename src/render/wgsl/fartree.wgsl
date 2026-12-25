//VERTEX
// Trees beyond the reach of their models: a card each, with the picture of the side they are seen from (world/fartrees.ts).
#include "frame"
#include "common"
#include "some"
/*SIZES*/
attribute aCorner: vec2f;
struct Tree { foot: vec3f, yaw: f32, sx: f32, sy: f32, kind: u32, seed: f32 }
/** Half width and height of the picture, middle of its leaves on the leaf page; the crown: half its width, its lower end, its top, how much light a metre of it takes away. */
struct Kind { r: f32, h: f32, mean: vec2f, crown: vec4f }
var<storage, read> trees: array<Tree>;
var<storage, read> kinds: array<Kind>;
var<storage, read> treeVis: array<u32>;
varying vUv: vec2f;
varying vW: vec3f;
varying @interpolate(flat, either) vWhat: vec2u; // entry of the list, the two sides nearest to the view
varying @interpolate(flat, either) vHow: vec4f;  // towards the eye, share of the second side
varying @interpolate(flat, either) vPx: vec2f;   // metres per pixel, level of the picture
/** The card stands in front of the crown and not in its middle, where the shadow map would find it in the shade of its own leaves: so far on the way to the eye. */
fn before(d: f32, r: f32) -> f32 { return min(r / d, 0.3); }
/** How far the wind bends it at a height: the same as the model close by (blown() in uber.wgsl), at the same moment. */
fn bent(T: Tree, h: f32) -> vec3f {
  let t = frame.camPos.w; let ph = dot(T.foot.xz, WIND_WAY) * -0.06 + T.seed * 3.0; let gust = 0.55 + 0.45 * sin(t * 0.7 + ph) * sin(t * 0.31 + ph * 1.7 + 1.0);
  let bend = 0.00034 * frame.wx1.z * gust * h * h; return vec3f(cos(frame.wx1.w) * bend, -bend * bend * 0.4 / max(h, 1.0), sin(frame.wx1.w) * bend);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let raw = treeVis[input.instanceIndex]; let T = trees[raw & SLOT]; let K = kinds[T.kind]; let half_ = vec2f(K.r * T.sx, 0.5 * K.h * T.sy) / (1.0 - 2.0 * PAD);
  let c = T.foot + vec3f(0.0, 0.5 * K.h * T.sy, 0.0); let to = frame.camPos.xyz - c; let d = length(to); let v = to / d; let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right);
  let w0 = c + right * input.aCorner.x * half_.x + up * input.aCorner.y * half_.y; let near = before(d, K.crown.x * T.sx); let w = w0 + (frame.camPos.xyz - w0) * near; o.position = frame.viewProj * onLand(w + bent(T, max(w0.y - T.foot.y, 0.0)) * (1.0 - near)); o.vW = w; o.vUv = vec2f(0.5 + 0.5 * input.aCorner.x, 0.5 - 0.5 * input.aCorner.y);
  let q = fract((atan2(v.x, v.z) - T.yaw) / TAU) * f32(2u * SIDES); let a = u32(q) % (2u * SIDES); o.vWhat = vec2u(raw, a | (((a + 1u) % (2u * SIDES)) << 8u)); o.vHow = vec4f(v, smoothstep(0.36, 0.64, fract(q)));
  let px = d * 2.0 * frame.camFwd.w * frame.res.w; o.vPx = vec2f(px, clamp(log2(px * finer() * max(CELL.y / (2.0 * half_.y), CELL.x / (2.0 * half_.x))), 0.0, LEVELS - 1.0)); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "some"
/*SIZES*/
struct Tree { foot: vec3f, yaw: f32, sx: f32, sy: f32, kind: u32, seed: f32 }
/** Half width and height of the picture, middle of its leaves on the leaf page; the crown: half its width, its lower end, its top, how much light a metre of it takes away. */
struct Kind { r: f32, h: f32, mean: vec2f, crown: vec4f }
var<storage, read> trees: array<Tree>;
var<storage, read> kinds: array<Kind>;
var farTex: texture_2d_array<f32>;
var farTexSampler: sampler;
var leavesTex: texture_2d_array<f32>;
var leavesTexSampler: sampler;
uniform shade: vec4f; // how much light gets through a metre of leaves at least, how much always; the same for the light of the sky
uniform gaps: vec4f; // how fast a gap between the boughs gets dark, metres; how much of the sun and of the sky it takes; from how much open sun on (at most) light shines through the leaves
varying vUv: vec2f;
varying vW: vec3f;
varying @interpolate(flat, either) vWhat: vec2u;
varying @interpolate(flat, either) vHow: vec4f;
varying @interpolate(flat, either) vPx: vec2f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
fn before(d: f32, r: f32) -> f32 { return min(r / d, 0.3); }
/** Metres of crown between a point of it and the open, one way. Its shape is an ellipsoid. */
fn through(p: vec3f, l: vec3f, r: vec3f) -> f32 { let q = p / r; let m = l / r; let a = dot(m, m); let b = dot(q, m); let d = b * b - a * (dot(q, q) - 1.0); if (d <= 0.0) { return 0.0; } let s = sqrt(d); return max((s - b) / a, 0.0) - max((-s - b) / a, 0.0); }
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let px = vec2u(input.position.xy); if (missing(input.vWhat.x, input.position.xy)) { discard; }
  let T = trees[input.vWhat.x & SLOT]; let side = select(input.vWhat.y & 255u, input.vWhat.y >> 8u, noise1(px, frame.count.x, 57u) < input.vHow.w); let back = side >= SIDES; // from behind a tree has the same outline, left and right exchanged
  let cell = T.kind * SIDES + side % SIDES; let lod = input.vPx.y; let rim = 0.5 * exp2(lod) / CELL; let u = clamp(vec2f(select(input.vUv.x, 1.0 - input.vUv.x, back), input.vUv.y), rim, 1.0 - rim);
  // the directions come from the fine picture: averaged before the light they would all point at the eye, and crowns would get darker the farther they are; the mean of many frames does it right
  let at = (vec2f(f32(cell % COLS), f32(cell / COLS)) + u) / GRID; let c = textureSampleLevel(farTex, farTexSampler, at, 0, lod); if (c.a < noise1(px, frame.count.x, 21u)) { discard; }
  let fine = min(lod, 0.5); let m = textureSampleLevel(farTex, farTexSampler, at, 1, fine); let leaf = m.a; var q = m.rgb * 2.0 - 1.0;
  let wide = fine + 3.0; let edge = 0.5 * exp2(wide) / CELL; let around = textureSampleLevel(farTex, farTexSampler, (vec2f(f32(cell % COLS), f32(cell / COLS)) + clamp(u, edge, 1.0 - edge)) / GRID, 1, wide).b * 2.0 - 1.0; q.x = select(q.x, -q.x, back); let deep = q.z; q.z = sqrt(max(1.0 - dot(q.xy, q.xy), 0.04)); let v = input.vHow.xyz; let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right); let n = normalize(right * q.x + up * q.y + v * q.z);
  let K = kinds[T.kind]; // a crown shades itself: the side away from the sun, its underside, the gaps between the boughs
  let R = vec3f(K.crown.x * T.sx, 0.5 * (K.crown.z - K.crown.y) * T.sy, K.crown.x * T.sx); let eye = frame.camPos.xyz; let P = eye + (input.vW - eye) / (1.0 - before(distance(eye, T.foot + vec3f(0.0, 0.5 * K.h * T.sy, 0.0)), K.crown.x * T.sx)) + v * deep * K.r * T.sx - T.foot - vec3f(0.0, 0.5 * (K.crown.y + K.crown.z) * T.sy, 0.0);
  let gap = sat((around - deep) * K.r * T.sx / uniform.gaps.x) * min(K.crown.w, 1.0); // deeper than what is around it
  let autumn = frame.misc.z > 1.5 && frame.misc.z < 2.5; var alb = c.rgb; if (autumn && T.seed >= 0.93) { // one in fourteen is still green in autumn, as close by
    let g = textureSampleLevel(leavesTex, leavesTexSampler, K.mean, 0, 7.0); let a = textureSampleLevel(leavesTex, leavesTexSampler, K.mean, 1, 7.0); alb = mix(alb, g.rgb / max(g.a, 0.05) * lum(alb) / max(lum(a.rgb) / max(a.a, 0.05), 1e-3), leaf);
  }
  // yellow and red leaves swallow far less light than green ones: it comes through the whole crown, and a large one has no more leaves than a small one. The farther off, the more, as close by, where the shadow map ends
  let warm = select(0.0, smoothstep(0.8, 1.1, alb.r / max(alb.g, 1e-4)), autumn); let thick = K.crown.w * mix(1.0, 3.0 / R.x, warm);
  let open = smoothstep(0.0, 1.0, exp(-thick * uniform.shade.x * through(P, frame.keyDir.xyz, R))) * (1.0 - uniform.gaps.y * gap); let sun = mix(uniform.shade.y, 1.0, open); let sky = mix(uniform.shade.w, 1.0, exp(-thick * uniform.shade.z * through(P, vec3f(0.0, 1.0, 0.0), R))) * (1.0 - uniform.gaps.z * gap);
  alb *= mix(1.0, 0.78 + 0.44 * fract(T.seed * 7.31), leaf);
  // light shines through the leaves at the rim, not through those behind others
  var s = Surf(alb, mix(0.9, 0.68, leaf), n, 0.0, vec3f(0.0), select(CLS_STD, CLS_LEAF, leaf > 0.5 && open > uniform.gaps.w * (1.0 - warm * smoothstep(100.0, 180.0, distance(eye, T.foot))) * (0.3 + 0.7 * noise1(px, frame.count.x, 63u))), sun, sky);
  s = applyWeather(s, input.vW, n, sat(0.7 + n.y), input.vPx.x);
  var out = writeSurf(s, s.n, velocityOf(input.vW, input.vW)); out.color3.a = swaying(out.color3.a); return out;
}
