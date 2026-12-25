#include "frame"
#include "common"
// First half of the temporal upscaling (taa.wgsl), once per pixel of the small picture: colours as bright as they appear, and how the thing each pixel shows has moved.
// There are two to nine times as many pixels in the large picture, and each of them reads nine of these.
var hdr: texture_2d<f32>; // alpha: how much the sun on this spot has just changed
var gbV: texture_2d<f32>;
var gbN: texture_2d<f32>;
var gbDepth: texture_depth_2d;
var<storage, read> expo: array<vec4f, 2>;
var outTex: texture_storage_2d<rgba16float, write>; // brightness and two colours, alpha as it was
var moveTex: texture_storage_2d<rgba16float, write>; // motion; distance in the last frame, 0 for the sky; 1 + how much of a mirror it is, + 2 for what is seen through glass (and leaves), + 4 if something nearer hid it in the last frame, below 0 if it moves on its own (then a quarter of its own way in pixels stands in place of the mirror)
var nearTex: texture_storage_2d<r32float, write>; // how near the nearest of the nine pixels around it is, below 0 if that moves on its own; for the next frame
uniform opt: vec4f; // , gain of the film
uniform tuneD: vec4f; // roughness up to which level ground counts as a mirror, and from which on it does not; how far the mirror goes
uniform tuneE: vec4f; // how much nearer a neighbour has to be before its motion counts
/** Did a bar of the window, or something in the room that stands nearer, hide this spot behind the glass in the last frame? Depth cannot tell, it is that of the wall for all of them; the motion can:
    what is nearer shifts further, so what hid it lies now somewhere along `way`, and at its very end if it belongs to the wall. All in pixels of the small picture. */
fn hid(p: vec2i, vel: vec2f, way: vec2f) -> bool {
  let rs = frame.res.xy; let top = vec2i(rs) - 1; let old = vec2f(p) - vel; let far = 0.6 * dot(way, way); let e = vec2i(round(vec2f(p) + way)); let h = vec2i(round(vec2f(p) + way * 0.4));
  // the wall itself, one pixel wider because the edge of what is remembered is soft
  let s0 = textureLoad(gbV, clamp(e, vec2i(0), top), 0).xy * rs; let s1 = textureLoad(gbV, clamp(e - vec2i(1, 0), vec2i(0), top), 0).xy * rs; let s2 = textureLoad(gbV, clamp(e + vec2i(1, 0), vec2i(0), top), 0).xy * rs; let s3 = textureLoad(gbV, clamp(e - vec2i(0, 1), vec2i(0), top), 0).xy * rs; let s4 = textureLoad(gbV, clamp(e + vec2i(0, 1), vec2i(0), top), 0).xy * rs;
  // things in the room: one step from the glass inwards, one from half way
  let s5 = textureLoad(gbV, clamp(h, vec2i(0), top), 0).xy * rs; let q6 = round(old + s0); let q7 = round(old + s5); let s6 = textureLoad(gbV, clamp(vec2i(q6), vec2i(0), top), 0).xy * rs; let s7 = textureLoad(gbV, clamp(vec2i(q7), vec2i(0), top), 0).xy * rs;
  let wall = max(max(dot(s0 - vel, way), max(dot(s1 - vel, way), dot(s2 - vel, way))), max(dot(s3 - vel, way), dot(s4 - vel, way))) > far;
  let hit = vec3<bool>(all(abs(old + s5 - vec2f(h)) < vec2f(1.0)), all(abs(old + s6 - q6) < vec2f(1.0)), all(abs(old + s7 - q7) < vec2f(1.0))) & (vec3f(dot(s5 - vel, way), dot(s6 - vel, way), dot(s7 - vel, way)) > vec3f(max(0.6 * length(way), 0.1 * far)));
  return wall || any(hit);
}
/** The same behind a pane that drives along. How it moves is not known, only that all that belongs to it shifts along `way`, the more the nearer: three looks along it, and from each to where that would have come from. */
fn hidRiding(p: vec2i, vel: vec2f, way: vec2f) -> bool {
  let rs = frame.res.xy; let top = vec2f(rs) - 1.0; let old = vec2f(p) - vel; let least = 0.6 * length(way); var hit = false;
  for (var i = 0; i < 3; i++) {
    let a = clamp(round(vec2f(p) + way * vec3f(0.25, 0.8, 2.0)[i]), vec2f(0.0), top); let s = textureLoad(gbV, vec2i(a), 0).xy * rs; let b = clamp(round(old + s), vec2f(0.0), top); let r = textureLoad(gbV, vec2i(b), 0).xy * rs;
    hit = hit || (all(abs(old + s - a) < vec2f(1.0)) && dot(s - vel, way) > least) || (all(abs(old + r - b) < vec2f(1.0)) && dot(r - vel, way) > least);
  }
  return hit;
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = vec2i(id.xy); let rs = vec2i(frame.res.xy); if (any(p >= rs)) { return; }
  let t = textureLoad(hdr, p, 0); let c = clamp(t.rgb, vec3f(0.0), vec3f(2e4)) * expo[0].x * uniform.opt.y; textureStore(outTex, p, vec4f(toYCoCg(c / (1.0 + lum(c))), t.a));
  // outlines move with whatever is nearer, everything else as it was measured
  let z0 = textureLoad(gbDepth, p, 0); var z = z0 * (1.0 + uniform.tuneE.x); var q = p;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let o = clamp(p + vec2i(i, j), vec2i(0), rs - 1); let d = textureLoad(gbDepth, o, 0); if (d > z) { z = d; q = o; } } }
  if (all(q == p)) { z = z0; }
  let near = select(frame.camUp.w / max(z, 1e-9), 1e9, z <= 0.0);
  // where the camera's own way would have put it
  var gv = textureLoad(gbV, q, 0); let su = (vec2f(q) + 0.5) * frame.res.zw; let f = frame.invViewProj * vec4f(su.x * 2.0 - 1.0, 1.0 - su.y * 2.0, max(z, 1e-5), 1.0);
  let h = frame.prevViewProjU * vec4f(f.xyz / f.w + select(vec3f(0.0), frame.prevEye.xyz - frame.eye.xyz, z <= 0.0), 1.0); let still = su - frame.jitter.xy - (h.xy / h.w * vec2f(0.5, -0.5) + 0.5);
  if (z <= 0.0) { textureStore(moveTex, p, vec4f(still, 0.0, 1.0)); textureStore(nearTex, p, vec4f(near)); return; }
  // the bars of a window are as near as its glass, as far as the depth knows: beside them the picture moves with the bar, and what they have just uncovered has nothing to remember
  var behind = 2.0 * f32(gv.w < 0.0); var way = (still - gv.xy) * frame.res.xy; let rides = abs(gv.w + 0.998046875) < 0.0002; // (RIDING in gbuffer.wgsl)
  if (rides) { let r = frame.invViewProj * vec4f(su.x * 2.0 - 1.0, 1.0 - su.y * 2.0, 1e-5, 1.0); let k = frame.prevViewProjU * vec4f(r.xyz / r.w + frame.prevEye.xyz - frame.eye.xyz, 1.0); way = (gv.xy - (su - frame.jitter.xy - (k.xy / k.w * vec2f(0.5, -0.5) + 0.5))) * frame.res.xy; }
  var lent = false; if (gv.w < 0.0 && all(q == p) && dot(way, way) > 0.25) {
    let l = max(p - 1, vec2i(0)); let r = min(p + 1, rs - 1); let n1 = textureLoad(gbV, vec2i(l.x, p.y), 0); let n2 = textureLoad(gbV, vec2i(r.x, p.y), 0); let n3 = textureLoad(gbV, vec2i(p.x, l.y), 0); let n4 = textureLoad(gbV, vec2i(p.x, r.y), 0);
    let d = vec4f(textureLoad(gbDepth, vec2i(l.x, p.y), 0), textureLoad(gbDepth, vec2i(r.x, p.y), 0), textureLoad(gbDepth, vec2i(p.x, l.y), 0), textureLoad(gbDepth, vec2i(p.x, r.y), 0));
    let ahead = select(vec4f(-1e9), (vec4f(n1.x, n2.x, n3.x, n4.x) - gv.x) * way.x * frame.res.x + (vec4f(n1.y, n2.y, n3.y, n4.y) - gv.y) * way.y * frame.res.y, d > vec4f(z0 * 0.97)); let m = max(max(ahead.x, ahead.y), max(ahead.z, ahead.w));
    if (m > 0.35 * length(way)) { let own = gv.xy; gv = select(select(select(n4, n3, ahead.z == m), n2, ahead.y == m), n1, ahead.x == m); way = select(way - (gv.xy - own) * frame.res.xy, way + (gv.xy - own) * frame.res.xy, rides); behind = 2.0 * f32(gv.w < 0.0); lent = !rides; }
    if (dot(way, way) > 0.25) { var gone = false; if (rides) { gone = hidRiding(p, gv.xy * frame.res.xy, way); } else { gone = hid(p, gv.xy * frame.res.xy, way); } if (gone) { behind = 4.0; } }
  }
  let own = length((gv.xy - still) * frame.outRes.xy); let moves = !lent && (gv.w >= 0.0 || rides) && own > 0.05 + min(0.3, length(still * frame.outRes.xy) * 0.1); // leaves in the wind do not count
  textureStore(nearTex, p, vec4f(select(near, -near, moves)));
  // on wet ground and water the picture is a reflection, and that wanders with every lamp: there the present counts
  let g = textureLoad(gbN, p, 0); let mirror = uniform.tuneD.z * (1.0 - smoothstep(uniform.tuneD.x, uniform.tuneD.y, g.z)) * smoothstep(0.9, 0.97, octDecode(g.xy).y);
  textureStore(moveTex, p, vec4f(gv.xy, clamp(select(h.w, min(h.w, near), moves), 1e-3, 3e4), select(1.0 + mirror + behind, -(1.0 + min(own, 3.9) * 0.25 + behind), moves)));
}
