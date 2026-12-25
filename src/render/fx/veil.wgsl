// Everything too far or too fine for single particles, in one full-screen pass: distant rain and snow, the pale air of a
// downpour or a whiteout, gust fronts, and snow snaking over the road. The view ray is sampled on shells around the eye.
var blurTex: texture_2d<f32>; // the last picture, strongly blurred, without weather
var blurTexSampler: sampler;
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput { var o: VertexOutput; o.position = vec4f(input.vertex_position.xy, 0.5, 1.0); return o; }
#else
fn tap(uv: vec2f, lod: f32) -> vec4f { return textureSampleLevel(noiseTex, noiseTexSampler, uv, lod); }
fn lampHaze(p: vec3f) -> vec3f { // non-directional version of lampOn, one fetch
  if (frame.sunDir.w < 0.01) { return vec3f(0.0); } let c = textureSampleLevel(lampMap, lampMapSampler, worldUV(p.xz), 0.0); let y = select(p.y, lampRise(p.y, c.a), VALLEY); let up = max(8.0 - y, 1.2);
  return c.rgb * min(64.0 / (up * up), 7.0) * smoothstep(10.0, 7.0, y) * 0.40 * frame.sunDir.w;
}
fn wrapCell(c: i32, n: i32) -> u32 { return u32(((c % n) + n) % n); }
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let ro = frame.camPos.xyz; let ray = viewRay(pcPosition.xy); let rl = length(ray); let rd = ray / rl; let end = sceneZ(pcPosition.xy) * rl; let pxAt = 1.0 / focal();
  let rain = uniform.fxB.x; let snow = uniform.fxB.y; let gale = uniform.fxB.z; var acc = vec3f(0.0); var T = 1.0; let base = frame.amb.rgb;
  // ---- distant streaks ----
  if (rain > 0.01) {
    let vf = uniform.fxA.w * 0.85; let wind = uniform.fxWind.xy; let vel = vec3f(wind.x, -vf, wind.y); let vh = normalize(vel - uniform.fxCamV.xyz * 0.5); let slant = wind / vf;
    // by night as in rain.wgsl: long faint lines in the colours of the lights behind them; taller cells make room for them
    let night = frame.sunDir.w; let tall = select(1.0, 3.0, night > 0.5); let slow = mix(1.0, 2.7, night); var behind = vec3f(0.0); if (night > 0.0) { behind = textureSampleLevel(blurTex, blurTexSampler, pcPosition.xy * frame.res.zw, 0.0).rgb; }
    let n = normalize(cross(rd, vh)); let along = vh - rd * dot(vh, rd); let sinA = length(along); let m = along / max(sinA, 1e-3);
    for (var i = 0; i < 5; i++) {
      let R = array<f32, 5>(17.0, 27.0, 42.0, 66.0, 104.0)[i]; let vis = smoothstep(0.0, 0.12 * R, end - R); if (vis <= 0.0) { break; }
      let cy = array<f32, 5>(0.75, 1.0, 1.5, 2.0, 3.0)[i] * tall; let cx = R * 0.026; let p = ro + rd * R;
      // columns lean with the wind, so a streak never leaves its own column
      let e = vec3f(p.xz + slant * (p.y - ro.y), p.y + uniform.fxC.y * 0.85); let sz = vec3f(cx, cx, cy); let ny = i32(round(652.8 / cy)); let cell = floor(e / sz);
      let h = hashU3(bitcast<u32>(i32(cell.x)), bitcast<u32>(i32(cell.y)), wrapCell(i32(cell.z), ny) + u32(i) * 4099u); let h1 = pcg(h); let h2 = pcg(h1);
      let de = (cell + vec3f(0.2 + 0.6 * uf(h), 0.2 + 0.6 * uf(h1), 0.25 + 0.5 * uf(h2))) * sz - e; let dp = vec3f(de.x - slant.x * de.z, de.z, de.y - slant.y * de.z);
      let hw = max(0.0022, 0.62 * R * pxAt); let hl = 0.024 * vf * slow * (1.0 + night * (R - 17.0) / 40.0) * (0.7 + 0.5 * uf(pcg(h2))) * sinA + hw; let across = dot(dp, n) / hw; let lon = abs(dot(dp, m)) / hl;
      var a = exp(-1.6 * across * across) * smoothstep(1.0, 0.35, lon) * step(uf(pcg(h2 + 5u)), 0.35 + 0.65 * rain) * vis * mix(0.19, 0.10, night); if (a < 0.004 || p.y < groundAt(p.xz)) { continue; }
      a *= 0.3 + 1.3 * tap((p.xz - uniform.fxC.xz) / 96.0, 1.0).r; acc += T * a * mix(base * 0.85 + lampHaze(p) * 2.0, base * 0.3 + lampHaze(p) * 0.6 + 1.5 * behind, night); T *= 1.0 - a * 0.75;
    }
  }
  // ---- distant flakes ----
  if (snow > 0.01) {
    let bl = (vec3f(uniform.fxWind.z, -uniform.fxCamV.w * 0.75, uniform.fxWind.w) - uniform.fxCamV.xyz) * uniform.fxE.y * 0.5; let blp = bl - rd * dot(bl, rd); let hl = length(blp); let m = blp / max(hl, 1e-4);
    var eddy = vec4f(0.5);
    for (var i = 0; i < 5; i++) {
      let R = array<f32, 5>(17.0, 27.0, 43.0, 69.0, 112.0)[i]; let vis = smoothstep(0.0, 0.12 * R, end - R); if (vis <= 0.0) { break; }
      let s = array<f32, 5>(0.5, 0.75, 1.0, 2.0, 3.0)[i]; let p = ro + rd * R;
      // the eddies must be smooth over a cell, or streaks bend into worms
      if ((i & 1) == 0) { eddy = tap((p.xz - uniform.fxD.xz * 0.6) / 38.4 + vec2f(p.y / 23.0, uniform.fxA.x * 8.0 / LOOP), 4.0); }
      let e = p - vec3f(uniform.fxD.x, -uniform.fxD.y * 0.75, uniform.fxD.z) - (vec3f(eddy.r, eddy.a, eddy.b) - 0.5) * vec3f(1.6, 0.8, 1.6) * uniform.fxE.x; let cell = floor(e / s); let nw = i32(768.0 / s);
      let h = hashU3(wrapCell(i32(cell.x), nw), wrapCell(i32(cell.y), i32(576.0 / s)), wrapCell(i32(cell.z), nw) + u32(i) * 4099u); let h1 = pcg(h); let h2 = pcg(h1);
      let dl = (cell + 0.18 + 0.64 * vec3f(uf(h), uf(h1), uf(h2))) * s - e; let dz = dot(dl, rd); let dp = dl - rd * dz; let lon = dot(dp, m); let lat = length(dp - m * lon);
      let rad = max(0.006 + 0.007 * uf(pcg(h2)), 0.85 * R * pxAt); let q = length(vec2f(max(abs(lon) - hl, 0.0), lat)) / rad; let gust = mix(1.0, 0.25 + 1.4 * smoothstep(0.25, 0.8, eddy.r), gale);
      let a = min(exp(-1.8 * q * q) * smoothstep(0.75, 0.2, abs(dz) / s) * step(uf(pcg(h2 + 3u)), 0.25 + 0.75 * snow) * vis * mix(0.85, 0.5, f32(i) / 4.0) * gust * rad / (rad + 0.3 * hl), 0.95);
      if (a > 0.005) { if (p.y > groundAt(p.xz)) { acc += T * a * (base * 1.05 + lampHaze(p) * 1.3); T *= 1.0 - a; } }
    }
  }
  // ---- gust fronts and curtains, denser near the ground ----
  let front = 0.045 * rain * rain + snow * (0.012 + 0.12 * gale); let adv = select(uniform.fxC.w, uniform.fxD.w, snow > rain);
  if (front > 0.012) {
    for (var a_ = 0; a_ < 2; a_++) { let fl = flowAxis(a_); if (fl.w < 0.02) { continue; }
      for (var i = 0; i < 5; i++) {
        let R = array<f32, 5>(8.0, 16.0, 30.0, 56.0, 105.0)[i]; let vis = smoothstep(0.0, 0.3 * R, end - R); if (vis <= 0.0) { break; }
        let p = ro + rd * R; let g = groundAt(p.xz); if (p.y < g - 0.3) { continue; } let f = flowUV(p.xz, fl.d, adv);
        let big = tap(vec2f(f.x / 96.0, f.y / 64.0 + p.y / 70.0), 1.0).r; let fine = tap(vec2f(f.x / 48.0 + big * 0.12, f.y / 24.0 + p.y / 19.0), 1.0).a;
        let low = exp(-max(p.y - max(g, 0.0), 0.0) / mix(6.0, 16.0, gale)); let a = front * fl.w * smoothstep(0.35, 0.85, big * 0.65 + fine * 0.42) * low * vis;
        acc += T * a * (base * mix(0.8, 1.0, snow) + lampHaze(p) * 1.2); T *= 1.0 - a;
      }
    }
  }
  // ---- falling water and snow swallow the distance ----
  let ext = uniform.fxE.z;
  if (ext > 1e-5) {
    let hall = hallSpan(ro, rd); let dry = max(min(hall.y, end) - hall.x, 0.0); let path = max(min(end, min(1500.0, 420.0 / max(rd.y, 0.02))) - dry, 0.0); let a = 1.0 - exp(-ext * path);
    // street lamps light only the bottom ten metres of it
    let low = min(path, max(10.0 - ro.y, 0.0) / max(rd.y, 0.02)); let mid = ro + rd * min(low, 40.0) * 0.6;
    acc += T * (a * base * mix(0.86, 1.0, snow) + (1.0 - exp(-ext * low)) * lampHaze(vec3f(mid.x, clamp(mid.y, 1.0, 6.0), mid.z)) * 0.5); T *= 1.0 - a;
  }
  // ---- snow snaking along the ground ----
  let drift = snow * smoothstep(0.25, 0.9, gale) + 0.45 * frame.wx1.x * smoothstep(8.0, 15.0, frame.wx1.z);
  if (drift > 0.01 && end < 80.0 && rd.y < 0.02) {
    let p = ro + rd * end; if (abs(p.y - groundAt(p.xz)) < 0.3) {
      var s = 0.0; let lod = clamp(log2(end * pxAt / max(-rd.y, 0.05) * 60.0), 0.0, 5.0);
      for (var a_ = 0; a_ < 2; a_++) { let fl = flowAxis(a_); if (fl.w < 0.02) { continue; }
        // two sheets sliding at different speeds: ribbons form, stretch and dissolve
        let f1 = flowUV(p.xz, fl.d, uniform.fxD.w * 0.75); let f2 = flowUV(p.xz, fl.d, uniform.fxD.w * 1.25); let bend = tap(f1 / 48.0, 2.0).r - 0.5;
        let r1 = tap(vec2f(f1.x / 24.0, (f1.y + bend * 2.2) / 6.0), lod).g; let r2 = tap(vec2f(f2.x / 16.0 + 0.4, (f2.y + bend * 1.4) / 4.0 + 0.2), lod).g; let patch_ = tap(f1 / 64.0 + 0.3, 1.0).r;
        s += fl.w * smoothstep(0.24, 0.62, r1 * r2) * smoothstep(0.25, 0.7, patch_);
      }
      let a = min(drift, 1.0) * 0.6 * s * smoothstep(80.0, 25.0, end); acc += T * a * (frame.ambUp.rgb * 0.95 + lampHaze(vec3f(p.x, 0.4, p.z)) * 1.4); T *= 1.0 - a;
    }
  }
  o.color = vec4f(acc, 1.0 - T); return o;
}
#endif
