// Rooms as solid things (solid.ts): which triangles can be seen from the street, which places the eye of picture A sees, and how much light leaves the others.
// Appended to trace.wgsl. Here u.size = width of the list that is worked on, u.eye = eye of picture A, u.hide = zones that are left out.
@group(1) @binding(0) var<storage, read_write> tally: array<atomic<u32>>; // two per triangle: how much of the picture it fills, seen from its front and from behind
@group(1) @binding(1) var<storage, read> pts: array<vec4f>;               // places: xyz, w = how far off the surface to begin
@group(1) @binding(2) var<storage, read_write> marks: array<u32>;         // for each of them: 1 = in the picture
@group(1) @binding(3) var<storage, read_write> sums: array<vec4f>;        // light + weight | daylight, times tried

/** Somebody outside, from u.ambient.x to u.ambient.y metres in front of the glass, more often close by; now and then higher up or lower down.
 *  `peer` also looks in through the ends of a hall that are glass: u.ambient.z = 1 the left one, 2 the right one, 3 both; 4 = the hall goes on to both sides, and so does its front. */
fn passer(k: f32) -> vec3f {
  let r = rnd(); var e = vec3f(mix(-9.0, u.room.x + 9.0, rnd()), 1.5 + 0.3 * rnd(), mix(u.ambient.x, u.ambient.y, r * r));
  if (k > 0.95) { e.y = mix(0.4, 7.0, rnd()); } else if (k > 0.8) { e.y = mix(1.8, 3.5, rnd()); } return e;
}
@compute @workgroup_size(8, 8)
fn peer(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(u.size))) { return; } seed = hash2(id.y * u.size + id.x, u.frame * 7919u + 5u); gHide = u.hide;
  var e = passer(rnd()); var p = vec3f(rnd() * u.room.x, rnd() * u.room.y, 0.0); var n = vec3f(0.0, 0.0, 1.0); let ends = u32(u.ambient.z) & 3u; let many = countOneBits(ends); if (u.ambient.z > 3.5) { p.x = (rnd() * 3.0 - 1.0) * u.room.x; e.x += (floor(rnd() * 3.0) - 1.0) * u.room.x; }
  if (many > 0u && rnd() < 0.45 * f32(many)) { // through an end: from in front of it, over to where the front can be seen as well
    let right = ends == 2u || (ends == 3u && rnd() < 0.5); let out = e.z; n = vec3f(select(-1.0, 1.0, right), 0.0, 0.0); p = vec3f(select(0.006, u.room.x - 0.006, right), p.y, -rnd() * u.room.z); e = vec3f(p.x + n.x * out, e.y, mix(-u.room.z - 9.0, 9.0 + 0.6 * out, rnd()));
  }
  let l = length(p - e); let d = (p - e) / l; let w = u32(clamp(-dot(d, n) / (l * l) * select(200.0, 2000.0, u.room.x > 13.3), 1.0, 2000.0)); var ro = p;
  for (var k = 0u; k < 16u; k++) {
    let h = trace(ro, d, 1e9); if (h.tri == 0xffffffffu) { break; } let t = tris[h.tri]; if ((t.mat & GLASSBIT) != 0u) { ro += d * (h.t + 4e-4); continue; }
    atomicAdd(&tally[h.tri * 2u + select(1u, 0u, dot(cross(t.e1, t.e2), d) < 0.0)], w); break;
  }
}
/** Is the way free from a place to the eye of picture A? */
@compute @workgroup_size(8, 8)
fn free(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * u.size + id.x; if (id.x >= u.size || i >= arrayLength(&marks)) { return; } gHide = u.hide; let q = pts[i]; let d = normalize(u.eye - q.xyz); var ro = q.xyz + d * q.w; var ok = 1u;
  let uv = (vec2f((q.x - u.room.x * 0.5), q.y - u.eye.y) * (u.eye.z / (u.eye.z - q.z)) + vec2f(u.room.x * 0.5, u.eye.y)) / u.room.xy; if (any(uv < vec2f(0.001)) || any(uv > vec2f(0.999))) { marks[i] = 0u; return; }
  for (var k = 0u; k < 24u; k++) { let h = trace(ro, d, max((2.2 - ro.z) / d.z, 0.0)); if (h.tri == 0xffffffffu) { break; } if ((tris[h.tri].mat & GLASSBIT) != 0u) { ro += d * (h.t + 4e-4); continue; } ok = 0u; break; }
  // a small piece at the edge of its thing: one step further the picture shows what lies behind it or before it, and that colour must not get onto the piece
  if (ok == 1u && q.w > 0.0045) { let m = max(1.3 * u.room.x / 1536.0 * (1.0 - q.z / u.eye.z), (q.w - 0.004) / 1.5);
    for (var e = 0u; e < 4u; e++) { let s = select(-m, m, (e & 1u) == 0u); let to = q.xyz + select(vec3f(0.0, s, 0.0), vec3f(s, 0.0, 0.0), e < 2u); let rd = normalize(to - u.eye); var at = u.eye + rd * max((2.2 - u.eye.z) / rd.z, 0.0); var far = 1e9;
      for (var k = 0u; k < 24u; k++) { let h = trace(at, rd, 1e9); if (h.tri == 0xffffffffu) { break; } at += rd * (h.t + 4e-4); if ((tris[h.tri].mat & GLASSBIT) != 0u) { continue; } far = distance(at, u.eye); break; }
      if (abs(far - distance(to, u.eye)) > 0.06 + 14.0 * m) { ok = 0u; break; } } }
  marks[i] = ok;
}
/** Light that leaves a place towards the eye of picture A, as if nothing stood in between; if it faces away from there, towards whoever passes by. w < 0: something else is there. */
fn leaving(p: vec3f, n: vec3f, gap: f32, i: u32) -> vec4f {
  var d = normalize(u.eye - p);
  if (dot(n, d) < 0.06) { for (var k = 0u; k < 8u; k++) { d = normalize(vec3f(mix(-6.0, u.room.x + 6.0, rnd()), 1.65, 0.8 + 7.0 * rnd()) - p); if (dot(n, d) > 0.1) { break; } } if (dot(n, d) < 0.05) { d = n; } }
  let ro = p + d * gap; let h = trace(ro, -d, gap * 2.0 + 0.012); if (h.tri == 0xffffffffu) { return vec4f(-1.0); } let t = tris[h.tri]; if ((t.mat & GLASSBIT) != 0u || abs(dot(normalize(cross(t.e1, t.e2)), n)) < 0.3) { return vec4f(-1.0); }
  gSky = 0.0; let c = path(ro, -d, i); if (all(c >= vec3f(0.0)) && all(c < vec3f(1e6))) { return vec4f(c, gSky); } return vec4f(-1.0);
}
/** Triangles: three corners each, w of the first = gap. Every sample counts for the corners as near as it is to them. */
@compute @workgroup_size(8, 8)
fn corners(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * u.size + id.x; if (id.x >= u.size || i * 3u + 2u >= arrayLength(&pts)) { return; } seed = hash2(i, u.frame * 7919u + 29u); let a = pts[i * 3u]; let b = pts[i * 3u + 1u].xyz; let c = pts[i * 3u + 2u].xyz; let n = normalize(cross(b - a.xyz, c - a.xyz));
  for (var s = 0u; s < 8u; s++) {
    let r = sqrt(rnd()); let v = rnd(); let k = vec3f(1.0 - r, r * (1.0 - v), r * v); let L = leaving(a.xyz * k.x + b * k.y + c * k.z, n, a.w, i);
    for (var q = 0u; q < 3u; q++) { sums[(i * 3u + q) * 2u + 1u].y += 1.0; if (L.w >= 0.0) { sums[(i * 3u + q) * 2u] += vec4f(L.rgb, 1.0) * k[q]; sums[(i * 3u + q) * 2u + 1u].x += L.w * k[q]; } }
  }
}
/** Tiles of flat surfaces: corner + gap, one texel to the right, one down. marks[0] = side of a tile in texels, marks[1] = tiles in a row. */
@compute @workgroup_size(8, 8)
fn tiles(@builtin(global_invocation_id) id: vec3u) {
  let side = marks[0]; let row = marks[1]; let t = (id.y / side) * row + id.x / side; if (id.x >= side * row || t * 3u + 2u >= arrayLength(&pts)) { return; } let i = id.y * u.size + id.x; seed = hash2(i, u.frame * 7919u + 43u);
  let o = pts[t * 3u]; let a = pts[t * 3u + 1u].xyz; let b = pts[t * 3u + 2u].xyz; let at = vec2f(id.xy % vec2u(side)) + vec2f(rnd() + rnd(), rnd() + rnd()) - 1.0; let L = leaving(o.xyz + a * at.x + b * at.y, normalize(cross(a, b)), o.w, i);
  sums[i * 2u + 1u].y += 1.0; if (L.w >= 0.0) { sums[i * 2u] += vec4f(L.rgb, 1.0); sums[i * 2u + 1u].x += L.w; }
}
