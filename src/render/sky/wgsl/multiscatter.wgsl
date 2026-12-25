#include "params"
#include "common"
var transLut: texture_2d<f32>;
var transLutSampler: sampler;
var outTex: texture_storage_2d<rgba16float, write>;
#include "transSample"

/** Isotropic multiple scattering of a unit light, after Hillaire 2020. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = vec2f(id.xy) / (MS_SIZE - 1.0);
  let mus = msMu(uv.x);
  let r0 = RG + 0.01 + uv.y * uv.y * (RT - RG - 0.02);
  let sun = vec3f(sqrt(max(0.0, 1.0 - mus * mus)), mus, 0.0);
  let mieS = hazeS();
  let mieE = hazeE();
  let albedo = P_atm().w;
  var L2 = vec3f(0.0);
  var F = vec3f(0.0);
  const SQ = 8;
  for (var i = 0; i < SQ * SQ; i++) {
    let a = (f32(i % SQ) + 0.5) / f32(SQ);
    let b = (f32(i / SQ) + 0.5) / f32(SQ);
    let ph = 2.0 * PI * a;
    let ct = 1.0 - 2.0 * b;
    let st = sqrt(max(0.0, 1.0 - ct * ct));
    let dir = vec3f(st * cos(ph), ct, st * sin(ph));
    let disc = r0 * r0 * (ct * ct - 1.0) + RG * RG;
    let hitsGround = ct < 0.0 && disc > 0.0;
    var tMax = -r0 * ct + sqrt(max(r0 * r0 * (ct * ct - 1.0) + RT * RT, 0.0));
    if (hitsGround) { tMax = max(-r0 * ct - sqrt(disc), 0.0); }
    var T = vec3f(1.0);
    var L = vec3f(0.0);
    var f = vec3f(0.0);
    const N = 20;
    for (var k = 0; k < N; k++) {
      let x0 = f32(k) / f32(N);
      let x1 = f32(k + 1) / f32(N);
      let t0 = tMax * x0 * x0;
      let t1 = tMax * x1 * x1;
      let dt = t1 - t0;
      let t = 0.5 * (t0 + t1);
      let p = vec3f(0.0, r0, 0.0) + dir * t;
      let r = length(p);
      let dn = densities(max(r - RG, 0.0));
      let sR = RAY_S * dn.x;
      let sD = P_dust().rgb * dn.w;
      let ext = sR + mieE * dn.y + P_ozone().rgb * dn.z + sD;
      let Ts = exp(-ext * dt);
      let S = sR + mieS * dn.y + sD;
      let I = (S - S * Ts) / max(ext, vec3f(1e-7));
      f += T * I;
      L += T * I * lightT(r, dot(p, sun) / r) / (4.0 * PI);
      T *= Ts;
    }
    if (hitsGround) {
      let p = vec3f(0.0, r0, 0.0) + dir * tMax;
      let m = dot(normalize(p), sun);
      L += T * lightT(RG + 0.001, m) * max(m, 0.0) * albedo / PI;
    }
    L2 += L;
    F += f;
  }
  let inv = 1.0 / f32(SQ * SQ);
  L2 *= inv;
  F *= inv;
  // the fourth root: between two columns the light falls by a factor, not by an amount; interpolated plainly, dusk came down in steps
  textureStore(outTex, id.xy, vec4f(sqrt(sqrt(max(L2 / (vec3f(1.0) - F), vec3f(0.0)))), 1.0));
}
