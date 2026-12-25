// What a ray meets below ground.
struct MatRec { color: vec3f, rough: f32, emis: vec3f, metal: f32, layer: i32, texSize: f32, flags: u32, misc: f32 }
var<storage, read> mats: array<MatRec>;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
fn skyAt(d: vec3f, lod: f32) -> vec3f { return textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(d.x, max(d.y, 0.002), d.z))), lod).rgb; }
/** Out into the street. */
fn openAir(ro: vec3f, rd: vec3f) -> vec3f { if (mLight[0].x > 1.5) { return mLight[1].rgb; } if (rd.y < 0.02) { return frame.amb.rgb * 0.3; } if (traceAny(ro, rd, 300.0)) { return frame.amb.rgb * 0.4; } return skyAt(rd, 4.0); }
/** `lamps`: how much of the lamps themselves counts, because their light is worked out without rays. */
fn shadeBelow(h: Hit, ro: vec3f, rd: vec3f, lamps: f32) -> vec3f {
  if (h.prim == NO_HIT) { return openAir(ro, rd); } let p = ro + rd * h.t; if (p.y > 0.3 && mLight[0].x < 1.5) { return openAir(ro, rd); }
  let pr = mPrims[h.prim]; var n = normalize(cross(pr.e1, pr.e2)); if (dot(n, rd) > 0.0) { n = -n; } let m = mats[pr.flags >> 4u];
  if (pr.aux == 1u) { return mix(vec3f(0.3), m.emis, lamps) * step(1e-3, lamps); }
  let e = rowsAt(p + n * 0.03, n) / PI; return m.color * (1.0 - 0.6 * m.metal) * (e + 0.22 * lum(e)) + m.emis;
}
fn shadeCar(part: i32, p: vec3f, lit: f32) -> vec3f { return rowsAt(p, vec3f(0.0, 1.0, 0.0)) * select(0.1, 0.03, part == 1) + 0.02 * lit; }
