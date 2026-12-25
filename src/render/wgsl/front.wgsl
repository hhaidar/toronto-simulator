// Shop fronts. Every shop carries its own measures, materials and hours (src/world/fronts.ts). A front has real depth: masonry in the plane
// of the wall, frames and bars behind it, the glass behind those, an entrance set back into the shop, and the room at the end.
struct Shop {
  /** from the first corner of the wall */ u0: f32, u1: f32, /** middle and width of the door, from u0 */ door: f32, doorW: f32,
  /** 0-7 room, 8-11 look, then flags */ kind: u32, seed: u32, /** opening and closing time in 1/8 h, 16-23 strength of its lamps */ hours: u32, /** 0-7 place of its pictures + 1, 8-15 how far they have faded in; 16-23 while somebody is at the door: 1 + its place in `doorsNow`; 24-31 how far the room as a solid thing has come in */ slot: u32,
  /** colours with 8 bits of finish on top */ frame: u32, base: u32, accent: u32, light: u32,
  /** sill, top of the glass, bar above the door (2 cm each), pier (cm) */ size: u32, /** spacing of bars (2 cm), rows, width of bars (5 mm), their depth (cm); frame plane (2 cm), entrance depth (10 cm) and margin (5 cm) */ grid: u32,
  /** width, height, depth of the room (4 cm); which part of it is seen, or where a wide shop starts to show its other end */ room: u32, /** first sticker, 28-31 how many */ notes: u32,
}
const LOOK_METAL: u32 = 0u;
const LOOK_WOOD: u32 = 1u;
const LOOK_GLASS: u32 = 2u;
const LOOK_NIGHT: u32 = 3u;
const LOOK_GARAGE: u32 = 4u;
/** src/shared/room-row.ts: from how many times its width on a room stands there more than once; half the wall between two; free space beside a door. */
const ROW: f32 = 1.3;
const ROW_WALL: f32 = 0.09;
const ROW_CLEAR: f32 = 0.35;
const F_MIRROR: u32 = 1u << 12u;
const F_DOUBLE: u32 = 1u << 13u;
const F_PILASTER: u32 = 1u << 14u;
const F_GRILLE: u32 = 1u << 15u;
const F_STRIP: u32 = 1u << 16u;
const F_CAFE: u32 = 1u << 17u;
const F_DRAPES: u32 = 1u << 18u;
const F_PULSE: u32 = 1u << 19u;
const F_TWO: u32 = 1u << 20u;
const F_SLIDE: u32 = 1u << 21u;
const F_CORNICE: u32 = 1u << 22u;
const F_BLIND: u32 = 1u << 23u;
const F_FILM: u32 = 1u << 24u;
const F_NIGHTLIGHT: u32 = 1u << 25u;
const F_LEADED: u32 = 1u << 26u;
const F_AJAR: u32 = 1u << 27u;
const F_PAPER: u32 = 1u << 28u;
/** Height of the shop's floor above the road, a little over the pavement. */
const SHOP_FLOOR: f32 = 0.17;
struct Sticker { /** middle and half size on the glass; half width < 0: it glows */ at: vec4f, /** page + corner, size in the sign pages */ uv: vec4f }
#ifdef FRONTS
var<storage, read> stickers: array<Sticker>;
var signsTex: texture_2d_array<f32>;
var signsTexSampler: sampler;
/** Doors that somebody goes through: how far the left and the right leaf (as seen from the street) have swung in, 0..1, and how far they had in the last frame. */
var<storage, read> doorsNow: array<vec4f>;
#endif

fn b8(v: u32, s: u32) -> f32 { return f32((v >> s) & 255u); }
fn atDoor(sh: Shop) -> u32 { return (sh.slot >> 16u) & 255u; }
/** Is the shop open? Closing times after midnight are above 24. */
fn shopOpen(sh: Shop) -> f32 {
  let a = b8(sh.hours, 0u) / 8.0; let b = b8(sh.hours, 8u) / 8.0; if (b - a > 23.8) { return 1.0; }
  let h = frame.misc.y; let t = select(h, h + 24.0, h + 24.0 < b + 0.05); return smoothstep(a, a + 0.03, t) * (1.0 - smoothstep(b, b + 0.03, t));
}
/** Strength of the lamps: a while before opening and after closing half of them burn, at night a few. */
fn shopLamps(sh: Shop, open: f32) -> f32 {
  let a = b8(sh.hours, 0u) / 8.0; let b = b8(sh.hours, 8u) / 8.0; let h = frame.misc.y; let t = select(h, h + 24.0, h + 24.0 < b + 1.0);
  let around = step(a - 0.7, t) * step(t, b + 0.8); let rest = select(0.07, 0.3, (sh.kind & F_NIGHTLIGHT) != 0u && (h > 17.0 || h < 1.5));
  return mix(max(rest, 0.45 * around), 1.0, open) * (0.6 + 0.8 * b8(sh.hours, 16u) / 255.0);
}
/** Open to the street: doors fastened back and garage doors up on a dry day of the warm months. */
fn shopAiry() -> f32 { return select(0.0, 1.0, frame.misc.z < 1.5 && frame.wx0.x < 0.02 && frame.misc.y > 9.0); }

/** Sheets of brown or white paper taped up inside the windows of an empty shop. rgb = colour, a = how much of the pixel they cover; they end at different heights. */
fn paperUp(sh: Shop, p: vec2f, fp: vec2f) -> vec4f {
  let w = 0.92; let g = p.x / w + f32(sh.seed & 15u) * 0.21; let id = hashU2(sh.seed, u32(max(floor(g), 0.0))); let x = fract(g) * w; let r = hash1(id, 3u); let top = 2.02 + 0.5 * r + 0.03 * (vnoise(vec2f(p.x * 5.0, r * 9.0)) - 0.5);
  let creased = 0.9 + 0.16 * vnoise(vec2f(p.x * 2.3 + r * 7.0, p.y * 1.1)) + 0.07 * vnoise(p * vec2f(9.0, 4.0)); let seam = 1.0 - 0.3 * boxcov(x, 0.0, 0.012, max(fp.x, 0.004), w); let c = select(vec3f(0.29, 0.195, 0.11), vec3f(0.46, 0.455, 0.43), (sh.seed & 0x700u) < 0x200u);
  return vec4f(c * creased * seam * (0.88 + 0.2 * hash1(id, 5u)), smoothstep(top + fp.y, top - fp.y, p.y));
}

#if defined(ROOMS) && defined(FRONTS)
/** Motion on the screen of the point `far` metres along the ray, which was somewhere else in the last frame: `by` = along the front, up, out of the wall. d = the ray as the front sees it, z out of the wall. */
fn ownMotion(d: vec3f, far: f32, by: vec3f) -> vec2f {
  let e = frame.invViewProj * vec4f((vec2f(gPixel) + 0.5) * frame.res.zw * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.5, 1.0); let r = normalize(e.xyz / e.w - frame.eye.xyz); let k = max(dot(d.xz, d.xz), 1e-6);
  let T = vec2f(r.x * d.x + r.z * d.z, r.z * d.x - r.x * d.z) / k; let p = frame.camPos.xyz + r * far; let q = p + vec3f(T.x * by.x - T.y * by.z, by.y, T.y * by.x + T.x * by.z); // (the wall faces -T.y, T.x)
  let a = frame.viewProjU * onLand(p); let b = frame.prevViewProjU * onLand(q); return (a.xy / a.w - b.xy / b.w) * vec2f(0.5, -0.5);
}
#endif
/** Closed rooms side by side behind a front W wide, each w wide: roomRow() in src/shared/room-row.ts, word for word; `bun tools/sim/room-row.ts` compares the two. x: left wall of the first one, y: from one to the next, z: how much each is pulled, w: how many. */
fn roomRow(W: f32, w: f32, door: f32, doorW: f32) -> vec4f {
  let clear = doorW * 0.5 + ROW_CLEAR; var n = max(floor(W / w + 0.5), 2.0); var wide = 1.0; var pace = w; var first = 0.0;
  for (var i = 0; i < 2; i++) {
    if (i > 0) { n += 1.0; } wide = max(W / (n * w), 1.0); pace = wide * w; let spare = 0.5 * (n * pace - W); var fits = true; first = -spare;
    if (door > 0.0) { let k = min(max(floor((door - first) / pace + 0.5), 1.0), n - 1.0); let off = first + k * pace - door; if (abs(off) < clear) { let slip = select(clear, -clear, off < -0.01) - off; fits = abs(slip) <= spare; first += min(max(slip, -spare), spare); } }
    if (fits) { break; }
  }
  return vec4f(first, pace, wide, n);
}
/** x metres along such a front: x = metres from the left wall of the room that stands there, y: how much it is pulled, z: 1 = it is turned round on top of what the front says, w: 1 = here ends the wall between two of them. */
fn rowSpot(sh: Shop, w: f32, x: f32) -> vec4f {
  let row = roomRow(sh.u1 - sh.u0, w, sh.door, sh.doorW); let k = clamp(floor((x - row.x) / row.y), 0.0, row.w - 1.0); let at = x - row.x - k * row.y;
  let end = (at < ROW_WALL && k > 0.5) || (row.y - at < ROW_WALL && k < row.w - 1.5); return vec4f(at / row.z, row.z, select(0.0, 1.0, (u32(k) & 2u) != 0u), select(0.0, 1.0, end));
}
/** That end, right behind the glass: painted plaster. What the pictures of the rooms hold is light, not paint, so this is as bright as their walls usually are. */
fn rowWall(back: f32, into: f32, lamp: vec3f, day: vec3f) -> vec3f { seenAt(back, into, 0.0); return roomLight(vec4f(0.105, 0.098, 0.088, 0.1), lamp, day); }
/** Light that comes out of the room. p = point in the shop (from its left edge, above its floor, behind the wall), d = direction, both with z into the shop. */
fn shopRoom(sh: Shop, p0: vec3f, d0: vec3f, fp: f32, lamps: f32) -> vec3f {
  let W = sh.u1 - sh.u0; let R = vec3f(b8(sh.room, 0u), b8(sh.room, 8u), b8(sh.room, 16u)) * 0.04; var p = p0; var d = d0; let q = b8(sh.room, 24u) / 255.0;
  // natural size where it fits. A wide shop shows the left end of the room up to a bar near its middle, and the right end beyond that; where that would pull it too far, it stands there several times
  let two = (sh.kind & F_DOUBLE) != 0u; let cut = q * W; var turn = (sh.kind & F_MIRROR) != 0u; var end = false;
  let wide = ROOM_SIZES[sh.kind & 255u].x; if (select(W, max(cut, W - cut), two) > wide * ROW) { let at = rowSpot(sh, wide, p.x); // (R comes out of bytes and is up to 2 cm off)
    p.x = at.x; d.x /= at.y; turn = turn != (at.z > 0.5); end = at.w > 0.5; }
  else if (two) { let second = p.x > cut; let k = min(R.x / select(cut, W - cut, second), 1.0); p.x = select(p.x * k, R.x - (W - p.x) * k, second); d.x *= k; }
  else if (W > R.x) { p.x *= R.x / W; d.x *= R.x / W; } else { p.x += (R.x - W) * q; }
  if (turn) { p.x = R.x - p.x; d.x = -d.x; }
  p = clamp(p, vec3f(0.0), R); var lamp = vec3f(lamps * 0.95 * (0.35 + 0.65 * frame.sunDir.w)); if ((sh.kind & F_PULSE) != 0u) { lamp *= roomPulse(f32(sh.seed & 7u)); }
  if (end) { return rowWall(p0.z, d0.z, lamp, roomDay()); }
  return roomSeen(sh.kind & 255u, sh.slot & 255u, b8(sh.slot, 8u) / 255.0, p, d, R, p0.z, d0.z, lamp, roomDay(), fp, atDoor(sh) > 0u, b8(sh.slot, 24u) / 255.0);
}
/** What the pixel sees of the room is looked up once, at the end, whichever pane it looks through: where the ray enters, and how much of the light comes through; a = as an even glimmer. */
var<private> gAsk: vec4f; /** How far behind the plane of the wall the surface lies that was hit at the entrance; 0 elsewhere, below 0 where nothing is in the way into the shop. */ var<private> gDeep: f32;
var<private> gAskP: vec3f;
var<private> gAskD: vec3f;
fn askRoom(p: vec3f, d: vec3f, tint: vec3f) { gAskP = p; gAskD = vec3f(d.x, d.y, -d.z); gAsk = vec4f(tint, 0.0); }
fn shopFront(B: Bldg, style: u32, sh: Shop, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf {
  gAsk = vec4f(0.0); gDeep = 0.0; gFar = 0.0; var s = storefront(B, style, sh, u, y, d, L, fp, rnd, dx, dy); if (gDeep > 0.0) { gBack = gDeep; }
  if (any(gAsk > vec4f(0.0))) { let c = shopRoom(sh, gAskP, gAskD, fp.y, shopLamps(sh, shopOpen(sh))) * seeIn(-d.z); s.emissive += c * gAsk.rgb + lum(c) * gAsk.a; }
#if defined(ROOMS) && defined(FRONTS)
  if (gDeep != 0.0 && atDoor(sh) > 0u) { // somebody on their way in or out: in the entrance the street lights them like everybody else, further in the room does
    let seen = select((gOut + gDeep) / max(-d.z, 1e-3) - 0.02, gFar, gDeep < 0.0); let v = textureLoad(visitA, gPixel, 0); if (v.a > 0.0) {
      let g = textureLoad(guestTex, gPixel, 0); if (g.a > 0.0 && g.a < seen) {
        let q = textureLoad(visitB, gPixel, 0); let z = max(-d.z * g.a - gOut, 0.0); let hang = f32((sh.grid >> 16u) & 15u) * 0.02 + f32((sh.grid >> 20u) & 15u) * 0.1; let t = smoothstep(hang - 0.1, hang + 1.1, z); let cls = u32(v.a * 255.0 + 0.5) - 1u;
        gMove = q.zw; return Surf(v.rgb * v.rgb * (1.0 - t), select(0.75, 0.5, cls == CLS_SKIN), octDecode(q.xy), 0.0, g.rgb * t, cls, 1.0 - sat(z / 0.7), mix(1.0, 0.6, sat(z)));
      }
    }
    if (gMove.x > 8.0) { for (var i = 0; i < 4; i++) { // their outline moves with them (elsewhere taa.wgsl sees to that, by what is nearer; here all of it is as far away as the wall)
      let q = gPixel + vec2i(2 * (i & 1) - 1, (i & 2) - 1); if (textureLoad(visitA, q, 0).a > 0.0) { let far = textureLoad(guestTex, q, 0).a; if (far > 0.0 && far < seen) { gMove = textureLoad(visitB, q, 0).zw; } }
    } }
  }
#endif
  return s;
}

/** Tiles, panels, stone: whatever covers the solid parts of a front. p in metres. */
fn frontCover(kind: u32, c: vec3f, p: vec2f, sd: u32, dx: vec2f, dy: vec2f, fp: vec2f) -> Surf {
  var s = Surf(c, 0.42, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); let near = 1.0 - smoothstep(0.008, 0.03, max(fp.x, fp.y));
  switch (kind) {
    case 1u, 2u: { // glazed tiles, in running bond or as small squares
      let t = select(vec2f(0.152, 0.076), vec2f(0.026, 0.026), kind == 2u); let row = floor(p.y / t.y); let q = vec2f(p.x / t.x + select(0.5 * f32(i32(row) & 1), 0.0, kind == 2u), p.y / t.y); let id = floor(q); let f = (q - id) * t; let gw = select(0.003, 0.002, kind == 2u);
      let g = max(boxcov(f.x, 0.0, gw, fp.x, t.x), boxcov(f.y, 0.0, gw, fp.y, t.y)); let h = hash2f(id + f32(sd & 255u)); let e = (f / t - 0.5) * 2.0; let k = near * (1.0 - g);
      s.albedo = mix(c * (1.0 + (h - 0.5) * select(0.16, 0.5, kind == 2u) * near), vec3f(0.3, 0.29, 0.27), g); s.rough = mix(0.09, 0.8, g); s.ao = 1.0 - 0.35 * g;
      s.n = normalize(vec3f(pow(e.x, 7.0) * 0.55 * k + (h - 0.5) * 0.03 * k, pow(e.y, 7.0) * 0.55 * k + (hash2f(id + 7.7) - 0.5) * 0.03 * k, 1.0));
    }
    case 3u: { let t = pbr(select(T_brick_red, T_brick_dark, (sd & 4u) != 0u), vec2f(p.x, -p.y), dx * vec2f(1.0, -1.0), dy * vec2f(1.0, -1.0), 0.0); s.albedo = c * t.tint; s.rough = t.rough; s.n = normalize(vec3f(t.n, 1.0)); s.ao = t.ao; }
    case 4u, 8u: { // polished slabs
      let t = pbr(select(T_granite, T_marble, kind == 8u), p, dx, dy, 0.0); let w = 0.6 + 0.3 * f32(sd & 1u); let j = boxcov(fract(p.x / w) * w, 0.0, 0.004, fp.x, w); s.albedo = c * mix(vec3f(1.0), t.tint, 0.9) * (1.0 - 0.6 * j); s.rough = 0.12; s.ao = 1.0 - 0.3 * j;
    }
    case 5u: { // raised wood panels
      let w = 0.62 + 0.2 * hash1(sd, 31u); let q = vec2f(fract(p.x / w) * w, p.y); let e = min(min(q.x, w - q.x), min(q.y - 0.02, 0.52 - q.y)); let b = smoothstep(0.055, 0.062, e) - smoothstep(0.085, 0.092, e); let gx = select(-1.0, 1.0, q.x < w * 0.5); let side = min(q.x, w - q.x) < min(q.y - 0.02, 0.52 - q.y);
      s.n = normalize(vec3f(select(0.0, -gx, side) * b * 0.7 * near, select(select(1.0, -1.0, q.y < 0.27), 0.0, side) * b * 0.7 * near, 1.0)); s.rough = 0.32; s.ao = 1.0 - 0.25 * b * near; s.albedo = c * (0.94 + 0.12 * vnoise(p * vec2f(3.0, 40.0)) * near);
    }
    case 6u: { let t = pbr(T_metal_brushed, p, dx, dy, 0.0); s.albedo = c * mix(vec3f(1.0), t.tint, 0.4); s.rough = 0.36; s.metal = 0.6; let j = boxcov(fract(p.x / 1.1) * 1.1, 0.0, 0.004, fp.x, 1.1); s.albedo *= 1.0 - 0.5 * j; }
    case 7u: { // upright boards
      let w = 0.093; let i = floor(p.x / w); let f = fract(p.x / w) * w; let g = boxcov(f, 0.0, 0.006, fp.x, w); let t = pbr(T_wood_planks, p.yx, dx.yx, dy.yx, 1.4); s.albedo = c * mix(vec3f(1.0), t.tint, 0.6) * (0.85 + 0.3 * hash1(u32(i32(i) + 512), 3u) * near) * (1.0 - 0.6 * g); s.rough = 0.5; s.ao = 1.0 - 0.4 * g; s.n = normalize(vec3f(t.n.yx * 0.5 + vec2f((f / w - 0.5) * 0.16 * near, 0.0), 1.0));
    }
    default: {}
  }
  return s;
}
/** Colour and finish of frames and doors: top byte = roughness in 1/64, highest bit = bare metal. */
fn frontFrame(v: u32, n: vec3f, ao: f32) -> Surf { return Surf(unpackRgb(v), 0.12 + f32((v >> 24u) & 63u) / 80.0, n, select(0.0, 0.85, (v >> 31u) == 1u), vec3f(0.0), CLS_STD, 1.0, ao); }

/** Everything in the plane of the wall and above the glass. */
fn signBand(B: Bldg, style: u32, sh: Shop, x: f32, y: f32, head: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f, u: f32) -> Surf {
  let W = sh.u1 - sh.u0; let G = B.groundH; let top = min(G, head + 1.42); let c = unpackRgb(sh.accent); let wood = (sh.kind & F_CORNICE) != 0u;
  if (y > top - 0.001) { // tall ground floors go on above the sign: another row of glass
    let h = G - top; let m = 0.3; if (h < 1.3 || W < 2.0) { return masonry(select(style, 12u, style <= 1u)); }
    let t = 0.12 / max(-d.z, 0.05); let p0 = vec2f(x - m, y - top - 0.12); let sz = vec2f(W - 2.0 * m, h - 0.55); if (p0.x < 0.0 || p0.y < 0.0 || p0.x > sz.x || p0.y > sz.y) { return masonry(select(style, 12u, style <= 1u)); }
    let p = p0 + d.xy * t; if (p.x < 0.0 || p.y < 0.0 || p.x > sz.x || p.y > sz.y) { return frontFrame(sh.frame, vec3f(0.0, 0.0, 1.0), 0.5); } gBack = 0.12;
    let q = vec2f((x + d.x * t) / W - 0.5, (p.y + 0.12) / h - 0.5); return window(Glazed(12u, 0u, sh.seed, sh.seed, p, sz, q, vec3f(W, h, 6.0), Win(0.0, 0.0, 0.0, 0.0, 0.12, 0.05, max(1.0, round(sz.x / 1.7)), 1.0, 0.0), rnd, ROOM_OFFICES + (sh.seed & 3u), 0.7 * shopOpen(sh), true), revealSun(p, sz, 0.12, L));
  }
  var s = frontCover(select(0u, 7u, ((sh.accent >> 24u) & 1u) == 1u), c, vec2f(x, y), sh.seed, dx, dy, fp); let e = y - head; let f = top - y;
  if (wood) { // cornice above, moulding below
    let a = 1.0 - smoothstep(0.05, 0.2, fp.y); if (f < 0.16) { let k = f / 0.16; s.n = normalize(vec3f(0.0, (0.35 - k) * 1.5 * a, 1.0)); s.ao = mix(1.0, 0.55 + 0.45 * abs(k * 2.0 - 1.0), a); let br = abs(fract(x / 1.35 + 0.5) - 0.5) * 1.35; if (br < 0.05) { s.albedo *= 1.15; s.ao = 1.0; } } else if (f < 0.24) { s.ao = 0.5 + 0.5 * (f - 0.16) / 0.08; }
    if (e < 0.07) { s.n = normalize(vec3f(0.0, (0.5 - e / 0.07) * -1.4 * a, 1.0)); }
  } else { s.ao = 0.72 + 0.28 * sat(min(e, f) * 8.0); }
  return s;
}

fn shopPier(B: Bldg, style: u32, sh: Shop, x: f32, y: f32, u: f32, pier: f32, head: f32, dx: vec2f, dy: vec2f, fp: vec2f) -> Surf {
  if ((sh.kind & F_PILASTER) == 0u) { return masonry(select(style, 12u, style <= 1u)); }
  let W = sh.u1 - sh.u0; let a = select(x, W - x, x > W * 0.5); let k = (sh.base >> 24u) & 15u; if (k == 1u || k == 2u || k == 4u || k == 8u) { return frontCover(k, unpackRgb(sh.base), vec2f(x, y), sh.seed, dx, dy, fp); } // tiles and stone run up the piers
  var s = frontFrame(sh.frame, vec3f(0.0, 0.0, 1.0), 1.0); let r = min(min(a - 0.02, pier - a) - 0.03, min(y - 0.62, head - 0.12 - y)); let near = 1.0 - smoothstep(0.006, 0.02, fp.x);
  if (r > 0.0 && r < 0.02) { s.n = normalize(vec3f(select(-0.8, 0.8, a < pier * 0.5) * near, 0.0, 1.0)); s.ao = 0.85; } if (y < 0.55) { s.ao *= 0.8 + 0.2 * step(0.02, abs(y - 0.53)); s.albedo *= 0.92; }
  return s;
}
/** The same from far away and in reflections: only the large parts, evenly mixed. */
fn storefrontFar(B: Bldg, style: u32, sh: Shop, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf {
  let W = sh.u1 - sh.u0; let x = u - sh.u0; let sill = b8(sh.size, 0u) * 0.02; let head = b8(sh.size, 8u) * 0.02; let pier = b8(sh.size, 24u) * 0.01;
  if (y > head) { return signBand(B, style, sh, x, y, head, d, L, fp, rnd, dx, dy, u); } if (x < pier || x > W - pier) { return shopPier(B, style, sh, x, y, u, pier, head, dx, dy, fp); }
  if (y < sill && abs(x - sh.door) > sh.doorW * 0.5) { return frontCover((sh.base >> 24u) & 15u, unpackRgb(sh.base), vec2f(x, y), sh.seed, dx, dy, fp); }
  let open = shopOpen(sh); let lamps = shopLamps(sh, open); let gap = max(b8(sh.grid, 0u) * 0.02, 0.2); let bar = f32((sh.grid >> 12u) & 15u) * 0.005; let rows = f32((sh.grid >> 8u) & 15u); let cov = sat(bar / gap + bar * rows / max(head - sill, 0.5) + 0.03); let c = unpackRgb(sh.frame);
  let shade = c * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05); askRoom(vec3f(x, max(y - SHOP_FLOOR, 0.0), 0.12), d, vec3f(select(0.88, 0.6, ((sh.kind >> 8u) & 15u) == LOOK_NIGHT) * (1.0 - cov))); var s = Surf(vec3f(PANE) * (1.0 - cov), 0.03, paneNormal(sh.seed, vec2f(x, y), 1.0), 1.0, shade * cov, CLS_GLASS, 1.0, 1.0);
  if ((sh.kind & F_PAPER) != 0u) { let q = paperUp(sh, vec2f(x, max(y - SHOP_FLOOR, 0.0)), fp); s.albedo += q.rgb * q.a * (1.0 - cov); gAsk *= 1.0 - q.a; s.rough = mix(s.rough, 0.25, q.a); s.metal = mix(s.metal, 0.0, q.a); s.cls = select(CLS_GLASS, CLS_STD, q.a > 0.5); }
  let k = ((sh.kind >> 8u) & 15u) == LOOK_NIGHT || (sh.kind & F_STRIP) != 0u; if (k) { let e = min(min(x - pier, W - pier - x), head - y); s.emissive += unpackRgb(sh.light) * open * smoothstep(0.0, 0.25, frame.sunDir.w + 0.1) * boxcov(e - 0.05, 0.0, 0.016, max(fp.x, fp.y), 1e3) * 9.0; }
  s.sun = revealSun(vec2f(x - pier, y), vec2f(W - 2.0 * pier, head), 0.12, L); return s;
}

#ifdef FRONTS
/** Bars in front of the glass, seen at a slant: x = how much of the pixel is the front of one, y = the side of one. p = place in the plane of their fronts, bars stand at multiples of `gap`, m = how far the ray moves sideways before it meets the glass. */
fn barsAt(p: f32, gap: f32, half_: f32, m: f32, fp: f32) -> vec2f {
  let q = p - round(p / gap) * gap; let front = boxcov(q, -half_, half_, fp, gap);
  let left = q - half_ + select(0.0, gap, q < half_); let right = -half_ - q + select(0.0, gap, q > -half_); let away = select(left, right, m > 0.0);
  return vec2f(front, sat((abs(m) - away) / max(fp, 1e-4) + 0.5) * step(1e-4, abs(m)) * (1.0 - front));
}

struct Pane { /** in the shop: from its left edge, above its floor, behind the wall */ p: vec3f, /** 0 = faces the street, else -1 or 1 = side of an entrance, facing that way */ turn: f32, /** half size and place within its pane, for curtains and films */ q: vec2f, size: vec2f, door: bool }
/** Glass, what is stuck on it or hangs behind it, and the room. d.z = into the shop. */
fn shopGlass(sh: Shop, P: Pane, d: vec3f, fp: vec2f, rnd: f32, open: f32, lamps: f32) -> Surf {
  let id = hashU3(sh.seed, u32(P.p.x * 0.7 + 8.0), u32(P.turn + 2.0)); let t = paneNormal(id, P.q + vec2f(f32(sh.seed & 63u)), 1.0); let night = frame.sunDir.w;
  var s = Surf(vec3f(PANE), 0.018, select(vec3f(P.turn * t.z, t.y, t.x), t, P.turn == 0.0), 1.0, vec3f(0.0), CLS_GLASS, 1.0, 1.0); let k = sh.kind; let look = (k >> 8u) & 15u;
  let glow = lamps * (0.35 + 0.65 * night); var tint = vec3f(0.88); if (look == LOOK_NIGHT) { tint = vec3f(0.6); }
  let n = sh.notes >> 28u; let first = sh.notes & 0xfffffffu; var add = vec3f(0.0);
  if (P.turn == 0.0) { for (var i = 0u; i < n; i++) {
    let N = stickers[first + i]; let half_ = abs(N.at.zw); let r = (P.p.xy - N.at.xy) / half_; if (max(abs(r.x), abs(r.y)) >= 1.0) { continue; }
    let page = floor(N.uv.x); let uv = vec2f(N.uv.x - page, N.uv.y) + vec2f(r.x * 0.5 + 0.5, 0.5 - r.y * 0.5) * N.uv.zw; let lod = max(log2(max(fp.y, fp.x * 0.5) * N.uv.w * 4096.0 / (2.0 * half_.y)), 0.0); let c = textureSampleLevel(signsTex, signsTexSampler, uv, u32(page), lod);
    if (N.at.z < 0.0) { if (rnd < c.a * 0.9) { s.cls = CLS_COAT; s.albedo = c.rgb * 0.3; s.metal = coatPane(PANE); s.emissive = c.rgb * open * 3.4 * (0.5 + 0.5 * night); return s; } add += c.rgb * open * 0.02 * night; continue; }
    if (rnd < c.a) { s.cls = CLS_COAT; s.albedo = c.rgb * 0.72; s.metal = coatPane(PANE); s.emissive = c.rgb * glow * 0.05; return s; }
  } }
  s.emissive = add; let deep = max(-d.z, 0.05); let shut = 1.0 - open;
  if ((k & F_CAFE) != 0u && !P.door && P.p.y < 1.28) { // half curtain on a brass rail
    let c = unpackRgb(sh.light); let rail = P.p.y > 1.255; let f = sin(P.p.x * 58.0 + 3.0 * vnoise(vec2f(P.p.x * 6.0, 1.0)) + P.p.y * 1.5); let cloth = c * (0.72 + 0.28 * f);
    s.cls = CLS_COAT; s.albedo = select(cloth * 0.66, vec3f(0.42, 0.28, 0.1), rail); s.metal = coatPane(PANE); s.ao = 0.85; s.emissive = cloth * glow * vec3f(1.0, 0.72, 0.42) * 0.22; return s;
  }
  if ((k & F_DRAPES) != 0u && !P.door) { // heavy drapes at both ends of the window
    let W = sh.u1 - sh.u0; let e = min(P.p.x, W - P.p.x) - 0.3; let edge = 0.42 + 0.12 * sin(P.p.y * 1.9); if (e < edge) { let c = unpackRgb(sh.light); let f = 0.55 + 0.45 * sin(e * 46.0 + 2.0 * vnoise(vec2f(e * 9.0, P.p.y * 0.3))); s.cls = CLS_COAT; s.albedo = c * f * 0.6; s.metal = coatPane(PANE); s.ao = 0.6 + 0.3 * f; s.emissive = c * f * glow * 0.12; return s; }
  }
  if ((k & F_PAPER) != 0u) { let q = paperUp(sh, P.p.xy, fp); if (rnd < q.a) { s.cls = CLS_COAT; s.albedo = q.rgb; s.metal = coatPane(PANE); s.ao = 0.9; s.emissive = vec3f(0.0); return s; } }
  if ((k & F_BLIND) != 0u && shut > 0.5 && !P.door) { let slat = 0.7 + 0.3 * smoothstep(0.2, 0.8, fract(P.p.y / 0.05)); s.cls = CLS_COAT; s.albedo = vec3f(0.5, 0.49, 0.46) * mix(slat, 0.85, smoothstep(0.01, 0.03, fp.y)); s.metal = coatPane(PANE); s.ao = 0.85; s.emissive = vec3f(1.0, 0.8, 0.55) * glow * 0.12; return s; }
  if ((k & F_FILM) != 0u && P.p.y > 0.92 && P.p.y < 1.5) { // frosted band with clear lines
    let line = boxcov(fract(P.p.y / 0.116) * 0.116, 0.0, 0.016, fp.y, 0.116); if (rnd > line * 0.95) { s.cls = CLS_COAT; s.albedo = vec3f(0.5, 0.53, 0.53) * 0.7; s.metal = coatPane(PANE); s.emissive = vec3f(1.0, 0.92, 0.8) * glow * 0.2 + frame.amb.rgb * 0.05; return s; }
  }
  askRoom(P.p, d, tint);
  if ((k & F_GRILLE) != 0u && shut > 0.01) { // rolled down behind the glass
    let q = P.p.xy + vec2f(d.x, d.y) / deep * 0.09; let row = floor(q.y / 0.055); let rod = max(boxcov(fract(q.y / 0.055) * 0.055, 0.0, 0.008, fp.y, 0.055), 0.8 * boxcov(fract(q.x / 0.17 + 0.5 * f32(i32(row) & 1)) * 0.17, 0.0, 0.007, fp.x, 0.17));
    s.emissive = mix(s.emissive, vec3f(0.4, 0.41, 0.42) * (frame.amb.rgb * 0.24 + frame.keyCol.rgb * 0.01 + glow * 0.3), rod * shut); gAsk *= 1.0 - rod * shut;
  }
  if ((k & F_STRIP) != 0u && !P.door && P.turn == 0.0) { // coloured light tape round the window
    let e = min(min(P.q.x, P.size.x - P.q.x), min(P.q.y, P.size.y - P.q.y)); let on = open * smoothstep(0.0, 0.25, night + 0.18); let c = unpackRgb(sh.light); s.emissive += c * on * (boxcov(e - 0.05, 0.0, 0.014, max(fp.x, fp.y), 1e3) * 7.0 + 0.35 * exp(-max(e - 0.05, 0.0) * 14.0) * step(0.05, e));
  }
  let cold = sat((8.0 - frame.wx2.y) / 14.0) * lamps; if (cold > 0.0) { let fog = cold * smoothstep(1.3, 0.1, P.p.y - 0.4 + 0.5 * vnoise(P.p.xy * vec2f(1.7, 0.8) + f32(sh.seed & 31u))) * 0.55; s.emissive = mix(s.emissive, frame.amb.rgb * 0.05, fog); gAsk = vec4f(gAsk.rgb * (1.0 - fog), 0.6 * fog); s.rough = mix(s.rough, 0.12, fog); }
  return s;
}

/** How far the left (0) or the right (1) leaf of a door has swung in, 0..1; sliding ones move together. */
fn doorWay(sh: Shop, leaf: u32, before: bool) -> f32 { let q = doorsNow[atDoor(sh) - 1u]; let a = select(q.xy, q.zw, before); return select(select(a.x, a.y, leaf == 1u), max(a.x, a.y), (sh.kind & F_SLIDE) != 0u); }
/** Radians that a leaf turns. */ const SWING: f32 = 1.45;
/** The wall that holds the door: jambs, leaves, the light above. q = place in the shop (floor = 0), z = depth of this plane, [n0, n1] = its extent. */
fn doorWall(sh: Shop, q: vec2f, z: f32, n0: f32, n1: f32, head: f32, d: vec3f, fp: vec2f, rnd: f32, open: f32, lamps: f32) -> Surf {
  let look = (sh.kind >> 8u) & 15u; let half_ = sh.doorW * 0.5; let H = min(2.13, head - 0.12); let m = vec2f(d.x, d.y) / max(-d.z, 0.06); let up = vec3f(0.0, 0.0, 1.0); let airy = shopAiry() * open;
  let x = q.x - (sh.door - half_); let jamb = 0.055; gDeep = z;
  if (q.y > H || x < 0.0 || x > sh.doorW) { // above and beside
    let g = vec2f(select(select(x + (sh.door - half_) - n0, q.x - (sh.door + half_), x > sh.doorW), q.x - n0, q.y > H), q.y - select(0.12, H, q.y > H)); let sz = vec2f(select(select(sh.door - half_ - n0, n1 - sh.door - half_, x > sh.doorW), n1 - n0, q.y > H), select(H - 0.12, head - H, q.y > H));
    let pp = g + m * 0.05; let e = min(min(pp.x, sz.x - pp.x), min(pp.y, sz.y - pp.y)); if (sz.x > 0.24 && sz.y > 0.22 && e > jamb) { return shopGlass(sh, Pane(vec3f(q + m * 0.05, z + 0.05), 0.0, pp, sz, true), d, fp, rnd, open, lamps); }
    let a = min(min(g.x, sz.x - g.x), min(g.y, sz.y - g.y)); return frontFrame(sh.frame, up, 0.7 + 0.3 * sat(abs(a) * 14.0));
  }
  if (airy > 0.5 && ((sh.kind & F_AJAR) != 0u)) { askRoom(vec3f(q, z), d, vec3f(1.0)); gDeep = -1.0; return Surf(vec3f(0.0), 0.9, up, 0.0, vec3f(0.0), CLS_STD, 0.0, 0.0); } // fastened back: nothing in the way
  let two = (sh.kind & F_TWO) != 0u; let lw = select(sh.doorW, half_, two); var i = min(floor(x / lw), 1.0); var l = vec2f(x - i * lw, q.y); if (i > 0.5) { l.x = lw - l.x; } // leaves mirror each other: x = 0 at the hinges
  // a leaf that has swung in: where does the ray meet it, if at all? ml = how far it moves in the plane of the leaf per metre behind that
  var ml = vec2f(m.x * select(1.0, -1.0, i > 0.5), m.y); var turn = vec2f(1.0, 0.0); var deep = 0.0;
  let slide = (sh.kind & F_SLIDE) != 0u; let used = atDoor(sh) > 0u;
  if (used) {
    var best = 1e9;
    for (var k = 0u; k < select(1u, 2u, two); k++) {
      let way = doorWay(sh, k, false); let mx = m.x * select(1.0, -1.0, k == 1u); let x0 = select(x, sh.doorW - x, k == 1u); var a = way * SWING; if (slide) { a = 0.0; } let c = cos(a); let s = sin(a); let den = c - mx * s; if (den < 0.02) { continue; }
      let r = select(x0, x0 + way * (lw - 0.07), slide) / den; let far = r * s; let yy = q.y + m.y * far; if (r > lw || yy < 0.0 || yy > H || far > best) { continue; }
      best = far; i = f32(k); l = vec2f(r, yy); ml = clamp(vec2f(mx * c + s, m.y) / den, vec2f(-12.0), vec2f(12.0)); turn = vec2f(c, s); deep = far;
    }
    if (best > 1e8) { askRoom(vec3f(q, z), d, vec3f(1.0)); gDeep = -1.0; return Surf(vec3f(0.0), 0.9, up, 0.0, vec3f(0.0), CLS_STD, 0.0, 0.0); }
  }
  gDeep = z + deep; let s = doorLeaf(sh, q, z, m, l, ml, turn, deep, i, lw, H, d, fp, rnd, open, lamps); if (!used) { return s; }
#ifdef ROOMS
  if (s.cls != CLS_GLASS) { // while it moves the picture has to know; through the glass one sees what stands still
    let is = doorWay(sh, u32(i), false); let was = doorWay(sh, u32(i), true); let a = was * SWING; let sx = select(1.0, -1.0, i > 0.5);
    if (is != was) { gMove = ownMotion(d, (gOut + gDeep) / max(-d.z, 1e-3), select(vec3f(sx * l.x * (cos(a) - turn.x), 0.0, l.x * (turn.y - sin(a))), vec3f(sx * (is - was) * (lw - 0.07), 0.0, 0.0), slide)); }
  }
#endif
  // what was worked out for the leaf as it hangs when shut turns with it
  let sx = select(1.0, -1.0, i > 0.5); let n = vec3f(s.n.x * sx, s.n.yz); var o = s; o.n = vec3f((n.x * turn.x + n.z * turn.y) * sx, n.y, n.z * turn.x - n.x * turn.y); o.ao *= 1.0 - 0.3 * turn.y; o.sun *= 1.0 - 0.6 * turn.y; return o;
}
/** A leaf of the door. l = place in it (x = 0 at the hinges), ml = how the ray moves in its plane, turn = cosine and sine of how far it has swung in, deep = how far behind the plane of the closed door the ray meets it. */
fn doorLeaf(sh: Shop, q: vec2f, z: f32, m: vec2f, l: vec2f, ml: vec2f, turn: vec2f, deep: f32, i: f32, lw: f32, H: f32, d: vec3f, fp: vec2f, rnd: f32, open: f32, lamps: f32) -> Surf {
  let look = (sh.kind >> 8u) & 15u; let up = vec3f(0.0, 0.0, 1.0); let half_ = sh.doorW * 0.5;
  let kind = select(select(select(0u, 1u, look == LOOK_WOOD), 2u, look == LOOK_GLASS), 3u, look == LOOK_NIGHT); let edge = min(min(l.x, lw - l.x), min(l.y, H - l.y)); let sx = select(1.0, -1.0, i > 0.5);
  if (edge < 0.006) { return Surf(vec3f(0.004), 0.9, up, 0.0, vec3f(0.0), CLS_STD, 1.0, 0.4); } // the gap round the leaf
  let g = l + ml * 0.028; var pane = false; var s: Surf;
  let handle = vec2f(l.x - (lw - select(0.075, 0.14, kind == 2u)), l.y);
  switch (kind) {
    case 1u: { // wood: panel below, glass above
      let st = 0.115; pane = g.x > st && g.x < lw - st && g.y > 0.86 && g.y < H - 0.13; s = frontFrame(sh.accent, up, 1.0); s.albedo *= 0.93 + 0.14 * vnoise(l * vec2f(30.0, 2.5));
      let r = vec2f(min(l.x - st, lw - st - l.x), min(l.y - 0.2, 0.74 - l.y)); let e = min(r.x, r.y); if (e > -0.02 && e < 0.03) { let side = r.x < r.y; let b = select(-1.0, 1.0, e < 0.006); s.n = normalize(vec3f(select(0.0, select(-1.0, 1.0, l.x < lw * 0.5) * b, side) * sx, select(select(-1.0, 1.0, l.y < 0.5) * b, 0.0, side), 1.6)); s.ao = 0.8; }
      if (l.y < 0.17) { s = Surf(vec3f(0.55, 0.38, 0.16), 0.32, up, 0.9, vec3f(0.0), CLS_STD, 1.0, 0.9); } // kick plate
      if (length(handle - vec2f(0.0, 1.02)) < 0.03) { let h = (handle - vec2f(0.0, 1.02)) / 0.03; s = Surf(vec3f(0.7, 0.48, 0.18), 0.2, normalize(vec3f(h.x * sx, h.y, 0.8)), 1.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    }
    case 2u: { // glass from edge to edge, clamps at the corners and a long pull
      pane = true; if (l.x < 0.17 && (l.y < 0.085 || l.y > H - 0.06)) { return Surf(vec3f(0.56), 0.28, up, 1.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    }
    case 3u: { // solid leaves with a round window
      s = frontFrame(sh.accent, up, 1.0); let c = length((g - vec2f(lw * 0.5, 1.52)) / vec2f(1.0)); pane = c < 0.17; let ring = length(l - vec2f(lw * 0.5, 1.52)); if (!pane && ring < 0.205) { let v = (l - vec2f(lw * 0.5, 1.52)) / 0.205; return Surf(vec3f(0.6, 0.45, 0.2), 0.25, normalize(vec3f(v.x * sx, v.y, 0.8)), 1.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
      let r = min(min(l.x, lw - l.x) - 0.09, min(l.y - 0.12, H - 0.12 - l.y)); if (abs(r) < 0.009) { s.n = normalize(vec3f(select(-0.7, 0.7, l.x < lw * 0.5) * sx, 0.0, 1.0)); s.ao = 0.7; }
    }
    default: { // metal frame
      let st = select(0.055, 0.035, (sh.kind & F_SLIDE) != 0u); pane = g.x > st && g.x < lw - st && g.y > select(0.18, 0.09, (sh.kind & F_SLIDE) != 0u) && g.y < H - st; s = frontFrame(sh.frame, up, 1.0); let r = min(l.x, lw - l.x) - st * 0.5; s.n = normalize(vec3f(r * 6.0 * sx * select(-1.0, 1.0, l.x < lw * 0.5), 0.0, 1.0)); if (!pane && l.x > st && l.x < lw - st) { s.ao = 0.8; }
    }
  }
  if ((sh.kind & F_SLIDE) == 0u && kind != 1u) { // pull bars
    let r = select(0.013, 0.017, kind == 2u); let y0 = select(0.92, 0.7, kind == 2u); let y1 = select(1.22, 1.75, kind == 2u); let b = handle - ml * 0.03; if (abs(b.x) < r && b.y > y0 && b.y < y1) { return Surf(vec3f(0.62), 0.22, normalize(vec3f(b.x / r * sx, 0.0, 0.7)), 1.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    if (kind == 0u && abs(l.y - 1.04) < 0.016 && l.x > 0.06 && l.x < lw - 0.12) { return Surf(vec3f(0.6), 0.25, normalize(vec3f(0.0, (l.y - 1.04) / 0.016, 0.8)), 1.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
  }
  if (pane) { // what is stuck on it moves along; the room is seen from where the ray goes through
    s = shopGlass(sh, Pane(vec3f(sh.door + (g.x - half_) * sx, g.y, z + 0.028), 0.0, g, vec2f(lw, H), true), d, fp, rnd, open, lamps); gAskP = vec3f(q + m * (deep + 0.028), z + deep + 0.028);
  }
  return s;
}

fn storefront(B: Bldg, style: u32, sh: Shop, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf {
  if (gFlat > 0.5 || fp.y > 0.028 + 0.012 * (rnd - 0.5)) { return storefrontFar(B, style, sh, u, y, d, L, fp, rnd, dx, dy); }
  let W = sh.u1 - sh.u0; let x = u - sh.u0; let k = sh.kind; let look = (k >> 8u) & 15u; let head = b8(sh.size, 8u) * 0.02; let pier = b8(sh.size, 24u) * 0.01; let up = vec3f(0.0, 0.0, 1.0);
  if (y > head) { return signBand(B, style, sh, x, y, head, d, L, fp, rnd, dx, dy, u); }
  if (x < pier || x > W - pier) { return shopPier(B, style, sh, x, y, u, pier, head, dx, dy, fp); }
  let m = vec2f(d.x, d.y) / max(-d.z, 0.06); let zf = f32((sh.grid >> 16u) & 15u) * 0.02; let a = vec2f(x, y) + m * zf; let open = shopOpen(sh); let lamps = shopLamps(sh, open); let night = frame.sunDir.w; let size = vec2f(W - 2.0 * pier, head);
  if (a.x < pier || a.x > W - pier || a.y > head) { // the sides of the opening
    let top = a.y > head && !(a.x < pier || a.x > W - pier); var s = shopPier(B, style, sh, select(pier * 0.5, W - pier * 0.5, a.x > W * 0.5), y, u, pier, head, dx, dy, fp); s.n = select(vec3f(select(1.0, -1.0, a.x > W * 0.5), 0.0, 0.15), vec3f(0.0, -1.0, 0.15), top); s.n = normalize(s.n); s.ao = 0.6; gMasonry.even = true; s.sun = revealSun(vec2f(x - pier, y), size, zf * 0.5, L); return s;
  }
  var neon = vec3f(0.0); if (look == LOOK_NIGHT) { let e = min(min(a.x - pier, W - pier - a.x), head - a.y); let on = max(open, 0.0) * smoothstep(0.0, 0.25, night + 0.12); neon = unpackRgb(sh.light) * on * (boxcov(e - 0.035, 0.0, 0.016, max(fp.x, fp.y), 1e3) * 11.0 + 0.3 * exp(-abs(e - 0.043) * 16.0)); }
  let nd = f32((sh.grid >> 20u) & 15u) * 0.1; let margin = f32((sh.grid >> 24u) & 15u) * 0.05; let n0 = max(sh.door - sh.doorW * 0.5 - margin, pier); let n1 = min(sh.door + sh.doorW * 0.5 + margin, W - pier); let dt = vec3f(d.x, d.y, d.z); var s: Surf;
  let inside = a.x > n0 && a.x < n1; gBack = zf; let hung = inside && nd > 0.0; // an entrance set back from the pavement
  var tx = 0.0; var ty = 0.0; var t = 0.0; if (hung) { tx = select((a.x - n0) / max(-m.x, 1e-4), (n1 - a.x) / max(m.x, 1e-4), m.x > 0.0); ty = select((a.y - SHOP_FLOOR) / max(-m.y, 1e-4), (head - a.y) / max(m.y, 1e-4), m.y > 0.0); t = max(min(min(tx, ty), nd), 0.0); }
  let q = a + m * t; let z = zf + t; if (inside && t >= nd) { s = doorWall(sh, vec2f(q.x, q.y - SHOP_FLOOR), z, n0, n1, head - SHOP_FLOOR, dt, fp, rnd, open, lamps); }
  if (hung) {
    let sun = revealSun(vec2f(q.x - n0, q.y), vec2f(n1 - n0, head), z, L);
    let lampY = open * (0.12 + 0.88 * night); let c = vec2f(0.5 * (n0 + n1), zf + nd * 0.5); let toLamp = vec3f(c.x - q.x, head - q.y, c.y - z); let glow = vec3f(1.0, 0.78, 0.5) * lampY * 0.22 / (0.25 + dot(toLamp, toLamp));
    if (t >= nd) { s.ao *= 0.75; s.emissive += select(s.albedo * glow, vec3f(0.0), s.cls == CLS_GLASS); }
    else if (ty < tx) {
      if (m.y > 0.0) { let r = length(vec2f(q.x, z) - c); s = Surf(vec3f(0.6, 0.58, 0.54), 0.6, vec3f(0.0, -1.0, 0.05), 0.0, vec3f(0.0), CLS_STD, 0.0, 0.6); s.emissive = s.albedo * glow * 0.5; if (r < 0.07) { s.emissive = vec3f(1.0, 0.82, 0.58) * lampY * 6.0; } }
      else { // small tiles with a border, or stone
        let p = vec2f(q.x, z); let f = vec2f(fp.x, fp.x * 1.5); let e = min(min(p.x - n0, n1 - p.x), min(z - zf, nd + zf - z)); let old = look == LOOK_WOOD; let g = floor(p / 0.05); let dark = (i32(g.x) + i32(g.y)) % 2 != 0;
        if (old) { let line = e > 0.1 && e < 0.15; let j = max(boxcov(fract(p.x / 0.05) * 0.05, 0.0, 0.003, f.x, 0.05), boxcov(fract(p.y / 0.05) * 0.05, 0.0, 0.003, f.y, 0.05)); s = Surf(mix(select(vec3f(0.55, 0.53, 0.48), vec3f(0.035), line || (dark && e > 0.2)), vec3f(0.2), j), 0.35, vec3f(0.0, 1.0, 0.05), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
        else { let t2 = pbr(T_granite, p, vec2f(f.x, 0.0), vec2f(0.0, f.y), 0.0); s = Surf(vec3f(0.2) * t2.tint, 0.4, vec3f(0.0, 1.0, 0.05), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
        if (e > 0.18 && z > zf + nd - 0.75 && abs(q.x - sh.door) < sh.doorW * 0.42) { s.albedo = vec3f(0.03) * (0.8 + 0.4 * vnoise(p * 300.0)); s.rough = 0.95; } // door mat
        s.ao = 0.45 + 0.4 * sat(e * 3.0) * (1.0 - t / nd * 0.5); s.emissive = s.albedo * glow;
      }
    }
    else { // the shop windows turn the corner
      let turn = select(1.0, -1.0, m.x > 0.0); let sill = b8(sh.size, 0u) * 0.02; let l = vec2f(t, q.y); let hw = 0.035; let e = min(min(l.x, nd - l.x), min(q.y - sill, head - q.y));
      if (q.y < sill) { s = frontCover((sh.base >> 24u) & 15u, unpackRgb(sh.base), l, sh.seed, dy, dy, vec2f(fp.x * 1.5, fp.y)); s.n = vec3f(turn * s.n.z, s.n.y, s.n.x); s.ao *= 0.6; s.emissive = s.albedo * glow; }
      else if (e < hw) { s = frontFrame(sh.frame, vec3f(turn, 0.0, 0.1), 0.65); s.emissive = s.albedo * glow; }
      else { s = shopGlass(sh, Pane(vec3f(q.x, q.y - SHOP_FLOOR, z), turn, l, vec2f(nd, head - sill), true), dt, vec2f(fp.x, fp.y), rnd, open, lamps); }
    }
    if (t < nd) { gDeep = z; s.sun = sun; } else { s.sun *= sun; } s.emissive += neon; return s;
  }
  if (inside) { s.sun = min(s.sun, revealSun(vec2f(a.x - pier, a.y), size, zf, L)); s.emissive += neon; return s; }
  // left and right of the door
  let left = a.x < n0; let x0 = select(n1, pier, left); let x1 = select(W - pier, n0, left); let w = x1 - x0; let sill = b8(sh.size, 0u) * 0.02; let airy = shopAiry() * open * select(0.0, 1.0, look == LOOK_GARAGE);
  if (airy > 0.5) { // garage door up under the ceiling
    let e = min(a.x - x0, x1 - a.x); if (e < 0.05 || a.y > head - 0.22) { s = frontFrame(sh.frame, up, 0.7); s.sun = revealSun(vec2f(x - pier, y), size, zf, L); return s; }
    askRoom(vec3f(a.x, max(a.y - SHOP_FLOOR, 0.0), zf), d, vec3f(1.08)); return Surf(vec3f(0.0), 0.9, up, 0.0, vec3f(0.0), CLS_STD, 0.0, 0.0);
  }
  if (a.y < sill) {
    let ledge = sill - a.y; s = frontCover((sh.base >> 24u) & 15u, unpackRgb(sh.base), vec2f(a.x - x0, a.y - 0.15), sh.seed, dx, dy, fp); s.ao *= 0.62 + 0.38 * sat((a.y - 0.13) * 5.0) - 0.3 * exp(-max(ledge - 0.055, 0.0) * 30.0) * step(0.055, ledge);
    s.albedo *= 1.0 - 0.35 * smoothstep(0.34, 0.15, a.y) * (0.5 + 0.8 * vnoise(vec2f(a.x * 5.0, 2.0))); if (ledge < 0.055 && sill > 0.3) { s = frontFrame(sh.frame, normalize(vec3f(0.0, 0.45 * (1.0 - ledge / 0.055), 1.0)), 1.0); }
    s.sun = revealSun(vec2f(a.x - pier, a.y), size, zf, L); s.emissive += neon; return s;
  }
  // bars, then glass
  let gap0 = max(b8(sh.grid, 0u) * 0.02, 0.2); let n = max(round(w / gap0), 1.0); let half_ = f32((sh.grid >> 12u) & 15u) * 0.0025; let deep = f32((sh.grid >> 28u) & 15u) * 0.01; let slip = m * deep; let gx = (w - 2.0 * half_) / n; let T = b8(sh.size, 16u) * 0.02; let upper = T > 0.0 && a.y > T;
  let y0 = select(sill, T, upper); let y1 = select(select(head, T, T > 0.0), head, upper); var rows = f32((sh.grid >> 8u) & 15u); if (upper) { rows = max(1.0, round(rows * (y1 - y0) / max(T - sill, 0.5))); } let gy = (y1 - y0 - 2.0 * half_) / rows;
  let bx = barsAt(a.x - x0 - half_, gx, half_, slip.x, fp.x); let by = barsAt(a.y - y0 - half_, gy, half_, slip.y, fp.y); let front = 1.0 - (1.0 - bx.x) * (1.0 - by.x); let side = (1.0 - front) * (1.0 - (1.0 - bx.y) * (1.0 - by.y)); let sharp = smoothstep(1.1, 0.5, max(fp.x, fp.y) / max(2.0 * half_, 0.004)); let r = fract(rnd * 3.17 + 0.29);
  if (look != LOOK_GLASS && r < front * sharp) {
    let ex = (a.x - x0 - half_) - round((a.x - x0 - half_) / gx) * gx; let ey = (a.y - y0 - half_) - round((a.y - y0 - half_) / gy) * gy; let vertical = abs(ex) < half_; let e = select(ey, ex, vertical) / max(half_, 0.001); let b = sign(e) * smoothstep(0.55, 1.0, abs(e)) * 0.8; s = frontFrame(sh.frame, normalize(select(vec3f(0.0, b, 1.0), vec3f(b, 0.0, 1.0), vertical)), 1.0); s.sun = revealSun(vec2f(a.x - pier, a.y), size, zf, L); s.emissive += neon; return s;
  }
  if (look != LOOK_GLASS && r < (front + side) * sharp) { let vertical = bx.y > 0.01; s = frontFrame(sh.frame, normalize(select(vec3f(0.0, -sign(m.y), 0.25), vec3f(-sign(m.x), 0.0, 0.25), vertical)), 0.7); s.sun = revealSun(vec2f(a.x - pier, a.y), size, zf + deep * 0.5, L); s.emissive += neon; return s; }
  let g = a + slip; let at = zf + deep; s = shopGlass(sh, Pane(vec3f(g.x, g.y - SHOP_FLOOR, at), 0.0, vec2f(g.x - x0, g.y - y0), vec2f(w, y1 - y0), false), dt, fp, rnd, open, lamps);
  if (upper && (sh.kind & F_LEADED) != 0u) { let c = vec2f(0.13, 0.13); let f = fract((vec2f(g.x - x0, g.y - y0)) / c); let lead = max(boxcov(f.x * c.x, 0.0, 0.008, fp.x, c.x), boxcov(f.y * c.y, 0.0, 0.008, fp.y, c.y)); let i = floor(vec2f(g.x - x0, g.y - y0) / c); let h = hash2f(i + f32(sh.seed & 127u)); let edge = i.y < 1.0; let tone = select(mix(vec3f(0.85, 0.83, 0.72), vec3f(0.95), h), mix(unpackRgb(sh.accent) * 1.6 + 0.05, vec3f(0.9, 0.6, 0.2), step(0.6, h)), edge); s.emissive = mix(s.emissive * tone, vec3f(0.02) * frame.amb.rgb, lead); gAsk = vec4f(gAsk.rgb * tone, gAsk.a) * (1.0 - lead); s.albedo *= 1.0 - lead * 0.8; s.n = normalize(s.n + vec3f((h - 0.5) * 0.05, (fract(h * 7.0) - 0.5) * 0.05, 0.0)); }
  if (look == LOOK_GLASS) { let j = max(boxcov(abs(a.x - x0 - round((a.x - x0) / (w / n)) * (w / n)), 0.0, 0.006, fp.x, w / n), 1.0 - smoothstep(0.03, 0.036, min(g.y - sill, head - g.y))); s.emissive = mix(s.emissive, vec3f(0.08) * frame.amb.rgb, j); gAsk *= 1.0 - j; s.albedo *= 1.0 - 0.85 * j; }
  let soft = (front + side) * (1.0 - sharp) * select(1.0, 0.0, look == LOOK_GLASS); if (soft > 0.0) { let c = unpackRgb(sh.frame); s.emissive = mix(s.emissive, c * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05), soft); gAsk *= 1.0 - soft; s.albedo *= 1.0 - soft * select(0.0, 0.8, s.cls == CLS_GLASS); }
  s.sun = min(s.sun, revealSun(vec2f(g.x - pier, g.y), size, at, L)); s.emissive += neon; return s;
}
#else
fn storefront(B: Bldg, style: u32, sh: Shop, u: f32, y: f32, d: vec3f, L: vec3f, fp: vec2f, rnd: f32, dx: vec2f, dy: vec2f) -> Surf { return storefrontFar(B, style, sh, u, y, d, L, fp, rnd, dx, dy); }
#endif
