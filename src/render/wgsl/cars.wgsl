// Vehicles as plain boxes for rays and lamps: they are not in the BVH, and the depth buffer never shows their undersides.
// Written by Renderer.setBoxes: carGrid.w x carGrid.w cells of two vec4u with up to eight box addresses (0xffffffff = none), then four
// vec4f per box: centre x, underside, centre z, top | cos yaw, sin yaw, half width, half length | front and rear axle along the vehicle, half track, radius of the tyres | colour, bits of the lamps.
var<storage, read> cars: array<vec4u>;
uniform carGrid: vec4f; // corner of the grid, 1 / cell size, cells per side

fn carCell(p: vec2f) -> i32 {
  let c = vec2i(floor((p - uniform.carGrid.xy) * uniform.carGrid.z)); let n = i32(uniform.carGrid.w);
  return select(-1, (c.y * n + c.x) * 2, all(c >= vec2i(0)) && all(c < vec2i(n)));
}
/** Distance to the first vehicle near the start of the ray, or -1. `under` tells whether the ray met its underside. */
fn carHit(ro: vec3f, rd: vec3f, tmax: f32, under: ptr<function, bool>) -> f32 {
  let base = carCell(ro.xz); var best = -1.0; var far = tmax; if (base < 0) { return best; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let B = bitcast<vec4f>(cars[id + 1u]); let d = ro.xz - A.xz;
    let o = vec3f(d.x * B.x - d.y * B.y, ro.y, d.x * B.y + d.y * B.x); let r = vec3f(rd.x * B.x - rd.z * B.y, rd.y, rd.x * B.y + rd.z * B.x);
    let lo = vec3f(-B.z, A.y, -B.w); let hi = vec3f(B.z, A.w, B.w); if (all(o > lo) && all(o < hi)) { continue; } // starts on the vehicle itself
    let inv = 1.0 / select(r, vec3f(1e-6), abs(r) < vec3f(1e-6)); let t0 = (lo - o) * inv; let t1 = (hi - o) * inv; let tn = min(t0, t1); let tf = max(t0, t1);
    let a = max(max(tn.x, tn.y), tn.z); if (a > 0.0 && a < far && a < min(min(tf.x, tf.y), tf.z)) { far = a; best = a; *under = tn.y >= max(tn.x, tn.z) && r.y > 0.0; }
  }
  return best;
}
/** Is a point inside of a vehicle's box? */
fn inCar(p: vec3f, A: vec4f, B: vec4f) -> bool { let d = p.xz - A.xz; return p.y > A.y && p.y < A.w + 0.1 && abs(d.x * B.x - d.y * B.y) < B.z && abs(d.x * B.y + d.y * B.x) < B.w; }
/** For whoever sits in a vehicle: a lamp behind it does not reach a spot inside of it. */
fn shielded(p: vec3f, lamp: vec3f) -> f32 {
  let base = carCell(p.xz); if (base < 0) { return 1.0; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let B = bitcast<vec4f>(cars[id + 1u]); if (!inCar(p, A, B) || !inCar(frame.camPos.xyz, A, B)) { continue; }
    let d = lamp.xz - A.xz; return select(1.0, 0.06, d.x * B.y + d.y * B.x > B.w);
  }
  return 1.0;
}
/** What a vehicle keeps from a spot on the ground. x: share of the light of lamps, which it takes where it stands over it. y: share of the sky that is left, whatever the sun does:
    next to nothing below the body, half at the sill, more and more within a step beside it, and little close to where a tyre stands. */
fn belowCars(p: vec3f) -> vec2f {
  let base = carCell(p.xz); var k = vec2f(0.0, 1.0); if (base < 0) { return k; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let h = A.y - p.y; if (h < -0.35 || h > 1.0) { continue; } // (a slope lifts or sinks the ends of a long one; a road above or below is another matter)
    let B = bitcast<vec4f>(cars[id + 1u]); let d = p.xz - A.xz; let l = vec2f(d.x * B.x - d.y * B.y, d.x * B.y + d.y * B.x); let e = B.zw - abs(l); let m = min(e.x, e.y); if (m < -1.2) { continue; }
    if (h < 0.12 && m > -0.1 && inCar(frame.camPos.xyz, A, B)) { k.x = max(k.x, 0.95 * (1.0 - smoothstep(0.1, 0.6, -h))); continue; } // the seats and the floor around whoever sits in it are not the ground below it; but doors and dashboard keep the street lamps off the floor
    if (h > 0.0) { k.x = max(k.x, smoothstep(-0.1, 0.35, m)); }
    let g = max(h, 0.1); let s = max(1.0 + e / 1.2, vec2f(0.0)); let c = select(0.5 * s * s, 0.5 + 0.5 * e / sqrt(e * e + g * g), e > vec2f(0.0));
    let C = bitcast<vec4f>(cars[id + 2u]); let t = vec2f(abs(abs(l.x) - C.z) - 0.35 * C.w, min(abs(l.y - C.x), abs(l.y - C.y)) - 0.25 * C.w); let q = max(1.0 - length(max(t, vec2f(0.0))) / max(0.9 * C.w, 0.01), 0.0);
    k.y *= (1.0 - 0.94 * c.x * c.y) * (1.0 - 0.8 * q * q);
  }
  return k;
}
/** Is there a vehicle within a step and a half? */
fn nearCar(p: vec2f) -> bool {
  let base = carCell(p); if (base < 0) { return false; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let B = bitcast<vec4f>(cars[id + 1u]); let d = p - A.xz; if (abs(d.x * B.x - d.y * B.y) < B.z + 1.5 && abs(d.x * B.y + d.y * B.x) < B.w + 1.5) { return true; }
  }
  return false;
}
/** Does a spot belong to a vehicle? */
fn onCar(p: vec3f) -> bool {
  let base = carCell(p.xz); if (base < 0) { return false; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let B = bitcast<vec4f>(cars[id + 1u]); let d = p.xz - A.xz; if (p.y > A.y - 0.4 && p.y < A.w + 0.15 && abs(d.x * B.x - d.y * B.y) < B.z + 0.12 && abs(d.x * B.y + d.y * B.x) < B.w + 0.12) { return true; }
  }
  return false;
}
/** How far a ray (o, r) runs through a box, metres. */
fn through(o: vec3f, r: vec3f, lo: vec3f, hi: vec3f, len: f32) -> f32 {
  let inv = 1.0 / select(r, vec3f(1e-6), abs(r) < vec3f(1e-6)); let t0 = (lo - o) * inv; let t1 = (hi - o) * inv; let tn = min(t0, t1); let tf = max(t0, t1); let a = max(max(tn.x, tn.y), max(tn.z, 0.0));
  return select(min(min(tf.x, tf.y), tf.z) - a, -1.0, a > len);
}
/** The shadow that vehicles throw onto the ground beside them in the light of one lamp: the share of it that arrives. Looked for in the depth image, a vehicle is a skin that
    one step meets and the next misses, and beside one's own car, where no frame before helps, that makes a swarm of dots. Below the windows a box, above them a shorter and narrower one. */
fn besideCars(p: vec3f, l: vec3f, len: f32) -> f32 {
  let base = carCell(p.xz); var lit = 1.0; if (base < 0) { return lit; }
  for (var i = 0; i < 8; i++) {
    let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
    let A = bitcast<vec4f>(cars[id]); let h = A.y - p.y; if (h < -0.35 || h > 1.0) { continue; }
    let B = bitcast<vec4f>(cars[id + 1u]); let d = p.xz - A.xz; let o = vec3f(d.x * B.x - d.y * B.y, p.y, d.x * B.y + d.y * B.x); let gap = length(max(abs(o.xz) - B.zw, vec2f(0.0))); if (gap > 1.5) { continue; }
    let r = vec3f(l.x * B.x - l.z * B.y, l.y, l.x * B.y + l.z * B.x); let far = len - 0.4;
    let tall = A.w - A.y; let car = tall < 1.75; let waist = select(A.w, A.y + 0.58 * tall, car); let k = select(1.0, 0.66, car);
    let c = max(through(o, r, vec3f(-B.z, A.y, -B.w), vec3f(B.z, waist, B.w), far), through(o, r, vec3f(-0.84 * B.z, waist - 0.05, -k * B.w), vec3f(0.84 * B.z, A.w, k * B.w), far));
    lit *= (1.0 - 0.9 * smoothstep(0.0, 0.5, c) * (1.0 - smoothstep(0.8, 1.5, gap)));
  }
  return lit;
}
