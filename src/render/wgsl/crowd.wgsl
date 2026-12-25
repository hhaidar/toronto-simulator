//VERTEX
#include "frame"
#include "crowd_types"
#include "lids"
var<storage, read> peds: array<Ped>;
var<storage, read> pedVis: array<u32>;
var<storage, read> palette: array<vec4f>;
var<storage, read> palettePrev: array<vec4f>;
uniform visBase: f32;
uniform bones: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aUv: vec2f;
attribute aJoint: vec4u;
attribute aWeight: vec4f;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying vHead: f32;
varying vLid: vec4f;
varying vBody: vec4f; // where this is on the body at rest, 1 on the hands, -1 on the trunk
varying @interpolate(flat, either) vInst: u32;
fn turn(q: vec3f, yaw: f32) -> vec3f { let s = sin(yaw); let c = cos(yaw); return vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let raw = pedVis[u32(uniform.visBase) + pcInstanceIndex]; let i = raw & 0xfffffu; let P = peds[i]; let b = i * u32(uniform.bones) * 3u; var p = vec4f(input.aPos, 1.0); var nrm = input.aNrm.xyz; let police = (P.look & 0x7f804000u) == 0x7f804000u; o.vLid = eyeMark(input.aNrm.w, input.aJoint, P.look & select(0x7fffffffu, 0x7fu, police), frame.camPos.w, f32((P.base >> 24u) & 63u) / 63.0, &p, &nrm);
  if (police) { // a police officer looks around: the head turns about the upright through the neck, which follows in part
    var k0 = 0.0; for (var k = 0u; k < 4u; k++) { let j = input.aJoint[k]; k0 += input.aWeight[k] * select(select(0.0, 0.35, j == 4u), 1.0, j == 5u || j == 6u); }
    if (k0 > 0.0) { let a = (f32((P.look >> 15u) & 255u) - 128.0) / 80.0 * k0; let ax = vec3f(0.0, 0.0, f32((P.look >> 5u) & 3u) * 0.02 - 0.01); p = vec4f(turn(p.xyz - ax, a) + ax, 1.0); nrm = turn(nrm, a); }
  }
  var r0 = vec4f(0.0); var r1 = vec4f(0.0); var r2 = vec4f(0.0);
  for (var k = 0u; k < 4u; k++) { let w = input.aWeight[k]; if (w <= 0.0) { continue; } let j = b + input.aJoint[k] * 3u; r0 += palette[j] * w; r1 += palette[j + 1u] * w; r2 += palette[j + 2u] * w; }
  var hd = 0.0; var hand = 0.0; for (var k = 0u; k < 4u; k++) { let j = input.aJoint[k]; if (j == 5u || j == 6u) { hd += input.aWeight[k]; } else if (j > 28u && j < 35u && j != 31u && j != 32u) { hd -= input.aWeight[k]; } else if ((j > 9u && j < 17u) || (j > 19u && j < 27u)) { hand += input.aWeight[k]; } else if (j < 4u || j == 7u || j == 17u) { hand -= input.aWeight[k]; } } o.vHead = hd; o.vBody = vec4f(input.aPos, hand); // 1 on the head, -1 on the feet
  let q = vec3f(dot(r0, p), dot(r1, p), dot(r2, p)); let n = vec3f(dot(r0.xyz, nrm), dot(r1.xyz, nrm), dot(r2.xyz, nrm));
  let w = P.pos + turn(q * P.scale, P.yaw); o.vW = w; o.vN = turn(n, P.yaw); o.vUv = input.aUv; o.vInst = raw; o.vP = w;
#if defined(SUNSHADOW0_PASS)
  o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.position = frame.viewProj * onLand(w);
  var q0 = q; if ((P.look & 0x80000000u) == 0u) {
    var s0 = vec4f(0.0); var s1 = vec4f(0.0); var s2 = vec4f(0.0);
    for (var k = 0u; k < 4u; k++) { let ww = input.aWeight[k]; if (ww <= 0.0) { continue; } let j = b + input.aJoint[k] * 3u; s0 += palettePrev[j] * ww; s1 += palettePrev[j + 1u] * ww; s2 += palettePrev[j + 2u] * ww; }
    q0 = vec3f(dot(s0, p), dot(s1, p), dot(s2, p));
  }
  o.vP = P.prev + turn(q0 * P.scale, P.prevYaw);
#endif
  return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "crowd_types"
#include "lids"
var<storage, read> peds: array<Ped>;
var peopleTex: texture_2d_array<f32>;
var peopleTexSampler: sampler;
var wearTex: texture_2d_array<f32>;
var wearTexSampler: sampler;
var paintTex: texture_2d<f32>;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying vHead: f32;
varying vLid: vec4f;
varying vBody: vec4f;
varying @interpolate(flat, either) vInst: u32;
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput { var o: FragmentOutput; o.color = vec4f(0.0); return o; }
#else
#include "texinfo"
#include "facade"
#include "weather"
#include "dusting"
#include "goth"
#include "gbuffer"
#include "looks"
#include "some"
/** Whoever is right before the eye gives way with the noise of the other fades (crowd.ts, `giving`), and first of all a hand or an elbow that points at it. */
fn tooNear(raw: u32, px: vec2f, w: vec3f) -> bool { let q = raw >> 20u; return q != 0u && noise1(vec2u(px), frame.count.x, 31u) >= min(f32(q & 0x7ffu) / 2047.0, smoothstep(0.15, 0.4, distance(frame.camPos.xyz, w))); }
fn tone(uv: vec2f, layer: u32, dx: vec2f, dy: vec2f) -> f32 { return sqrt(lum(textureSampleGrad(peopleTex, peopleTexSampler, uv, layer, dx, dy).rgb)); }
fn rim(x: f32, a: f32, b: f32, e: f32) -> f32 { return smoothstep(a - e, a + e, x) * (1.0 - smoothstep(b - e, b + e, x)); }
fn rod(p: vec2f, a: vec2f, b: vec2f) -> f32 { let d = b - a; return length(p - a - d * sat(dot(p - a, d) / dot(d, d))); }
/** How much of POLICE covers q: 0..1 along the word and from its foot to its top. `e`: width of a pixel in letter heights. */
fn plainWord(q: vec2f, e: f32) -> f32 {
  let u = q.x * 6.0; let i = i32(floor(u)); if (i < 0 || i > 5 || q.y < -0.15 || q.y > 1.15) { return 0.0; } let g = vec2f(u - f32(i) - 0.15, q.y); let o = vec2f(0.0); let r = vec2f(0.7, 0.0); let t = vec2f(0.0, 1.0); var d = 9.0;
  if (i == 3) { d = rod(g, vec2f(0.35, 0.0), vec2f(0.35, 1.0)); } else {
    d = rod(g, o, t); if (i != 0) { d = min(d, rod(g, o, r)); } if (i != 2) { d = min(d, rod(g, t, t + r)); }
    if (i == 0) { d = min(d, min(rod(g, vec2f(0.7, 1.0), vec2f(0.7, 0.5)), rod(g, vec2f(0.0, 0.5), vec2f(0.7, 0.5)))); } if (i == 1) { d = min(d, rod(g, r, r + t)); } if (i == 5) { d = min(d, rod(g, vec2f(0.0, 0.5), vec2f(0.55, 0.5))); }
  }
  return 1.0 - smoothstep(0.1 - e, 0.12 + e, d);
}
/** Clothes of a police officer on a bicycle, painted on by the place on the body as it stands there with its arms half out: a dark shirt with a black vest, in the cool months a yellow
 *  jacket, with bright bands, a red stripe down the leg and the plain word on back and chest; no crest, no badge. What the picture shows is only seen as folds. (`c`: the picture, `skin`: how much of it is skin) */
fn officer(c: vec3f, skin0: f32, p0: vec3f, n: vec3f, head: f32, look: u32, e: f32) -> vec4f {
  let skin = skin0 * f32(c.b < 0.87 * c.g); // (a red seam next to a white one is pink, but bluer than any skin)
  let q = p0 * (1.78 / (1.55 + f32(look & 31u) * 0.01)); let ax = abs(q.x); let cool = (look & 128u) != 0u; let l = lum(c); let navy = vec3f(0.013, 0.018, 0.034); let bright = vec3f(0.5, 0.52, 0.53);
  let t = (ax - 0.205) * 0.695 + (1.4 - q.y) * 0.69 + (0.025 - q.z) * 0.199; // metres down the arm
  let top = max(c.r, max(c.g, c.b)); let pure = (top - min(c.r, min(c.g, c.b))) / max(top, 0.01); let shade = f32(l < 0.06 && l > 0.004 && c.r > 1.25 * c.b && c.g > 0.2 * c.r && pure > 0.45); let neck = (q.y > 1.44 && ax < 0.14) || (q.y > 1.37 && ax < 0.075 && q.z < 0.0 && (look & 31u) < 10u); // skin in the shadow of the chin counts too; the hood of the shortest is open in front
  if (head > 0.5 || (max(skin, shade) > 0.4 && neck) || (skin > 0.4 && t > 0.46 && ax > 0.38)) { return vec4f(c, 0.0); }
  var col = select(navy, vec3f(0.5, 0.61, 0.022), cool && !(ax < 0.075 && q.y > 1.13 && l > select(0.3, 0.012, q.y > 1.42 && q.z < 0.0 && ax < 0.04) && pure < 0.14)); // (a white shirt under an open jacket turns dark)
  if (q.y < 0.91 && ax < 0.45) {
    if (skin > 0.4 && !cool && q.y > 0.12) { return vec4f(c, 0.0); }
    col = select(navy * 0.9, vec3f(0.012, 0.012, 0.014), cool); col = mix(col, vec3f(0.4, 0.014, 0.016), smoothstep(0.55, 0.75, n.x * sign(q.x)) * rim(q.z, -0.014, 0.018, e)); col = mix(col, bright, rim(q.y, 0.2, 0.235, e)); if (q.y < 0.1) { col = vec3f(0.012); }
  } else if (t > 0.04 && ax > 0.215) { col = mix(col, bright, rim(t, 0.3, 0.335, e)); }
  else {
    if (q.y < 0.965) { col = vec3f(0.01, 0.01, 0.011); } else if (cool && q.y < 1.02) { col = navy; } else if (!cool && q.y < 1.43 && ax < 0.175) { col = vec3f(0.009, 0.009, 0.01); }
    col = mix(col, bright, rim(q.y, 1.085, 1.125, e)); let white = vec3f(0.72, 0.73, 0.74);
    if (n.z > 0.2) { if (cool) { col = mix(col, navy, rim(q.y, 1.235, 1.335, e) * (1.0 - smoothstep(0.145 - e, 0.145 + e, ax))); } col = mix(col, white, plainWord(vec2f(q.x / 0.24 + 0.5, (q.y - 1.257) / 0.056), e / 0.056)); }
    if (n.z < -0.2) { if (cool) { col = mix(col, navy, rim(q.y, 1.262, 1.302, e) * rim(-q.x, 0.035, 0.145, e)); } col = mix(col, white, plainWord(vec2f((-q.x - 0.045) / 0.09, (q.y - 1.272) / 0.021), e / 0.021)); }
  }
  return vec4f(col * (0.72 + 0.55 * smoothstep(0.02, 0.75, sqrt(l))), 1.0);
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let P = peds[input.vInst & SLOT]; let police = (P.look & 0x7f804000u) == 0x7f804000u; let look = P.look & select(0x7fffffffu, 0x3f00u, police); let layer = (look >> 8u) & 63u; let dx = dpdx(input.vUv); let dy = dpdy(input.vUv); 
  let lid = lidOver(input.vLid); let uv = select(input.vUv, input.vLid.xy, lid > 0.0); var t = textureSampleGrad(peopleTex, peopleTexSampler, uv, layer, dx, dy); if (lid < 0.0) { t = vec4f(t.rgb * 0.16, 1.0); } // a shut lid has the colour of the skin above it
  if (t.a < 0.5 || tooNear(input.vInst, input.position.xy, input.vW)) { discard; }
  if (P.tb >= 64.0 && input.vBody.y < 0.15) { discard; } // in skates: no shoes, and the trousers end over the boot
  var n = normalize(input.vN); let w = input.vW; let toCam = frame.camPos.xyz - w; if (dot(n, toCam) < 0.0) { n = -n; } let n0 = n;
  var c = t.rgb; let mx = max(c.r, max(c.g, c.b)); let mn = min(c.r, min(c.g, c.b)); let satu = (mx - mn) / max(mx, 0.01);
  // everybody's own clothes, hair and skin, so that nobody meets their twin
  let crew = (look & 0x60000080u) == 0x40000080u; let site = (look & 0x60004080u) == 0x60004080u; let D = goth(dress(t.rgb, uv, dx, dy, layer, select(select(look, look & 0xffe07fffu, crew), look & 0x9fffbf7fu, site)), uv, dx, dy, layer, look, input.vHead, lid == 0.0 && input.vLid.z > 0.0, lid > 0.0, input.vBody, fwidth(input.vBody.y)); c = D.c; var skin = D.skin; var cloth = c;
  if ((look & 0x4000u) != 0u && !site) { // at work for a courier: shirt or jacket in one of four plain colours, darker trousers, whatever pattern there was just visible; the shoes and what is on the head stay
    let k = hash1(look, 21u); let l = lum(c); let dye = select(select(vec3f(0.021, 0.034, 0.082), vec3f(0.098, 0.05, 0.026), k > 0.36), select(vec3f(0.046, 0.05, 0.058), vec3f(0.024, 0.062, 0.042), k > 0.84), k > 0.62); let legs = smoothstep(1.05, 1.35, c.b / max(c.r, 0.004)) * (1.0 - smoothstep(0.6, 0.8, satu));
    cloth = mix(cloth, mix(dye, vec3f(0.03, 0.031, 0.036), 0.8 * legs) * (0.5 + 1.35 * sqrt(l)), smoothstep(0.01, 0.035, l) * (1.0 - smoothstep(0.45, 0.7, abs(input.vHead))));
  }
  let bodyX = dpdx(input.vBody.xyz); let bodyY = dpdy(input.vBody.xyz);
  if (police) { let u = officer(c, skin, input.vBody.xyz, normalize(cross(bodyY, bodyX)), input.vHead, P.look, max(0.35 * (length(bodyX) + length(bodyY)), 0.0004)); cloth = mix(cloth, u.rgb, u.a); skin *= 1.0 - u.a; }
  let soft = max(fwidth(input.vBody), vec4f(1e-4)); var wrap = 0.0; var apron = vec3f(0.0); if (crew) { // behind a counter: a plain shirt, an apron over it, gloves
    let q = input.vBody; let H = 1.4 + f32((look >> 15u) & 63u) * 0.01; let y = q.y / H; let l = lum(c); let k = hash1(look, 21u); let e = soft.y / H; let ex = soft.x; let front = 1.0 - smoothstep(0.03, 0.055, q.z); let x = abs(q.x);
    let part = textureSampleGrad(wearTex, wearTexSampler, uv, layer, dx, dy).rgb; let own = paint(PAINT_ROWS + layer * 5u); let plain = own.w; // the shirt reaches as far down as the garment does; the whites of a cook stay as they are, with their own apron
    let shirt = select(select(vec3f(0.028, 0.036, 0.062), vec3f(0.34, 0.33, 0.3), k > 0.3), select(vec3f(0.115, 0.024, 0.028), select(vec3f(0.05, 0.052, 0.056), vec3f(0.05, 0.085, 0.07), k > 0.86), k > 0.7), k > 0.52);
    cloth = mix(cloth, shirt * clamp(sqrt(l / max(dressLum(own.rgb), 0.004)), 0.45, 1.5), 0.94 * plain * max(smoothstep(0.3, 0.62, part.r), (1.0 - smoothstep(0.3, 0.62, part.g)) * smoothstep(0.44, 0.47, y)) * (1.0 - smoothstep(0.35, 0.6, abs(input.vHead))));
    let wide = mix(0.155, 0.098, sat((y - 0.6) / 0.165)); let bib = sat((wide - x) / ex + 0.5) * smoothstep(0.765 + e, 0.765 - e, y) * f32(y > 0.595); let below = smoothstep(0.605 + e, 0.605 - e, y) * smoothstep(0.42 - e, 0.42 + e, y) * f32(x < 0.3);
    let straps = sat((0.013 - abs(x - mix(0.088, 0.062, sat((y - 0.76) / 0.1)))) / ex + 0.5) * smoothstep(0.755, 0.76, y) * smoothstep(0.87, 0.86, y); let tie = smoothstep(0.009 + e, 0.009 - e, abs(y - 0.603)) * f32(x < 0.3);
    wrap = plain * max(front * max(max(bib, below), straps), tie); let m = hash1(look, 22u); let cut = select(select(vec3f(0.018, 0.018, 0.02), vec3f(0.036, 0.055, 0.095), m > 0.38), select(vec3f(0.24, 0.022, 0.026), select(vec3f(0.62, 0.6, 0.55), vec3f(0.022, 0.07, 0.042), m > 0.88), m > 0.72), m > 0.56);
    let pocket = front * max(smoothstep(0.0022 + e, 0.0022, abs(y - 0.56)) * f32(x < 0.11), smoothstep(0.004 + ex, 0.004, x) * f32(y < 0.56 && y > 0.49)); let seam = max(max(front * smoothstep(0.006, 0.002, abs(x - wide + 0.008)) * f32(y > 0.61 && y < 0.765), smoothstep(0.0045, 0.0015, abs(y - 0.757)) * front * f32(x < wide)), pocket);
    apron = cut * (0.74 + 0.5 * sqrt(l)) * (1.0 - 0.34 * seam); let glove = smoothstep(0.45, 0.7, q.w) * f32(hash1(look, 23u) < 0.8); if (glove > 0.0) { wrap = max(wrap, glove); apron = mix(apron, select(vec3f(0.014, 0.014, 0.016), vec3f(0.045, 0.15, 0.36), hash1(look, 24u) > 0.55) * (0.8 + 0.5 * sqrt(l)), glove); }
  }
  if (site && input.vBody.w < -0.5 && input.vBody.y > 0.9 && input.vBody.y < 1.5 - 0.5 * abs(input.vBody.x) && (input.vBody.z > 0.0 || abs(input.vBody.x) > (input.vBody.y - 1.2) * 0.32)) { // works in the street: an orange vest over whatever it is, with bands of yellow and silver around the belly and over the shoulders
    let b = abs(input.vBody.xy - vec2f(0.0, 1.06)); let x = abs(b.x - 0.1); let band = min(b.y, select(x, 1.0, input.vBody.y < 1.06)); let edge = 0.004 + 0.6 * length(soft.xy); let l = 0.45 + 1.2 * sqrt(lum(t.rgb));
    cloth = mix(mix(vec3f(0.6, 0.6, 0.57), vec3f(0.6, 0.78, 0.03), smoothstep(0.011 - edge, 0.011 + edge, band)), vec3f(0.95, 0.13, 0.008), smoothstep(0.026 - edge, 0.026 + edge, band)) * l; c = cloth;
  }
  c = mix(mix(cloth, c, skin), apron, wrap); skin *= 1.0 - wrap;
  // the pictures hold the folds, seams and strands the coarse body lacks: read them as height
  let px = dpdx(w); let py = dpdy(w); let far = length(toCam); let l0 = sqrt(lum(t.rgb)); let head = smoothstep(0.55, 0.8, input.vHead); let hair = head * (1.0 - skin) * (1.0 - smoothstep(0.42, 0.6, l0)); var ao = 1.0;
  if (far < 24.0 && lid == 0.0) {
    let k = (1.0 - smoothstep(14.0, 24.0, far)) * (1.0 - 0.72 * wrap) * (1.0 - gEven); let e = 4.0 / 1024.0; let wide = vec2f(e, 0.0); let bx = max(abs(dx), abs(dy)); let g = vec2f(max(length(dx), e), 0.0); let gy = vec2f(0.0, max(length(dy), e));
    let hu = tone(input.vUv + wide, layer, g, gy) - tone(input.vUv - wide, layer, g, gy); let hv = tone(input.vUv + wide.yx, layer, g, gy) - tone(input.vUv - wide.yx, layer, g, gy); let mean = tone(input.vUv, layer, g * 3.0, gy * 3.0);
    let f = 1.0 / 1024.0; let fu = tone(input.vUv + vec2f(f, 0.0), layer, dx, dy) - l0; let fv = tone(input.vUv + vec2f(0.0, f), layer, dx, dy) - l0;
    let deep = mix(mix(0.038, 0.01, skin), 0.008, hair) * k; let fine = mix(mix(0.004, 0.0012, skin), 0.003, hair) * k * (1.0 - smoothstep(4.0, 9.0, far));
    let gu = clamp(hu, -0.25, 0.25) / (2.0 * e) * deep + clamp(fu, -0.2, 0.2) / f * fine; let gv = clamp(hv, -0.25, 0.25) / (2.0 * e) * deep + clamp(fv, -0.2, 0.2) / f * fine;
    let r1 = cross(py, n); let r2 = cross(n, px); let det = dot(px, r1); var grad = sign(det) * (dot(vec2f(gu, gv), dx) * r1 + dot(vec2f(gu, gv), dy) * r2) / max(abs(det), 1e-12); let steep = length(grad); grad *= min(1.0, 0.9 / max(steep, 1e-4));
    n = normalize(n - grad); ao = 1.0 - 0.55 * k * (1.0 - skin * 0.7) * smoothstep(0.0, 0.16, mean - l0);
  }
  let eye = head * (1.0 - skin) * smoothstep(0.55, 0.7, l0) * (1.0 - smoothstep(0.12, 0.25, satu)); var cls = CLS_CLOTH; if (skin > 0.5) { cls = CLS_SKIN; } else if (hair > 0.5) { cls = CLS_HAIR; } else if (head > 0.5) { cls = CLS_STD; }
  let weave = mix(0.62, 0.9, hash1(look, 13u)); var s = Surf(min(c, vec3f(0.85)), mix(mix(weave, 0.44 + 0.12 * (1.0 - l0), skin), 0.12, eye), n, 0.0, vec3f(0.0), cls, 1.0, ao);
  gKeep = 0.0; s = applyWeather(s, w, n0, sat(0.4 + n0.y), length(px)); s = dusted(s, (floor(P.tb) % 64.0) / 63.0, input.vUv, n0.y, max(smoothstep(0.3, 0.6, input.vHead), smoothstep(1.2, 1.32, (w.y - P.pos.y) / P.scale)), far);
  return writeSurf(s, s.n, velocityOf(w, input.vP));
}
#endif
