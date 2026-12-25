#include "params"
#include "common"
#include "lgMap"
@group(0) @binding(0) var outTex: texture_storage_3d<rgba16float, write>;
var weatherTex: texture_2d<f32>;
var weatherTexSampler: sampler;
var baseTex: texture_3d<f32>;
var baseTexSampler: sampler;
#include "clouds"

fn dens(p: vec3f, lod: f32) -> f32 {
  let alt = p.y + dot(p.xz, p.xz) / EARTH2;
  return densityLo(p, alt, weatherAt(p.xz, 1.0), lod);
}

/** Optical depth towards the light (R), the zenith (G) and the ground (B). */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let id = vec3u(gid.x, gid.y + u32(P_frame().y), gid.z);
  let u = (vec2f(id.xy) + 0.5) / LG_SIZE.xy * 2.0 - 1.0;
  let xz = lgWarp(u);
  let sh = P_shell();
  let h = (f32(id.z) + 0.5) / LG_SIZE.z;
  let alt = mix(sh.x, sh.y, h);
  let sag = dot(xz, xz) / EARTH2;
  let p = vec3f(xz.x, alt - sag, xz.y);
  let L = P_light().xyz;
  let Ls = normalize(vec3f(L.x, max(L.y, 0.035), L.z));
  let sg = P_opt().x;
  // towards the light: growing steps
  var t = 0.0;
  var od = 0.0;
  var ds = max(60.0, 0.045 * (sh.y - sh.x));
  for (var i = 0; i < 9; i++) {
    let q = p + Ls * (t + 0.5 * ds);
    if (q.y + sag > sh.y) { break; }
    od += dens(q, 1.0 + f32(i) * 0.28) * ds;
    t += ds;
    ds *= 1.55;
  }
  var up = 0.0;
  let du = (sh.y - alt) / 5.0;
  for (var i = 0; i < 5; i++) { up += dens(p + vec3f(0.0, (f32(i) + 0.5) * du, 0.0), 2.0) * du; }
  var dn = 0.0;
  let dd = (alt - sh.x) / 4.0;
  for (var i = 0; i < 4; i++) { dn += dens(p - vec3f(0.0, (f32(i) + 0.5) * dd, 0.0), 2.0) * dd; }
  textureStore(outTex, id, vec4f(vec3f(od, up, dn) * sg, 1.0));
}
