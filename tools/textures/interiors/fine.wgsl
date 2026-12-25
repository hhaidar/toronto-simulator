// Sharp pictures of rooms that are already traced (tracer.ts refine(), build.ts hd). Light in a room is soft, the detail sits in its surfaces: so the light comes from the
// finished picture, and only the first thing that each ray meets is looked at again, twice as finely. Seconds instead of minutes, and print, labels and edges come out crisp.
// Appended to trace.wgsl. Here u.size = width of the picture that is worked on, u.clampI = exposure of the finished picture, u.maxBounce = its width, u.ambient = light that falls on a thing in this room, in the middle of all.
@group(1) @binding(0) var<storage, read> old: array<vec4f>;          // finished picture, turned back into light
@group(1) @binding(1) var<storage, read_write> low: array<vec4f>;    // for each of its pixels: reflectance + count | glow + samples on the surface in the middle | that surface: place, met at all | direction
@group(1) @binding(2) var<storage, read_write> light: array<vec4f>;  // finished picture without its patterns, w = how far it can be trusted there
@group(1) @binding(3) var<storage, read_write> sharp: array<vec4f>;  // the new picture, toned, + count

struct First { p: vec3f, hit: bool, n: vec3f, a: vec3f, e: vec3f }
/** What a ray from the eye meets behind all panes of glass: place, direction, how much light it sends back, what it glows by itself. */
fn first(ro0: vec3f, rd: vec3f) -> First {
  var r = First(vec3f(0.0), false, vec3f(0.0, 0.0, 1.0), vec3f(0.0), vec3f(0.0)); var ro = ro0; var T = vec3f(1.0);
  for (var k = 0u; k < 24u; k++) {
    let h = trace(ro, rd, 1e9); if (h.tri == 0xffffffffu) { break; }
    let s = surface(h, ro, rd); r.e += T * s.emit * u.clampI;
    // a pane mirrors a little of the room, which is about a third as bright as white paper
    if ((s.flags & GLASS) != 0u) { let c = abs(dot(s.n, rd)); let f = 0.04 + 0.96 * pow(1.0 - c, 5.0); let R = 2.0 * f / (1.0 + f); r.a += T * R * 0.35; T *= s.base * (1.0 - R); ro = s.p - s.ng * 4e-4; continue; }
    let a = attrs[h.tri]; var n = normalize(oct(a.n0) * (1.0 - h.u - h.v) + oct(a.n1) * h.u + oct(a.n2) * h.v); if (dot(n, rd) > 0.0) { n = -n; }
    r.p = s.p; r.n = n; r.hit = true; if ((s.flags & LAMP) != 0u) { break; }
    let F = fresnel(mix(vec3f(0.04), s.base, s.metal), clamp(dot(s.n, -rd), 1e-3, 1.0), max(s.rough, 0.02));
    r.a += T * (s.base * (1.0 - F) * (1.0 - s.metal) + F * mix(0.5, 1.0, max(s.rough, s.metal))); break;
  }
  return r;
}
/** Start and direction of the ray through a place in the picture. */
fn aim(px: vec2f, size: vec2f) -> mat2x3f { let uv = clamp(px / size, vec2f(0.0004), vec2f(0.9996)); let p = vec3f(uv.x * u.room.x, (1.0 - uv.y) * u.room.y, 0.0); let d = normalize(p - u.eye); return mat2x3f(p + d * (2.2 / d.z), d); }
/** An even spread of samples over a pixel, denser in the middle: -1..1. */
fn spread(i: u32) -> vec2f { seed = hash2(i, 977u); let s = vec2f(rnd(), rnd()); let q = fract(s + f32(u.frame) * vec2f(0.7548776662, 0.5698402910)) * 2.0 - 1.0; return sign(q) * (1.0 - sqrt(1.0 - abs(q))); }
/** Two places closer than this to one plane belong to one surface. */
fn thin(z: f32) -> f32 { return 0.006 - 0.002 * z; }
fn top3(c: vec3f) -> f32 { return max(c.x, max(c.y, c.z)); }

@compute @workgroup_size(8, 8)
fn guide(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2u(u.size, u.size / 2u); if (any(id.xy >= size)) { return; } let i = id.y * size.x + id.x; let o = i * 4u; let mid = vec2f(id.xy) + 0.5; gHide = u.hide;
  if (u.frame == 0u) { let r = aim(mid, vec2f(size)); let f = first(r[0], r[1]); low[o] = vec4f(0.0); low[o + 1u] = vec4f(0.0); low[o + 2u] = vec4f(f.p, select(0.0, 1.0, f.hit)); low[o + 3u] = vec4f(f.n, 0.0); }
  // spread like the samples of the finished picture, in which one row stands for two
  let r = aim(mid + spread(i) * vec2f(0.85, 0.425) + vec2f(0.0, select(-0.25, 0.25, (u.frame & 1u) == 1u)), vec2f(size)); let f = first(r[0], r[1]); let c = low[o + 2u]; let n = low[o + 3u].xyz;
  let on = c.w > 0.0 && f.hit && abs(dot(f.p - c.xyz, n)) < thin(c.z) && dot(f.n, n) > 0.8;
  low[o] += vec4f(f.a, 1.0); low[o + 1u] += vec4f(min(f.e, vec3f(64.0)), select(0.0, 1.0, on));
}

@compute @workgroup_size(8, 8)
fn relight(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2u(u.size, u.size / 2u); if (any(id.xy >= size)) { return; } let i = id.y * size.x + id.x; let k = 1.0 / max(low[i * 4u].w, 1.0);
  let e = low[i * 4u + 1u] * k; let c = old[i].xyz; let P = low[i * 4u + 2u].xyz; let n = low[i * 4u + 3u].xyz; var g = top3(e.xyz);
  // next to its own glow nobody can tell what a thing sends back, least of all at the edges of letters on a screen
  for (var y = -1; y < 2; y++) { for (var x = -1; x < 2; x++) { let q = vec2i(id.xy) + vec2i(x, y); if (q.x < 0 || q.y < 0 || q.x >= i32(size.x) || q.y >= i32(size.y)) { continue; } let j = u32(q.y) * size.x + u32(q.x);
    if (abs(dot(low[j * 4u + 2u].xyz - P, n)) < thin(P.z) && dot(low[j * 4u + 3u].xyz, n) > 0.8) { g = max(g, top3(low[j * 4u + 1u].xyz) / max(low[j * 4u].w, 1.0)); } } }
  light[i] = vec4f(max(c - e.xyz, vec3f(0.0)) / (low[i * 4u].xyz * k + 0.02), (pow(e.w, 4.0) + 1e-4) * clamp(1.0 - 2.0 * g / max(top3(c), 1e-3), 0.0, 1.0));
}

/** Tone curve of develop.ts. For every sample by itself: so the edges of lamps are as clean as all others. */
fn tone(c: vec3f) -> vec3f { let m = top3(c); if (m <= 1e-6) { return max(c, vec3f(0.0)); } let q = c * (select(0.7 + 0.3 * (1.0 - exp(-(m - 0.7) / 0.42)), m, m < 0.7) / m); return mix(q, vec3f(top3(q)), clamp((m - 1.2) * 0.16, 0.0, 0.75)); }

@compute @workgroup_size(8, 8)
fn fine(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2u(u.size, u.size / 2u); if (any(id.xy >= size)) { return; } let i = id.y * size.x + id.x; gHide = u.hide;
  let px = vec2f(id.xy) + 0.5 + spread(i) * 0.75; let r = aim(px, vec2f(size)); let f = first(r[0], r[1]); var c = f.e;
  if (f.hit) {
    // light from those pixels of the finished picture that show the same surface
    let W = i32(u.maxBounce); let H = W / 2; let q = px / vec2f(size) * vec2f(f32(W), f32(H)) - 0.5; let b = vec2i(floor(q)); let al = f.a + 0.02; var sum = vec3f(0.0); var w = 0.0; let tol = 1.0 / thin(f.p.z);
    for (var y = -1; y < 3; y++) { for (var x = -1; x < 3; x++) {
      let g = b + vec2i(x, y); if (g.x < 0 || g.y < 0 || g.x >= W || g.y >= H) { continue; } let j = u32(g.y * W + g.x); let L = light[j]; if (L.w <= 0.0) { continue; }
      let P = low[j * 4u + 2u]; let nd = dot(low[j * 4u + 3u].xyz, f.n); if (P.w == 0.0 || nd <= 0.0) { continue; } let d = q - vec2f(g); let A = low[j * 4u]; let da = dot(abs(A.xyz / A.w + 0.02 - al), vec3f(1.0));
      let k = exp(-2.0 * dot(d, d) - abs(dot(P.xyz - f.p, f.n)) * tol - da * 1.5) * pow(nd, 8.0) * L.w; sum += L.xyz * k; w += k;
    } }
    if (w < 1e-5) { // too thin for a pixel of its own: whatever surface lies closest
      sum = vec3f(0.0); w = 0.0; for (var y = -3; y < 5; y++) { for (var x = -3; x < 5; x++) {
        let g = b + vec2i(x, y); if (g.x < 0 || g.y < 0 || g.x >= W || g.y >= H) { continue; } let j = u32(g.y * W + g.x); let L = light[j]; let P = low[j * 4u + 2u]; if (P.w == 0.0 || L.w <= 0.0) { continue; } let d = q - vec2f(g);
        let k = (0.02 + max(dot(low[j * 4u + 3u].xyz, f.n), 0.0)) / (0.02 + dot(P.xyz - f.p, P.xyz - f.p)) * exp(-0.2 * dot(d, d)) * L.w; sum += L.xyz * k; w += k;
      } }
      if (w < 1e-7) { sum = u.ambient; w = 1.0; } // the middle of a screen: as much as falls on things in this room on average
    }
    c += al * sum / w;
  }
  sharp[i] += vec4f(tone(c), 1.0);
}
