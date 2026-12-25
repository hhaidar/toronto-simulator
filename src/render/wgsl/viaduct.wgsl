// ---- parapets, girders and the underside of the expressway -----------------------------------------------------------
// All of it follows `gDeck` (road.wgsl): the joints of the deck, the drains beside them, the edges where water drips off. The girders are not in the mesh. Their place lies behind its flat faces,
// 1.2 m deep, and the line of sight is followed in there; so they are in the right place from everywhere, and cars, people and the rays know nothing of them.
#include "concrete"
/** From the road down to the underside of the slab and of the girders; how far the outermost girder stands back, how far apart they are, half a flange; between two crosspieces. */
const SLAB = 0.5; const DEEP = 1.7; const INSET = 0.85; const APART = 2.3; const FLANGE = 0.19; const CROSS = 6.6;
/** How far behind the face of the mesh lies what this pixel shows, metres along the line of sight. */
var<private> gBehindFace: f32 = 0.0;

/** Painted steel. u = metres along, v = above its lower edge, y = the same or, on a flat side, across it, `leaky` = how wet it gets here, `lot` = which stretch was painted together. Most of it is a green that has faded, rust eats it from the flanges and from the joints. */
fn paintedSteel(u: f32, v: f32, y: f32, leaky: f32, lot: u32, own: f32, fp: f32) -> Surf {
  let old = gDeck.old; let k = hash1(lot, 1u); var c = mix(vec3f(0.225, 0.315, 0.255), vec3f(0.058, 0.102, 0.075), smoothstep(0.35, 0.75, k)); if (k > 0.86) { c = vec3f(0.105, 0.098, 0.088); } c = mix(vec3f(0.225, 0.255, 0.235), c, smoothstep(0.35, 0.9, old));
  let R = runsAt(u, y * 1.4, own, fp); let far_ = smoothstep(0.25, 0.8, fp); var a = 0.5; if (far_ < 1.0) { a = mix(vnoise(vec2f(u * 1.1 + own, y * 2.1 + 3.0)) * 0.5 + vnoise(vec2f(u * 4.3, y * 6.7 + own)) * 0.5, 0.5, far_); }
  var b = 0.5; if (fp < 0.05) { b = mix(0.5, vnoise(vec2f(u * 19.0 + own, y * 23.0)) * 0.6 + vnoise(vec2f(u * 47.0, y * 53.0 + own)) * 0.4, smoothstep(0.05, 0.015, fp)); }
  let eat = a * 0.62 + b * 0.2 + 0.30 * smoothstep(0.34, 0.0, v) + 0.36 * leaky + 0.16 * smoothstep(0.55, 0.85, R.x) - 0.18 * (1.0 - old); let bare = smoothstep(0.66, 0.70 + 0.5 * fp, eat); let halo = smoothstep(0.50, 0.68, eat);
  let rust = mix(vec3f(0.046, 0.028, 0.019), vec3f(0.150, 0.077, 0.034), smoothstep(0.25, 0.8, a * 0.45 + b * 0.55)); c *= 0.72 + 0.5 * a; c *= 1.0 - 0.45 * smoothstep(0.45, 0.8, R.x * 0.6 + R.y * 0.4); c = mix(c, OCHRE * 0.7, 0.5 * halo * (1.0 - bare)); c = mix(c, vec3f(0.33, 0.32, 0.29), 0.30 * smoothstep(0.61, 0.655, eat) * smoothstep(0.45, 0.75, b) * (1.0 - bare) * smoothstep(0.02, 0.005, fp)); // (a rim of primer)
  return Surf(mix(c, rust, bare), mix(0.70, 0.93, bare), vec3f(0.0, 1.0, 0.0), 0.0, vec3f(0.0), CLS_STD, 0.0, 1.0);
}
fn lotAt() -> u32 { return hashU2(gDeck.r.seg, 0x51u); }
/** How wet it is below the deck: its joints leak, some of them badly. */
fn leakyAt(j: f32) -> f32 { return gDeck.old * smoothstep(2.4, 0.1, abs(j)) * (0.25 + 0.75 * hash1(gDeck.bent, 1u)); }

fn viaductSurf(k: u32, w: vec3f, d: vec2f, N: vec3f, T: vec3f, dx: vec3f, dy: vec3f, t: Pbr, fp: f32) -> Surf {
  let D = gDeck; let old = D.old; let id = hashU2(D.bent, 0x3131u); let look = -gEye; let j = D.j; let up = vec3f(0.0, 1.0, 0.0);
  if (k == K_UNDER) { // ---- from below: flanges, webs, crosspieces, and the slab on top of them
    let dir = vec3f(D.r.dir.x, 0.0, D.r.dir.y); let across = vec3f(-dir.z, 0.0, dir.x); let fs = abs(dot(dx, across)) + abs(dot(dy, across)); let ds = dot(look, across); let da = dot(look, dir); let rise = max(look.y, 0.02); let s0 = D.r.s / APART; let g = floor(s0 + 0.5); let x = (s0 - g) * APART;
    let lot = lotAt(); let bottom = boxcov(x, -FLANGE, FLANGE, fs, APART); var fl = Surf(vec3f(0.0), 0.9, vec3f(0.0, -1.0, 0.0), 0.0, vec3f(0.0), CLS_STD, 0.0, 0.92); if (bottom > 0.004) { let p = paintedSteel(D.r.t, 0.02, x, leakyAt(j) + 0.30 * old, lot, g * 7.3 + 1.0, fp); fl.albedo = p.albedo; fl.rough = p.rough; if (bottom > 0.996) { fl.albedo *= fl.ao; fl.ao = 0.8; gKeep = 0.0; return fl; } }
    // in between: x runs from one flange to the next, the webs stand in their middles
    let cell = floor(s0); let m = (s0 - cell) * APART; let sd = select(-1.0, 1.0, ds > 0.0); let web = select(m, APART - m, ds > 0.0) / max(abs(ds), 1e-4); let slab = (DEEP - SLAB) / rise; let a0 = D.r.t / CROSS; let c0 = floor(a0); let cx = select((a0 - c0), (c0 + 1.0 - a0), da > 0.0) * CROSS / max(abs(da), 1e-4); let hc = cx * rise;
    var q = Surf(vec3f(0.0), 0.9, vec3f(0.0, -1.0, 0.0), 0.0, vec3f(0.0), CLS_STD, 0.0, 1.0); var far_ = min(web, slab); let cross_ = cx < far_ && hc > 0.42 && hc < 1.02; if (cross_) { far_ = cx; } let u = D.r.t + da * far_; let v = rise * far_; let jj = j + da * far_ * select(-1.0, 1.0, D.r.dir.x > 0.0); let side = m + ds * far_;
    if (cross_) { q = paintedSteel(side, v - 0.42, v, leakyAt(jj), lot, c0 * 3.1, fp); q.n = normalize(-dir * sign(da) - 1.1 * up); q.ao = 0.46; }
    else if (web < slab) { q = paintedSteel(u, v, v, leakyAt(jj), lot, (cell + step(0.0, ds)) * 5.7, fp); q.n = normalize(-across * sd - 1.1 * up); /* (light gets in between the girders from below) */ let rib = boxcov(fract(u / 2.2) * 2.2, 0.0, 0.03, fp, 2.2); q.albedo *= 1.0 - 0.45 * rib; q.ao = mix(0.62, 0.36, v / 1.2); }
    else { // the slab: boards of its formwork, lime where it is cracked, black and brown beside the joints, bars where it has come off in plates
      let p = vec2f(u, side + cell * APART); let R = vec2f(vnoise(p * vec2f(0.7, 1.9)), vnoise(p * vec2f(9.0, 7.0))); let wet = leakyAt(jj); q.albedo = vec3f(0.255, 0.24, 0.205) * (0.72 + 0.5 * R.x) * (1.0 - 0.25 * boxcov(fract(u / 1.2) * 1.2, 0.0, 0.02, fp, 1.2)); q = soaked(q, sat(wet * (0.35 + 0.9 * R.x)), 0.35); let limy = smoothstep(0.5, 0.8, R.x * 0.7 + R.y * 0.45 + 0.35 * wet) * smoothstep(0.2, 0.05, fp); if (limy > 0.0) { let vein = abs(vnoise(p * vec2f(0.5, 1.9) + 30.0 + 0.30 * vec2f(vnoise(p * 5.0), vnoise(p * 6.0 + 9.0)) + 0.05 * R.y) - 0.5); q.albedo = mix(q.albedo, LIMED, smoothstep(0.022 + 0.2 * fp, 0.0, vein) * limy * 0.5 * old); }
      let off = smoothstep(0.74, 0.76 + fp, vnoise(p * vec2f(1.1, 1.5) + 77.0) * 0.74 + 0.26 * vnoise(p * 6.3) + 0.16 * (R.y - 0.5) + 0.07 * (vnoise(p * 27.0) - 0.5) + 0.12 * wet - 0.12 * (1.0 - old)); let bars = max(boxcov(fract(p.x / 0.2) * 0.2, 0.0, 0.018, fp, 0.2), boxcov(fract(p.y / 0.28) * 0.28, 0.0, 0.016, fp, 0.28)); q.albedo = mix(q.albedo, mix(vec3f(0.165, 0.138, 0.105) * (0.75 + 0.5 * R.y), RUSTY, bars * 0.85), off); q.ao = 0.42 - 0.12 * off;
    }
    gBehindFace = far_ * (1.0 - step(0.5, bottom)); // (flange and hollow are mixed by their share, or the edges would crawl)
    q.albedo = mix(q.albedo * q.ao, fl.albedo * fl.ao, bottom); q.n = normalize(mix(q.n, fl.n, step(0.5, bottom))); q.rough = mix(q.rough, fl.rough, bottom); q.ao = 0.8; q.sun = 0.0; gKeep = 0.0; return q;
  }
  // ---- concrete, the same for all faces: cast on the spot, beige by now where it is old
  let coping = k == K_COPING; let inner = k == K_INNER; let y = d.y; let u = d.x; let below = select(0.95 - y, 0.0, coping); let o = f32(id & 63u) * select(0.0, 0.37, abs(j) < 9.0); var R = runsAt(u, w.y, 3.0 + 17.0 * f32(inner), fp); if (coping) { R = vec2f(vnoise(w.xz * 1.3), vnoise(w.xz * 7.0)); } let near = smoothstep(0.03, 0.006, fp);
  let n0 = select(normalize(T * t.n.x + N + up * t.n.y), normalize(N + T * t.n.x * 0.7), coping); var s = Surf(mix(vec3f(0.385, 0.375, 0.35), vec3f(0.315, 0.283, 0.232), old) * mix(vec3f(1.0), t.tint, 0.85), t.rough, n0, 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao); let zone = vnoise(vec2f(u * 0.055 + 20.0, 3.0 + f32(inner))); s.albedo *= 0.82 + 0.34 * vnoise(vec2f(u * 0.31, y * 0.7 + 5.0));
  // lengths between two joints of the parapet; one in seven was cast anew
  let ju = floor(j / 5.0); let part = hashU3(id, u32(i32(ju) + 8), select(1u, 2u, inner)); let sure = smoothstep(9.0, 8.0, abs(j)); let fresh = step(hash1(part, 1u), 0.14) * sure * step(-0.6, y); let e5 = abs(j - 5.0 * round(j / 5.0)); let main = smoothstep(2.6, 2.4, abs(j)); let years = old * (1.0 - 0.72 * fresh);
  s.albedo *= mix(1.0, 0.90 + 0.20 * hash1(part, 2u), sure); s.albedo = mix(s.albedo, vec3f(0.40, 0.39, 0.365) * t.tint, fresh * 0.75);
  let M = mendAt(u, y, vec2f(3.7, 1.25), select(5u, 6u, inner), 0.13 * old * f32(!coping), fp); s.albedo = mix(s.albedo, vec3f(0.33, 0.322, 0.305) * (0.68 + 0.6 * M.z), M.x * 0.82); s.albedo *= 1.0 - 0.5 * M.y;
  let W = weepAt(u, below, 21u + u32(inner), (0.16 + 0.55 * smoothstep(0.35, 0.8, zone)) * years, fp); if (!coping) { s = limed(s, W, R); }
  // the joint above the bent, and on one side of it the drain
  let drip = select(1.0, 0.45, inner); let bad = smoothstep(0.15, 0.9, hash1(id, 1u)) * old + 0.10; let J = leakAt(j, select(below, 0.3, coping), 0.14 + 0.42 * bad, 0.8 + 3.0 * bad, R, fp) * (0.35 + 0.65 * bad); let dx0 = j - select(-1.5, 1.5, hash1(id, 5u) < 0.5); let hole = y + 0.22; let drain = !inner && !coping && y < 0.0 && hash1(id, 6u) < 0.62; var spout = 0.0;
  if (drain) { spout = leakAt(dx0, -hole, 0.09 + 0.16 * hash1(id, 7u), 0.6 + 1.6 * hash1(id, 8u), R, fp) * (0.3 + 0.7 * old); }
  let small_ = leakAt(e5, below, 0.05 + 0.10 * hash1(part, 3u), 0.4 + 1.3 * hash1(part, 4u), R, fp) * years * sure; let long = (0.10 + 2.4 * smoothstep(0.35, 0.85, zone) * R.x) * select(1.0, 0.35, inner); let sheet = smoothstep(0.40, 0.74, R.x * 0.66 + R.y * 0.34 + 0.12 * (zone - 0.5)) * exp(-below / long) * (0.35 + 0.65 * years);
  let wet = sat(max(max(J, spout), max(small_ * 0.7, sheet * 0.8)) * drip) * (1.0 - 0.7 * M.x); let rust = sat(0.75 * spout + 0.55 * step(0.55, hash1(id, 9u)) * J + 0.35 * smoothstep(0.55, 0.8, vnoise(vec2f(u * 0.21 + 60.0, 1.0)))); s = soaked(s, wet, rust);
  if (drain) { let r = length(vec2f(dx0, hole)); s.albedo = mix(s.albedo, vec3f(0.008), smoothstep(0.075 + 0.5 * fp, 0.075 - 0.5 * fp, r) * smoothstep(0.15, 0.05, fp)); s.albedo = mix(s.albedo, RUSTY, smoothstep(0.02 + fp, 0.0, abs(r - 0.085)) * 0.8 * smoothstep(0.05, 0.02, fp)); }
  // the gap itself, black with old filler; the others are lines
  let gap = max(boxcov(j, -0.016, 0.016, fp, 100.0), boxcov(e5, -1.0, 0.007, fp, 100.0) * sure); s.albedo *= 1.0 - 0.86 * gap; s.ao *= 1.0 - 0.55 * gap; if (near > 0.0) { s.n = normalize(s.n + T * sign(j - 5.0 * round(j / 5.0)) * smoothstep(0.035, 0.01, e5) * (1.0 - gap) * 0.35 * near); }
  let gapFace = J * drip * frame.wx0.z; s.albedo *= 1.0 - 0.35 * gapFace;
  if (coping) { // dust, lichen, what gulls leave
    let c = vnoise(w.xz * 3.7) * 0.6 + vnoise(w.xz * 11.0) * 0.4; s.albedo *= 1.0 - 0.42 * smoothstep(0.35, 0.8, c) * years; s.albedo = mix(s.albedo, vec3f(0.36, 0.33, 0.21), 0.35 * smoothstep(0.66, 0.74, vnoise(w.xz * 23.0) * 0.6 + zone * 0.5) * years * near); s = broken_(s, spallAt(u, min(y, 0.3 - y), 71u, 0.2 * years, 0.3, fp), u, y, vec3f(0.0), fp); return s;
  }
  let S = spallAt(u, below, 31u + u32(inner), 0.10 * years, 0.32, fp); s = broken_(s, S, u, y, -up, fp);
  if (inner) { // tyres rub along it, ploughs throw salt and grit against it
    let high = smoothstep(0.75, 0.5, y) * smoothstep(0.1, 0.25, y) * smoothstep(0.06, 0.02, fp); if (high > 0.0) { let rub = high * smoothstep(0.58, 0.80, vnoise(vec2f(u * 0.8, (y + 0.5 * vnoise(vec2f(u * 0.19, 3.0))) * 10.0)) * 0.6 + vnoise(vec2f(u * 2.7 + 40.0, y * 33.0 + u * 1.3)) * 0.4); s.albedo = mix(s.albedo, vec3f(0.028, 0.027, 0.027), rub * 0.6 * (0.5 + 0.5 * old)); }
    let splash = smoothstep(0.75, 0.0, y + (R.x - 0.5) * 0.4 + (R.y - 0.5) * 0.25); s.albedo = mix(s.albedo, vec3f(0.110, 0.096, 0.076) * (0.72 + 0.5 * R.y), splash * mix(0.4, 0.75, old)); let salt = smoothstep(0.35, 0.6, y) * smoothstep(0.95, 0.65, y) * smoothstep(0.45, 0.75, vnoise(vec2f(u * 1.3, y * 3.0))); s.albedo = mix(s.albedo, LIMED * 0.85, salt * 0.2); return s;
  }
  if (k == K_FLANK) { // a wall that stands on the ground: splashed, damp and green at its foot
    let h = select(w.y, 9.0, w.y < -0.3); if (h < 2.2 && y < 0.02) { let tide = h + (R.x - 0.5) * 0.8 + (R.y - 0.5) * 0.3; s.albedo = mix(s.albedo, vec3f(0.090, 0.082, 0.060) * (0.75 + 0.5 * R.y), smoothstep(1.15, 0.05, tide) * mix(0.4, 0.68, old)); s.ao *= mix(0.6, 1.0, smoothstep(0.0, 0.35, h)); } return s;
  }
  // ---- the open deck: the slab ends in a nose from which it drips, below and behind it stands the outermost girder
  let nose = y + SLAB; if (nose > 0.0) {
    let edge = smoothstep(0.42, 0.02, nose + (R.x - 0.5) * 0.45); s.albedo = mix(s.albedo, ALGAE, edge * (0.25 + 0.55 * old) * (0.45 + 0.75 * R.y)); let P = spallAt(u + 50.0, nose, 33u, (0.10 + 0.32 * smoothstep(0.4, 0.8, zone) + 0.4 * main * bad) * old, 0.95, fp); s = broken_(s, P, u, y, up, fp);
    if (nose < 0.012) { s.albedo *= 0.55; } return s;
  }
  let into = max(-dot(look, N), 1e-3); let along = dot(look, T); let reach = INSET / into; let sun = frame.keyDir.xyz; var far_ = reach; let y1 = y + look.y * reach; var q: Surf;
  if (y1 > -SLAB) { far_ = (-SLAB - y) / max(look.y, 1e-3); q = Surf(vec3f(0.17, 0.155, 0.13) * (0.7 + 0.5 * R.y) * (1.0 - 0.5 * J), 0.95, -up, 0.0, vec3f(0.0), CLS_STD, 0.0, 0.55); }
  else {
    let u1 = u + along * reach; let j1 = j + along * reach * select(-1.0, 1.0, T.x > 0.0); let v1 = y1 + DEEP; q = paintedSteel(u1, max(v1, 0.0), v1, leakyAt(j1), lotAt(), 90.0, fp); q.n = N; q.ao = 0.75;
    let lip = smoothstep(0.075 + 0.5 * fp, 0.075 - 0.5 * fp, v1); q.albedo *= 1.0 + 0.5 * lip; let rib = boxcov(fract(j1 / 1.55 + 0.5) * 1.55, 0.0, 0.035, fp, 1.55); q.albedo *= 1.0 - 0.4 * rib; q.albedo *= mix(0.55, 1.0, smoothstep(1.2, 0.75, v1)); // the shadow of the slab
    let s1 = dot(sun, N); q.sun = f32(s1 > 0.02) * smoothstep(-0.03, 0.03, (-SLAB - y1) - sun.y * INSET / max(s1, 0.02)); if (v1 < 0.0) { q.albedo = vec3f(0.018); q.ao = 0.25; q.sun = 0.0; } // one looks past it into the dark
  }
  gBehindFace = far_; return q;
}
