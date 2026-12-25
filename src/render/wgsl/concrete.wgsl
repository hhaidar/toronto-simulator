// ---- what sixty winters of salt do to the concrete of the expressway -----------------------------------------------------
// Everything here starts somewhere: at a joint, a drain, a crack, a bar that rusts. Whoever calls says where that is. Lengths in metres, fp = size of a pixel; what is finer than that fades into its mean.
const DREGS = vec3f(0.050, 0.041, 0.031); const OCHRE = vec3f(0.225, 0.122, 0.050); const RUSTY = vec3f(0.140, 0.053, 0.021); const LIMED = vec3f(0.50, 0.49, 0.455); const ALGAE = vec3f(0.027, 0.028, 0.024);

/** Upright runs across a wall, u = metres along it, y = its height: broad ones (x) and the fingers in them (y), 0 to 1. `o` = another wall. */
fn runsAt(u: f32, y: f32, o: f32, fp: f32) -> vec2f {
  let a = vnoise(vec2f(u * 1.7 + o, y * 0.17 + o * 0.7)) * 0.62 + vnoise(vec2f(u * 5.1 + o * 1.3, y * 0.24 + 9.0)) * 0.38; var b = 0.5;
  if (fp < 0.07) { b = mix(0.5, vnoise(vec2f(u * 15.0 + o, y * 0.5)) * 0.6 + vnoise(vec2f(u * 41.0, y * 1.1 + o)) * 0.4, smoothstep(0.07, 0.02, fp)); } return vec2f(mix(a, 0.5, smoothstep(0.3, 0.9, fp)), b);
}
/** Water that comes out at one point and runs down: x = metres beside it, d = below it. It spreads, wanders and thins out over `long` metres. */
fn leakAt(x: f32, d: f32, wide: f32, long: f32, R: vec2f, fp: f32) -> f32 {
  if (d < -0.02) { return 0.0; } let w = wide * (0.20 + 0.80 * smoothstep(0.0, 0.9 * long, d)) + 0.4 * fp; let e = abs(x + (R.x - 0.5) * wide * 1.1) / w + (R.y - 0.5) * 0.9;
  return sat((1.0 - smoothstep(0.15, 1.1, e)) * exp(-d / long) * (0.35 + 1.3 * R.y) * smoothstep(-0.02, 0.03, d));
}
/** Concrete that the rust of its bars has pushed off along an edge. u = metres along the edge, e = away from it. x = how much is gone here, y = a bar lies bare, z = metres in from the rim of the hole. */
fn spallAt(u: f32, e: f32, seed: u32, chance: f32, big: f32, fp: f32) -> vec3f {
  if (fp > 0.13 || e > 0.75) { return vec3f(0.0, 0.0, -1.0); } let c = floor(u / 2.7); let h = hashU2(bitcast<u32>(i32(c)), seed); if (uf(h) > chance) { return vec3f(0.0, 0.0, -1.0); }
  let half = 0.10 + 0.62 * big * hash1(h, 1u) * hash1(h, 4u); let high = 0.05 + 0.34 * big * hash1(h, 2u); let x = u - (c + 0.3 + 0.4 * hash1(h, 3u)) * 2.7; let rag = (vnoise(vec2f(u * 5.7, e * 6.3 + f32(h & 63u))) - 0.5) * 0.24 + (vnoise(vec2f(u * 19.0, e * 23.0)) - 0.5) * 0.10;
  let d = min(half - abs(x), high * sqrt(max(1.0 - sq(x / half), 0.0)) - e) + rag * min(1.0, half * 3.0); let in_ = smoothstep(-0.004 - 0.6 * fp, 0.008 + 0.6 * fp, d) * smoothstep(0.13, 0.07, fp);
  let bar = max(boxcov(e - 0.45 * high, -0.010, 0.010, fp, 100.0), 0.8 * boxcov(fract(u / 0.21) * 0.21 - 0.1, -0.007, 0.007, fp, 0.21)) * in_ * smoothstep(0.015, 0.045, d); return vec3f(in_, bar, d);
}
/** A square that was sawn out and cast anew: x = how much of it is here, y = the seam around it, z = its number, 0 to 1. */
fn mendAt(u: f32, y: f32, size: vec2f, seed: u32, chance: f32, fp: f32) -> vec3f {
  let q = vec2f(u, y) / size; let c = floor(q); let h = hashU3(bitcast<u32>(i32(c.x)), bitcast<u32>(i32(c.y)), seed); if (uf(h) > chance || fp > 0.4) { return vec3f(0.0); }
  let half = size * (vec2f(0.13) + vec2f(0.30, 0.26) * vec2f(hash1(h, 1u), hash1(h, 2u))); let o = abs((q - c - 0.5) * size) - half; let e = -max(o.x, o.y) + (vnoise(vec2f(u, y) * 9.0) - 0.5) * 0.018;
  let k = smoothstep(0.4, 0.2, fp); return vec3f(smoothstep(-0.5 * fp - 0.003, 0.5 * fp + 0.003, e) * k, boxcov(e, -0.006, 0.010, fp, 100.0) * k, hash1(h, 3u));
}
/** Fine upright cracks that water has found, d = metres below the top. x = the crack, y = lime that came out of it, z = rust in the lime. */
fn weepAt(u: f32, d: f32, seed: u32, chance: f32, fp: f32) -> vec3f {
  let c = floor(u / 1.45); let h = hashU2(bitcast<u32>(i32(c)), seed ^ 0x7717u); if (uf(h) > chance || fp > 0.16) { return vec3f(0.0); }
  let x = u - (c + 0.25 + 0.5 * hash1(h, 1u)) * 1.45 + (vnoise(vec2f(d * 2.3, f32(h & 255u))) - 0.5) * 0.17 + (vnoise(vec2f(d * 12.0, f32(h & 127u))) - 0.5) * 0.03; let start = 0.9 * sq(hash1(h, 2u)); let stop_ = start + 0.35 + 2.3 * sq(hash1(h, 3u));
  let on = smoothstep(start - 0.03, start + 0.04, d) * smoothstep(stop_, stop_ - 0.3, d); let line = boxcov(x, -0.0014, 0.0014, max(fp, 0.003), 100.0) * on * smoothstep(0.05, 0.01, fp); let wide = 0.02 + 0.075 * hash1(h, 4u) * (0.6 + 0.8 * vnoise(vec2f(d * 3.1, f32(h & 511u))));
  let lime = smoothstep(wide + 0.5 * fp, 0.2 * wide, abs(x)) * smoothstep(start + 0.02, start + 0.25, d) * exp(-max(d - start, 0.0) / (0.3 + 1.1 * hash1(h, 5u))) * step(0.35, hash1(h, 6u)); return vec3f(line, lime * smoothstep(0.16, 0.09, fp), step(0.7, hash1(h, 7u)));
}
/** Puts those things on a surface. `up` = the way out of the hole along the wall, for the light on its rim. */
fn broken_(s0: Surf, S: vec3f, u: f32, y: f32, up: vec3f, fp: f32) -> Surf {
  var s = s0; if (S.x <= 0.0) { return s; } let near = smoothstep(0.03, 0.006, fp); let g = mix(0.5, vnoise(vec2f(u * 31.0, y * 29.0)) * 0.6 + vnoise(vec2f(u * 77.0, y * 71.0)) * 0.4, near);
  let c = mix(vec3f(0.100, 0.082, 0.062), vec3f(0.235, 0.205, 0.165), g) * mix(vec3f(1.0), vec3f(1.0, 0.72, 0.5), 0.5 * smoothstep(0.4, 0.8, vnoise(vec2f(u * 4.3, y * 5.1)))); s.albedo = mix(s.albedo, c, S.x * 0.92); s.albedo = mix(s.albedo, RUSTY * (0.7 + 0.8 * g), S.y); s.rough = mix(s.rough, 0.95, S.x);
  let rim = smoothstep(0.05, 0.0, S.z) * S.x; s.ao *= 1.0 - 0.25 * rim * smoothstep(0.05, 0.02, fp) - 0.2 * S.x; s.n = normalize(s.n + up * rim * 0.7 * near + vec3f(g - 0.5, 0.5 - g, 0.5 - g) * 0.5 * S.x * near); return s;
}
fn limed(s0: Surf, W: vec3f, R: vec2f) -> Surf { var s = s0; s.albedo = mix(s.albedo, mix(LIMED, OCHRE * 1.25, W.z * 0.55), sat(W.y * (0.5 + 0.7 * R.y)) * 0.62); s.albedo *= 1.0 - 0.7 * W.x; return s; }
/** Dirty water: brown at its rim where it dries last, almost black where it runs all the time. */
fn soaked(s0: Surf, k: f32, rust: f32) -> Surf { var s = s0; let c = mix(DREGS * 1.5, OCHRE, rust); s.albedo = mix(s.albedo, s.albedo * mix(vec3f(0.62, 0.52, 0.40), vec3f(1.0, 0.62, 0.34), rust), sat(k * 1.9)); s.albedo = mix(s.albedo, mix(c, DREGS, smoothstep(0.35, 0.95, k)), smoothstep(0.12, 1.0, k) * 0.8); s.rough = mix(s.rough, 0.92, k * 0.5); return s; }
