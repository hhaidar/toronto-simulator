// Vehicles in a mirror. Rays only know them as boxes, and whoever looks into a mirror wants to see who comes up behind: a body, a cabin with its windows,
// lamps and wheels, painted onto two boxes. Needs cars.wgsl and hit.wgsl.

/** Entry into a box around the origin, or -1; `n` = the axis it came through. */
fn boxIn(o: vec3f, r: vec3f, lo: vec3f, hi: vec3f, n: ptr<function, i32>) -> f32 {
  let inv = 1.0 / select(r, vec3f(1e-6), abs(r) < vec3f(1e-6)); let t0 = (lo - o) * inv; let t1 = (hi - o) * inv; let tn = min(t0, t1); let tf = max(t0, t1);
  let a = max(max(tn.x, tn.y), tn.z); if (a <= 0.0 || a >= min(min(tf.x, tf.y), tf.z)) { return -1.0; }
  *n = select(select(2, 1, tn.y >= tn.z), 0, tn.x >= max(tn.y, tn.z)); return a;
}
/** What the skin of a vehicle looks like at `q` (its own axes, looking along -z, y from the underside), met through `axis`. `e` = half width, height, half length. */
fn carSkin(q: vec3f, axis: i32, cabin: bool, e: vec3f, paint: vec3f, lamps: u32, world: vec3f, nw: vec3f, rd: vec3f) -> vec3f {
  let tall = e.y > 1.75; let h = q.y / e.y; let u = abs(q.x) / e.x; let front = axis == 2 && q.z < 0.0; let back = axis == 2 && q.z > 0.0; let night = frame.sunDir.w;
  var a = paint; var glow = vec3f(0.0); var shine = 0.05;
  if (cabin || (tall && h > 0.5)) { // windows all round, posts at the corners, the roof in the colour of the body
    let l = abs(q.z) / e.z; let pane = select(h > 0.6 && h < 0.92 && fract(l * 2.2) > 0.12, h > 0.56 && h < 0.93 && u < 0.86, axis == 2) && axis != 1;
    if (pane && !(tall && back)) { a = vec3f(0.12); shine = mix(0.12, 0.3, sat((h - 0.56) * 3.0)); }
  } else if (front) {
    if (h > 0.3 && h < 0.44 && u > 0.6 && u < 0.93) { let lens = u > 0.67 && u < 0.86; a = vec3f(select(0.2, 0.8, lens)); if (lens && (lamps & 1u) != 0u) { glow = vec3f(1.0, 0.95, 0.86) * mix(2.2, 5.0, night); } }
    else if (h > 0.14 && h < 0.36 && u < 0.56) { a = vec3f(0.14); }
  } else if (back && h > 0.34 && h < 0.5 && u > 0.62 && u < 0.95) { a = vec3f(0.55, 0.1, 0.1); glow = vec3f(1.0, 0.05, 0.03) * select(select(0.0, 0.35, (lamps & 1u) != 0u), 2.2, (lamps & 2u) != 0u); }
  if (axis != 1 && h < 0.13) { a = vec3f(0.14); shine = 0.0; }
  let r = reflect(rd, nw); return litDiffuse(a * a * mix(0.45, 1.0, smoothstep(0.08, 0.4, h)), world, nw, 0.8) + skyAt(vec3f(r.x, abs(r.y) + 0.05, r.z), 4.0) * shine + glow;
}
/** The first vehicle along a ray, walking from cell to cell: its distance or -1, and what it looks like there. */
fn carSeen(ro: vec3f, rd: vec3f, tmax: f32, c: ptr<function, vec3f>) -> f32 {
  let size = 1.0 / uniform.carGrid.z; var far = tmax; var best = -1.0; var at = 0.0;
  for (var k = 0; k < 24 && at < far; k++) {
    let p = ro.xz + rd.xz * (at + 0.02); let base = carCell(p); if (base < 0) { break; }
    for (var i = 0; i < 8; i++) {
      let id = cars[base + (i >> 2u)][i & 3]; if (id == 0xffffffffu) { break; }
      let A = bitcast<vec4f>(cars[id]); let B = bitcast<vec4f>(cars[id + 1u]); let d = ro.xz - A.xz; let e = vec3f(B.z, A.w - A.y, B.w);
      let o = vec3f(d.x * B.x - d.y * B.y, ro.y - A.y, d.x * B.y + d.y * B.x); let r = vec3f(rd.x * B.x - rd.z * B.y, rd.y, rd.x * B.y + rd.z * B.x);
      if (abs(o.x) < e.x + 0.5 && abs(o.z) < e.z + 0.3 && o.y < e.y + 0.4) { continue; } // the one the mirror belongs to
      let tall = e.y > 1.75; var axis = 0; var cabin = false; var t = boxIn(o, r, vec3f(-e.x, 0.0, -e.z), vec3f(e.x, select(e.y * 0.56, e.y, tall), e.z), &axis);
      if (!tall) { var side = 0; let s = boxIn(o, r, vec3f(-e.x * 0.8, e.y * 0.54, -e.z * 0.3), vec3f(e.x * 0.8, e.y, e.z * 0.72), &side); if (s > 0.0 && (t < 0.0 || s < t)) { t = s; axis = side; cabin = true; } }
      if (t <= 0.0 || t >= far) { continue; }
      let D = bitcast<vec4f>(cars[id + 3u]); let q = o + r * t; var n = vec3f(0.0); n[axis] = -sign(r[axis]); if (axis == 2) { let w = q.x / (e.x * select(1.0, 0.8, cabin)); n.x += 1.4 * w * w * w * w * w; } if (axis != 1 && !cabin) { n.y += smoothstep(0.38, 0.56, q.y / e.y) * 0.9; } n = normalize(n); if (cabin && axis == 2) { n = normalize(n + vec3f(0.0, 0.75, 0.0)); }
      far = t; best = t; *c = carSkin(q, axis, cabin, e, D.rgb, u32(D.w), ro + rd * t, vec3f(n.x * B.x + n.z * B.y, n.y, n.z * B.x - n.x * B.y), rd);
    }
    let edge = (floor((p - uniform.carGrid.xy) * uniform.carGrid.z) + select(vec2f(0.0), vec2f(1.0), rd.xz > vec2f(0.0))) * size + uniform.carGrid.xy; let x = (edge - ro.xz) / select(rd.xz, vec2f(1e-6), abs(rd.xz) < vec2f(1e-6)); at = max(min(x.x, x.y), at + 0.05);
  }
  return best;
}
