#include "frame"
#include "common"
var hdr: texture_2d<f32>;
var hdrSampler: sampler;
var bloom: texture_2d<f32>;
var bloomSampler: sampler;
var fx: texture_2d<f32>;
var fxSampler: sampler;
var<storage, read> expo: array<vec4f, 2>;
var localTex: texture_2d<f32>;
var localTexSampler: sampler;
uniform grade: vec4f; // sharpness, vignette, grain, saturation
var was: texture_2d<f32>;
var wasSampler: sampler;
uniform look: vec4f; // contrast, gain, local exposure, share of the picture from before the cut
uniform grid: vec2f; // pixels of the picture this draws into
uniform hold: f32; // how firmly the bright parts of the view (sky, clouds, sunlit walls) are held back, so that they keep their drawing
uniform azure: f32; // the film curve takes more colour out of a blue sky than out of anything else: how much of it comes back
uniform punch: f32; // how much closer to white sunlit stone, snow and clouds come (at most 0.3, then the curve is flat at its top); the contrast in agx() presses the bright end down as well
varying uv0: vec2f;
// AgX (Troy Sobotka), polynomial fit by Benjamin Wrensch, with a slightly punchier look
fn agxCurve(x: vec3f) -> vec3f { let x2 = x * x; let x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
fn agx(c0: vec3f) -> vec3f {
  let m = mat3x3f(vec3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051), vec3f(0.0784335999999992, 0.878468636469772, 0.0784336), vec3f(0.0792237451477643, 0.0791661274605434, 0.879142973793104));
  var c = m * c0; c = clamp(log2(max(c, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069)); c = (c + 12.47393) / 16.5; c = agxCurve(c);
  // contrast per channel makes strong colours stronger (red brick, lamp light); half of it goes by brightness alone
  c = max(c, vec3f(0.0)); c = mix(pow(c, vec3f(uniform.look.x)), c * pow(max(lum(c), 1e-4), uniform.look.x - 1.0), 0.5); c = mix(vec3f(lum(c)), c, uniform.grade.w);
  let i = mat3x3f(vec3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438), vec3f(-0.0980208811401368, 1.15190312990417, -0.0980434501171241), vec3f(-0.0990297440797205, -0.0989611768448433, 1.15107367264116));
  return sat3(i * c);
}
/** Red light stays red. The film turns every colour pale that is brighter than it can take, and makes it paler still where anything else falls on the lens: a brake lamp, however red, would be pink by day and white at night.
    So light that is next to nothing but red, and stronger than what the sun makes of red paint, gets its colour after the film: how much of it is such light, and the glowing red that it has then, a little hotter where it is strong. */
fn redLight(c: vec3f) -> f32 { return smoothstep(0.68, 0.88, 1.0 - max(c.g, c.b) / max(c.r, 1e-4)) * smoothstep(4.2, 6.5, c.r); }
fn glowing(r: f32) -> vec3f { let k = sat(log2(max(r, 1.0)) / 6.0); return vec3f(0.88 + 0.12 * sat(k * 2.5), 0.07 + 0.15 * k, 0.06 + 0.09 * k); }
// The upscaled picture may still be smaller than the screen: then its curves go through its pixels instead of straight lines (Catmull-Rom, five taps)
fn smooth_(uv: vec2f, size: vec2f) -> vec3f {
  let sp = uv * size; let t1 = floor(sp - 0.5) + 0.5; let f = sp - t1; let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2; let a = (t1 - 1.0) / size; let b = (t1 + 2.0) / size; let m = (t1 + w2 / w12) / size; let w = vec4f(w12.x * w0.y, w0.x * w12.y, w3.x * w12.y, w12.x * w3.y); let c = w12.x * w12.y;
  let r = textureSampleLevel(hdr, hdrSampler, vec2f(m.x, a.y), 0.0).rgb * w.x + textureSampleLevel(hdr, hdrSampler, vec2f(a.x, m.y), 0.0).rgb * w.y + textureSampleLevel(hdr, hdrSampler, m, 0.0).rgb * c + textureSampleLevel(hdr, hdrSampler, vec2f(b.x, m.y), 0.0).rgb * w.z + textureSampleLevel(hdr, hdrSampler, vec2f(m.x, b.y), 0.0).rgb * w.w;
  return max(r / (w.x + w.y + w.z + w.w + c), vec3f(0.0));
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var out: FragmentOutput; let size = vec2f(textureDimensions(hdr)); let p = vec2i(input.position.xy); let lim = vec2i(size) - 1;
  let uv = input.uv0; let same = all(size == uniform.grid);
  var c: vec3f; var n: vec3f; var s: vec3f; var e: vec3f; var w: vec3f;
  if (same) {
    c = textureLoad(hdr, p, 0).rgb; n = textureLoad(hdr, clamp(p + vec2i(0, -1), vec2i(0), lim), 0).rgb; s = textureLoad(hdr, clamp(p + vec2i(0, 1), vec2i(0), lim), 0).rgb; e = textureLoad(hdr, clamp(p + vec2i(1, 0), vec2i(0), lim), 0).rgb; w = textureLoad(hdr, clamp(p + vec2i(-1, 0), vec2i(0), lim), 0).rgb;
  } else {
    let t = 1.0 / size; c = smooth_(uv, size); n = textureSampleLevel(hdr, hdrSampler, uv - vec2f(0.0, t.y), 0.0).rgb; s = textureSampleLevel(hdr, hdrSampler, uv + vec2f(0.0, t.y), 0.0).rgb; e = textureSampleLevel(hdr, hdrSampler, uv + vec2f(t.x, 0.0), 0.0).rgb; w = textureSampleLevel(hdr, hdrSampler, uv - vec2f(t.x, 0.0), 0.0).rgb;
  }
  // the eye adapts to each part of the view a little: lift shaded canyons, hold back the sky. At night it goes by the mean in stops, or the sky around a lamp would be darker than the rest of the night
  let wide = textureSampleLevel(localTex, localTexSampler, uv, 0.0); let around = max(lum(wide.rgb) * expo[0].x / 0.2, 1e-3);
  var ex = expo[0].x * uniform.look.y * exp2(clamp(-mix(log2(around), wide.a, frame.sunDir.w) * uniform.look.z, -1.2, 1.2));
  // like the filter before a lens: whole bright regions get less light; a dark thing in front of the sky, the blue around a white cloud and a small lamp in the dark do not, and the glow around a low sun stays a glow
  ex *= pow(clamp(min(around * 0.2 * uniform.look.y, 0.9 * lum(c) * ex) / 0.45, 1.0, 1.9), -uniform.hold);
  // contrast-adaptive sharpening in a compressed space
  let tc = c * ex / (1.0 + lum(c) * ex); let tn = n * ex / (1.0 + lum(n) * ex); let ts = s * ex / (1.0 + lum(s) * ex); let te = e * ex / (1.0 + lum(e) * ex); let tw = w * ex / (1.0 + lum(w) * ex);
  let mn = min(min(min(tn, ts), min(te, tw)), tc); let mx = max(max(max(tn, ts), max(te, tw)), tc); let amp = sqrt(sat3(min(mn, 1.0 - mx) / max(mx, vec3f(1e-4)))); let wt = -amp * uniform.grade.x * 0.2;
  let t = sat3((tc + (tn + ts + te + tw) * wt) / (1.0 + 4.0 * wt)); var col = t / max(1.0 - lum(t), 0.002);
  let particles = textureSampleLevel(fx, fxSampler, uv, 0.0); col = col * (1.0 - sat(particles.a)) + particles.rgb * ex;
  let b = textureSampleLevel(bloom, bloomSampler, uv, 0.0).rgb * ex; col = mix(col, b, 0.045 + 0.035 * frame.sunDir.w + 0.05 * frame.wx1.y);
  let q = (uv - 0.5) * vec2f(size.x / size.y * 0.72, 1.0); col *= 1.0 - uniform.grade.y * smoothstep(0.25, 1.05, dot(q, q) * 1.9);
  let lamp = redLight(col); let glow = glowing(col.r); col = agx(col); let l1 = lum(col); col *= 1.0 + uniform.punch * pow(l1, 1.2) * (1.0 - pow(min(l1, 1.0), 3.2)); let blue = smoothstep(0.03, 0.2, col.b - col.r) * smoothstep(-0.02, 0.07, col.b - col.g); col = mix(max(mix(vec3f(lum(col)), col, 1.0 + uniform.azure * blue), vec3f(0.0)), glow, lamp); let g = noise1(vec2u(input.position.xy), frame.count.x, 17u) - 0.5; col += g * uniform.grade.z * (0.35 + 0.65 * (1.0 - lum(col)));
  col = sat3(col); if (uniform.look.w > 0.0) { col = mix(col, textureSampleLevel(was, wasSampler, uv, 0.0).rgb, uniform.look.w); }
  out.color = vec4f(col, 1.0); return out;
}
