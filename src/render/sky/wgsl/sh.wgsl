#include "params"
#include "common"
#include "api"
var mapTex: texture_2d<f32>;
var<storage, read_write> shOut: array<vec4f>;
var<storage, read_write> probe: array<vec4f>;
const SN: u32 = 64u;
var<workgroup> acc: array<array<vec3f, 9>, 64>;

/** Projects the dome (64x64 mip) to 9 SH coefficients, already convolved with the cosine lobe; also probes cloud cover in front of sun and moon. */
@compute @workgroup_size(64)
fn main(@builtin(local_invocation_index) li: u32) {
  var s: array<vec3f, 9>;
  for (var x = 0u; x < SN; x++) {
    let uv = (vec2f(f32(x), f32(li)) + 0.5) / f32(SN);
    let e = uv * 2.0 - 1.0;
    let p = vec2f(e.x + e.y, e.x - e.y) * 0.5;
    let v = vec3f(p.x, 1.0 - abs(p.x) - abs(p.y), p.y);
    let l = length(v);
    let d = v / l;
    let w = 2.0 / (l * l * l) / f32(SN * SN);
    let c = textureLoad(mapTex, vec2i(i32(x), i32(li)), 5).rgb * w;
    s[0] += c * 0.282095;
    s[1] += c * 0.488603 * d.y;
    s[2] += c * 0.488603 * d.z;
    s[3] += c * 0.488603 * d.x;
    s[4] += c * 1.092548 * d.x * d.y;
    s[5] += c * 1.092548 * d.y * d.z;
    s[6] += c * 0.315392 * (3.0 * d.z * d.z - 1.0);
    s[7] += c * 1.092548 * d.x * d.z;
    s[8] += c * 0.546274 * (d.x * d.x - d.y * d.y);
  }
  acc[li] = s;
  workgroupBarrier();
  if (li == 0u) {
    var r: array<vec3f, 9>;
    for (var j = 0u; j < 64u; j++) { for (var i = 0u; i < 9u; i++) { r[i] += acc[j][i]; } }
    let A = vec3f(PI, 2.0 * PI / 3.0, PI / 4.0);
    let eye = eyeGain(r[0]);
    for (var i = 0u; i < 9u; i++) {
      let a = select(select(A.z, A.y, i < 4u), A.x, i == 0u);
      shOut[i] = vec4f(r[i] * a * eye, 0.0);
    }
    probe[0] = vec4f(cover(P_sun().xyz), cover(P_moon().xyz), 0.0, 1.0);
    probe[1] = vec4f(r[0], 0.0);
  }
}

/** Mean cloud transmittance over a disc a little wider than the sun. */
fn cover(dir: vec3f) -> f32 {
  let y = max(dir.y, 0.01);
  let d = normalize(vec3f(dir.x, y, dir.z));
  let t = normalize(cross(d, vec3f(0.0, 0.0, 1.0) + vec3f(0.0, 0.001, 0.0)));
  let b = cross(d, t);
  var s = 0.0;
  var w = 0.0;
  for (var i = 0; i < 24; i++) {
    let r = sqrt((f32(i) + 0.5) / 24.0);
    let a = f32(i) * 2.3999632;
    let q = d + (t * cos(a) + b * sin(a)) * r * 0.022;
    let uv = skyUV(q);
    let k = exp(-r * r * 2.0);
    s += k * textureLoad(mapTex, vec2i(clamp(uv, vec2f(0.0), vec2f(0.9999)) * 1024.0), 1).a;
    w += k;
  }
  return s / w;
}
