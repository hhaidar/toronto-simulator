// ---- sun, moon, planets, stars (part of SKY_WGSL) ----
fn skyRand(c: vec3u) -> vec4f {
  var v = c * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  let w = (v.x ^ (v.y << 7u) ^ (v.z >> 5u)) * 2654435769u;
  return vec4f(vec3f(v), f32(w)) * 2.3283064e-10;
}
fn skyNoise(p: vec3f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * (3.0 - 2.0 * f);
  let c = vec3u(vec3i(i) + 4096);
  let a = vec4f(skyRand(c).x, skyRand(c + vec3u(1u, 0u, 0u)).x, skyRand(c + vec3u(0u, 1u, 0u)).x, skyRand(c + vec3u(1u, 1u, 0u)).x);
  let b = vec4f(skyRand(c + vec3u(0u, 0u, 1u)).x, skyRand(c + vec3u(1u, 0u, 1u)).x, skyRand(c + vec3u(0u, 1u, 1u)).x, skyRand(c + vec3u(1u, 1u, 1u)).x);
  let m = mix(a, b, u.z);
  let n = mix(m.xy, m.zw, u.y);
  return mix(n.x, n.y, u.x);
}
/** Point of light with unit flux, never smaller than the cone, so it neither sparkles nor vanishes between pixels. */
fn skySpot(d: vec3f, s: vec3f, sigma: f32) -> f32 {
  let v = d - s;
  let x = dot(v, v) / (sigma * sigma);
  if (x > 24.0) { return 0.0; }
  return exp(-0.5 * x) / (sigma * sigma);
}
/** Albedo of the near side; q: x east, y north, z towards us. */
fn skyMoon(q: vec3f) -> f32 {
  let a = vec3f(skyNoise(q * 3.1 + 5.0), skyNoise(q * 3.1 + 31.0), skyNoise(q * 3.1 + 57.0)) - 0.5;
  let b = vec3f(skyNoise(q * 8.3), skyNoise(q * 8.3 + 31.0), skyNoise(q * 8.3 + 57.0)) - 0.5;
  let c = vec3f(skyNoise(q * 21.0), skyNoise(q * 21.0 + 31.0), skyNoise(q * 21.0 + 57.0)) - 0.5;
  let w = q + 0.16 * a + 0.11 * b + 0.055 * c;
  var sea = 0.0;
  var lift = 0.0;
  for (var i = 0; i < SKY_SPOTS; i++) {
    let m = SKY_MARE[i];
    let r = trunc(abs(m.w)) * 0.00174533;
    let k = fract(abs(m.w)) * 2.5;
    if (m.w > 0.0) { let x = distance(w, m.xyz) / r; sea += k * exp(-1.1 * x * x * x * x); } else { let x = distance(q + 0.03 * c, m.xyz) / r; lift += k * (exp(-x * x * 9.0) + 0.30 * exp(-x * 1.1) * (0.4 + 1.2 * skyNoise(vec3f(normalize(q.xy - m.xy + 1e-4) * 9.0, 3.0)))); }
  }
  let dark = 1.0 - exp(-1.5 * sea);
  let tone = 0.80 + 0.22 * b.x + 0.30 * skyNoise(q * 14.0) + 0.16 * c.y;
  return clamp(tone * (1.0 - 0.60 * dark * (0.82 + 0.5 * a.y + 0.3 * b.z)) + 0.42 * lift, 0.05, 1.5);
}
fn skyStars(d: vec3f, cone: f32, p: array<vec4f, 12>) -> vec3f {
  // celestial coordinates
  let e = vec3f(dot(d, p[6].xyz), dot(d, p[7].xyz), dot(d, p[8].xyz));
  let time = p[7].w;
  let sigma = max(cone * 0.8, 0.00042);
  let low = 1.0 - clamp(d.y, 0.0, 1.0);
  let tw = 0.10 + 0.55 * low * low * low;
  var c = vec3f(0.0);
  // about 3000 stars: one or none per cell of a cube map
  let a = abs(e);
  var face = 0u;
  var m = e.x;
  var uv = e.yz;
  if (a.y >= a.x && a.y >= a.z) { face = 2u; m = e.y; uv = e.zx; } else if (a.z >= a.x) { face = 4u; m = e.z; uv = e.xy; }
  if (m < 0.0) { face += 1u; }
  let g = (atan(uv / abs(m)) * 0.63661977 + 0.5) * 26.0;
  let id = vec2u(clamp(floor(g), vec2f(0.0), vec2f(25.0)));
  let h = skyRand(vec3u(id, face + 11u));
  if (h.w < 0.75) {
    let s = tan(((vec2f(id) + 0.14 + 0.72 * h.xy) / 26.0 - 0.5) * 1.5707963);
    var t = vec3f(sign(m), s);
    if (face >= 4u) { t = vec3f(s, sign(m)); } else if (face >= 2u) { t = vec3f(s.y, sign(m), s.x); }
    let k = skyRand(vec3u(id.yx, face + 77u));
    let f = min(pow(max(h.z, 1e-4), -0.66), 24.0);
    let hue = mix(vec3f(1.22, 0.96, 0.68), vec3f(0.78, 0.90, 1.20), smoothstep(0.1, 0.75, k.x));
    let blink = 1.0 + tw * sin(time * (5.0 + 9.0 * k.y) + k.z * 40.0) * sin(time * (2.3 + 4.0 * k.w) + k.x * 40.0);
    c += hue * (f * blink * skySpot(e, normalize(t), sigma));
  }
  // the constellations everybody knows
  for (var i = 0; i < SKY_PATCHES; i++) {
    let q = SKY_PATCH[i];
    if (dot(e, q.xyz) < (fract(q.w) - 0.5) / 0.49) { continue; }
    for (var j = i32(q.w); j < i32(SKY_PATCH[i + 1].w); j++) {
      let s = SKY_STAR[j];
      let v = skySpot(e, s.xyz, sigma);
      if (v > 0.0) { let n = f32(j); c += SKY_TINT[j].rgb * (s.w * v * (1.0 + tw * sin(time * (6.0 + fract(n * 0.37) * 7.0) + n) * sin(time * 3.1 + n * 2.0))); }
    }
  }
  c *= 1.1e-9 * p[6].w;
  // Milky Way: a band with dust lanes, brightest towards Sagittarius
  if (p[8].w > 0.0) {
    let b = dot(e, vec3f(-0.8676, -0.1981, 0.4560));
    let l = dot(e, vec3f(-0.0550, -0.8734, -0.4839));
    if (abs(b) < 0.5) {
      let n = skyNoise(e * 5.0) * 0.5 + skyNoise(e * 13.0 + 7.0) * 0.3 + skyNoise(e * 31.0 + 3.0) * 0.2;
      let band = exp(-b * b * mix(60.0, 26.0, 0.5 + 0.5 * l)) * (0.45 + 0.55 * l);
      let rift = smoothstep(0.30, 0.62, n + 2.2 * abs(b + 0.02 - 0.09 * (n - 0.5)));
      c += vec3f(0.92, 0.95, 1.10) * p[8].w * max(band, 0.0) * mix(0.25, 1.0, rift) * (0.55 + 0.9 * n);
    }
  }
  // thicker air towards the horizon
  return c * exp(-vec3f(0.16, 0.22, 0.34) / (max(d.y, 0.0) + 0.04));
}

/**
 * Everything the map leaves out: sun disc with limb darkening and aureole, moon with maria and phase, planets, stars, Milky Way.
 * Add it to the map:  let m = textureSampleLevel(skyMap, s, skyUV(d), lod);  let sky = m.rgb + skyDiscs(d, m.a, cone, discs);
 *   d       unit direction
 *   cloudT  alpha of the map (transmittance of clouds and fog)
 *   cone    angular radius of the footprint in radians: half a pixel for camera rays, wider for rough reflections
 *   p       SkySystem.discs / SkySystem.discData, 12 x vec4f
 */
fn skyDiscs(d: vec3f, cloudT: f32, cone: f32, p: array<vec4f, 12>) -> vec3f {
  let vis = clamp((cloudT - 0.015) / 0.985, 0.0, 1.0) * smoothstep(-0.004, 0.0, d.y);
  if (vis <= 0.0) { return vec3f(0.0); }
  var c = vec3f(0.0);
  var open = 1.0;
  // --- moon
  let mc = dot(d, p[3].xyz);
  if (mc > 0.99) {
    let north = normalize(p[8].xyz - p[3].xyz * dot(p[8].xyz, p[3].xyz));
    let east = cross(p[3].xyz, north);
    let v = d - p[3].xyz;
    let q = vec2f(dot(v, east), dot(v, north)) / p[3].w;
    let r = length(q);
    let e = clamp(cone / p[3].w, 0.012, 1.0);
    if (r < 1.0 + e) {
      let cover = 1.0 - smoothstep(1.0 - e, 1.0 + e, r);
      let z = sqrt(max(1.0 - r * r, 0.0));
      let n = east * q.x + north * q.y - p[3].xyz * z;
      let lit = dot(n, p[5].xyz);
      // dusty ground: hardly any limb darkening, a soft ragged terminator
      let s = smoothstep(-0.02, 0.30, lit) * (0.72 + 0.28 * sqrt(max(lit, 0.0)));
      c += p[4].rgb * (cover * skyMoon(vec3f(q, z)) * (s + p[4].w));
      open = 1.0 - cover;
    }
    c += p[4].rgb * p[5].w * (0.030 * exp(-max(r - 1.0, 0.0) * 0.55) + 0.006 * exp(-r * 0.12)) * smoothstep(0.99, 0.996, mc);
  }
  // --- stars and planets
  if (p[6].w > 0.0) {
    var s = skyStars(d, cone, p);
    let sigma = max(cone * 0.9, 0.0005);
    let tint = array<vec3f, 3>(vec3f(1.0, 0.98, 0.88), vec3f(1.0, 0.93, 0.80), vec3f(1.35, 0.78, 0.45));
    for (var i = 0; i < 3; i++) { s += tint[i] * (p[9 + i].w * p[6].w * 1.1e-9 * skySpot(d, p[9 + i].xyz, sigma)); }
    c += s * open * vis;
  }
  // --- sun
  let sc = dot(d, p[0].xyz);
  if (sc > 0.9962) {
    let v = d - p[0].xyz;
    let y = dot(v, normalize(vec3f(0.0, 1.0, 0.0) - p[0].xyz * p[0].y));
    // refraction flattens a low sun
    let ang = sqrt(max(dot(v, v) - y * y, 0.0) + y * y * p[2].w * p[2].w);
    let r = p[0].w;
    let e = max(cone, r * 0.02);
    let mu = sqrt(max(1.0 - ang * ang / (r * r), 0.0));
    let limb = pow(vec3f(0.12 + 0.88 * mu), vec3f(0.42, 0.52, 0.68));
    let fill = min(1.0, r * r / (0.35 * (r + cone) * (r + cone)));
    let col = mix(p[2].rgb, p[1].rgb, clamp(0.5 + 0.5 * y / r, 0.0, 1.0));
    let ring = 1.1 * exp(-max(ang - r, 0.0) / 0.0065) + 0.30 * exp(-ang / 0.024);
    c += col * (limb * ((1.0 - smoothstep(r - e, r + e, ang)) * fill) + p[1].w * ring * smoothstep(0.9962, 0.9988, sc));
  }
  return c * vis;
}
