// What stands on a streetcar: amber dot-matrix displays, the number of its run and of the car itself. The dots come packed from
// src/models/vehicles/kit/blinds.ts, which line it is from the tint of the instance, the numbers from its seed. Every pixel takes the exact share of
// lit dots under its own footprint, so the words neither shimmer far away nor swim while the car drives; close by the dots are round.
#include "blind_words"
/** How many steps of uv a pixel covers, across and up (set by uber.wgsl, where derivatives may be taken), and how much of its light a lamp gives at this point. */
var<private> gGrain: vec2f;
var<private> gLit: f32 = 1.0;
fn textCol(at: u32, i: i32) -> u32 { if (i < 0 || i >= i32(at >> 16u)) { return 0u; } let k = (at & 0xffffu) + u32(i); return (BLIND_COLS[k / 3u] >> ((k % 3u) * 10u)) & 1023u; }
fn bigCol(d: u32, i: i32) -> u32 { if (i < 0 || i > 6) { return 0u; } let k = d * 7u + u32(i); return (BLIND_BIG[k / 2u] >> ((k % 2u) * 16u)) & 0x3fffu; }
fn smallCol(d: u32, i: i32) -> u32 { if (i < 0 || i > 4) { return 0u; } let k = d * 5u + u32(i); return (BLIND_SMALL[k / 4u] >> ((k % 4u) * 8u)) & 255u; }
/** One column of a panel, the top dot in the lowest bit. `f` is the face, on the panel for the run its number. */
fn dotCol(show: u32, f: vec4u, x: i32) -> u32 {
  if (show == 3u) { return bigCol(select(f.x % 10u, f.x / 10u, x < 8), select(x - 9, x - 1, x < 8)) << 1u; }
  if ((f.x & 1u) == 0u) { return 0u; } let letter = (f.x >> 16u) & 15u;
  if (show == 1u) {
    if (x < 26) { let i = max(x - 2, 0); return select(bigCol((f.x >> u32(4 + 4 * (i / 8))) & 15u, i % 8) << 1u, 0u, x < 2); }
    if (x < 32) { return select(smallCol(9u + letter, x - 26) << 12u, 0u, letter == 0u); }
    return (textCol(f.y, x - 79 + i32((f.y >> 16u) / 2u)) << 1u) | (textCol(f.z, x - 79 + i32((f.z >> 16u) / 2u)) << 12u);
  }
  if (x < 20) { let i = max(x - 2, 0); return select(smallCol((f.x >> u32(4 + 4 * (i / 6))) & 15u, i % 6) << 2u, 0u, x < 2); }
  if (x < 26) { return select(smallCol(9u + letter, x - 20) << 2u, 0u, letter == 0u); }
  return textCol(f.z, x - 76 + i32((f.z >> 16u) / 2u)) << 2u;
}
/** Lit dots of a column between two heights. */
fn litIn(c: u32, a0: f32, b0: f32) -> f32 {
  let a = clamp(a0, 0.0, 31.0); let b = clamp(b0, 0.0, 31.0); let i = u32(a); let j = u32(b); let p = f32((c >> i) & 1u); if (i == j) { return p * (b - a); }
  let mid = select(0u, countOneBits((c >> (i + 1u)) & ((1u << (j - i - 1u)) - 1u)), j > i + 1u); return p * (f32(i + 1u) - a) + f32(mid) + f32((c >> j) & 1u) * (b - f32(j));
}
/** How much light comes from q (dots from the left, dots from the top) on a panel, g dots to a pixel. */
fn dotsAt(show: u32, f: vec4u, q: vec2f, g: vec2f) -> f32 {
  let w = clamp(g, vec2f(1.0), vec2f(7.0)); let a = q - 0.5 * w; let b = q + 0.5 * w; let c0 = i32(floor(a.x)); let n = min(i32(ceil(b.x)) - c0, 8); var sum = 0.0;
  for (var i = 0; i < n; i++) { let x = f32(c0 + i); sum += (min(b.x, x + 1.0) - max(a.x, x)) * litIn(dotCol(show, f, c0 + i), a.y, b.y); }
  let soft = 0.62 * sum / (w.x * w.y); let k = max(g.x, g.y); if (k > 0.8) { return soft; }
  let on = f32((dotCol(show, f, i32(floor(q.x))) >> u32(clamp(q.y, 0.0, 31.0))) & 1u) * step(0.0, q.y); let round_ = on * sat((0.45 - length(fract(q) - 0.5)) / max(k, 0.03) + 0.5); return mix(round_, soft, smoothstep(0.3, 0.8, k));
}
/** Dots (into gLit) or ink on what is not a number plate: uv.x is 8 times what it shows and 4 more, uv then counts metres from the middle, on numbers of cars heights of a figure. */
fn blindAt(base: vec3f, I: Inst, uv: vec2f) -> vec3f {
  let show = u32(uv.x / 8.0); let p = vec2f(uv.x - 8.0 * f32(show) - 4.0, uv.y); let own = fract(I.seed - select(0.0, 4.0, show == 5u) * 0.61803 + 4.0); // every section has a seed of its own, a known step apart
  if (show >= 6u) { // see kit/fleet.ts: on railway cars the number is the tint of the instance, on taxis it comes from the seed
    let no = select(I.tint & 0xffffu, 101u + hashU3(u32(I.seed * 16777216.0), 9u, 417u) % 899u, show == 9u); let len = select(3.0, 4.0, no > 999u); let t = p.x / 0.7 + 0.5 * len; if (t < 0.0 || t >= len || abs(p.y) > 0.56) { return base; }
    var d = no; for (var k = i32(t) + 1; k < i32(len); k++) { d /= 10u; } let ink = select(select(vec3f(0.012), vec3f(0.0005, 0.19, 0.084), show == 7u), vec3f(0.72, 0.73, 0.73), show == 6u || show == 9u);
    return mix(base, ink, inkAt(1u + d % 10u, vec2f((fract(t) - 0.5) * 0.7, p.y), 1.0, 0.92, 0.088, max(max(gGrain.x, gGrain.y) * 0.7, 0.002)));
  }
  if (show >= 4u) {
    let no = 4400u + u32(own * 264.0); let t = p.x / 0.7 + 2.0; let i = u32(clamp(t, 0.0, 3.0)); var d = no; for (var k = i; k < 3u; k++) { d /= 10u; } d = d % 10u; let fp = max(max(gGrain.x, gGrain.y) * 0.7, 0.002);
    if (t < 0.0 || t > 4.0 || abs(p.y) > 0.56) { return base; } return mix(base, select(vec3f(0.72, 0.73, 0.73), vec3f(0.012), base.g > 0.3), inkAt(1u + d, vec2f((fract(t) - 0.5) * 0.7, p.y), 1.0, 0.92, 0.088, fp));
  }
  var M = BLIND_END; var f = BLIND_FACE[min(I.tint & 255u, BLIND_FACES - 1u)]; if (show == 2u) { M = BLIND_SIDE; } if (show == 3u) { M = BLIND_RUN; f.x = select(0u, 1u + u32(fract(own * 37.7) * 88.0), (f.x & 1u) == 1u); }
  let q = vec2f(p.x, -p.y) / M.z + 0.5 * M.xy; gLit = 0.0; if (any(q < vec2f(-0.5)) || any(q > M.xy + 0.5) || (show == 3u && f.x == 0u)) { return base; }
  gLit = dotsAt(show, f, q, gGrain / M.z); return base;
}
