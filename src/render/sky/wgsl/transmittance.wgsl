#include "params"
#include "common"
var outTex: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = vec2f(id.xy) / (TRANS_SIZE - 1.0);
  let H = sqrt(RT * RT - RG * RG);
  let rho = H * uv.y;
  let r = sqrt(rho * rho + RG * RG);
  let dMin = RT - r;
  let dMax = rho + H;
  let d = dMin + uv.x * (dMax - dMin);
  let mu = select(clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0), 1.0, d < 1e-4);
  var od = vec4f(0.0);
  const N = 48;
  for (var i = 0; i < N; i++) {
    let a = f32(i) / f32(N);
    let b = f32(i + 1) / f32(N);
    let t0 = d * a * a;
    let t1 = d * b * b;
    let t = 0.5 * (t0 + t1);
    let h = max(sqrt(r * r + t * t + 2.0 * r * mu * t) - RG, 0.0);
    od += densities(h) * (t1 - t0);
  }
  let T = exp(-(RAY_S * od.x + hazeE() * od.y + P_ozone().rgb * od.z + P_dust().rgb * od.w));
  textureStore(outTex, id.xy, vec4f(T, 1.0));
}
