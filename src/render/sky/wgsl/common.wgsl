// Shared constants and atmosphere helpers. Lengths inside the atmosphere model are kilometres.
const PI: f32 = 3.14159265358979;
const RG: f32 = 6360.0;
const RT: f32 = 6460.0;
// effective values for the sRGB primaries (about 612, 549, 465 nm, leaning to the usual 680/550/440 for a rich blue)
const RAY_S: vec3f = vec3f(6.8e-3, 13.5e-3, 29.5e-3);
const RAY_H: f32 = 8.0;
const MIE_H: f32 = 1.2;
const DUST_H: f32 = 17.0;
const DUST_W: f32 = 4.0;
const TRANS_SIZE: vec2f = vec2f(256.0, 64.0);
const MS_SIZE: f32 = 32.0;
const SKY_SIZE: vec2f = vec2f(192.0, 104.0);

fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn sat3(x: vec3f) -> vec3f { return clamp(x, vec3f(0.0), vec3f(1.0)); }
fn remap01(x: f32, a: f32, b: f32) -> f32 { return clamp((x - a) / (b - a), 0.0, 1.0); }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

/** Light that has crossed kilometres of water droplets lacks red: the slate colour of a thunderstorm's underside. */
fn slate(s: f32) -> vec3f { return mix(vec3f(1.0), vec3f(0.84, 0.985, 1.09), s); }

/** Colour of the city's lamps: `P_city().rgb` is a multiple of it. */
const LAMP: vec3f = vec3f(1.0, 0.70, 0.53);

fn hg(g: f32, c: f32) -> f32 {
  let k = 1.0 + g * g - 2.0 * g * c;
  return (1.0 - g * g) / (4.0 * PI * k * sqrt(max(k, 1e-5)));
}
fn phaseR(c: f32) -> f32 { return 3.0 / (16.0 * PI) * (1.0 + c * c); }
/** Aerosol: a broad lobe, a tight circumsolar lobe and a little back scatter. */
fn phaseM(c: f32) -> f32 { return 0.80 * hg(0.74, c) + 0.12 * hg(0.945, c) + 0.08 * hg(-0.25, c); }

/** x: Rayleigh, y: Mie, z: ozone, w: dust in the stratosphere, density at altitude h (km). */
fn densities(h: f32) -> vec4f {
  let x = (h - DUST_H) / DUST_W;
  return vec4f(exp(-h / RAY_H), exp(-h / MIE_H), max(0.0, 1.0 - abs(h - 25.0) / 15.0), exp(-x * x));
}
/** Haze at the ground per km: fine smoke swallows more blue than it scatters. */
fn hazeE() -> vec3f { return P_atm().y * P_aer().rgb; }
fn hazeS() -> vec3f { return P_atm().x * mix(vec3f(1.0), P_aer().rgb, 0.4); }
/** Droplets of the stratosphere throw most of the light on ahead. High above the shadow of the Earth they still see a red sun when the sky below is blue: the purple light. */
/** Where the table of multiple scattering keeps its columns: from 17 degrees below the horizon upwards, closest together in the twilight, where a few degrees make the sky ten times brighter. */
fn msMu(x: f32) -> f32 { return -0.3 + 1.3 * pow(x, 1.6); }
fn msX(mu: f32) -> f32 { return pow(clamp((mu + 0.3) / 1.3, 0.0, 1.0), 0.625); }
fn phaseD(c: f32) -> f32 { return 0.9 * hg(0.6, c) + 0.1 * hg(-0.3, c); }

fn transUV(r: f32, mu: f32) -> vec2f {
  let H = sqrt(RT * RT - RG * RG);
  let rho = sqrt(max(r * r - RG * RG, 0.0));
  let disc = r * r * (mu * mu - 1.0) + RT * RT;
  let d = max(-r * mu + sqrt(max(disc, 0.0)), 0.0);
  let dMin = RT - r;
  let dMax = rho + H;
  let xm = (d - dMin) / (dMax - dMin);
  let xr = rho / H;
  return (vec2f(sat(xm), sat(xr)) * (TRANS_SIZE - 1.0) + 0.5) / TRANS_SIZE;
}

/** Cosine of the zenith angle of the geometric horizon at radius r. */
fn horizonMu(r: f32) -> f32 { let s = RG / r; return -sqrt(max(1.0 - s * s, 0.0)); }

/** Gains for the light that falls on surfaces, from the mean colour of the sky. The eye takes part of a strong cast for white: under a burning sky skin stays skin and snow stays snow.
 *  Ordinary light, from noon to the blue hour, passes unchanged. */
fn eyeGain(m: vec3f) -> vec3f {
  let r0 = max(m.r / max(m.g, 1e-9), 1e-3);
  let b = max(m.b / max(m.g, 1e-9), 1e-3);
  let r = min(r0, mix(1.12, r0, 0.42));
  let n = 1.0 / sqrt(r * b);
  let g = max(1.0, mix(0.82, n, 0.42) / n);
  return vec3f(r / r0, g, 1.0) * (lum(vec3f(r0, 1.0, b)) / lum(vec3f(r, g, b)));
}

fn skyLutUV(d: vec3f) -> vec2f {
  let el = asin(clamp(d.y, 0.0, 1.0));
  let az = atan2(d.z, d.x);
  return vec2f(az / (2.0 * PI), sqrt(el / (0.5 * PI)));
}
