#include "frame"
#include "common"
// Temporal upscaling after the idea of AMD's FSR 2: every frame is drawn small and shifted by a fraction of a pixel, and each pixel of the
// large picture collects the samples that fell close to it. Its alpha remembers how much it has collected, how much it doubts it, and whether it belongs to something that moves: fine things
// (cables, window frames) are hit by some frames only and seem to come and go, while a real change stays.
#ifdef CAPS_SHADER_F16
alias h1 = f16; alias h3 = vec3<f16>; alias h4 = vec4<f16>;
#else
alias h1 = f32; alias h3 = vec3f; alias h4 = vec4f;
#endif
var now: texture_2d<f32>; // the small picture and its motion, see taapre.wgsl
var move_: texture_2d<f32>;
var hist: texture_2d<f32>;
var histSampler: sampler;
var halfPrev: texture_2d<f32>; // z: distance from the camera, last frame, half the inner size; below 0 sky, 0 not known yet
var nearPrev: texture_2d<uff>; // the nearest thing in each pixel of the small picture or beside it, last frame: a twig that the half size missed is in here; below 0: it moves on its own
var<storage, read> expo: array<vec4f, 2>;
var outTex: texture_storage_2d<rgba16float, write>;
uniform opt: vec4f; // reset, gain of the film, frames until the shifts repeat
uniform tuneA: vec4f; // samples a pixel remembers at rest, in motion; width of the sharp samples; softness of the first ones
uniform tuneC: vec4f; // how much the average may differ: in units of the local variation, and of its brightness; how fast doubt follows; when it is enough
uniform tuneD: vec4f; // , , ; 1: shadows that move are followed at once
uniform tuneE: vec4f; // , how quickly memory gets shorter in motion, steepness of the curve the memory is resampled with (-0.5 is Catmull-Rom's and blurs a little with every frame of a walk; -0.62 keeps fine lines as they are); width of the sharp samples in motion (softer: little memory would show the grid of the small picture)
uniform tuneB: vec4f; // slack at rest, in motion; how fast wrong memories fade at rest, in motion
// colours are averaged as bright as they appear, or lamps at night would keep hard edges
fn tm(c: vec3f, ex: f32) -> vec3f { return c * ex / (1.0 + lum(c) * ex); }
fn itm(c: vec3f, ex: f32) -> vec3f { return c / (max(1.0 - lum(c), 0.0015) * ex); }
fn catmull(uv: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(hist)); let sp = uv * size; let t1 = floor(sp - 0.5) + 0.5; let f = sp - t1;
  let k = uniform.tuneE.z; let g = 1.0 - f; let w0 = k * f * g * g; let w3 = k * g * f * f; let w1 = 1.0 + f * f * ((k + 2.0) * f - k - 3.0); let w2 = 1.0 + g * g * ((k + 2.0) * g - k - 3.0);
  let w12 = w1 + w2; let o12 = w2 / w12; let a = (t1 - 1.0) / size; let b = (t1 + 2.0) / size; let m = (t1 + o12) / size;
  var r = vec3f(0.0);
  r += textureSampleLevel(hist, histSampler, vec2f(m.x, a.y), 0.0).rgb * (w12.x * w0.y);
  r += textureSampleLevel(hist, histSampler, vec2f(a.x, m.y), 0.0).rgb * (w0.x * w12.y);
  r += textureSampleLevel(hist, histSampler, m, 0.0).rgb * (w12.x * w12.y);
  r += textureSampleLevel(hist, histSampler, vec2f(b.x, m.y), 0.0).rgb * (w3.x * w12.y);
  r += textureSampleLevel(hist, histSampler, vec2f(m.x, b.y), 0.0).rgb * (w12.x * w3.y);
  let s = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(r / s, vec3f(0.0));
}
/** How far things shift on the screen between two frames because the camera itself has moved: pixels for a thing one metre away, half of it at two metres. */
fn shifts(uv: vec2f) -> f32 {
  let d = frame.eye.xyz - frame.prevEye.xyz; let k = frame.camFwd.w; let n = vec2f((uv.x * 2.0 - 1.0) * frame.camRight.w, 1.0 - uv.y * 2.0) * k;
  return length(vec2f(dot(d, frame.camRight.xyz), dot(d, frame.camUp.xyz)) - n * dot(d, frame.camFwd.xyz)) * frame.outRes.y * 0.5 / k;
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= frame.outRes.xy)) { return; }
  let uv = (vec2f(id.xy) + 0.5) * frame.outRes.zw; let rs = vec2i(frame.res.xy); let ex = expo[0].x * uniform.opt.y;
  // where this pixel lies in the small, shifted picture
  let sp = (uv + frame.jitter.xy) * frame.res.xy; let c0 = vec2i(floor(sp)); let off = vec2f(c0) + 0.5 - sp; let up = frame.outRes.x * frame.res.z;
  // a pixel that knows little takes a soft average of its surroundings, one that knows a lot only samples that hit it (both in one go: a second round over nine kept colours costs a quarter more)
  let mv = textureLoad(move_, clamp(c0, vec2i(0), rs - 1), 0); let speed = length(mv.xy * frame.outRes.xy); let tight = mix(uniform.tuneA.z, uniform.tuneE.w, sat(speed * 0.5)) * up * up; let wide = min(tight, uniform.tuneA.w);
  // three bells of different width over the nine: exp(-k |o + off|²) falls apart into one power for the middle and one step each way. Half precision holds
  // because everything is counted from the middle colour: only differences are squared
  let bell = vec3f(0.7, wide, tight); let one = exp(-bell); let ex_ = exp(-2.0 * off.x * bell); let ey_ = exp(-2.0 * off.y * bell); let xa = h3(one / ex_); let xc = h3(one * ex_); let ya = h3(one / ey_); let yc = h3(one * ey_); let mid_ = exp(-bell * dot(off, off));
  let top_ = rs - 1; let q0 = clamp(c0 - 1, vec2i(0), top_); let q1 = clamp(c0, vec2i(0), top_); let q2 = clamp(c0 + 1, vec2i(0), top_);
  let t00 = h4(textureLoad(now, vec2i(q0.x, q0.y), 0));  let t01 = h4(textureLoad(now, vec2i(q1.x, q0.y), 0));  let t02 = h4(textureLoad(now, vec2i(q2.x, q0.y), 0));
  let t10 = h4(textureLoad(now, vec2i(q0.x, q1.y), 0));  let t11 = h4(textureLoad(now, vec2i(q1.x, q1.y), 0));  let t12 = h4(textureLoad(now, vec2i(q2.x, q1.y), 0));
  let t20 = h4(textureLoad(now, vec2i(q0.x, q2.y), 0));  let t21 = h4(textureLoad(now, vec2i(q1.x, q2.y), 0));  let t22 = h4(textureLoad(now, vec2i(q2.x, q2.y), 0));
  let mid = t11.rgb; let d00 = t00.rgb - mid; let d01 = t01.rgb - mid; let d02 = t02.rgb - mid; let d10 = t10.rgb - mid; let d12 = t12.rgb - mid; let d20 = t20.rgb - mid; let d21 = t21.rgb - mid; let d22 = t22.rgb - mid;
  let g00 = xa * ya; let g01 = ya; let g02 = xc * ya; let g10 = xa; let g12 = xc; let g20 = xa * yc; let g21 = yc; let g22 = xc * yc;
  let share = h3(1.0) + g00 + g01 + g02 + g10 + g12 + g20 + g21 + g22; let cnt = share.x; let a1 = (d00 * g00.x + d01 * g01.x + d02 * g02.x + d10 * g10.x + d12 * g12.x + d20 * g20.x + d21 * g21.x + d22 * g22.x) / cnt; let a2 = (d00 * d00 * g00.x + d01 * d01 * g01.x + d02 * d02 * g02.x + d10 * d10 * g10.x + d12 * d12 * g12.x + d20 * d20 * g20.x + d21 * d21 * g21.x + d22 * d22 * g22.x) / cnt;
  let soft = vec3f(mid + (d00 * g00.y + d01 * g01.y + d02 * g02.y + d10 * g10.y + d12 * g12.y + d20 * g20.y + d21 * g21.y + d22 * g22.y) / share.y); let crisp = vec4f(vec3f(mid + (d00 * g00.z + d01 * g01.z + d02 * g02.z + d10 * g10.z + d12 * g12.z + d20 * g20.z + d21 * g21.z + d22 * g22.z) / share.z), f32(share.z) * mid_.z);
  let least = min(min(min(t00, t01), min(t02, t10)), min(min(t11, t12), min(t20, min(t21, t22)))); let most = max(max(max(t00, t01), max(t02, t10)), max(max(t11, t12), max(t20, max(t21, t22)))); let lo = vec3f(least.rgb); let hi = vec3f(most.rgb); var turned = max(f32(most.a), 0.0); let m1 = vec3f(mid + a1); let sd = vec3f(sqrt(max(a2 - a1 * a1, h3(0.0))));
  let vel = mv.xy; let far = select(mv.z, 1e9, mv.z <= 0.0); let moves = mv.w < 0.0; let bared = abs(mv.w) > 4.5; let slot = abs(mv.w) - 1.0 - 2.0 * floor(abs(mv.w) * 0.5 - 0.5); let mirror = select(slot, 0.0, moves); let quick = moves && slot > 0.1; // (see moveTex in taapre.wgsl)
  let huv = uv - vel; var A = 0.0; var wake = 0.0; var doubt = 0.0; var h = vec3f(0.0); var news = 0.0;
  if (uniform.opt.x < 0.5 && all(huv > vec2f(0.0)) && all(huv < vec2f(1.0))) {
    // something nearer stood here in the last frame: nothing remembered belongs to this spot
    let hp = vec2i(huv * vec2f(textureDimensions(halfPrev)) - 0.5); var seen = 0.0; var front = 1e9;
    for (var i = 0; i < 4; i++) { let z = textureLoad(halfPrev, max(hp + vec2i(i & 1, i >> 1), vec2i(0)), 0).z; let d = select(z, 1e9, z <= 0.0); seen = max(seen, d); front = min(front, d); }
    let nearest = textureLoad(nearPrev, clamp(vec2i(huv * frame.res.xy), vec2i(0), rs - 1), 0).x; front = min(front, abs(nearest));
    // beside a post that moves on in front of the sky some of the four still show the post: what is remembered here may be its colour, and must not stay as a line
    wake = smoothstep(0.25, 0.6, shifts(uv) * max(1.0 / max(front, 0.05) - 1.0 / far, 0.0)) * f32(front < far * 0.93 - 0.15);
    wake = max(wake, f32((abs(nearest) > far * 1.12 + 0.2 && speed > 0.5) || (nearest < 0.0 && !moves && (front < far * 0.93 - 0.15 || -nearest < far * 0.985 - 0.03)))); // the same beside somebody who walked by, or right behind the bumper of a car that drives on; and where nothing so near was seen, this side of a trunk or of a post has only just come round: what is remembered is the ground behind it
    if (seen > min(far, 3e4) * 0.93 - 0.15) {
      let hs = vec2f(textureDimensions(hist)); let a = textureLoad(hist, vec2i(huv * hs), 0).a; A = floor(a) / 4.0; doubt = fract(a) / 0.7; let moved = doubt > 1.1;
      if (moved != moves && select(doubt > 1.275, quick, moves)) { A = 0.0; } // one of the two is somebody walking by, the other what is behind. Who only sways (0.4 pixels a frame) goes back and forth between the two and keeps what is remembered
      if (bared) { A = 0.0; } // a window bar has just moved off it
      doubt = select(doubt, 0.6, moved); h = toYCoCg(tm(catmull(huv), ex));
      // does the average of the surroundings still agree?
      let t = 0.85 * frame.res.zw; let mh = 0.25 * toYCoCg(tm(textureSampleLevel(hist, histSampler, huv + t, 0.0).rgb, ex) + tm(textureSampleLevel(hist, histSampler, huv - t, 0.0).rgb, ex) + tm(textureSampleLevel(hist, histSampler, huv + vec2f(t.x, -t.y), 0.0).rgb, ex) + tm(textureSampleLevel(hist, histSampler, huv + vec2f(-t.x, t.y), 0.0).rgb, ex));
      let e = (abs(mh - m1) - sd * uniform.tuneC.x - uniform.tuneC.y * m1.x - 0.003) / (0.08 * m1.x + 0.003); news = sat(max(e.x, max(e.y, e.z)));
    }
  }
  // ground close by that rushes past: a car that drives on uncovers a strip of it with every frame, dark from its shade, and each would stay as a thin line. Nothing there is so fine that it needs a long memory
  if (!moves) { wake = max(wake, smoothstep(4.0, 9.0, speed * 1080.0 * frame.outRes.w) * smoothstep(24.0, 14.0, far)); }
  doubt = select(mix(doubt, news, uniform.tuneC.z), select(1.2, 1.35, quick), moves); turned *= uniform.tuneD.w; A *= 1.0 - turned;
  if (A > 0.0) { // what is remembered has to fit what is there now
    let k = mix(uniform.tuneB.x, uniform.tuneB.y, sat(speed * 0.1)); let pull = mix(mix(uniform.tuneB.z, uniform.tuneB.w, sat(speed * 0.1)), 1.0, max(max(max(mirror, turned), wake), smoothstep(uniform.tuneC.w, uniform.tuneC.w + 0.25, doubt))); let a = max(m1 - sd * k, lo); let b = min(m1 + sd * k, hi);
    let ce = 0.5 * (a + b); let e = 0.5 * (b - a) + 1e-4; let v = h - ce; let q = abs(v / e); let mx = max(q.x, max(q.y, q.z));
    if (mx > 1.0 && uniform.opt.w < 0.5) { h = mix(h, ce + v / mx, pull); A *= mix(1.0, sat(1.6 / mx + 0.25), pull); }
  }
  let col = mix(soft, crisp.xyz, sat(A * 0.35)); let hit = clamp(crisp.w, 0.02, 1.0); A = min(A, select(mix(uniform.tuneA.x, uniform.tuneA.y, sat(speed * uniform.tuneE.y)), 200.0, uniform.opt.w > 0.5)); let res = mix(h, col, hit / (A + hit)); A += hit;
  textureStore(outTex, id.xy, vec4f(clamp(itm(fromYCoCg(res), ex), vec3f(0.0), vec3f(2e4)), min(floor(A * 4.0 + noise1(id.xy, frame.count.x, 19u)), select(63.0, 1000.0, uniform.opt.w > 0.5)) + doubt * 0.7)); // (below 64 a half keeps the doubt to a thirty-second)
}
