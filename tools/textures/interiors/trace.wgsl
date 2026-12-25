// Progressive path tracer for the window interiors. One dispatch adds one sample per pixel.
// Next-event estimation with resampled light picking on rough lobes, plain BSDF sampling on sharp ones (each kind of
// light transport is counted exactly once), thin glass, translucent shades, cone-limited spot emission.

struct U {
  size: u32, frame: u32, maxBounce: u32, nLights: u32,
  room: vec3f, clampI: f32,
  ambient: vec3f, ris: u32,
  eye: vec3f, hide: u32, // hide: bit k set = the camera does not see things of zone k (they still cast shadows and light)
}
struct Node { amin: vec3f, l: u32, amax: vec3f, r: u32, bmin: vec3f, p0: u32, bmax: vec3f, p1: u32 }
struct Tri { v0: vec3f, mat: u32, e1: vec3f, p0: u32, e2: vec3f, p1: u32 }
struct Attr { n0: u32, n1: u32, n2: u32, p0: u32, uv01: vec4f, uv2: vec2f, p1: vec2f }
struct Mat { base: vec3f, rough: f32, emit: vec3f, metal: f32, rect: vec4f, layer: i32, inv: f32, bump: f32, flags: u32, trans: f32, b0: f32, b1: f32, roughMean: f32 }
struct Light { v0: vec3f, area: f32, e1: vec3f, prob: f32, e2: vec3f, other: u32, n: vec3f, mat: u32, uv01: vec4f, uv2: vec2f, pdf: f32, p1: f32 }

@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> nodes: array<Node>;
@group(0) @binding(2) var<storage, read> tris: array<Tri>;
@group(0) @binding(3) var<storage, read> attrs: array<Attr>;
@group(0) @binding(4) var<storage, read> mats: array<Mat>;
@group(0) @binding(5) var<storage, read> lights: array<Light>;
@group(0) @binding(6) var<storage, read_write> accum: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> aov: array<vec4f>;
@group(0) @binding(8) var atlas: texture_2d<f32>;
@group(0) @binding(9) var layC: texture_2d_array<f32>;
@group(0) @binding(10) var layN: texture_2d_array<f32>;
@group(0) @binding(11) var smp: sampler;

const PI = 3.14159265;
const GLASS = 1u;   // thin, see-through
const ART = 2u;     // colour from the painted atlas
const EMTEX = 4u;   // emission multiplied by the painted atlas
const SWAP = 8u;    // layer rotated by a quarter turn
const TWOSIDED = 16u; // emits both ways
const BEAM = 32u;   // cone-limited emission
const LAMP = 64u;   // nothing but a light: the path ends here
const DAY = 128u;   // a skylight or a window at the back: daylight of brightness b0 comes in here
const THIN = 256u;  // leaves: a cloud of them is not one thick thing
const GLASSBIT = 0x80000000u;
const MATBITS = 0x0fffffffu; // bits 28, 29: zone (0 room, 1 in front, 2 fixed to the walls)

var<private> seed: u32;
fn rnd() -> f32 {
  seed = seed * 747796405u + 2891336453u;
  let w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  return f32((w >> 22u) ^ w) * 2.3283064e-10;
}
fn hash2(a: u32, b: u32) -> u32 {
  var x = (a * 0x9E3779B9u) ^ ((b + 0x7F4A7C15u) * 0x85EBCA6Bu);
  x ^= x >> 16u; x *= 0x7FEB352Du; x ^= x >> 15u; x *= 0x846CA68Bu; x ^= x >> 16u;
  return x;
}
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn oct(p: u32) -> vec3f {
  let e = unpack2x16snorm(p); var v = vec3f(e, 1.0 - abs(e.x) - abs(e.y));
  let t = max(-v.z, 0.0);
  v.x += select(t, -t, v.x >= 0.0); v.y += select(t, -t, v.y >= 0.0);
  return normalize(v);
}
fn basis(n: vec3f) -> mat3x3f {
  let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (s + n.z); let b = n.x * n.y * a;
  return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n);
}

// ---- traversal
struct Hit { t: f32, tri: u32, u: f32, v: f32 }
fn boxHit(mn: vec3f, mx: vec3f, ro: vec3f, inv: vec3f, t: f32) -> f32 {
  let a = (mn - ro) * inv; let b = (mx - ro) * inv; let lo = min(a, b); let hi = max(a, b);
  let n = max(max(lo.x, lo.y), max(lo.z, 0.0)); let f = min(min(hi.x, hi.y), min(hi.z, t));
  return select(1e30, n, n <= f);
}
fn safeInv(d: vec3f) -> vec3f { return 1.0 / select(d, vec3f(1e-8), abs(d) < vec3f(1e-8)); }
var<private> gHide: u32 = 0u;
fn trace(ro: vec3f, rd: vec3f, tmax: f32) -> Hit {
  var h = Hit(tmax, 0xffffffffu, 0.0, 0.0);
  let inv = safeInv(rd);
  var stack: array<u32, 56>; var sp = 0; var cur = 0u;
  loop {
    if ((cur & 0x80000000u) == 0u) {
      let n = &nodes[cur];
      let ta = boxHit((*n).amin, (*n).amax, ro, inv, h.t); let tb = boxHit((*n).bmin, (*n).bmax, ro, inv, h.t);
      let l = (*n).l; let r = (*n).r;
      if (ta < 1e29 && tb < 1e29) {
        if (ta <= tb) { cur = l; stack[sp] = r; } else { cur = r; stack[sp] = l; }
        sp = min(sp + 1, 55); continue;
      }
      if (ta < 1e29) { cur = l; continue; }
      if (tb < 1e29) { cur = r; continue; }
    } else {
      let cnt = (cur >> 24u) & 127u; let first = cur & 0xffffffu;
      for (var i = first; i < first + cnt; i++) {
        let e1 = tris[i].e1; let e2 = tris[i].e2; let p = cross(rd, e2); let det = dot(e1, p);
        if (abs(det) < 1e-14) { continue; }
        let id = 1.0 / det; let s = ro - tris[i].v0; let uu = dot(s, p) * id; if (uu < 0.0 || uu > 1.0) { continue; }
        let q = cross(s, e1); let vv = dot(rd, q) * id; if (vv < 0.0 || uu + vv > 1.0) { continue; }
        let t = dot(e2, q) * id;
        if (t > 1e-5 && t < h.t && ((gHide >> ((tris[i].mat >> 28u) & 3u)) & 1u) == 0u) { h = Hit(t, i, uu, vv); }
      }
    }
    if (sp == 0) { break; }
    sp--; cur = stack[sp];
  }
  return h;
}
/** Transmittance towards a light: 0 when blocked, tinted by thin glass on the way. */
fn visible(ro: vec3f, rd: vec3f, dist: f32) -> vec3f {
  var tr = vec3f(1.0);
  let inv = safeInv(rd);
  var stack: array<u32, 56>; var sp = 0; var cur = 0u;
  loop {
    if ((cur & 0x80000000u) == 0u) {
      let n = &nodes[cur];
      let ta = boxHit((*n).amin, (*n).amax, ro, inv, dist); let tb = boxHit((*n).bmin, (*n).bmax, ro, inv, dist);
      let l = (*n).l; let r = (*n).r;
      if (ta < 1e29 && tb < 1e29) {
        if (ta <= tb) { cur = l; stack[sp] = r; } else { cur = r; stack[sp] = l; }
        sp = min(sp + 1, 55); continue;
      }
      if (ta < 1e29) { cur = l; continue; }
      if (tb < 1e29) { cur = r; continue; }
    } else {
      let cnt = (cur >> 24u) & 127u; let first = cur & 0xffffffu;
      for (var i = first; i < first + cnt; i++) {
        let e1 = tris[i].e1; let e2 = tris[i].e2; let p = cross(rd, e2); let det = dot(e1, p);
        if (abs(det) < 1e-14) { continue; }
        let id = 1.0 / det; let s = ro - tris[i].v0; let uu = dot(s, p) * id; if (uu < 0.0 || uu > 1.0) { continue; }
        let q = cross(s, e1); let vv = dot(rd, q) * id; if (vv < 0.0 || uu + vv > 1.0) { continue; }
        let t = dot(e2, q) * id;
        if (t > 1e-5 && t < dist) {
          let mi = tris[i].mat;
          if ((mi & GLASSBIT) == 0u) { return vec3f(0.0); }
          let c = abs(dot(normalize(cross(e1, e2)), rd)); let f = 0.04 + 0.96 * pow(1.0 - c, 5.0);
          tr *= mats[mi & MATBITS].base * (1.0 - f) / (1.0 + f);
          if (max(tr.x, max(tr.y, tr.z)) < 0.003) { return vec3f(0.0); }
        }
      }
    }
    if (sp == 0) { break; }
    sp--; cur = stack[sp];
  }
  return tr;
}

// ---- shading
struct Surf { p: vec3f, n: vec3f, ng: vec3f, base: vec3f, rough: f32, metal: f32, trans: f32, emit: vec3f, day: f32, flags: u32, front: bool }

fn atlasAt(rect: vec4f, uv: vec2f) -> vec3f {
  let k = clamp(uv, vec2f(0.002), vec2f(0.998));
  return textureSampleLevel(atlas, smp, rect.xy + vec2f(k.x, 1.0 - k.y) * rect.zw, 0.0).rgb;
}
fn beam(m: Mat, c: f32) -> f32 {
  if ((m.flags & BEAM) == 0u) { return 1.0; }
  return 0.02 + 0.98 * smoothstep(m.b1, m.b0, c);
}

fn surface(h: Hit, ro: vec3f, rd: vec3f) -> Surf {
  var s: Surf;
  let t = tris[h.tri]; let a = attrs[h.tri]; let m = mats[t.mat & MATBITS]; let w = 1.0 - h.u - h.v;
  s.p = t.v0 + t.e1 * h.u + t.e2 * h.v;
  s.ng = normalize(cross(t.e1, t.e2)); s.front = dot(s.ng, rd) < 0.0;
  if (!s.front) { s.ng = -s.ng; }
  var n = normalize(oct(a.n0) * w + oct(a.n1) * h.u + oct(a.n2) * h.v);
  if (dot(n, s.ng) < 0.0) { n = -n; }
  let uv = a.uv01.xy * w + a.uv01.zw * h.u + a.uv2 * h.v;
  s.base = m.base; s.rough = m.rough; s.metal = m.metal; s.trans = m.trans; s.flags = m.flags;
  s.emit = vec3f(0.0); s.day = select(0.0, m.b0, (m.flags & DAY) != 0u && s.front);
  if (any(m.emit > vec3f(0.0)) && (s.front || (m.flags & TWOSIDED) != 0u)) {
    s.emit = m.emit * beam(m, -dot(rd, s.ng));
    if ((m.flags & EMTEX) != 0u) { s.emit *= atlasAt(m.rect, uv); }
  }
  if ((m.flags & ART) != 0u) { s.base *= atlasAt(m.rect, uv); }
  if (m.layer >= 0) {
    var tuv = vec2f(uv.x, -uv.y) * m.inv; if ((m.flags & SWAP) != 0u) { tuv = vec2f(uv.y, uv.x) * m.inv; }
    let c = textureSampleLevel(layC, smp, tuv, m.layer, 0.0).rgb; let q = textureSampleLevel(layN, smp, tuv, m.layer, 0.0).rgb;
    s.base = min(s.base * c, vec3f(0.92));
    s.rough = clamp(s.rough * (1.0 + 0.8 * (q.z - m.roughMean) / max(0.1, m.roughMean)), 0.03, 1.0);
    if (m.bump > 0.0) {
      let d1 = a.uv01.zw - a.uv01.xy; let d2 = a.uv2 - a.uv01.xy; let det = d1.x * d2.y - d1.y * d2.x;
      if (abs(det) > 1e-14) {
        var T = (t.e1 * d2.y - t.e2 * d1.y) / det; var B = (t.e2 * d1.x - t.e1 * d2.x) / det;
        T = normalize(T - n * dot(T, n)); B = normalize(B - n * dot(B, n));
        let k = (q.xy * 2.0 - 1.0) * m.bump;
        if ((m.flags & SWAP) != 0u) { n = normalize(n + B * k.x - T * k.y); } else { n = normalize(n + T * k.x + B * k.y); }
      }
    }
  }
  // keep the shading normal on the visible side
  let nv = dot(n, -rd);
  if (nv < 0.02) { n = normalize(n + (0.02 - nv) * -rd); }
  s.n = n;
  return s;
}

fn ggxD(nh: f32, a2: f32) -> f32 { let d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
fn visG(nl: f32, nv: f32, a2: f32) -> f32 { return 0.5 / max(1e-5, nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2)); }
fn g1(nv: f32, a2: f32) -> f32 { return 2.0 * nv / max(1e-5, nv + sqrt(a2 + (1.0 - a2) * nv * nv)); }
fn fresnel(f0: vec3f, c: f32, rough: f32) -> vec3f { let g = max(vec3f(1.0 - rough), f0); return f0 + (g - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
fn sampleVndf(v: vec3f, a: f32) -> vec3f {
  let vh = normalize(vec3f(a * v.x, a * v.y, v.z)); let phi = 2.0 * PI * rnd();
  let z = (1.0 - rnd()) * (1.0 + vh.z) - vh.z; let r = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
  let c = vec3f(r * cos(phi), r * sin(phi), z) + vh;
  return normalize(vec3f(a * c.x, a * c.y, max(1e-6, c.z)));
}
fn cosDir(n: vec3f) -> vec3f { let z = 1.0 - 2.0 * rnd(); let r = sqrt(max(0.0, 1.0 - z * z)); let p = 2.0 * PI * rnd(); return normalize(n + 0.999 * vec3f(r * cos(p), r * sin(p), z)); }

/** Direct light on one chosen lobe: pick among `ris` candidates by unshadowed contribution, then one shadow ray. */
fn direct(s: Surf, wo: vec3f, spec: bool, rough: f32, f0: vec3f) -> vec3f {
  if (u.nLights == 0u) { return vec3f(0.0); }
  var best = vec3f(0.0); var bestP = 0.0; var sum = 0.0; var dir = vec3f(0.0); var dist = 0.0;
  let a2 = max(1e-4, rough * rough * rough * rough); let nv = max(1e-4, dot(s.n, wo));
  for (var i = 0u; i < u.ris; i++) {
    let r = rnd() * f32(u.nLights); var li = min(u32(r), u.nLights - 1u);
    if (fract(r) >= lights[li].prob) { li = lights[li].other; }
    let L = lights[li]; let q = sqrt(rnd()); let b1 = q * (1.0 - rnd()); let b0 = 1.0 - q; let bu = b1; let bv = 1.0 - b0 - b1;
    var d = L.v0 + L.e1 * bu + L.e2 * bv - s.p; let r2 = max(1e-5, dot(d, d)); let len = sqrt(r2); d /= len;
    let m = mats[L.mat]; var cl = dot(L.n, -d); if ((m.flags & TWOSIDED) != 0u) { cl = abs(cl); }
    if (cl <= 0.0) { continue; }
    let nl = dot(s.n, d); let gl = dot(s.ng, d); var f = vec3f(0.0);
    if (spec) {
      if (nl <= 0.0 || gl <= 0.0) { continue; }
      let hv = normalize(wo + d); let nh = clamp(dot(s.n, hv), 0.0, 1.0);
      f = fresnel(f0, clamp(dot(wo, hv), 0.0, 1.0), rough) * (ggxD(nh, a2) * visG(nl, nv, a2) * nl);
    } else {
      if (nl > 0.0 && gl > 0.0) { f = s.base * ((1.0 - s.trans) * nl / PI); } else if (nl < 0.0 && gl < 0.0) { f = s.base * (s.trans * -nl / PI); } else { continue; }
    }
    var le = m.emit * beam(m, cl);
    if ((m.flags & EMTEX) != 0u) { le *= atlasAt(m.rect, L.uv01.xy * b0 + L.uv01.zw * bu + L.uv2 * bv); }
    let c = f * le * (cl / r2); let p = lum(c); if (p <= 0.0) { continue; }
    let wgt = p / L.pdf; sum += wgt;
    if (rnd() * sum < wgt) { best = c; bestP = p; dir = d; dist = len; }
  }
  if (bestP <= 0.0) { return vec3f(0.0); }
  let side = select(-1.0, 1.0, dot(s.ng, dir) > 0.0);
  let vis = visible(s.p + s.ng * (side * 4e-4), dir, dist - 1e-3);
  return best * vis * (sum / (f32(u.ris) * bestP));
}

fn limit(c: vec3f, b: u32) -> vec3f { if (b == 0u) { return c; } let l = max(c.x, max(c.y, c.z)); return c * min(1.0, u.clampI / max(l, 1e-6)); }

/** Daylight that comes in through the shop window: bright above, the street below; only through the glass itself. */
var<private> gSky: f32 = 0.0;
fn street(ro: vec3f, rd: vec3f) -> f32 {
  let y = ro.y - rd.y * (ro.z / rd.z);
  // shop windows end at 3.2 m; the halls of the big buildings are glass from the floor to just under the ceiling
  let tall = u.room.y > 4.9; let low = select(0.35, 0.1, tall); let top = select(3.2, u.room.y - 0.5, tall);
  return mix(0.34, 1.0, smoothstep(-0.05, 0.55, rd.y)) * smoothstep(low - 0.05, low + 0.05, y) * smoothstep(top + 0.05, top - 0.05, y);
}
fn path(ro0: vec3f, rd0: vec3f, i: u32) -> vec3f {
  var ro = ro0; var rd = rd0; var T = vec3f(1.0); var L = vec3f(0.0);
  var direct_ = true;  // may emission be counted at the next hit?
  var soft = 0u;       // diffuse bounces so far
  var first = true; var way = 0.0;
  for (var b = 0u; b < u.maxBounce + 6u; b++) {
    let h = trace(ro, rd, 1e9);
    if (h.tri == 0xffffffffu) { if (rd.z > 0.0) { L += limit(T * u.ambient, soft); if (soft > 0u) { gSky += min(lum(T), 4.0) * street(ro, rd); } } break; }
    var s = surface(h, ro, rd); let wo = -rd;
    if (direct_) { L += limit(T * s.emit, soft); }
    if (s.day > 0.0) { gSky += min(lum(T), 4.0) * s.day; }
    if ((s.flags & GLASS) != 0u) {
      let c = abs(dot(s.n, rd)); let f = 0.04 + 0.96 * pow(1.0 - c, 5.0); let R = 2.0 * f / (1.0 + f);
      if (soft == 0u && rnd() < R) { if (first) { first = false; var o2 = s.p - s.ng * 4e-4; var w2 = way + h.t; var hue = T * s.base; for (var k = 0u; k < 12u; k++) { let h2 = trace(o2, rd, 1e9); if (h2.tri == 0xffffffffu) { break; } let s2 = surface(h2, o2, rd); w2 += h2.t; if ((s2.flags & GLASS) == 0u) { aov[i * 3u] += vec4f((s2.base + min(s2.emit, vec3f(1.0))) * hue, w2); aov[i * 3u + 1u] += vec4f(s2.n, 0.0); break; } hue *= s2.base; o2 = s2.p - s2.ng * 4e-4; } gHide = 0u; } rd = reflect(rd, s.n); ro = s.p + s.ng * 4e-4; direct_ = true; }
      else { T *= s.base * select(1.0, 1.0 - R, soft > 0u); ro = s.p - s.ng * 4e-4; way += h.t; }
      continue;
    }
    if (first) { first = false; gHide = 0u; aov[i * 3u] += vec4f((s.base + min(s.emit, vec3f(1.0))) * T, way + h.t); aov[i * 3u + 1u] += vec4f(s.n, 0.0); }
    if ((s.flags & LAMP) != 0u) { break; }
    var rough = max(s.rough, 0.02); if (soft > 0u) { rough = max(rough, 0.35); }
    let f0 = mix(vec3f(0.04), s.base, s.metal); let nv = clamp(dot(s.n, wo), 1e-3, 1.0);
    let F = fresnel(f0, nv, rough); let dl = lum(s.base) * (1.0 - s.metal);
    var ps = lum(F) / max(1e-4, lum(F) + (1.0 - lum(F)) * dl); ps = clamp(ps, 0.06, 0.94);
    if (s.metal > 0.99) { ps = 1.0; }
    if (rnd() < ps) {
      T /= ps;
      let sharp = rough < 0.16;
      if (!sharp) { L += limit(T * direct(s, wo, true, rough, f0), b); }
      let a = rough * rough; let B = basis(s.n); let vl = wo * B;
      let hl = sampleVndf(normalize(vec3f(vl.xy, max(1e-3, vl.z))), a); let hw = B * hl;
      rd = reflect(-wo, hw); let nl = dot(s.n, rd);
      if (nl <= 0.0 || dot(s.ng, rd) <= 0.0) { break; }
      T *= fresnel(f0, clamp(dot(wo, hw), 0.0, 1.0), rough) * g1(nl, a * a);
      direct_ = sharp; ro = s.p + s.ng * 4e-4;
      if (!sharp) { soft++; }
    } else {
      T *= (1.0 - F) * (1.0 - s.metal) / (1.0 - ps);
      L += limit(T * direct(s, wo, false, 1.0, f0), b);
      T *= s.base; direct_ = false; soft++;
      if (s.trans > 0.0 && rnd() < s.trans) { rd = cosDir(-s.n); if (dot(rd, s.ng) >= 0.0) { break; } ro = s.p - s.ng * 4e-4; }
      else { rd = cosDir(s.n); if (dot(rd, s.ng) <= 0.0) { break; } ro = s.p + s.ng * 4e-4; }
    }
    if (soft >= u.maxBounce) { break; }
    if (b > 2u) { let q = clamp(max(T.x, max(T.y, T.z)), 0.05, 0.97); if (rnd() > q) { break; } T /= q; }
  }
  return L;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(u.size))) { return; }
  let i = id.y * u.size + id.x;
  seed = hash2(i, u.frame * 7919u + 17u);
  // tent filter one pixel wide on each side
  let a = rnd(); let b = rnd(); let j = vec2f(a + b - 1.0, rnd() + rnd() - 1.0) * 0.85;
  let uv = clamp((vec2f(id.xy) + 0.5 + j) / f32(u.size), vec2f(0.0004), vec2f(0.9996));
  let p = vec3f(uv.x * u.room.x, (1.0 - uv.y) * u.room.y, 0.0);
  // start a little in front of the window: beams, mouldings and skirtings run on past it, so none shows a cut end
  let dir = normalize(p - u.eye);
  if (u.frame == 0u) { // how far behind the window the middle of this pixel lies: one exact ray, because an average of two depths is neither
    let q = vec3f((f32(id.x) + 0.5) / f32(u.size) * u.room.x, (1.0 - (f32(id.y) + 0.5) / f32(u.size)) * u.room.y, 0.0); let rd = normalize(q - u.eye); var ro = q + rd * (2.2 / rd.z); var z = u.room.z; gHide = u.hide;
    var thin = false; for (var k = 0u; k < 24u; k++) { let h = trace(ro, rd, 1e9); if (h.tri == 0xffffffffu) { break; } ro += rd * (h.t + 4e-4); z = -ro.z; let m = tris[h.tri].mat; if ((m & GLASSBIT) == 0u) { thin = (mats[m & MATBITS].flags & THIN) != 0u; break; } }
    // and how thick the thing is: up to where the ray comes out again; gaps below 12 cm do not count, and behind the box itself there is nothing
    var thick = 8.0; var last = z; for (var k = 0u; k < 12u; k++) { let h = trace(ro, rd, 1e9); if (h.tri == 0xffffffffu) { break; } ro += rd * (h.t + 4e-4); let t = tris[h.tri]; if ((t.mat & GLASSBIT) != 0u) { continue; } if (dot(cross(t.e1, t.e2), rd) < 0.0 && -ro.z - last > 0.12) { thick = last - z; break; } last = -ro.z; }
    aov[i * 3u + 2u].y = clamp(z, 0.0, u.room.z); aov[i * 3u + 2u].z = select(thick, 0.05, thin);
  }
  gHide = u.hide;
  let c = path(p + dir * (2.2 / dir.z), dir, i);
  // the second moment rides along with the normals, so the film knows how noisy each pixel still is
  if (all(c >= vec3f(0.0)) && all(c < vec3f(1e6))) { accum[i] += vec4f(c, 1.0); aov[i * 3u + 1u].w += min(lum(c), 60.0) * min(lum(c), 60.0); aov[i * 3u + 2u].x += gSky; }
}
