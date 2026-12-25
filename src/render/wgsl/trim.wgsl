//VERTEX
#include "frame"
struct TrimRec { p0: vec2f, dir: vec2f, len: f32, y: f32, h: f32, depth: f32, off_: f32, b: u32, kind: u32, seed: u32 }
var<storage, read> trims: array<TrimRec>;
uniform firstTrim: f32;
uniform reliefRange: f32; // metres per pixel at which the relief has sunk into the wall
attribute aPos: vec3f;
varying vW: vec3f;
varying vL: vec3f;
varying @interpolate(flat, either) vF: u32;
varying @interpolate(flat, either) vI: u32;
varying @interpolate(flat, either) vS: f32;
// Local box coordinates: x along the wall, y up, z away from the wall. Quads 0-2 are the box faces turned towards the
// camera, 3-5 the railing of a balcony (front, left, right). `kind` also holds how the box meets its neighbours round the
// corners and how its depth changes along the wall, see `kindWord` in src/world/trim.ts.
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let id = u32(uniform.firstTrim) + pcInstanceIndex; let t = trims[id]; let q = u32(input.aPos.z + 0.5); let a = input.aPos.xy;
  let N = vec2f(-t.dir.y, t.dir.x); let mid = t.p0 + t.dir * t.len * 0.5; let eye = frame.camPos.xyz;
  let near = clamp(dot(eye.xz - t.p0, t.dir), 0.0, t.len); let c = t.p0 + t.dir * near; let dist = length(vec3f(c.x - eye.x, clamp(eye.y, t.y, t.y + t.h) - eye.y, c.y - eye.z));
  let px = dist * 2.0 * frame.camFwd.w * frame.res.w; let show = 1.0 - smoothstep(uniform.reliefRange * 0.65, uniform.reliefRange, px);
  let D0 = t.depth * show; let D1 = D0 * f32(t.kind >> 24u) / 64.0; let m0 = f32(i32(t.kind << 16u) >> 24u) / 32.0; let m1 = f32(i32(t.kind << 8u) >> 24u) / 32.0; let join0 = (t.kind & 8u) != 0u; let join1 = (t.kind & 16u) != 0u; let bare = (t.kind & 32u) != 0u;
  let toCam = vec3f(dot(eye.xz - t.p0, t.dir), eye.y - t.y, dot(eye.xz - t.p0, N));
  var l = vec3f(0.0); var f = 0u;
  switch (q) {
    case 0u: { l = vec3f(mix(-m0 * D0, t.len + m1 * D1, a.x), a.y * t.h, mix(D0, D1, a.x)); f = 0u; }
    case 1u: { let top = toCam.y > t.h * 0.5; l = vec3f(mix(-m0 * D0 * a.y, t.len + m1 * D1 * a.y, a.x), select(0.0, t.h, top), a.y * mix(D0, D1, a.x)); f = select(2u, 1u, top); }
    case 2u: { let right = toCam.x > t.len * 0.5; if (select(!join0, !join1, right)) { l = vec3f(select(0.0, t.len, right), a.y * t.h, a.x * select(D0, D1, right)); } f = select(3u, 4u, right); }
    case 3u: { let e = 0.06 * show; l = vec3f(mix(select(0.05, -m0 * (D0 - e), join0), t.len + select(-0.05, m1 * (D1 - e), join1), a.x), t.h + a.y * 1.07, mix(D0, D1, a.x) - e); f = 5u; }
    case 4u: { if (!join0) { l = vec3f(0.05, t.h + a.y * 1.07, a.x * (D0 - 0.06 * show)); } f = 6u; }
    default: { if (!join1) { l = vec3f(t.len - 0.05, t.h + a.y * 1.07, a.x * (D1 - 0.06 * show)); } f = 7u; }
  }
  if (show <= 0.0 || (bare && q > 2u)) { l = vec3f(0.0); }
  let p = t.p0 + t.dir * l.x + N * (l.z + t.off_ + 0.004); let w = vec3f(p.x, t.y + l.y, p.y); _ = mid;
  o.position = frame.viewProj * onLand(w); o.vW = w; o.vL = l; o.vF = f; o.vI = id; o.vS = show; return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "texinfo"
#include "facade"
#include "weather"
#include "gbuffer"
struct TrimRec { p0: vec2f, dir: vec2f, len: f32, y: f32, h: f32, depth: f32, off_: f32, b: u32, kind: u32, seed: u32 }
var<storage, read> trims: array<TrimRec>;
varying vW: vec3f;
varying vL: vec3f;
varying @interpolate(flat, either) vF: u32;
varying @interpolate(flat, either) vI: u32;
varying @interpolate(flat, either) vS: f32;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let t = trims[input.vI]; let B = bldgs[t.b]; let w = input.vW; let l = input.vL; let f = input.vF; let dwx = dpdx(w) * finer(); let dwy = dpdy(w) * finer(); let fp = length(abs(dwx) + abs(dwy)) * 0.7;
  let lx = dpdx(l) * finer(); let ly = dpdy(l) * finer(); let rnd = noise1(vec2u(input.position.xy), frame.count.x, 29u);
  let T = vec3f(t.dir.x, 0.0, t.dir.y); let N = vec3f(-t.dir.y, 0.0, t.dir.x); let L = frame.keyDir.xyz; let lz = dot(L, N);
  let slope = t.depth * (f32(t.kind >> 24u) / 64.0 - 1.0) / max(t.len, 0.1); let out = normalize(N - T * slope); let kind = t.kind & 7u;
  var n = out; if (f == 1u) { n = vec3f(0.0, 1.0, 0.0); } else if (f == 2u) { n = vec3f(0.0, -1.0, 0.0); } else if (f == 3u || f == 6u) { n = -T; } else if (f == 4u || f == 7u) { n = T; }
  let toCam = frame.camPos.xyz - w; if (f >= 5u && dot(n, toCam) < 0.0) { n = -n; }
  var s = Surf(unpackRgb(B.trim), 0.6, n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
  let st = storeyOf(B);
  if (kind <= 1u) {
    if (f >= 5u) { // railing
      let along = select(l.z, l.x, f == 5u); let ax = select(lx.z, lx.x, f == 5u); let ay = select(ly.z, ly.x, f == 5u); let fx = max(abs(ax) + abs(ay), 0.001); let fy = max(abs(lx.y) + abs(ly.y), 0.001);
      let h = l.y - t.h; let rail = boxcov(h, 1.02, 1.07, fy, 100.0);
      if (kind == 0u) { // glass panels between slim posts
        let post = boxcov(fract(along / 1.35) * 1.35, 0.0, 0.045, fx, 1.35); let foot = boxcov(h, 0.0, 0.05, fy, 100.0);
        let solid = (B.skin & 7u) == 5u; if (rnd < max(max(rail, post), foot) && !solid) { s.albedo = mix(vec3f(0.42, 0.43, 0.44), unpackRgb(B.trim), 0.35); s.rough = 0.35; s.metal = 0.6; }
        else { s = guardSurf(B, t.seed, vec2f(along, h), max(fx, fy), normalize(n + (vec3f(hash1(t.seed, 5u), hash1(t.seed, 6u), hash1(t.seed, 7u)) - 0.5) * 0.02), vec2f(dot(w, T), t.y + t.h)); }
      } else { // steel pickets
        let bar = boxcov(fract(along / 0.115) * 0.115, 0.0, 0.018, fx, 0.115); let low = boxcov(h, 0.08, 0.115, fy, 100.0); if (rnd >= max(max(rail, bar), low)) { discard; }
        s.albedo = select(vec3f(0.05), unpackRgb(B.trim), hash1(B.info >> 16u, 82u) > 0.5); s.rough = 0.45; s.metal = 0.3;
      }
    } else { // concrete slab
      let c = pbr(T_concrete, select(vec2f(dot(w, T), w.y), w.xz, f == 1u || f == 2u), select(vec2f(dot(dwx, T), dwx.y), dwx.xz, f == 1u || f == 2u), select(vec2f(dot(dwy, T), dwy.y), dwy.xz, f == 1u || f == 2u), 0.0);
      let paint = unpackRgb(slabPaint(B)); s.albedo = paint * mix(vec3f(1.0), c.tint, 0.6); s.rough = c.rough;
      if (f == 2u) { s.ao = mix(0.5, 0.85, sat(l.z / max(t.depth, 0.1))); s.albedo = mix(s.albedo, vec3f(0.6), 0.5); }
      else if (f == 1u) { s.ao = mix(0.55, 0.9, sat(l.z / max(t.depth, 0.1))); s.sun = 1.0 - smoothstep(-0.05, 0.05, t.depth - (l.z + st.F * lz / max(L.y, 0.02))) * step(0.0, lz); }
      else { s.albedo *= 1.0 - 0.25 * smoothstep(0.4, 0.8, fbm2(vec2f(dot(w, T) * 2.0, w.y * 0.3))); }
    }
  } else if (kind == 2u || kind == 4u || kind == 6u) { // cornices and courses: painted metal or stone
    let c = pbr(T_limestone, vec2f(dot(w, T), w.y), vec2f(dot(dwx, T), dwx.y), vec2f(dot(dwy, T), dwy.y), 0.0); let r = hash1(B.info >> 16u, 84u);
    s.albedo = select(mix(vec3f(0.42, 0.385, 0.325), unpackRgb(B.trim), 0.35), unpackRgb(B.trim), r > 0.55) * mix(vec3f(1.0), c.tint, 0.8); s.rough = 0.75;
    if (f == 0u) {
      let v = l.y / t.h;
      if (kind == 2u) { s.n = normalize(n + vec3f(0.0, mix(-0.9, 0.5, smoothstep(0.15, 0.75, v)), 0.0)); s.ao = mix(0.75, 1.0, v); }
      else if (t.h > 0.3) { let k = 1.0 - smoothstep(0.06, 0.2, fp); let d = f32(fract(l.x / 0.36) < 0.52) * step(0.25, v); s.albedo *= mix(0.8, 0.45 + 0.55 * d, k); s.ao = mix(0.55, 0.9, 1.0 - v * 0.6); }
    } else if (f == 2u) { s.ao = 0.5; } else if (f == 1u) { s.albedo *= 0.75; }
  } else if (kind == 7u) { s.albedo = unpackRgb(B.tone2); s.rough = 0.5; if (f == 2u) { s.ao = 0.6; } }
  else if (kind == 3u) { s.albedo = unpackRgb(B.trim); s.rough = 0.38; s.metal = 0.45; if ((B.info & 15u) == 2u) { s.albedo = vec3f(0.013); } }
  else { // piers take the wall's own material
    gTidy = tidyAt(t.p0); let u = l.x + select(0.0, l.z, f >= 3u) + dot(t.p0, t.dir); s = cladding(B.info & 15u, B, B.info >> 16u, u, w.y, vec2f(dot(dwx, T) + dot(dwx, N), dwx.y), vec2f(dot(dwy, T) + dot(dwy, N), dwy.y), vec2f(fp)); let nn = s.n; let side = normalize(cross(vec3f(0.0, 1.0, 0.0), n));
    s.n = normalize(side * nn.x + vec3f(0.0, nn.y, 0.0) + n * nn.z);
  }
  s = applyWeather(s, w, s.n, select(1.0, 0.3, f == 2u), fp);
  return writeSurf(s, s.n, velocityOf(w, w));
}
