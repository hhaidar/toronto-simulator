// Camera-centred light volume: finer near the middle. Texture axes: x, z (world), height in the shell.
const LG_SIZE: vec3f = vec3f(192.0, 192.0, 24.0);
const LG_R: f32 = 46000.0;
const LG_A: f32 = 0.12;
fn lgWarp(u: vec2f) -> vec2f { return LG_R * (LG_A * u + (1.0 - LG_A) * u * abs(u)); }
fn lgUnwarp(x: vec2f) -> vec2f {
  let a = abs(x) / LG_R;
  let u = (-LG_A + sqrt(LG_A * LG_A + 4.0 * (1.0 - LG_A) * a)) / (2.0 * (1.0 - LG_A));
  return sign(x) * min(u, vec2f(1.0));
}
