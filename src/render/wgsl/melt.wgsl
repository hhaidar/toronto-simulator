// Distance haze for whatever stands kilometres away: land, houses and the towers on the horizon fade alike.
#include "sky"
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
fn hazeAt(dist: f32) -> f32 { return 1.0 - exp(-pow(dist / 11500.0, 1.55)); }
fn dissolve(s0: Surf, w: vec3f, dist: f32, lost: f32) -> Surf {
  var s = s0; let d = (w - frame.camPos.xyz) / dist; s.albedo *= 1.0 - lost; s.sun *= 1.0 - lost;
  s.emissive = mix(s.emissive, textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(d.x, 0.0035, d.z))), 1.0).rgb, lost); return s;
}
/** Far out everything melts into the horizon, as the lake does. */
fn melt(s: Surf, w: vec3f) -> Surf { let dist = distance(frame.camPos.xyz, w); let lost = hazeAt(dist); if (lost < 0.002) { return s; } return dissolve(s, w, dist, lost); }
/** The same for the towers of the city. Up to 1.5 km they stay exactly as they are, from 3 km on they fade like the land they stand on. */
fn meltFar(s: Surf, w: vec3f, dist: f32) -> Surf { if (dist < 1500.0) { return s; } return dissolve(s, w, dist, hazeAt(dist) * smoothstep(1500.0, 3000.0, dist)); }
