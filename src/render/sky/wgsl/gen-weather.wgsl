#include "noise"
var outTex: texture_storage_2d<rgba16float, write>;

fn h2(p: vec2i, per: i32, seed: u32) -> vec4f {
  let q = vec2i(((p % per) + per) % per);
  let a = pcg3(vec3u(vec2u(q), seed));
  let b = pcg3(a ^ vec3u(0x9e3779b9u));
  return vec4f(vec3f(a), f32(b.x)) * (1.0 / 4294967296.0);
}
fn fbm2(uv: vec2f, freq: i32, oct: i32, gain: f32, seed: u32) -> f32 {
  return perlinFbm(vec3f(uv, 0.37), freq, oct, gain, seed);
}
fn smax(a: f32, b: f32, k: f32) -> f32 {
  let h = max(k - abs(a - b), 0.0) / k;
  return max(a, b) + h * h * k * 0.25;
}
/** One population of heaps: field = strength - distance / 1400 m, so lowering the threshold makes heaps appear and grow.
 *  Few are strong and most are weak (`tail`): on a real day one big heap stands among many scraps, with wide gaps between the groups. */
fn puffs(uv: vec2f, cells: i32, amp: f32, tail: f32, seed: u32, cluster: f32, prev: f32) -> f32 {
  let p = uv * f32(cells);
  let i = vec2i(floor(p));
  let f = p - floor(p);
  let cell = 64000.0 / f32(cells);
  var m = prev;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let o = vec2i(x, y);
      let h = h2(i + o, cells, seed);
      let q = (vec2f(o) + 0.12 + 0.76 * h.xy - f) * cell;
      let c = h.w * 6.2831853;
      let e = vec2f(cos(c), sin(c));
      // slightly elongated footprints
      let l = length(vec2f(dot(q, e), dot(q, vec2f(-e.y, e.x)) * 1.2));
      let a = amp * pow(h.z, tail) + cluster;
      m = smax(m, a - (sqrt(l * l + 90000.0) - 300.0) / 1400.0, 0.10);
    }
  }
  return m;
}

/** R cumulus field, G stratocumulus cells, B broad thickness, A base relief. Tile = 64 km. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / 1024.0;
  let w1 = vec2f(fbm2(uv, 24, 4, 0.55, 301u), fbm2(uv, 24, 4, 0.55, 331u));
  let q = uv + w1 * 0.0100 + vec2f(fbm2(uv, 70, 3, 0.55, 341u), fbm2(uv, 70, 3, 0.55, 351u)) * 0.0050;
  // groups a few kilometres wide, lined up in loose streets along the wind, and blue sky between them
  let street = cos(6.2831853 * (4.0 * (uv.x + 3.0 * uv.y) + 1.1 * fbm2(uv, 4, 2, 0.5, 371u)));
  let cl = fbm2(uv, 7, 3, 0.55, 361u) * 0.95 + 0.16 * street - 0.04;
  var cu = puffs(q, 14, 1.05, 1.5, 401u, cl, -2.0);
  cu = puffs(q, 31, 0.80, 1.8, 431u, cl * 0.9, cu);
  // the small ones gather around the large
  cu = puffs(q, 71, 0.44, 1.6, 461u, cl * 0.8 + 0.34 * clamp(cu + 0.35, 0.0, 0.6) - 0.16, cu);
  // ragged outline
  cu += 0.20 * fbm2(uv + w1 * 0.002, 90, 4, 0.65, 481u);

  // closed cells: thick centres, narrow bright gaps
  let w2 = vec2f(fbm2(uv, 16, 4, 0.55, 501u), fbm2(uv, 16, 4, 0.55, 531u));
  let s = (uv + w2 * 0.010) * 30.0;
  let si = vec2i(floor(s));
  let sf = s - floor(s);
  var f1 = 9.0;
  var f2 = 9.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let o = vec2i(x, y);
      let d = length(vec2f(o) + h2(si + o, 30, 561u).xy - sf);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  let cell = clamp((f2 - f1) * 1.35, 0.0, 1.0);
  let sc = 0.55 * cell + 0.30 * (fbm2(uv, 7, 4, 0.55, 601u) * 0.9 + 0.5) + 0.35 * (fbm2(uv, 40, 4, 0.55, 631u) * 0.7 + 0.35);

  let broad = fbm2(uv + w1 * 0.01, 9, 5, 0.52, 661u) * 0.8 + 0.5;
  let bf = billowFbm(vec3f(uv + w1 * 0.004, 0.21), 28, 57, 113, vec3f(0.5, 0.3, 0.2), 691u);
  let relief = 0.55 * bf + 0.45 * (fbm2(uv + w2 * 0.008, 18, 5, 0.55, 721u) * 0.8 + 0.5);
  textureStore(outTex, id.xy, vec4f(cu, sc, clamp(broad, 0.0, 1.0), relief));
}
