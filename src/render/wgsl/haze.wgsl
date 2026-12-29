// How far away things melt into the horizon. The land around the city does so from the start (melt.wgsl); for everything else the lighting does it (lighting.wgsl), and there it begins so far out that the streets
// stay exactly as they are.
#include "sky"
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
/** Up to here nothing but the land melts; from the second distance on all things fade alike, metres. */
const HAZE_FROM: f32 = 1500.0; const HAZE_FULL: f32 = 3000.0;
fn hazeAt(dist: f32) -> f32 { return 1.0 - exp(-pow(dist / 11500.0, 1.55)); }
/** What the air above the horizon looks like in this direction. */
fn hazeColor(d: vec3f) -> vec3f { return textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(d.x, 0.0035, d.z))), 1.0).rgb; }
