// ---- what the years do to walls ------------------------------------------------------------------------------------
// Rain pulls soot down from the top and from the ends of window sills, slush and exhaust darken the foot, brick bleaches in clouds, concrete is patched.
// Four looks into the noise near by, two from about 60 m on; the one kind of streak that was here before took four everywhere. Well kept walls have little of it, see `unkempt`.
const SOOT_COL = vec3f(0.036, 0.033, 0.029);
/** How dirty this spot is, and the fine upright runs across it: for whatever is painted over the wall afterwards. */
var<private> gDirt: f32 = 0.0;
var<private> gRuns: f32 = 0.5;
/** How much of all this there is here. Whoever asks for a wall sets it to `tidyAt` before. */
var<private> gTidy: f32 = 1.0;
/** Around Bay and King the walls are washed; the same corners as in `roughness`, src/world/grime-places.ts. */
fn tidyAt(p: vec2f) -> f32 { if (!DOWNTOWN) { return 1.0; } let e = max(abs(p - vec2f(-20.0, -155.0)) - vec2f(310.0, 485.0), vec2f(0.0)); return mix(0.22, 1.0, smoothstep(0.0, 60.0, max(e.x, e.y))); }
/** 0 to 1: how long ago somebody washed this house. */
fn unkempt(style: u32, seed: u32) -> f32 {
  let k = hash1(seed, 25u); if (style <= 2u || style == 5u) { return 0.12 + 0.14 * k; } // glass and steel
  if (style == 4u || style == 12u) { return 0.2 + 0.3 * k; } if (style == 3u) { return 0.3 + 0.5 * k; } return 0.5 + 0.5 * k * k;
}
fn weathered(s0: Surf, style: u32, B: Bldg, seed: u32, u: f32, y: f32, fp: vec2f) -> Surf {
  var s = s0; let o = f32(seed & 255u) * 1.37; let brick = style == 7u || style == 8u || style == 10u; let painted = brick && coatOf(B) != 0u;
  let old = unkempt(style, seed) * gTidy * select(1.0, 0.45, painted); // (paint brings its own stains along, see `cladding`)
  let below = B.y1 - y;
  let broad = vnoise(vec2f(u * 1.7 + o, y * 0.12)); var mid = 0.5; var fine = 0.5; if (fp.x < 0.24) { mid = mix(0.5, vnoise(vec2f(u * 5.3 + o, y * 0.17 + 9.0)), smoothstep(0.24, 0.1, fp.x)); } if (fp.x < 0.09) { fine = mix(0.5, vnoise(vec2f(u * 17.0, y * 0.31 + o)), smoothstep(0.09, 0.03, fp.x)); }
  let cloud = vnoise(vec2f(u * 0.31 + o, y * 0.31));
  gRuns = mid * 0.5 + fine * 0.5; let run = broad * 0.45 + mid * 0.33 + fine * 0.22;
  // brick keeps the weather in clouds: bleached here, sooty there, white salts where it stays damp
  s.albedo *= 1.0 + (cloud - 0.5) * old * select(0.3, 0.62, brick && !painted); if (brick && !painted) { let salt = smoothstep(0.66, 0.86, cloud * 0.45 + mid * 0.3 + broad * 0.25) * old; s.albedo = mix(s.albedo, vec3f(0.42, 0.4, 0.37), salt * 0.3); }
  if (style == 6u || style == 11u || style == 3u) { // cement of another day, trowelled over a crack
    let c = floor(vec2f(u / 3.7, y / 2.9)); let r = unpack4x8unorm(hashU3(seed, u32(i32(c.x) + 999), u32(i32(c.y) + 99)));
    if (r.x < 0.14 * old) { let half_ = vec2f(0.25 + 0.75 * r.y, 0.2 + 0.6 * r.z); let q = abs(vec2f(u, y) - (c + 0.5) * vec2f(3.7, 2.9)) - half_; let e = max(q.x, q.y) + 0.09 * (fine - 0.5); s.albedo = mix(s.albedo, s.albedo * select(0.8, 1.2, r.w > 0.45), smoothstep(0.02 + fp.x, -0.02, e)); }
  }
  // runs from the top, each as long as it likes; faint ones everywhere
  let top = smoothstep(0.42, 0.72, run) * exp(-below / (0.9 + min(14.0, 1.1 * (B.y1 - B.y0)) * broad * mid)); let any_ = smoothstep(0.48, 0.74, run) * 0.5;
  // the foot: exhaust as high as a car, splashes a hand or two high
  let foot = smoothstep(1.1 + 2.6 * cloud, 0.1, y) * (0.26 + 0.36 * run) + smoothstep(0.62, 0.1, y + 0.7 * (mid - 0.5) + 0.3 * (fine - 0.5)) * 0.5;
  gDirt = sat((max(top * 0.72, any_) + foot) * old); s.albedo = mix(s.albedo, SOOT_COL, gDirt * 0.8); s.rough = mix(s.rough, 0.92, gDirt * 0.6); return s;
}
/** What drips from the ends of a sill and darkens the wall under it. wall, col, row = which window, x, v = place in the bay and storey, `above` = the storey on top has the same windows. */
fn sillRuns(c0: Surf, w: Win, style: u32, seed: u32, wall: u32, col: u32, row: u32, x: f32, v: f32, F: f32, above: bool, ends: f32, fp: vec2f) -> Surf {
  let next = v > w.y1; let a = select(w.y0, w.y0 + F, next) - v - 0.13; if (a < 0.0 || a > 2.4 || fp.x > 0.16 || (next && !above) || style <= 2u || style == 5u) { return c0; }
  let r = unpack4x8unorm(hashU3(wall, col, row + select(0u, 1u, next))); let wide = 0.05 + 0.05 * gRuns + fp.x * 0.5; let e = abs(vec2f(x - w.x0 + 0.04, x - w.x1 - 0.04) + (gRuns - 0.5) * 0.06) / wide;
  let drip = (1.0 - smoothstep(vec2f(0.25), vec2f(1.0), e)) * exp(vec2f(-a) / (0.3 + 1.5 * r.xy * r.xy)); let under = smoothstep(w.x0 - 0.12, w.x0 + 0.1, x) * smoothstep(w.x1 + 0.12, w.x1 - 0.1, x) * exp(-a / (0.2 + 0.8 * r.z)) * (0.25 + 0.9 * smoothstep(0.35, 0.75, gRuns));
  var c = c0; let k = max(max(drip.x, drip.y) * 0.95, under * 0.75) * unkempt(style, seed) * gTidy * ends * smoothstep(0.16, 0.07, fp.x); c.albedo = mix(c.albedo, SOOT_COL, min(k, 0.92) * 0.8); return c;
}
