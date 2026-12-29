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
struct Lamp { pos: vec3f, range: f32, color: vec3f, cosCone: f32, dir: vec3f, kind: f32 }
var<storage, read> lights: array<Lamp>;
/** The vehicles whose beams show in the air, two in each: place in `lights` (-1: none) and how much of it, setDynamicLights in renderer.ts. */
uniform beam0: vec4f;
uniform beam1: vec4f;
uniform beam2: vec4f;
uniform beam3: vec4f;
fn worldAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w); }
/** Light of one headlamp that drops throw towards the eye, for a thickness of 1/m. The part of the ray inside its cone is found first, then looked at in steps of equal angle as seen from the lamp: so nothing flickers and nothing needs time to settle. */
fn beam(at: f32, share: f32, ro: vec3f, rd: vec3f, far: f32, sig: f32) -> vec3f {
  if (at < 0.0 || share <= 0.0) { return vec3f(0.0); }
  let lt = lights[u32(at)]; let co = ro - lt.pos; let b = -dot(co, rd); let c2 = max(dot(co, co) - b * b, 0.0016); let r2 = lt.range * lt.range; if (c2 >= r2) { return vec3f(0.0); }
  let h = sqrt(r2 - c2); var ta = max(0.0, b - h); var tb = min(far, b + h); if (tb <= ta) { return vec3f(0.0); }
  let k2 = lt.cosCone * lt.cosCone; let dv = dot(rd, lt.dir); let cv = dot(co, lt.dir); let qa = dv * dv - k2; let qb = dv * cv - dot(rd, co) * k2; let qc = cv * cv - dot(co, co) * k2; let disc = qb * qb - qa * qc;
  if (abs(qa) > 1e-5 && disc > 0.0) {
    let e = sqrt(disc); let u = (-qb - e) / qa; let w = (-qb + e) / qa; let r = clamp(vec2f(min(u, w), max(u, w)), vec2f(ta), vec2f(tb)); // a cone is hollow nowhere: only one of the three pieces lies in it
    let m = vec3f(ta + r.x, r.x + r.y, r.y + tb) * 0.5; let side = vec3f(cv) + dv * m; let way = vec3f(length(co + rd * m.x), length(co + rd * m.y), length(co + rd * m.z)) * lt.cosCone;
    if (r.y > r.x && side.y > way.y) { ta = r.x; tb = r.y; } else if (r.x > ta && side.x > way.x) { tb = r.x; } else if (tb > r.y && side.z > way.z) { ta = r.y; } else { return vec3f(0.0); }
  } else if (cv + dv * b <= 0.0) { return vec3f(0.0); }
  let D = sqrt(c2); let a0 = atan((ta - b) / D); let a1 = atan((tb - b) / D); var s = 0.0;
  for (var i = 0; i < 6; i++) {
    let t = b + D * tan(mix(a0, a1, (f32(i) + 0.5) / 6.0)); let d = lt.pos - (ro + rd * t); let d2 = dot(d, d); let l = d / sqrt(d2);
    let att = sq(sat(1.0 - sq(d2 / r2))) / (d2 + 0.6) * smoothstep(lt.cosCone, min(lt.cosCone + 0.13, 0.999), dot(-l, lt.dir));
    let mu = dot(l, rd); let ph = mix(0.36 / pow(1.64 - 1.6 * mu, 1.5), 1.0, 0.3) / (4.0 * PI); s += att * ph * d2 * exp(-sig * t);
  }
  return lt.color * s * (a1 - a0) / (6.0 * D) * share;
}
/** The air without beams (switched off in the settings, RT_FLAG in frame.ts): just as thick, but the sun falls into it evenly and nobody asks what stands in its way. Six steps without noise, so nothing has to be smoothed over time. */
fn calm(ro: vec3f, rd: vec3f, far: f32, haze: f32, dens: f32, ph: f32) -> vec4f {
  var T = 1.0; var acc = vec3f(0.0); var t0 = 0.0; let horizon = textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(rd.x, 0.06, rd.z))), 6.0).rgb;
  for (var i = 0; i < 6; i++) {
    let s1 = f32(i + 1) / 6.0; let t1 = far * s1 * s1; let p = ro + rd * mix(t0, t1, 0.5); let dt = t1 - t0; t0 = t1; let h = max(p.y, 0.0); let sig = haze * exp(-h / 420.0) + dens * exp(-h / 38.0); let suv = worldUV(p.xz);
    var lamp = vec3f(0.0); if (all(suv > vec2f(0.0)) && all(suv < vec2f(1.0))) { let c = textureSampleLevel(lampMap, lampMapSampler, suv, 0.0); lamp = c.rgb * frame.sunDir.w * exp(-abs(lampRise(p.y, c.a) - 4.0) * 0.18); }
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
    if (all(suv > vec2f(0.0)) && all(suv < vec2f(1.0))) { sun = smoothstep(-2.0, 3.0, p.y - sunFloor(p.xz)); let c = textureSampleLevel(lampMap, lampMapSampler, suv, 0.0); lamp = c.rgb * frame.sunDir.w * exp(-abs(lampRise(p.y, c.a) - 4.0) * 0.18); }
    let src = frame.keyCol.rgb * ph * sun + mix(frame.amb.rgb * mix(0.45, 1.0, sat(h / 60.0)), horizon, 0.6) + lamp * 0.22;
    let a = exp(-sig * dt); acc += T * (1.0 - a) * src; T *= a;
  }
  // headlights in fog and rain; drops catch more of them than of the light of the sky
  var glow = vec3f(0.0);
  if (frame.sunDir.w > 0.01 && fog + wet > 0.05) {
    let sig = haze + dens * 0.9; let e = min(far, 140.0);
    glow = beam(uniform.beam0.x, uniform.beam0.y, start, rd, e, sig) + beam(uniform.beam0.z, uniform.beam0.w, start, rd, e, sig) + beam(uniform.beam1.x, uniform.beam1.y, start, rd, e, sig) + beam(uniform.beam1.z, uniform.beam1.w, start, rd, e, sig)
      + beam(uniform.beam2.x, uniform.beam2.y, start, rd, e, sig) + beam(uniform.beam2.z, uniform.beam2.w, start, rd, e, sig) + beam(uniform.beam3.x, uniform.beam3.y, start, rd, e, sig) + beam(uniform.beam3.z, uniform.beam3.w, start, rd, e, sig);
    glow *= (1.4 * sig + 0.0035 * wet) * frame.sunDir.w;
  }
  var c = vec4f(acc + glow, T); let quick = 0.6 * sat(2.0 * lum(glow) / max(lum(c.rgb), 1e-6)); // a beam moves on with its car
  let hv = frame.prevViewProjU * onLand(ro + rd * min(tEnd, 300.0)); let huv = hv.xy / hv.w * vec2f(0.5, -0.5) + 0.5;
  if (hv.w > 0.0 && all(huv > vec2f(0.0)) && all(huv < vec2f(1.0)) && frame.count.x > 2u) { let hc = textureSampleLevel(hist, histSampler, huv, 0.0); if (abs(hc.a - c.a) < 0.2) { c = mix(hc, c, max(0.12, quick)); } else { c = mix(hc, c, max(0.4, quick)); } }
  textureStore(outTex, id.xy, c);
}
