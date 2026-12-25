#include "frame"
#include "common"
#include "sky"
#include "world"
// Quarter-resolution air: haze, fog, sun shafts between towers, glow under street lamps.
var gbDepth: texture_depth_2d;
#include "sunfloor"
var lampMap: texture_2d<f32>;
var lampMapSampler: sampler;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
var hist: texture_2d<f32>;
var histSampler: sampler;
var outTex: texture_storage_2d<rgba16float, write>;
uniform volRes: vec4f;
fn worldAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w); }
/** The air without beams (switched off in the settings, RT_FLAG in frame.ts): just as thick, but the sun falls into it evenly and nobody asks what stands in its way. Six steps without noise, so nothing has to be smoothed over time. */
fn calm(ro: vec3f, rd: vec3f, far: f32, haze: f32, dens: f32, ph: f32) -> vec4f {
  var T = 1.0; var acc = vec3f(0.0); var t0 = 0.0; let horizon = textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(rd.x, 0.06, rd.z))), 6.0).rgb;
  for (var i = 0; i < 6; i++) {
    let s1 = f32(i + 1) / 6.0; let t1 = far * s1 * s1; let p = ro + rd * mix(t0, t1, 0.5); let dt = t1 - t0; t0 = t1; let h = max(p.y, 0.0); let sig = haze * exp(-h / 420.0) + dens * exp(-h / 38.0); let suv = worldUV(p.xz);
    var lamp = vec3f(0.0); if (all(suv > vec2f(0.0)) && all(suv < vec2f(1.0))) { lamp = textureSampleLevel(lampMap, lampMapSampler, suv, 0.0).rgb * frame.sunDir.w * exp(-abs(h - 4.0) * 0.18); }
    let a = exp(-sig * dt); acc += T * (1.0 - a) * (frame.keyCol.rgb * ph * 0.6 + mix(frame.amb.rgb * mix(0.45, 1.0, sat(h / 60.0)), horizon, 0.6) + lamp * 0.22); T *= a;
  }
  return vec4f(acc, T);
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= uniform.volRes.xy)) { return; }
  let uv = (vec2f(id.xy) + 0.5) * uniform.volRes.zw; let px = min(vec2u(uv * frame.res.xy), vec2u(frame.res.xy) - 1u);
  let d = textureLoad(gbDepth, px, 0); let P = worldAt(uv, max(d, 2e-5)); let ro = frame.camPos.xyz; var rd = P - ro; var tEnd = length(rd); rd /= tEnd;
  let fog = frame.wx1.y; let wet = max(frame.wx0.x, frame.wx0.y * 1.2);
  let haze = 0.000045 * frame.misc.x + 0.00055 * wet + 0.00004 * frame.wx2.z; let dens = 0.010 * fog * fog + 0.0016 * fog;
  let mu = dot(rd, frame.keyDir.xyz); let g = 0.72; let ph = mix((1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5)), 1.0 / (4.0 * PI), 0.35);
  // who stands in the hall looks through clear air up to its windows, who looks in from outside has haze only up to them
  let hall = hallSpan(ro, rd); let roofed = hall.y > hall.x; let skip = select(0.0, min(hall.y, tEnd), roofed && hall.x <= 0.0); let start = ro + rd * skip;
  let far = min(select(tEnd - skip, min(tEnd, hall.x), roofed && hall.x > 0.0 && tEnd < hall.y), 2600.0); let N = 14; let j = noise1(id.xy, frame.count.x, 9u);
  if ((frame.count.y & 8u) == 0u) { textureStore(outTex, id.xy, calm(start, rd, far, haze, dens, ph)); return; }
  var T = 1.0; var acc = vec3f(0.0); var t0 = 0.0;
  let horizon = textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(rd.x, 0.06, rd.z))), 6.0).rgb;
  for (var i = 0; i < N; i++) {
    let s1 = f32(i + 1) / f32(N); let t1 = far * s1 * s1; let t = mix(t0, t1, j); let dt = t1 - t0; t0 = t1;
    let p = start + rd * t; let h = max(p.y, 0.0);
    let sig = haze * exp(-h / 420.0) + dens * exp(-h / 38.0) * (0.55 + 0.9 * vnoise(p.xz * 0.011 + frame.camPos.w * 0.06 * WIND_WAY));
    let suv = worldUV(p.xz); var sun = 1.0; var lamp = vec3f(0.0);
    if (all(suv > vec2f(0.0)) && all(suv < vec2f(1.0))) { sun = smoothstep(-2.0, 3.0, p.y - sunFloor(suv)); lamp = textureSampleLevel(lampMap, lampMapSampler, suv, 0.0).rgb * frame.sunDir.w * exp(-abs(h - 4.0) * 0.18); }
    let src = frame.keyCol.rgb * ph * sun + mix(frame.amb.rgb * mix(0.45, 1.0, sat(h / 60.0)), horizon, 0.6) + lamp * 0.22;
    let a = exp(-sig * dt); acc += T * (1.0 - a) * src; T *= a;
  }
  var c = vec4f(acc, T);
  let hv = frame.prevViewProjU * onLand(ro + rd * min(tEnd, 300.0)); let huv = hv.xy / hv.w * vec2f(0.5, -0.5) + 0.5;
  if (hv.w > 0.0 && all(huv > vec2f(0.0)) && all(huv < vec2f(1.0)) && frame.count.x > 2u) { let hc = textureSampleLevel(hist, histSampler, huv, 0.0); if (abs(hc.a - c.a) < 0.2) { c = mix(hc, c, 0.12); } else { c = mix(hc, c, 0.4); } }
  textureStore(outTex, id.xy, c);
}
