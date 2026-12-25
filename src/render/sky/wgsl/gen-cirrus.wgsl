#include "noise"
var outTex: texture_storage_2d<rgba8unorm, write>;
fn fb(p: vec3f, per: vec3i, oct: i32, gain: f32, seed: u32) -> f32 {
  // anisotropic, tileable value from Perlin with separate periods per axis
  var a = 1.0; var s = 0.0; var n = 0.0;
  var f = per;
  for (var i = 0; i < oct; i++) {
    s += a * perlinA(p * vec3f(f), f, seed + u32(i) * 7u);
    n += a; a *= gain; f *= 2;
  }
  return s / n;
}
fn perlinA(p: vec3f, per: vec3i, seed: u32) -> f32 {
  let i = vec3i(floor(p));
  let f = p - floor(p);
  let u = quintic(f);
  var c: array<f32, 8>;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1);
    let q = vec3u((((i + o) % per) + per) % per);
    let g = vec3f(pcg3(q + vec3u(seed * 131u, seed * 57u, seed * 211u))) * (2.0 / 4294967296.0) - 1.0;
    c[k] = dot(normalize(g + vec3f(1e-4)), f - vec3f(o));
  }
  return 1.45 * mix(mix(mix(c[0], c[1], u.x), mix(c[2], c[3], u.x), u.y), mix(mix(c[4], c[5], u.x), mix(c[6], c[7], u.x), u.y), u.z);
}
/** R long fibres, G curled hooks, B rippled altocumulus/cirrocumulus, A soft veil. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / 1024.0;
  let flow = vec2f(fb(vec3f(uv, 0.1), vec3i(3, 3, 4), 3, 0.5, 801u), fb(vec3f(uv, 0.6), vec3i(3, 3, 4), 3, 0.5, 821u));
  let q = uv + flow * vec2f(0.05, 0.085);
  let fib = fb(vec3f(q, 0.3), vec3i(4, 26, 4), 5, 0.62, 841u);
  let fib2 = fb(vec3f(q + flow.yx * 0.02, 0.7), vec3i(7, 60, 4), 4, 0.6, 861u);
  let patchy = fb(vec3f(uv + flow * 0.06, 0.45), vec3i(4, 5, 4), 4, 0.5, 881u);
  let r = clamp(0.5 + 0.55 * fib + 0.28 * fib2, 0.0, 1.0);
  let h = uv + flow * vec2f(0.16, 0.12);
  let hook = fb(vec3f(h, 0.2), vec3i(6, 22, 4), 5, 0.6, 901u);
  let g = clamp(0.5 + 0.7 * hook, 0.0, 1.0);
  let w = vec2f(fb(vec3f(uv, 0.8), vec3i(12, 12, 4), 3, 0.5, 921u), fb(vec3f(uv, 0.3), vec3i(12, 12, 4), 3, 0.5, 941u)) * 0.02;
  let cc = billow3(vec3f((uv + w) * 64.0, 0.5), 64, 961u) * 0.7 + billow3(vec3f((uv + w) * 128.0, 0.5), 128, 981u) * 0.3;
  textureStore(outTex, id.xy, vec4f(r, g, clamp((cc - 0.25) / 0.7, 0.0, 1.0), clamp(patchy * 0.8 + 0.5, 0.0, 1.0)));
}
