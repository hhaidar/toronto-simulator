// Two-children-per-node BVH over parallelograms and triangles.
struct BvhNode { lmin: vec3f, l: u32, lmax: vec3f, r: u32, rmin: vec3f, p0: u32, rmax: vec3f, p1: u32 }
// flags: bit 0 = parallelogram, bits 1-3 = kind (0 wall, 1 roof, 2 material mesh), bits 4.. = material id
struct Prim { a: vec3f, flags: u32, e1: vec3f, id: u32, e2: vec3f, aux: u32 }
var<storage, read> bvhNodes: array<BvhNode>;
var<storage, read> bvhPrims: array<Prim>;

struct Hit { t: f32, prim: u32, uv: vec2f }
const NO_HIT: u32 = 0xffffffffu;

fn safeInv(d: vec3f) -> vec3f { return 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); }

// Landmarks stand in the tree as their coarse models, whose walls lie a little in front of recessed windows and doors of the fine ones.
// A ray that starts there must get out: the back of a landmark's wall does not count within the first steps, or the glass mirrors black.
// Glass with people behind it (`aux` of a landmark, see landmarkPrims) lets everything out: the sun shines into the CN Tower.
fn blocks(flags: u32, aux: u32, t: f32, det: f32) -> bool { return det > 0.0 || ((flags >> 1u) & 7u) != 2u || (t > 1.5 && aux != 1u); }

// Boxes and faces are fetched whole: what is asked for only where it is needed has to be waited for once more at every step.
fn traceClosest(ro: vec3f, rd: vec3f, tmax: f32) -> Hit {
  var hit = Hit(tmax, NO_HIT, vec2f(0.0));
  let inv = safeInv(rd); let oi = ro * inv;
  var stack: array<u32, 28>; var sp = 0; var cur = 0u;
  for (var guard = 0u; guard < 400u; guard++) {
    if ((cur & 0x80000000u) == 0u) {
      let nd = bvhNodes[cur];
      let a0 = nd.lmin * inv - oi; let a1 = nd.lmax * inv - oi;
      let b0 = nd.rmin * inv - oi; let b1 = nd.rmax * inv - oi;
      let an = min(a0, a1); let af = max(a0, a1); let bn = min(b0, b1); let bf = max(b0, b1);
      let tl = max(max(an.x, an.y), max(an.z, 0.0)); let tr = max(max(bn.x, bn.y), max(bn.z, 0.0));
      let hl = tl <= min(min(af.x, af.y), min(af.z, hit.t)); let hr = tr <= min(min(bf.x, bf.y), min(bf.z, hit.t));
      if (hl && hr) {
        let near = select(nd.r, nd.l, tl <= tr); let far = select(nd.l, nd.r, tl <= tr);
        if (sp < 28) { stack[sp] = far; sp++; }
        cur = near; continue;
      }
      if (hl) { cur = nd.l; continue; }
      if (hr) { cur = nd.r; continue; }
    } else {
      let first = cur & 0x00ffffffu; let n = (cur >> 24u) & 0x7fu;
      for (var i = first; i < first + n; i++) {
        let P = bvhPrims[i]; let e1 = P.e1; let e2 = P.e2;
        let p = cross(rd, e2); let det = dot(e1, p);
        if (abs(det) < 1e-9) { continue; }
        let id = 1.0 / det; let s = ro - P.a; let u = dot(s, p) * id;
        if (u < 0.0 || u > 1.0) { continue; }
        let q = cross(s, e1); let v = dot(rd, q) * id;
        if (v < 0.0 || select(u + v, v, (P.flags & 1u) == 1u) > 1.0) { continue; }
        let t = dot(e2, q) * id;
        if (t > 1e-4 && t < hit.t && blocks(P.flags, P.aux, t, det)) { hit = Hit(t, i, vec2f(u, v)); }
      }
    }
    if (sp == 0) { break; }
    sp--; cur = stack[sp];
  }
  return hit;
}

fn traceAny(ro: vec3f, rd: vec3f, tmax: f32) -> bool {
  let inv = safeInv(rd); let oi = ro * inv;
  var stack: array<u32, 28>; var sp = 0; var cur = 0u;
  for (var guard = 0u; guard < 400u; guard++) {
    if ((cur & 0x80000000u) == 0u) {
      let nd = bvhNodes[cur];
      let a0 = nd.lmin * inv - oi; let a1 = nd.lmax * inv - oi;
      let b0 = nd.rmin * inv - oi; let b1 = nd.rmax * inv - oi;
      let an = min(a0, a1); let af = max(a0, a1); let bn = min(b0, b1); let bf = max(b0, b1);
      let tl = max(max(an.x, an.y), max(an.z, 0.0)); let tr = max(max(bn.x, bn.y), max(bn.z, 0.0));
      let hl = tl <= min(min(af.x, af.y), min(af.z, tmax)); let hr = tr <= min(min(bf.x, bf.y), min(bf.z, tmax));
      if (hl && hr) { if (sp < 28) { stack[sp] = nd.r; sp++; } cur = nd.l; continue; }
      if (hl) { cur = nd.l; continue; }
      if (hr) { cur = nd.r; continue; }
    } else {
      let first = cur & 0x00ffffffu; let n = (cur >> 24u) & 0x7fu;
      for (var i = first; i < first + n; i++) {
        let P = bvhPrims[i]; let e1 = P.e1; let e2 = P.e2;
        let p = cross(rd, e2); let det = dot(e1, p);
        if (abs(det) < 1e-9) { continue; }
        let id = 1.0 / det; let s = ro - P.a; let u = dot(s, p) * id;
        if (u < 0.0 || u > 1.0) { continue; }
        let q = cross(s, e1); let v = dot(rd, q) * id;
        if (v < 0.0 || select(u + v, v, (P.flags & 1u) == 1u) > 1.0) { continue; }
        let t = dot(e2, q) * id;
        if (t > 1e-3 && t < tmax && blocks(P.flags, P.aux, t, det)) { return true; }
      }
    }
    if (sp == 0) { break; }
    sp--; cur = stack[sp];
  }
  return false;
}
