#include "params"
#include "common"
var transLut: texture_2d<f32>;
var transLutSampler: sampler;
var skyLut: texture_2d<f32>;
var skyLutSampler: sampler;
var mieLut: texture_2d<f32>;
var mieLutSampler: sampler;
var<storage, read_write> amb: array<vec4f>;
#include "transSample"
#include "skySample"
#include "relight"

const NA: u32 = 32u;
const NE: u32 = 8u;
var<workgroup> partE: array<vec3f, 32>;
var<workgroup> partH: array<vec3f, 32>;

/** Hemisphere averages of the clear sky, light bounced by the ground, radiance below a closed deck, fog colour, and per-layer illumination stamps. */
@compute @workgroup_size(32)
fn main(@builtin(local_invocation_index) li: u32) {
  var e = vec3f(0.0);
  var h = vec3f(0.0);
  let a = (f32(li) + 0.5) / f32(NA) * 2.0 * PI;
  for (var j = 0u; j < NE; j++) {
    let s2 = (f32(j) + 0.5) / f32(NE);  // cosine-weighted: sin^2 of the elevation is uniform
    let c = sqrt(1.0 - s2);
    let s = clearSky(vec3f(c * cos(a), sqrt(s2), c * sin(a)));
    e += s;
    if (j < 2u) { h += s; }
  }
  partE[li] = e;
  partH[li] = h;
  workgroupBarrier();
  if (li != 0u) { return; }
  var sky = vec3f(0.0);
  var hor = vec3f(0.0);
  var hx = vec3f(0.0);
  var hz = vec3f(0.0);
  for (var i = 0u; i < NA; i++) {
    let az = (f32(i) + 0.5) / f32(NA) * 2.0 * PI;
    sky += partE[i];
    hor += partH[i];
    hx += partH[i] * cos(az);
    hz += partH[i] * sin(az);
  }
  sky /= f32(NA * NE);
  hor /= f32(NA * 2u);
  let L = P_light().xyz;
  let Eg = P_lightE().rgb * lightT(RG + 0.05, L.y);
  let Ec = P_lightE().rgb * lightT(RG + P_shell().x * 0.001 + 0.8, L.y);
  let deck = P_haze().y;
  let night = P_night().rgb;
  let alb = P_atm().w;
  // light arriving on top of a deck and diffusing through it, with ground <-> cloud bounces
  let top = Ec * max(L.y, 0.0) / PI + sky + night;
  let Tdeck = 1.0 / (1.0 + P_opt().z / P_opt().y);
  let bounce = 1.0 / (1.0 - alb * 0.7 * deck);
  let city = P_city().rgb * 0.75;
  // hundreds of scatterings and the blue air above and below wash the colour of a low sun out of a closed deck
  let grey = lum(top) * mix(vec3f(0.84, 0.99, 1.26), vec3f(0.955, 1.0, 1.075), smoothstep(0.02, 0.30, L.y));
  let under = mix(top, grey, 0.72) * slate(P_lake().z) * Tdeck * bounce + city * 0.8;
  // grass, asphalt, brick and a lot of lake
  let ground = mix(Eg * max(L.y, 0.0) / PI + sky + night, under, deck) * alb * vec3f(0.90, 1.0, 1.06);
  amb[0] = vec4f(sky + night, 0.0);
  amb[1] = vec4f(ground, 0.0);
  amb[2] = vec4f(under, 0.0);
  // first harmonic of the light along the horizon: the side of a cloud that faces away from the sunset stays dark
  amb[3] = vec4f(hx / f32(NA), 0.0);
  amb[38] = vec4f(hz / f32(NA), 0.0);
  amb[4] = vec4f(Eg, 0.0);
  amb[5] = vec4f(hor, 0.0);
  // droplets scatter white: the more of them, the less is left of the warm sun
  let mist = Eg * max(L.y, 0.0) / PI + sky + night;
  amb[7] = vec4f(mix(mix(mist, lum(mist) * vec3f(0.965, 1.0, 1.045), 0.65) * 0.34, under * 0.95, deck) + city * 1.0, 0.0);
  amb[6] = vec4f(Ec * 0.16 + hor * 0.4, P_city().r);
  for (var i = 0u; i < 5u; i++) { relight(i); }
}
