//VERTEX
#include "frame"
#include "common"
#include "shore"
#include "sea"
attribute aPos: vec3f; // lattice x, lattice z, ring
uniform cutBox: vec4f;
varying vW: vec3f;
varying vRest: vec3f;  // where this bit of water would lie at rest, size of the mesh cells here
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let cell = CELL * exp2(input.aPos.z); let cam = frame.camPos.xz;
  let origin = floor(cam / (2.0 * cell) + 0.5) * 2.0 * cell; var p = origin + input.aPos.xy * cell;
  // the rim of each ring melts into the lattice of the next one, so the two meet exactly
  let e = abs(p - cam) / cell; let m = sat((max(e.x, e.y) - SPAN * 0.29) / (SPAN * 0.14)); p -= fract(input.aPos.xy * 0.5) * 2.0 * cell * m;
  let c = cell * (1.0 + m); let s = shoreAt(p); var d = vec3f(0.0);
  if (s.x > -6.0) { d = seaMove(p, c, shelter(s.y)) * (1.0 - uniform.sea.w); }
  let dug = select(0.0, 30.0, c < 100.0 && all(p > uniform.cutBox.xy - 1.5 * c) && all(p < uniform.cutBox.zw + 1.5 * c)); // under the railway's cut the surface dives below the bed
  let w = vec3f(p.x + d.x, LAKE_Y + d.y - dug, p.y + d.z); o.vW = w; o.vRest = vec3f(p, c); o.position = frame.viewProj * vec4f(w, 1.0); return o; // (the lake lies level, also where it runs on under the city)
}
//FRAGMENT
#include "frame"
#include "common"
#include "shore"
#include "sea"
#include "wake"
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
varying vW: vec3f;
varying vRest: vec3f;
/**
 * Measures the water and leaves the light to waterlight.wgsl. Class 4 with a roughness above 0.65 marks a pixel as lake, which
 * also tells the shared passes that there is nothing for them to do here. roughness = 0.7 + 0.3 × foam, metalness = slope variance
 * finer than the pixel.
 */
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let p = input.vRest.xy; let dx = dpdx(p); let dy = dpdy(p); let V = normalize(frame.camPos.xyz - w);
  let sh = shoreAt(p); let calm = shelter(sh.y); let wind = uniform.sea.x; let rain = uniform.sea.z; let fp = max(length(dx), length(dy));
  // gusts ruffle patches of the surface and leave others smooth
  let ga = textureSampleGrad(seaNoise, seaNoiseSampler, (p - uniform.seaDrift.xy) / 610.0, dx / 610.0, dy / 610.0).z; let gb = textureSampleGrad(seaNoise, seaNoiseSampler, (p - uniform.seaDrift.xy * 1.15).yx / 173.0, dx.yx / 173.0, dy.yx / 173.0).z;
  let patchy = smoothstep(0.22, 0.78, ga * 0.62 + gb * 0.38); let calmer = sat((wind - 3.0) / 8.0); let gust = mix(mix(0.38, 0.82, calmer), mix(1.42, 1.12, calmer), patchy) * (1.0 - 0.35 * rain);
  // low over the water a pixel is metres deep. Averaging the waves in it would leave a haze, so look at one line across it
  // per frame, the same line for a whole row of pixels: lights break into dashes, as they do on real ripples
  let line = fract(f32(u32(input.position.y)) * 0.618034 + f32(frame.count.x & 255u) * 0.754877) - 0.5;
  var q = seaSlopes(p + dy * line, dx, dy * 0.1, input.vRest.z, calm, gust);
  if (rain > 0.01) { let near = smoothstep(0.05, 0.012, fp); if (near > 0.0) { q.fine += seaRings(p, frame.camPos.w, rain) * 0.34 * near; } q.lost += rain * 0.012 * (1.0 - 0.7 * near); }
  let wake = wakesAt(w.xz + dy * line, dx, dy * 0.1); q.fine = q.fine * (1.0 - wake.calm) + wake.slope; q.fineVar = q.fineVar * sq(1.0 - wake.calm) + 0.5 * dot(wake.slope, wake.slope); q.lost = q.lost * (1.0 - 0.8 * wake.calm) + wake.lost;
  // faces that lean away would hide behind their neighbours: swap in the ones that can be seen instead
  let flat = max(length(V.xz), 1e-3); let vh = V.xz / flat; let sd = sqrt(q.fineVar * 0.5 + 1e-7); let lean = -dot(q.fine, vh) / sd;
  q.fine -= (seen(lean, (V.y / flat - dot(q.big, vh)) / sd) - lean) * sd * vh;
  let foam = max(max(whitecaps(p, dx, dy, calm.x, gust), wallFroth(p, sh.x, dx, dy)), wake.foam);
  let s = (q.big + q.fine) / max(1.0 - 0.8 * q.crest, 0.35); let n = normalize(vec3f(-s.x, 1.0, -s.y));
  return writeSurf(Surf(vec3f(0.0), 0.7 + 0.3 * sat(foam), n, sat(q.lost), vec3f(0.0), 4u, 0.0, 1.0), n, velocityOf(w, w));
}
