//VERTEX
#include "frame"
#include "common"
#include "shoreline"
/*SIZES*/
attribute aCorner: vec3f;                  // corner, number of the card in the batch
var<storage, read> trees: array<vec4f>;    // x, z, height, kind + random
var<storage, read> batches: array<vec2u>;  // first tree, how many
uniform reach: f32;                        // distance at which the detailed trees take over
varying vQ: vec2f;
varying @interpolate(flat, either) vTree: u32;
varying @interpolate(flat, either) vPixel: vec2f; // metres per pixel, share of this card in the blend with the detailed tree
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let batch = batches[input.instanceIndex]; let i = u32(input.aCorner.z); o.vQ = vec2f(0.0); o.vTree = 0u; o.vPixel = vec2f(1.0); o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  if (i >= batch.y) { return o; }
  let id = batch.x + i; let t = tree(trees[id]); let ground = treeFoot(trees[id]); let k = KIND[u32(t.w)]; let c = vec3f(t.x, ground + t.z * k.z, t.y); let to = frame.camPos.xyz - c; let d = length(to); let share = smoothstep(uniform.reach * 0.86, uniform.reach, length(to.xz)); if (share <= 0.0) { return o; }
  let v = to / d; let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right); let pixel = d * 2.0 * frame.camFwd.w * frame.res.w;
  let half_ = vec2f(k.x * 1.2, max(k.y * 1.16, k.z)) * t.z + pixel; let q = input.aCorner.xy * half_; // wide enough for the crown, tall enough for crown and trunk
  o.position = frame.viewProj * onLand(c + right * q.x + up * q.y); o.vQ = q; o.vTree = id; o.vPixel = vec2f(pixel, share); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
/*SIZES*/
var<storage, read> trees: array<vec4f>;
var<storage, read> masses: array<vec4f>;   // middle and radius of the leaf masses of every crown, as a share of the tree's height
varying vQ: vec2f;
varying @interpolate(flat, either) vTree: u32;
varying @interpolate(flat, either) vPixel: vec2f;

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let fp = input.vPixel.x; let dither = noise1(vec2u(input.position.xy), frame.count.x, input.vTree & 255u); if (dither > input.vPixel.y) { discard; }
  let t = tree(trees[input.vTree]); let ground = treeFoot(trees[input.vTree]); let kind = u32(t.w); let k = KIND[kind]; let rnd = fract(t.w); let season = u32(frame.misc.z + 0.5);
  let c = vec3f(t.x, ground + t.z * k.z, t.y); let v = normalize(frame.camPos.xyz - c); let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right); let p = right * input.vQ.x + up * input.vQ.y;
  let turn = rnd * 97.0; let cs = vec2f(cos(turn), sin(turn)); let shape = (kind * SHAPES + u32(rnd * 61.0) % SHAPES) * MASSES; let bare = season == 3u && kind != 2u; let coarse = smoothstep(0.35, 1.6, fp);
  // the nearest leaf mass along the line of sight; ragged at the rim
  var best = -1e9; var n = v; var at = vec3f(0.0); var rim = 0.0;
  for (var i = 0u; i < MASSES; i++) {
    let m = masses[shape + i] * t.z; let q = vec3f(m.x * cs.x - m.z * cs.y, m.y, m.x * cs.y + m.z * cs.x); let d = p - q; let b = dot(d, v); let e = d - b * v; let r2 = m.w * m.w; let s = r2 - dot(e, e); if (s <= 0.0) { continue; }
    let z = sqrt(s); let far = -b + z; if (far <= best) { continue; } let hp = p + v * far; let edge = s / r2;
    if (edge < 0.85 * grain(hp + c, 0.13, fp) - 0.06) { continue; } best = far; at = hp; n = (e + v * z) / m.w; rim = edge;
  }
  let foot = -k.z * t.z; let y = p.y; let stem = k.w * t.z * mix(1.5, 0.7, sat((y - foot) / (k.z * t.z))); let trunk = abs(input.vQ.x) < max(stem, fp * 0.35) && y > foot && y < 0.1 * t.z;
  var s = Surf(vec3f(0.0), 0.85, n, 0.0, vec3f(0.0), CLS_LEAF, 1.0, 1.0); let L = frame.keyDir.xyz;
  if (bare) { // branches: rays that fan out from the trunk and thin into a haze of twigs
    let o = vec2f(input.vQ.x, y - foot - 0.16 * t.z); let a = atan2(o.x, o.y); let rad = length(o) / t.z; let w1 = grain(vec3f(a * 5.0 + turn, 0.0, rad * 2.2), 0.13, 0.0); let w2 = grain(vec3f(a * 15.0 + turn, 9.0, rad * 5.0), 0.13, 0.0);
    let limb = smoothstep(0.60 - 0.03 / (rad + 0.1), 0.74, max(w1, w2 * 0.97)); let lit = select(0.0, mix(0.14, 0.40, limb) + 0.4 * limb * (1.0 - coarse), best > -1e8 && rim > 0.03);
    if (!trunk && fract(dither / max(input.vPixel.y, 1e-3) * 7.13) > lit) { discard; } s.n = normalize(right * input.vQ.x + vec3f(0.0, 0.35 * t.z, 0.0) + v * 0.3 * t.z);
    s.albedo = leafColour(rnd, 0.0, 3u) * mix(1.15, 0.7, limb); s.cls = CLS_STD; s.rough = 0.95; s.sun = 0.8; s.ao = 0.85;
  } else if (best > -1e8) {
    let w = at + c; let tone = grain(w, 0.21, fp); let g = vec3f(grain(w + vec3f(0.6, 0.0, 0.0), 0.1, fp), grain(w + vec3f(0.0, 0.8, 0.0), 0.1, fp), grain(w + vec3f(0.0, 0.0, 0.6), 0.1, fp)) - 0.5; s.n = normalize(n + g * 1.3 * (1.0 - 0.6 * coarse));
    let high = at.y / (k.y * t.z); s.albedo = leafColour(rnd, f32(kind), season) * (0.55 + 0.9 * tone) * (0.86 + 0.28 * fract(rnd * 17.0));
    // a crown shades itself: the side away from the sun, its underside, and the gaps between the masses
    let toward = dot(at, L) / (max(k.x, k.y) * t.z); s.sun = smoothstep(-0.62, 0.42, toward + (tone - 0.5) * 0.7); s.ao = mix(0.34, 1.0, smoothstep(-1.0, 0.5, high)) * mix(0.55, 1.0, smoothstep(0.05, 0.6, rim)) * (0.62 + 0.6 * tone);
  } else if (trunk) { s.albedo = vec3f(0.085, 0.07, 0.056) * (0.8 + 0.4 * rnd); s.cls = CLS_STD; s.n = normalize(v + right * input.vQ.x / stem * 0.8); s.sun = 0.45; s.ao = 0.5; }
  else { discard; }
  gKeep = select(0.75, 0.25, bare); let w = c + p; s = applyWeather(s, w, s.n, 1.0, fp); return writeSurf(s, s.n, velocityOf(w, w));
}
