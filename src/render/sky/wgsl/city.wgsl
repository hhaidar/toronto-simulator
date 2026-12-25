/** Relative brightness of the ground at night (0..1): the built-up north shore, dark lake to the south. */
fn blob(p: vec2f, c: vec2f, r: f32) -> f32 { let q = (p - c) / r; return exp(-dot(q, q)); }
fn cityLight(xz: vec2f) -> f32 {
  let k = xz * 0.001;
  return min(1.0, 0.85 * blob(k, vec2f(0.0, -1.5), 5.0) + 0.60 * blob(k, vec2f(1.0, -13.0), 10.0) + 0.60 * blob(k, vec2f(-18.0, -6.0), 11.0)
    + 0.50 * blob(k, vec2f(17.0, -12.0), 10.0) + 0.35 * blob(k, vec2f(-34.0, 8.0), 13.0) + 0.05);
}
