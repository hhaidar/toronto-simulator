// Glazed ground floors without shops: frames, doors, and the hall or the rooms behind them. One record per stretch of wall, in the same buffer and of
// the same shape as those of the shops (front.wgsl), written by src/world/lobbies.ts.
/** No room of its own: windows like those upstairs. */
const F_WINDOWS: u32 = 1u << 28u;
/** People live or sleep on the floors above. */
const F_HOMES: u32 = 1u << 29u;
const LOBBY_SILL: f32 = 0.23;
/** Height of the transom above the floor, just over the doors. */
const LOBBY_DOOR: f32 = 2.36;

/** Where a front is much higher than the room behind it, a floor lies above that room and other rooms above the floor. */
fn lobbySplit(sh: Shop, glass: f32) -> f32 { let h = ROOM_SIZES[sh.kind & 255u].y; return select(0.0, h, ROOM_OPEN[sh.kind & 255u] == 0u && glass > h * 1.25); }
/** Where one room of a landmark ends and the next begins, the pier in front of the glass stands on the next one's side. So a closed room there ends so many metres earlier, with the end of a wall as dark as that pier: else one looks past the end of its window bench. Behind the frames of ordinary lobbies nothing of it shows. */
const PANE_END: f32 = 0.15;
/** Light that comes out. p = from u0 along the wall, above the floor, behind the wall; d.z = inwards; glass = height of the front above the floor. */
fn lobbyRoom(sh: Shop, p0: vec3f, d0: vec3f, glass: f32, fp: f32) -> vec3f {
  let layer = sh.kind & 255u; let R = ROOM_SIZES[layer]; let W = sh.u1 - sh.u0; let part = b8(sh.room, 24u) / 255.0; var p = p0; var d = d0; var clear = glass; let split = lobbySplit(sh, glass);
  let lamp = vec3f(shopLamps(sh, shopOpen(sh)) * 0.95 * (0.35 + 0.65 * frame.sunDir.w)); let day = roomDay();
  if (split > 0.0) {
    if (p.y > split + 0.4) { // other rooms on the floor above
      let i = floor(p.x / 5.2); let cell = select(ROOM_OFFICES, ROOM_HOMES, (sh.kind & F_HOMES) != 0u) + hashU3(sh.seed, u32(i), 7u) % 3u; let Q = ROOM_SIZES[cell]; let k = vec2f(Q.x / 5.2, Q.y / (glass - split - 0.4));
      let c = roomFar(cell, clamp(vec3f((p.x - i * 5.2) * k.x, (p.y - split - 0.4) * k.y, p.z), vec3f(0.0), Q), vec3f(d.xy * k, d.z), Q, fp * k.y); seenAt(p0.z, d0.z, gExit); return roomLight(c, lamp * 0.8, day);
    }
    clear = split;
  }
#ifdef ROOMS
  if (ROOM_OPEN[layer] > 0u) { // where its mesh ends: the copies as furnishHall and Solids.update (REACH, 31 m) lay them out
    let b = fract(sh.u0 / R.x + part) * R.x; let s0 = -b - ceil(max(HALL_PAST - b, 0.0) / R.x) * R.x; let eye = p0.x - d0.x / max(d0.z, 1e-3) * (gOut + p0.z); let reach = sqrt(max(961.0 - gOut * gOut, 0.0));
    gEnds = s0 + R.x * vec2f(max(floor((eye - reach - s0) / R.x), 0.0), min(ceil((W + HALL_PAST - s0) / R.x), floor((eye + reach - s0) / R.x) + 1.0)) - p0.x; if ((sh.kind & F_MIRROR) != 0u) { gEnds = -gEnds.yx; }
  }
#endif
  var turn = (sh.kind & F_MIRROR) != 0u;
  if (ROOM_OPEN[layer] > 0u) { p.x = fract((p.x + sh.u0) / R.x + part) * R.x; } // a hall is as wide as its building, whatever stands in front of it
  else if (W - p.x < PANE_END && R.x < 13.3 && (sh.frame & 0x80000000u) == 0u) { return 0.2 * rowWall(p0.z, d0.z, lamp, day); }
  else if (W > R.x * ROW) { let at = rowSpot(sh, R.x, p.x); if (at.w > 0.5) { return rowWall(p0.z, d0.z, lamp, day); } p.x = at.x; d.x /= at.y; turn = turn != (at.z > 0.5); } // closed rooms stand side by side
  else if (W > R.x) { p.x *= R.x / W; d.x *= R.x / W; } else { p.x += (R.x - W) * part; }
  if (turn) { p.x = R.x - p.x; d.x = -d.x; }
  let high = max(R.y, ROOM_TOP[layer]); let k = min(high / clear, 1.0); p.y *= k; d.y *= k;
  return roomSeen(layer, sh.slot & 255u, b8(sh.slot, 8u) / 255.0, clamp(p, vec3f(0.0), vec3f(R.x, high, R.z)), d, R, p0.z, d0.z, lamp, day, fp * k, false, b8(sh.slot, 24u) / 255.0);
}

/** One more bar from a to b in front of the glass. c.x = covered by fronts of bars so far, c.y = by their sides; slip = how far the ray moves on its way from their fronts to the glass. */
fn lobbyBar(c: vec2f, p: f32, a: f32, b: f32, slip: f32, fp: f32) -> vec2f {
  let front = boxcov(p, a, b, fp, 1000.0); let away = select(p - b, a - p, slip > 0.0); let side = sat((abs(slip) - away) / max(fp, 1e-4) + 0.5) * step(0.0, away) * (1.0 - front);
  return 1.0 - (1.0 - c) * (1.0 - vec2f(front, side));
}
fn lobbyFront(B: Bldg, W: Wall, wid: u32, sh: Shop, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf {
  let style = B.info & 15u; let seed = B.info >> 16u; let stone = style >= 3u && style != 12u && style != 5u; let windows = (sh.kind & F_WINDOWS) != 0u; let at = u - sh.u0; let w = sh.u1 - sh.u0;
  let nb = max(1.0, round(w / 2.6)); let bw = w / nb; let bi = min(floor(at / bw), nb - 1.0); let x = at - bi * bw; let m = select(0.05, min(bw * 0.18, 0.5), stone); let sill = select(LOBBY_SILL, 0.85, windows && stone); let top = B.groundH - 0.5; let recess = select(0.12, 0.35, stone);
  let sz = vec2f(bw - 2.0 * m, top - sill); let p0 = vec2f(x - m, y - sill); let slant = d.xy / max(-d.z, 0.05); let p = p0 + slant * recess; let up = vec3f(0.0, 0.0, 1.0);
  if (rnd >= boxcov(x, m, bw - m, fp.x, bw) * boxcov(y, sill, top, fp.y, 1000.0)) {
    var c = masonry(style); if (style == 9u || style == 3u) { c.albedo *= 1.0 - 0.5 * boxcov(fract(y / 0.62) * 0.62, 0.0, 0.035, fp.y, 0.62); } return c; // rustication
  }
  if (p.x <= 0.0 || p.y <= 0.0 || p.x >= sz.x || p.y >= sz.y) { // the sides of the opening
    var c = masonry(style); c.ao = 0.6; c.sun = revealSun(p0, sz, recess * 0.5, L);
    c.n = normalize(vec3f(select(select(0.0, 1.0, p.x <= 0.0), -1.0, p.x >= sz.x), select(select(0.0, 1.0, p.y <= 0.0), -1.0, p.y >= sz.y), 0.2)); return c;
  }
  gBack = recess; let sun = revealSun(p, sz, recess, L); let use_ = (B.info >> 4u) & 15u;
  if (windows) {
    let home = use_ == 1u || use_ == 2u; let k = select(2.0, 1.0, home); let ri = floor(bi / k); let sr = hashU3(sh.seed, u32(ri), 11u); let lit = select(0.0, 1.0, hash1(sr, 3u) < litChance(use_, frame.misc.y)); let H = B.groundH - 0.3;
    return window(Glazed(style, use_, hashU2(sr, u32(bi)), sr, p, sz, vec2f((at + slant.x * recess - ri * k * bw) / (k * bw) - 0.5, (y + slant.y * recess - 0.17) / H - 0.5), vec3f(k * bw, H, select(7.5, 5.0, home)), Win(0.0, 0.0, 0.0, 0.0, recess, 0.05, 1.0, select(1.0, 2.0, sz.y > 3.2), 0.0), fract(rnd * 3.77), select(ROOM_OFFICES, ROOM_HOMES, home) + (sr >> 9u) % 4u, lit, false), sun);
  }
  // frames: round the opening, a bar above the doors, one more half way up where the front is very high
  let slip = slant * 0.06; let floor_ = SHOP_FLOOR - sill; let glass = top - SHOP_FLOOR; let T = LOBBY_DOOR + floor_; let split = lobbySplit(sh, glass); var v = vec2f(0.0); var h = vec2f(0.0);
  v = lobbyBar(v, p.x, 0.0, 0.05, slip.x, fp.x); v = lobbyBar(v, p.x, sz.x - 0.05, sz.x, slip.x, fp.x); h = lobbyBar(h, p.y, 0.0, 0.06, slip.y, fp.y); h = lobbyBar(h, p.y, sz.y - 0.06, sz.y, slip.y, fp.y);
  let rest = select(sz.y, split + floor_, split > 0.0) - T; if (rest > 0.5) { h = lobbyBar(h, p.y, T - 0.03, T + 0.03, slip.y, fp.y); } if (rest > 3.0) { h = lobbyBar(h, p.y, T + rest * 0.5 - 0.025, T + rest * 0.5 + 0.025, slip.y, fp.y); }
  if (split > 0.0) { h = lobbyBar(h, p.y, split + floor_ - 0.08, split + floor_ + 0.42, slip.y, fp.y); }
  // two glazed doors with a rail at the foot and upright pulls
  let off = bi - floor(sh.door / bw); let every = 2.0 * round(ROOM_SIZES[sh.kind & 255u].x / 2.6); // long halls have more than one pair, each time behind them the same way in
  let door = sh.door >= 0.0 && select(off == 0.0, off == every * round(off / every), ROOM_OPEN[sh.kind & 255u] > 0u); let c = p.x - sz.x * 0.5; let half_ = min(sh.doorW * 0.5, sz.x * 0.5 - 0.05); var dark = 0.0; let foot = p.y - floor_;
  if (door && p.y < T) {
    let a = abs(c); v = lobbyBar(v, c, -0.055, 0.055, slip.x, fp.x); v = lobbyBar(v, c, half_ - 0.055, half_ + 0.04, slip.x, fp.x); v = lobbyBar(v, c, -half_ - 0.04, -half_ + 0.055, slip.x, fp.x); if (a < half_) { h = lobbyBar(h, foot, 0.0, 0.2, slip.y, fp.y); }
    dark = max(boxcov(c, -0.004, 0.004, fp.x, 1000.0), boxcov(a - half_, -0.002, 0.004, fp.x, 1000.0));
    if (fp.y < 0.03) { let q = vec2f(c, foot) - slant * 0.05; let r = abs(abs(q.x) - 0.115); if (r < 0.016 && q.y > 0.72 && q.y < 1.72) { return Surf(vec3f(0.62), 0.2, normalize(vec3f((abs(q.x) - 0.115) / 0.016 * sign(q.x), 0.0, 0.7)), 1.0, vec3f(0.0), CLS_STD, sun, 1.0); } }
  }
  let front = 1.0 - (1.0 - v.x) * (1.0 - h.x); let side = (1.0 - front) * (1.0 - (1.0 - v.y) * (1.0 - h.y)); let sharp = smoothstep(1.1, 0.5, max(fp.x, fp.y) / 0.05); let r = fract(rnd * 3.17 + 0.29);
  if (r < front * sharp) { var s = frontFrame(sh.frame, up, 1.0); s.albedo *= 1.0 - 0.9 * dark; s.sun = sun; return s; }
  if (r < (front + side) * sharp) { var s = frontFrame(sh.frame, normalize(select(vec3f(0.0, -sign(slip.y), 0.25), vec3f(-sign(slip.x), 0.0, 0.25), v.y > 0.01)), 0.7); s.sun = sun; return s; }
  let soft = (front + side) * (1.0 - sharp); let g = p + slip; let frameC = unpackRgb(sh.frame); let shade = frameC * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05);
  var s = Surf(vec3f(PANE2) * (1.0 - 0.8 * soft), 0.018, paneNormal(hashU3(sh.seed, u32(bi), select(0u, 1u, p.y > T)), g, 1.0), 1.0, vec3f(0.0), CLS_GLASS, sun, 1.0);
  s.emissive = mix(lobbyRoom(sh, vec3f(at + slant.x * (recess + 0.06), max(y - SHOP_FLOOR + slant.y * (recess + 0.06), 0.0), recess + 0.06), vec3f(d.xy, -d.z), glass, fp.y) * 0.88 * seeIn(-d.z), shade, soft); return s;
}
