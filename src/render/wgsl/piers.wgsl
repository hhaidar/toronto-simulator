// ---- bents and median barriers of the expressway ---------------------------------------------------------------------
#include "concrete"
/**
 * Bents and median barriers of the expressway (src/world/expressway.ts says what stands in uv). `n0` = normal with the grain of the texture, g0 = without. Every bent has a joint of the deck above it:
 * one that leaks stains the beam below and the pillars under that, and the salt in it makes the bars rust until the corners fall off.
 */
fn pierSurf(s0: Surf, kind: u32, w: vec3f, uv: vec2f, n0: vec3f, g0: vec3f, fp: f32) -> Surf {
  var s = s0; s.n = n0; let old = yearsAt(w.x); let up = vec3f(0.0, 1.0, 0.0);
  if (kind == 1u) { // ---- the barrier between the two directions: cast in lengths, brushed by tyres, salted every night of the winter
    let u = uv.x; let y = uv.y; let c = floor(u / 6.1); let x = u - c * 6.1; let id = hashU2(bitcast<u32>(i32(c)), 77u + u32(g0.z > 0.0)); let R = runsAt(u, y * 2.0, f32(id & 31u), fp); let e = min(x, 6.1 - x); let old2 = old * mix(1.0, 0.35, step(hash1(id, 1u), 0.13)); let grain = vnoise(vec2f(u * 7.0, y * 9.0));
    s.albedo *= mix(vec3f(1.0), vec3f(0.80, 0.735, 0.62), old) * (0.80 + 0.30 * hash1(id, 2u)) * (0.86 + 0.28 * vnoise(vec2f(u * 0.33, y * 1.7)));
    s = limed(s, weepAt(u, 0.86 - y, 5u, 0.5 * old2, fp), R); let top = smoothstep(0.44, 0.76, R.x * 0.6 + R.y * 0.4) * exp(-(0.86 - y) / (0.12 + 0.75 * R.x * R.x)); s = soaked(s, sat(0.75 * top * old2 + 0.75 * leakAt(e, 0.86 - y, 0.09, 0.9, R, fp) * old2), 0.25 * hash1(id, 3u));
    s = broken_(s, spallAt(u, 0.86 - y, 91u, 0.22 * old2, 0.35, fp), u, y, -up, fp); let joint = boxcov(e, -1.0, 0.009, fp, 6.1); s.albedo *= 1.0 - 0.8 * joint; s.ao *= 1.0 - 0.5 * joint;
    let rub = smoothstep(0.60, 0.80, vnoise(vec2f(u * 0.9, (y + 0.5 * vnoise(vec2f(u * 0.21, 3.0))) * 11.0)) * 0.6 + vnoise(vec2f(u * 2.9 + 40.0, y * 37.0 + u * 1.3)) * 0.4) * smoothstep(0.62, 0.42, y) * smoothstep(0.08, 0.2, y) * smoothstep(0.06, 0.02, fp); s.albedo = mix(s.albedo, vec3f(0.030, 0.029, 0.029), rub * 0.62);
    let splash = smoothstep(0.62, 0.0, y + (grain - 0.5) * 0.3 + (R.y - 0.5) * 0.25); s.albedo = mix(s.albedo, vec3f(0.115, 0.100, 0.078) * (0.7 + 0.5 * grain), splash * mix(0.35, 0.74, old)); if (g0.y > 0.8) { s.albedo *= mix(1.0, 0.62 + 0.4 * grain, old); } gOpen = 1.0; return s;
  }
  // ---- which part of which bent
  let num = floor(uv.x / 64.0); let id = hashU2(u32(num) + 40u, u32(i32(floor(w.x / 640.0)) + 64)); let leaks = old * smoothstep(0.25, 0.95, hash1(id, 1u)) + 0.12; let q = uv.x - num * 64.0; let o = f32(id & 63u);
  let warm = mix(vec3f(1.0), vec3f(1.02, 0.955, 0.83), old * (0.6 + 0.4 * hash1(id, 2u))); s.albedo *= warm * (0.84 + 0.26 * hash1(id, 3u)) * (0.88 + 0.24 * vnoise(vec2f(q * 0.45 + o, uv.y * 0.5)));
  if (uv.y >= 0.0) { // ---- the beam: how long it is stands in v as well
    let hl = (floor(uv.y / 4.0) - 1.0) * 0.1; let h = uv.y - 4.0 * floor(uv.y / 4.0) - 0.05; let x = q - 32.0; let end = hl - abs(x); let face = u32(g0.x + g0.z * 1.3 > 0.0); let R = runsAt(x, h, o + 13.0 * f32(face), fp); let tip = smoothstep(2.6, 0.4, end);
    if (g0.y < -0.7) { let wet = smoothstep(0.5, 0.85, vnoise(vec2f(x * 0.8 + o, h * 1.1)) + 0.2 * tip) * leaks; s = soaked(s, wet * 0.6, 0.3); s = broken_(s, spallAt(x, abs(h - 1.95), id ^ 3u, 0.22 * leaks, 0.7, fp), x, h, vec3f(0.0), fp); s.ao *= 0.9; gOpen = 0.05; return s; }
    s = limed(s, weepAt(x, h + 0.1, id + face, 0.55 * leaks + 0.1, fp), R); let M = mendAt(x, h - 0.65, vec2f(3.1, 1.32), id ^ (17u + face), 0.20 * old, fp); s.albedo = mix(s.albedo, vec3f(0.315, 0.308, 0.29) * (0.72 + 0.5 * M.z) * (0.92 + 0.16 * R.y), M.x * 0.85); s.albedo *= 1.0 - 0.5 * M.y;
    // the seats of the girders are 2.3 m apart: under some of them it has dripped for years
    let g = floor(x / 2.3 + 0.5); let G = hashU3(id, bitcast<u32>(i32(g)), 5u + face); let gx = x - 2.3 * g + (hash1(G, 1u) - 0.5) * 0.8; let one = leakAt(gx, h, 0.10 + 0.42 * hash1(G, 2u), 0.35 + 1.5 * hash1(G, 3u), R, fp) * step(hash1(G, 4u), 0.25 + 0.65 * leaks);
    let curtain = smoothstep(0.40, 0.72, R.x * 0.7 + R.y * 0.3 + 0.12 * tip) * exp(-h / (0.2 + 1.7 * R.x * leaks)); s = soaked(s, sat(max(one * (0.45 + 0.6 * leaks), curtain * (0.25 + 0.75 * leaks))) * (1.0 - 0.75 * M.x), 0.65 * hash1(G, 5u) * step(0.45, hash1(id, 4u)));
    let foot = smoothstep(0.34, 0.02, 1.3 - h + (R.x - 0.5) * 0.35); s.albedo = mix(s.albedo, ALGAE, foot * (0.12 + 0.5 * leaks) * (0.4 + 0.8 * R.y)); // the drops hang at the lower edge
    s = broken_(s, spallAt(x + 100.0, 1.3 - h, id + 7u * face, (0.10 + 0.5 * tip) * leaks, 0.75 + 0.6 * tip, fp), x, h, up, fp); gOpen = 0.12 + 0.75 * smoothstep(1.7, 0.2, end); gDrip = max(one, curtain) * leaks; return s;
  }
  // ---- a pillar: h = metres below the beam, x = metres along the four sides
  let h = -1.0 - uv.y; let leg = floor(q / 8.0); let a = q - 8.0 * leg - 1.0; let side = clamp(floor(a / 1.2), 0.0, 3.0); let x = a - 1.2 * side; let L = hashU3(id, u32(leg), 9u); let F = hashU2(L, u32(side)); let R = runsAt(x, h * 0.8, f32(F & 127u), fp); let e = min(x, 1.2 - x); let ground = max(w.y - 0.05, 0.0); let wet = leaks * smoothstep(0.2, 0.9, hash1(L, 1u));
  let board = fract(ground / 1.22) * 1.22; let line = boxcov(board, 0.0, 0.016, fp, 1.22); s.albedo *= (1.0 - 0.42 * line) * (0.92 + 0.16 * hash1(L, 20u + u32(ground / 1.22))); s.ao *= 1.0 - 0.3 * line; s = soaked(s, 0.42 * old * smoothstep(0.35, 0.75, R.y * 0.5 + R.x * 0.5) * exp(-(1.22 - board) / (0.05 + 0.35 * R.x)), 0.2); // (the grooves of the formwork hold the dirt, and let it go again below)
  s = limed(s, weepAt(x + 1.45 * f32(F & 255u), h, F, 0.30 * old + 0.2 * wet, fp), R); let M = mendAt(x - 0.6, ground - 1.6, vec2f(1.5, 2.3), F ^ 5u, 0.16 * old, fp); s.albedo = mix(s.albedo, vec3f(0.325, 0.318, 0.30) * (0.7 + 0.5 * M.z), M.x * 0.85); s.albedo *= 1.0 - 0.5 * M.y;
  let run = smoothstep(0.40, 0.74, R.x * 0.62 + R.y * 0.38) * exp(-h / (0.4 + 5.5 * wet * R.x)); let spot = leakAt(x - 0.25 - 0.7 * hash1(F, 1u), h, 0.10 + 0.26 * hash1(F, 2u), 0.8 + 3.4 * hash1(F, 3u), R, fp) * step(hash1(F, 4u), 0.15 + 0.6 * wet); s = soaked(s, sat(max(run * (0.25 + 0.75 * wet), spot * (0.4 + 0.6 * wet))) * (1.0 - 0.7 * M.x), 0.7 * step(0.6, hash1(F, 5u)));
  s = broken_(s, spallAt(ground + 2.7 * f32(F & 31u), e, F ^ 9u, 0.13 * old * smoothstep(4.5, 1.0, ground) + 0.12 * wet, 0.42, fp), ground, x, vec3f(0.0), fp);
  // as high as the ploughs and lorries throw it: brown spray, and above it the white line where the salt dried
  let tide = ground + (R.x - 0.5) * 0.9 + (R.y - 0.5) * 0.35; let splash = smoothstep(1.75, 0.15, tide); s.albedo = mix(s.albedo, vec3f(0.094, 0.079, 0.060) * (0.7 + 0.6 * R.y), splash * mix(0.42, 0.78, old)); s.albedo *= mix(0.62, 1.0, smoothstep(0.0, 0.4 + 0.3 * R.x, ground)); let salt = smoothstep(0.75, 1.1, tide) * smoothstep(1.75, 1.25, tide) * smoothstep(0.35, 0.7, vnoise(vec2f(x * 2.1 + o, ground * 1.7))); s.albedo = mix(s.albedo, LIMED * 0.86, salt * 0.24);
  gOpen = 0.18 + 0.4 * splash; gDrip = max(run, spot) * wet; return s;
}
