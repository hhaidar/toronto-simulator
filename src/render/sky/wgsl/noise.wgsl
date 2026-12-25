// Tileable lattice noises. `per` is the integer lattice period of the tile.
fn pcg3(v0: vec3u) -> vec3u {
  var v = v0 * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
fn wrapi(p: vec3i, per: i32) -> vec3u { return vec3u(((p % per) + per) % per); }
fn hash3(p: vec3i, per: i32, seed: u32) -> vec3f {
  return vec3f(pcg3(wrapi(p, per) + vec3u(seed * 131u, seed * 57u, seed * 211u))) * (1.0 / 4294967296.0);
}
fn quintic(f: vec3f) -> vec3f { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }

/** Gradient noise, roughly -1..1. */
fn perlin3(p: vec3f, per: i32, seed: u32) -> f32 {
  let i = vec3i(floor(p));
  let f = p - floor(p);
  let u = quintic(f);
  var c: array<f32, 8>;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1);
    let g = hash3(i + o, per, seed) * 2.0 - 1.0;
    c[k] = dot(normalize(g + vec3f(1e-4)), f - vec3f(o));
  }
  let x0 = mix(c[0], c[1], u.x);
  let x1 = mix(c[2], c[3], u.x);
  let x2 = mix(c[4], c[5], u.x);
  let x3 = mix(c[6], c[7], u.x);
  return 1.45 * mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z);
}
fn perlinFbm(p: vec3f, freq: i32, oct: i32, gain: f32, seed: u32) -> f32 {
  var a = 1.0;
  var s = 0.0;
  var n = 0.0;
  var f = freq;
  for (var i = 0; i < oct; i++) {
    s += a * perlin3(p * f32(f), f, seed + u32(i) * 7u);
    n += a;
    a *= gain;
    f *= 2;
  }
  return s / n;
}
/** Rounded cells: 1 at feature points, parabolic fall-off, creases between cells. 0..1 */
fn billow3(p: vec3f, per: i32, seed: u32) -> f32 {
  let i = vec3i(floor(p));
  let f = p - floor(p);
  var m = 4.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let o = vec3i(x, y, z);
        let q = vec3f(o) + hash3(i + o, per, seed) - f;
        m = min(m, dot(q, q));
      }
    }
  }
  return clamp(1.0 - m, 0.0, 1.0);
}
fn billowFbm(p: vec3f, f0: i32, f1: i32, f2: i32, w: vec3f, seed: u32) -> f32 {
  return billow3(p * f32(f0), f0, seed) * w.x + billow3(p * f32(f1), f1, seed + 3u) * w.y + billow3(p * f32(f2), f2, seed + 9u) * w.z;
}
