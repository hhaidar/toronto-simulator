#include "params"
#include "layer"
#include "common"
#include "api"
var out0: texture_storage_2d<rgba16float, write>;
var out1: texture_storage_2d<rgba16float, write>;
var out2: texture_storage_2d<rgba16float, write>;
var out3: texture_storage_2d<rgba16float, write>;
var skyLut: texture_2d<f32>;
var skyLutSampler: sampler;
var mieLut: texture_2d<f32>;
var mieLutSampler: sampler;
var transLut: texture_2d<f32>;
var transLutSampler: sampler;
var cirrusTex: texture_2d<f32>;
var cirrusTexSampler: sampler;
var weatherTex: texture_2d<f32>;
var weatherTexSampler: sampler;
var layers: texture_2d_array<f32>;
var layersSampler: sampler;
var<storage, read> amb: array<vec4f>;
#ifndef HALF
var<storage, read> blocks: array<u32>;
#endif
#include "transSample"
#include "skySample"
#include "city"

const EARTH2: f32 = 12742000.0;
const RING: array<u32, 4> = array<u32, 4>(0u, 16384u, 36864u, 65536u);
var<workgroup> px: array<vec4f, 64>;

fn hitAlt(H: f32, dy: f32, k: f32) -> f32 { return 2.0 * H / (dy + sqrt(dy * dy + 4.0 * k * H)); }
fn airmass(sinE: f32) -> f32 {
  let e = asin(clamp(sinE, 0.0, 1.0)) * 57.29578;
  return 1.0 / (sinE + 0.50572 * pow(e + 6.07995, -1.6364));
}
fn rot(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * p.x - s * p.y, s * p.x + c * p.y); }

/** High clouds: a thin sheet of ice or droplets, evaluated directly at full resolution. rgb = light added, a = transmittance. */
fn cirrus(d: vec3f) -> vec4f {
  let P = P_cir(); // amount, optical depth, height, share of cells
  let Q = P_cir2(); // film, relief, rose, rake
  let M = P_pat(); // turns and scales metres to tiles, offset
  if (P.x <= 0.001) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  let k = max(1.0 - d.y * d.y, 0.0) / EARTH2;
  let t = hitAlt(P.z, d.y, k);
  let xz = d.xz * t;
  let graz = sqrt(d.y * d.y + 4.0 * k * P.z);
  let q = vec2f(M.x * xz.x - M.y * xz.y, M.y * xz.x + M.x * xz.y) + M.zw;
  let lod = log2(max(t * (1.1264 + 0.5 * P.w) * length(M.xy) / sqrt(graz), 1.0)); // (small lumps far out must not flicker)
  let a = textureSampleLevel(cirrusTex, cirrusTexSampler, q, lod);
  let b = textureSampleLevel(cirrusTex, cirrusTexSampler, rot(q, 0.12) * 5.37 + vec2f(0.31, 0.77), lod + 2.4);
  let qc = rot(q, -0.2) * 1.93 + vec2f(0.11, 0.27);
  let c = textureSampleLevel(cirrusTex, cirrusTexSampler, qc, lod + 0.95);
  let mask = smoothstep(1.0 - P.x, 1.35 - P.x * 0.55, a.a + 0.35 * (c.a - 0.5));
  if (mask + Q.x <= 0.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  var den = mask * smoothstep(0.32, 0.92, a.r * 0.55 + c.g * 0.45 + 0.42 * (b.r - 0.5) + 0.25 * mask);
  den = den * den * 1.25 + 0.10 * mask * a.a;
  let L = P_light().xyz;
  var slope = 0.0;
  if (P.w > 0.0) {
    // a mackerel sky: rounded cells, combed by the long fibres, open where the patch thins out; each shows its lit side
    let cells = mask * smoothstep(0.62 - 0.5 * mask, 1.0 - 0.25 * mask, mix(a.b, c.b, 0.62) * 0.75 + 0.45 * a.r + 0.25 * c.g - 0.075);
    den = mix(den, 1.5 * cells + 0.06 * mask, P.w);
    let l = normalize(L.xz + vec2f(1e-5)) * 260.0;
    let sunward = textureSampleLevel(cirrusTex, cirrusTexSampler, qc + rot(vec2f(M.x * l.x - M.y * l.y, M.y * l.x + M.x * l.y), -0.2) * 1.93, lod + 0.95).b;
    slope = Q.y * P.w * clamp((c.b - sunward) * 1.7, -1.1, 1.1);
  }
  den += Q.x * (0.25 + 0.75 * a.a) * (0.65 + 0.7 * a.r);
  let tau = den * P.y / max(graz, 0.22);
  let T = exp(-tau);
  let mu = dot(normalize(vec3f(xz.x, 6371000.0, xz.y)), L);
  var E = P_lightE().rgb * lightT(RG + P.z * 0.001, mu);
  // light that has grazed the Earth has crossed the ozone layer twice at a slant and lost more green than three colour bands can tell
  E.g *= pow(min(E.g / max(E.r, 1e-9), 1.0) + 1e-6, Q.z);
  let ct = dot(d, L);
  // the flatter the light rakes along the sheet, the more only the slopes that face it catch any
  let relief = exp(slope * (1.0 + Q.w * (1.0 - smoothstep(-0.02, 0.05, mu))));
  // thin ice throws the light on ahead; of a thick sheet of lumps we see the shaded side, until the sun is low enough to shine on it from below
  let thin = 0.55 * hg(0.82, ct) + 0.25 * hg(0.35, ct) + 0.055;
  let thick = (0.3 * hg(0.6, ct) + 0.075) * mix(1.0, 0.35, smoothstep(-0.015, 0.03, mu));
  let col = E * (mix(thick, thin, exp(-0.6 * P.w * tau)) * relief) + amb[0].rgb * 0.8;
  let Tap = exp(-(RAY_S * (RAY_H * (1.0 - exp(-P.z * 0.001 / RAY_H))) + hazeE() * MIE_H) * airmass(d.y));
  return vec4f(col * (1.0 - T) * Tap, T);
}

/** Artificial light scattered back by clean and hazy air: a warm dome over the city, darker above the lake. */
fn cityGlow(d: vec3f) -> vec3f {
  let c = P_city().rgb;
  let hd = normalize(d.xz + vec2f(1e-5));
  let near = 0.5 * (cityLight(hd * 7000.0) + cityLight(hd * 16000.0));
  let e = max(d.y, 0.0);
  let spread = exp(-e * 3.2) * (1.0 - e * e);
  let g = mix(0.26, 0.16 + 1.5 * near, spread);
  return c * g * (0.15 + 0.62 * exp(-e * 6.5) + 0.36 * exp(-e * 20.0)) * P_city().w;
}

fn lowClouds(d: vec3f) -> vec4f {
  let k = max(1.0 - d.y * d.y, 0.0) / EARTH2;
  let sh = P_shell();
  let P = d * hitAlt(max(mix(sh.x, sh.y, 0.22) - sh.w, 60.0), d.y, k);
  var s = vec4f(0.0);
  var ws = 0.0;
  var more = 0.0;
  var W = array<f32, 5>(P_w0().x, P_w0().y, P_w0().z, P_w0().w, P_w1().x);
  var O = array<vec4f, 5>(P_l0(), P_l1(), P_l2(), P_l3(), P_l4());
  for (var i = 0; i < 5; i++) {
    let w0 = W[i];
    if (w0 <= 0.0) { continue; }
    let o = O[i];
    let q = vec3f(P.x - o.x, P.y, P.z - o.y);
    let u = skyUV(q) - o.zw / LAYER;
    let f = fract(u * LAYER) - 0.5;
    let r = 1.0 + 3.2 * dot(f, f);
    let w = w0 * (P_w1().y + 1.0 / (r * r));
    var v = textureSampleLevel(layers, layersSampler, u, i, 0.0);
    let m = 18 + 3 * i;
    v = vec4f(max(vec3f(dot(amb[m].rgb, v.rgb), dot(amb[m + 1].rgb, v.rgb), dot(amb[m + 2].rgb, v.rgb)), vec3f(0.0)), v.a);
    s += v * w;
    ws += w;
    more += amb[m].w * (1.0 - v.a) * w;
  }
  if (ws <= 0.0) { return vec4f(0.0, 0.0, 0.0, 1.0); }
  if (more > 0.0) {
    // lamps that came on after a layer was lit
    s += vec4f(LAMP * (more * cityLight(P.xz) * mix(0.36, 0.68 * (0.52 + 0.80 * max(d.y, 0.0)), P_haze().y)), 0.0);
  }
  return s / ws;
}

/** Rain in the distance: grey curtains under the thick parts of a closed cover, combed by the wind, with brighter air between them. Returns their share of the view. */
fn curtains(d: vec3f) -> f32 {
  let run = max(length(d.xz), 1e-3);
  let base = P_shell().x - P_shell().w;
  var open = 1.0;
  for (var i = 0; i < 2; i++) {
    let far = select(2300.0, 5600.0, i == 1);
    let z = d.y / run * far;
    if (z >= base) { continue; }
    let w = textureSampleLevel(weatherTex, weatherTexSampler, (d.xz / run * far - P_drift().xy + vec2f(0.34, -0.12) * z) / 64000.0, 1.0);
    // only where the cover is thick, dense in strands, and thinning out towards the ground where drops evaporate
    let fall = smoothstep(0.42, 0.66, w.b + 0.75 * (w.a - 0.5)) * (0.55 + 0.9 * smoothstep(0.35, 0.65, w.y + 0.9 * (w.a - 0.5)));
    open *= 1.0 - 0.75 * min(fall, 1.0) * (1.0 - smoothstep(0.55 * base, base, z)) * (0.5 + 0.5 * smoothstep(0.0, 0.4 * base, z));
  }
  return 1.0 - open;
}

fn shade(uv: vec2f) -> vec4f {
  let d = skyDir(uv);
  let lamps = P_city().r > 0.0;
  var glow = vec3f(0.0);
  if (lamps) { glow = cityGlow(d); }
  let lo = lowClouds(d);
  var c = lo.rgb;
  var a = lo.a;
  // most of the lamp-lit haze is within a few kilometres, in front of distant clouds
  if (lamps) { c += glow * ((1.0 - lo.a) * (1.0 - exp(-0.16 / (d.y + 0.01)))); }
  if (lo.a > 0.002) {
    var sky = clearSky(d);
    // lake haze: a thin bright band hugging the horizon
    let hz = P_lake();
    sky = mix(amb[5].rgb * hz.y, sky, exp(-hz.x / (d.y + 0.012)));
    sky += P_night().rgb * (0.75 + 0.5 * exp(-d.y * 4.0)) + glow;
    let ci = cirrus(d);
    c += (sky * (1.0 - 0.33 * (1.0 - ci.a)) + ci.rgb) * lo.a;
    a *= ci.a;
  }
  let fl = P_flash();
  if (fl.w > 0.0) { c = mix(c, amb[42].rgb * 0.33, fl.w * curtains(d)); }
  // lightning: a few glowing cells inside the cloud, plus a general lift
  if (fl.x > 0.0) {
    let k = max(1.0 - d.y * d.y, 0.0) / EARTH2;
    let xz = d.xz * hitAlt(max(P_shell().x + 500.0 - P_shell().w, 100.0), d.y, k);
    let w = textureSampleLevel(weatherTex, weatherTexSampler, (xz - P_drift().xy) / 64000.0, 0.0);
    let q1 = (xz - fl.yz) / 2300.0;
    let q2 = (xz - P_flash2().xy) / 1500.0;
    let g = 1.0 / (1.0 + dot(q1, q1) * dot(q1, q1)) + 0.7 / (1.0 + dot(q2, q2) * dot(q2, q2));
    // lit from inside: thin places glow, lumps stay dark
    let thin = clamp(1.52 - 1.15 * w.w - 0.30 * (w.y - 0.45), 0.2, 1.4);
    c += P_flash2().w * vec3f(0.74, 0.83, 1.0) * fl.x * (1.0 - lo.a) * (0.07 + g) * thin * thin * thin;
  }
  // ground fog above the camera
  let fg = P_fog();
  if (fg.x > 0.0) {
    let T = exp(-fg.x / (d.y + 0.06));
    let ct = dot(d, P_light().xyz);
    let glow = amb[4].rgb * hg(0.72, ct) * fg.y;
    // dense fog blurs whatever is above it: the outlines of clouds are gone long before their light is
    c = mix(c, amb[7].rgb, fg.z) * T + (amb[7].rgb * (0.80 + 0.32 * d.y) + glow) * (1.0 - T);
    a *= T;
  }
  return vec4f(c, a);
}

#ifdef HALF
/** A quarter of the difference across a quad: monotonised central difference, one-sided at the rim of the group. */
fn slope(c: vec4f, a: vec4f, b: vec4f, hasA: bool, hasB: bool) -> vec4f {
  let l = select(b - c, c - a, hasA);
  let r = select(c - a, b - c, hasB);
  var m = min(min(abs(l), abs(r)) * 2.0, 0.5 * abs(l + r));
  if (!(hasA && hasB)) { m = min(m, 0.12 * c); }
  return select(vec4f(0.0), 0.25 * m * sign(l + r), l * r > vec4f(0.0));
}
/** Quick version: one evaluation per 2x2 texels, in blocks of 16x16. Used while the light changes fast (dusk, jumps, lightning, time-lapse).
 *  Every 2x2 blocks are visited in the order 0 3 1 2: all of the map in one frame, or in two or four. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) li: u32) {
  let n = (0x9cu >> (2u * ((u32(P_comp().x) + wid.z) & 3u))) & 3u;
  let q = (wid.xy * 2u + vec2u(n & 1u, n >> 1u)) * 8u + lid.xy;
  let v = max(shade((vec2f(q) + 0.5) / 1024.0), vec4f(0.0));
  px[li] = v;
  textureStore(out1, q, v);
  workgroupBarrier();
  // slopes inside the quad, limited so that cloud edges neither ring nor grow a dark rim
  let gx = slope(v, px[li - select(0u, 1u, lid.x > 0u)], px[li + select(0u, 1u, lid.x < 7u)], lid.x > 0u, lid.x < 7u);
  let gy = slope(v, px[li - select(0u, 8u, lid.y > 0u)], px[li + select(0u, 8u, lid.y < 7u)], lid.y > 0u, lid.y < 7u);
  textureStore(out0, q * 2u, max(v - gx - gy, vec4f(0.0)));
  textureStore(out0, q * 2u + vec2u(1u, 0u), max(v + gx - gy, vec4f(0.0)));
  textureStore(out0, q * 2u + vec2u(0u, 1u), max(v - gx + gy, vec4f(0.0)));
  textureStore(out0, q * 2u + vec2u(1u, 1u), max(v + gx + gy, vec4f(0.0)));
  let e1 = all((lid.xy & vec2u(1u)) == vec2u(0u));
  let e2 = all((lid.xy & vec2u(3u)) == vec2u(0u));
  var m = vec4f(0.0);
  if (e1) {
    m = 0.25 * (px[li] + px[li + 1u] + px[li + 8u] + px[li + 9u]);
    textureStore(out2, q >> vec2u(1u), m);
  }
  workgroupBarrier();
  if (e1) { px[li] = m; }
  workgroupBarrier();
  if (e2) { textureStore(out3, q >> vec2u(2u), 0.25 * (px[li] + px[li + 2u] + px[li + 16u] + px[li + 18u])); }
}
#else
/** Redraws a list of 8x8 blocks, taken from three rings around the zenith (first index and length of each ring's share in P_from / P_comp). */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) li: u32) {
  let n = vec3u(P_comp().xyz);
  let start = vec3u(P_from().xyz);
  var i = wid.x;
  var r = 0u;
  if (i >= n.x) { i -= n.x; r = 1u; if (i >= n.y) { i -= n.y; r = 2u; } }
  let b = blocks[RING[r] + (start[r] + i) % (RING[r + 1u] - RING[r])];
  let p = vec2u(b & 255u, b >> 8u) * 8u + lid.xy;
  let v = max(shade((vec2f(p) + 0.5) / 2048.0), vec4f(0.0));
  px[li] = v;
  textureStore(out0, p, v);
  workgroupBarrier();
  // three mips straight from workgroup memory
  let e1 = all((lid.xy & vec2u(1u)) == vec2u(0u));
  let e2 = all((lid.xy & vec2u(3u)) == vec2u(0u));
  var m = vec4f(0.0);
  if (e1) {
    m = 0.25 * (px[li] + px[li + 1u] + px[li + 8u] + px[li + 9u]);
    textureStore(out1, p >> vec2u(1u), m);
  }
  workgroupBarrier();
  if (e1) { px[li] = m; }
  workgroupBarrier();
  if (e2) {
    m = 0.25 * (px[li] + px[li + 2u] + px[li + 16u] + px[li + 18u]);
    textureStore(out2, p >> vec2u(2u), m);
  }
  workgroupBarrier();
  if (e2) { px[li] = m; }
  workgroupBarrier();
  if (li == 0u) { textureStore(out3, p >> vec2u(3u), 0.25 * (px[0] + px[4] + px[32] + px[36])); }
}
#endif
