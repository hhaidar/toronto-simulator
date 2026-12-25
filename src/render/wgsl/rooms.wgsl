// Rooms behind windows, rebuilt from pictures taken from one eye point in front of the glass (tools/textures/interiors, src/shared/rooms.ts).
// Far away and in reflections one picture per room, painted on the walls of its box. Close by three pictures with depth: A everything,
// B without what stands at the window, C only what belongs to the walls. A ray looks for the first thing it meets in A or B.
#ifndef PLAIN
var interiors: texture_2d_array<f32>;
var interiorsSampler: sampler;
#endif
/** The pixel being drawn, and how far in front of the wall the eye is. */
var<private> gPixel: vec2i;
var<private> gOut: f32;
/** Metres along the view to what shows through the glass, 0 = nothing does. On the screen that moves by where it stands, not by where the pane is. */
var<private> gSeen: f32 = 0.0;
/** How far behind the plane of the wall the surface lies that is seen: a window frame, a door, what is written on it. */
var<private> gBack: f32 = 0.0;
/** How far the last ray went through its room before it met the wall there. */
var<private> gExit: f32 = 0.0;
/** back = how far behind the wall the ray entered, into = how fast it goes in, t = how far it went from there. */
fn seenAt(back: f32, into: f32, t: f32) { gSeen = (gOut + back) / max(into, 1e-3) + t; }
/** Metres along the ray to what stands in the room, for whoever is on their way through its door. */
var<private> gFar: f32;
#ifdef ROOMS
var roomA: texture_2d_array<f32>;
var roomASampler: sampler;
/** Picture A of the nearest few rooms once more, twice as fine; how much of its light is daylight stays in the other one. */
var roomFine: texture_2d_array<f32>;
var roomFineSampler: sampler;
var roomBC: texture_2d_array<f32>;
var roomBCSampler: sampler;
var depthAB: texture_2d_array<f32>;
var depthMax: texture_2d_array<f32>;
/** The people inside, drawn beforehand (guests.wgsl): light, distance from the eye; below zero = shade on the floor, its strength in red. */
var guestTex: texture_2d<f32>;
#endif
#if defined(ROOMS) && defined(FRONTS)
/** Whoever is on their way through a door, where they are the nearest in that picture: colour, kind + 1 (0 = nobody); which way they face, as seen from the front, and their motion on the screen. */
var visitA: texture_2d<f32>;
var visitB: texture_2d<f32>;
/** Motion on the screen of what the pixel shows, if that moves on its own; 9 = it is part of the wall. */
var<private> gMove: vec2f = vec2f(9.0);
/** The pixel shows somebody inside: if they are at the door, it moves with them. */
fn follow() { if (textureLoad(visitA, gPixel, 0).a > 0.0) { gMove = textureLoad(visitB, gPixel, 0).zw; } }
#endif
#ifdef ROOMS
/** RIDE.speed in src/shared/rides.ts. */
const RIDE_SPEED: f32 = 0.5;
/** Pixels by which somebody who walks in a room is said to move: just enough to count as moving. How they really move is known only at the doors (`visitB`), but so nothing of them stays behind. */
const WALKS: f32 = 0.45;
/** Does something move there: 1 up an escalator, -1 down, 2 somebody walks, 0 no? Light has one sign in all three colours but then (`carried` in guests.wgsl). */
fn movesAt(g: vec4f) -> f32 { if (g.a <= 0.0) { return 0.0; } let back = g.r < 0.0; let up = (g.g < 0.0) != back; let down = (g.b < 0.0) != back; return select(select(0.0, -1.0, down), select(1.0, 2.0, down), up); }
/** The same for what this pixel shows of a room, how far away that is, and whether it is somebody (1): where they were the memory of the picture has to be wiped, as behind people in the street. Not so with steps and handrails, whose edges stay in their place and would only get restless. Outlines move with whoever they belong to (elsewhere taa.wgsl sees to that, by what is nearer; here all of it is as far away as the pane). */
fn roomMove() -> vec3f {
  let g = textureLoad(guestTex, gPixel, 0); let m = movesAt(g); if (m != 0.0) { return vec3f(m, g.a, f32(g.r > 0.0)); }
  for (var i = 0; i < 4; i++) { let b = textureLoad(guestTex, gPixel + vec2i(2 * (i & 1) - 1, (i & 2) - 1), 0); if (b.r > 0.0 && b.a < gSeen) { let k = movesAt(b); if (k != 0.0) { return vec3f(k, b.a, 1.0); } } }
  return vec3f(0.0, gSeen, 0.0);
}
#endif
const EYE_Z: f32 = 4.0;
const EYE_Y: f32 = 1.65;
/** Layers of the rooms upstairs, four each, in the order of UPPER (src/shared/rooms.ts). */
const ROOM_OFFICES: u32 = 46u;
const ROOM_HOMES: u32 = 50u;
/** Two hotel rooms (new, old), hospital ward, laboratory, classroom: FLOORS, the last ones in the list. */
const ROOM_FLOORS: u32 = 74u;
#include "room_sizes"

/** How far in front of the glass the pictures were taken: great halls are seen from the other side of the street (eyeZ in src/shared/rooms.ts). */
fn roomEye(wide: f32) -> f32 { return EYE_Z + max(0.0, wide - 13.2) * 0.4; }
/** Where a point of a room (metres from its left wall, above its floor, behind the glass) lies in its picture; z = nearness. Straight on planes and rays. */
fn roomAt(p: vec3f, R: vec3f) -> vec3f { let w = 1.0 / (1.0 + p.z / roomEye(R.x)); return vec3f((p.x - R.x * 0.5) * w / R.x + 0.5, ((p.y - EYE_Y) * w + EYE_Y) / R.y, w); }
/** How far a ray goes until it leaves the room; d.z = away from the window. */
fn roomExit(p: vec3f, d: vec3f, R: vec3f) -> f32 {
  let x = select(select(1e9, -p.x / d.x, d.x < -1e-5), (R.x - p.x) / d.x, d.x > 1e-5); let y = select(select(1e9, -p.y / d.y, d.y < -1e-5), (R.y - p.y) / d.y, d.y > 1e-5);
  return max(min(min(x, y), (R.z - p.z) / max(d.z, 1e-3)), 0.0);
}
/** What comes in from the street by day: half the blue of the sky, half the light of walls and pavement in the sun. */
fn roomDay() -> vec3f { return mix(vec3f(dot(frame.amb.rgb, vec3f(0.2126, 0.7152, 0.0722))), frame.amb.rgb, 0.5) * 0.6; }
/** By day a room is ten times darker than the street, and whoever looks across it has eyes used to the street: a pane mostly mirrors. Close to the glass the eye gets used to the room, and one's own shadow helps.
 *  into = how fast the ray goes in. Rays that bounce see it as from the middle of a street. */
fn seeIn(into: f32) -> f32 {
  let far = select(gOut / max(into, 1e-3), 24.0, gOut <= 0.0); let bright = smoothstep(0.05, 0.42, dot(frame.amb.rgb, vec3f(0.2126, 0.7152, 0.0722)));
  return mix(1.0, mix(0.75, 0.19, smoothstep(2.5, 28.0, far)), bright);
}
/** What a pane mirrors when looked at straight on: a single sheet with its two faces, and two sheets with a gap between them. */
const PANE: f32 = 0.082;
const PANE2: f32 = 0.125;
/** Light of the lamps in a picture, and how much of the day outside comes on top (alpha is its share under a sky of brightness one). */
fn roomLight(c: vec4f, lamp: vec3f, day: vec3f) -> vec3f { let a = min(c.a, 0.94); return roomGlow(c.rgb) * lamp + c.rgb * day * (a / (1.0 - a)); }
/** A picture ends at white, so light above 0.7 is rolled off in it (shoulder() in develop.ts). Here lamps get their strength back and outshine the walls. */
fn roomGlow(c: vec3f) -> vec3f { let m = max(c.r, max(c.g, c.b)); return c * select(1.0, (0.7 - 0.42 * log(1.0 - min((m - 0.7) / 0.3, 0.985))) / max(m, 1e-3), m > 0.7); }
/** The light of a dance floor swells and fades, its three colours one after the other. */
fn roomPulse(seed: f32) -> vec3f { return 1.0 + 0.55 * sin(vec3f(5.1, 3.7, 4.3) * frame.camPos.w + vec3f(0.0, 2.1, 4.2) + seed); }
/** One number between 0 and 1 for a shot and a thing in it. */
fn showHash(a: f32, b: f32) -> f32 { return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }
/** What a screen in a room shows, u from its lower left corner: a ball game from the stands, a landscape, a talk in a studio. Drawn here, no real programme; a new shot every few seconds. */
fn showing(u: vec2f, i: u32) -> vec3f {
  let T = frame.camPos.w + f32(i) * 11.3; let shot = floor(T / 7.0); let t = fract(T / 7.0); let h = showHash(shot, f32(i)); let p = (u - 0.5) * vec2f(1.78, 1.0); let kind = (i + u32(shot / 9.0)) % 3u;
  if (kind == 0u) {
    let pan = (h - 0.5) * 2.4 + (t - 0.5) * (h - 0.4) * 1.6; let near = 1.0 + 0.7 * showHash(shot, 3.0); let q = vec2f(p.x * 1.9 / near + pan, (p.y + 0.1) * 1.9 / near);
    var c = mix(vec3f(0.055, 0.17, 0.04), vec3f(0.075, 0.22, 0.055), step(0.5, fract(q.x * 1.4 + q.y * 0.35)));
    c = mix(c, vec3f(0.62), max(smoothstep(0.022, 0.012, abs(q.x + 0.3 * q.y)), smoothstep(0.022, 0.012, abs(length(vec2f(q.x, q.y * 1.7)) - 0.42))) * 0.75);
    for (var j = 0; j < 8; j++) { let k = f32(j); let way = vec2f(sin(T * (0.5 + 0.09 * k) + k * 2.1), 0.5 * cos(T * 0.6 + k * 1.7)) * 0.16; let at = vec2f(pan * 0.7 + (showHash(k, shot) - 0.5) * 2.2, (showHash(shot, k + 9.0) - 0.5) * 1.0) + way; let e = (q - at) / vec2f(0.03, 0.075); c = mix(c, select(vec3f(0.72, 0.70, 0.66), vec3f(0.05, 0.08, 0.20), (j & 1) == 0), smoothstep(1.25, 0.8, length(e))); }
    let crowd = 0.05 + 0.13 * showHash(floor(u.x * 90.0 + pan * 20.0), floor(u.y * 50.0) + floor(T * 2.0) * 0.01); c = mix(c, vec3f(crowd, crowd * 0.95, crowd * 1.05), step(0.36, p.y));
    if (u.x > 0.05 && u.x < 0.27 && u.y > 0.86 && u.y < 0.94) { c = select(vec3f(0.04, 0.05, 0.09), vec3f(0.55), u.x > 0.13 && u.x < 0.19); } return c;
  }
  if (kind == 1u) {
    let warm = showHash(shot, 5.0); var c = mix(mix(vec3f(0.55, 0.34, 0.18), vec3f(0.42, 0.55, 0.66), warm), mix(vec3f(0.12, 0.13, 0.26), vec3f(0.10, 0.24, 0.46), warm), clamp(u.y * 1.2 - 0.1, 0.0, 1.0));
    for (var j = 0; j < 3; j++) { let k = f32(j); let x = p.x * (1.0 + k * 0.6) + t * 0.10 * (k + 1.0) + h * 9.0 + k * 4.0; let rise = 0.60 - 0.17 * k + 0.09 * sin(x * 2.1) + 0.045 * sin(x * 5.3 + 1.0) + 0.018 * sin(x * 13.0); c = mix(c, mix(vec3f(0.20, 0.22, 0.27), vec3f(0.035, 0.055, 0.045), k * 0.5) * (0.6 + 0.6 * warm), smoothstep(0.012, 0.0, u.y - rise)); }
    return c;
  }
  var c = mix(vec3f(0.03, 0.07, 0.17), vec3f(0.09, 0.18, 0.32), (0.5 + 0.5 * sin(p.x * 5.0 + T * 0.35)) * u.y); let lean = 0.012 * sin(T * 1.9);
  for (var j = 0; j < 2; j++) { let x = p.x - (f32(j) - 0.5) * 0.86 - lean * (f32(j) * 2.0 - 1.0); let body = max(smoothstep(1.03, 0.97, length(vec2f(x / 0.11, (p.y - 0.12) / 0.15))), smoothstep(1.03, 0.97, length(vec2f(x / 0.25, (p.y + 0.34) / 0.30)))); c = mix(c, vec3f(0.17, 0.15, 0.15) * (1.0 + 0.5 * f32(j)), body); }
  c = mix(c, vec3f(0.24, 0.16, 0.10), step(u.y, 0.24)); if (u.y < 0.13) { c = mix(vec3f(0.42, 0.42, 0.45), vec3f(0.07, 0.08, 0.13), step(0.35, showHash(floor(u.x * 26.0 + T * 1.6), 7.0)) * step(abs(u.y - 0.065), 0.025)); } return c;
}
/** Screens go on moving in front of the still picture of their room. q = place in the room (metres from its left wall, above its floor, behind the glass), was = what the picture shows there. */
fn roomShow(layer: u32, q: vec3f, was: vec3f, lamp: vec3f) -> vec3f {
  let own = ROOM_SHOWS[layer]; if (own.y == 0u) { return was; } let wide = ROOM_SIZES[layer].x; let x = fract(q.x / wide) * wide;
  for (var i = own.x; i < own.x + own.y; i++) { let a = ROOM_SHOW[i]; let u = vec2f(x - a.x, (q.y - a.y) / 0.5625) / a.w + 0.5; if (abs(q.z - a.z) < 0.25 && all(u > vec2f(0.004)) && all(u < vec2f(0.996))) { return showing(u, i) * lamp * 1.5; } }
  return was;
}
/** A hall goes on to the left and right: brings a place in the picture back into the copy that the eye looks at straight. n = nearness; a copy is n wide there. */
fn roomCopy(x: f32, n: f32, open: bool) -> f32 { return select(0.0, floor((x - 0.5) / n + 0.5) * n, open); }
/** fp = size of a pixel on the glass. What lies deep in the room is small in the picture, a floor seen at a flat angle is not: the pixel above tells how much of the picture one pixel covers. */
fn roomFar(layer: u32, p: vec3f, d: vec3f, R: vec3f, fp: f32) -> vec4f {
#ifdef PLAIN
  return vec4f(0.30, 0.25, 0.19, 0.35);
#else
  let open = ROOM_OPEN[layer] > 0u; let way = select(d, vec3f(0.0, d.yz), open); let box = vec3f(R.x, max(R.y, ROOM_TOP[layer]), R.z); gExit = roomExit(p, way, box); var at = p + d * gExit;
  let above = p + vec3f(0.0, fp, 0.0); let next = roomAt(above + d * roomExit(above, way, box), R).xy - roomAt(at, R).xy; if (open) { at.x = fract(at.x / R.x) * R.x; }
  let e = roomAt(at, R); let size = vec2f(textureDimensions(interiors)); let lod = max(log2(max(clamp(length(next * vec2f(2.0, 1.0)), fp / R.y * e.z, fp / R.y) * size.y, 0.25)), 0.0);
  return textureSampleLevel(interiors, interiorsSampler, vec2f(e.x, abs(1.0 - e.y)), layer, lod); // what is too high for the picture goes on as in a mirror
#endif
}
#ifdef ROOMS
/** Nearness in picture A and B, thickness in A and B. low = the least nearness that the pictures of this room hold. */
fn nearAt(s: u32, q: vec2f, low: f32) -> vec4f { let n = vec2f(1536.0, 768.0); let t = textureLoad(depthAB, vec2i(clamp(vec2f(q.x, abs(1.0 - q.y)) * n, vec2f(0.0), n - 1.0)), s, 0); return vec4f(t.xz * (1.0 - low) + low, 0.03 + 1.5 * t.yw * t.yw); }
/** From how far in front of the glass the pictures of this room were taken (roomEye), set by roomSeen before it searches them. */
var<private> gTaken: f32 = EYE_Z;
/** Metres between two nearnesses. */
fn gapOf(a: f32, b: f32) -> f32 { return gTaken * (1.0 / a - 1.0 / b); }
/** A place on the ray, in the pictures; view = which copy of a hall one looks at it from. */
fn roomOn(P0: vec3f, D: vec3f, k: f32, view: f32) -> vec3f { let z = P0.z + D.z * k; return vec3f(P0.x + D.x * k - view * z, P0.y + D.y * k, z); }
/** The rim of an opening that the ray left sideways between a (still in front) and b (behind), in picture w (0 A, 1 B); w of the result is -1 where nothing stands out by a metre. */
fn roomRim(s: u32, P0: vec3f, D: vec3f, a0: f32, b0: f32, view: f32, w: u32, low: f32) -> vec4f {
  var a = a0; var b = b0; for (var j = 0; j < 6; j++) { let m = 0.5 * (a + b); let q = roomOn(P0, D, m, view); let t = nearAt(s, q.xy, low); if (q.z - t[w] > 0.0016) { a = m; } else { b = m; } }
  let q = roomOn(P0, D, b, view); let t = nearAt(s, q.xy, low); let past = nearAt(s, roomOn(P0, D, a, view).xy, low); return vec4f(q, select(f32(w), -1.0, gapOf(past[w], t[w]) < 1.0));
}
/** x, y in the picture, nearness; w = which picture: 0 A, 1 B, 2 C. top = height of the room, open = it goes on to the left and right. */
fn roomHit(s: u32, o: vec3f, d: vec3f, R: vec3f, top: f32, open: bool) -> vec4f {
  let low = min(0.25, gTaken / (gTaken + R.z)); let P0 = roomAt(o, R); let P1 = roomAt(o + d * roomExit(o, select(d, vec3f(0.0, d.yz), open), vec3f(R.x, top, R.z)), R); let D = P1 - P0; let eps = 0.0016; // half a level of the depth pictures
  // steps of three to four pixels of the picture, eight to a stretch; a look at the nearest thing around skips most of them
  let px = length(D.xy * vec2f(1536.0, 768.0)); let n = clamp(ceil(px / 28.0), 2.0, 18.0); let unit = 0.125 / n; let last = i32(n) * 8; let lv = u32(clamp(ceil(log2(max(px, 1.0) / n / 16.0)), 0.0, 4.0));
  let shift = fract(52.9829189 * fract(dot(vec2f(gPixel) + 5.588238 * f32(frame.count.x & 63u), vec2f(0.06711056, 0.00583715)))); var was = 0.0; var c = 0;
  var rim = vec4f(0.0); var rimAt = -9; // where the ray last went by behind a thin thing: between which two places, view, picture
  var before = vec2f(0.0); var beforeCopy = 0.0; var fresh = true; // how far in front of A and B the last step was, in which copy; fresh = there was none
  while (c <= last) {
    if ((c & 3) == 0 && c < last) { // is anything near enough in the next eight steps, or in the next four?
      var jump = 0;
      for (var len = select(4, 8, (c & 7) == 0); len >= 4; len -= 4) {
        let l = select(lv, max(lv, 1u) - 1u, len == 4); let m = P0 + D * ((f32(c) + 0.5 * f32(len)) * unit); let nm = vec2f(f32(192u >> l), f32(96u >> l)); let copy = roomCopy(m.x, m.z, open);
        if (open) { let half_ = 0.5 * f32(len) * unit * D; if (abs(roomCopy(m.x - half_.x, m.z - half_.z, true) / (m.z - half_.z) - roomCopy(m.x + half_.x, m.z + half_.z, true) / (m.z + half_.z)) > 0.5) { continue; } } // from one copy into the next: step by step
        let most = textureLoad(depthMax, vec2i(clamp(vec2f(m.x - copy, abs(1.0 - m.y)) * nm, vec2f(0.0), nm - 1.0)), s, l).r * (1.0 - low) + low; if (P0.z + D.z * (f32(c + len) * unit) > most + eps) { jump = len; break; }
      }
      if (jump > 0) { c += jump; was = f32(c) * unit; fresh = true; continue; }
    }
    let k = min((f32(c) + shift) * unit, 1.0); let z = P0.z + D.z * k; let copy = select(0.0, floor((P0.x + D.x * k - 0.5) / z + 0.5), open); var now = vec2f(0.0); var behind = false;
    for (var v = 0; v < 3; v++) { // the copy straight ahead; behind something in it also those on both sides: the same place seen from the left and from the right
      if (v > 0 && !behind) { break; } let side = select(f32(v), -1.0, v == 2); let view = copy + side; let p = roomOn(P0, D, k, view); if (v > 0 && (p.x <= 0.0 || p.x >= 1.0)) { continue; }
      let e = nearAt(s, p.xy, low); let deep = vec2f(gapOf(z, e.x), gapOf(z, e.y)); if (v == 0) { now = z - e.xy; behind = open && deep.x > 0.015; } if (max(deep.x, deep.y) <= 0.015) { continue; }
      var ahead = before; if (fresh || v > 0 || beforeCopy != copy) { let q = roomOn(P0, D, was, view); ahead = q.z - nearAt(s, q.xy, low).xy; if (q.x < 0.0 || q.x > 1.0) { ahead = vec2f(-1.0); } if (fresh && v == 0) { ahead = max(ahead, vec2f(0.0)); } }
      let check = (deep > vec2f(0.015)) & ((ahead > vec2f(-eps)) | (deep < e.zw + 0.02)); // it was in front of the surface one step ago, or it is inside the thing now
      for (var w = select(1u, 0u, check.x); w < 2u; w++) {
        if (w == 1u && !check.y) { break; }
        let fa0 = ahead[w]; var a = was; var b = k; var fa = fa0; var fb = e[w] - z; var at = vec3f(z, e[w], e[w + 2u]); // where they met: between a (in front) and b (behind); at = nearness of the ray, of the surface, thickness
        if (fa > -eps) {
          for (var j = 0; j < 4; j++) {
            let m = a + (b - a) * select(clamp(max(fa, 0.0) / max(fa + fb, 1e-6), 0.03, 0.97), 0.5, (j & 1) == 1); let r = roomOn(P0, D, m, view); let t = nearAt(s, r.xy, low); let f = r.z - t[w];
            if (f > eps) { a = m; fa = f; } else { b = m; fb = -f; at = vec3f(r.z, t[w], t[w + 2u]); if (f > -eps) { break; } }
          }
        } else { a = b; }
        let under = gapOf(at.x, at.y); let met = fa0 > -eps; if (under > at.z + min(gapOf(at.x, P0.z + D.z * a), 0.3) + 0.02) { if (open && met) { rim = vec4f(a, b, view, f32(w)); rimAt = c; } continue; } // it went by behind the thing
        var r = roomOn(P0, D, b, view);
        if (open && under > 0.05) { // deep inside: where another copy looks through this place nothing stands, and the one that sees it best gives the colour
          let slack = 0.04 + 0.007 / (at.x * at.x); var best = under; var free = false;
          for (var u = -1.0; u < 2.0; u += 1.0) { if (u == side) { continue; } let q = roomOn(P0, D, b, copy + u); if (q.x <= 0.0 || q.x >= 1.0) { continue; } let f = gapOf(at.x, nearAt(s, q.xy, low)[w]); if (f < -slack) { free = true; break; } if (abs(f) < best) { best = abs(f); r.x = q.x; } }
          if (free) { continue; }
          if (best > slack && (met || c - rimAt <= 2)) { // the side of an opening that no picture shows: it goes on in the colour of the frame, not in that of the wall beside it
            if (met) { rim = vec4f(a, b, view, f32(w)); } let e = roomRim(s, P0, D, rim.x, rim.y, rim.z, u32(rim.w), low); if (e.w >= 0.0) { return e; }
          }
        }
        return vec4f(r, f32(w));
      }
    }
    was = k; before = now; beforeCopy = copy; fresh = false; c++;
  }
  // the wall itself: from the picture that shows it
  let end = vec3f(P1.x - roomCopy(P1.x, P1.z, open), P1.yz); let close = 0.06 + 0.02 / (end.z * end.z);
  for (var q = 0; q < select(1, 3, open); q++) { let x = end.x + select(f32(q), -1.0, q == 2) * end.z; if (q > 0 && (x <= 0.0 || x >= 1.0)) { continue; } let e = nearAt(s, vec2f(x, end.y), low); if (abs(gapOf(end.z, e.x)) < close) { return vec4f(x, end.yz, 0.0); } if (abs(gapOf(end.z, e.y)) < close) { return vec4f(x, end.yz, 1.0); } }
  return vec4f(end, 2.0);
}
/** The same search in a room that ends at its walls. A look at a picture takes the chip long, four at once hardly longer: so it asks for two stretches together, and for four steps. */
fn shopHit(s: u32, o: vec3f, d: vec3f, R: vec3f, top: f32) -> vec4f {
  let low = min(0.25, EYE_Z / (EYE_Z + R.z)); let P0 = roomAt(o, R); let P1 = roomAt(o + d * roomExit(o, d, vec3f(R.x, top, R.z)), R); let D = P1 - P0; let eps = 0.0016;
  let px = length(D.xy * vec2f(1536.0, 768.0)); let n = clamp(ceil(px / 28.0), 2.0, 18.0); let unit = 0.125 / n; let last = i32(n) * 8; let lv = u32(clamp(ceil(log2(max(px, 1.0) / n / 16.0)), 0.0, 4.0));
  let shift = fract(52.9829189 * fract(dot(vec2f(gPixel) + 5.588238 * f32(frame.count.x & 63u), vec2f(0.06711056, 0.00583715)))); var was = 0.0; var c = 0;
  var before = vec2f(0.0); var fresh = true; var single = 0; // steps before this one are taken singly: something is met there
  while (c <= last) {
    if ((c & 3) == 0 && c < last && c >= single) {
      let f = f32(c); let part = shopClear(s, P0, D, f, 4.0, unit, max(lv, 1u) - 1u, low); var jump = select(0, 4, part);
      if ((c & 7) == 0) { let one = shopClear(s, P0, D, f, 8.0, unit, lv, low); let two = shopClear(s, P0, D, f + 8.0, 8.0, unit, lv, low); if (one) { jump = select(8, min(16, last - c), two); } }
      if (jump > 0) { c += jump; was = f32(c) * unit; fresh = true; continue; }
      // four steps: does one of them pass into something, or stand in it?
      let k = min((f + shift + vec4f(0.0, 1.0, 2.0, 3.0)) * unit, vec4f(1.0)); let z = P0.z + D.z * k; let X = P0.x + D.x * k; let Y = P0.y + D.y * k;
      let e0 = nearAt(s, vec2f(X.x, Y.x), low); let e1 = nearAt(s, vec2f(X.y, Y.y), low); let e2 = nearAt(s, vec2f(X.z, Y.z), low); let e3 = nearAt(s, vec2f(X.w, Y.w), low);
      let a = vec4f(e0.x, e1.x, e2.x, e3.x); let b = vec4f(e0.y, e1.y, e2.y, e3.y); let na = z - a; let nb = z - b; let r = 1.0 / z; let da = EYE_Z * (r - 1.0 / a); let db = EYE_Z * (r - 1.0 / b);
      let first = select(before, vec2f(0.0), fresh); let pa = vec4f(first.x, na.xyz); let pb = vec4f(first.y, nb.xyz);
      let hit = ((da > vec4f(0.015)) & ((pa > vec4f(-eps)) | (da < vec4f(e0.z, e1.z, e2.z, e3.z) + 0.02))) | ((db > vec4f(0.015)) & ((pb > vec4f(-eps)) | (db < vec4f(e0.w, e1.w, e2.w, e3.w) + 0.02)));
      if (!any(hit)) { was = k.w; before = vec2f(na.w, nb.w); fresh = false; c += 4; continue; }
      single = c + 4; let skip = select(select(select(3, 2, hit.z), 1, hit.y), 0, hit.x); // up to the first of them nothing happens
      if (skip > 0) { let i = skip - 1; was = k[i]; before = vec2f(na[i], nb[i]); fresh = false; c += skip; }
    }
    let k = min((f32(c) + shift) * unit, 1.0); let p = P0 + D * k; let e = nearAt(s, p.xy, low); let deep = vec2f(gapOf(p.z, e.x), gapOf(p.z, e.y)); let now = p.z - e.xy;
    if (max(deep.x, deep.y) > 0.015) {
      var ahead = before; if (fresh) { let q = P0 + D * was; ahead = max(q.z - nearAt(s, q.xy, low).xy, vec2f(0.0)); if (q.x < 0.0 || q.x > 1.0) { ahead = vec2f(0.0); } }
      let check = (deep > vec2f(0.015)) & ((ahead > vec2f(-eps)) | (deep < e.zw + 0.02)); // it was in front of the surface one step ago, or it is inside the thing now
      for (var w = select(1u, 0u, check.x); w < 2u; w++) {
        if (w == 1u && !check.y) { break; }
        var a = was; var b = k; var fa = ahead[w]; var fb = e[w] - p.z; var at = vec3f(p.z, e[w], e[w + 2u]); // where they met: between a (in front) and b (behind); at = nearness of the ray, of the surface, thickness
        if (fa > -eps) {
          for (var j = 0; j < 4; j++) {
            let m = a + (b - a) * select(clamp(max(fa, 0.0) / max(fa + fb, 1e-6), 0.03, 0.97), 0.5, (j & 1) == 1); let r = P0 + D * m; let t = nearAt(s, r.xy, low); let f = r.z - t[w];
            if (f > eps) { a = m; fa = f; } else { b = m; fb = -f; at = vec3f(r.z, t[w], t[w + 2u]); if (f > -eps) { break; } }
          }
        } else { a = b; }
        if (gapOf(at.x, at.y) > at.z + min(gapOf(at.x, P0.z + D.z * a), 0.3) + 0.02) { continue; } // it went by behind the thing
        return vec4f(P0 + D * b, f32(w));
      }
    }
    was = k; before = now; fresh = false; c++;
  }
  // the wall itself: from the picture that shows it
  let close = 0.06 + 0.02 / (P1.z * P1.z); let e = nearAt(s, P1.xy, low); return vec4f(P1, select(select(2.0, 1.0, abs(gapOf(P1.z, e.y)) < close), 0.0, abs(gapOf(P1.z, e.x)) < close));
}
/** Nothing in the next `len` steps comes near the ray. */
fn shopClear(s: u32, P0: vec3f, D: vec3f, c: f32, len: f32, unit: f32, l: u32, low: f32) -> bool {
  let m = P0.xy + D.xy * ((c + 0.5 * len) * unit); let nm = vec2f(f32(192u >> l), f32(96u >> l)); let most = textureLoad(depthMax, vec2i(clamp(vec2f(m.x, abs(1.0 - m.y)) * nm, vec2f(0.0), nm - 1.0)), s, l).r * (1.0 - low) + low;
  return P0.z + D.z * ((c + len) * unit) > most + 0.0016;
}
/** Metres from o along d to a point of the picture. */
fn roomWay(o: vec3f, d: vec3f, h: vec4f, R: vec3f, open: bool) -> f32 { return select((gTaken * (1.0 / h.z - 1.0) - o.z) / max(d.z, 1e-3), ((h.x - 0.5) * R.x / h.z + R.x * 0.5 - o.x) / d.x, abs(d.x) > d.z && !open); }
/** fine = place of the finer picture + 1, 0 = there is none. */
fn roomNear(s: u32, fine: u32, h: vec4f, R: vec3f, fp: f32) -> vec4f {
  let uv = vec2f(h.x, abs(1.0 - h.y)); let lod = log2(max(fp * 768.0 / R.y * h.z, 0.05)); if (h.w < 0.5) { let c = textureSampleLevel(roomA, roomASampler, uv, s, max(lod, 0.0)); if (fine == 0u) { return c; } return vec4f(textureSampleLevel(roomFine, roomFineSampler, uv, fine - 1u, max(lod + 1.0, 0.0)).rgb, c.a); }
  return textureSampleLevel(roomBC, roomBCSampler, uv, 2u * s + select(0u, 1u, h.w > 1.5), max(lod - 1.0, 0.0));
}
#endif
/** Metres along the front, from where the ray comes in to the left and right end of the mesh that shows an open hall; set in lobby.wgsl. */
var<private> gEnds: vec2f = vec2f(-1e9, 1e9);
/** What a ray sees of a room, and of the people in it while its pictures with depth stand ready. slot = their place + 1 and, from bit 4 on, that of the finer picture + 1, fade = how far they have come in;
 *  p, d = where it enters and its direction, z into the room; back, into = the same z before the room was fitted to its front. door: somebody is on their way through its door.
 *  solid = how far the room itself has come in, which stands in the picture of light and distance (solids.wgsl): then nothing needs to be searched here. */
fn roomSeen(layer: u32, slot: u32, fade: f32, p: vec3f, d: vec3f, R: vec3f, back: f32, into: f32, lamp: vec3f, day: vec3f, fp: f32, door: bool, solid: f32) -> vec3f {
  var near = vec3f(0.0); var part = 0.0;
#ifdef ROOMS
  let all = textureLoad(guestTex, gPixel, 0); // negative light: a thing of a room, else somebody in it
  if (solid > 0.99 && all.a > 0.0) { gFar = 1e9; gSeen = all.a;
#ifdef FRONTS
    if (door && all.r >= 0.0) { follow(); }
#endif
    return abs(all.rgb);
  }
  // a ray that leaves the mesh of a hall behind its last copy looks far along the front: the picture for the distance does there, a search would take a hundred steps
  let gone = d.x * roomExit(p, vec3f(0.0, d.yz), vec3f(R.x, max(R.y, ROOM_TOP[layer]), R.z)); let past = select(0.0, smoothstep(0.3, 0.99, solid), ROOM_OPEN[layer] > 0u && (gone < gEnds.x || gone > gEnds.y));
  if (slot > 0u && fade > 0.0 && past < 1.0 && (R.x < 13.3 || ROOM_OPEN[layer] > 0u)) { // halls in their true size are a mesh, or a picture
    gTaken = roomEye(R.x); let s = (slot & 15u) - 1u; let open = ROOM_OPEN[layer] > 0u; var h: vec4f; if (open) { h = roomHit(s, p, d, R, max(R.y, ROOM_TOP[layer]), true); } else { h = shopHit(s, p, d, R, max(R.y, ROOM_TOP[layer])); } near = roomLight(roomNear(s, slot >> 4u, h, R, fp), lamp, day); near = roomShow(layer, vec3f((h.x - 0.5) * R.x / h.z + R.x * 0.5, (h.y * R.y - EYE_Y) / h.z + EYE_Y, gTaken * (1.0 / h.z - 1.0)), near, lamp);
    let g = select(all, vec4f(0.0), all.r < 0.0); // somebody in front of what stands there, or the shade at their feet
    let far = (gOut + back) / max(into, 1e-3) + roomWay(p, d, h, R, open); gSeen = far;
    if (door || g.a != 0.0) {
      gFar = far + 0.04;
      if (g.a > 0.0) { if (g.a < gFar) { near = abs(g.rgb); gSeen = g.a;
#ifdef FRONTS
        if (door) { follow(); }
#endif
      } } else if (g.a < 0.0) { near *= 1.0 - g.r * (1.0 - smoothstep(0.15, 0.4, abs(far + g.a))); }
    }
    part = select(fade, 1.0, fade > 0.99) * (1.0 - past);
  }
#endif
  if (part < 1.0) {
    var far = roomLight(roomFar(layer, p, d, R, fp), lamp, day); if (part < 0.5) { seenAt(back, into, gExit); }
#if defined(ROOMS) && defined(FRONTS)
    if (door) { let g = select(all, vec4f(0.0), all.r < 0.0); gFar = (gOut + back + 2.6) / max(into, 1e-3); if (g.a > 0.0 && g.a < gFar) { far = abs(g.rgb); follow(); } }
#endif
    near = mix(far, near, part);
  }
#ifdef ROOMS
  if (solid > 0.0 && all.r < 0.0) { near = mix(near, abs(all.rgb), solid); if (solid > 0.5) { gSeen = all.a; } }
#endif
  return near;
}
