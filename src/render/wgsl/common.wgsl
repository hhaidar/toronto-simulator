const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.0), vec3f(1.0)); }
fn sq(x: f32) -> f32 { return x * x; }
fn pow5(x: f32) -> f32 { let y = x * x; return y * y * x; }
/** False for NaN and infinity. Tests the bits, because shader compilers may assume that NaN never happens. */
fn finite3(c: vec3f) -> bool { return all((bitcast<vec3u>(c) & vec3u(0x7f800000u)) != vec3u(0x7f800000u)); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
/** What kind of surface a pixel shows (CLS_… in the materials), out of the alpha of the first image of the G-buffer; FADED (gbuffer.wgsl) may be added to it. */
fn classOf(a: f32) -> u32 { return u32(a * 255.0 + 0.5) & 15u; }
fn remap(x: f32, a: f32, b: f32, c: f32, d: f32) -> f32 { return c + (d - c) * sat((x - a) / (b - a)); }
fn toLinear(c: vec3f) -> vec3f { return pow(max(c, vec3f(0.0)), vec3f(2.2)); }
fn unpackRgb(p: u32) -> vec3f { return toLinear(vec3f(f32(p & 255u), f32((p >> 8u) & 255u), f32((p >> 16u) & 255u)) / 255.0); }

// ---- hashing -------------------------------------------------------------------------------------------------------
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn hashU2(a: u32, b: u32) -> u32 { return pcg(a ^ pcg(b + 0x9e3779b9u)); }
fn hashU3(a: u32, b: u32, c: u32) -> u32 { return pcg(a ^ pcg(b ^ pcg(c + 0x9e3779b9u))); }
fn uf(h: u32) -> f32 { return f32(h >> 8u) * (1.0 / 16777216.0); }
fn hash2f(p: vec2f) -> f32 { return uf(hashU2(bitcast<u32>(i32(floor(p.x))), bitcast<u32>(i32(floor(p.y))))); }
fn hash1(h: u32, k: u32) -> f32 { return uf(pcg(h + k * 0x9e3779b9u)); }

// (vnoise and fbm2 are in vnoise.wgsl; whatever calls them gets it by itself)

// ---- directions ----------------------------------------------------------------------------------------------------
fn octEncode(n0: vec3f) -> vec2f {
  let n = n0 / (abs(n0.x) + abs(n0.y) + abs(n0.z));
  let s = select(vec2f(-1.0), vec2f(1.0), n.xz >= vec2f(0.0));
  return select((1.0 - abs(n.zx)) * s, n.xz, n.y >= 0.0);
}
fn octDecode(e: vec2f) -> vec3f {
  var n = vec3f(e.x, 1.0 - abs(e.x) - abs(e.y), e.y);
  let t = max(-n.y, 0.0);
  n.x += select(t, -t, n.x >= 0.0);
  n.z += select(t, -t, n.z >= 0.0);
  return normalize(n);
}
fn onb(n: vec3f) -> mat3x3f {
  let s = select(-1.0, 1.0, n.z >= 0.0);
  let a = -1.0 / (s + n.z); let b = n.x * n.y * a;
  return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n);
}

// ---- sampling noise: 64x64 blue-noise-like interleaved gradient noise with golden-ratio time shift ------------------
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }
/** Did something move on its own? `was`: where it stood on the screen in the last frame, `still`: where it would have been had only the camera moved (before the division by w). */
fn ridesAlong(was: vec2f, still: vec4f, screen: vec2f) -> bool {
  if (still.w < 0.02) { return true; } // it would have been behind the camera
  let d = (was - (still.xy / still.w * vec2f(0.5, -0.5) + 0.5)) * screen; return dot(d, d) > 2.0;
}
fn noise1(px: vec2u, i: u32, salt: u32) -> f32 {
  return fract(ign(vec2f(px) + 5.588238 * f32(i & 63u) + f32(salt) * 23.17) );
}
fn noise2(px: vec2u, i: u32, salt: u32) -> vec2f {
  let h = hashU3(px.x, px.y, salt);
  let base = vec2f(uf(h), uf(pcg(h)));
  return fract(base + f32(i & 1023u) * vec2f(0.75487766, 0.56984029));
}

// ---- BRDF ----------------------------------------------------------------------------------------------------------
fn D_GGX(nh: f32, a: f32) -> f32 { let a2 = a * a; let d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
fn V_Smith(nv: f32, nl: f32, a: f32) -> f32 {
  let k = a * 0.5;
  return 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k));
}
fn F_Schlick(f0: vec3f, vh: f32) -> vec3f { return f0 + (max(vec3f(sat(50.0 * lum(f0))), f0) - f0) * pow5(1.0 - vh); }
/**
 * Class COAT is a rough base under a smooth clear layer: car paint, or blinds and curtains behind window glass. Its G-buffer
 * roughness is that of the clear layer; "metalness" holds the flake content of anything varnished (0..0.25), or the paint of
 * a vehicle (0.25..0.5: flakes in eight steps, and in 128 how much of the clear layer the dirt leaves free; half floats hold
 * just that), or the reflectance of the glass (0.5..1).
 */
fn coatPaint(flake: f32) -> f32 { return sat(flake) * 0.24; }
fn bodyPaint(flake: f32, clear: f32) -> f32 { return 0.25 + (round(sat(flake) * 7.0) * 128.0 + round(sat(clear) * 127.0)) / 4096.0; }
fn coatPane(f0: f32) -> f32 { return 0.5 + sat((f0 - 0.04) / 0.6) * 0.5; }
fn coatF0(m: f32) -> f32 { return select(0.04, 0.04 + (m - 0.5) * 1.2, m >= 0.5); }
fn coatFlake(m: f32) -> f32 { return select(select(sat(m / 0.24), floor((m - 0.25) * 32.0 + 0.001) / 7.0, m >= 0.25), 0.0, m >= 0.5); }
fn isCarPaint(m: f32) -> bool { return m >= 0.25 && m < 0.5; }
fn coatClear(m: f32) -> f32 { return select(1.0, fract((m - 0.25) * 32.0 + 0.001) * 128.0 / 127.0, isCarPaint(m)); }
/** Karis' analytic environment BRDF. */
fn envBRDF(f0: vec3f, rough: f32, nv: f32) -> vec3f {
  let r = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
  let a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  let ab = vec2f(-1.04, 1.04) * a004 + r.zw;
  return f0 * ab.x + ab.y;
}
fn cosineDir(n: vec3f, u: vec2f) -> vec3f {
  let r = sqrt(u.x); let p = TAU * u.y;
  return normalize(onb(n) * vec3f(r * cos(p), r * sin(p), sqrt(max(0.0, 1.0 - u.x))));
}
/** Visible-normal GGX half vector (Dupuy-Benyoub spherical caps), returns the reflected direction. */
fn ggxReflect(v: vec3f, n: vec3f, rough: f32, u: vec2f) -> vec3f {
  let a = max(rough * rough, 0.0005); let m = onb(n);
  let ve = v * m; // to tangent space
  let vh = normalize(vec3f(a * ve.x, a * ve.y, ve.z));
  let phi = TAU * u.x; let z = fma(1.0 - u.y, 1.0 + vh.z, -vh.z);
  let s = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
  let h = vec3f(s * cos(phi), s * sin(phi), z) + vh;
  let hm = normalize(vec3f(a * h.x, a * h.y, max(1e-6, h.z)));
  return m * reflect(-ve, hm);
}

// ---- colour --------------------------------------------------------------------------------------------------------
/** The CN Tower's lights at a height: programmes of a minute and a half each, as the photographs show them: red with white pods, violet, a rainbow that climbs, blue. The stadium's band of light plays along. */
fn towerHue(k: u32, y: f32, t: f32) -> vec3f {
  let pod = (y > 330.0 && y < 348.0) || y > 444.0;
  if (k == 0u) { return select(vec3f(1.0, 0.035, 0.025), vec3f(1.0, 0.94, 0.88), pod); }
  if (k == 1u) { return select(vec3f(0.45, 0.07, 1.0), vec3f(0.84, 0.64, 1.0), pod); }
  if (k == 2u) { let c = sat3(abs(fract(vec3f(fract(t * 0.02 + y * 0.0012)) + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0); return mix(c, vec3f(1.0), 0.1) * (0.65 + 0.35 * sin(y * 0.045 - t * 0.7)); }
  return select(vec3f(0.03, 0.17, 1.0), vec3f(0.76, 0.88, 1.0), pod);
}
fn towerGlow(y: f32, t: f32) -> vec3f { let p = t / 85.0; let k = u32(floor(p)); return mix(towerHue(k % 4u, y, t), towerHue((k + 1u) % 4u, y, t), smoothstep(0.96, 1.0, fract(p))); }

/** What a surface of programmed lamps shows at a point of the world: on The Image Centre at Gould and Bond Street every pane of milky glass has a colour of its own, which drifts slowly round the building; everywhere else the lights of the tower. */
fn ledAt(w: vec3f, t: f32) -> vec3f {
  if (w.x < 450.0 || w.x > 497.0 || w.z < -1112.0 || w.z > -1020.0 || w.y > 20.0) { return towerGlow(w.y, t); }
  let s = floor((w.x - w.z) / 0.9); let v = floor(w.y / 2.4); let h = 0.54 + 0.3 * sin(s * 0.055 + t * 0.045) * sin(s * 0.017 - t * 0.021) + 0.035 * sin(s * 0.31 + v * 1.7 + t * 0.12);
  let c = sat3(abs(fract(vec3f(h) + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0); return mix(c * c, vec3f(1.0), 0.13) * (0.8 + 0.2 * sin(s * 1.9 + v * 2.6 + t * 0.08));
}

fn toYCoCg(c: vec3f) -> vec3f { return vec3f(0.25 * c.r + 0.5 * c.g + 0.25 * c.b, 0.5 * c.r - 0.5 * c.b, -0.25 * c.r + 0.5 * c.g - 0.25 * c.b); }
fn fromYCoCg(c: vec3f) -> vec3f { let t = c.x - c.z; return vec3f(t + c.y, c.x + c.z, t - c.y); }
/** The stretch of a ray that runs through the Great Hall of Union Station, from x to y metres (y <= x: none): the haze of a rainy day stays outdoors. The rectangle of `halled` in sunshadow.wgsl. */
fn hallSpan(ro: vec3f, rd: vec3f) -> vec2f {
  if (!DOWNTOWN) { return vec2f(1.0, 0.0); }
  let inv = 1.0 / select(rd, vec3f(1e-6), abs(rd) < vec3f(1e-6)); let m = (vec3f(-23.9, 10.5, 203.7) - ro) * inv; let h = vec3f(40.0, 17.0, 14.0) * abs(inv);
  return vec2f(max(max(m.x - h.x, m.y - h.y), max(m.z - h.z, 0.0)), min(m.x + h.x, min(m.y + h.y, m.z + h.z)));
}
/** Where nothing changes, rays go out every second frame only: tiles of 8 x 8 points take turns, two frames each, so that the chip can leave out whole groups of points. */
fn tileRests(id: vec2u, fi: u32) -> bool { return (((id.x >> 3u) + (id.y >> 3u) + (fi ^ (fi >> 1u))) & 1u) == 1u; }
/** Rays a spot has to know before its bounce light may rest. */
const CALM: f32 = 20.0;
