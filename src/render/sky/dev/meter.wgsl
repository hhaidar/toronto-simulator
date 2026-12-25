#include "api"
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
var<storage, read_write> o: array<vec4f>;
uniform dirs: array<vec4f, 16>;
/** Reads the map: [0] log-average luminance of the upper dome (weighted to the lower half), then radiance along given directions. */
@compute @workgroup_size(1)
fn main() {
  var s = 0.0; var w = 0.0; var mx = 0.0;
  for (var y = 0; y < 24; y++) { for (var x = 0; x < 64; x++) {
    let el = (f32(y) + 0.5) / 24.0 * 1.3; let az = f32(x) / 64.0 * 6.2831853;
    let c = textureSampleLevel(skyMap, skyMapSampler, skyUV(vec3f(cos(el) * cos(az), sin(el), cos(el) * sin(az))), 4.0).rgb;
    let l = dot(c, vec3f(0.2126, 0.7152, 0.0722)); let k = cos(el); s += k * log(max(l, 1e-6)); w += k; mx = max(mx, l);
  } }
  o[0] = vec4f(exp(s / w), mx, 0.0, 0.0);
  for (var i = 0; i < 16; i++) { o[1 + i] = textureSampleLevel(skyMap, skyMapSampler, skyUV(uniform.dirs[i].xyz), 3.0); }
}
