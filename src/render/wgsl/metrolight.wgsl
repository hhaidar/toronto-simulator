// Light below ground. Lamps hang in straight rows there, and what a row gives to a spot has a closed form: no light map, no noise,
// and people and trains get the same light as the walls. Written by render/metro.ts: numbers, then rows, cars and wells.
var<storage, read> mLight: array<vec4f>; // [0] state (1 stairs, 2 below), rows, cars, wells  [1] radiance where the daylight comes in, as seen from far below
const M_ROW: u32 = 5u;
const M_CAR: u32 = 3u;
/** `room`: lowest and highest spot it lights, how far to the left (negative) and to the right. `ends`: how far beyond both ends, length of a lamp with the gap behind it, that gap. */
struct Row { a: vec3f, w: f32, u: vec3f, len: f32, c: vec3f, down: f32, room: vec4f, ends: vec4f }
fn rowAt(i: u32) -> Row { let k = 2u + i * M_ROW; let a = mLight[k]; let b = mLight[k + 1u]; let c = mLight[k + 2u]; return Row(a.xyz, a.w, b.xyz, b.w, c.xyz, c.w, mLight[k + 3u], mLight[k + 4u]); }
fn rows() -> u32 { return u32(mLight[0].y); }
/** Is this spot lit by the lamps below ground? Everything is once the city above is out of sight; on the stairs only what lies inside of them. */
fn below(P: vec3f) -> bool {
  if (mLight[0].x > 1.5) { return true; } if (P.y > 0.12) { return false; } let n = u32(mLight[0].w); let k = 2u + rows() * M_ROW + u32(mLight[0].z) * M_CAR;
  for (var i = 0u; i < n; i++) { let a = mLight[k + i * 2u]; let b = mLight[k + i * 2u + 1u]; let d = P.xz - a.xy; if (abs(d.x * a.z - d.y * a.w) < b.x && abs(d.x * a.w + d.y * a.z) < b.y && P.y > b.z && P.y < b.w) { return true; } }
  return false;
}
/** A row lights only the room it hangs in, else it would shine through every ceiling. */
fn reach(r: Row, P: vec3f) -> f32 {
  let d = P - r.a; if (P.y < r.room.x || P.y > r.room.y) { return 0.0; } let s = (d.z * r.u.x - d.x * r.u.z) / max(length(r.u.xz), 1e-3); if (s < r.room.z || s > r.room.w) { return 0.0; }
  let l = dot(d, r.u); let past = max(-l, l - r.len); if (past <= 0.0) { return 1.0; } let e = select(r.ends.y, r.ends.x, l < 0.0); return 1.0 - smoothstep(0.35 * e, e + 1e-3, past);
}
/** Light of a row on a surface facing n, as a vector: its product with n is the irradiance. What lies behind the surface is cut off. Integrals of r/|r|^3 and, for flat lamps, of cos r/|r|^3 along the row. */
fn rowIrr(r: Row, P: vec3f, n: vec3f, wrap: f32) -> vec3f {
  var A = r.a - P; var B = A + r.u * r.len; let da = dot(A, n) + wrap; let db = dot(B, n) + wrap; if (da <= 0.0 && db <= 0.0) { return vec3f(0.0); }
  if (da < 0.0) { A = mix(A, B, da / (da - db)); } else if (db < 0.0) { B = mix(B, A, db / (db - da)); }
  let l1 = dot(A, r.u); let l2 = dot(B, r.u); let D = A - r.u * l1; let d2 = max(dot(D, D), 0.09 * r.w * r.w + 1e-4); let d = sqrt(d2); let q1 = 1.0 / (d2 + l1 * l1); let q2 = 1.0 / (d2 + l2 * l2); let i1 = sqrt(q1); let i2 = sqrt(q2);
  let bare = D * ((l2 * i2 - l1 * i1) / d2) + r.u * (i1 - i2);
  let h = max(D.y / sqrt(max(1.0 - r.u.y * r.u.y, 0.05)), 0.0); let flat_ = (D * ((l2 * q2 - l1 * q1) + (atan(l2 / d) - atan(l1 / d)) / d) / d2 + r.u * (q1 - q2)) * (0.5 * h);
  return (bare * (1.0 - r.down) + flat_ * r.down) * (r.w * (1.0 - r.ends.w / max(r.ends.z, 1e-3)));
}
/** The image of a row in a shiny surface, from the point of the row next to the mirrored line of sight. Share of the lamp's own brightness, without Fresnel. */
fn rowSpec(r: Row, P: vec3f, n: vec3f, v: vec3f, nv: f32, a: f32, l: ptr<function, vec3f>) -> f32 {
  let R = reflect(-v, n); let A = r.a - P; let ru = dot(R, r.u); let t = clamp((ru * dot(A, R) - dot(A, r.u)) / max(1.0 - ru * ru, 1e-4), 0.0, r.len); var Q = A + r.u * t; let q0 = length(Q);
  let off = R * max(dot(Q, R), 0.0) - Q; let wide = r.w * mix(1.0, sat(Q.y / q0), r.down); let side = length(off); Q += off * sat(0.48 * wide / max(side, 1e-4)); let q = length(Q); *l = Q / q; let nl = dot(n, *l); if (nl <= 0.0 || (Q.y < 0.0 && r.down > 0.6)) { return 0.0; }
  let lobe = PI * a; let sinu = sqrt(max(1.0 - sq(dot(*l, r.u)), 0.0025)); let size = min(wide / q, lobe) * min(r.len * sinu / q, lobe);
  var c = sat(1.27 * D_GGX(sat(dot(n, normalize(v + *l))), a) * V_Smith(nv, nl, a) * nl * size);
  if (r.ends.w > 0.0) { let f = lobe * q / sinu; let x = fract(t / r.ends.z) * r.ends.z; c *= 1.0 - mix(sat((min(x + 0.5 * f, r.ends.w) - max(x - 0.5 * f, 0.0)) / max(f, 1e-4)), r.ends.w / r.ends.z, smoothstep(0.4, 1.2, f / r.ends.z)); } // single lamps
  return c;
}
/** Irradiance at a spot nobody looks at directly. */
fn rowsAt(P: vec3f, n: vec3f) -> vec3f { var e = vec3f(0.0); for (var i = 0u; i < rows(); i++) { let r = rowAt(i); let k = reach(r, P); if (k > 0.0) { let v = rowIrr(r, P, n, 0.0); e += r.c * (k * (max(dot(v, n), 0.0) + 0.16 * length(v))); } } return e; }
/** Cars of trains, open between sill and window head. Distance to the first one along a ray, or -1; `part`: 0 body, 1 roof. A ray that starts in a car goes out through its windows. */
fn carNear(ro: vec3f, rd: vec3f, tmax: f32, part: ptr<function, i32>) -> f32 {
  let n = u32(mLight[0].z); var best = tmax; var hit = false; let k = 2u + rows() * M_ROW;
  for (var i = 0u; i < n; i++) {
    let a = mLight[k + i * M_CAR]; let b = mLight[k + i * M_CAR + 1u]; let c = mLight[k + i * M_CAR + 2u]; let d = ro - a.xyz; if (dot(d.xz, d.xz) > sq(tmax + b.z + 2.0)) { continue; }
    var o = vec3f(d.x * b.x - d.z * b.y, d.y, d.x * b.y + d.z * b.x); var r = vec3f(rd.x * b.x - rd.z * b.y, rd.y, rd.x * b.y + rd.z * b.x); o.y += o.z * b.w; r.y += r.z * b.w; let inv = 1.0 / select(r, vec3f(1e-6), abs(r) < vec3f(1e-6));
    for (var j = 0; j < 2; j++) {
      let lo = vec3f(-a.w, select(c.x, c.z, j == 1), -b.z); let hi = vec3f(a.w, select(c.y, c.w, j == 1), b.z); let t0 = (lo - o) * inv; let t1 = (hi - o) * inv; let tn = min(t0, t1); let tf = max(t0, t1); let e = max(max(tn.x, tn.y), tn.z); let x = min(min(tf.x, tf.y), tf.z);
      if (e < x && x > 0.0) { let t = select(e, x, e < 0.0); if (e < 0.0 && x < 0.08) { continue; } if (t < best && t > 0.0) { best = t; hit = true; *part = j; } }
    }
  }
  return select(-1.0, best, hit);
}
