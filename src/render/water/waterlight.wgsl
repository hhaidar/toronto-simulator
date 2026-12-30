#include "plain"
// Some chips hold no more than 16 pictures ready for one program, and with one more every frame would fail: the rays from here never look down, so the map of the ground stays out.
#define UPWARD
#include "frame"
#include "common"
#include "sky"
#include "texinfo"
#include "rt"
#include "facade"
#include "hit"
#include "shore"
#ifdef WOODS
#include "canopy"
#endif
// Light of the lake: sky, city and sun mirrored by the waves, and the green that comes back from below. Runs at full internal
// resolution for the pixels that lake.wgsl has marked, and adds to the lit image.
var gbA: texture_2d<f32>;
var gbN: texture_2d<f32>;
var gbV: texture_2d<f32>;
var gbDepth: texture_depth_2d;
var shadowTex: texture_2d<f32>;
var volTex: texture_2d<f32>;
var volTexSampler: sampler;
var history: texture_2d<f32>;
var historySampler: sampler;
var skyline: texture_2d<f32>;
uniform skylineBox: vec4f; // x0, z0, 1 / patch size, patches per row

fn worldAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w); }
fn viewZ(d: f32) -> f32 { return frame.camUp.w / max(d, 1e-7); }
fn screenAt(p: vec3f) -> vec3f { return vec3f(p.xy * vec2f(0.5, -0.5) + 0.5, 1.0 / p.z); }

/** Trees, people, lamps and boats are not in the BVH; if the camera sees them, so can the water. xyz = uv and depth, w = distance. */
fn onScreen(ro: vec3f, rd: vec3f, tmax: f32, jit: f32, hit: ptr<function, vec4f>) -> bool {
  let a = frame.viewProj * onLand(ro); var b = frame.viewProj * onLand(ro + rd * tmax); if (b.w < 0.15) { b = frame.viewProj * onLand(ro + rd * (tmax * sat((a.w - 0.15) / (a.w - b.w)))); } // not past the eye
  let sa = vec3f(a.xy / a.w, 1.0 / a.w); let sb = vec3f(b.xy / b.w, 1.0 / b.w); var k = 1.0; let del = sb.xy - sa.xy;
  if (del.x > 1e-6) { k = min(k, (1.0 - sa.x) / del.x); } else if (del.x < -1e-6) { k = min(k, (-1.0 - sa.x) / del.x); }
  if (del.y > 1e-6) { k = min(k, (1.0 - sa.y) / del.y); } else if (del.y < -1e-6) { k = min(k, (-1.0 - sa.y) / del.y); }
  let se = mix(sa, sb, sat(k)); let px = length((se.xy - sa.xy) * frame.res.xy) * 0.5; if (px < 1.5) { return false; } let n = i32(clamp(px * 0.5, 6.0, 18.0)); var before = 0.0;
  for (var i = 0; i < n; i++) {
    let s = (f32(i) + jit) / f32(n); let t = s * mix(0.6, 1.0, s); let q = screenAt(mix(sa, se, t)); let d = textureLoad(gbDepth, vec2i(q.xy * frame.res.xy), 0); let zs = viewZ(d);
    if (d > 0.0 && q.z > zs + 0.02 && q.z < zs + 0.5 + q.z * 0.06) {
      var lo = before; var hi = t;
      for (var j = 0; j < 4; j++) { let m = 0.5 * (lo + hi); let r = screenAt(mix(sa, se, m)); if (r.z > viewZ(textureLoad(gbDepth, vec2i(r.xy * frame.res.xy), 0)) + 0.02) { hi = m; } else { lo = m; } }
      let r = screenAt(mix(sa, se, hi)); let dd = textureLoad(gbDepth, vec2i(r.xy * frame.res.xy), 0); let gap = viewZ(dd);
      if (abs(r.z - gap) < 0.35 + 0.05 * gap) { *hit = vec4f(r.xy, dd, length(worldAt(r.xy, dd) - ro)); return true; }
    }
    before = t;
  }
  return false;
}
fn lastFrame(w: vec3f) -> vec4f {
  let c = frame.prevViewProjU * onLand(w); if (c.w < 0.05) { return vec4f(0.0); } let uv = c.xy / c.w * vec2f(0.5, -0.5) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec4f(0.0); } return vec4f(textureSampleLevel(history, historySampler, uv, 0.0).rgb, 1.0);
}
fn lodOf(cone: f32) -> f32 { return clamp(log2(max(cone, 1e-4) * 1400.0), 0.0, 7.0); }
/** Can a ray from here meet the city at all? `shore` = metres to the nearest quay. See skyline.ts. */
fn meetsCity(p: vec2f, rd: vec3f, shore: f32) -> bool {
  let run = length(rd.xz); let climb = rd.y / max(run, 1e-4); let way = rd.xz / max(run, 1e-4); var t = max(shore, 0.0);
  for (var i = 0; i < 5 && climb * t < 2.1; i++) { let d = shoreAt(p + way * t).x; if (d < 1.0) { return true; } t += d; } // quay walls: step by the distance to the nearest one
  let q = (p - uniform.skylineBox.xy) * uniform.skylineBox.z; let size = vec2f(uniform.skylineBox.w, f32(textureDimensions(skyline).y) / 8.0);
  if (all(q >= vec2f(0.0)) && all(q < size)) {
    let a = u32((atan2(rd.z, rd.x) / TAU + 0.5) * 64.0) & 63u; return climb < textureLoad(skyline, vec2u(q) * 8u + vec2u(a & 7u, a >> 3u), 0).x;
  }
  // farther out: nothing north of the quays is taller than the CN Tower
  if (p.y > QUAYS) { return rd.z < 0.0 && climb * (p.y - QUAYS) / max(-rd.z, 1e-3) * length(rd.xz) < 560.0; } return true;
}
/** Islands and port lands are not in the BVH either: walk to the shore this ray is heading for and take what the last picture shows there. */
fn acrossTheWater(ro: vec3f, rd: vec3f, shore: f32) -> vec4f {
  let run = max(length(rd.xz), 1e-4); let climb = rd.y / run; let way = rd.xz / run; var t = max(shore, 6.0); if (climb * t > 24.0) { return vec4f(0.0); }
  for (var i = 0; i < 14; i++) {
    let d = shoreAt(ro.xz + way * t).x; if (d < 7.0) { let at = t + 5.0; return lastFrame(ro + vec3f(way.x, climb, way.y) * at); }
    t += max(d * 0.98, 10.0); if (climb * t > 24.0 || t > 5200.0) { break; }
  }
  return vec4f(0.0);
}
#ifdef WOODS
/** The same for the Don, which lies between wooded banks: what the camera sees, a bridge or a building, the crowns of the trees, and near the horizon the side of the valley. Without `rays` (the 60 fps preset of phones) bridges and buildings only show where the camera sees them; the crowns come from their map either way. */
fn overTheRiver(ro: vec3f, rd: vec3f, sky: vec3f, pixel: f32, spread: f32, jit: f32, rays: bool) -> vec3f {
  var h = Hit(select(100.0, 900.0, rays), NO_HIT, vec2f(0.0)); if (rays) { h = traceClosest(ro, rd, 900.0); } let tree = crownAhead(ro, rd, min(h.t, 260.0), jit); let reach = min(h.t + 0.5, select(300.0, tree + 9.0, tree > 0.0)); var s: vec4f;
  if (onScreen(ro, rd, reach, jit, &s) && classOf(textureLoad(gbA, vec2i(s.xy * frame.res.xy), 0).a) != 4u) { let c = lastFrame(worldAt(s.xy, s.z)); if (c.a > 0.0) { return min(c.rgb, vec3f(24.0)) - sky; } }
  if (tree > 0.0) { return crownLight(ro + rd * tree) - sky; } if (h.prim != NO_HIT) { return min(shadeRay(h, ro, rd, pixel + spread * 0.7, jit), vec3f(8.0)) - sky; }
  return (crownLight(ro + rd * 40.0) - sky) * smoothstep(0.17, 0.08, rd.y);
}
#endif
/** What stands between the water and the sky along rd; rgb − sky, or nothing. `spread` = half-angle this one ray stands for. */
fn inTheWay(ro: vec3f, rd: vec3f, sky: vec3f, pixel: f32, spread: f32, jit: f32, shore: f32) -> vec3f {
  var h = Hit(3500.0, NO_HIT, vec2f(0.0)); if (meetsCity(ro.xz, rd, shore)) { h = traceClosest(ro, rd, 3500.0); } var s: vec4f;
  if (onScreen(ro, rd, min(h.t + 0.5, 900.0), jit, &s)) { if (s.w < h.t * 0.97 - 1.0 || spread < 0.004) { let c = lastFrame(worldAt(s.xy, s.z)); if (c.a > 0.0) { return min(c.rgb, vec3f(24.0)) - sky; } } }
  var c = vec3f(0.0);
  if (h.prim == NO_HIT) { let far = acrossTheWater(ro, rd, shore); if (far.a <= 0.0) { return vec3f(0.0); } c = min(far.rgb, vec3f(24.0)); } else { c = shadeRay(h, ro, rd, pixel + spread * 0.7, jit); }
  // a thin bright lamp met by one ray in a hundred would only sparkle: share its light out
  let cap = mix(24.0, 1.6, frame.sunDir.w * sat(spread * 40.0)); c *= min(1.0, cap / max(max(c.r, max(c.g, c.b)), 1e-4)); return c - sky;
}

/** Mean of the 2 × 2 pixels that are shaded together. */
fn quadMean(v: vec4f, px: vec2i) -> vec4f { let a = v + dpdxFine(v) * select(-0.5, 0.5, (px.x & 1) == 0); return a + dpdyFine(a) * select(-0.5, 0.5, (px.y & 1) == 0); }

/** clean = what is known exactly, traced = what one ray found, far = how much of it all is lost in the haze of the horizon. */
struct Water { clean: vec3f, traced: vec3f, air: f32, wide: f32, haze: vec3f, far: f32 }
/** Light of one pixel of water. What the traced ray adds is kept apart, because it is the only noisy part. */
fn water(px: vec2i, gn: vec4f) -> Water {
  let uv = (vec2f(px) + 0.5) * frame.res.zw; let P = worldAt(uv, textureLoad(gbDepth, px, 0)); let to = frame.camPos.xyz - P; let dist = length(to); let V = to / dist;
  let N = octDecode(gn.xy); let foam = sat((gn.z - 0.7) / 0.3); let lost = gn.w; let sd = sqrt(lost * 0.5 + 1e-7); let pixel = 2.0 * frame.camFwd.w * frame.res.w; let lit = textureLoad(shadowTex, px, 0).r;
  // the face of the water in this pixel, as a slope along the line of sight and one across it
  let flat = max(length(V.xz), 1e-3); let vh = V.xz / flat; let ch = vec2f(-vh.y, vh.x); let s0 = -N.xz / max(N.y, 0.05); let along = -dot(s0, vh); let across = dot(s0, ch); let k = (V.y / flat + along) / sd;
  // draw a few of the faces hidden in this pixel; all of them mirror the sky, one of them, the likelier the more light it
  // returns, also looks for whatever stands in front of it
  let ro = P + vec3f(0.0, 0.03 + dist * 0.0004, 0.0); let shore = shoreAt(P.xz).x; let count = select(1u, 4u, sd > 0.006); let lod = lodOf(pixel + sd * 0.35); var fm = 0.0; var c = vec3f(0.0); var rd = vec3f(0.0, 1.0, 0.0); var sky = vec3f(0.0);
  let seed = noise2(vec2u(px), frame.count.x, 21u); let turn = noise1(vec2u(px), frame.count.x, 9u); var pick = noise1(vec2u(px), frame.count.x, 14u);
  for (var i = 0u; i < count; i++) {
    let r = sqrt(-2.0 * log(1.0 - fract(seed.x + f32(i) * 0.618034) * 0.9995)); let a = TAU * (turn + f32(i) / f32(count)); let g = vec2f(r * cos(a), r * sin(a));
    let s = -(along + sd * seen(g.x, k)) * vh + (across + sd * g.y) * ch; let m = normalize(vec3f(-s.x, 1.0, -s.y)); let f = 0.02 + 0.98 * pow5(1.0 - sat(dot(V, m)));
    var d = reflect(-V, m); d.y = abs(d.y) + 0.002; d = normalize(d); let l = skyAt(d, lod); // a ray that dips meets the next wave and goes up from there
    c += l * f; fm += f; let share = f / fm; if (pick < share) { pick /= share; rd = d; sky = l; } else { pick = (pick - share) / max(1.0 - share, 1e-4); }
  }
  fm /= f32(count); c /= f32(count); var traced = vec3f(0.0);
  // Keep nearby signs in reflecting pools using only the depth and colour
  // already on screen. Open water still mirrors the sky, sun and moon.
  let lake = textureLoad(gbV, px, 0).w > 0.5; let rays = (frame.count.y & 16u) == 0u || (frame.count.y & 1u) != 0u;
#ifdef WOODS
  // (the map of the shore knows neither the mouth of the river nor the banks and trees around it: there the harbour mirrors like the river, and farther out one pixel after the other goes over)
  if (!lake || distance(P.xz, DON_MOUTH) < 500.0 + 400.0 * turn) { traced = overTheRiver(ro, rd, sky, pixel, sd, seed.y, rays) * fm; } else
#endif
  if (rays) {
    traced = inTheWay(ro, rd, sky, pixel, sd, seed.y, shore) * fm;
  } else if (!lake) {
    var hit: vec4f;
    if (onScreen(ro, rd, 100.0, seed.y, &hit)) {
      let prev = lastFrame(worldAt(hit.xy, hit.z));
      traced = (min(prev.rgb, vec3f(24.0)) - sky) * (fm * prev.a);
    }
  }
  // sun or moon
  let L = frame.keyDir.xyz; let H = normalize(L + V); let nl = max(dot(N, L), 0.0); let nv = max(dot(N, V), 0.02); let nh = sat(dot(N, H)); let a2 = lost + sq(frame.keyDir.w) + 6e-5; let t2 = (1.0 - nh * nh) / max(nh * nh, 1e-4);
  let glint = exp(-t2 / a2) / (PI * a2 * sq(nh * nh)) * V_Smith(nv, max(nl, 0.01), sqrt(a2)) * (0.02 + 0.98 * pow5(1.0 - sat(dot(V, H)))) * nl; let disc = 1.0 - smoothstep(0.78, 0.97, frame.wx2.z); c += frame.keyCol.rgb * lit * disc * min(glint, 900.0); // a closed cloud cover leaves no disc to mirror
  let air = textureSampleLevel(volTex, volTexSampler, uv, 0.0);
  if (lake) { // the lake; pools and basins bring the light of their own floor along
    // light that went in and came back out: green when clear, grey once the wind has stirred up silt and bubbles
    let sun = frame.keyCol.rgb * max(L.y, 0.0) / PI * lit * mix(0.2, 1.0, disc); let murk = exp(-max(shore, 0.0) / 45.0); let stir = smoothstep(4.5, 13.0, frame.wx1.z);
    var body = (frame.ambUp.rgb + sun * 0.7) * mix(mix(vec3f(0.0085, 0.0315, 0.0335), vec3f(0.016, 0.036, 0.028), murk), vec3f(0.0175, 0.0225, 0.0205), stir);
#ifdef WOODS
    // the Don brings its silt along: before its mouth the harbour is as brown as the river, and clears farther out
    body = mix(body, (frame.ambUp.rgb + sun * 0.63) * vec3f(0.049, 0.046, 0.025), exp(-sq(max(distance(P.xz, DON_MOUTH) - 150.0, 0.0) / 330.0)));
#endif
    body += frame.keyCol.rgb * lit * vec3f(0.004, 0.022, 0.017) * sat((P.y - LAKE_Y) * 4.0) * sq(sat(dot(-V.xz, L.xz))); c += body * (1.0 - fm);
    c = mix(c, (sun + frame.ambUp.rgb) * 0.72, foam);
  }
  // far out, water and sky melt into each other
  let far = 1.0 - exp(-pow(dist / 17000.0, 1.7)) * mix(1.0, air.a, smoothstep(500.0, 2600.0, dist)); var haze = vec3f(0.0); if (far > 0.001) { haze = max(skyAt(normalize(vec3f(-V.x, 0.0035, -V.z)), 1.0) * mix(1.0, air.a, 0.35) - air.rgb * 0.4, vec3f(0.0)); }
  let good = finite3(c) && finite3(traced);
  return Water(select(vec3f(0.0), c, good), select(vec3f(0.0), traced * (1.0 - foam), good), air.a, sat(sd * 60.0 - 0.1), haze, far);
}

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let px = vec2i(input.position.xy); let gn = textureLoad(gbN, px, 0); let mine = classOf(textureLoad(gbA, px, 0).a) == 4u && gn.z >= 0.65;
  var w = Water(vec3f(0.0), vec3f(0.0), 0.0, 0.0, vec3f(0.0), 0.0); if (mine) { w = water(px, gn); }
  let m = quadMean(vec4f(w.traced, select(0.0, 1.0, mine)), px); let traced = mix(w.traced, m.rgb / max(m.a, 0.25), w.wide);
  if (!mine) { discard; } // only now, so that all four pixels of the block take part
  o.color = vec4f(mix(clamp(w.clean + traced, vec3f(0.0), vec3f(20000.0)) * w.air, w.haze, w.far), 0.0); return o;
}
