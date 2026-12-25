// Falling drops, drawn as motion-blurred streaks. By day they catch the light of the sky. In the dark a drop is a small lens that shows the lights behind it, and the eye (or a camera)
// needs longer to see it: the streaks get longer, thinner and fainter and have the colours of lamps, signs and tail lights. A short white dash would be sleet.
var blurTex: texture_2d<f32>; // the last picture, strongly blurred, without weather
var blurTexSampler: sampler;
varying vQ: vec4f;  // along (px), across (half widths), half length (px), half width (px)
varying vL: vec4f;  // radiance, opacity
varying vZ: f32;    // view distance
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  let id = pcInstanceIndex * FX_BATCH + u32(input.vertex_position.z); let slot = id & 7u;
  let h = hashU2(id, 0x51edu); let h1 = pcg(h); let h2 = pcg(h1); let h3 = pcg(h2);
  let b = select(select(48.0, 24.0, slot < 5u), 12.0, slot == 0u);
  let k = f32(10u + h3 % 7u) / 16.0; // small drops fall slower; sixteenths keep the wrap seamless
  let c = boxCentre(b);
  let p = wrapBox(vec3f(uf(h), uf(h1), uf(h2)) * b + vec3f(uniform.fxC.x, -uniform.fxC.y * k, uniform.fxC.z), c, b);
  let ground = groundAt(p.xz); if (p.y < ground || roofed(p)) { return o; }
  let to = frame.camPos.xyz - p; let dist = length(to); let v = to / dist;
  let vel = vec3f(uniform.fxWind.x, -uniform.fxA.w * k, uniform.fxWind.y) - uniform.fxCamV.xyz;
  let night = frame.sunDir.w; let slow = mix(1.0, 2.7, night); // how much longer the exposure is
  let half_ = vel * uniform.fxA.y * slow * select(0.5, 0.75, b > 40.0);
  let a = p - half_; var e = p + half_;
  if (e.y < ground && a.y > ground) { e = mix(a, e, (a.y - ground) / (a.y - e.y)); }
  let ca = frame.viewProjU * onLand(a); let ce = frame.viewProjU * onLand(e);
  if (min(ca.w, ce.w) < 0.15) { return o; }
  let w = 0.5 * (ca.w + ce.w); let pa = toPx(ca); let pe = toPx(ce); let mid = 0.5 * (pa + pe);
  if (any(mid < vec2f(-200.0)) || any(mid > frame.res.xy + 200.0)) { return o; }
  if (w > max(sceneZ(mid), sceneZ(pa)) + 0.3) { return o; }
  // thickness: real size, out-of-focus blur up close, never thinner than the target can resolve
  let big = uf(pcg(h3)); let r = mix(0.0010, 0.0022, big * big) * select(select(1.7, 1.2, slot < 5u), 1.0, slot == 0u);
  let px = r * focal() / w; let blur = uniform.fxA.z * max(1.0 / w - 0.25, 0.0) * 0.5 * (1.0 - 0.6 * night); let hw = max(length(vec2f(px, blur)), 0.62);
  let curtain = textureSampleLevel(noiseTex, noiseTexSampler, (p.xz - uniform.fxC.xz) / 96.0, 0.0).r;
  var alpha = 0.34 * pow(slow, -0.75) * pow(min(px / hw, 1.0), 0.62) * boxFade(p, c, b) * smoothstep(0.3, 0.9 + 1.3 * night, dist) * mix(1.0, 0.35 + 1.3 * curtain, 0.35 + 0.5 * uniform.fxB.z);
  let d = pe - pa; let len = length(d); alpha *= mix(1.0, pow(min(40.0 / max(len, 1.0), 1.0), 0.6), night); // the longer the way over the picture, the less light on each spot of it
  let dir = select(vec2f(0.0, 1.0), d / max(len, 1e-4), len > 1e-3); let nrm = vec2f(-dir.y, dir.x);
  let q = input.vertex_position.xy; let ext = hw * 1.7; let end = select(pa, pe, q.x > 0.0); let cw = select(ca.w, ce.w, q.x > 0.0);
  let s = end + dir * q.x * ext + nrm * q.y * ext; let ndc = (s * frame.res.zw - 0.5) * vec2f(2.0, -2.0);
  o.position = vec4f(ndc * cw, 0.5 * cw, cw);
  o.vQ = vec4f(q.x * (0.5 * len + ext), q.y * 1.7, 0.5 * len, hw); o.vZ = cw;
  var light = airLight(p, v, 0.72, 0.094) * 1.15;
  if (night > 0.0) { light = mix(light, 0.25 * light + 1.5 * textureSampleLevel(blurTex, blurTexSampler, mid * frame.res.zw, 0.0).rgb, night); }
  o.vL = vec4f(light, alpha); return o;
}
#else
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput;
  let cap = max(abs(vQ.x) - vQ.z, 0.0) / vQ.w; let t = min(abs(vQ.x) / (vQ.z + vQ.w), 1.0);
  // a drop is a lens, so it adds light but hides little of what is behind it
  let a = vL.a * exp(-1.6 * (vQ.y * vQ.y + cap * cap)) * (1.0 - 0.8 * t * t * t) * smoothstep(-0.05, 0.1, sceneZ(pcPosition.xy) - vZ);
  o.color = vec4f(vL.rgb * a, a * 0.7); return o;
}
#endif
