// Number plates: every vehicle has its own, invented from its seed. Most are from Ontario, blue on white; whoever works for their living has black
// letters; electric cars have green ones, which begin with GV or, lately, GW; a few come from the neighbours. One letter is looked up per pixel, and none at all from further off than one could read. The letters
// (glyphAt, plateWord, plateLen) come from src/models/vehicles/kit/plates.ts.
#include "plate_words"
fn letterOf(w: vec4u, i: u32) -> u32 { return (w[i / 5u] >> ((i % 5u) * 6u)) & 63u; }
/** How much ink of the letter `c` there is at p (metres from its middle): height, squeeze, half a stroke, size of a pixel. */
fn inkAt(c: u32, p: vec2f, h: f32, sx: f32, half_: f32, fp: f32) -> f32 {
  let g = glyphAt(c); var d = 1.0;
  for (var i = 0u; i < 8u; i++) {
    let b = (g[i >> 1u] >> ((i & 1u) * 16u)) & 0xffffu; if (b == 0u) { break; }
    let q = (vec4f(vec4u(b, b >> 4u, b >> 8u, b >> 12u) & vec4u(15u)) / 15.0 - 0.5) * vec4f(0.6 * sx * h, h - 2.0 * half_, 0.6 * sx * h, h - 2.0 * half_);
    let a = p - q.xy; let l = q.zw - q.xy; d = min(d, length(a - l * sat(dot(a, l) / max(dot(l, l), 1e-9))));
  }
  return sat((half_ + 0.5 * fp - d) / fp) * min(1.0, 2.0 * half_ / fp);
}
/** The colour of a plate at uv (-2..-1 on the Purrari, 0..1 on private cars, 2..3 on vehicles that work for their living, 4..5 on electric ones). */
fn plateAt(key: u32, uv: vec2f, fp: f32) -> vec3f {
  let vanity = uv.x < -0.5; let volt = uv.x > 3.5; let trade = uv.x > 1.5 && !volt; let p = (vec2f(uv.x - select(select(select(0.0, -2.0, vanity), 2.0, trade), 4.0, volt), uv.y) - 0.5) * vec2f(0.305, 0.152); let r = hash1(key, 210u); var from_ = 0u;
  if (!vanity && !trade && r > 0.92) { from_ = select(select(select(select(5u, 4u, r < 0.995), 3u, r < 0.989), 2u, r < 0.978), 1u, r < 0.957); }
  let green = volt && r < 0.95; if (green) { from_ = 6u; }
  var ground = vec3f(0.74, 0.75, 0.76); var ink = select(vec3f(0.012, 0.045, 0.23), vec3f(0.012), trade); var slots = select(0xA855u, 0xAA85u, trade); // two bits a place: 1 a letter, 2 a digit
  if (from_ == 1u) { slots = 0x1529u; ink = vec3f(0.01, 0.06, 0.32); } if (from_ >= 2u && !green) { slots = select(0xAA15u, 0x2A15u, from_ == 5u); ink = vec3f(0.01, 0.022, 0.1); }
  if (from_ == 2u) { ground = vec3f(0.8, 0.41, 0.025); if (p.y > 0.043) { let t = ground; ground = ink; ink = t; } } if (from_ == 4u) { ink = vec3f(0.46, 0.014, 0.022); } if (green) { ink = vec3f(0.012, 0.125, 0.07); }
  let seen = smoothstep(0.016, 0.008, fp); if (seen <= 0.0) { return mix(ground, ink, select(0.0, 0.26, abs(p.y + 0.004) < 0.036)); }
  var a = 0.0;
  if (abs(p.y + 0.004) < 0.036) {
    let n = select(8.0, 7.0, vanity || from_ == 1u || from_ == 5u); let t = p.x / 0.0318 + n * 0.5; let i = u32(clamp(t, 0.0, 15.0)); let k = (slots >> (i * 2u)) & 3u;
    if (t > 0.0 && t < n && (vanity || k > 0u)) {
      let h = hashU3(key, i, 211u); var c = 1u + h % 10u; if (k == 1u) { c = letterOf(plateWord(99u), select(h % 18u, h % 3u, i == 0u && from_ == 0u)); if (green && i < 2u) { c = select(17u, select(32u, 33u, hash1(key, 212u) > 0.92), i == 1u); } }
      if (vanity) { c = letterOf(PURRARI, i); }
      a = inkAt(c, vec2f((fract(t) - 0.5) * 0.0318, p.y + 0.004), 0.066, 0.585, 0.005, fp);
    }
    a = mix(0.26, a, seen);
  } else if (fp < 0.004) { // small print, for whoever bends down to it
    let above = p.y > 0.0; let k = from_ * 2u + u32(!above); let step_ = select(0.0074, 0.0128, above); let n = plateLen(k); let t = p.x / step_ + n * 0.5;
    if (t > 0.0 && t < n) { a = inkAt(letterOf(plateWord(k), u32(t)), vec2f((fract(t) - 0.5) * step_, p.y - select(-0.0585, 0.0545, above)), select(0.0098, 0.0155, above), 0.88, select(0.0007, 0.00115, above), fp) * smoothstep(0.004, 0.0022, fp); }
  }
  return mix(ground, ink, a);
}
