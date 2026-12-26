// Procedural building facades. The same code shades rasterised pixels and ray-traced hits, so reflections in glass show
// the real building across the street, windows, lights, shops and all.
/**
 * The last three words are the building's skin (src/shared/skin.ts). `skin`: guards 0-2, paint of slab edges 3-4, band under the panes 5-8 (x 0.08 m),
 * share of solid panels 9-12 (x 0.05), how they lie 13-14, their colour 15-16, mullions 17-18, gloss 19-21, crown 22-24, spandrel 25-28 (x 0.05),
 * plant floors 29-31. `tone`, `tone2`: two more colours; their top bytes hold the window of a solid wall (share of the bay / 15, sill x 0.15 m) and the
 * frame on the wall (a band every so many storeys, a post every so many bays).
 */
struct Bldg { wall: u32, glass: u32, trim: u32, info: u32, y0: f32, y1: f32, floorH: f32, groundH: f32, bayW: f32, skin: u32, tone: u32, tone2: u32 }
struct Wall { p0: vec2f, dir: vec2f, len: f32, b: u32, flags: u32, /** first record << 6 | how many; the same for its lobbies, whose records follow those of the shops */ shops: u32, rooms: u32, /** how far the outward normal points up: 0 but for the few walls that lean */ up: f32 }
/** That normal's part upwards and outwards. */
fn leanOf(W: Wall) -> vec2f { return vec2f(W.up, sqrt(1.0 - W.up * W.up)); }
var<storage, read> bldgs: array<Bldg>;
var<storage, read> walls: array<Wall>;
var<storage, read> shops: array<Shop>;
#ifndef PLAIN
var pbrA: texture_2d_array<f32>;
var pbrASampler: sampler;
var pbrB: texture_2d_array<f32>;
#endif
#include "rooms"
#include "front"
#include "low"
#include "lobby"

const CLS_STD: u32 = 0u;
const CLS_LEAF: u32 = 1u;
const CLS_GLASS: u32 = 2u;
const CLS_COAT: u32 = 3u;
const CLS_WATER: u32 = 4u;
const CLS_SKIN: u32 = 5u;
const CLS_SNOW: u32 = 6u;
const CLS_CLOTH: u32 = 7u;
const CLS_HAIR: u32 = 8u;

struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
struct Pbr { tint: vec3f, h: f32, n: vec2f, rough: f32, ao: f32 }

/** Sample a photographic layer at surface coordinates in metres. tint is the colour relative to the layer's mean. */
fn pbr(layer: u32, m: vec2f, dx: vec2f, dy: vec2f, size: f32) -> Pbr {
#ifdef PLAIN
  return Pbr(vec3f(1.0), 0.5, vec2f(0.0), 0.75, 1.0);
#else
  let s = 1.0 / select(frame.texInfo[layer].w, size, size > 0.0);
  let a = textureSampleGrad(pbrA, pbrASampler, m * s, layer, dx * s, dy * s);
  let b = textureSampleGrad(pbrB, pbrASampler, m * s, layer, dx * s, dy * s);
  return Pbr(a.rgb / max(frame.texInfo[layer].rgb, vec3f(0.004)), a.a, b.xy * 2.0 - 1.0, b.z, b.w);
#endif
}

/** Fraction of a footprint w centred on x that lies in [a,b], tending to the average of a periodic pattern far away. */
fn boxcov(x: f32, a: f32, b: f32, w: f32, period: f32) -> f32 {
  let ww = max(w, 1e-4);
  let c = sat((min(x + 0.5 * ww, b) - max(x - 0.5 * ww, a)) / ww);
  return mix(c, sat((b - a) / period), smoothstep(0.45, 1.3, w / period));
}

/** A room behind an upper window or a lobby. q = position on the window plane relative to the room centre / room size (-0.5..0.5). Colour under its own lamps, and the daylight share. */
fn roomView(layer: u32, q: vec2f, d: vec3f, room: vec3f, fp: f32, flip: bool) -> vec4f {
  let R = ROOM_SIZES[layer]; let k = R / room; var p = vec3f((q + 0.5) * R.xy, 0.0); var e = vec3f(d.x * k.x, d.y * k.y, -d.z * k.z); if (flip) { p.x = R.x - p.x; e.x = -e.x; } // stretched to the bay it stands in
  return roomFar(layer, clamp(p, vec3f(0.0), R), e, R, fp * k.y);
}

/** Probability that a room has its lights on. use: 0 office 1 residential 2 hotel 3 retail 4 civic 5 other */
fn litChance(use_: u32, hour: f32) -> f32 {
  let h = hour;
  if (use_ == 1u || use_ == 2u) { // homes: evening peak, small hours dark, some lights at dawn
    let eve = smoothstep(16.0, 19.5, h) * (1.0 - smoothstep(22.3, 24.6, h));
    let morn = smoothstep(5.5, 7.5, h) * (1.0 - smoothstep(8.5, 11.0, h));
    return 0.05 + 0.27 * eve + 0.17 * morn + 0.07 * f32(h < 1.5);
  }
  let day = smoothstep(6.0, 8.5, h) * (1.0 - smoothstep(17.0, 21.5, h));
  let late = (1.0 - smoothstep(20.0, 25.0, h)) * smoothstep(17.0, 20.0, h);
  return 0.12 + 0.72 * day + 0.3 * late;
}
/** How this house and this storey differ from the average: in some houses many are at home, in others hardly anybody. In the evening an office tower has storeys with every light on, some with a few people at work, and dark ones. */
fn litShare(use_: u32, hour: f32, seed: u32, floor_: u32) -> f32 {
  let house = hash1(seed, 57u); if (use_ == 1u || use_ == 2u) { return 0.4 + 1.05 * house; } let bias = hash1(hashU2(seed, floor_), 5u); let day = select(0.25, 1.35, bias > 0.45); if (use_ != 0u) { return 1.0; }
  let eve = max(smoothstep(17.0, 20.0, hour), 1.0 - smoothstep(5.5, 7.5, hour)); let many = 0.62 + 0.3 * house; return mix(day, select(select(0.1, 0.85, bias > 0.4), 2.7, bias > many), eve);
}
/** Micro-tilt of individual panes plus slow roller-wave distortion: this is what makes glass towers look real. */
fn paneNormal(seed: u32, p: vec2f, amt: f32) -> vec3f {
  let t = vec2f(hash1(seed, 11u), hash1(seed, 12u)) - 0.5;
  let w = vec2f(vnoise(p * 0.9 + 3.1) - 0.5, vnoise(p * vec2f(0.6, 1.7) + 9.4) - 0.5);
  return normalize(vec3f((t * 0.010 + w * 0.0065) * amt, 1.0));
}

// ---- the skin of a tower (src/shared/skin.ts) ----
const MULL: array<f32, 4> = array<f32, 4>(0.012, 0.03, 0.05, 0.085);
const CROWN: array<vec3f, 8> = array<vec3f, 8>(vec3f(0.0), vec3f(0.95, 0.97, 1.0), vec3f(1.0, 0.7, 0.4), vec3f(0.12, 0.35, 1.0), vec3f(0.1, 0.9, 0.35), vec3f(1.0, 0.07, 0.05), vec3f(0.55, 0.16, 1.0), vec3f(1.0, 0.6, 0.12));
/** Paint for `cladding` instead of the wall's own colour; 0 = none. */
var<private> gPaint: u32 = 0u;
fn slabPaint(B: Bldg) -> u32 { let k = (B.skin >> 3u) & 3u; return select(select(select(0xb7b9bau, B.wall, k == 1u), 0xe2e5e6u, k == 2u), B.tone, k == 3u); }
fn panelRgb(B: Bldg) -> vec3f { let k = (B.skin >> 15u) & 3u; return unpackRgb(select(select(select(B.tone, B.wall, k == 1u), B.trim, k == 2u), 0x343230u, k == 3u)); }
/** A storey of louvres for the plant? `plantAt` in skin.ts is the same sum. */
fn plantAt(B: Bldg, fi: f32, n: f32) -> bool {
  let p = B.skin >> 29u; if (p == 0u || n < 7.5 || ((B.info >> 8u) & 3u) == 2u) { return false; }
  let k = f32(select(p, p - 5u, p >= 5u)); return floor((fi + 1.0) * k / n + 0.001) > floor(fi * k / n + 0.001) || (p >= 5u && fi < 1.0);
}
/**
 * The pane, sheet or upstand at the edge of a balcony, without its posts. `at` = metres along it and above the slab. What stands behind a glass guard is a
 * shaded balcony: it is drawn as the matt ground under the gloss. Milky glass is nearly white, which is what makes a condo tower striped from afar.
 * `on` = metres along the wall's line and height of the floor: where solid panels lie in clouds, milky, clear and smoked panes make the clouds on the guards.
 */
fn guardSurf(B: Bldg, key: u32, at: vec2f, fp: f32, n: vec3f, on: vec2f) -> Surf {
  var g = B.skin & 7u; if (((B.skin >> 13u) & 3u) == 3u && g < 4u) { let c = vnoise(vec2f(floor(on.x / 1.35) * 0.095, on.y * 0.055 - on.x * 0.02)) - f32((B.skin >> 9u) & 15u) * 0.05; g = select(select(2u, 0u, c < 0.3), 1u, c < 0.15); }
  var things = 0.86; if (fp < 0.4) { things = mix(0.72 + 0.28 * smoothstep(0.3, 0.8, vnoise(vec2f(at.x * 2.1 + hash1(key, 3u) * 40.0, at.y * 0.7 + f32(key & 63u)))), 0.86, smoothstep(0.1, 0.4, fp)); } things *= 1.12 - 0.3 * sat(at.y);
  let glow = vec3f(1.0, 0.72, 0.42) * 0.012 * frame.sunDir.w * step(0.6, hash1(key, 4u)); var base = vec3f(0.21, 0.235, 0.24) * things; var f0 = 0.075;
  switch (g) {
    case 1u: { base = vec3f(0.58, 0.6, 0.6) * (0.75 + 0.25 * things); f0 = 0.05; }
    case 2u: { base = vec3f(0.075, 0.08, 0.085) * things; f0 = 0.085; }
    case 3u: { base = mix(unpackRgb(B.glass), vec3f(0.3), 0.3) * 1.25 * things; }
    case 5u: { return Surf(unpackRgb(slabPaint(B)), 0.85, n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    case 6u: { return Surf(unpackRgb(B.trim) * 0.62, 0.55, n, 0.35, vec3f(0.0), CLS_STD, 1.0, 0.9); }
    default: {}
  }
  return Surf(base, 0.03, n, coatPane(f0), glow, CLS_COAT, 1.0, 0.92);
}

struct Win { x0: f32, x1: f32, y0: f32, y1: f32, recess: f32, frame: f32, nx: f32, ny: f32, arch: f32 }

fn styleWin(style: u32, bw: f32, F: f32, s: u32, top: bool) -> Win {
  switch (style) {
    case 0u: { return Win(0.03, bw - 0.03, 0.0, F, 0.05, 0.035, 1.0, 1.0, 0.0); }
    case 1u: { return Win(0.04, bw - 0.04, 0.24, F, 0.06, 0.05, max(1.0, round(bw / 1.25)), 1.0, 0.0); }
    case 2u: { return Win(0.09, bw - 0.09, 0.85, F - 0.05, 0.16, 0.03, 1.0, 1.0, 0.0); }
    case 3u: { let m = bw * (0.16 + 0.12 * hash1(s, 1u)); return Win(m, bw - m, 0.55 + 0.5 * hash1(s, 2u), F - 0.3, 0.26, 0.05, 1.0, 1.0, 0.0); }
    case 4u: { let m = bw * 0.24; return Win(m, bw - m, 0.95, F - 0.55, 0.14, 0.05, 1.0, 1.0, 0.0); }
    case 5u: { return Win(0.025, bw - 0.025, 0.0, F, 0.03, 0.03, 1.0, 1.0, 0.0); }
    case 6u: { let r = hash1(s, 3u); let m = select(0.0, bw * 0.12, r > 0.45); return Win(m, bw - m, 0.95, F - 0.4, 0.2, 0.05, max(1.0, round(bw / 1.4)), 1.0, 0.0); }
    case 7u: { let w = min(bw * 0.52, 1.15); return Win((bw - w) * 0.5, (bw + w) * 0.5, 0.62, F - 0.62, 0.17, 0.065, select(1.0, 2.0, hash1(s, 4u) > 0.5), 2.0, select(0.0, 0.22, hash1(s, 5u) > 0.35)); }
    case 8u: { let m = 0.32 + 0.2 * hash1(s, 6u); return Win(m, bw - m, 0.75, F - 0.45, 0.24, 0.05, max(2.0, round((bw - 2.0 * m) / 0.62)), 4.0, select(0.0, 0.25, hash1(s, 8u) > 0.7)); }
    case 9u: { let w = min(bw * 0.5, 1.35); return Win((bw - w) * 0.5, (bw + w) * 0.5, 0.75, F - 0.6, 0.3, 0.06, 2.0, 2.0, 0.0); }
    case 10u: { let w = min(bw * 0.42, 1.05); return Win((bw - w) * 0.5, (bw + w) * 0.5, 0.75, F - 0.5, 0.12, 0.07, 1.0, 2.0, 0.0); }
    case 12u: { let m = 0.12; return Win(m, bw - m, 0.35, F - 0.35, 0.12, 0.06, max(1.0, round(bw / 1.8)), 1.0, 0.0); }
    default: { return Win(1.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0); }
  }
}

/** Storey layout; src/world/trim.ts holds the same formula. */
struct Storeys { base: f32, F: f32, n: f32, parapet: f32, G: f32 }
fn storeyOf(B: Bldg) -> Storeys {
  let style = B.info & 15u; let G = select(0.0, B.groundH, ((B.info >> 8u) & 3u) == 0u && B.y0 < 1.0); let parapet = select(0.55, 1.0, style == 3u || style == 6u || style == 9u || style == 7u);
  let usable = max(B.floorH, B.y1 - parapet - B.y0 - G); let n = max(1.0, round(usable / B.floorH)); return Storeys(B.y0 + G, usable / n, n, parapet, G);
}
/** Set by the ray hit shader: relief that only exists as raster geometry has to be painted on. */
var<private> gFlat: f32 = 0.0;
/** Wall flags 1-31, packed by `packBalconies` in src/world/trim.ts. */
fn balconyAt(flags: u32, bay: f32, floor_: f32) -> bool {
  let period = (flags >> 2u) & 63u; let run = (flags >> 8u) & 31u; if (run >= period) { return true; }
  let moved = ((u32(floor_) / (((flags >> 18u) & 7u) + 1u)) & 1u) * ((flags >> 21u) & 15u); return (u32(bay) + ((flags >> 13u) & 31u) + moved) % period < run;
}
/** How far the slab stands out, u in bays. */
fn balconyDepth(flags: u32, bays: f32, floor_: f32) -> f32 {
  let deep = f32(flags >> 27u) * 0.1; if (((flags >> 26u) & 1u) == 0u) { return deep; }
  return deep * (0.6 + 0.4 * sin(TAU * (bays / f32((flags >> 2u) & 63u) + floor_ * f32((flags >> 21u) & 15u) / 32.0)));
}

#include "soot"
/** What covers the masonry of an old house (BuildingRec.coat): 0 nothing, 1 paint on brick, 2 render, 3 boards. */
fn coatOf(B: Bldg) -> u32 { return (B.trim >> 25u) & 3u; }
/** Colour of the i-th of several houses in one outline (BuildingRec.row). */
fn homeRgb(B: Bldg, i: u32) -> u32 { let k = i % 3u; return select(select(B.wall, B.tone & 0xffffffu, k == 1u), B.tone2 & 0xffffffu, k == 2u); }
/** Cladding of the solid parts of a wall. */
fn cladding(style: u32, B: Bldg, seed: u32, u: f32, y: f32, dx: vec2f, dy: vec2f, fp: vec2f) -> Surf {
  var s = Surf(unpackRgb(select(B.wall, gPaint, gPaint != 0u)), 0.8, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
  let L = lum(s.albedo);
  var layer = T_concrete_wall; var str = 0.8; var size = 0.0;
  switch (style) {
    case 7u, 8u, 10u: { layer = select(select(T_brick_dark, T_brick_red, L > 0.045), T_brick_buff, L > 0.2 && s.albedo.r < s.albedo.b * 3.0); str = 1.0; }
    case 3u: { layer = select(T_limestone, T_marble, hash1(seed, 21u) > 0.6); str = 0.5; }
    case 4u: { layer = T_granite; str = 0.2; s.rough = 0.25; }
    case 9u: { layer = T_limestone; str = 1.0; }
    case 2u: { layer = T_metal_brushed; str = 0.15; s.rough = 0.5; }
    case 0u, 5u: { layer = T_metal_brushed; str = 0.2; s.rough = 0.4; s.metal = 0.55; }
    case 11u: { let r = hash1(seed, 22u); layer = select(select(T_concrete_wall, T_metal_corrugated, r > 0.85), select(T_brick_red, T_brick_buff, hash1(seed, 23u) > 0.5), r < 0.4); str = 0.9; }
    case 12u: { layer = select(T_granite, T_concrete_wall, hash1(seed, 24u) > 0.45); str = 0.4; s.rough = 0.45; }
    case 13u: { layer = T_metal_corrugated; str = 0.5; s.rough = 0.55; }
    default: {}
  }
  let coat = select(0u, coatOf(B), style == 7u || style == 8u || style == 10u); if (coat >= 2u) { layer = T_plaster; str = select(0.5, 0.2, coat == 3u); } else if (coat == 1u) { layer = T_brick_red; }
  let t = pbr(layer, vec2f(u, -y), dx * vec2f(1.0, -1.0), dy * vec2f(1.0, -1.0), size);
  if (coat != 0u) { // the colour is the paint's: of the brick below only joints and edges are left
    s.albedo *= mix(1.0, clamp(lum(t.tint), 0.5, 1.3), select(0.3, 0.42, coat == 1u)); s.albedo *= 0.93 + 0.12 * vnoise(vec2f(u * 0.6, y * 0.5) + f32(seed & 63u));
    // years of sun, touching up and soot: bleached areas, squares painted over in another tone, flaked spots, dark runs below the eaves
    let at = vec2f(u, y) + f32(seed & 63u) * 1.7; let near = 1.0 - smoothstep(0.04, 0.16, max(fp.x, fp.y)); let gray = lum(s.albedo);
    s.albedo = mix(s.albedo, vec3f(gray * 1.15 + 0.012), 0.08 + 0.3 * smoothstep(0.3, 0.8, vnoise(at * vec2f(0.21, 0.33))));
    let sq = floor(vec2f(u / 2.6, y / 1.9) + 0.35 * f32(seed & 7u)); let h = hash1(u32(i32(sq.x) * 31 + i32(sq.y) * 57 + 4096) + (seed & 1023u), 77u); s.albedo *= 1.0 - 0.15 * step(0.8, h) + 0.09 * step(h, 0.12);
    let flake = near * smoothstep(0.7, 0.78, 0.62 * vnoise(at * vec2f(1.3, 1.9)) + 0.38 * vnoise(at * 7.0)); s.albedo = mix(s.albedo, select(vec3f(0.2, 0.09, 0.06), vec3f(0.34, 0.32, 0.29), coat != 1u) * clamp(lum(t.tint) * 1.2, 0.5, 1.3), 0.65 * flake);
    let below = B.y1 - y; s.albedo *= 1.0 - select(0.1, 0.38 * smoothstep(2.6, 0.0, below), below > 0.0) * (0.3 + 0.7 * vnoise(vec2f(at.x * 2.3, at.y * 0.14)));
    if (coat == 3u) { let f = fract(y / 0.135); let k = 1.0 - smoothstep(0.03, 0.12, fp.y); s.albedo *= 1.0 - 0.42 * k * smoothstep(0.86, 1.0, f) - 0.1 * (1.0 - k) * 0.42; s.n = normalize(vec3f(0.0, -0.13 * k, 1.0)); s.rough = 0.62; s.ao = 1.0; }
  } else { s.albedo *= mix(vec3f(1.0), t.tint, min(1.0, str + 0.15)); }
  if (coat == 0u && (layer == T_brick_red || layer == T_brick_dark)) { s.albedo = mix(vec3f(lum(s.albedo)), s.albedo, 0.72); }
  if (coat != 3u) { s.n = normalize(vec3f(t.n * vec2f(1.0, 1.0) * str, 1.0)); s.rough = mix(s.rough, t.rough, 0.7 * str); s.ao = mix(1.0, t.ao, str); }
  // panel joints on precast / granite / metal panels
  if (style == 3u || style == 4u || style == 6u || style == 12u || style == 11u) {
    let jw = select(0.012, 0.02, style == 6u); let px = select(1.5, B.bayW, style == 3u || style == 4u); let py = B.floorH * 0.5;
    let jx = boxcov(fract(u / px) * px, 0.0, jw, fp.x, px); let jy = boxcov(fract((y - B.y0) / py) * py, 0.0, jw, fp.y, py);
    s.albedo *= 1.0 - 0.45 * max(jx, jy); s.ao *= 1.0 - 0.4 * max(jx, jy);
  }
  if (style == 13u) { // louvres
    let f = fract(y / 0.16); let k = 1.0 - smoothstep(0.03, 0.12, fp.y);
    s.n = normalize(vec3f(0.0, (0.5 - f) * 1.6 * k, 1.0)); s.albedo *= mix(0.62, 0.35 + 0.65 * f, k);
  }
  return weathered(s, style, B, seed, u, y, fp);
}

/** Electric light is drawn far brighter than life after dark, because the whole night is; by day it must fade into the daylight. */
fn nightGain() -> f32 { return 0.14 + 0.86 * frame.sunDir.w; }

/** Glass with whatever is behind it. p in opening space (m), sz opening size, room centre offset etc. */
var<private> gBars: f32 = 0.0;
fn glazing(B: Bldg, style: u32, use_: u32, seedCell: u32, seedRoom: u32, p: vec2f, sz: vec2f, q: vec2f, room: vec3f, d: vec3f, w: Win, fp: vec2f, rnd: f32, cell: u32, lit: f32, shopfront: bool) -> Surf {
  gBars = 0.0; var s = pane(B, style, use_, seedCell, seedRoom, p, sz, q, room, d, w, fp, rnd, cell, lit, shopfront);
  if (gBars > 0.0) { let c = unpackRgb(B.trim); s.emissive = mix(s.emissive, c * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05), gBars); s.albedo *= 1.0 - gBars * select(0.0, 0.8, s.cls == CLS_GLASS); }
  return s;
}
fn pane(B: Bldg, style: u32, use_: u32, seedCell: u32, seedRoom: u32, p: vec2f, sz: vec2f, q: vec2f, room: vec3f, d: vec3f, w: Win, fp: vec2f, rnd: f32, cell: u32, lit: f32, shopfront: bool) -> Surf {
  var s = Surf(vec3f(0.08), 0.03, vec3f(0.0, 0.0, 1.0), 1.0, vec3f(0.0), CLS_GLASS, 1.0, 1.0);
  // frame and muntins
  let gx = sz.x / w.nx; let gy = sz.y / w.ny; let hw = w.frame * 0.5;
  let ex = min(p.x, sz.x - p.x); let ey = min(p.y, sz.y - p.y);
  let mx = abs(fract(p.x / gx + 0.5) - 0.5) * gx; let my = abs(fract(p.y / gy + 0.5) - 0.5) * gy;
  let thin = select(hw, hw * 0.55, style == 8u);
  let edgeC = max(1.0 - smoothstep(w.frame - fp.x * 0.5, w.frame + fp.x * 0.5, ex), 1.0 - smoothstep(w.frame - fp.y * 0.5, w.frame + fp.y * 0.5, ey));
  // bars narrower than a pixel are blended below: picking them at random would leave dashed lines
  let barX = select(0.0, min(2.0 * thin / fp.x, 1.0) * (1.0 - smoothstep(max(thin, fp.x * 0.5) - fp.x * 0.25, max(thin, fp.x * 0.5) + fp.x * 0.5, mx)), w.nx > 1.0);
  let barY = select(0.0, min(2.0 * thin / fp.y, 1.0) * (1.0 - smoothstep(max(thin, fp.y * 0.5) - fp.y * 0.25, max(thin, fp.y * 0.5) + fp.y * 0.5, my)), w.ny > 1.0);
  let far = smoothstep(0.3, 1.2, max(fp.x / gx, fp.y / gy)); let bars = mix(max(barX, barY), sat(2.0 * thin * (1.0 / gx + 1.0 / gy)), far); let sharp = smoothstep(1.4, 0.7, max(fp.x, fp.y) / (2.0 * thin));
  let frameCov = max(mix(edgeC, sat(w.frame * (1.6 / sz.x + 1.6 / sz.y)), far), bars * sharp); let soft = bars * (1.0 - sharp);
  if (rnd < frameCov) {
    s.albedo = unpackRgb(B.trim); s.rough = 0.45; s.metal = select(0.0, 0.5, style <= 2u || style == 12u || shopfront); s.cls = CLS_STD;
    s.n = normalize(vec3f((p.x / gx - round(p.x / gx)) * 1.2, (p.y / gy - round(p.y / gy)) * 1.2, 1.0));
    return s;
  }
  gBars = soft;
  let g = unpackRgb(B.glass); let gl = max(lum(g), 0.004);
  let pid = hashU3(seedCell, u32(p.x / gx), u32(p.y / gy));
  let old = style >= 7u && style <= 10u;
  s.n = paneNormal(pid, p + vec2f(f32(seedCell & 63u)), select(1.0, 2.6, old));
  // coated architectural glass: reflectance rises with tint strength
  var f0 = mix(vec3f(0.05), g / gl * 0.16, 0.55);
  switch (style) {
    case 0u: { f0 = mix(vec3f(1.0), g / gl, 0.7) * (0.06 + 0.045 * f32((B.skin >> 19u) & 7u)); }
    case 5u: { f0 = vec3f(1.0, 0.64, 0.23) * 0.62; }
    case 2u: { f0 = vec3f(0.12, 0.095, 0.07); }
    case 1u: { f0 = mix(vec3f(1.0), g / gl, 0.7) * (0.05 + 0.03 * f32((B.skin >> 19u) & 7u)); }
    default: {}
  }
  // light passes the pane twice on its way to a blind and back
  var pass2 = vec3f(0.62);
  switch (style) { case 0u: { pass2 = mix(vec3f(1.0), g / gl, 0.6) * 0.1; } case 5u: { pass2 = vec3f(0.07, 0.05, 0.02); } case 2u: { pass2 = vec3f(0.15, 0.12, 0.085); } case 1u: { pass2 = mix(vec3f(1.0), g / gl, 0.4) * 0.34; } case 12u: { pass2 = vec3f(0.4, 0.42, 0.42); } default: {} }
  if (shopfront) { f0 = vec3f(PANE); }
  s.albedo = f0; s.rough = select(0.018, 0.04, old);
  // what is behind the glass
  let day = frame.amb.rgb; // mean sky radiance
  let r = hash1(seedCell, 41u);
  if (!shopfront) {
    // a room lets its blinds down together, now and then one hangs differently: rolled pane by pane a tower looks speckled
    let odd = hash1(seedCell, 42u) < 0.14; let blind = hash1(select(seedRoom, seedCell, odd), 143u);
    let drop = select(0.0, sat(0.2 + 0.8 * hash1(seedRoom, 144u) + 0.14 * (hash1(seedCell, 43u) - 0.5)), blind < select(0.4, 0.3, use_ == 0u));
    if (p.y > sz.y * (1.0 - drop)) {
      let warm = mix(vec3f(0.78, 0.75, 0.69), vec3f(0.62, 0.6, 0.58), hash1(seedRoom, 44u));
      let slat = select(1.0, 0.82 + 0.18 * step(0.5, fract(p.y / 0.05)), fp.y < 0.02 && use_ == 0u);
      s.emissive = warm * lit * vec3f(1.0, 0.72, 0.42) * 0.16 * nightGain();
      // mirror glass and bronze glass keep the colour of their reflection; by day a blind behind them is hardly seen
      if (style == 5u || style == 2u) { s.emissive += warm * slat * pass2 * day * 0.6; return s; }
      s.cls = CLS_COAT; s.albedo = warm * slat * pass2; s.metal = coatPane(lum(f0)); s.ao = 0.8;
      return s;
    }
    if (use_ == 1u || use_ == 2u) { // side curtains
      let cw = (0.1 + 0.22 * hash1(seedRoom, 45u)) * room.x; let c = min(q.x * room.x + room.x * 0.5, room.x * 0.5 - q.x * room.x);
      if (c < cw && hash1(seedRoom, 46u) < 0.7) {
        let fold = 0.75 + 0.25 * sin(c * 42.0);
        let cc = mix(vec3f(0.7, 0.66, 0.6), vec3f(0.35 + 0.3 * r, 0.33, 0.38), hash1(seedRoom, 47u));
        s.cls = CLS_COAT; s.albedo = cc * fold * pass2; s.metal = coatPane(lum(f0)); s.ao = 0.75; s.emissive = cc * fold * lit * vec3f(1.0, 0.7, 0.4) * 0.2 * nightGain();
        return s;
      }
    }
  }
  let img = roomView(cell, q, d, room, max(fp.x, fp.y), select((seedRoom & 1u) == 1u, (B.info & 0x10000u) != 0u, ROOM_OPEN[cell] == 1u)); seenAt(w.recess, -d.z, gExit);
  // rooms receive a little daylight near the window and their own electric light
  var tone = vec3f(1.0, 0.9, 0.76);
  if (!shopfront) {
    let k = hash1(seedRoom, 48u); let j = fract(k * 7.31);
    // at home most lamps are warm, every third is neutral or cool, and here and there somebody has a strip of coloured light
    let home = select(select(mix(vec3f(1.0, 0.57, 0.25), vec3f(1.0, 0.77, 0.49), j), mix(vec3f(1.0, 0.92, 0.80), vec3f(0.82, 0.95, 1.16), j), (k > 0.60)), select(vec3f(1.0, 0.30, 0.60), vec3f(0.44, 0.36, 1.0), (j > 0.5)), (k > 0.90) && (k < 0.918));
    tone = select(home, mix(vec3f(1.0, 0.88, 0.72), vec3f(0.86, 0.95, 1.0), k), use_ == 0u || use_ == 4u);
    if (use_ == 1u && k > 0.93) { tone = vec3f(0.45, 0.62, 1.0) * (0.75 + 0.25 * sin(frame.camPos.w * 7.0 + k * 90.0)); } // television
  }
  let dim = hash1(seedRoom, 49u); let level = select(0.42 * select(0.65 + 0.7 * dim, 0.3 + 1.3 * dim * dim, use_ == 1u || use_ == 2u), 0.95 * (0.65 + 0.7 * dim), shopfront);
  s.emissive = roomLight(img, tone * lit * level * select(nightGain(), 0.35 + 0.65 * frame.sunDir.w, shopfront), day * 0.5 * sqrt(pass2)) * seeIn(-d.z);
  return s;
}

/** Light reaching a point `depth` behind an opening: is the sun ray blocked by the reveal? Soft over the penumbra. */
fn revealSun(p: vec2f, sz: vec2f, depth: f32, L: vec3f) -> f32 {
  if (L.z <= 0.01) { return 1.0; }
  let e = p + L.xy * (depth / L.z); let s = 0.012 + depth * 0.012;
  return smoothstep(-s, s, e.x) * smoothstep(-s, s, sz.x - e.x) * smoothstep(-s, s, sz.y - e.y) * smoothstep(-s, s, e.y);
}

/**
 * Evaluate a wall. u along wall (m), y world height (m), d = eye→surface direction and L = direction to the key light, both
 * in the wall's tangent frame (x along wall, y up, z outward). dx, dy = screen derivatives of (u, y).
 */
fn facade(wid: u32, u: f32, y: f32, d: vec3f, L: vec3f, dx: vec2f, dy: vec2f, rnd: f32) -> Surf {
  let W = walls[wid]; let B = bldgs[W.b]; gTidy = tidyAt(W.p0 + W.dir * u); let crown = (B.skin >> 22u) & 7u; let grid = B.tone2 >> 24u; let bal = (W.flags & 2u) != 0u; let t = storeyOf(B); let h = y - t.base;
  let fold = (B.info & 15u) == 0u && (B.tone >> 24u) == 1u; let more = (bal || crown != 0u || grid != 0u || fold) && h >= -0.3; var tilt = 0.0; var s: Surf; var front = false; var over = false; var own = false;
  let fi = floor(h / t.F); let v = h - fi * t.F; let nb = max(1.0, round(W.len / B.bayW)); let bw = W.len / nb; let fy = abs(dx.y) + abs(dy.y);
  // what is painted in front of the wall comes first: such a pixel need not know the rooms behind it
  if (more) {
    let r = fract(rnd * 5.77 + 0.31); let guard = B.skin & 7u;
    if (fold) { // glass folded into diamonds of 15.4 x 36.9 m; along every fold of one family runs a white line, along the others a thin grey one
      let a = (y - 44.4) / 36.9; let c = (u - 0.5 * W.len) / 15.4; let p = fract(vec2f(a + c, a - c)); let e = abs(p - step(vec2f(0.5), p)); let w = (abs(dx.x) + abs(dy.x)) / 15.4 + fy / 36.9; tilt = select(-0.075, 0.075, p.x > p.y);
      let ns = abs(W.dir.x) > 0.7; let c0 = boxcov(select(e.y, e.x, ns), -0.0125, 0.0125, w, 1.0); let c1 = boxcov(select(e.x, e.y, ns), -0.005, 0.005, w, 1.0);
      if (r < max(c0, c1)) { front = true; s = Surf(select(vec3f(0.3), vec3f(0.74), r < c0), 0.4, vec3f(0.0, 0.0, 1.0), 0.2, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    }
    if (bal && y <= B.y1 - t.parapet) {
      let bay = clamp(floor(u / bw), 0.0, nb - 1.0); let paint = max(gFlat, smoothstep(0.3, 0.46, fy)); // (they sink into the wall at this size, src/world/trim.ts)
      over = fi + 1.0 < t.n && balconyAt(W.flags, bay, fi + 1.0) && !plantAt(B, fi + 1.0, t.n); own = fi >= select(1.0, 0.0, t.G > 0.0) && balconyAt(W.flags, bay, fi) && !plantAt(B, fi, t.n);
      if (own && fract(r * 3.31 + 0.17) < paint * boxcov(v, 0.0, 1.07, fy, t.F) * select(select(1.0, 0.3, guard == 4u), 0.0, guard == 7u)) {
        front = true; let key = hashU3(wid, u32(bay), u32(fi));
        if (guard == 4u) { s = Surf(unpackRgb(B.trim), 0.45, vec3f(0.0, 0.0, 1.0), 0.3, vec3f(0.0), CLS_STD, 1.0, 1.0); } else { s = guardSurf(B, key, vec2f(u, v), fy, paneNormal(key, vec2f(u, y), 1.0), vec2f(dot(W.p0, W.dir) + u, y - v)); }
      } else if (over && r < paint * boxcov(v, t.F - 0.2, t.F, fy, t.F)) { front = true; s = Surf(unpackRgb(slabPaint(B)), 0.85, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    }
    if (grid != 0u && !front) { // the frame that stands out from the wall; close by it is a box (src/world/trim.ts)
      let gs = f32(grid & 15u) * t.F; let gb = f32(grid >> 4u) * bw; var c = 0.0;
      if (gs > 0.0) { c = max(boxcov(h - floor(h / gs) * gs, 0.0, 0.7, fy, gs), step(B.y1 - 0.7, y)); }
      if (gb > 0.0) { let fx = abs(dx.x) + abs(dy.x); c = max(c, boxcov((fract(u / gb + 0.5) - 0.5) * gb, -0.22, 0.22, fx, gb)); }
      if (r < c) { front = true; s = Surf(unpackRgb(B.tone2), 0.5, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    }
  }
  if (!front) { s = wallSurf(wid, u, y, d, L, dx, dy, rnd); } // (the only call: it is long, and pixels side by side should run through the same one)
  if (!more) { return s; }
  if (tilt != 0.0 && !front) { s.n = normalize(s.n + vec3f(tilt, 0.0, 0.0)); }
  if (crown != 0u) { let up = smoothstep(B.y1 - t.parapet - t.F * 1.2, B.y1, y); s.emissive += CROWN[crown] * (0.12 * step(0.001, up) + 0.75 * up * up) * frame.sunDir.w; }
  if (front || !(over || own)) { return s; }
  // under and behind balconies
  let depth = balconyDepth(W.flags, u / bw, fi + 1.0); let up = t.F - 0.2 - v;
  if (over) { s.ao *= mix(0.4, 1.0, max(up, 0.0) / sqrt(up * up + depth * depth)); if (L.z > 0.01) { let reach = max(up, 0.0) * L.z / max(L.y, 0.01); let soft = 0.02 + 0.02 * reach; s.sun *= smoothstep(-soft, soft, reach - depth); } }
  // glass set back behind a balcony mirrors the soffit above or the floor in front of it, not the sky
  if (s.cls == CLS_GLASS || s.cls == CLS_COAT) {
    let out = select(select(99.0, v * -d.z / max(-d.y, 0.001), own), select(99.0, max(up, 0.0) * -d.z / max(d.y, 0.001), over), d.y > 0.0); let hid = 0.85 * (1.0 - smoothstep(0.85, 1.15, out / depth));
    if (s.cls == CLS_GLASS) { s.emissive += s.albedo * hid * frame.amb.rgb * 0.3; s.albedo *= 1.0 - hid; } else { s.metal = 0.5 + (s.metal - 0.5) * (1.0 - hid); }
  }
  return s;
}
/**
 * The compiler writes a function out in full wherever it is called, and a wall has masonry in seventeen places and windows in four. So the parts of a wall only
 * say what belongs where they are: they return an order, `wallSurf` carries it out in one place at its end. Of the Surf of an order for masonry `albedo` and
 * `ao` are factors, `n` = 0 leaves the masonry its own; an order for a window only brings `sun`.
 */
const CLS_MASONRY: u32 = 254u;
const CLS_WINDOW: u32 = 253u;
struct Masonry { style: u32, /** see gPaint */ paint: u32, /** a colour mixed in, and how much of it */ to: vec3f, by: f32, /** `ao` holds as it is */ even: bool }
struct Glazed { style: u32, use_: u32, seedCell: u32, seedRoom: u32, p: vec2f, sz: vec2f, q: vec2f, room: vec3f, w: Win, rnd: f32, cell: u32, lit: f32, shopfront: bool }
var<private> gMasonry: Masonry;
var<private> gGlazed: Glazed;
fn masonry(style: u32) -> Surf { gMasonry = Masonry(style, 0u, vec3f(0.0), 0.0, false); return Surf(vec3f(1.0), 1.0, vec3f(0.0), 0.0, vec3f(0.0), CLS_MASONRY, 1.0, 1.0); }
fn window(g: Glazed, sun: f32) -> Surf { gGlazed = g; return Surf(vec3f(0.0), 1.0, vec3f(0.0), 0.0, vec3f(0.0), CLS_WINDOW, sun, 1.0); }

fn wallSurf(wid: u32, u: f32, y: f32, d: vec3f, L: vec3f, dx: vec2f, dy: vec2f, rnd: f32) -> Surf {
  let W = walls[wid]; var B = bldgs[W.b]; let homes = (B.trim >> 27u) & 15u;
  if (homes > 1u) { let c = (W.flags >> 29u) & 3u; B.wall = homeRgb(B, select(c, u32(clamp(u / W.len, 0.0, 0.999) * f32(homes)), c == 3u)); }
  let style = B.info & 15u; let use_ = (B.info >> 4u) & 15u; let tier = (B.info >> 8u) & 3u; let seed = B.info >> 16u;
  let fp = max(abs(dx) + abs(dy), vec2f(0.0005));
  let ground = tier == 0u && B.y0 < 1.0;
  let G = select(0.0, B.groundH, ground);
  let hTop = B.y1 - y; let h = y - B.y0; let st = storeyOf(B); let parapet = st.parapet;
  var s: Surf; var part = 0u; // 1 = plain wall of the ground floor, 2 = wall round a window
  var low = false; var house = false; var rise = 0.0; var glow = vec3f(0.0); // a window down here is drawn like those above
  var F = st.F; var fi = 0.0; var v = 0.0; var x = 0.0; var bi = 0.0; var bw = 1.0; var w: Win;
  loop { // runs once: `break` leads to the masonry and the windows
  if (h < 0.0) { s = masonry(style); break; }

  // ---- ground floor ----
  if (ground && h < G) {
    let glassy = style == 0u || style == 2u || style == 5u; let bays = max(1.0, round(W.len / select(B.bayW, 2.6, glassy))); let wide = W.len / bays; let at = clamp(floor(u / wide), 0.0, bays - 1.0); let kind = bayKind(W, at); var hall: Shop; var inside = false;
    if ((W.flags & 1u) == 1u) {
      let start = W.shops >> 6u; let n = W.shops & 63u;
      var one = 0xffffffffu; for (var i = 0u; i < n; i++) { if (u >= shops[start + i].u0 && u < shops[start + i].u1) { one = start + i; break; } } if (one != 0xffffffffu) { s = shopFront(B, style, shops[one], u, y, d, L, fp, rnd, dx, dy); break; }
      let first = W.rooms >> 6u; for (var i = first; i < first + (W.rooms & 63u); i++) { if (u >= shops[i].u0 && u < shops[i].u1) { hall = shops[i]; inside = true; break; } }
    } else if (glassy && kind == 1u) { // the back of a glass tower: tall panes as in front, two to an office
      let pair = floor(at * 0.5); hall.u0 = pair * 2.0 * wide; hall.u1 = hall.u0 + 2.0 * wide; hall.kind = F_WINDOWS; hall.seed = hashU3(seed, wid, u32(pair)); inside = true;
    }
    if (inside) { s = lobbyFront(B, W, wid, hall, u, y, d, L, fp, rnd, dx, dy); break; }
    house = (W.shops & 191u) == 128u; rise = select(0.0, STOOP, (W.shops & 127u) == 64u); low = kind == 1u && !glassy;
    if (!low) {
      if (kind > 1u) { let o = lowThing(kind, B, style, house, rise, hashU3(seed, wid, u32(at)), u - at * wide, h, wide, min(G, B.y1 - B.y0), u, y, d, L, fp, rnd, dx, dy); if (o.cls != 255u) { s = o; break; } glow = o.emissive; }
      s = masonry(style); part = 1u;
      if (style == 9u || style == 3u) { let j = boxcov(fract(h / 0.62) * 0.62, 0.0, 0.035, fp.y, 0.62); s.albedo *= 1.0 - 0.5 * j; } // rustication
      break;
    }
  }

  // ---- parapet ----
  if (!low && hTop < parapet && tier != 2u && B.y1 - B.y0 > 4.5) {
    s = masonry(select(style, 0u, style == 5u));
    if (style == 7u || style == 9u || style == 8u) { // cornice: dentils and shadow line
      let f = fract(u / 0.42); let k = 1.0 - smoothstep(0.1, 0.3, fp.x);
      let dent = select(0.0, 1.0, f < 0.5) * step(hTop, parapet * 0.62) * step(parapet * 0.3, hTop);
      gMasonry.to = unpackRgb(B.trim); gMasonry.by = 0.75; s.albedo = vec3f(0.72 + 0.28 * mix(0.5, dent, k)); s.n = normalize(vec3f(0.0, 0.35 * step(hTop, parapet * 0.3), 1.0));
      s.ao = 0.75 + 0.25 * step(hTop, parapet * 0.5);
    }
    break;
  }
  if (style == 11u || style == 13u) { s = masonry(style); break; }

  // ---- typical storey ----
  let nf = st.n; F = select(st.F, min(G, B.y1 - B.y0), low);
  fi = select(floor((h - G) / st.F), 63.0, low); v = select(h - G - fi * F, h, low);
  let nb = max(1.0, round(W.len / B.bayW)); bw = W.len / nb; bi = clamp(floor(u / bw), 0.0, nb - 1.0); x = u - bi * bw;
  let plant = !low && plantAt(B, fi, nf); w = styleWin(style, bw, F, seed, fi >= nf - 1.0); let own = B.tone >> 24u;
  if (style <= 1u) { w.frame = MULL[(B.skin >> 17u) & 3u]; w.x0 = w.frame * 0.8; w.x1 = bw - w.x0; if (style == 1u) { w.y0 = f32((B.skin >> 5u) & 15u) * 0.08; } }
  else if (own != 0u) { w.x0 = bw * (0.5 - f32(own & 15u) / 30.0); w.x1 = bw - w.x0; w.y0 = f32(own >> 4u) * 0.15; }
  if (low) { w = lowWin(w, style, bw, F, house, rise, seed); }
  if (isChurch(B)) { w.arch = 0.9; w.ny = 5.0; if (low) { w.y0 = 1.35; w.y1 = max(F - 0.95, w.y0 + 1.5); } }
  if (plant || W.len < 1.1 || w.x1 - w.x0 < 0.35) { s = masonry(select(style, 13u, plant)); gMasonry.paint = select(0u, 0x3b3937u, plant); break; }
  let sc = hashU3(seed ^ (W.b << 4u), u32(bi) + wid * 131u, u32(fi) + 7u);
  var covX = boxcov(x, w.x0, w.x1, fp.x, bw); var covY = boxcov(v, w.y0, w.y1, fp.y, F);
  if (w.arch > 0.0 && fp.x < 0.3) { let a = (x - bw * 0.5) / ((w.x1 - w.x0) * 0.5); covY *= 1.0 - smoothstep(-fp.y, fp.y, v - (w.y1 - w.arch * a * a)); }
  let cov = covX * covY;
  if (rnd >= cov) { s = masonry(style); if (style <= 1u) { gMasonry.paint = select(B.trim, slabPaint(B), v < w.y0) | 0x1000000u; } part = 2u; break; }
  let rnd2 = rnd / max(cov, 0.001);
  let sz = vec2f(w.x1 - w.x0, w.y1 - w.y0); let p0 = clamp(vec2f(x - w.x0, v - w.y0), vec2f(0.0), sz);
  if (low && !house && style >= 7u && style <= 10u) { // at the back some are bricked up, others barred
    let k = hash1(sc, 79u); if (k < select(0.16, 0.05, style == 10u)) { s = masonry(style); s.sun = revealSun(p0, sz, 0.07, L); s.ao = 0.8; s.albedo = vec3f(0.9); break; }
    if (k > 0.72) { let bars = max(boxcov(fract(p0.x / 0.125) * 0.125, 0.0, 0.017, fp.x, 0.125), max(boxcov(abs(p0.y - sz.y * 0.24), 0.0, 0.014, fp.y, sz.y), boxcov(abs(p0.y - sz.y * 0.76), 0.0, 0.014, fp.y, sz.y))); if (fract(rnd2 * 9.71) < bars) { return Surf(vec3f(0.022), 0.5, vec3f(0.0, 0.0, 1.0), 0.3, vec3f(0.0), CLS_STD, 1.0, 1.0); } }
  }
  let t = w.recess / max(-d.z, 0.04); var p = p0 + d.xy * t;
  let lodRecess = smoothstep(0.5, 0.15, fp.x / sz.x);
  if ((p.x < 0.0 || p.x > sz.x || p.y < 0.0 || p.y > sz.y) && w.recess > 0.045) {
    if (rnd2 < lodRecess * 0.999 + 0.001) { // the reveal
      s = masonry(style);
      let hx = select(select(1e9, (0.0 - p0.x) / d.x, d.x < 0.0), (sz.x - p0.x) / d.x, d.x > 0.0);
      let hy = select(select(1e9, (0.0 - p0.y) / d.y, d.y < 0.0), (sz.y - p0.y) / d.y, d.y > 0.0);
      let vertical = hx < hy; let depth = -d.z * min(hx, hy);
      s.n = select(vec3f(0.0, -sign(d.y), 0.0), vec3f(-sign(d.x), 0.0, 0.0), vertical); s.n = normalize(s.n + vec3f(0.0, 0.0, 0.12));
      s.ao = 0.5; s.sun = revealSun(p0 + d.xy * min(hx, hy), sz, depth, L);
      if (!vertical && d.y < 0.0) { gMasonry.to = vec3f(0.8); gMasonry.by = frame.wx1.x * 0.9; } // snow on the sill
      break;
    }
    p = clamp(p, vec2f(0.0), sz);
  }
  gBack = w.recess;
  // spandrel zones of curtain walls
  if (style == 0u || style == 5u) {
    let sp = f32((B.skin >> 25u) & 15u) * 0.05 * F; let inSp = boxcov(v, 0.0, sp, fp.y, F); let ln = boxcov(abs(v - sp), 0.0, 0.03, fp.y, F) + boxcov(v, 0.0, 0.03, fp.y, F);
    if (rnd2 < ln * 0.9) { return Surf(unpackRgb(B.trim), 0.4, vec3f(0.0, 0.0, 1.0), 0.6, vec3f(0.0), CLS_STD, 1.0, 1.0); }
    if (fract(rnd2 * 7.13) < inSp) {
      let g = unpackRgb(B.glass); let gl = max(lum(g), 0.004); var f0 = select(mix(vec3f(1.0), g / gl, 0.7) * (0.08 + 0.04 * f32((B.skin >> 19u) & 7u)), vec3f(1.0, 0.62, 0.22) * 0.62, style == 5u);
      return Surf(f0, 0.03, paneNormal(sc, vec2f(u, y), 1.0), 1.0, g * 0.25 * frame.amb.rgb, CLS_GLASS, 1.0, 1.0);
    }
  }
  let share = f32((B.skin >> 9u) & 15u) * 0.05;
  let lay = (B.skin >> 13u) & 3u;
  if (style == 1u && share > 0.0 && (lay != 3u || (W.flags & 2u) == 0u)) { // opaque window-wall panels, one pane wide; clouds lie on the guards of the balconies if there are any
    let gx = sz.x / w.nx; let pane_ = u32(bi) * 8u + u32(min(p0.x / gx, w.nx - 1.0)); var key = 0.0;
    switch (lay) {
      case 0u: { key = hash1(hashU3(seed, wid, pane_), 61u); }
      case 1u: { key = hash1(sc, pane_ + 61u); }
      case 2u: { key = hash1(hashU2(seed, u32(fi)), 61u); }
      default: { key = 0.5 + 1.5 * (vnoise(vec2f((u + f32(wid & 63u) * 23.0) * 0.085, fi * 0.19 - u * 0.035)) - 0.5) + 0.35 * (hash1(sc, pane_ + 61u) - 0.5); }
    }
    if (lay != 2u) { key = select(key, fract(rnd2 * 17.71), fract(rnd2 * 5.13) < smoothstep(0.5, 1.5, fp.x / gx)); } // panes narrower than a pixel blend
    if (key < share) { return Surf(panelRgb(B), 0.3, paneNormal(sc, vec2f(u, y), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
  }
  // rooms: offices span several bays, hotel rooms one; in a flat the living room takes two and the bedroom beside it one, and the next flat is its mirror image
  var k = select(1.0, clamp(round(6.5 / bw), 1.0, 5.0), use_ != 1u && use_ != 2u); var ri = floor(bi / k); var r0 = ri * k; var used = 1.0;
  if (use_ == 1u && bw < 4.5) { let flat_ = floor(bi / 3.0); let j = bi - flat_ * 3.0; let turned = f32((u32(flat_) + wid) & 1u); let living = abs(j - 0.5 - turned) < 1.0; r0 = flat_ * 3.0 + select(2.0 - 2.0 * turned, turned, living); k = select(1.0, min(2.0, nb - r0), living); ri = flat_ * 2.0 + f32(living); used = select(0.72, 1.2, living); }
  let rw = bw * k;
  let sr = hashU3(seed ^ (W.b << 4u), u32(ri) + wid * 977u, u32(fi) + 1u);
  let chance = litChance(use_, frame.misc.y) * litShare(use_, frame.misc.y, seed, u32(fi)) * select(used, 1.0, use_ == 0u);
  let lit = select(0.0, 1.0, hash1(sr, 3u) < chance);
  let cell = select(ROOM_OFFICES, ROOM_HOMES, use_ == 1u || use_ == 2u) + (sr >> 9u) % 4u;
  let q = vec2f((u + d.x * t - r0 * bw) / rw - 0.5, (v + d.y * t) / F - 0.5);
  s = window(Glazed(style, use_, sc, sr, p, sz, q, vec3f(rw, F, select(5.0, 7.5, use_ == 0u)), w, fract(rnd2 * 3.77), cell, lit, false), revealSun(p, sz, w.recess, L));
  break;
  }

  if (s.cls == CLS_WINDOW) { let g = gGlazed; let sun = s.sun; s = glazing(B, g.style, g.use_, g.seedCell, g.seedRoom, g.p, g.sz, g.q, g.room, d, g.w, fp, g.rnd, g.cell, g.lit, g.shopfront); s.sun = sun; return s; }
  if (s.cls != CLS_MASONRY) { return s; }
  let m = gMasonry; gPaint = m.paint; var c = cladding(m.style, B, seed, u, y, dx, dy, fp); gPaint = 0u;
  c.albedo = mix(c.albedo, m.to, m.by) * s.albedo; if (any(s.n != vec3f(0.0))) { c.n = s.n; } c.ao = select(c.ao * s.ao, s.ao, m.even); c.sun = s.sun;
  if (part == 2u) {
    if (style == 7u || style == 9u || style == 10u || style == 8u) { // stone sill and lintel
      let nearX = x > w.x0 - 0.09 && x < w.x1 + 0.09; let sill = v > w.y0 - 0.14 && v <= w.y0; let lint = v >= w.y1 - w.arch && v < w.y1 + 0.24;
      if (nearX && (sill || lint) && fp.y < 0.2) { let t = unpackRgb(B.trim); c.albedo = mix(t, vec3f(0.42, 0.38, 0.31), select(0.1, 0.6, coatOf(B) == 0u)) * (0.9 + 0.2 * vnoise(vec2f(u * 9.0, y * 6.0))); c.rough = 0.8; c.ao = 1.0; c.n = normalize(vec3f(0.0, select(-0.1, 0.35, sill), 1.0)); }
      let string_ = v < 0.13 && fract(fi * 0.5) < 0.3 && coatOf(B) == 0u; if (string_ && fp.y < 0.2) { c.albedo = mix(c.albedo, vec3f(0.42, 0.38, 0.31), 0.55); }
    }
    c = sillRuns(c, w, style, seed, seed ^ (W.b << 4u), u32(bi) + wid * 131u, u32(fi) + 7u, x, v, F, !low && fi < st.n - 1.0, select(1.0, smoothstep(0.0, 0.35, v), !low && fi < 1.0), fp);
    if (style == 2u) { // I-beam mullions
      let e = min(x, bw - x); c.albedo = vec3f(0.012); c.rough = 0.38; c.metal = 0.3; c.n = normalize(vec3f(select(1.0, -1.0, x > bw * 0.5) * smoothstep(0.02, 0.08, e) * 0.9 * step(e, 0.09), 0.0, 1.0));
    }
  }
  if (part == 1u || (part == 2u && low)) { c = lowFoot(c, style, seed, u, h, rise, fp); c.emissive += c.albedo * glow; }
  return c;
}
