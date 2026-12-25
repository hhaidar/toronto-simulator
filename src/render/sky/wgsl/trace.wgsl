#include "params"
#include "common"
#include "api"
#include "lgMap"
var scratchOut: texture_storage_2d<rgba16float, write>;
var weatherTex: texture_2d<f32>;
var weatherTexSampler: sampler;
var baseTex: texture_3d<f32>;
var baseTexSampler: sampler;
var detailTex: texture_3d<f32>;
var detailTexSampler: sampler;
var lightGrid: texture_3d<f32>;
var lightGridSampler: sampler;
var transLut: texture_2d<f32>;
var transLutSampler: sampler;
var skyLut: texture_2d<f32>;
var skyLutSampler: sampler;
var mieLut: texture_2d<f32>;
var mieLutSampler: sampler;
var<storage, read> amb: array<vec4f>;
#include "transSample"
#include "skySample"
#include "clouds"
#include "city"

#include "layer"
const STEPS: i32 = 80;
var<private> noiseHere: vec4f;
/** Fine structure at the surface last met: the underside of a heap is mottled by what is thick and thin above it. */ var<private> grainHere: f32 = 0.5;

fn hitAlt(H: f32, c: f32, dy: f32, k: f32) -> f32 {
  return 2.0 * (H - c) / (dy + sqrt(dy * dy + 4.0 * k * (H - c)));
}

/** Full density 0..1; negative values are the (un-softened) depth outside the cloud. fp = metres covered by one map texel. */
fn densityHi(p: vec3f, pr: Prof, fp: f32) -> f32 {
  let ec = P_eroC();
  let es = P_eroS();
  let e = mix(ec, es, pr.st);
  let lod = log2(max(fp / 40.0, 1.0));
  let n = textureSampleLevel(baseTex, baseTexSampler, baseUV(p), lod);
  noiseHere = n;
  var d = pr.p - carve(pr, e, n);
  if (d <= 0.0) { return d; }
  let soft = P_shape2().y;
  let torn = tornAt(pr, n.a * 0.55 + n.b * 0.45);
  if (d < soft + e.z + e.w + 0.420 * torn) {
    let ev = P_evol();
    let q = vec3f(p.x - P_drift().x, p.y - ev.y, p.z - P_drift().y);
    let ld = log2(max(fp / 14.0, 1.0));
    let t = textureSampleLevel(detailTex, detailTexSampler, q / TILE_D + vec3f(n.b, n.a, n.g) * mix(0.05, 0.110, torn), ld);
    // billowy upwards, wispy where the cloud evaporates
    let wisp = torn;
    d -= e.z * mix(1.0 - t.r, t.g * 1.1, wisp * 0.7);
    grainHere = 0.6 * t.g + 0.4 * n.b;
    if (e.w > 0.0 && fp < 30.0) {
      let t2 = textureSampleLevel(detailTex, detailTexSampler, q.zxy / TILE_N, log2(max(fp / 4.0, 1.0)));
      let near = 1.0 - smoothstep(12.0, 30.0, fp);
      d -= e.w * mix(0.5, mix(1.0 - t2.r, t2.g, wisp), near);
    } else { d -= e.w * 0.5; }
    if (d <= 0.0) { return d; }
  }
  return smoothstep(0.0, soft, d) * veilAt(d, torn, pr.st) * (0.45 + 0.55 * sat(pr.y / P_shape2().z)) * (0.35 + 1.1 * n.r * n.r + 0.35 * n.g);
}

/** Sun-ward density for the short local steps; fine adds the small billows. */
fn densityMid(p: vec3f, lod: f32, fine: bool) -> f32 {
  let alt = p.y + dot(p.xz, p.xz) / EARTH2;
  let w = weatherAt(p.xz, 0.0);
  let pr = profileAt(w, alt);
  let e = mix(P_eroC(), P_eroS(), pr.st);
  if (pr.p <= 0.0) { return 0.0; }
  let n = textureSampleLevel(baseTex, baseTexSampler, baseUV(p), lod);
  let d0 = pr.p - carve(pr, e, n);
  if (d0 <= 0.0) { return 0.0; }
  var d = d0 - (e.z + e.w) * 0.5;
  if (fine) {
    let q = vec3f(p.x - P_drift().x, p.y - P_evol().y, p.z - P_drift().y);
    let t = textureSampleLevel(detailTex, detailTexSampler, q / TILE_D + vec3f(n.b, n.a, n.g) * 0.05, lod);
    d = d0 - e.z * (1.0 - t.r) - e.w * 0.5;
  }
  return smoothstep(0.0, P_shape2().y, d) * veilAt(d, tornAt(pr, n.a * 0.55 + n.b * 0.45), pr.st) * (0.45 + 0.55 * sat(pr.y / P_shape2().z));
}

/** Rayleigh and aerosol column (km) along the first t metres. */
fn column(t: f32, c: f32, dy: f32, k: f32) -> vec2f {
  var s = vec2f(0.0);
  for (var i = 0; i < 4; i++) {
    let a = f32(i) * 0.25;
    let b = a + 0.25;
    let x0 = a * a * t;
    let x1 = b * b * t;
    let x = 0.5 * (x0 + x1);
    let alt = max(c + x * dy + x * x * k, 0.0) * 0.001;
    s += vec2f(exp(-alt / RAY_H), exp(-alt / MIE_H)) * (x1 - x0) * 0.001;
  }
  return s;
}

/** Interleaved gradient noise. */
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(0.06711056 * p.x + 0.00583715 * p.y)); }

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u) {
  // each frame marches a small share of the layer: whole 8x8 blocks (coherent rays), in an order that spreads any share evenly over the dome (even load)
  let block = ((u32(P_frame().x) + wid.x) * 10125u) & (LAYER_ROW * LAYER_ROW - 1u);
  let px = vec2u(block % LAYER_ROW, block / LAYER_ROW) * 8u + lid.xy;
  let lat = P_frame().zw;
  let uv = (vec2f(px) + 0.5 + lat) / LAYER;
  let d = skyDir(uv);
  let sh = P_shell();
  let c = sh.w;
  let k = max(1.0 - d.y * d.y, 0.0) / EARTH2;
  let dMax = sh.z;
  let tb = hitAlt(sh.x - P_st().w * 0.55, c, d.y, k);
  let tt = min(hitAlt(sh.y + P_st().w * 0.45, c, d.y, k), dMax);

  var L = vec3f(0.0);
  var T = 1.0;
  var tw = 0.0;

  let Ld = P_light().xyz;
  let cosT = dot(d, Ld);
  let seg = tt - tb;
  let texel = 0.0021; // map texel in radians, roughly

  if (seg > 0.0 && P_haze().z > 0.0) {
    let jit = fract(ign(vec2f(px) * 2.0 + lat * 4.0) + P_layer().y);
    let horiz = max(length(d.xz), 0.02);
    let grad = P_shape2().w * horiz;
    let relief = 0.0008 * P_st().w * horiz;
    var t = tb;
    var prev = tb;
    var mode = 0; // 0 walking through clear air, 1 homing in on a surface, 2 inside
    var lo = 0.0;
    var hi = 0.0;
    var j = 0;
    var st = 0.0;
    var miss = 0;
    var air = 0;
    let opt = P_opt();
    let sg = opt.x;
    let E = P_lightE().rgb;
    // phase octaves
    let ph0 = 0.72 * hg(0.80, cosT) + 0.28 * hg(-0.22, cosT);
    let ph1 = 0.72 * hg(0.52, cosT) + 0.28 * hg(-0.12, cosT);
    let skyUp = amb[40].rgb;
    let ground = amb[41].rgb;
    let city = P_city().rgb;
    let lamps = city.r > 0.0;
    let deckL = P_haze().y;
    // light reaching the side that faces us, from the horizon behind us (a base seen from right below faces no sky at all)
    let back = -d.xz / horiz;
    let facing = max(amb[45].rgb + 1.57 * (amb[43].rgb * back.x + amb[48].rgb * back.y), amb[45].rgb * 0.06) * 0.32 * (1.0 - 0.9 * d.y) * (1.0 - deckL);
    // sunlight at the cloud, updated whenever the ray enters one
    var Es = vec3f(0.0);
    var Ed = vec3f(0.0);
    var bounce = ground;
    // 0 ground light from below, 1 street lamps
    var lampShare = 0.0;
    let deep = slate(P_lake().z); let dusk = (1.0 - smoothstep(0.10, 0.38, Ld.y)) * (1.0 - deckL);
    var i = 0;
    for (; i < STEPS; i++) {
      if (t >= tt || T < 0.015) { break; }
      let xz = d.xz * t;
      let alt = c + t * d.y + t * t * k;
      let fp = t * texel;
      let w = weatherAt(xz, log2(max(fp / 62.5, 1.0)));
      let pr = profileAt(w, alt);
      let p = vec3f(xz.x, alt - t * t * k, xz.y);
      var den = 0.0;
      if (pr.p > 0.0) { den = densityHi(p, pr, fp); }
      if (mode == 1) {
        if (den > 0.001) { hi = t; } else { lo = t; }
        j++;
        if (j >= 6 || hi - lo < max(8.0, fp * 0.8)) { 
          mode = 2; miss = 0; st = max(9.0, fp * 1.2); t = hi + st * (0.2 + 0.5 * jit);
          let rg = RG + alt * 0.001;
          Es = E * lightT(rg, Ld.y + dot(Ld.xz, xz) * 0.001 / rg);
          Ed = mix(Es, lum(Es) * vec3f(0.955, 1.0, 1.06), 0.7 * deckL);
          if (lamps) {
            let cl = city * (cityLight(xz) * mix(2.6, 1.0, deckL)); // heaps over a lit city are far brighter than the clear sky between them
            bounce = ground + cl;
            lampShare = lum(cl) / max(lum(bounce), 1e-9);
          }
        } else { t = 0.5 * (lo + hi); }
        continue;
      }
      // a ray that keeps finding nothing takes longer steps: the few that skim along clouds would otherwise hold up everything else
      let fine = max(16.0, fp * 3.8) * (0.7 + 0.6 * jit) * (1.0 + 0.045 * f32(air));
      if (den <= 0.001) {
        if (mode == 2) {
          miss++;
          if (miss > 1) { mode = 0; air = 0; }
          t += st;
          continue;
        }
        prev = t;
        air++;
        let rise = max(d.y + 2.0 * t * k, 0.01);
        // the local base undulates, so close in on it with both speeds
        if (pr.y <= 0.0) { t += max(-pr.y / (rise + relief), fine); }
        else if (pr.y < P_shape2().x) { t += max(fine, 0.22 * P_shape2().x / rise); }
        else if (pr.p > 0.0) { t += max(fine, -den * 200.0); }
        else { t += clamp(-pr.p / grad, fine, 6000.0); }
        continue;
      }
      if (mode == 0) {
        lo = prev; hi = t; j = 0; mode = 1;
        t = 0.5 * (lo + hi);
        continue;
      }
      miss = 0;
      let sigma = den * sg;
      // light: short local steps with detail, the volume grid for everything beyond
      let s1 = clamp(fp * 4.0, 20.0, 90.0);
      let s2 = s1 * 3.2;
      let lod = log2(max(fp / 24.0, 1.0));
      let da = densityMid(p + Ld * s1, lod, true);
      let db = densityMid(p + Ld * s2, lod + 0.7, false);
      let far = p + Ld * (s2 * 1.5);
      let altF = far.y + dot(far.xz, far.xz) / EARTH2;
      let gu = vec3f(lgUnwarp(far.xz) * 0.5 + 0.5, sat((altF - sh.x) / (sh.y - sh.x)));
      let g = textureSampleLevel(lightGrid, lightGridSampler, gu, 0.0);
      let tauS = sg * (den * s1 * 0.5 + da * s1 + db * s2) + g.r * step(altF, sh.y);
      let q = opt.y;
      // single scattering, a forward second octave, and a diffuse tail: steep near the surface (relief), slow in the depth (two-stream)
      let powder = mix(1.0, 1.0 - exp(-2.2 * tauS - 3.9 * pr.p), P_look().x);
      let diff = P_look().y * (0.50 / (1.0 + tauS / 2.2) + 0.50 / (1.0 + tauS / (1.55 * q)));
      let sunS = Es * (ph0 * exp(-tauS) + 0.5 * ph1 * exp(-0.38 * tauS)) + Ed * (diff * powder);
      let up = skyUp * P_look().z / (1.0 + g.g / q);
      // what we can see is open to the ground too, even in hollows that are too small for the volume grid
      let open = 3.0 - 2.0 * log(max(T, 1e-3));
      // (and from the middle of a lit city whatever we see is lit by its lamps)
      let dn = bounce * P_look().w / (1.0 + mix(g.b, min(g.b, open), mix(0.7, 1.0, lampShare)) / (q * 0.75));
      // what we can see is also open to the sky on our side
      let side = facing / (1.0 - 0.45 * log(max(T, 1e-3)));
      // lumps of a deck hang into the dark, hollows reach towards the light
      let lump = 0.8 * (w.w - 0.60) + 0.30 * (w.y - 0.45) - 0.85 * (noiseHere.r - 0.62) - 0.30 * (noiseHere.g - 0.62);
      // heaps: on the lit side billows catch the light and folds stay dark, underneath it is the other way round
      let fold = 0.75 * (noiseHere.r - 0.62) + 0.85 * (noiseHere.g - 0.62);
      let relit = exp(mix(1.60 * (fold - 0.05) * mix(1.0, -0.6, smoothstep(3.0, 14.0, tauS)), opt.w * (lump - 0.10), pr.st));
      // lamps shine on what hangs down and is thick: the pattern of a night deck is the negative of the day's
      let below = exp(mix(1.3 * lampShare * fold, mix(-0.9, 1.25, lampShare) * lump, max(pr.st, deckL)));
      let belly = exp((1.200 - 0.9 * lampShare) * smoothstep(3.0, 14.0, tauS) * (1.0 - pr.st) * (1.0 - smoothstep(0.0, 0.3, deckL)) * (3.2 * (0.5 - grainHere) - 0.70));
      // what has come through a thick heap has lost a little of its red
      // (before a low sun much more: rims of warm light around bodies that have nothing but the blue of the sky)
      let cool = mix(vec3f(1.0), mix(vec3f(0.95, 1.0, 1.06), vec3f(0.50, 0.68, 0.98), dusk), smoothstep(1.5, 12.0, tauS) * (1.0 - pr.st) * (1.0 - lampShare));
      let S = ((sunS + up) * relit * deep * cool + dn * below + side) * belly;
      let Ts = exp(-sigma * st);
      let a = T * (1.0 - Ts);
      L += a * S;
      tw += a * t;
      T *= Ts;
      t += st;
      st = min(st * 1.4, max(400.0, fp * 6.0));
    }
    if (i >= STEPS && deckL > 0.0) {
      // a ray that kept skimming lumps: the rest of it is deck
      let a = T * deckL;
      L += a * amb[42].rgb;
      tw += a * t;
      T -= a;
    }
  }

  // aerial perspective up to the mean cloud distance
  let hz = P_haze();
  var op = 1.0 - T;
  var dist = select(dMax, tw / max(op, 1e-4), op > 1e-4);
  if (T < 0.015) { L /= op; T = 0.0; op = 1.0; }
  // light leaves the underside of a thick deck mostly downwards: the zenith is brighter than the horizon
  let limb = mix(1.0, 0.52 + 0.80 * max(d.y, 0.0), P_haze().y);
  L *= limb;
  // beyond the reach of the march an overcast deck still closes the sky
  let reach = smoothstep(0.62 * dMax, 0.97 * dMax, max(tb, dist));
  let deck = P_haze().y;
  let under = amb[42].rgb;
  if (reach > 0.0) {
    L = mix(L, under * deck * (limb + P_haze().w * 0.1), reach);
    // falling snow and rain hide the last gap at the horizon
    let gap = 1.0 - P_haze().w;
    T = mix(T, (1.0 - deck) * gap * gap * gap * gap, reach);
    op = 1.0 - T;
    dist = mix(dist, dMax, reach);
  }
  if (op > 1e-4) {
    let mE = hazeE();
    let co = column(dist, c, d.y, k);
    let cInf = column(260000.0, c, d.y, k);
    let tau = RAY_S * co.x + (mE + hz.x) * co.y;
    let tauInf = RAY_S * cInf.x + mE * cInf.y;
    let Tap = exp(-tau);
    // close to the sun the air in front of a cloud lies in that cloud's own shadow
    let own = mix(1.0, T, smoothstep(0.75, 0.98, cosT));
    let suv = skyTexUV(d);
    let air = skyLutCubic(suv) + textureSampleLevel(mieLut, mieLutSampler, suv, 0.0).rgb * phaseM(cosT) * own;
    let clear = air * (vec3f(1.0) - exp(-(RAY_S * co.x + mE * co.y))) / max(vec3f(1.0) - exp(-tauInf), vec3f(1e-5));
    let inS = mix(clear, under * 0.80 * (vec3f(1.0) - Tap), max(deck, hz.w));
    L = L * Tap + inS * op;
  }
  textureStore(scratchOut, vec2i(px), vec4f(max(L, vec3f(0.0)), T));
}
