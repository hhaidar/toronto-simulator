/**
 * What grows in the Don Valley beside the trees that the harbour has too (KINDS in wood.ts), the shape of every crown there and the colours, for wild.wgsl and wildnear.wgsl.
 * After photographs of the valley in summer: many greens side by side, from the yellow of ash and locust to the dark olive of oak and maple, crowns that hang down to the ground at the edge of a wood, sumac with flat tops.
 */
interface Kind { name: string; r: number; v: number; mid: number; trunk: number }
/** In the order of `PLANT` in src/shared/wild.ts, from the fifth on. */
export const WILD_KINDS: readonly Kind[] = [{ name: 'young', r: 0.4, v: 0.5, mid: 0.5, trunk: 0.01 }, { name: 'sumac', r: 0.78, v: 0.36, mid: 0.62, trunk: 0.012 }, { name: 'grass', r: 0.55, v: 0.5, mid: 0.5, trunk: 0.001 }];

type Mass = [x: number, y: number, z: number, r: number];
/** Middle and radius of leaf mass `i` of `n`, as a share of the plant's height; `a`: its direction; `old`: what the harbour's trees have there. */
export function wildCrown(kind: number, k: Kind, i: number, n: number, a: number, rand: () => number, old: Mass): Mass {
  const t = (i - 0.5) / (n - 1), c = Math.cos(a), s = Math.sin(a), q = rand(), p = rand(), ring = (y: number, r: number, m: number): Mass => [c * r, y, s * r, m];
  if (kind === 0) { if (!i) return [0, 0.03, 0, k.r * 0.62]; const lift = 1 - 2 * t; return ring(lift * k.v * 0.78 + (p - 0.5) * 0.09, Math.sqrt(1 - lift * lift * 0.92) * k.r * (0.52 + 0.24 * q), k.r * (0.34 + 0.24 * p)); }
  if (kind === 4) return i ? ring(-0.2 + 0.42 * q, k.r * (0.3 + 0.42 * p), k.r * (0.3 + 0.2 * rand())) : [0, 0.02, 0, k.r * 0.58];
  if (kind === 5) { if (!i) return [0, -0.06, 0, k.r * 0.72]; const y = -0.36 + 0.74 * t; return ring(y, k.r * (0.62 - 0.42 * Math.max(0, t - 0.25)) * (0.6 + 0.5 * q) * (t > 0.9 ? 0.2 : 1), k.r * (0.5 - 0.22 * t + 0.14 * p)); }
  if (kind === 6) return i < 6 ? ring(0.1 + 0.16 * p, k.r * (i ? 0.38 + 0.34 * q : 0.05), k.r * (0.24 + 0.1 * p)) : ring(-0.24 + 0.2 * p, k.r * (0.25 + 0.3 * q), k.r * (0.26 + 0.08 * p));
  return kind === 7 ? [0, 0, 0, 0] : old;
}

export const WILD_WGSL = `
const TUFTS: u32 = 13u;
/** Bushes and grass. */
fn isLow(kind: u32) -> bool { return kind == 4u || kind > 5u; }
/** Beyond so many metres nobody sees a plant of that height any more. */
fn lastSeen(kind: u32, h: f32) -> f32 { if (!isLow(kind)) { return 1e6; } return select(900.0 * clamp(h / 3.0, 0.45, 1.0), 190.0, kind == 7u); }
/** The detailed plant is there as a whole before the plain one begins to go, so that nobody looks through a tree while the two change places: from this share of the way on the plain one is all there, and only then the detailed one goes. */
const CHANGE: vec2f = vec2f(0.60, 0.80);
/** Every plant has a number of its own, 0..1, for its shape and its green. */
fn plantHue(p: vec2f, rnd: f32) -> f32 { return hash1(hashU2(bitcast<u32>(i32(floor(p.x * 4.0))), bitcast<u32>(i32(floor(p.y * 4.0)))), u32(rnd * 64.0)); }
fn wildColour(h: f32, kind: u32, season: u32) -> vec3f {
  let a = fract(h * 7.31); let b = fract(h * 23.7);
  if (kind == 2u) { return mix(vec3f(0.017, 0.032, 0.017), vec3f(0.030, 0.048, 0.027), a); }
  if (season == 3u) { return vec3f(0.095, 0.082, 0.070) * (0.75 + 0.5 * a); }
  var g = mix(vec3f(0.032, 0.054, 0.017), vec3f(0.050, 0.076, 0.022), b); if (a > 0.38) { g = mix(vec3f(0.050, 0.064, 0.021), vec3f(0.066, 0.086, 0.030), b); } if (a > 0.72) { g = mix(vec3f(0.066, 0.092, 0.024), vec3f(0.092, 0.112, 0.030), b); }
  if (kind == 1u) { g = mix(vec3f(0.066, 0.086, 0.038), vec3f(0.090, 0.108, 0.046), b); } else if (kind == 3u) { g = mix(vec3f(0.050, 0.076, 0.026), vec3f(0.066, 0.092, 0.036), b); } else if (kind == 6u) { g = mix(vec3f(0.050, 0.088, 0.019), vec3f(0.070, 0.104, 0.024), b); } else if (kind == 4u) { g *= 0.94 + 0.2 * b; }
  if (season == 0u) { return mix(g, vec3f(0.100, 0.138, 0.040), 0.5); }
  if (season == 2u) { if (kind == 6u) { return mix(vec3f(0.27, 0.035, 0.014), vec3f(0.30, 0.095, 0.018), b); } if (kind == 1u) { return mix(g, vec3f(0.20, 0.165, 0.04), 0.5); }
    var f = mix(vec3f(0.25, 0.165, 0.025), vec3f(0.21, 0.105, 0.020), b); if (a > 0.45) { f = mix(vec3f(0.12, 0.105, 0.028), vec3f(0.15, 0.075, 0.024), b); } if (a > 0.82) { f = mix(vec3f(0.20, 0.050, 0.015), vec3f(0.24, 0.085, 0.018), b); } return mix(f, g, step(0.8, b) * 0.8); }
  return g;
}
/** Blades that fan out from their foot: how much of the pixel they cover, and their shade. uv.x −1..1, uv.y 0 at the ground .. 1; px = size of a pixel in uv.x. */
fn blades(uv: vec2f, seed: f32, px: f32) -> vec2f {
  var cover = 0.0; var shade = 0.7; let y = sat(uv.y);
  for (var l = 0u; l < 3u; l++) {
    let n = 5.0 + 2.0 * f32(l); let fan = uv.x / (0.40 + 0.56 * y); if (abs(fan) > 1.0) { continue; } let u = (fan + 0.10 * sin(seed * 3.0 + f32(l) * 2.1) * y * y) * n + seed + f32(l) * 17.3; let c = floor(u); let h = hashU2(u32(i32(c) + 9000), l * 31u + u32(seed * 13.0));
    let top = (0.56 + 0.44 * hash1(h, 1u)) * (1.0 - 0.4 * fan * fan); if (y > top) { continue; } let mid = 0.5 + 0.4 * (hash1(h, 2u) - 0.5) + 0.4 * (hash1(h, 3u) - 0.5) * y * y; let half_ = 0.27 * (1.0 - sq(y / top)); let w = max(px * n * 0.7, 0.03);
    let k = (1.0 - smoothstep(half_ - w, half_ + w, abs(u - c - mid))) * sat(0.25 + half_ / w); if (k > cover) { cover = k; shade = 0.62 + 0.62 * hash1(h, 4u); }
  }
  return vec2f(cover, shade);
}
/** y = share of the height. The second half of the numbers are reeds: tan stalks and plumes that stand through the winter. */
fn grassColour(rnd: f32, hue: f32, y: f32, season: u32) -> vec3f {
  let reed = rnd > 0.48; let straw = mix(vec3f(0.215, 0.175, 0.092), vec3f(0.165, 0.128, 0.066), hue); if (season == 3u) { return straw * 0.9; }
  var g = mix(vec3f(0.066, 0.088, 0.026), vec3f(0.096, 0.112, 0.036), hue); if (season == 0u) { g = mix(g, vec3f(0.085, 0.130, 0.032), 0.5); } let ripe = select(select(0.55, 0.15, season == 0u), 0.9, season == 2u);
  if (reed) { return mix(mix(g * vec3f(0.95, 0.98, 1.1), straw, ripe * 0.35), mix(straw, vec3f(0.120, 0.080, 0.055), 0.5), smoothstep(0.72, 0.86, y)); }
  if (hue > 0.86 && season > 0u && y > 0.76) { return vec3f(0.33, 0.235, 0.022); } return mix(g, straw, sat(ripe * (0.25 + 0.9 * y)));
}
`;
