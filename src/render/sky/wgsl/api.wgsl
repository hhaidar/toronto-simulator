// ---- sky helpers (exported as SKY_WGSL) ----
/** Hemi-octahedral map coordinate of a direction. Need not be normalised; directions below the horizon return the horizon. */
fn skyUV(d: vec3f) -> vec2f {
  let p = d.xz / max(abs(d.x) + max(d.y, 0.0) + abs(d.z), 1e-6);
  return vec2f(p.x + p.y, p.x - p.y) * 0.5 + 0.5;
}
fn skyDir(uv: vec2f) -> vec3f {
  let e = uv * 2.0 - 1.0;
  let p = vec2f(e.x + e.y, e.x - e.y) * 0.5;
  return normalize(vec3f(p.x, 1.0 - abs(p.x) - abs(p.y), p.y));
}
/** Irradiance of the dome on a surface with normal n, from SkySystem.sh. Divide by PI for the radiance of a white diffuser. */
fn skyIrradiance(n: vec3f, c: array<vec4f, 9>) -> vec3f {
  return max(0.282095 * c[0].rgb + 0.488603 * (c[1].rgb * n.y + c[2].rgb * n.z + c[3].rgb * n.x)
    + 1.092548 * (c[4].rgb * n.x * n.y + c[5].rgb * n.y * n.z + c[7].rgb * n.x * n.z) + 0.315392 * c[6].rgb * (3.0 * n.z * n.z - 1.0)
    + 0.546274 * c[8].rgb * (n.x * n.x - n.y * n.y), vec3f(0.0));
}
