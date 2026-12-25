// Ground floors without a shop and without a lobby: front doors of houses, steel doors, roller doors, louvres, cellar windows. Which bay gets
// what is decided in src/world/backs.ts and stands in the last word of the wall record; bits 0-5 are 0 there.
/** 0 bare, 1 window, 2 door, 3 grille. */
fn bayKind(W: Wall, bi: f32) -> u32 { let round_ = select(8u, 6u, (W.shops & 128u) != 0u); return select((W.shops >> (8u + 2u * (u32(max(bi, 0.0)) % round_))) & 3u, 0u, (W.shops & 63u) != 0u); }
/** Churches have tall arched windows and a wooden double door. */
fn isChurch(B: Bldg) -> bool { return (B.trim >> 24u) == 1u; }
/** How much higher the floor of a house lies when steps lead up to its door. */
const STOOP: f32 = 0.51;

/** A window down here: wide beside the front door of a house, elsewhere higher off the street than on the storeys above. */
fn lowWin(w0: Win, style: u32, bw: f32, F: f32, house: bool, rise: f32, seed: u32) -> Win {
  var w = w0; let r = hash1(seed, 73u);
  if (house) {
    let half_ = min(bw * 0.37, 1.05); w.x0 = bw * 0.5 - half_; w.x1 = bw * 0.5 + half_; w.y0 = 0.74 + rise * 0.9; w.y1 = min(F - 0.3, w.y0 + 1.66); w.recess = 0.14; w.frame = 0.07;
    w.nx = select(select(2.0, 3.0, r > 0.4), 1.0, r > 0.78); w.ny = select(1.0, 2.0, r < 0.4); w.arch = select(0.0, 0.2, hash1(seed, 74u) > 0.55); return w;
  }
  switch (style) {
    case 1u: { w.y0 = max(w.y0, 0.3); w.y1 = min(F - 0.5, 3.4); }
    case 7u: { w.y0 = 1.0; w.y1 = min(F - 0.6, 3.05); }
    case 8u: { w.y0 = 1.0; w.y1 = min(F - 0.45, 3.5); }
    case 10u: { w.y0 = 0.95 + rise; w.y1 = min(F - 0.35, w.y0 + 1.35); }
    default: { w.y0 = max(w.y0, 0.8) + 0.25; w.y1 = min(F - 0.5, max(w.y0 + 1.5, 3.2)); }
  }
  return w;
}

/** Stone or cement at the foot of brick walls. */
fn lowFoot(c0: Surf, style: u32, seed: u32, u: f32, h: f32, rise: f32, fp: vec2f) -> Surf {
  var c = c0; if (style != 7u && style != 8u && style != 10u) { return c; } let top = 0.34 + rise * 0.95 + 0.2 * hash1(seed, 76u); let k = 1.0 - smoothstep(top - 0.5 * fp.y, top + 0.5 * fp.y, h); if (k <= 0.0) { return c; }
  let stone = hash1(seed, 77u) < 0.55; let row = floor(h / 0.21); let bx = u / 0.52 + 0.5 * f32(i32(row) & 1); let near = 1.0 - smoothstep(0.02, 0.08, max(fp.x, fp.y));
  let j = max(boxcov(fract(bx) * 0.52, 0.0, 0.016, fp.x, 0.52), boxcov(fract(h / 0.21) * 0.21, 0.0, 0.016, fp.y, 0.21)); let b = hash2f(vec2f(floor(bx), row) + f32(seed & 63u));
  var a = select(vec3f(0.235, 0.232, 0.225) * (0.86 + 0.28 * vnoise(vec2f(u * 2.3, h * 3.1))), vec3f(0.3, 0.275, 0.24) * (0.78 + 0.44 * b) * (1.0 - 0.5 * j), stone);
  a = mix(a, SOOT_COL, gDirt * 0.5) * (0.72 + 0.28 * smoothstep(0.1, 0.42, h)); let ledge = smoothstep(0.05, 0.0, abs(top - 0.03 - h)) * near;
  c.albedo = mix(c.albedo, a * (1.0 + 0.35 * ledge), k); c.rough = mix(c.rough, 0.88, k); c.n = normalize(mix(c.n, vec3f(select(0.0, (b - 0.5) * 0.16 * near, stone), 0.6 * ledge + select(0.0, (fract(b * 7.3) - 0.5) * 0.16 * near, stone), 1.0), k)); return c;
}

const DOOR_PAINT: array<vec3f, 8> = array<vec3f, 8>(vec3f(0.26, 0.022, 0.02), vec3f(0.012, 0.012, 0.014), vec3f(0.014, 0.03, 0.075), vec3f(0.016, 0.055, 0.036), vec3f(0.62, 0.6, 0.55), vec3f(0.16, 0.075, 0.03), vec3f(0.04, 0.115, 0.14), vec3f(0.33, 0.2, 0.02));
const STEEL_PAINT: array<vec3f, 8> = array<vec3f, 8>(vec3f(0.17, 0.175, 0.18), vec3f(0.055, 0.058, 0.062), vec3f(0.3, 0.27, 0.215), vec3f(0.03, 0.055, 0.045), vec3f(0.115, 0.06, 0.04), vec3f(0.42, 0.42, 0.4), vec3f(0.05, 0.075, 0.115), vec3f(0.24, 0.24, 0.235));

/** The bevel round a raised or sunk field: e = distance to its edge, side = whether that is an upright edge, away = which way it looks. */
fn bevel(e: f32, wide: f32, side: bool, away: vec2f, near: f32) -> vec3f { let k = select(0.0, 0.62 * near, e > 0.0 && e < wide); return vec3f(select(0.0, away.x * k, side), select(away.y * k, 0.0, side), 1.0); }

/**
 * Doors and grilles; x from the left edge of the bay, h from the foot of the wall. Class 255 = the plain wall is here, and `emissive` is the light that
 * the lamp at the door throws on it.
 */
fn lowThing(kind: u32, B: Bldg, style: u32, house: bool, rise: f32, s: u32, x: f32, h: f32, bw: f32, F: f32, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf {
  let up = vec3f(0.0, 0.0, 1.0); var none = Surf(vec3f(0.0), 1.0, up, 0.0, vec3f(0.0), 255u, 1.0, 1.0); let r = hash1(s, 71u); let r2 = hash1(s, 72u); let seed = B.info >> 16u; let night = frame.sunDir.w;
  let glassy = style == 0u || style == 2u || style == 5u; let brick = style == 7u || style == 8u || style == 10u;
  var what = 0u; var sz = vec2f(0.98, 2.14); var at = vec2f(0.0, 0.16); var rec = 0.1; // 0 steel door, 1 front door, 2 roller door, 3 garage, 4 louvres, 5 cellar window
  if (kind == 3u) {
    if (style == 10u) { what = 5u; sz = vec2f(0.84, 0.34); at.y = 0.27; rec = 0.11; }
    else if (glassy) { what = 4u; sz = vec2f(bw - 0.08, F - 0.8); at.y = 0.3; rec = 0.03; }
    else { what = 4u; sz = vec2f(clamp(bw * 0.6, 0.7, 1.9), 0.7 + 0.8 * r); at.y = max(min(1.9 + 0.5 * r2, F - 0.45 - sz.y), 0.4); rec = 0.03; }
  }
  else if (isChurch(B)) { what = 1u; sz = vec2f(1.92, min(F - 0.7, 3.05)); at.y = 0.17; rec = 0.34; }
  else if (house) { what = 1u; sz = vec2f(1.02, 2.5); at.y = 0.17 + rise; rec = 0.16; }
  else if (style == 11u && F < 3.4) { what = 3u; sz = vec2f(min(bw - 0.36, 2.7), min(F - 0.5, 2.25)); at.y = 0.03; rec = 0.12; }
  else if (bw > 2.9 && F > 2.7 && (style == 11u || r < 0.3)) { what = 2u; sz = vec2f(min(bw - 0.5, 3.3), min(F - 0.55, 3.2)); at.y = 0.04; rec = 0.16; }
  else if (bw > 2.5 && r > 0.74) { sz.x = 1.86; }
  at.x = (bw - sz.x) * 0.5; let e = vec2f(x, h) - at; let cov = boxcov(e.x, 0.0, sz.x, fp.x, bw) * boxcov(e.y, 0.0, sz.y, fp.y, 1000.0);
  if (rnd >= cov) {
    if (what < 4u && hash1(s, 75u) < select(0.6, 0.85, house)) { // a lamp above the door, or beside the front door of a house
      let lp = select(vec2f(bw * 0.5, at.y + sz.y + 0.36), vec2f(at.x + sz.x + 0.24, at.y + 1.86), house); let hs = select(vec2f(0.13, 0.06), vec2f(0.065, 0.13), house); let q = vec2f(x, h) - lp; let on = smoothstep(0.03, 0.2, night); let warm = select(vec3f(1.0, 0.8, 0.56), vec3f(1.0, 0.66, 0.34), house);
      if (rnd < boxcov(q.x, -hs.x, hs.x, fp.x, 1000.0) * boxcov(q.y, -hs.y, hs.y, fp.y, 1000.0)) {
        let glass = abs(q.y) < hs.y * 0.62; return Surf(select(vec3f(0.03), vec3f(0.55), glass), 0.4, normalize(vec3f(q.x / hs.x * 0.7, q.y / hs.y * 0.5, 1.0)), 0.0, select(vec3f(0.0), warm * 2.6 * on, glass), CLS_STD, 1.0, 1.0);
      }
      let fall = q * vec2f(1.0, select(1.5, 0.62, q.y < 0.0)); let far = sat(length(fall) / (bw * 0.5 - abs(lp.x - bw * 0.5) + 0.001)); none.emissive = warm * 0.5 * on * (1.0 - far) * (1.0 - far) / (1.0 + 5.0 * far * far);
    }
    if (brick && what != 4u && fp.y < 0.2 && e.x > -0.13 && e.x < sz.x + 0.13 && e.y >= sz.y && e.y < sz.y + 0.2) { return Surf(mix(unpackRgb(B.trim), vec3f(0.42, 0.38, 0.31), 0.6) * (0.9 + 0.2 * vnoise(vec2f(u * 9.0, y * 6.0))), 0.8, normalize(vec3f(0.0, -0.1, 1.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    return none;
  }
  let p = e + d.xy * (rec / max(-d.z, 0.05)); let far = fp.x > 0.4 * sz.x;
  if (!far && (p.x < 0.0 || p.x > sz.x || p.y < 0.0 || p.y > sz.y)) { // the reveal
    var c = masonry(style); if (what == 1u) { gMasonry.to = unpackRgb(B.trim); gMasonry.by = 0.85; }
    c.n = normalize(vec3f(select(select(0.0, 1.0, p.x < 0.0), -1.0, p.x > sz.x), select(select(0.0, 1.0, p.y < 0.0), -1.0, p.y > sz.y), 0.2)); c.ao = 0.55; c.sun = revealSun(e, sz, rec * 0.5, L); return c;
  }
  let q = clamp(p, vec2f(0.0), sz); let near = 1.0 - smoothstep(0.012, 0.05, max(fp.x, fp.y)); let edge = min(min(q.x, sz.x - q.x), sz.y - q.y); let dirt = vnoise(vec2f(u * 2.1, h * 1.3) + f32(s & 31u));
  var o = Surf(STEEL_PAINT[(s >> 7u) & 7u], 0.46, up, 0.0, vec3f(0.0), CLS_STD, revealSun(q, sz, rec, L), 0.86);
  switch (what) {
    case 1u: { // painted wood, panels, glass above
      let trim = unpackRgb(B.trim); let H = 2.1; let lit = select(0.0, 1.0, hash1(s, 78u) < 0.62) * litChance(1u, frame.misc.y) * 1.5; let glow = vec3f(1.0, 0.7, 0.38) * lit * nightGain() * 0.42;
      if (edge < 0.075 || abs(q.y - H - 0.03) < 0.035) { o.albedo = trim; o.n = normalize(vec3f(select(0.0, select(-0.4, 0.4, q.x > sz.x * 0.5), q.x < 0.075 || q.x > sz.x - 0.075) * near, 0.0, 1.0)); return o; }
      if (q.y > H) { return Surf(vec3f(0.05), 0.03, paneNormal(s, q, 2.0), 1.0, glow + frame.amb.rgb * 0.02, CLS_GLASS, o.sun, 0.9); }
      let l = vec2f(q.x - 0.075, q.y); let lw = sz.x - 0.15; let c = DOOR_PAINT[(s >> 3u) & 7u]; o.albedo = c * (0.92 + 0.16 * vnoise(l * vec2f(26.0, 2.0))); o.rough = 0.3;
      let col = step(lw * 0.5, l.x); let fx = l.x - col * lw * 0.5; let x0 = select(0.12, 0.045, col > 0.5); let x1 = lw * 0.5 - select(0.045, 0.12, col > 0.5); var y0 = 0.2; var y1 = 0.82; if (l.y > 0.88) { y0 = 0.96; y1 = 1.2; } if (l.y > 1.24) { y0 = 1.3; y1 = 1.96; }
      let ex = min(fx - x0, x1 - fx); let ey = min(l.y - y0, y1 - l.y); let ee = min(ex, ey); let pane_ = y0 > 1.25 && r2 < 0.5;
      if (pane_ && ee > 0.0) { return Surf(vec3f(0.05), 0.05, paneNormal(s + 1u, q, 3.0), 1.0, glow * 0.8 + frame.amb.rgb * 0.02, CLS_GLASS, o.sun, 0.9); }
      o.n = normalize(bevel(ee, 0.028, ex < ey, vec2f(select(-1.0, 1.0, fx > 0.5 * (x0 + x1)), select(-1.0, 1.0, l.y > 0.5 * (y0 + y1))), near)); o.ao *= 1.0 - 0.3 * near * f32(ee > 0.0 && ee < 0.028);
      let two = sz.x > 1.5; if (two && abs(l.x - lw * 0.5) < 0.006) { o.albedo = vec3f(0.006); return o; } let k = l - vec2f(select(select(0.07, lw - 0.07, r > 0.5), lw * 0.5 + 0.075, two), 1.02); if (length(k) < 0.032) { return Surf(vec3f(0.7, 0.5, 0.2), 0.22, normalize(vec3f(k / 0.032, 0.8)), 1.0, vec3f(0.0), CLS_STD, o.sun, 1.0); }
      if (!two && r2 > 0.35 && abs(l.x - lw * 0.5) < 0.12 && abs(l.y - 0.89) < 0.022) { o.albedo = vec3f(0.62, 0.44, 0.18); o.metal = 0.9; o.rough = 0.3; o.n = up; }
      if (l.y < 0.012 || min(l.x, lw - l.x) < 0.006) { o.albedo = vec3f(0.006); }
    }
    case 2u, 3u: { // roller door, or the panels of a garage
      if (r2 > 0.5) { o.albedo = select(vec3f(0.36, 0.365, 0.36), vec3f(0.55, 0.53, 0.48), what == 3u); } if (edge < 0.07) { o.albedo *= 0.55; return o; }
      if (what == 2u) { let g = fract(q.y / 0.085); o.n = normalize(vec3f(0.0, (0.5 - g) * 1.25 * near, 1.0)); o.ao *= mix(1.0, 0.72 + 0.28 * smoothstep(0.0, 0.25, g), near); o.rough = 0.42; o.metal = 0.25; }
      else { let c = vec2f((sz.x - 0.14) / 4.0, sz.y / 4.0); let g = vec2f(q.x - 0.07, q.y); let f = g - floor(g / c) * c; let m = min(f, c - f) - vec2f(0.07, 0.09); let ee = min(m.x, m.y); o.n = normalize(bevel(ee, 0.03, m.x < m.y, vec2f(select(-1.0, 1.0, f.x > c.x * 0.5), select(-1.0, 1.0, f.y > c.y * 0.5)), near)); o.albedo *= 1.0 - 0.75 * boxcov(f.y, 0.0, 0.01, fp.y, c.y); }
      if (q.y < 0.09) { o.albedo = vec3f(0.018); o.rough = 0.8; o.metal = 0.0; } o.albedo *= 1.0 - 0.45 * smoothstep(1.1, 0.0, q.y) * (0.35 + 0.65 * dirt);
    }
    case 4u: { // louvres
      let blade = select(0.11, 0.16, glassy); let g = fract(q.y / blade); let deep = mix(0.42, 0.18 + 0.82 * smoothstep(0.12, 0.5, g), 1.0 - smoothstep(0.03, 0.11, fp.y)); o.albedo = select(select(vec3f(0.24, 0.245, 0.25), vec3f(0.045), r2 > 0.6), unpackRgb(B.trim), glassy || r2 < 0.3); o.metal = 0.3;
      if (edge < 0.05 || q.y < 0.05) { return o; } if (glassy) { o.albedo *= 1.0 - 0.6 * boxcov(abs(q.x - sz.x * 0.5), 0.0, 0.015, fp.x, sz.x); } o.albedo *= deep; o.n = normalize(vec3f(0.0, (0.55 - g) * 1.5 * near, 1.0)); o.ao *= 0.8;
    }
    case 5u: { // a cellar window
      if (edge < 0.045 || q.y < 0.045 || abs(q.x - sz.x * 0.5) < 0.018) { o.albedo = mix(unpackRgb(B.trim), vec3f(0.5), 0.5); return o; }
      return Surf(vec3f(0.045), 0.08, paneNormal(s, q, 3.0), 1.0, vec3f(1.0, 0.75, 0.45) * 0.12 * nightGain() * step(0.75, r2) + frame.amb.rgb * 0.02, CLS_GLASS, o.sun, 0.8);
    }
    default: { // steel
      if (edge < 0.055) { o.albedo *= 0.62; o.n = normalize(vec3f(select(0.0, select(-0.4, 0.4, q.x > sz.x * 0.5), q.y < sz.y - 0.055) * near, 0.0, 1.0)); return o; }
      let two = sz.x > 1.5; let lw = select(sz.x - 0.11, sz.x * 0.5 - 0.055, two); var l = q.x - 0.055; let other = two && l > lw; if (other) { l = 2.0 * lw - l; } if (l > lw - 0.005 || q.y < 0.014) { o.albedo = vec3f(0.006); return o; }
      let seen = rnd < near; let r3 = hash1(s, 79u); let top = sz.y - 0.055 - q.y; let steelN = vec3f(0.5, 0.5, 0.49);
      // three hinges on one edge; on the other a plate with lever and lock, or a pull with a plate behind it; both throw a little shade
      if (seen && l < 0.018) { let hy = min(min(abs(q.y - 0.24), abs(q.y - 1.08)), abs(top - 0.2)); if (hy < 0.055) { let g = fract(hy / 0.022); return Surf(steelN * select(0.8, 0.45, g < 0.12), 0.4, normalize(vec3f((l - 0.009) / 0.009 * 0.6, 0.0, 1.0)), 0.8, vec3f(0.0), CLS_STD, o.sun, 0.8); } }
      let k = vec2f(l - (lw - 0.075), q.y - 1.02);
      if (r3 < 0.72) {
        let bar = abs(k - vec2f(-0.052, 0.012)) - vec2f(0.066, 0.0095); let lock = length(k - vec2f(0.0, 0.066));
        if (max(bar.x, bar.y) < 0.0 && seen) { return Surf(steelN * 1.15, 0.26, normalize(vec3f(0.0, (k.y - 0.012) / 0.0095 * 0.8, 1.0)), 0.95, vec3f(0.0), CLS_STD, o.sun, 1.0); }
        if (abs(k.x) < 0.027 && abs(k.y) < 0.11) { let under = select(1.0, 0.6, k.y < 0.003 && k.y > -0.02); return Surf(steelN * select(0.92 * under, select(1.05, 0.12, lock < 0.005), lock < 0.015 && seen), 0.36, normalize(vec3f(select(0.0, sign(k.x) * 0.5, abs(k.x) > 0.023), 0.0, 1.0)), 0.9, vec3f(0.0), CLS_STD, o.sun, 1.0); }
        if (seen && k.x < 0.0 && k.x > -0.125 && k.y < 0.003 && k.y > -0.022) { o.albedo *= 0.5; }
      } else {
        if (abs(k.x + 0.02) < 0.011 && abs(k.y - 0.08) < 0.15 && seen) { return Surf(steelN * 1.1, 0.26, normalize(vec3f((k.x + 0.02) / 0.011 * 0.8, 0.0, 1.0)), 0.95, vec3f(0.0), CLS_STD, o.sun, 1.0); }
        if (abs(k.x + 0.02) < 0.05 && abs(k.y - 0.08) < 0.2) { return Surf(steelN * select(0.85, 0.5, k.x > -0.009 && k.x < 0.004 && abs(k.y - 0.07) < 0.15), 0.38, up, 0.9, vec3f(0.0), CLS_STD, o.sun, 1.0); }
      }
      // the closer under the head of the frame, with its arm
      if (r3 > 0.35 && seen && top > 0.0) {
        let c = abs(vec2f(l - 0.27, top - 0.075)) - vec2f(0.15, 0.028); if (max(c.x, c.y) < 0.0) { return Surf(vec3f(0.3, 0.3, 0.3), 0.45, normalize(vec3f(0.0, (0.075 - top) / 0.028 * 0.45, 1.0)), 0.5, vec3f(0.0), CLS_STD, o.sun, 1.0); }
        if (l > 0.24 && l < 0.56 && abs(top - (0.045 - 0.125 * (l - 0.24))) < 0.009) { return Surf(vec3f(0.36), 0.4, up, 0.7, vec3f(0.0), CLS_STD, o.sun, 1.0); }
        if (l > 0.12 && l < 0.43 && top > 0.1 && top < 0.125) { o.albedo *= 0.62; }
      }
      // a narrow pane of wired glass by the lock in its own frame
      let pw = vec2f(l - (lw - 0.24), q.y - 1.5); if (r2 < 0.42 && abs(pw.x) < 0.085 && abs(pw.y) < 0.34 && max(abs(pw.x) - 0.066, abs(pw.y) - 0.321) > 0.0) { o.albedo *= 0.75; o.n = normalize(vec3f(select(0.0, sign(pw.x) * 0.5, abs(pw.x) > 0.066) * near, select(0.0, sign(pw.y) * 0.5, abs(pw.y) > 0.321) * near, 1.0)); return o; }
      if (r2 < 0.42 && abs(pw.x) < 0.067 && abs(pw.y) < 0.322) { return Surf(vec3f(0.05), 0.05, up, 1.0, vec3f(1.0, 0.85, 0.62) * 0.2 * nightGain() * step(0.15, r2), CLS_GLASS, o.sun, 0.9); }
      if (r2 > 0.3 && q.y > 0.03 && q.y < 0.28 && l > 0.03 && l < lw - 0.03) { let scuff = vnoise(vec2f(l * 9.0, q.y * 60.0)); o.albedo = vec3f(0.42) * (0.85 + 0.2 * scuff); o.metal = 0.85; o.rough = 0.32 + 0.16 * scuff; } o.albedo *= 1.0 - 0.4 * smoothstep(0.9, 0.0, q.y) * dirt - 0.12 * dirt; o.n = normalize(vec3f((vnoise(vec2f(l * 3.0, q.y * 2.0)) - 0.5) * 0.05, 0.0, 1.0));
    }
  }
  return o;
}
