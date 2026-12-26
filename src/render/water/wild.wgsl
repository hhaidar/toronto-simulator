//VERTEX
#include "frame"
#include "common"
/*SIZES*/
// The plants of the Don Valley from some way off: one card each, as wood.wgsl does it for the harbour, but with crowns that reach the ground, finer leaves and tufts of grass.
attribute aCorner: vec3f;                  // corner, number of the card in the batch
var<storage, read> trees: array<vec4f>;    // x, z, height and ground, kind + random
var<storage, read> batches: array<vec2u>;  // first plant, how many
uniform reach: f32;                        // distance at which the detailed ones take over: trees
uniform reachLow: f32;                     // bushes and grass
varying vQ: vec2f;
varying @interpolate(flat, either) vTree: u32;
varying @interpolate(flat, either) vPixel: vec2f; // metres per pixel, share of this card in the blend with its neighbours in distance
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let batch = batches[input.instanceIndex]; let i = u32(input.aCorner.z); o.vQ = vec2f(0.0); o.vTree = 0u; o.vPixel = vec2f(1.0); o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  if (i >= batch.y) { return o; }
  let id = batch.x + i; let t = tree(trees[id]); let ground = treeFoot(trees[id]); let kind = u32(t.w); let k = KIND[kind]; let c = vec3f(t.x, ground + t.z * k.z, t.y); let to = frame.camPos.xyz - c; let d = length(to); let flat_ = length(to.xz);
  let near = select(uniform.reach, uniform.reachLow, isLow(kind)); let end = lastSeen(kind, t.z); let share = smoothstep(near * CHANGE.x, near * CHANGE.y, flat_) * smoothstep(end, end * 0.8, flat_); if (share <= 0.0) { return o; }
  let v = to / d; let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right); let pixel = d * 2.0 * frame.camFwd.w * frame.res.w;
  let half_ = vec2f(k.x * 1.30, max(k.y * 1.24, k.z)) * t.z + pixel; let q = input.aCorner.xy * half_;
  o.position = frame.viewProj * onLand(c + right * q.x + up * q.y); o.vQ = q; o.vTree = id; o.vPixel = vec2f(pixel, share); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
/*SIZES*/
var<storage, read> trees: array<vec4f>;
var<storage, read> masses: array<vec4f>;   // middle and radius of the leaf masses of every crown, as a share of the plant's height
varying vQ: vec2f;
varying @interpolate(flat, either) vTree: u32;
varying @interpolate(flat, either) vPixel: vec2f;
/** Four noises fixed to a place in space, for a surface seen from the direction whose squares are `w`: no streaks, whichever way one looks. */
fn leaves(p: vec3f, scale: f32, fp: f32, w: vec3f) -> vec4f {
  let l = log2(max(fp * scale * 190.0, 1.0)); let q = p * scale; var s = textureSampleLevel(leafNoise, leafNoiseSampler, q.xy, l) * w.z + textureSampleLevel(leafNoise, leafNoiseSampler, q.zy + 0.37, l) * w.x;
  if (w.y > 0.1) { s += textureSampleLevel(leafNoise, leafNoiseSampler, q.xz + 0.71, l) * w.y; } else { s /= 1.0 - w.y; } return clamp((s - 0.5) * 1.45 + 0.5, vec4f(0.0), vec4f(1.0));
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let fp = input.vPixel.x; let dither = noise1(vec2u(input.position.xy), frame.count.x, input.vTree & 255u); if (dither > input.vPixel.y) { discard; }
  let t = tree(trees[input.vTree]); let ground = treeFoot(trees[input.vTree]); let kind = u32(t.w); let k = KIND[kind]; let rnd = fract(t.w); let season = u32(frame.misc.z + 0.5); let hue = plantHue(trees[input.vTree].xy, rnd);
  let c = vec3f(t.x, ground + t.z * k.z, t.y); let v = normalize(frame.camPos.xyz - c); let right = normalize(vec3f(v.z, 0.0, -v.x) + vec3f(1e-5, 0.0, 0.0)); let up = cross(v, right); let p = right * input.vQ.x + up * input.vQ.y;
  let foot = -k.z * t.z; let y = p.y; let L = frame.keyDir.xyz; var s = Surf(vec3f(0.0), 0.85, v, 0.0, vec3f(0.0), CLS_LEAF, 1.0, 1.0);
  if (kind == 7u) { // a tuft
    let b = blades(vec2f(input.vQ.x / (k.x * t.z), (y - foot) / t.z), hue * 61.0, fp / (k.x * t.z)); if (fract(dither / max(input.vPixel.y, 1e-3) * 7.13) > b.x) { discard; }
    s.albedo = grassColour(rnd, hue, sat((y - foot) / t.z), season) * b.y; s.n = normalize(vec3f(0.0, 1.0, 0.0) + v * 0.6); s.ao = 0.4 + 0.6 * sat((y - foot) / t.z); gKeep = 0.4; let w = c + p; s = applyWeather(s, w, s.n, 1.0, fp); return writeSurf(s, s.n, velocityOf(w, w));
  }
  let turn = rnd * 97.0 + hue * 31.0; let cs = vec2f(cos(turn), sin(turn)); let shape = (kind * SHAPES + u32(hue * 61.0) % SHAPES) * MASSES; let bare = season == 3u && kind != 2u; let coarse = smoothstep(0.35, 1.6, fp); let small = isLow(kind);
  var ww = v * v; ww = ww * ww; ww /= ww.x + ww.y + ww.z; let clump = select(0.15, 0.42, small) * (0.85 + 0.3 * hue);
  // the nearest leaf mass along the line of sight; ragged at the rim, and the masses grow into each other
  var best = -1e9; var n = v; var at = vec3f(0.0); var rim = 0.0; var tone = vec4f(0.5);
  for (var i = 0u; i < MASSES; i++) {
    let m = masses[shape + i] * vec4f(1.0, 1.0, 1.0, 1.07) * t.z; let q = vec3f(m.x * cs.x - m.z * cs.y, m.y, m.x * cs.y + m.z * cs.x); let d = p - q; let b = dot(d, v); let e = d - b * v; let r2 = m.w * m.w; let s = r2 - dot(e, e); if (s <= 0.0) { continue; }
    let z = sqrt(s); let far = -b + z; if (far + 0.3 * m.w <= best) { continue; } let hp = p + v * far; let edge = s / r2; let g = leaves(hp + c, clump, fp, ww);
    let real = far + (g.y - 0.5) * 0.6 * m.w; if (real <= best || edge < 0.95 * g.x - 0.12) { continue; } best = real; at = hp; n = (e + v * z) / m.w; rim = edge; tone = g;
  }
  let stem = k.w * t.z * mix(1.5, 0.7, sat((y - foot) / (k.z * t.z))); let trunk = abs(input.vQ.x) < max(stem, fp * 0.35) && y > foot && y < 0.1 * t.z;
  if (bare) { // branches: rays that fan out from the foot and thin into a haze of twigs
    let o = vec2f(input.vQ.x, y - foot - select(0.16, 0.02, small || kind == 5u) * t.z); let a = atan2(o.x, o.y); let rad = length(o) / t.z; let w1 = grain(vec3f(a * 5.0 + turn, 0.0, rad * 2.2), 0.13, 0.0); let w2 = grain(vec3f(a * 15.0 + turn, 9.0, rad * 5.0), 0.13, 0.0);
    let limb = smoothstep(0.60 - 0.03 / (rad + 0.1), 0.74, max(w1, w2 * 0.97)); let lit = select(0.0, mix(0.14, 0.40, limb) + 0.4 * limb * (1.0 - coarse), best > -1e8 && rim > 0.03);
    if (!trunk && fract(dither / max(input.vPixel.y, 1e-3) * 7.13) > lit) { discard; } s.n = normalize(right * input.vQ.x + vec3f(0.0, 0.35 * t.z, 0.0) + v * 0.3 * t.z);
    s.albedo = wildColour(hue, kind, 3u) * mix(1.15, 0.7, limb); s.cls = CLS_STD; s.rough = 0.95; s.sun = 0.8; s.ao = 0.85;
  } else if (best > -1e8) {
    let w = at + c; let fine = leaves(w, clump * 4.3, fp, ww); s.n = normalize(n + (tone.yzw - 0.5) * 1.5 + (fine.xyz - 0.5) * 0.9);
    let high = at.y / (k.y * t.z); let tip = sat(0.55 * tone.x + 0.45 * tone.y); let lit = sat(1.6 * tip - 0.3);
    s.albedo = wildColour(hue, kind, season) * (0.5 + 0.75 * tone.x + 0.5 * (fine.x - 0.5) + 0.35 * (fine.w - 0.5)) * mix(vec3f(0.86, 0.90, 0.95), vec3f(1.16, 1.10, 0.92), lit);
    // a crown shades itself: the side away from the sun, its underside, and the gaps between the masses
    let toward = dot(at, L) / (max(k.x, k.y) * t.z); s.sun = smoothstep(-0.55, 0.45, toward + (tone.x - 0.5) * 0.9 + (fine.x - 0.5) * 0.3); s.ao = mix(0.26, 1.0, smoothstep(-1.05, 0.45, high)) * mix(0.42, 1.0, smoothstep(0.03, 0.55, rim)) * (0.45 + 0.85 * tone.x) * (0.8 + 0.4 * fine.z);
  } else if (trunk) { s.albedo = vec3f(0.085, 0.07, 0.056) * (0.8 + 0.4 * rnd); s.cls = CLS_STD; s.n = normalize(v + right * input.vQ.x / stem * 0.8); s.sun = 0.35; s.ao = 0.4; }
  else { discard; }
  gKeep = select(0.75, 0.25, bare); let w = c + p; s = applyWeather(s, w, s.n, 1.0, fp); return writeSurf(s, s.n, velocityOf(w, w));
}
