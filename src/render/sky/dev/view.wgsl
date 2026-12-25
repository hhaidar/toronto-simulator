#include "api"
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
var outTex: texture_storage_2d<rgba8unorm, write>;
var<storage, read> sh: array<vec4f, 9>;
uniform cam: array<vec4f, 11>;
uniform skyDisc: array<vec4f, 12>;

fn aces(x: vec3f) -> vec3f {
  let a = vec3f(dot(x, vec3f(0.59719, 0.35458, 0.04823)), dot(x, vec3f(0.07600, 0.90834, 0.01566)), dot(x, vec3f(0.02840, 0.13383, 0.83777)));
  let b = (a * (a + 0.0245786) - 0.000090537) / (a * (0.983729 * a + 0.4329510) + 0.238081);
  return clamp(vec3f(dot(b, vec3f(1.60475, -0.53108, -0.07367)), dot(b, vec3f(-0.10208, 1.10813, -0.00605)), dot(b, vec3f(-0.00327, -0.07276, 1.07602))), vec3f(0.0), vec3f(1.0));
}
/** AgX (Troy Sobotka), minimal fit by Benjamin Wrensch, MIT. */
fn agx(v0: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  var v = m * v0;
  v = clamp(log2(max(v, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069));
  v = (v + 12.47393) / (4.026069 + 12.47393);
  let x2 = v * v; let x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  // a touch of punch
  let l = dot(v, vec3f(0.2126, 0.7152, 0.0722));
  v = pow(max(v, vec3f(0.0)), vec3f(1.12));
  v = l + (v - l) * 1.18;
  let mi = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  v = mi * v;
  return pow(clamp(v, vec3f(0.0), vec3f(1.0)), vec3f(2.2));
}
fn srgb(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c < vec3f(0.0031308)); }
fn irr(n: vec3f) -> vec3f { return skyIrradiance(n, sh); }
const NB = 9;
const BC = array<vec3f, 9>(vec3f(-60.0, 45.0, -170.0), vec3f(40.0, 70.0, -230.0), vec3f(110.0, 30.0, -140.0), vec3f(-140.0, 85.0, -260.0), vec3f(170.0, 95.0, -300.0), vec3f(-20.0, 20.0, -110.0), vec3f(230.0, 40.0, -210.0), vec3f(-230.0, 35.0, -200.0), vec3f(0.0, 110.0, -420.0));
const BH = array<vec3f, 9>(vec3f(18.0, 45.0, 18.0), vec3f(22.0, 70.0, 20.0), vec3f(25.0, 30.0, 20.0), vec3f(20.0, 85.0, 20.0), vec3f(24.0, 95.0, 24.0), vec3f(12.0, 20.0, 12.0), vec3f(20.0, 40.0, 25.0), vec3f(25.0, 35.0, 25.0), vec3f(30.0, 110.0, 30.0));
struct Hit { t: f32, n: vec3f, id: i32 }
fn trace(o0: vec3f, d0: vec3f) -> Hit {
  // boxes follow the view yaw so every shot has the same foreground
  let R = mat3x3f(uniform.cam[4].xyz, uniform.cam[5].xyz, uniform.cam[6].xyz);
  let o = o0 * R; let d = d0 * R;
  var h = Hit(1e9, vec3f(0.0, 1.0, 0.0), -1);
  if (d.y < 0.0) { h.t = -o.y / d.y; h.id = 100; }
  for (var i = 0; i < NB; i++) {
    let inv = 1.0 / d;
    let a = (BC[i] - BH[i] - o) * inv; let b = (BC[i] + BH[i] - o) * inv;
    let mn = min(a, b); let mx = max(a, b);
    let t0 = max(max(mn.x, mn.y), mn.z); let t1 = min(min(mx.x, mx.y), mx.z);
    if (t0 < t1 && t0 > 0.001 && t0 < h.t) {
      h.t = t0; h.id = i;
      h.n = R * (-sign(d) * vec3f(f32(t0 == mn.x), f32(t0 == mn.y), f32(t0 == mn.z)));
    }
  }
  return h;
}
fn skyAt(d: vec3f, cone: f32, lod: f32) -> vec3f {
  let m = textureSampleLevel(skyMap, skyMapSampler, skyUV(d), lod);
  return m.rgb + skyDiscs(d, m.a, cone, uniform.skyDisc);
}
fn shadeHit(p: vec3f, d: vec3f, h: Hit) -> vec3f {
  let sunD = uniform.cam[7].xyz;
  let sunC = uniform.cam[9].rgb; let moonC = uniform.cam[10].rgb; let moonD = uniform.cam[8].xyz;
  var alb = vec3f(0.55);
  if (h.id == 100) { alb = mix(vec3f(0.11), vec3f(0.80), uniform.cam[8].w); }
  if (h.id == 5) { alb = vec3f(0.85); }
  if (h.id == 2) { alb = vec3f(0.36, 0.15, 0.10); }
  var vis = 1.0;
  let s = trace(p + h.n * 0.05, sunD); if (s.id >= 0) { vis = 0.0; }
  var c = alb / 3.14159 * (sunC * max(dot(h.n, sunD), 0.0) * vis + moonC * max(dot(h.n, moonD), 0.0) + irr(h.n));
  c += alb * (0.5 - 0.5 * h.n.y) * 0.13 / 3.14159 * (sunC * max(sunD.y, 0.0) * 0.5 + irr(vec3f(0.0, 1.0, 0.0)));
  if (h.id == 100) { let hz = textureSampleLevel(skyMap, skyMapSampler, skyUV(vec3f(d.x, 0.01, d.z)), 4.0).rgb; c = mix(hz, c, exp(-h.t / 9000.0)); }
  return c;
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(outTex));
  let P = uniform.cam[3];
  let q = (vec2f(id.xy) + 0.5) / size * 2.0 - 1.0;
  var col = vec3f(0.0);
  if (P.y > 0.5) {
    let r = length(q);
    if (r < 1.0) {
      let th = r * 1.5707963;
      let a = atan2(q.y, q.x);
      let d = vec3f(sin(th) * cos(a), cos(th), sin(th) * sin(a));
      col = skyAt(d, 1.5707963 / size.x, 0.0);
    }
  } else {
    let asp = size.x / size.y;
    let d = normalize(uniform.cam[0].xyz * q.x * P.x * asp - uniform.cam[1].xyz * q.y * P.x + uniform.cam[2].xyz);
    let o = vec3f(0.0, 1.7, 0.0);
    let pix = 2.0 * P.x / size.y;
    var h = Hit(1e9, vec3f(0.0), -1);
    if (uniform.cam[1].w > 0.5) { h = trace(o, d); }
    else if (d.y < 0.0) { h = Hit(-1.7 / d.y, vec3f(0.0, 1.0, 0.0), 100); }
    if (h.id < 0) { col = skyAt(d, pix * 0.5, 0.0); }
    else {
      let p = o + d * h.t;
      if (h.id == 1 || h.id == 4 || h.id == 8) {
        // curtain wall: Fresnel mirror over a dark interior, mullions
        let r = reflect(d, h.n);
        let f = 0.12 + 0.88 * pow(1.0 - max(dot(-d, h.n), 0.0), 4.0);
        let h2 = trace(p + h.n * 0.05, r);
        var rc = vec3f(0.0);
        if (h2.id < 0) { rc = skyAt(r, 0.004, 0.0); } else { rc = shadeHit(p + r * h2.t, r, h2); }
        col = rc * mix(f, 1.0, 0.25) * vec3f(0.86, 0.93, 0.98) + 0.02 * irr(h.n);
        let g = fract(vec3f(dot(p, uniform.cam[4].xyz) / 3.0, p.y / 3.6, 0.0)); if (g.y < 0.06 || g.x < 0.05) { col = shadeHit(p, d, h) * 0.4; }
      } else { col = shadeHit(p, d, h); }
    }
  }
  col *= P.z;
  let hh = fract(52.9829189 * fract(dot(vec2f(id.xy), vec2f(0.06711056, 0.00583715))));
  var o = aces(col);
  if (P.w > 0.5) { o = agx(col); }
  textureStore(outTex, id.xy, vec4f(srgb(o) + (hh - 0.5) / 255.0, 1.0));
}
