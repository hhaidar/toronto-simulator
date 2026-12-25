#include "params"
#include "common"
var transLut: texture_2d<f32>;
var transLutSampler: sampler;
var msLut: texture_2d<f32>;
var msLutSampler: sampler;
var outSky: texture_storage_2d<rgba16float, write>;
var outMie: texture_storage_2d<rgba16float, write>;
#include "transSample"

fn msAt(r: f32, mu: f32) -> vec3f {
  let uv = vec2f(msX(mu), sqrt(sat((r - RG) / (RT - RG))));
  let q = textureSampleLevel(msLut, msLutSampler, (uv * (MS_SIZE - 1.0) + 0.5) / MS_SIZE, 0.0).rgb; let q2 = q * q; return q2 * q2;
}

/** World-space azimuth x sqrt(elevation). Rayleigh + multiple scattering of sun and moon in one map,
 *  single Mie scattering of the dominant light without its phase function in the other (applied later, so the aureole stays sharp). */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = vec2f((f32(id.x) + 0.5) / SKY_SIZE.x, f32(id.y) / (SKY_SIZE.y - 1.0));
  let az = uv.x * 2.0 * PI;
  let el = 0.5 * PI * uv.y * uv.y;
  let d = vec3f(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  let r0 = RG + P_atm().z;
  let tMax = -r0 * d.y + sqrt(max(r0 * r0 * (d.y * d.y - 1.0) + RT * RT, 0.0));
  let sun = P_sun().xyz;
  let moon = P_moon().xyz;
  let sunE = P_sunE().rgb;
  let moonE = P_moonE().rgb;
  let dom = P_light().w; // 1: sun dominates, 0: moon
  let pS = phaseR(dot(d, sun));
  let pMo = phaseR(dot(d, moon));
  let dS = phaseD(dot(d, sun));
  let dMo = phaseD(dot(d, moon));
  let mieS = hazeS();
  let mieE = hazeE();
  var T = vec3f(1.0);
  var L = vec3f(0.0);
  var M = vec3f(0.0);
  const N = 32;
  for (var k = 0; k < N; k++) {
    let x0 = f32(k) / f32(N);
    let x1 = f32(k + 1) / f32(N);
    let t0 = tMax * x0 * x0;
    let t1 = tMax * x1 * x1;
    let dt = t1 - t0;
    let t = 0.5 * (t0 + t1);
    let p = vec3f(0.0, r0, 0.0) + d * t;
    let r = length(p);
    let up = p / r;
    let dn = densities(max(r - RG, 0.0));
    let sR = RAY_S * dn.x;
    let sM = mieS * dn.y;
    let sD = P_dust().rgb * dn.w;
    let ext = sR + mieE * dn.y + P_ozone().rgb * dn.z + sD;
    let Ts = exp(-ext * dt);
    let W = T * (vec3f(1.0) - Ts) / max(ext, vec3f(1e-7));
    let ms = dot(up, sun);
    let mm = dot(up, moon);
    let Es = sunE * lightT(r, ms);
    let Em = moonE * lightT(r, mm);
    let S = sR * (Es * pS + Em * pMo) + sD * (Es * dS + Em * dMo) + (sR + sM + sD) * (sunE * msAt(r, ms) + moonE * msAt(r, mm));
    L += W * S;
    M += W * sM * mix(Em, Es, dom);
    T *= Ts;
  }
  textureStore(outSky, id.xy, vec4f(L, T.g));
  textureStore(outMie, id.xy, vec4f(M, 1.0));
}
