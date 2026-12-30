// Everything underfoot. Roads know where their lanes, wheel tracks and streetcar rails are from a small grid of centreline
// segments, and a map tells how far it is to the kerb and to the nearest wall. So wear, gutters, paving bands, dirt, puddles and
// snow lie where they belong instead of being random noise.
struct Seg { a: vec2f, b: vec2f, t0: f32, half_: f32, info: u32, len: f32 }
var<storage, read> segs: array<Seg>;
var<storage, read> segCells: array<vec2u>;
var<storage, read> segIdx: array<u32>;
const K_ROAD: u32 = 0u; const K_WALK: u32 = 1u; const K_PLAZA: u32 = 2u; const K_GRASS: u32 = 3u; const K_LOT: u32 = 4u; const K_BOARD: u32 = 5u;
const K_KERB: u32 = 6u; const K_DECK: u32 = 7u; const K_BALLAST: u32 = 8u; const K_POOL: u32 = 9u; const K_QUAY: u32 = 10u; const K_OUTER: u32 = 11u; const K_SIDE: u32 = 12u; const K_TRACK: u32 = 13u; const K_RETAIN: u32 = 14u; const K_SAND: u32 = 15u;
const K_FLANK: u32 = 16u; const K_GIRT: u32 = 17u; const K_INNER: u32 = 18u; const K_COPING: u32 = 19u; const K_UNDER: u32 = 20u;
#include "world"
#include "part"
#include "concrete"

// ---- relief ---------------------------------------------------------------------------------------------------------
// Surface normals here are in a space with x = east and y = NORTH (-Z), as photographed normal maps have it. lean() brings a slope
// given in world x, z there; turn() rotates by an angle given as (cos, sin).
fn lean(n: vec2f) -> vec2f { return vec2f(n.x, -n.y); }
fn turn(v: vec2f, c: vec2f) -> vec2f { return vec2f(c.x * v.x + c.y * v.y, c.x * v.y - c.y * v.x); }
/** Direction to the eye, and how the pattern under the pixel is turned: set before dig() is used. */
var<private> gEye: vec3f = vec3f(0.0, 1.0, 0.0);
var<private> gTurn: vec2f = vec2f(1.0, 0.0);
/** Real depth from photographed heights: where the line of sight meets the relief (xy), and how much sun gets down there (z). */
fn dig(layer: u32, p: vec2f, deep: f32, fp: f32) -> vec3f {
  let k = smoothstep(0.013, 0.005, fp); if (k <= 0.0) { return vec3f(p, 1.0); }
  let s = 1.0 / frame.texInfo[layer].w; let lod = max(log2(fp * s * 1024.0), 0.0); let v = turn(gEye.xz, gTurn) / max(gEye.y, 0.22) * deep * k;
  var t = 0.0; var gap = 1.0 - textureSampleLevel(pbrA, pbrASampler, p * s, layer, lod).a;
  for (var i = 1; i <= 8; i++) {
    let u = f32(i) * 0.125; let g = 1.0 - textureSampleLevel(pbrA, pbrASampler, (p - v * u) * s, layer, lod).a - u;
    if (g <= 0.0) { t = mix(t, u, gap / max(gap - g, 1e-4)); break; }
    gap = g; t = u;
  }
  let q = p - v * t; let L = frame.keyDir.xyz; var sun = 1.0;
  if (L.y > 0.03) { let l = turn(L.xz, gTurn) / max(L.y, 0.2) * deep * k; for (var i = 1; i <= 4; i++) { let u = t * f32(i) * 0.25; let d = 1.0 - textureSampleLevel(pbrA, pbrASampler, (q + l * u) * s, layer, lod).a; sun = min(sun, 1.0 - sat((t - u - d) * 5.0)); } }
  return vec3f(q, mix(1.0, sun, k));
}
struct Pave { id: u32, q: vec2f, joint: f32, n: vec2f, edge: f32 }
/** Slabs of `size` metres in rows shifted by `bond`, with joints `gap` wide and edges rounded over `worn` metres. */
fn pave(p: vec2f, size: vec2f, bond: f32, gap: f32, worn: f32, fp: f32) -> Pave {
  let row = floor(p.y / size.y); let x = p.x / size.x + bond * row; let col = floor(x); let q = vec2f((x - col) * size.x, p.y - row * size.y); let r = size - q;
  let joint = max(boxcov(q.x, 0.0, gap, fp, size.x), boxcov(q.y, 0.0, gap, fp, size.y)); let k = smoothstep(worn, worn * 0.25, fp) * (1.0 - joint);
  let n = (smoothstep(vec2f(worn), vec2f(0.0), r) - smoothstep(vec2f(worn), vec2f(0.0), q - gap)) * k;
  return Pave(hashU2(u32(i32(col) + 40000), u32(i32(row) + 40000)), q, joint, n, min(min(q.x - gap, r.x), min(q.y - gap, r.y)));
}
/** No slab lies quite level: a slope of its own for each one. */
fn tiltOf(id: u32, k: f32) -> vec2f { return (vec2f(hash1(id, 31u), hash1(id, 32u)) - 0.5) * k; }

/** s, t = metres from the middle and along; rail = metres from the nearest rail of all tracks (negative between the two rails); other = how far into the crossing road (1 = its kerb, at most 1.3). */
struct RoadAt { s: f32, half_: f32, t: f32, end: f32, info: u32, seg: u32, inter: f32, tramS: f32, tramT: f32, rail: f32, dir: vec2f, other: f32 }

fn roadAt(place: vec2f) -> RoadAt {
  let p = place - PART_AT;
  var r = RoadAt(0.0, 1e3, 0.0, 1e3, 0u, 0xffffffffu, 0.0, 1e3, 0.0, 1e3, vec2f(1.0, 0.0), 1.3);
  let at = partCell(p); if (at < 0) { return r; }
  let cell = segCells[at]; var best = 1.3; var second = 1.3;
  for (var i = 0u; i < cell.y; i++) {
    let si = segIdx[cell.x + i]; let g = segs[si]; let ab = g.b - g.a; let L = max(length(ab), 1e-3); let d = ab / L; let ap = p - g.a; let t = dot(ap, d); let s = dot(ap, vec2f(-d.y, d.x));
    if ((g.info & 1u) == 1u) { if (t > -0.08 && t < L + 0.08) { let q = abs(s) - 0.7475; if (abs(q) < abs(r.rail)) { r.rail = q; } if (abs(s) < abs(r.tramS)) { r.tramS = s; r.tramT = g.t0 + t; } } continue; }
    if (t < -0.3 || t > L + 0.3) { continue; }
    let q = abs(s) / g.half_;
    // the next piece of the same road, or its continuation, is no crossing
    let id = g.info >> 16u; let cross_ = id != r.seg && abs(dot(d, r.dir)) < 0.97;
    if (q < best) { if (cross_ && best < 1.3) { second = min(second, best); } best = q; r.s = s; r.half_ = g.half_; r.t = g.t0 + t; r.end = min(r.t, g.len - r.t); r.info = g.info; r.seg = id; r.dir = d; } else if (cross_ && q < second) { second = q; }
  }
  r.other = second; r.inter = smoothstep(1.05, 0.85, second); return r;
}
/** How the concrete of a walk lies. q: metres along its street and from its kerb, for the joints; u, v: which way these two run; wide: more than one row of slabs; on: a street was found, else all this goes by the lines of the map. */
struct Lay { q: vec2f, u: vec2f, v: vec2f, wide: bool, on: bool }
/** The street beside a walk. `by` is a place on that street, straight across the kerb, because the lists of centrelines reach hardly farther than that. The street counts that runs along the kerb: one that only ends here would lay its slabs askew. Looked for a little farther than the paving goes (7.6 m), else another street would win along its edge. Behind a bend the last piece goes on straight. */
fn besides(place: vec2f, by: vec2f) -> Lay {
  let p = place - PART_AT; var lay = Lay(place, vec2f(1.0, 0.0), vec2f(0.0, 1.0), true, false); let at = partCell(by - PART_AT); if (at < 0) { return lay; }
  let cell = segCells[at]; let n = normalize(place - by); var best = 1e9; var along = 0.0; var off = 0.0; var id = 0u;
  for (var i = 0u; i < cell.y; i++) {
    let g = segs[segIdx[cell.x + i]]; if ((g.info & 1u) == 1u) { continue; } let ab = g.b - g.a; let L = max(length(ab), 1e-3); let d = ab / L; let ap = p - g.a; let t = dot(ap, d); let s = dot(ap, vec2f(-d.y, d.x));
    let o = abs(s) - g.half_; let q = max(o, 0.0) + 2.0 * max(max(-t, t - L), 0.0) + 200.0 * max(abs(dot(d, n)) - 0.12, 0.0); if (o < 9.2 && q < best) { best = q; along = g.t0 + t; off = o; id = g.info >> 16u; lay.u = d; lay.v = vec2f(-d.y, d.x) * select(-1.0, 1.0, s > 0.0); lay.on = true; }
  }
  if (!lay.on || off >= 7.6) { return Lay(place, vec2f(1.0, 0.0), vec2f(0.0, 1.0), true, false); }
  // Where shops or houses stand close by, squares cover all of the pavement. Elsewhere it is a narrow walk of one row, whose joints only cross it. One answer for every row, so that none changes in its middle.
  let mid = (floor(along / 1.52) + 0.5) * 1.52 - along; lay.wide = edgeAt(place + lay.u * mid + lay.v * (2.5 - off)).y < 7.0;
  lay.q = vec2f(along + f32(id % 97u) * 47.12, select(max(off, 5.32), off, lay.wide)); return lay;
}
/** A place on the expressway or a ramp: the road there, metres to the nearest joint of the deck (it lies above a bent; negative to the west of it), the number of that bent, how many years the salt has worked here (0 to 1). */
struct Deck { r: RoadAt, j: f32, bent: u32, old: f32 }
var<private> gDeck: Deck;
/** `y` = height of the road, which tells roads apart that run above each other. The lists are made in src/world/viaduct-lines.ts. Beyond the strip they cover there are none; there the road goes on as x does. */
fn deckAt(place: vec2f, y: f32) -> Deck {
  let p = place - PART_AT;
  var D = Deck(RoadAt(p.y, 1e3, p.x, 60.0, 0u, 0u, 0.0, 1e3, 0.0, 1e3, vec2f(1.0, 0.0), 1.3), 1e3, 0u, yearsAt(place.x));
  let at = vec2i(floor((p - DECK_AT) / DECK_CELL)); if (at.x < 0 || at.y < 0 || at.x >= DECK_W || at.y >= DECK_H) { return D; }
  let cell = segCells[arrayLength(&segCells) - u32(DECK_W * DECK_H) + u32(at.y * DECK_W + at.x)]; var best = 5.0;
  for (var i = 0u; i < cell.y; i++) {
    let g = segs[segIdx[cell.x + i]]; if (abs(f32((g.info >> 9u) & 127u) * DECK_STEP - DECK_LOW - y) > 1.4) { continue; }
    let ab = g.b - g.a; let L = max(length(ab), 1e-3); let d = ab / L; let ap = p - g.a; let t = dot(ap, d); let s = dot(ap, vec2f(-d.y, d.x));
    if ((g.info & 1u) == 1u) { if (t > 0.0 && t < L && abs(s) < abs(D.j)) { D.j = s; D.bent = g.info >> 16u; } continue; }
    let past = max(max(-t, t - L), 0.0); if (past > 0.4 + 0.22 * abs(s)) { continue; } // (on the outer side of a bend two stretches gape)
    let q = abs(s) - g.half_ + 0.5 * past; if (q < best) { best = q; D.r.s = s; D.r.half_ = g.half_; D.r.t = g.t0 + t; D.r.info = g.info & 0xffu; D.r.seg = g.info >> 16u; D.r.dir = d; }
  }
  if (DECK_JOINTS && abs(D.j) > 13.0) { let k = floor(D.r.t / 21.0 + 0.5); D.j = D.r.t - 21.0 * k; D.bent = 900u + u32(i32(k) + 64); } // (in the cut and on short ramps no bent is near)
  return D;
}
/** What crosses the deck above a bent. x = steel edges, y = the open gap between them, z = the strip that was cut out and filled again on both sides, w = how that strip looks: 0 pale concrete, 1 black asphalt. */
fn jointAt(D: Deck, p: vec2f, fp: f32) -> vec4f {
  let k = hash1(D.bent, 41u); let x = D.j; if (abs(x) > 1.1 + fp) { return vec4f(0.0); }
  if (k < 0.42 * D.old + 0.1) { // the old kind: two steel angles with a rubber between them, set in concrete that breaks out along its rim
    let rag = (vnoise(p * 3.1) - 0.5) * 0.10 * D.old + (vnoise(p * 14.0) - 0.5) * 0.04; let w = 0.30 + 0.16 * hash1(D.bent, 42u);
    return vec4f(boxcov(abs(x), 0.03, 0.085, fp, 100.0), boxcov(x, -0.03, 0.03, fp, 100.0), boxcov(abs(x) + rag, -1.0, w, fp, 100.0), 0.0);
  }
  if (k < 0.8) { let w = 0.24 + 0.2 * hash1(D.bent, 43u); return vec4f(0.0, 0.0, boxcov(x + (vnoise(p * 2.3) - 0.5) * 0.05, -w, w, fp, 100.0), 1.0); } // a plug of soft asphalt
  return vec4f(0.0, boxcov(x + (vnoise(p * 1.3) - 0.5) * 0.12, -0.012, 0.012, max(fp, 0.004), 100.0) * 0.8, 0.0, 0.0); // the slab goes on, only the asphalt has cracked
}
/** The deck on top of its asphalt: joints, cold patches, and the dirt that no rain washes past the barriers. */
fn deckWear(s0: Surf, p: vec2f, dx: vec2f, dy: vec2f, D: Deck, fp: f32) -> Surf {
  var s = s0; let r = D.r; if (r.half_ > 500.0) { return s; } let near = smoothstep(0.03, 0.006, fp); let x = D.j; let e = r.half_ - abs(r.s); let rim = e <= 2.1; let seams = abs(x) < 3.8;
  // what fell out was filled with a shovel and rolled over by whoever came next
  let c = floor(vec2f(r.t / 8.5, (r.s + 40.0) / 2.6)); let h = hashU3(u32(i32(c.x) + 8192), u32(i32(c.y)), r.seg ^ 0x5a5u); let shovel = uf(h) < select(0.13, 0.03, PARKWAY) * D.old && fp < 0.25;
  let b = floor(r.t / 38.0); let B = hashU3(u32(i32(b) + 4096), r.seg, 77u); let skid = uf(B) < select(0.42, 0.10, PARKWAY) && fp < 0.5; if (!(rim || seams || shovel || skid)) { return s; } // most of a lane is just asphalt
  var mid = 0.5; if (rim || seams || shovel) { mid = vnoise(p * 2.9); } var grain = 0.5; if (near > 0.0) { grain = mix(0.5, vnoise(p * 43.0), near); }
  if (shovel) {
    let o = vec2f(r.t, r.s + 40.0) - (c + vec2f(0.2 + 0.6 * hash1(h, 1u), 0.35 + 0.3 * hash1(h, 2u))) * vec2f(8.5, 2.6); let R = vec2f(0.3 + 0.75 * hash1(h, 3u), 0.18 + 0.34 * hash1(h, 4u)); let bend = vec2f(vnoise(p * 1.9 + 11.0), vnoise(p * 2.3 + 47.0)) - 0.5; let d = (length((o + bend * vec2f(0.9, 0.45)) / R) - 1.0) * R.y + (mid - 0.5) * 0.30 + (vnoise(p * 11.0) - 0.5) * 0.11;
    let in_ = smoothstep(0.02 + 0.7 * fp, -0.02 - 0.7 * fp, d) * smoothstep(0.25, 0.1, fp); s.albedo = mix(s.albedo, vec3f(0.036, 0.036, 0.037) * (0.7 + 0.8 * grain), in_ * 0.85); s.rough = mix(s.rough, 0.86, in_);
  }
  // the asphalt next to a joint breaks up first: a square of it is new, or it is full of cracks
  if (seams) { let k = hashU2(D.bent, u32(i32(floor((r.s + 40.0) / 3.6)))); if (hash1(k, 2u) < 0.3 * D.old) {
    let side = select(-1.0, 1.0, hash1(k, 1u) < 0.5); let q = vec2f(x * side - 0.3, (r.s + 40.0) - floor((r.s + 40.0) / 3.6) * 3.6); let d = min(min(q.x, 0.7 + 2.6 * hash1(k, 3u) - q.x), min(q.y - 0.2, 3.35 - q.y)); let in_ = smoothstep(-fp, fp, d + (vnoise(p * 6.0) - 0.5) * 0.03); let seam = in_ * (1.0 - smoothstep(0.03, 0.05 + fp, d));
    s.albedo = mix(s.albedo, vec3f(0.042, 0.042, 0.044) * (0.75 + 0.5 * grain) * (1.0 + 0.9 * hash1(k, 4u)), in_ * 0.86); s.albedo = mix(s.albedo, vec3f(0.013), seam * 0.75); s.rough = mix(s.rough, 0.55, seam);
  } }
  if (abs(x) < 1.1 + fp) {
  let J = jointAt(D, p, fp); var t = Pbr(vec3f(1.0), 0.5, vec2f(0.0), 0.9, 1.0); if (J.z > 0.0 && J.w < 0.5) { t = pbr(T_concrete, p, dx, dy, 0.0); } let steel = mix(vec3f(0.17, 0.155, 0.14), vec3f(0.12, 0.052, 0.022), smoothstep(0.35, 0.75, mid + 0.25 * grain)); let soak = smoothstep(0.55, 0.05, abs(x)) * D.old;
  s.albedo *= 1.0 - 0.22 * soak * mid; let fill = mix(vec3f(0.215, 0.205, 0.185) * t.tint * (0.62 + 0.55 * mid), vec3f(0.026, 0.026, 0.028) * (0.8 + 0.4 * grain), J.w); s.albedo = mix(s.albedo, fill, J.z); s.rough = mix(s.rough, mix(t.rough, 0.5, J.w), J.z); s.n = normalize(mix(s.n, vec3f(t.n * (1.0 - J.w), 1.0), J.z));
  s.albedo = mix(s.albedo, steel, J.x); s.metal = mix(s.metal, 0.5, J.x); s.rough = mix(s.rough, 0.5, J.x); s.albedo = mix(s.albedo, vec3f(0.010), J.y); s.metal *= 1.0 - J.y; s.ao *= 1.0 - 0.6 * J.y;
  }
  // where somebody braked hard: two lines, darkest at their end, that swerve a little
  if (skid) {
    let q = r.t / 38.0 - b; let lane = (floor(hash1(B, 1u) * r.half_ / 1.8) + 0.5) * 3.6 - r.half_ + (hash1(B, 2u) - 0.5) * 0.9 + (hash1(B, 3u) - 0.5) * 3.4 * q * q; let on = smoothstep(0.15, 0.75, q) * smoothstep(0.93, 0.90, q) * smoothstep(0.5, 0.2, fp);
    s.albedo *= 1.0 - 0.46 * on * max(boxcov(r.s - lane + 0.78, -0.10, 0.10, fp, 100.0), boxcov(r.s - lane - 0.78, -0.10, 0.10, fp, 100.0) * step(0.3, hash1(B, 4u))) * (0.65 + 0.5 * grain);
  }
  // beside the lanes nobody drives: dust, sand from the winter, rubber crumbs, thickest where the barrier stands
  if (!rim) { return s; } let lie = smoothstep(1.25, -0.15, e + (mid - 0.5) * 0.9 + (vnoise(vec2f(r.t * 0.13, 7.0)) - 0.5) * 0.7); let heap = smoothstep(0.42, -0.35, e + (mid - 0.5) * 0.5); let much = mix(0.55, 1.0, D.old);
  s.albedo = mix(s.albedo, vec3f(0.150, 0.134, 0.108) * (0.72 + 0.5 * grain), lie * 0.42 * much); s.albedo = mix(s.albedo, vec3f(0.066, 0.055, 0.041) * (0.6 + 0.9 * grain), heap * 0.62 * much); s.rough = mix(s.rough, 0.95, max(lie * 0.6, heap) * much); s.metal *= 1.0 - heap;
  if (near > 0.0 && lie > 0.0) { let g = turn(p, vec2f(0.8, 0.6)) * 46.0; let c1 = floor(g); let big = hash2f(c1 + 5.0); let o = vec2f(hash2f(c1 + 31.0), hash2f(c1 + 77.0)) * 0.6 + 0.2; let bit_ = step(0.80, hash2f(c1)) * smoothstep(0.10 + 0.22 * big * big, 0.04 + 0.12 * big * big, length(fract(g) - o)) * near * sat(lie * 0.6 + heap); s.albedo = mix(s.albedo, vec3f(0.20, 0.18, 0.15) * (0.35 + 1.1 * hash2f(c1 + 9.0)), bit_ * 0.7); }
  return s;
}
/** Metres from the middle of the lane (x) and how wide the lanes are (y, 0 = beside them). */
fn laneAt(r: RoadAt) -> vec2f {
  let lanes = f32(((r.info >> 1u) & 7u) + ((r.info >> 4u) & 7u)); let side = select(0.0, 2.1, ((r.info >> 7u) & 1u) == 1u) + select(0.0, 1.4, ((r.info >> 8u) & 1u) == 1u);
  let use_ = max(r.half_ - side, 1.6); let lw = 2.0 * use_ / max(lanes, 1.0); let x = r.s + use_; if (x < 0.0 || x > 2.0 * use_) { return vec2f(0.0); }
  return vec2f((fract(x / lw) - 0.5) * lw, lw);
}
/** Wheel-track intensity (x), oil strip (y) for the lane layout under the pixel. */
fn wheelWear(r: RoadAt) -> vec2f {
  if (r.half_ > 500.0) { return vec2f(0.0); } let l = laneAt(r); if (l.y == 0.0) { return l; }
  let f = l.x; let k = 1.0 - 0.75 * r.inter;
  return vec2f(exp(-sq((abs(f) - 0.84) / 0.26)), exp(-sq(f / 0.34)) * (0.4 + 0.6 * smoothstep(40.0, 6.0, r.end))) * k;
}
fn ringsAt(p: vec2f, t: f32, amt: f32) -> vec2f { // expanding rain ripples, returns a normal offset
  var n = vec2f(0.0);
  for (var l = 0u; l < 3u; l++) {
    let q = p * (3.4 + 1.3 * f32(l)) + f32(l) * 7.7; let c = floor(q); let h = hash2f(c + 31.0 * f32(l)); let ph = fract(t * (0.9 + 0.5 * h) + h * 9.0); if (hash2f(c + 5.0 + floor(t * (0.9 + 0.5 * h) + h * 9.0)) > amt) { continue; }
    let o = q - c - vec2f(0.3 + 0.4 * hash2f(c + 3.0), 0.3 + 0.4 * hash2f(c + 8.0)); let d = length(o); let w = sin((d - ph * 0.45) * 46.0) * exp(-sq((d - ph * 0.45) * 15.0)) * (1.0 - ph); n += o / max(d, 0.01) * w;
  }
  return n;
}
/** Puddle depth 0..1: low spots, gutters and wheel ruts fill first. flat_ raises squares and lawns; below 0 it lowers a road, and above 0.4 a road drains: that of the expressway. */
fn puddleAt(p: vec2f, r: RoadAt, wear: vec2f, flat_: f32) -> f32 {
  let amt = frame.wx0.w; if (amt < 0.01) { return 0.0; }
  var h = fbm2(p * 0.17 + 5.0) * 0.62 + vnoise(p * 0.9) * 0.24 + vnoise(p * 3.1) * 0.08;
  if (r.half_ < 500.0) { h -= 0.24 * smoothstep(1.7, 0.1, r.half_ - abs(r.s)) + 0.07 * wear.x - 0.05 - min(flat_, 0.0) - select(0.0, 0.17, flat_ > 0.4); } else { h += flat_; }
  return smoothstep(0.0, 0.09, amt * 0.62 - h);
}

/** Cells like dried mud: 0 on their borders. */
fn cells(p: vec2f) -> f32 {
  let c = floor(p); var a = 9.0; var b = 9.0;
  for (var i = 0; i < 9; i++) { let g = c + vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0); let h = hashU2(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y))); let o = g + vec2f(uf(h), uf(pcg(h))) - p; let d = dot(o, o); if (d < a) { b = a; a = d; } else if (d < b) { b = d; } }
  return sqrt(b) - sqrt(a);
}
/** Old roads break where frost pulls them apart: x = open cracks, y = tar poured over the mended ones. */
fn cracksAt(p: vec2f, r: RoadAt, fp: f32) -> vec2f {
  if (fp > 0.10) { return vec2f(0.0); }
  let known = r.half_ < 500.0; let u = select(p.x, r.t, known); let v = select(p.y, r.s, known); let age = hash1((r.seg & 0xffffu) + 17u, 3u); var c = vec2f(0.0);
  let wob = (vnoise(p * 1.1) - 0.5) * 0.9 + (vnoise(p * 4.3 + 7.0) - 0.5) * 0.26 + (vnoise(p * 19.0) - 0.5) * 0.05; let w = 0.0025 + 0.005 * vnoise(p * 2.3 + 11.0); let band = 0.024 + 0.022 * vnoise(p * 8.0);
  let n = floor(u / 5.5); let h = hashU2(u32(i32(n) + 5000), r.seg & 0xffffu);
  let side = select(1.0, -1.0, (hash1(h, 3u) < 0.5));
  if (uf(h) < 0.2 + 0.6 * age && v * side < (2.2 * hash1(h, 4u) - 0.7) * 6.0) { // across the road, some only halfway
    let x = u - (n + 0.3 + 0.4 * hash1(h, 1u)) * 5.5 + wob * 0.6 + v * (hash1(h, 2u) - 0.5) * 0.3; if (hash1(h, 5u) < 0.45) { c.y = boxcov(x, -band, band, fp, 100.0); } else { c.x = boxcov(x, -w, w, max(fp, 0.003), 100.0); }
  }
  let l = laneAt(r); // along it, where two strips of asphalt meet
  if (known && l.y > 0.0 && r.inter < 0.5) { let g = floor(u / 13.0 + 0.37); let k = hashU3(u32(i32(g) + 5000), r.seg & 0xffffu, u32(i32(floor((v - l.x) * 2.0) + 200.0))); if (uf(k) < 0.15 + 0.5 * age) { let x = 0.5 * l.y - abs(l.x) - 0.16 + wob * 0.32; if (hash1(k, 1u) < 0.5) { c.y = max(c.y, boxcov(x, -band, band, fp, 100.0)); } else { c.x = max(c.x, boxcov(x, -w, w, max(fp, 0.003), 100.0)); } } }
  let track = exp(-sq((abs(l.x) - 0.84) / 0.45)) * step(0.1, l.y); let m = vnoise(p * 0.23 + 60.0) * 0.58 + 0.12 * vnoise(p * 1.7) + 0.20 * track + 0.13 * age; // and under the wheels, where the bed is soft
  if (m > 0.74 && fp < 0.03) { let net = cells(vec2f(u * 4.6, v * 6.8) + wob * 0.8); c.x = max(c.x, (1.0 - smoothstep(0.02, 0.05 + fp * 4.0, net)) * smoothstep(0.74, 0.80, m) * (0.35 + 0.6 * vnoise(p * 3.0))); }
  return c * smoothstep(0.10, 0.05, fp);
}
/** A slab that broke: 1 in the crack, which side of it we are on, and across it. c = metres from the middle of the slab. */
fn broken(c: vec2f, id: u32, size: f32, fp: f32) -> vec4f {
  let a = hash1(id, 6u) * TAU; let d = vec2f(cos(a), sin(a)); let x = dot(c, d) + (vnoise(c * 3.1 + f32(id & 63u)) - 0.5) * 0.22 * size + (vnoise(c * 13.0) - 0.5) * 0.05 + (hash1(id, 8u) - 0.5) * 0.45 * size;
  let gap = 0.0032 * (0.25 + 1.5 * vnoise(c * 4.3 + f32(id & 31u) * 1.7)); // half its width: hair here, a finger there
  return vec4f((1.0 - smoothstep(gap * 0.4, gap + fp * 0.7, abs(x))) * min(gap * 2.0 / max(fp * 0.75, 1e-4), 1.0) * smoothstep(0.03, 0.008, fp), sign(x), d);
}
fn asphalt(p: vec2f, dx: vec2f, dy: vec2f, r: RoadAt, wear: vec2f, fp: f32) -> Surf {
  let id = r.seg & 0xffffu; let age = hash1(id + 17u, 3u);
  let a = pbr(T_asphalt, p, dx, dy, 0.0); let b = pbr(T_asphalt_worn, p.yx * 0.93, dx.yx * 0.93, dy.yx * 0.93, 0.0);
  let m = sat(age * 0.8 + (fbm2(p * 0.09) - 0.5) * 1.6);
  var s = Surf(mix(vec3f(0.060, 0.061, 0.064) * a.tint, vec3f(0.112, 0.109, 0.104) * b.tint, m), mix(a.rough, b.rough, m), normalize(vec3f(mix(a.n, b.n, m) * 1.5, 1.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, mix(a.ao, b.ao, m));
  // the stones lie bare where wheels have worn the tar off, and the hollows between them stay dark
  let bare = smoothstep(0.55, 0.85, a.h) * smoothstep(0.05, 0.012, fp); s.albedo *= 1.0 + bare * (0.35 + 0.5 * wear.x) - 0.3 * smoothstep(0.55, 0.3, a.h) * smoothstep(0.05, 0.012, fp);
  s.albedo *= 0.76 + 0.48 * fbm2(p * 0.6 + 9.0);
  let known = f32(r.half_ < 500.0);
  // long streaks in the direction of travel: rubber, oil, water that ran off
  let along = known * (1.0 - r.inter); let st = vnoise(vec2f(r.t * 0.11, r.s * 2.3 + f32(id & 31u))) * 0.6 + vnoise(vec2f(r.t * 0.35 + 9.0, r.s * 6.1)) * 0.4; s.albedo *= 1.0 + (st - 0.5) * 0.42 * along;
  // utility cuts re-paved with fresher asphalt
  let c = floor(vec2f(r.t / 7.0, (r.s + 40.0) / 3.1)); let h = hashU3(u32(i32(c.x) + 4096), u32(i32(c.y)), id);
  if (uf(h) < 0.16 && r.inter < 0.5 && r.half_ < 500.0) {
    let q = vec2f(r.t - c.x * 7.0, r.s + 40.0 - c.y * 3.1); let lo = vec2f(0.4 + 1.6 * hash1(h, 1u), 0.2 + 0.7 * hash1(h, 2u)); let hi = vec2f(6.6 - 2.0 * hash1(h, 3u), 2.9 - 0.8 * hash1(h, 4u));
    let e = min(min(q.x - lo.x, hi.x - q.x), min(q.y - lo.y, hi.y - q.y)) + (vnoise(p * 5.0) - 0.5) * 0.05; let in_ = smoothstep(-fp, fp, e); let seam = in_ * (1.0 - smoothstep(0.03, 0.05 + fp, e));
    s.albedo = mix(s.albedo, vec3f(0.05, 0.05, 0.052) * a.tint * (0.7 + 0.9 * hash1(h, 5u)), in_ * 0.88); s.albedo = mix(s.albedo, vec3f(0.012), seam * 0.8); s.rough = mix(s.rough, 0.5, seam);
    // it has settled a little: a slope all around
    let lip = in_ * (1.0 - smoothstep(0.05, 0.35, e)) * smoothstep(0.06, 0.02, fp); let gx = select(vec2f(0.0, sign(q.y - 0.5 * (lo.y + hi.y))), vec2f(sign(q.x - 0.5 * (lo.x + hi.x)), 0.0), min(q.x - lo.x, hi.x - q.x) < min(q.y - lo.y, hi.y - q.y)); s.n = normalize(s.n - vec3f(lean(r.dir * gx.x + vec2f(-r.dir.y, r.dir.x) * gx.y) * lip * 0.10, 0.0));
  }
  let crk = cracksAt(p, r, fp); s.albedo = mix(mix(s.albedo, vec3f(0.012), crk.x * 0.92), vec3f(0.017), crk.y * 0.9); s.rough = mix(s.rough, 0.42, crk.y); s.n = normalize(mix(s.n, vec3f(0.0, 0.0, 1.0), crk.y * 0.8)); s.ao *= 1.0 - 0.5 * crk.x;
  // traffic
  s.albedo *= 1.0 - 0.24 * wear.x; s.rough -= 0.14 * wear.x; let drip = wear.y * smoothstep(0.42, 0.8, fbm2(p * vec2f(0.8, 0.8) + 3.0)); s.albedo *= 1.0 - 0.5 * drip; s.rough -= 0.2 * drip;
  return s;
}
#include "parkway"
/** Front Street before Union Station is one floor of grey stone from the hotel to the columns, York Street to Bay (src/models/landmarks/front-street.ts). */
fn frontStreet(p: vec2f) -> bool { return DOWNTOWN && p.x > -156.0 && p.x < 100.0 && p.y > 133.0 && p.y < 183.0; }
/** Its carriageway: setts of 30 by 15 cm, a little darker where the wheels run. */
fn setts(p: vec2f, dx: vec2f, dy: vec2f, wear: vec2f, fp: f32) -> Surf {
  let b = pave(p, vec2f(0.3, 0.15), 0.5, 0.007, 0.012, fp); let h = uf(b.id); let g = pbr(T_granite, p + h * 3.0, dx, dy, 0.6); let k = 1.0 - smoothstep(0.08, 0.35, fp);
  let tone = vec3f(0.232, 0.227, 0.221) * mix(1.0, 0.76 + 0.48 * h, k) * (0.80 + 0.40 * fbm2(p * 0.35)) * (1.0 - 0.20 * wear.x - 0.25 * wear.y * smoothstep(0.42, 0.8, fbm2(p * 0.8 + 3.0)));
  return Surf(tone * mix(vec3f(1.0), g.tint, 0.7) * (1.0 - 0.62 * b.joint), 0.74 - 0.12 * wear.x, vec3f(g.n * 0.4 + lean(b.n * 0.9 + tiltOf(b.id, 0.035) * k), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint);
}
/** Gutter of concrete along the kerb, with the dirt that collects in its corner. d = metres from the kerb. */
fn gutter(s0: Surf, p: vec2f, dx: vec2f, dy: vec2f, d: f32, r: RoadAt, fp: f32) -> Surf {
  var s = s0; let w = 0.34; if (d > 0.9) { return s; }
  if (r.half_ > 3.1) {
    let in_ = 1.0 - smoothstep(w - 0.6 * fp, w + 0.6 * fp, d); let t = pbr(T_concrete, p, dx, dy, 0.0); let j = boxcov(fract(r.t / 3.0) * 3.0, 0.0, 0.012, fp, 3.0); let seam = boxcov(d - w, -0.012, 0.012, fp, 100.0);
    let c = vec3f(0.27, 0.262, 0.243) * t.tint * (0.72 + 0.5 * fbm2(p * 0.8)) * (1.0 - 0.55 * j); s.albedo = mix(s.albedo, c, in_) * (1.0 - 0.7 * seam); s.rough = mix(s.rough, t.rough, in_); s.n = normalize(mix(s.n, vec3f(t.n, 1.0), in_)); s.ao = mix(s.ao, t.ao, in_) * (1.0 - 0.3 * seam);
  }
  let dirt = smoothstep(0.45, 0.02, d) * (0.45 + 0.55 * vnoise(p * 2.7)); let grit = smoothstep(0.5, 0.75, vnoise(p * 31.0)) * smoothstep(0.02, 0.006, fp);
  s.albedo = mix(s.albedo, vec3f(0.052, 0.046, 0.038) * (1.0 + 1.6 * grit), dirt * 0.72); s.rough = mix(s.rough, 0.9, dirt); s.ao *= 1.0 - 0.45 * smoothstep(0.16, 0.0, d); return s;
}

/** Where the pavement was cut open for a pipe or a cable and closed with asphalt: a strip across it, or along it. x: how much, y: metres to its edge. */
fn trench(p: vec2f, fp: f32) -> vec2f {
  var k = vec2f(0.0, 1.0);
  for (var a = 0u; a < 2u; a++) {
    let q = select(p, p.yx, a == 1u); let size = vec2f(43.0, 17.0); let c = floor(q / size); let h = hashU2(u32(i32(c.x) + 500) + a * 977u, u32(i32(c.y) + 500)); if (uf(h) > 0.3) { continue; }
    let half = vec2f(0.32 + 0.3 * hash1(h, 1u), 1.6 + 3.2 * hash1(h, 2u)); let o = abs(q - (c + vec2f(0.1 + 0.8 * hash1(h, 3u), 0.5)) * size) - half; let d = max(o.x, o.y); let in_ = smoothstep(0.6 * fp, -0.6 * fp, d); if (in_ > k.x) { k = vec2f(in_, -d); }
  }
  return k;
}
/** Concrete pavement, poured in squares: some are new, some old, some broken. */
fn slabs(p: vec2f, dx: vec2f, dy: vec2f, e: vec2f, lay: Lay, fp: f32) -> Surf {
  let b = pave(lay.q, vec2f(1.52), 0.0, 0.011, 0.022, fp); let h = uf(b.id); let kind = hash1(b.id, 7u); let hb = hash2f(floor(select(p, p + lay.u * (0.76 - b.q.x) + lay.v * (0.76 - b.q.y), lay.on) / 21.0) + 3.0); let near = smoothstep(0.03, 0.008, fp); let k0 = smoothstep(0.12, 0.04, fp); let c0 = b.q - 0.76;
  let sw = (b.id & 2u) == 2u; let t = pbr(T_concrete, select(p, p.yx, sw) + h * 7.0, select(dx, dx.yx, sw), select(dy, dy.yx, sw), 0.0);
  var base = mix(vec3f(0.285, 0.277, 0.258), vec3f(0.385, 0.375, 0.35), hb) * (0.84 + 0.28 * h); var rough = t.rough;
  if (kind < 0.06) { base = vec3f(0.44, 0.432, 0.408); } // poured last year
  if (kind > 0.95) { base *= 0.82; } // old, and washed out: the gravel shows
  var s = Surf(base * mix(vec3f(1.0), t.tint, 0.9), rough, vec3f(t.n * 1.1 + lean((lay.u * b.n.x + lay.v * b.n.y) * 0.8 + tiltOf(b.id, 0.035)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao);
  if (kind > 0.95) { let stone = vnoise(p * 131.0) * 0.6 + vnoise(p * 87.0 + 5.0) * 0.4; s.albedo *= 1.0 + smoothstep(0.016, 0.004, fp) * (smoothstep(0.5, 0.75, stone) * 0.42 - smoothstep(0.45, 0.25, stone) * 0.28); }
  let trowel = smoothstep(0.085, 0.07, b.edge) * near; s.albedo *= 1.0 + 0.07 * trowel; s.rough -= 0.14 * trowel; s.n = vec3f(s.n.xy * (1.0 - 0.4 * trowel), 1.0);
  if (hash1(b.id, 5u) < 0.12 && fp < 0.03 && lay.wide) { let c = broken(c0, b.id, 1.5, fp); s.albedo *= (1.0 - 0.72 * c.x) * (1.0 + 0.05 * c.y); s.ao *= 1.0 - 0.5 * c.x; s.n += vec3f(lean((lay.u * c.z + lay.v * c.w) * c.y) * (c.x * 0.5 + 0.02), 0.0); }
  s.albedo *= 1.0 - 0.24 * smoothstep(0.13, 0.0, b.edge) * vnoise(p * 3.7 + 2.0) * k0;
  let moss = smoothstep(0.9, 0.15, e.y) * smoothstep(0.35, 0.7, vnoise(p * 3.3)); let sand = mix(vec3f(0.085, 0.077, 0.066), vec3f(0.045, 0.07, 0.022), moss * f32(frame.misc.z < 2.5));
  s.albedo = mix(s.albedo, sand, 0.86 * b.joint); s.ao *= 1.0 - 0.5 * b.joint; s.rough = mix(s.rough, 0.95, b.joint);
  let cut = trench(p, fp); if (cut.x > 0.0) { let g = vnoise(p * 41.0) * 0.6 + vnoise(p * 97.0) * 0.4; let seal = smoothstep(0.035, 0.02, cut.y) * (0.6 + 0.4 * vnoise(p * 9.0)); s.albedo = mix(s.albedo, vec3f(0.086, 0.084, 0.081) * (0.68 + 0.64 * g) * (1.0 - 0.5 * seal), cut.x); s.rough = mix(s.rough, 0.9, cut.x); s.n = mix(s.n, vec3f(0.0, 0.0, 1.0), cut.x * 0.8); s.ao = mix(s.ao, 1.0, cut.x); }
  let g = floor(p * 3.1); let gh = hashU2(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y))); if (uf(gh) < 0.24 && fp < 0.05) { let o = p * 3.1 - g - vec2f(0.25 + 0.5 * hash1(gh, 1u), 0.25 + 0.5 * hash1(gh, 2u)); let rr = 0.03 + 0.06 * hash1(gh, 3u); let gum = smoothstep(rr + 0.02, rr - 0.02, length(o * vec2f(1.0, 0.8 + 0.5 * hash1(gh, 4u)))); s.albedo *= 1.0 - (0.25 + 0.35 * hash1(gh, 5u)) * gum; s.rough -= 0.25 * gum; } // old gum
  return s;
}
/** Small paving stones from a photograph, with depth. */
fn stones(layer: u32, tone: vec3f, p: vec2f, dx: vec2f, dy: vec2f, deep: f32, fp: f32) -> Surf {
  let g = dig(layer, p, deep, fp); let t = pbr(layer, g.xy, dx, dy, 0.0); let low = smoothstep(0.45, 0.12, t.h) * smoothstep(0.03, 0.01, fp);
  return Surf(tone * t.tint * (1.0 - 0.35 * low), t.rough, vec3f(t.n * 1.5, 1.0), 0.0, vec3f(0.0), CLS_STD, g.z, t.ao * (1.0 - 0.45 * low));
}
/** What years leave on a pavement: stains, and dirt where walls and kerbs stop the broom. */
fn soil(s0: Surf, p: vec2f, e: vec2f, fp: f32) -> Surf {
  var s = s0; s.albedo *= 0.78 + 0.42 * fbm2(p * 0.45);
  let c = floor(p / 2.6); let h = hashU2(u32(i32(c.x) + 7000), u32(i32(c.y) + 7000));
  if (uf(h) < 0.33) { let r = 0.12 + 0.42 * hash1(h, 1u) * hash1(h, 2u); let o = p - (c + 0.25 + 0.5 * vec2f(hash1(h, 3u), hash1(h, 4u))) * 2.6; let d = length(o) + (vnoise(p * 5.0) - 0.5) * r * 0.9; let k = smoothstep(r, r * 0.55, d) * (0.16 + 0.3 * hash1(h, 5u)); s.albedo *= 1.0 - k * vec3f(0.9, 0.95, 1.0); s.rough -= 0.12 * k; }
  let wall = smoothstep(0.6, 0.0, e.y) * (0.35 + 0.65 * vnoise(p * 1.7)); let kerb = smoothstep(0.75, 0.15, e.x) * (0.3 + 0.7 * vnoise(p * 1.3 + 5.0));
  s.albedo *= 1.0 - 0.42 * wall - 0.2 * kerb; s.ao *= 1.0 - 0.35 * smoothstep(0.28, 0.0, e.y); return s;
}
/** The kerb itself: stones with a rounded edge, scuffed by tyres. d = metres from the road. */
fn kerbStone(s0: Surf, p: vec2f, dx: vec2f, dy: vec2f, d: f32, lay: Lay, fp: f32) -> Surf {
  if (d > 0.36 + fp || d < -0.3) { return s0; } let quay = quayside(p) < 20.0; let w = select(0.16, 0.34, quay); if (d > w + 0.02 + fp) { return s0; }
  let g = normalize(vec2f(edgeAt(p + vec2f(0.6, 0.0)).x - edgeAt(p - vec2f(0.6, 0.0)).x + 1e-5, edgeAt(p + vec2f(0.0, 0.6)).x - edgeAt(p - vec2f(0.0, 0.6)).x)); let u = select(select(p.y, p.x, abs(g.y) > abs(g.x)), lay.q.x, lay.on); let n = floor(u / 2.4);
  let in_ = boxcov(d, -1.0, w, fp, 100.0); let seam = boxcov(d, w, w + 0.012, fp, 100.0); let j = boxcov(u - n * 2.4, 0.0, 0.010, fp, 2.4); let t = pbr(T_concrete, p * 1.3, dx * 1.3, dy * 1.3, 0.0); let scuff = smoothstep(0.07, 0.0, d) * vnoise(p * vec2f(3.0, 3.0)) * vnoise(p * 11.0);
  let c = select(vec3f(0.345, 0.337, 0.315), vec3f(0.142, 0.14, 0.145), quay) * t.tint * (0.76 + 0.36 * hash2f(vec2f(n, 5.0))) * (0.78 + 0.38 * vnoise(p * 1.7)) * (1.0 - 0.75 * j) * (1.0 - 0.8 * scuff);
  var s = s0; s.albedo = mix(s.albedo, c, in_) * (1.0 - 0.75 * seam); s.rough = mix(s.rough, t.rough - 0.05, in_); s.n = mix(s.n, vec3f(t.n * 0.8 - lean(g) * smoothstep(0.035, 0.0, d) * 0.9 * smoothstep(0.03, 0.01, fp), 1.0), in_); s.ao = mix(s.ao, t.ao, in_) * (1.0 - 0.4 * max(seam, j * in_)); s.sun = mix(s.sun, 1.0, in_); return s;
}
/** The square before Union Station, from the kerb to the columns: large slabs of grey granite, a dark field before each portico between pale bands, two dark panels (src/models/landmarks/union-plaza.ts). */
fn stationSquare(p: vec2f) -> bool { return DOWNTOWN && p.x > -72.0 && p.x < 24.0 && p.y > 153.0 && p.y < 187.5; }
fn stationSurf(p: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  let o = p - vec2f(-23.9, 203.5); let q = vec2f(o.x + 0.0085 * o.y, o.y - 0.0085 * o.x); let a = abs(q.x); let w = max(0.5 * fp, 0.004);
  let field = boxcov(a, 22.9, 41.4, fp, 400.0) * smoothstep(-42.0 - w, -42.0 + w, q.y); let band = boxcov(a, 21.7, 22.9, fp, 400.0) + boxcov(a, 41.4, 42.6, fp, 400.0); let panel = boxcov(a, 13.8, 19.8, fp, 400.0) * boxcov(q.y + 60.0, 19.2, 22.8, fp, 400.0);
  let small = band > 0.5 || panel > 0.5; let b = pave(q, select(vec2f(1.2, 0.9), vec2f(1.2, 0.6), small), select(0.5, 0.0, small), 0.005, 0.012, fp); let h = uf(b.id); let g = pbr(T_granite, q + h * 3.0, dx, dy, 0.7); let k = 1.0 - smoothstep(0.3, 1.1, fp);
  var tone = vec3f(0.215, 0.212, 0.206) * mix(1.0, (0.87 + 0.26 * h) * select(1.0, 0.84, hash1(b.id, 6u) > 0.92), k); tone = mix(tone, vec3f(0.108, 0.107, 0.11) * mix(1.0, 0.8 + 0.4 * h, k), max(field, panel)); tone = mix(tone, vec3f(0.305, 0.3, 0.286) * mix(1.0, 0.92 + 0.16 * h, k), band);
  let foot = smoothstep(0.3, 0.7, fbm2(p * 0.19)); let halo = smoothstep(0.10, 0.0, b.edge) * vnoise(p * 3.9) * smoothstep(0.13, 0.04, fp); let warm = 1.0 + vec3f(0.04, 0.0, -0.06) * (hash1(b.id, 4u) * 2.0 - 1.0) * k;
  return Surf(tone * warm * mix(vec3f(1.0), g.tint, 0.9) * (0.95 + 0.1 * foot) * (1.0 - 0.72 * b.joint) * (1.0 - 0.3 * halo), mix(0.72, 0.52, foot) + 0.12 * (hash1(b.id, 3u) - 0.5), vec3f(g.n * 0.5 + lean(b.n * 0.8 + tiltOf(b.id, 0.018)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint);
}
fn walkSurf(p: vec2f, dx: vec2f, dy: vec2f, e: vec2f, lay: Lay, fp: f32) -> Surf {
  let qd = quayside(p); let quay = (qd > 2.5 && qd < 17.5) || (qd > -17.5 && qd < -9.0);
  // on the wider streets a strip of small dark stones runs along the kerb, where trees, lamps and racks stand; in the suburbs along the valley only before shops
  let style = hash2f(floor(p / 170.0) + 9.0); let edge = 1.3; var s: Surf;
  if (quay) { s = quaySetts(p, dx, dy, qd > 0.0, fp); }
  else if (!frontStreet(p) && e.x + e.y > 4.2 && (!IN_VALLEY || e.y < 9.0) && style < 0.7 && e.x < edge + 0.5 * fp && e.x > 0.0) {
    let tone = select(select(vec3f(0.135, 0.133, 0.132), vec3f(0.205, 0.198, 0.19), style > 0.3), vec3f(0.178, 0.112, 0.082), style > 0.52);
    s = stones(T_pavers_granite, tone, p, dx, dy, 0.014, fp); let strip = boxcov(e.x, edge - 0.13, edge, fp, 100.0); let line = boxcov(e.x, edge - 0.142, edge - 0.13, fp, 100.0) + boxcov(e.x, edge - 0.012, edge, fp, 100.0);
    s.albedo = mix(s.albedo, vec3f(0.33, 0.32, 0.30), strip) * (1.0 - 0.7 * line); s.n = mix(s.n, vec3f(0.0, 0.0, 1.0), strip); s.sun = mix(s.sun, 1.0, strip);
  } else if (stationSquare(p)) { s = stationSurf(p, dx, dy, fp); } else if (frontStreet(p)) { s = plazaSurf(1u, p, dx, dy, fp); } else { s = slabs(p, dx, dy, e, lay, fp); }
  return soil(kerbStone(s, p, dx, dy, e.x, lay, fp), p, e, fp);
}
// Queens Quay between Yo-Yo Ma Lane and Bay Street, rebuilt in 2015 (West 8 and DTAH): red granite setts with maple leaves drawn in them as outlines of light grey ones.
/** Where the middle of its streetcar lane runs, every 60 m from x = -1360 on. */
const QUAY = array<f32, 25>(720.95, 729.3, 740.95, 742.24, 741.45, 741.9, 741.5, 740.3, 741.0, 739.6, 737.5, 739.55, 741.95, 744.7, 748.2, 751.45, 755.2, 759.45, 763.45, 767.5, 766.2, 757.0, 747.8, 738.7, 729.5);
/** Metres from there towards the lake; far away everywhere else. */
fn quayside(p: vec2f) -> f32 { if (!DOWNTOWN || p.y < 700.0 || p.y > 800.0 || p.x < -1334.0 || p.x > 79.0) { return 1e3; } let t = (p.x + 1360.0) / 60.0; let i = u32(t); return p.y - mix(QUAY[i], QUAY[i + 1u], t - f32(i)); }
/** Right half of the leaf from its tip to its stem, 1.8 high. */
const LEAF = array<vec2f, 13>(vec2f(0.0, 1.0), vec2f(0.16, 0.69), vec2f(0.35, 0.79), vec2f(0.27, 0.33), vec2f(0.46, 0.53), vec2f(0.53, 0.42), vec2f(0.8, 0.48), vec2f(0.71, 0.2), vec2f(0.84, 0.13), vec2f(0.36, -0.25), vec2f(0.4, -0.42), vec2f(0.045, -0.36), vec2f(0.055, -0.8));
/** Granite setts of the promenade; `leaves`: with the drawing. */
fn quaySetts(p: vec2f, dx: vec2f, dy: vec2f, leaves: bool, fp: f32) -> Surf {
  let q = p + (vec2f(vnoise(p * 0.9), vnoise(p * 0.9 + 40.0)) - 0.5) * 0.09; let b = pave(q, vec2f(0.155, 0.105), 0.5, 0.009, 0.016, fp); let h = uf(b.id); let k = 1.0 - smoothstep(0.04, 0.16, fp); var line = 0.0;
  if (leaves) { // a stone is grey or red as a whole; from further away the line is drawn smoothly
    let c = mix(q - b.q + vec2f(0.0775, 0.0525), p, smoothstep(0.05, 0.12, fp)); let row = floor(c.y / 6.3); let g = vec2f(c.x + 3.7 * row, c.y); let cell = vec2f(floor(g.x / 6.9), row); let a = hash2f(cell + 3.0) * TAU; let o = (g - (cell + 0.5) * vec2f(6.9, 6.3)) / 3.15; var l = vec2f(cos(a) * o.x + sin(a) * o.y, cos(a) * o.y - sin(a) * o.x); l = vec2f(abs(l.x), l.y + 0.1);
    var d = 9.0; for (var i = 0; i < 12; i++) { let e = LEAF[i + 1] - LEAF[i]; let v = l - LEAF[i]; let z = v - e * clamp(dot(v, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(z, z)); } d = sqrt(d) * 3.15; let w = max(0.012, 0.6 * fp); line = mix(1.0 - smoothstep(0.17 - w, 0.17 + w, d), 0.2, smoothstep(0.4, 1.6, fp));
  }
  let g = pbr(T_granite, p, dx, dy, 0.5); let red = mix(vec3f(0.315, 0.21, 0.172), mix(vec3f(0.235, 0.142, 0.115), vec3f(0.4, 0.285, 0.238), h), k) * mix(1.0, 0.86 + 0.28 * hash1(b.id, 3u), k); let grey = mix(vec3f(0.4, 0.39, 0.372), mix(vec3f(0.31, 0.302, 0.29), vec3f(0.49, 0.48, 0.46), h), k); let worn = 0.84 + 0.3 * fbm2(p * 0.33);
  return Surf(mix(red, grey, line) * mix(vec3f(1.0), g.tint, 0.6) * worn * (1.0 - 0.62 * b.joint), 0.76, vec3f(g.n * 0.45 + lean(b.n * 0.9 + tiltOf(b.id, 0.075) * k), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.45 * b.joint);
}
/** Squares. style: 0 grey stones, 1 granite slabs, 2 concrete panels, 3 red setts with maple leaves, 4 red brick, 6 red setts. */
fn plazaSurf(style: u32, p: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  switch (style) {
    case 1u: {
      let b = pave(p, vec2f(1.2, 0.6), 0.5, 0.006, 0.012, fp); let h = uf(b.id); let g = pbr(T_granite, p + h * 3.0, dx, dy, 0.7); let m = fract((p + 0.001) / 7.2) * 7.2; let dark = min(m.x, m.y) < 0.6; let k = 1.0 - smoothstep(0.25, 0.9, fp);
      let tone = select(mix(vec3f(0.30, 0.292, 0.284), vec3f(0.23, 0.224, 0.222), step(0.62, h)) * mix(1.0, 0.86 + 0.28 * hash1(b.id, 2u), k), vec3f(0.098, 0.096, 0.098), dark);
      let foot = smoothstep(0.3, 0.7, fbm2(p * 0.21)); // polished by feet
      let halo = smoothstep(0.09, 0.0, b.edge) * vnoise(p * 4.1) * smoothstep(0.12, 0.04, fp); let warm = 1.0 + (vec3f(1.05, 1.0, 0.93) - 1.0) * (hash1(b.id, 4u) * 2.0 - 1.0);
      return Surf(tone * warm * mix(vec3f(1.0), g.tint, 0.9) * (1.0 - 0.75 * b.joint) * (1.0 - 0.32 * halo), mix(0.7, 0.5, foot) + 0.14 * (hash1(b.id, 3u) - 0.5), vec3f(g.n * 0.5 + lean(b.n * 0.8 + tiltOf(b.id, 0.022)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint);
    }
    case 5u: { // Yonge–Dundas Square: long slabs of dark grey granite, hardly two shades apart, damp and worn smooth where most people walk
      let b = pave(p, vec2f(2.2, 1.1), 0.5, 0.005, 0.013, fp); let h = uf(b.id); let g = pbr(T_granite, p + h * 3.0, dx, dy, 0.7); let k = 1.0 - smoothstep(0.35, 1.3, fp); let foot = smoothstep(0.3, 0.7, fbm2(p * 0.17));
      let tone = mix(vec3f(0.152, 0.149, 0.148), vec3f(0.126, 0.124, 0.125), step(0.55, h)) * mix(1.0, (0.91 + 0.18 * hash1(b.id, 2u)) * select(1.0, 0.7, h > 0.93), k); let halo = smoothstep(0.10, 0.0, b.edge) * vnoise(p * 3.7) * smoothstep(0.14, 0.04, fp);
      return Surf(tone * mix(vec3f(1.0), g.tint, 0.8) * (0.94 + 0.12 * foot) * (1.0 - 0.7 * b.joint) * (1.0 - 0.28 * halo), mix(0.68, 0.5, foot) + 0.12 * (hash1(b.id, 3u) - 0.5), vec3f(g.n * 0.45 + lean(b.n * 0.8 + tiltOf(b.id, 0.016)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint);
    }
    case 2u: {
      let b = pave(p, vec2f(1.2), 0.0, 0.012, 0.018, fp); let h = uf(b.id); let t = pbr(T_concrete, p + h * 5.0, dx, dy, 0.0); let m = fract((p + 0.001) / 9.6) * 9.6; let dark = m.x < 1.2 || m.y < 1.2;
      let halo = smoothstep(0.14, 0.0, b.edge) * vnoise(p * 3.3) * smoothstep(0.12, 0.04, fp); let c = broken(b.q - 0.6, b.id, 1.2, fp) * step(hash1(b.id, 5u), 0.10);
      return Surf(select(vec3f(0.325, 0.317, 0.298), vec3f(0.18, 0.176, 0.17), dark) * t.tint * (0.82 + 0.32 * h) * (1.0 - 0.7 * b.joint) * (1.0 - 0.3 * halo) * (1.0 - 0.7 * c.x) * (1.0 + 0.04 * c.y), t.rough - 0.08, vec3f(t.n + lean(b.n * 0.8 + tiltOf(b.id, 0.03)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao * (1.0 - 0.45 * b.joint));
    }
    case 3u, 6u: { return quaySetts(p, dx, dy, style == 3u, fp); }
    default: {
      var s: Surf; if (style == 4u) { s = stones(T_pavers_brick, vec3f(0.225, 0.112, 0.078) * (0.8 + 0.35 * hash2f(floor(p / 5.0))), p, dx, dy, 0.014, fp); } else { s = stones(T_pavers_granite, vec3f(0.262, 0.257, 0.249) * (0.85 + 0.25 * hash2f(floor(p / 6.0))), p, dx, dy, 0.015, fp); }
      // the field is divided by bands of long stones
      let m = fract((p + 0.001) / 6.0) * 6.0; let bx = m.x < 0.3; if (bx || m.y < 0.3) { let b = pave(select(p, p.yx, bx), vec2f(0.6, 0.3), 0.0, 0.008, 0.014, fp); let t = pbr(T_granite, p, dx, dy, 0.8); s = Surf(select(vec3f(0.115, 0.113, 0.113), vec3f(0.31, 0.302, 0.288), style == 4u) * t.tint * (0.85 + 0.3 * uf(b.id)) * (1.0 - 0.7 * b.joint), 0.66, vec3f(t.n * 0.5 + lean(select(b.n, b.n.yx, bx)) * 0.8, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint); }
      return s;
    }
  }
}
/** Ice that many have skated on. `rim` = metres from its edge, where the shavings gather. */
fn iceSurf(p: vec2f, rim: f32, fp: f32) -> Surf {
  let cut = abs(vnoise(p * vec2f(1.1, 5.3) + 3.0) - 0.5) + abs(vnoise(p * vec2f(4.7, 0.9) + 9.0) - 0.5); let worn = fbm2(p * 0.35); let near = smoothstep(0.05, 0.01, fp);
  let frost = smoothstep(0.62, 0.08, rim + (fbm2(p * 1.7) - 0.5) * 0.7); let mid = vec3f(0.34, 0.43, 0.49);
  return Surf(mix(mix(mid, vec3f(0.62, 0.67, 0.71), worn) * (1.0 + 0.25 * near * smoothstep(0.06, 0.0, cut)), vec3f(0.74, 0.77, 0.8), frost), mix(0.06 + 0.16 * worn, 0.7, frost), vec3f(0.0, 1.0, 0.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
}
/** Fine curved lines that blades leave, 0..1; from afar their mean. */
fn scratched(p: vec2f, fp: f32) -> f32 {
  var k = 0.0; let thin = 0.0022 / (0.0022 + 0.8 * fp);
  for (var i = 0; i < 6; i++) { let f = 0.42 + 0.21 * f32(i); let a = 0.83 * f32(i); let v = vnoised(turn(p, vec2f(cos(a), sin(a))) * vec2f(f, f * 0.55) + f32(i) * 17.0); let far = abs(fract(v.x * 5.0) - 0.5) / (5.0 * max(length(v.yz) * f * 0.75, 0.12)); k = max(k, (1.0 - smoothstep(0.0012, 0.0028 + 1.1 * fp, far)) * thin * (0.4 + 0.6 * uf(hashU2(u32(i), u32(i32(floor(v.x * 5.0)) + 9))))); }
  return max(k, 0.09 * (1.0 - thin));
}
/** Below the deck between Garrison Road and Dan Leckie Way no snow stays on what people have cleared; the square reaches out from under it towards the boulevard. */
fn openSquare(p: vec2f) -> f32 { return smoothstep(-2.0, 1.5, p.y - 413.2 - (p.x + 2315.8) * 0.166); }
/** The Bentway (src/shared/bentway-ground.ts). style: 7 slabs, 8 boards, 9 the skate trail, 10 dark slabs beside it, 11 pebbles, 12 painted asphalt. `q`: turned along the pattern, across = metres from the northern edge of the boards or from the rim of the trail. */
fn bentwaySurf(style: u32, p: vec2f, q: vec2f, across: f32, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  switch (style) {
    case 7u: { // large fields cast in several greys, their edges at a slant, each sawn into strips or squares of its own
      let w = vec2f(q.x + 0.42 * q.y, q.y - 0.12 * q.x) / vec2f(7.4, 5.6); let f = floor(w); let h = hashU2(u32(i32(f.x) + 50000), u32(i32(f.y) + 50000)); let e = (0.5 - abs(w - f - 0.5)) * vec2f(7.4, 5.6); let seam = (1.0 - smoothstep(0.006, 0.006 + max(fp, 0.004), min(e.x, e.y))) * min(1.0, 0.014 / max(fp, 0.001));
      let b = pave(q, select(vec2f(2.4, 1.2), vec2f(4.8, 0.6), hash1(h, 2u) > 0.6), 0.0, 0.006, 0.008, fp); let t = pbr(T_concrete, q + uf(h) * 5.0, dx, dy, 0.0); let k = uf(h);
      let tone = select(select(select(vec3f(0.335, 0.33, 0.318), vec3f(0.372, 0.345, 0.302), k > 0.36), vec3f(0.262, 0.262, 0.262), k > 0.62), vec3f(0.205, 0.188, 0.172), k > 0.86); let cut = max(b.joint, seam);
      return Surf(tone * t.tint * (0.9 + 0.2 * uf(b.id)) * (1.0 - 0.6 * cut), max(t.rough - 0.1, 0.65), vec3f(t.n * 0.7 + lean(b.n * 0.5 + tiltOf(b.id, 0.012)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao * (1.0 - 0.4 * cut));
    }
    case 8u: { // boards across the walk, two lengths that meet in its middle; the grain runs with them
      let r = vec2f(across, q.x); let b = pave(r, vec2f(3.2, 0.142), 0.0, 0.007, 0.006, fp); let h = uf(b.id); let t = pbr(T_wood_planks, vec2f((floor(h * 18.0) + 0.05 + 0.9 * b.q.y / 0.142) / 9.0, across + h * 3.0), dx.yx, dy.yx, 0.0); let far = smoothstep(0.03, 0.12, fp);
      let tread = smoothstep(0.3, 0.7, fbm2(p * 0.21)); let tone = mix(vec3f(0.232, 0.205, 0.178), vec3f(0.262, 0.246, 0.226), h) * mix(0.84 + 0.34 * hash1(b.id, 3u), 1.0, far) * (0.9 + 0.16 * tread);
      let coat = tone * mix(t.tint, vec3f(1.0), 0.4 + 0.6 * far) * (1.0 - 0.62 * b.joint); let edge = max(min(across, 6.4 - across), 0.0); // the lines of light along both edges shine on the boards: worked out here, that costs less than fifty lamps
      return Surf(coat, 0.74 - 0.1 * tread, vec3f(vec2f(t.n.y, t.n.x) * 0.35 * (1.0 - far) + lean(vec2f(b.n.y, b.n.x) * 0.7 + tiltOf(b.id, 0.022) * (1.0 - far)), 1.0), 0.0, coat * vec3f(0.78, 0.86, 1.0) * frame.sunDir.w * (0.95 * exp(-2.8 * edge) + 0.14 * exp(-0.8 * edge)), CLS_STD, 1.0, 1.0 - 0.45 * b.joint);
    }
    case 9u: { if (frame.misc.z > 2.5) { var i = iceSurf(p, across, fp); let k = scratched(p, fp); let frost = smoothstep(0.85, 0.0, across + (fbm2(p * 2.3) - 0.5) * 0.6) * (0.65 + 0.35 * fbm2(p * 6.0)); i.albedo = mix(mix(i.albedo * vec3f(0.6, 0.57, 0.55), vec3f(0.62, 0.65, 0.68), 0.55 * k), vec3f(0.74, 0.77, 0.8), frost); i.rough = mix(mix(i.rough * 0.6, 0.5, 0.4 * k), 0.75, frost); return i; }
      let b = pave(vec2f(p.x * 0.987 + p.y * 0.16, p.y * 0.987 - p.x * 0.16), vec2f(6.0, 40.0), 0.0, 0.008, 0.01, fp); let t = pbr(T_concrete, p, dx, dy, 0.0); let grey = 0.86 + 0.3 * fbm2(p * 0.4); let tyre = smoothstep(0.62, 0.72, vnoise(p * vec2f(0.35, 2.6) + 4.0)) * 0.12; let lip = boxcov(across, 0.0, 0.05, fp, 100.0);
      return Surf(vec3f(0.35, 0.345, 0.332) * mix(vec3f(1.0), t.tint, 0.6) * grey * (1.0 - tyre) * (1.0 - 0.55 * b.joint) * (1.0 - 0.4 * lip), 0.66, vec3f(t.n * 0.3 + lean(b.n * 0.3), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.3 * b.joint);
    }
    case 10u: { let b = pave(q, vec2f(2.4, 1.2), 0.0, 0.012, 0.01, fp); let h = uf(b.id); let t = pbr(T_concrete, q + h * 5.0, dx, dy, 0.0); let salt = smoothstep(0.55, 0.85, fbm2(p * 0.8 + 11.0)) * f32(frame.misc.z > 2.5);
      return Surf(mix(vec3f(0.062, 0.055, 0.051) * (0.8 + 0.4 * h) * t.tint, vec3f(0.3, 0.3, 0.3), 0.4 * salt) * (1.0 - 0.6 * b.joint), 0.74 - 0.09 * smoothstep(0.5, 0.8, vnoise(p * 0.5)), vec3f(t.n * 0.5 + lean(b.n * 0.7 + tiltOf(b.id, 0.03)), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.5 * b.joint);
    }
    case 11u: { // round stones from a river bed, one beside the other: each cell holds one, the nearest wins; sand lies in the narrow joints
      let g = p / 0.13; let c = floor(g - 0.5); let far = smoothstep(0.042, 0.12, fp); var mean = vec3f(0.305, 0.264, 0.221); if (far > 0.0) { mean *= (0.8 + 0.4 * vnoise(p * 0.8)) * mix(1.0, 0.66 + 0.68 * vnoise(p * 5.5), smoothstep(0.3, 0.09, fp)); if (far >= 1.0) { return Surf(mean, 0.8, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 0.94, 0.88); } }
      var best = 9.0; var next = 9.0; var id = 0u; var o = vec2f(0.0); for (var i = 0; i < 4; i++) { let u = c + vec2f(f32(i & 1), f32(i >> 1u)); let h = hashU2(u32(i32(u.x) + 60000), u32(i32(u.y) + 60000)); let r = unpack4x8unorm(h); let at = g - u - 0.22 - 0.56 * r.xy; let a = r.z * TAU; let t = vec2f(cos(a), sin(a)); let d = length(vec2f(dot(t, at), t.x * at.y - t.y * at.x) * vec2f(0.88, 1.14) * (0.92 + 0.26 * r.w)); if (d < best) { next = best; best = d; id = h; o = at; } else { next = min(next, d); } }
      let k = unpack4x8unorm(pcg(id)); let out_ = 2.0 * best / max(best + next, 0.001); let gap = (1.0 - smoothstep(0.88, 0.995, out_)) * (1.0 - smoothstep(0.55, 0.68, best)); let sand = vec3f(0.24, 0.2, 0.152) * (0.72 + 0.56 * vnoise(p * 60.0));
      let tone = mix(mix(vec3f(0.42, 0.345, 0.275), vec3f(0.31, 0.285, 0.265), k.x), vec3f(0.52, 0.465, 0.4), step(0.8, k.y)) * (0.62 + 0.46 * k.z); let dome = o / max(best, 0.05) * 1.35 * smoothstep(0.08, 0.62, best) * gap;
      return Surf(mix(mix(sand, tone, gap), mean, far), 0.8, vec3f(lean(dome) * (1.0 - far), 1.0), 0.0, vec3f(0.0), CLS_STD, mix(mix(0.75, 1.0, gap), 0.94, far), mix(mix(0.66, 1.0, gap), 0.88, far));
    }
    default: { // dark green asphalt with a pale band that winds through between the pillars, and discs of dull red
      let t = pbr(T_asphalt, p, dx, dy, 0.0); let c = p - vec2f(-1594.0, 584.0); let l = c.y - 9.0 * sin(c.x * 0.145 + 0.6) - 1.5 * sin(c.x * 0.41); let w = max(fp, 0.02); let half_ = 2.6 + 1.3 * sin(c.x * 0.23 + 2.0); let band = 1.0 - smoothstep(half_ - w, half_ + w, abs(l) * 0.72); var disc = 0.0;
      disc = max(disc, 1.0 - smoothstep(3.1 - w, 3.1 + w, length(c - vec2f(-11.5, 9.0)))); disc = max(disc, 1.0 - smoothstep(2.3 - w, 2.3 + w, length(c - vec2f(-3.4, -13.0)))); disc = max(disc, 1.0 - smoothstep(2.7 - w, 2.7 + w, length(c - vec2f(8.2, 15.5)))); disc = max(disc, 1.0 - smoothstep(2.0 - w, 2.0 + w, length(c - vec2f(13.5, -9.5)))); disc = max(disc, 1.0 - smoothstep(1.7 - w, 1.7 + w, length(c - vec2f(-14.5, -20.0))));
      let worn = smoothstep(0.45, 0.8, fbm2(p * 1.3) * 0.6 + vnoise(p * 9.0) * 0.4); let coat = mix(mix(vec3f(0.034, 0.058, 0.054), vec3f(0.36, 0.45, 0.45), band), vec3f(0.115, 0.052, 0.047), disc);
      return Surf(mix(coat, vec3f(0.085, 0.084, 0.082), 0.32 * worn) * mix(vec3f(1.0), t.tint, 0.7) * (0.85 + 0.3 * fbm2(p * 0.3)), max(t.rough - 0.06, 0.64), vec3f(t.n, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao);
    }
  }
}
/** Leaves on the ground: many in autumn, hardly any in summer, most of them where wind and water leave them. */
fn fallen(s0: Surf, p: vec2f, e: vec2f, much: f32, fp: f32) -> Surf {
  let season = frame.misc.z; let autumn = season > 1.5 && season < 2.5; let amt = much * select(select(0.008, 0.0, season > 2.5), 0.42, autumn); if (amt < 0.002) { return s0; }
  var s = s0; let nook = max(smoothstep(0.9, 0.05, abs(e.x)), smoothstep(0.9, 0.0, e.y)); let drift = smoothstep(0.35, 0.75, vnoise(p * 0.31 + 3.0)); let chance = sat(amt * (0.12 + 0.9 * drift) * (0.45 + 1.9 * nook));
  let far_ = smoothstep(0.02, 0.05, fp); var cover = chance * 0.26; var tone = select(vec3f(0.11, 0.105, 0.035), vec3f(0.27, 0.145, 0.04), autumn);
  if (far_ < 1.0) {
    var hit = 0.0; var under = 0.0; var col = tone; var n = vec2f(0.0);
    for (var l = 0u; l < 2u; l++) {
      let g = p / (0.19 - 0.05 * f32(l)) + f32(l) * 13.7; let c = floor(g); let h = hashU3(u32(i32(c.x) + 60000), u32(i32(c.y) + 60000), l); if (uf(h) > chance) { continue; }
      let a = hash1(h, 1u) * TAU; let d = vec2f(cos(a), sin(a)); let o0 = g - c - 0.5 - (vec2f(hash1(h, 2u), hash1(h, 3u)) - 0.5) * 0.24; let o = vec2f(dot(o0, d), dot(o0, vec2f(-d.y, d.x))) / (0.26 + 0.12 * hash1(h, 4u)); let R = length(o); if (R > 1.35) { continue; }
      // maples have five pointed lobes, the other half of the trees plain oval leaves; both dry up and curl along the middle rib
      let t = abs(atan2(o.y, o.x)); let lobe = abs(fract(t / 1.02 + 0.5) - 0.5) * 2.0; let maple = mix(1.0, 0.52, smoothstep(1.4, 2.6, t)) * (1.0 - 0.60 * pow(lobe, 0.75)) + 0.05 * step(0.5, fract(lobe * 2.5)); let oval = 0.50 * sqrt(max(1.0 - sq(cos(t)), 0.0)) + 0.95 * pow(abs(cos(t)), 6.0) + 0.14;
      let q = R / select(maple, oval, hash1(h, 6u) > 0.55); let stem = f32(o.x < -0.2 && o.x > -1.15) * (1.0 - smoothstep(0.02, 0.05, abs(o.y - 0.12 * o.x * o.x))); let k = hash1(h, 5u);
      if (q < 1.0 || stem > 0.5) {
        hit = 1.0; under = 0.0; let vein = smoothstep(0.05, 0.0, abs(o.y)) + 0.6 * smoothstep(0.06, 0.0, abs(lobe) * R) * f32(hash1(h, 6u) <= 0.55);
        col = select(mix(vec3f(0.075, 0.105, 0.022), vec3f(0.15, 0.098, 0.045), k), mix(mix(vec3f(0.40, 0.26, 0.045), vec3f(0.33, 0.105, 0.028), smoothstep(0.2, 0.6, k)), vec3f(0.125, 0.072, 0.036), smoothstep(0.55, 0.95, k)), autumn) * (0.72 + 0.4 * vnoise(o * 3.0 + k * 30.0)) * (1.0 + 0.35 * vein);
        n = (d * o.x * 0.35 + vec2f(-d.y, d.x) * o.y * (0.9 - 1.5 * hash1(h, 7u))) * 1.1;
      } else { under = max(under, smoothstep(1.35, 1.0, q)); }
    }
    s.ao *= 1.0 - 0.45 * under * (1.0 - far_); s.albedo *= 1.0 - 0.3 * under * (1.0 - far_); cover = mix(hit, cover, far_); tone = mix(col, tone, far_); s.n = vec3f(mix(s.n.xy, lean(n), hit * (1.0 - far_) * 0.85), s.n.z);
  }
  s.albedo = mix(s.albedo, tone, cover); s.rough = mix(s.rough, 0.72, cover); return s;
}

/** Crushed stone: grey where it is fresh, darker and browner where it has lain for years. */
fn ballast(p: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  let g = dig(T_ballast, p, 0.045, fp); let t = pbr(T_ballast, g.xy, dx, dy, 0.0); let old = smoothstep(0.3, 0.7, fbm2(p * vec2f(0.035, 0.09))); let c = mix(vec3f(0.118, 0.115, 0.110), vec3f(0.076, 0.069, 0.061), old);
  return Surf(c * t.tint * (0.72 + 0.56 * fbm2(p * 0.4)), t.rough, normalize(vec3f(t.n * 1.4, 1.0)), 0.0, vec3f(0.0), CLS_STD, g.z, t.ao);
}
/** A railway track. d.x = metres from its centre line + 8 for every track before it, d.y = metres along it. */
fn trackSurf(p: vec2f, d: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  let id = floor(d.x / 8.0 + 0.5); let x = d.x - id * 8.0; let ax = abs(x); let seed = u32(id); var s = ballast(p, dx, dy, fp);
  let grime = exp(-sq(x / 0.62)) * (0.35 + 0.6 * vnoise(vec2f(d.y * 0.07, id * 3.7))); let rust = exp(-sq((ax - 0.7525) / 0.2)); // oil in the middle, iron dust along the rails
  s.albedo = mix(s.albedo * (1.0 - 0.55 * grime), vec3f(0.092, 0.058, 0.038), 0.5 * rust);
  // sleepers: creosoted wood, concrete on the rebuilt tracks
  let gap = 0.56; let k = floor(d.y / gap); let h = hashU3(u32(i32(k) + 9000), seed, 5u); let long = boxcov(ax, -2.0, 1.27 + 0.05 * uf(h), fp, 100.0); let on = boxcov(d.y - k * gap, 0.16, 0.40, fp, gap) * long; let near = smoothstep(0.12, 0.02, fp);
  let grain = 0.75 + 0.5 * vnoise(vec2f(x * 2.5 + uf(h) * 90.0, d.y * 55.0)); let wood = mix(vec3f(0.060, 0.049, 0.041), vec3f(0.118, 0.103, 0.090), uf(h)) * mix(1.0, grain, near); let slab = vec3f(0.235, 0.228, 0.212) * (0.85 + 0.25 * uf(h));
  let tie = mix(select(wood, slab, hash1(seed, 9u) < 0.3), s.albedo, 0.45 * rust); let buried = smoothstep(0.62, 0.72, vnoise(p * 1.7)) * 0.7;
  let show = on * (1.0 - buried); s.albedo = mix(s.albedo, tie, show); s.rough = mix(s.rough, 0.86, show); s.n = normalize(mix(s.n, vec3f(0.0, 0.0, 1.0), show * 0.85)); s.ao = mix(s.ao * mix(1.0, 0.82, long * near), 1.0, show);
  // the running surface of the rails is polished by the wheels
  let head = boxcov(ax - 0.7525, -0.036, 0.036, fp, 100.0); s.albedo = mix(s.albedo, vec3f(0.50, 0.485, 0.46), head); s.metal = head; s.rough = mix(s.rough, 0.24, head); if (head > 0.5) { s.n = vec3f(0.0, 0.0, 1.0); }
  gKeep = (1.0 - head) * (0.93 - 0.3 * rust - 0.25 * grime); return s;
}

// ---- snow -----------------------------------------------------------------------------------------------------------
/** Value noise and its slope (yz). */
fn vnoised(p: vec2f) -> vec3f {
  let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); let dw = 6.0 * f * (1.0 - f);
  let a = hash2f(i); let b = hash2f(i + vec2f(1.0, 0.0)); let c = hash2f(i + vec2f(0.0, 1.0)); let d = hash2f(i + vec2f(1.0, 1.0)); let k = a - b - c + d;
  return vec3f(a + (b - a) * w.x + (c - a) * w.y + k * w.x * w.y, dw * vec2f(b - a + k * w.y, c - a + k * w.x));
}
/** a = how much of the spot is covered; worn = driven or trodden flat, slush = half melted, bank = shovelled aside. slope = of its surface, along world x and z. */
struct Snow { a: f32, worn: f32, slush: f32, bank: f32, grain: f32, slope: vec2f }
fn snowAt(k: u32, p: vec2f, r: RoadAt, wear: vec2f, e: vec2f, fp: f32) -> Snow {
  let c = frame.wx1.x; var o = Snow(0.0, 0.0, 0.0, 0.0, 0.0, vec2f(0.0)); if (c < 0.005) { return o; }
  let q = mat2x2f(0.8, 0.6, -0.6, 0.8) * p; let n1 = vnoised(q * 0.5 + 9.0); let n2 = vnoised(q * 2.1 + 3.0); var n3 = vnoised(q * 7.3 + n2.x * 1.5); let near = smoothstep(0.10, 0.03, fp); n3 = mix(vec3f(0.5, 0.0, 0.0), n3, near); var n4 = vec3f(0.5, 0.0, 0.0); if (fp < 0.025) { n4 = mix(n4, vnoised(q * 27.0 + n3.x * 3.0), smoothstep(0.025, 0.008, fp)); }
  let n = n1.x * 0.32 + n2.x * 0.30 + n3.x * 0.24 + n4.x * 0.14; o.grain = n3.x * 0.65 + n4.x * 0.35; var load = 1.0; let fresh = smoothstep(0.62, 1.0, c);
  switch (k) {
    case 0u, 7u: { // ploughed and salted: open in the wheel tracks, grey ridges between them, a dirty bank in the gutter
      var track = smoothstep(0.14, 0.80, wear.x + (n2.x - 0.5) * 0.24 + (vnoise(vec2f(r.t * 0.05, r.s * 0.7)) - 0.5) * 0.4); var film = 0.55 * smoothstep(0.88, 1.0, c);
      let mid = smoothstep(1.3, 0.8, r.other + 0.35 * n1.x);
      if (mid > 0.0) { // on a junction tyres smear it both ways and in the bends between: slush all over, thinner where many drove
        let d = r.dir; let u = vec2f(dot(p, d), dot(p, vec2f(-d.y, d.x))) + (vec2f(vnoise(p * 0.21 + 60.0), vnoise(p * 0.21 + 90.0)) - 0.5) * 3.4; let k1 = vnoise(vec2f(u.x * 0.10, u.y * 0.95)); let k2 = vnoise(vec2f(u.x * 0.95 + 31.0, u.y * 0.10 + 5.0)); let k3 = vnoise(vec2f((u.x + u.y) * 0.08 + 9.0, (u.x - u.y) * 0.6));
        track = mix(track, smoothstep(0.30, 0.86, max(max(k1, k2) * 0.92, k3) + (n2.x - 0.5) * 0.3 + (n3.x - 0.5) * 0.2), mid); film = mix(film, max(film, 0.42 * smoothstep(0.55, 0.85, c)), mid);
      }
      o.worn = max(track, smoothstep(0.26, 0.09, abs(r.rail)));
      load = 0.8 * mix(0.25, 1.0, smoothstep(0.42, 0.8, c)) * (1.0 - o.worn * (1.0 - film)); o.slush = 1.0 - (0.22 + 0.13 * (1.0 - mid)) * fresh; o.bank = smoothstep(-1.0, -0.5, e.x + (n2.x - 0.5) * 0.4); load = max(load, 1.3 * o.bank);
    }
    case 1u, 6u: { // a trodden way in the middle, what was shovelled away lies along the kerb
      let way = smoothstep(0.7, 1.3, e.x + (n2.x - 0.5) * 0.4) * smoothstep(0.1, 0.65, e.y + (n2.x - 0.5) * 0.3); o.worn = way; load = mix(1.0, 0.37, way); o.bank = (1.0 - way) * step(e.x, 2.0) * step(3.2, e.x + e.y); load = max(load, 1.3 * o.bank); o.slush = way * (1.0 - fresh) * 0.7;
    }
    case 2u: { o.worn = smoothstep(0.40, 0.60, vnoise(p * 0.07 + 4.0) * 0.7 + n1.x * 0.3); load = mix(0.95, 0.50, o.worn); o.slush = o.worn * (1.0 - fresh) * 0.4; }
    case 3u: { load = 1.2; }
    default: { o.worn = 0.5; load = 0.85; }
  }
  // driven snow thins out into slush, on the pavement it breaks off
  let x = c * load; let driven = k == 0u || k == 7u; let v = x * 1.25 - n * 0.8 * (1.0 - min(x, 1.0)); o.a = smoothstep(0.0, select(0.16, mix(0.72, 0.3, o.bank), driven), v); if (driven) { o.slush = max(o.slush, (1.0 - smoothstep(0.35, 1.0, o.a)) * (1.0 - 0.4 * o.bank)); }
  let lumps = mix(mix(vec2f(0.055, 0.045), vec2f(0.050, 0.15), o.worn), vec2f(0.24, 0.26), o.bank); let s = n1.yz * 0.05 + n2.yz * lumps.x + n3.yz * lumps.y + n4.yz * (0.10 + 0.16 * max(o.worn, o.bank)); o.slope = vec2f(0.8 * s.x + 0.6 * s.y, -0.6 * s.x + 0.8 * s.y) * smoothstep(0.25, 0.04, fp); return o;
}
/** Shoe prints of people walking along q.x: how deep (x) and how the snow slopes there (yz). dens = share of the lanes that somebody used. */
fn prints(q: vec2f, dens: f32, salt: u32) -> vec3f {
  let lane = floor(q.y / 0.5); let h = hashU2(u32(i32(lane) + 90000), salt); if (uf(h) > dens) { return vec3f(0.0); }
  let stride = 0.62 + 0.16 * hash1(h, 1u); let x = q.x / stride + hash1(h, 2u) * 9.0; let i = floor(x); let j = hashU2(h, u32(i32(i) + 90000)); let dir = select(-1.0, 1.0, (hash1(h, 3u) < 0.5)); let left = select(-1.0, 1.0, (i32(i) & 1) == 0);
  var o = vec2f(((x - i - 0.5) * stride + (hash1(j, 1u) - 0.5) * 0.08) * dir, q.y - (lane + 0.5) * 0.5 - left * 0.095 - (hash1(j, 2u) - 0.5) * 0.07); if (abs(o.x) > 0.2 || abs(o.y) > 0.1) { return vec3f(0.0); }
  o += (vec2f(vnoise(q * 34.0), vnoise(q * 34.0 + 50.0)) - 0.5) * 0.016; o.y += o.x * (hash1(j, 4u) - 0.5) * 0.4;
  let ball = vec2f(o.x - clamp(o.x, 0.015, 0.088), o.y); let heel = vec2f(o.x - clamp(o.x, -0.105, -0.02), o.y); let a = length(ball) - 0.042; let b = length(heel) - 0.029; let m = sat(0.5 + (b - a) / 0.06); let d = mix(b, a, m) - 0.03 * m * (1.0 - m); if (d > 0.034) { return vec3f(0.0); }
  let v = mix(heel, ball, m); let press = 0.55 + 0.45 * hash1(j, 3u); let side = v / max(length(v), 1e-4) * (smoothstep(-0.020, -0.002, d) * smoothstep(0.012, -0.002, d) - 0.40 * smoothstep(0.006, 0.014, d) * smoothstep(0.034, 0.018, d)) * press;
  let tread = sin(o.x * 390.0) * smoothstep(0.0, -0.012, d) * 0.16; return vec3f(smoothstep(0.006, -0.012, d) * press, (side.x + tread) * dir, side.y);
}
/** Lays the snow on the ground. s.n is the world normal here. */
fn snowOn(s0: Surf, k: u32, p: vec2f, r: RoadAt, wear: vec2f, e: vec2f, fp: f32) -> Surf {
  let c = frame.wx1.x; if (c < 0.005) { return s0; }
  var s = s0; let o = snowAt(k, p, r, wear, e, fp); let fresh = smoothstep(0.62, 1.0, c); var slope = o.slope; var deep = 0.0;
  if (k == 0u) { let salt = 0.75 * smoothstep(0.2, 0.5, c) * (1.0 - o.a); s.albedo *= 1.0 - 0.45 * salt; s.rough = mix(s.rough, 0.34, salt); } // melt water between the ridges
  if (o.a <= 0.0) { return s; }
  if (fp < 0.022 && k > 0u && k < 4u && o.bank < 0.5) { // footprints, along the street or criss-cross
    var a = hash2f(floor(p / 13.0)) * TAU; var dens = select(0.10, 0.45, k == 2u);
    if (k == 1u && min(e.x, 9.0) < 8.0) { let g = vec2f(edgeAt(p + vec2f(0.8, 0.0)).x - edgeAt(p - vec2f(0.8, 0.0)).x, edgeAt(p + vec2f(0.0, 0.8)).x - edgeAt(p - vec2f(0.0, 0.8)).x); a = round(atan2(g.x, -g.y) / 0.19635) * 0.19635; dens = 0.75; }
    let d = vec2f(cos(a), sin(a)); let t = vec2f(-d.y, d.x); let q = vec2f(dot(p, d), dot(p, t)); var f = prints(q, dens, 7u); if (f.x < 0.05 && k < 3u) { let g = prints(vec2f(q.x + q.y * 0.09, q.y - q.x * 0.09) + 0.21, dens * 0.6, 8u); if (abs(g.x) + abs(g.y) > 0.0) { f = g; } }
    let show = smoothstep(0.022, 0.010, fp) * (1.0 - 0.45 * o.worn); deep = f.x * show; slope += (d * f.y + t * f.z) * 1.5 * show;
  }
  let dirt = smoothstep(0.40, 0.72, o.grain * 0.55 + vnoise(p * 1.7 + 30.0) * 0.45) * (1.0 - 0.85 * fresh);
  var white = vec3f(0.86, 0.88, 0.92) * (0.94 + 0.06 * o.grain); white = mix(white, vec3f(0.60, 0.605, 0.62) * (0.72 + 0.5 * o.grain), o.worn * 0.9); white = mix(white, vec3f(0.27, 0.262, 0.25) * (0.65 + 0.8 * o.grain), o.slush * (1.0 - 0.6 * o.bank) * 0.85); white = mix(white, vec3f(0.23, 0.21, 0.18), max(o.bank, 0.25 * o.worn) * dirt * 0.75);
  let g = p * 90.0 + vnoise(p * 23.0) * 5.0; let grit = hash2f(floor(g)); let sand = step(0.93, grit) * smoothstep(0.5, 0.25, length(fract(g) - 0.5)) * smoothstep(0.010, 0.004, fp) * max(o.bank, max(o.worn, o.slush)) * (1.0 - 0.7 * fresh); white *= (1.0 - 0.16 * deep) * (1.0 - 0.6 * sand); let sp = hash2f(floor(p * 420.0)); let glitter = f32(sp > 0.985) * smoothstep(0.02, 0.004, fp) * (1.0 - o.slush);
  s.albedo = mix(s.albedo, white, o.a); s.rough = mix(s.rough, mix(0.62, 0.42, o.slush * 0.8) - 0.3 * glitter, o.a); s.metal *= 1.0 - o.a; s.n = normalize(mix(s.n, normalize(vec3f(-slope.x, 1.0, -slope.y)), sat(o.a * 1.2))); s.ao = mix(s.ao, 1.0 - 0.55 * deep, o.a); s.sun = mix(s.sun, 1.0, o.a); if (o.a > 0.5) { s.cls = CLS_SNOW; } return s;
}

/** Something loose, and how much of it hides the paving below: 1 = all. */
struct Loose { s: Surf, on: f32 }
/** Beach sand, heaped by feet and wind. d.x = metres from its edge, where it thins out over the paving. */
fn sandSurf(p: vec2f, d: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Loose {
  let q = mat2x2f(0.8, 0.6, -0.6, 0.8) * p; let soft = smoothstep(0.16, 0.03, fp); let fine = smoothstep(0.03, 0.008, fp); let a = vnoised(q * 0.45 + 3.0); let b = vnoised(q * 2.3 + a.x * 2.0); let c = vnoised(q * 6.1 + b.x * 2.5 + 40.0); var g = vec3f(0.5, 0.0, 0.0); if (fine > 0.0) { g = mix(g, vnoised(q * 19.0 + c.x * 3.0), fine); }
  let h = a.yz * 0.05 + (b.yz * 0.13 + c.yz * 0.17) * soft + g.yz * 0.13; var slope = vec2f(0.8 * h.x + 0.6 * h.y, -0.6 * h.x + 0.8 * h.y); var deep = 0.0;
  if (fp < 0.022) { // bare feet and shoes, criss-cross and half blown over
    let w = hash2f(floor(p / 11.0) + 7.0) * TAU; let t1 = vec2f(cos(w), sin(w)); let t2 = vec2f(-t1.y, t1.x); let u = vec2f(dot(p, t1), dot(p, t2)); var f = prints(u, 0.62, 17u); if (f.x < 0.05) { let o = prints(vec2f(0.94 * u.x + 0.34 * u.y, 0.94 * u.y - 0.34 * u.x), 0.5, 18u); if (abs(o.x) + abs(o.y) > 0.0) { f = o; } }
    let show = smoothstep(0.022, 0.010, fp) * (0.35 + 0.5 * a.x); deep = f.x * show; slope += (t1 * f.y + t2 * f.z) * show;
  }
  let t = pbr(T_soil, p, dx, dy, 0.0); let tone = a.x * 0.45 + b.x * 0.35 + c.x * 0.2; let grit = hash2f(floor(p * 430.0)); let near = smoothstep(0.005, 0.0015, fp);
  let col = mix(vec3f(0.43, 0.352, 0.24), vec3f(0.61, 0.525, 0.395), tone) * mix(vec3f(1.0), t.tint, 0.22) * (0.9 + 0.2 * mix(0.5, g.x, fine)) * (1.0 + near * (0.42 * grit - 0.21)) * (1.0 - 0.2 * deep);
  let s = Surf(col, 0.92, vec3f(t.n * 0.35 - lean(slope), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, (1.0 - 0.5 * deep) * mix(1.0, 0.72 + 0.4 * (b.x * 0.6 + c.x * 0.4), soft));
  let on = smoothstep(0.3, 0.62, d.x / 0.6 * 1.25 + (b.x - 0.5) * 0.55 + (c.x - 0.5) * 0.4 + (g.x - 0.5) * 0.35);
  return Loose(s, on);
}
/** Crushed stone and earth, rolled flat by lorries: building sites, cleared land, dog runs. d.x as for sand. */
fn gravelSurf(p: vec2f, d: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Loose {
  let t = pbr(T_ballast, p * 2.6, dx * 2.6, dy * 2.6, 0.0); let u = pbr(T_soil, p, dx, dy, 0.0); let a = vnoised(p * 0.16 + 9.0); let b = vnoised(p * 0.9 + a.x * 2.0);
  // pairs of wheel tracks, in every part of the ground in another direction
  let part = p / 38.0; let w = hash2f(floor(part) + 3.0) * TAU; let q = vec2f(cos(w) * p.x + sin(w) * p.y, cos(w) * p.y - sin(w) * p.x); let edge = abs(fract(part) - 0.5); let off = abs(abs(fract((q.y + 1.3 * sin(q.x * 0.11 + w)) / 7.0) * 7.0 - 3.5) - 0.95);
  let rut = smoothstep(0.24, 0.10, off) * smoothstep(0.4, 0.65, vnoise(q * vec2f(0.05, 0.14) + 20.0)) * smoothstep(0.5, 0.38, max(edge.x, edge.y)) * smoothstep(0.3, 0.08, fp); let mud = sat(smoothstep(0.55, 0.85, a.x * 0.75 + b.x * 0.4) + 0.6 * rut);
  let col = mix(vec3f(0.262, 0.238, 0.204) * t.tint, vec3f(0.168, 0.131, 0.095) * u.tint, mud) * (0.8 + 0.4 * b.x); let s = Surf(col, 0.92, vec3f(mix(t.n * 0.8, u.n * 0.7, mud) - lean(a.yz * 0.05 + b.yz * 0.1), 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, mix(t.ao, u.ao, mud) * (1.0 - 0.2 * rut));
  let on = smoothstep(0.3, 0.62, d.x / 0.6 * 1.25 + (b.x - 0.5) * 0.9);
  return Loose(s, on);
}
/** Colour of a lawn before its texture. Whatever grows out of it (src/world/turf.ts) asks here too. x = share of bare soil. */
fn lawnAt(p: vec2f, e: vec2f) -> vec4f {
  let dry = select(0.22, 0.75, frame.misc.z > 2.5 || (frame.misc.z < 0.5 && frame.misc.w < 100.0)); let mown = 0.93 + 0.14 * smoothstep(-0.25, 0.25, sin(p.x * 3.4 + 0.3 * vnoise(p * 0.2))); let clover = smoothstep(0.55, 0.75, fbm2(p * 0.9 + 31.0));
  let patchy = fbm2(p * 0.11); var c = mix(vec3f(0.066, 0.122, 0.024), vec3f(0.165, 0.142, 0.056), sat(dry * (0.35 + 1.1 * patchy))) * mown; c = mix(c, vec3f(0.040, 0.102, 0.022), clover * 0.55); c *= 0.62 + 0.72 * fbm2(p * 0.7);
  // (the lawns north of College Street are looked after, those of the university and of Queen's Park; the one of King's College Circle most of all)
  let trod = smoothstep(0.55, 0.1, min(e.x, e.y)); var bare = smoothstep(0.66, 0.8, fbm2(p * 0.23) + 0.12 * vnoise(p * 2.0) + 0.22 * trod - select(0.13, 0.0, DOWNTOWN && p.y > -1460.0 && !valleyHere(p)));
  if (TENDED.z > 0.0) { bare *= smoothstep(0.95, 1.1, length((p - TENDED.xy) / max(TENDED.zw, vec2f(1.0)))); } return vec4f(c, bare);
}
/** The slopes and the floor of the Don Valley are nobody's lawn: rough grass that yellows in the sun, below the trees old leaves, earth and what grows in the shade. e.y < 0: that far under the trees. */
var<private> gWild: bool = false; /** metres below the streets */ var<private> gBelow: f32 = 0.0; /** How the grass stands there (src/world/sward-map.ts): how much of it is mown, how much is trodden or bare, height of the blades that shade it. */ var<private> gSward: vec3f = vec3f(0.0); /** Height of the bed below the water of the Don, far down where nobody knows. */ var<private> gBed: f32 = -1e3;
fn wildAt(p: vec2f, e: vec2f) -> vec4f {
  let a = fbm2(p * 0.031 + 7.0); let b = fbm2(p * 0.17 + 3.0); let c = vnoise(p * 1.1); let dry = select(0.35, 0.8, frame.misc.z > 2.5 || (frame.misc.z < 0.5 && frame.misc.w < 100.0));
  var open = mix(vec3f(0.050, 0.065, 0.019), vec3f(0.150, 0.128, 0.054), sat(dry * (1.4 * a + 0.8 * b - 0.36))); let tuft = fbm2(p * 0.62 + 19.0); open = mix(open, vec3f(0.030, 0.050, 0.015), smoothstep(0.46, 0.66, b) * 0.8) * (0.52 + 0.85 * c) * (0.76 + 0.44 * smoothstep(0.28, 0.72, tuft));
  let shade = smoothstep(0.9, -1.1, e.y + 3.2 * (b - 0.5) + 1.2 * (c - 0.5)); let green = smoothstep(0.46, 0.62, fbm2(p * 0.42 + 50.0));
  let floor_ = mix(vec3f(0.062, 0.048, 0.030), vec3f(0.032, 0.050, 0.017), select(0.45 + 0.5 * green, 0.0, frame.misc.z > 2.5)) * (0.66 + 0.66 * c); return vec4f(mix(open, floor_, shade), shade * (1.0 - 0.8 * green));
}
fn groundSurf(k: u32, w: vec3f, d: vec2f, dx: vec2f, dy: vec2f, fp: f32) -> Surf {
  let p = w.xz; var s: Surf; var r = RoadAt(0.0, 1e3, 0.0, 1e3, 0u, 0u, 0.0, 1e3, 0.0, 1e3, vec2f(1.0, 0.0), 1.3); var wear = vec2f(0.0); var keep = 1.0; var flat_ = 0.10; var camber = vec2f(0.0);
  var e = vec2f(10.0); if (k < 7u) { e = edgeAt(p); } let island = k < 2u && d.y < -9e3; if (island && k == 0u) { e.x = -d.x; } // islands in the road (src/world/islands.ts): the exact distance around them, plain paving on them
  // The compiler writes a function out in full wherever it is called. So whatever several kinds of ground have in common is called once, here and after the switch.
  if (k == 0u) { r = roadAt(p); wear = wheelWear(r); } else if (k == 7u) { r = gDeck.r; /* (whoever draws the deck has asked deckAt) */ if (r.half_ < 500.0) { wear = wheelWear(r); e.x = abs(r.s) - r.half_ - 0.25; } }
  if (k == 0u && frontStreet(p)) { s = setts(p, dx, dy, wear, fp); } else if (PARKWAY && k == 7u && r.half_ < 500.0) { s = parkwayRoad(p, dx, dy, r, wear, fp); } else if (k == 0u || k == 4u || k == 7u) { s = asphalt(p, dx, dy, r, wear, fp); }
  let stony = d.y > 0.5; var loose: Loose; loose.on = 1.0; if (k == 15u) { if (stony) { loose = gravelSurf(p, d, dx, dy, fp); } else { loose = sandSurf(p, d, dx, dy, fp); } }
  var lay = Lay(p, vec2f(1.0, 0.0), vec2f(0.0, 1.0), true, false);
  if (IN_VALLEY && k == 1u && !island && e.x > 0.0 && e.x < 8.0) { // downtown runs along the lines of the map; here the streets lie as they like, and the slabs with them
    let away = vec2f(edgeAt(p + vec2f(0.7, 0.0)).x - edgeAt(p - vec2f(0.7, 0.0)).x, edgeAt(p + vec2f(0.0, 0.7)).x - edgeAt(p - vec2f(0.0, 0.7)).x); if (dot(away, away) > 0.25) { lay = besides(p, p - normalize(away) * (e.x + 1.5)); }
  }
  if (k == 1u || k == 6u || loose.on < 0.999) { s = walkSurf(p, dx, dy, select(vec2f(select(e.x, 10.0, island), e.y), vec2f(10.0), k == 15u), lay, fp); }
  var litter = 0.0; var strewn = e; // leaves: how many, and where they gather
  switch (k) {
    case 0u: { // carriageway
      if (r.half_ < 500.0) { camber = vec2f(-r.dir.y, r.dir.x) * clamp(r.s / r.half_, -1.0, 1.0) * 0.05 * (1.0 - r.inter); } // it falls from the middle to both sides
      let ts = abs(r.tramS); let slab = 1.35 + 1.5 * r.inter;
      if (ts < slab) { // streetcar track: concrete panels, two rails in rubber, grooves for the flanges
        let t = pbr(T_concrete, p, dx, dy, 0.0); let edge = smoothstep(slab, slab - max(fp, 0.01), ts); let b = pave(select(vec2f(r.tramT, r.tramS + 1.35), p, r.inter > 0.5), select(vec2f(4.5, 2.7), vec2f(3.6), r.inter > 0.5), 0.0, 0.02, 0.03, fp); let h = uf(b.id);
        let grime = 0.55 + 0.75 * fbm2(p * 0.5); let line = exp(-sq((ts - 0.7475) / 0.22)); let streak = 0.82 + 0.36 * vnoise(vec2f(r.tramT * 0.16, r.tramS * 5.0));
        s.albedo = mix(s.albedo, vec3f(0.172, 0.167, 0.157) * t.tint * grime * streak * (0.82 + 0.34 * h) * (1.0 - 0.3 * line) * (1.0 - 0.7 * b.joint), edge); s.rough = mix(s.rough, t.rough - 0.08 - 0.12 * line, edge); s.n = normalize(mix(s.n, vec3f(t.n * 1.1 + lean(tiltOf(b.id, 0.02)), 1.0), edge)); s.ao = mix(s.ao, t.ao * (1.0 - 0.4 * b.joint), edge);
        if (hash1(b.id, 5u) < 0.4 && fp < 0.03) { let c = broken(b.q - select(vec2f(2.25, 1.35), vec2f(1.8), r.inter > 0.5), b.id, 2.4, fp); s.albedo *= 1.0 - 0.7 * c.x * edge; s.ao *= 1.0 - 0.5 * c.x * edge; }
        // The size of a pixel across the rails, not along them: down the street they stay lines. Where a rail is hardly thicker than a pixel it is averaged over a little more than one, or one frame would hit it and the next one miss it
        let nx = vec2f(-r.dir.y, r.dir.x); let ac = max(length(vec2f(dot(dx, nx), dot(dy, nx))), 1e-4); let fr = mix(ac * mix(min(1.35 / finer(), 1.8), 0.7, smoothstep(1.3, 2.1, 0.072 / ac)), fp, smoothstep(0.2, 0.6, r.inter));
        let head = boxcov(r.rail, -0.036, 0.036, fr, 100.0); let rubber = boxcov(r.rail, 0.036, 0.072, fr, 100.0); let groove = boxcov(r.rail, -0.079, -0.036, fr, 100.0); // side by side: rubber on one side, the groove for the flange (in rubber as well) on the other
        // Each by its share of the pixel: what is scattered back and what is mirrored are added up one by one. As a mixture of colours the bright metal would scatter light as well, and a rail would fade the thinner it gets
        let dull = s.albedo * max(1.0 - head - 0.9 * rubber - 0.95 * groove, 0.0) + 0.0162 * rubber + 0.0076 * groove; let shine = vec3f(0.56, 0.55, 0.53) * head; s.albedo = dull + shine; s.metal = shine.g / max(s.albedo.g, 1e-4);
        s.ao = mix(s.ao, 0.3, groove); s.rough = mix(s.rough, 0.2, head); if (head > 0.5) { s.n = vec3f(0.0, 0.0, 1.0); }
      }
      if (e.x > -0.95) { s = gutter(s, p, dx, dy, -e.x, r, fp); }
      litter = 0.5 + 0.6 * smoothstep(0.8, 0.1, -e.x);
    }
    case 1u, 6u: {
      if (k == 6u) { let t = pbr(T_granite, p, dx, dy, 0.9); let j = boxcov(fract(d.x / 2.4) * 2.4, 0.0, 0.012, fp, 2.4); let h = hash2f(vec2f(floor(d.x / 2.4), 4.0)); s = Surf(vec3f(0.37, 0.362, 0.343) * t.tint * (0.8 + 0.32 * h) * (0.75 + 0.4 * vnoise(p * 1.9)) * (1.0 - 0.7 * j), 0.7, vec3f(t.n * 0.4, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0 - 0.4 * j); } // the kerb stone
      else { litter = 1.0; }
    }
    case 2u: { if (d.x > 6.5 && p.x < -1500.0) { // the Bentway: below a roof, so without puddles and nearly without snow
        let style = u32(d.x + 0.25); let rim = style == 9u; gTurn = select(vec2f(cos(d.y), sin(d.y)), vec2f(1.0, 0.0), rim); s = bentwaySurf(style, p, turn(p, gTurn), select((d.x - f32(style)) * 100.0, d.y, rim), turn(dx, gTurn), turn(dy, gTurn), fp); if (rim && frame.misc.z > 2.5) { gKeep = 0.0; return s; }
        s.n = vec3f(lean(turn(lean(s.n.xy), vec2f(gTurn.x, -gTurn.y))), s.n.z); if (style != 11u) { s = soil(s, p, vec2f(10.0), fp); } s = fallen(s, p, vec2f(10.0), 0.12, fp); let tn = s.n; s.n = normalize(vec3f(tn.x, tn.z, -tn.y)); if (style == 7u && openSquare(p) > 0.5) { s = snowOn(s, k, p, r, wear, e, fp); } gKeep = 0.0; return s; }
      gTurn = vec2f(cos(d.y), sin(d.y)); let qd = quayside(p); if (stationSquare(p)) { gTurn = vec2f(1.0, 0.0); s = stationSurf(p, dx, dy, fp); } else if (qd > 2.5 && qd < 17.5) { gTurn = vec2f(1.0, 0.0); s = quaySetts(p, dx, dy, true, fp); } else { let q = turn(p, gTurn); s = plazaSurf(select(u32(d.x + 0.5), 2u, d.x > 5.5 && p.x > -1052.0), q, turn(dx, gTurn), turn(dy, gTurn), fp); } s.n = vec3f(lean(turn(lean(s.n.xy), vec2f(gTurn.x, -gTurn.y))), s.n.z); s = soil(kerbStone(s, p, dx, dy, e.x, lay, fp), p, vec2f(max(e.x, 0.4), e.y), fp); litter = 1.0; }
    case 3u: { let g = dig(T_grass, p, 0.06, fp); let t = pbr(T_grass, g.xy, dx, dy, 0.0); let u = pbr(T_soil, p, dx, dy, 0.0); var wild = 0.0; var rough = vec4f(0.0); var c = vec4f(0.0);
      if (gWild) { let deep = abs(gBelow); wild = smoothstep(0.1, 1.2, deep + sat(deep * 3.0) * (1.1 * (fbm2(p * 0.13 + 31.0) - 0.5) + 0.4 * (vnoise(p * 0.9) - 0.5))); rough = wildAt(p, e); } // where the valley begins the lawn goes over into it bit by bit, not along the edge of a triangle
      if (wild < 1.0 || gSward.x > 0.0) { c = lawnAt(p, e); } rough = mix(rough, vec4f(c.rgb, 0.0), gSward.x); let bare = c.w * (1.0 - wild); c = vec4f(mix(c.rgb, rough.rgb, wild), rough.w * wild);
      let k1 = vnoised(p * 3.3 + 5.0); let k2 = vnoised(p * 9.7); let soft = smoothstep(0.12, 0.03, fp); let clump = k1.x * 0.55 + k2.x * 0.45; // grass grows in cushions
      s = Surf(mix(c.rgb * t.tint * (0.62 + 0.76 * mix(0.5, clump, soft)) * (1.0 - 0.55 * smoothstep(0.5, 0.15, t.h) * smoothstep(0.03, 0.008, fp)), vec3f(0.09, 0.066, 0.045) * u.tint, bare), 0.9, vec3f(t.n * 1.8 - lean(k1.yz * 0.20 + k2.yz * 0.30) * soft * (1.0 - bare), 1.0), 0.0, vec3f(0.0), CLS_STD, mix(g.z, 1.0, bare), t.ao * mix(1.0, 0.55 + 0.6 * clump, soft * (1.0 - bare))); flat_ = 0.3; gFilm = 0.45 * bare; if (gWild) { s.albedo = mix(s.albedo, c.rgb * u.tint * (0.6 + 0.8 * clump), c.w * 0.8); let earth = smoothstep(0.38, 0.72, gSward.y + 0.34 * (k1.x - 0.5) + 0.2 * (k2.x - 0.5)) * wild; s.albedo = mix(s.albedo, vec3f(0.098, 0.079, 0.056) * u.tint * (0.72 + 0.5 * k1.x), earth); let shade = sat(gSward.z * 1.7) * (1.0 - earth); s.albedo *= 1.0 - 0.38 * shade; s.ao *= 1.0 - 0.5 * shade; }
      let f = floor(p * 5.0); let fh = hashU2(u32(i32(f.x) + 9000), u32(i32(f.y) + 9000)); if (fp < 0.03 && frame.misc.z < 1.5 && uf(fh) < 0.05 * smoothstep(0.4, 0.7, vnoise(p * 0.4))) { let o = length(p * 5.0 - f - vec2f(0.2 + 0.6 * hash1(fh, 1u), 0.2 + 0.6 * hash1(fh, 2u))); s.albedo = mix(s.albedo, select(vec3f(0.62, 0.42, 0.02), vec3f(0.6, 0.6, 0.55), hash1(fh, 3u) > 0.6), smoothstep(0.075, 0.05, o + 0.02 * vnoise(p * 160.0))); } // dandelions and daisies
      litter = 1.3; }
    case 4u: { strewn = vec2f(10.0, e.y); s = soil(s, p, strewn, fp); litter = 0.6; }
    case 5u: { let g = dig(T_wood_planks, p, 0.02, fp); let t = pbr(T_wood_planks, g.xy, dx, dy, 0.0); let gap = smoothstep(0.7, 0.4, t.h); s = Surf(vec3f(0.27, 0.215, 0.16) * t.tint * (0.72 + 0.55 * fbm2(p * 0.5)) * (1.0 - 0.6 * gap), t.rough, vec3f(t.n * 1.5, 1.0), 0.0, vec3f(0.0), CLS_STD, g.z, t.ao * (1.0 - 0.4 * gap)); flat_ = 0.22; }
    case 7u: { s = deckWear(s, p, dx, dy, gDeck, fp); flat_ = 0.5; }
    case 8u: { s = ballast(p, dx, dy, fp); flat_ = 0.6; }
    case 15u: { // the paving shows where it lies thin
      let u = s; s = loose.s; if (loose.on < 0.999) { let on = loose.on; s.albedo = mix(mix(u.albedo, s.albedo, 0.3), s.albedo, on); s.rough = mix(u.rough, s.rough, on); s.n = normalize(mix(normalize(u.n), normalize(s.n), on)); s.ao = mix(u.ao, s.ao, on); }
      litter = 0.35; flat_ = select(0.95, 0.35, stony);
    }
    case 13u: { s = trackSurf(p, d, dx, dy, fp); flat_ = 0.6; keep = gKeep; }
    case 9u: { let tt = frame.camPos.w;
      if (gWild) { // the Don: shallow and brown, d = metres down the river and across it
        let q = d; let quick = 0.62; let near = 1.0 - smoothstep(0.03, 0.3, fp); let deep = w.y - gBed - 0.03 - 0.07 * vnoise(p * 1.7) - 0.03 * vnoise(p * 6.3);
        if (deep < 0.0) { s = Surf(vec3f(0.052, 0.041, 0.029) * (0.75 + 0.5 * vnoise(p * 9.0)), 0.58, normalize(vec3f((vnoise(p * 5.0) - 0.5) * 0.5, 1.0, (vnoise(p * 5.0 + 40.0) - 0.5) * 0.5)), 0.0, vec3f(0.0), CLS_STD, 1.0, 0.9); return s; } // wet mud: the water ends in a ragged line, not along the edge of a triangle
        let a = vnoised(q * vec2f(0.5, 1.1) - vec2f(tt * quick, 0.0)); let b = vnoised(q * vec2f(1.7, 3.1) - vec2f(tt * quick * 2.1, 7.0)); let n = (a.yz * 0.011 + b.yz * 0.013 * near) + ringsAt(p, tt, frame.wx0.x) * 0.12 * near; let w2 = n;
        s = Surf(vec3f(0.0), 0.7, vec3f(0.0, 1.0, 0.0), 0.0002, (frame.ambUp.rgb + frame.keyCol.rgb * max(frame.keyDir.y, 0.0) * 0.2) * mix(vec3f(0.100, 0.078, 0.050), mix(vec3f(0.058, 0.050, 0.027), vec3f(0.040, 0.042, 0.023), fbm2(p * 0.04)), smoothstep(0.0, 0.55, deep)), CLS_WATER, 0.0, 0.0); s.n = normalize(vec3f(-w2.x, 1.0, -w2.y)); return s;
      }
      if (frame.misc.z > 2.5) { // winter: the rink
        s = iceSurf(p, 9.0, fp); gKeep = 0.26 * fbm2(p * 0.35); return s;
      }
      let n = vec2f(vnoise(p * 3.0 + tt * 0.9) - 0.5, vnoise(p * 3.0 + 50.0 - tt * 0.8) - 0.5) * 0.10 + ringsAt(p, tt, frame.wx0.x) * 0.12;
      let devo = p.x > 414.0 && p.x < 454.0 && p.y > -1111.0 && p.y < -1071.0; // the pond on Gould Street is a hand deep: its concrete floor shows through, greenish with algae
      let deep = select(vec3f(0.05, 0.10, 0.11), vec3f(0.19, 0.18, 0.075) * (0.7 + 0.6 * fbm2(p * 0.45)), devo);
      s = Surf(vec3f(0.0), 0.7, normalize(vec3f(n, 1.0)), 0.0002, frame.ambUp.rgb * deep, CLS_WATER, 0.0, 0.0); s.n = normalize(vec3f(s.n.x, s.n.z, s.n.y)); return s; }
    default: { let c = floor(p / vec2f(118.0, 96.0)); let q = p - c * vec2f(118.0, 96.0); let road = f32(q.x < 14.0 || q.y < 13.0); let v = fbm2(p * 0.03); s = Surf(mix(mix(vec3f(0.12, 0.13, 0.08), vec3f(0.16, 0.155, 0.145), smoothstep(0.35, 0.6, v)), vec3f(0.075), road), 0.9, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
  }
  if (litter > 0.0) { s = fallen(s, p, strewn, litter, fp); }
  // tangent space (x→+X, y→+Z) to world, Y up
  let tn = s.n; s.n = normalize(vec3f(tn.x, tn.z, -tn.y) + vec3f(camber.x, 0.0, camber.y));
  let pud = puddleAt(p, r, wear, select(flat_, -0.16 * smoothstep(0.7, 0.1, -e.x), k == 0u)) * (1.0 - 0.9 * frame.wx1.x);
  if (pud > 0.0) {
    let rip = ringsAt(p, frame.camPos.w, frame.wx0.x) * smoothstep(0.03, 0.006, fp) * 0.22 + (vec2f(vnoise(p * 5.0 + frame.camPos.w * vec2f(1.3, 0.4)), vnoise(p * 5.0 - frame.camPos.w * vec2f(0.6, 1.1))) - 0.5) * 0.012 * sat(frame.wx1.z * 0.12);
    s.albedo *= mix(1.0, 0.42, pud); s.rough = mix(s.rough, 0.02, smoothstep(0.25, 0.7, pud)); s.metal *= 1.0 - pud; s.n = normalize(mix(s.n, vec3f(rip.x, 1.0, rip.y), smoothstep(0.2, 0.65, pud))); s.ao = mix(s.ao, 1.0, pud);
  }
  if (k < 5u || k == K_DECK || k == K_SAND) { s = snowOn(s, k, p, r, wear, e, fp); keep = 0.0; }
  s.emissive = select(vec3f(0.0), s.albedo * vec3f(1.0, 0.80, 0.58) * 0.022 * frame.sunDir.w, k == K_DECK); gKeep = keep; return s; // (the expressway glows a little between its lamps, from all the headlights)
}
