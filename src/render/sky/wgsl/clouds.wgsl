// Cloud field. Heights and distances in metres. Needs weatherTex, baseTex (+ detailTex when HIRES).
const TILE_W: f32 = 64000.0;
const TILE_B: f32 = 4923.0769;
const TILE_D: f32 = 703.2967;
const TILE_N: f32 = 193.3535;
const EARTH2: f32 = 12742000.0;

/** p: depth in the un-eroded cloud, st: 0 heap .. 1 sheet, h: height in the shell 0..1, y: metres above the base, v: vigour of the heap 0..1 (young and towering, or old and falling apart). */
struct Prof { p: f32, st: f32, h: f32, y: f32, v: f32 }

fn weatherAt(xz: vec2f, lod: f32) -> vec4f {
  var w = textureSampleLevel(weatherTex, weatherTexSampler, (xz - P_drift().xy) / TILE_W, lod);
  // on fair days the heaps pass beside the sun, not in front of it: a street without sunshine is a sad sight
  let c = dot(normalize(vec3f(xz.x, max(P_shell().x * 1.3 - P_shell().w, 100.0), xz.y)), P_light().xyz);
  // (its rim follows the thick and thin places of the clouds, or it would be seen as a circle cut out of a big one; a low sun keeps its glowing neighbours)
  w.x -= P_evol().w * (0.30 * smoothstep(0.55, 0.95, c) * smoothstep(0.10, 0.45, P_light().y) + 0.75 * smoothstep(0.90, 0.985, c + 0.16 * (w.w - 0.45) - 0.10 * (w.z - 0.5))); return w;
}

/** Distance-like interior profile: > 0 inside the un-eroded cloud, grows towards the core. */
fn profileAt(w: vec4f, alt: f32) -> Prof {
  let sh = P_shell();
  let cu = P_cu();
  let st = P_st();
  let y = alt - sh.x - (w.w - 0.45) * st.w;
  let h = y / (sh.y - sh.x);
  let hp = max(h, 0.0);
  // neighbouring heaps are of one age, and turrets stand on the strong ones
  let v = sat(1.9 * (w.z - 0.5) + 0.5);
  let pc = (w.x - cu.x) * cu.y - cu.z * pow(hp / max(0.48 + 0.50 * v + 1.0 * (w.w - 0.45), 0.24), cu.w) - 20.0 * max(h - 0.75, 0.0) * max(h - 0.75, 0.0);
  let hs = hp / (st.z * clamp(0.10 + 0.75 * w.z + 0.85 * (w.y - 0.10), 0.22 + 0.33 * P_haze().y, 1.5));
  let hs2 = hs * hs;
  let ps = min((w.y - st.x) * st.y, 1.0) - hs2 * hs2;
  let stw = smoothstep(-0.25, 0.25, ps - pc);
  // flat condensation level
  let base = smoothstep(0.0, 1.0, y / P_shape2().x);
  let p = max(pc, ps);
  return Prof(select(p * base - (1.0 - base) * 0.2, -1.0, y <= 0.0), stw, h, y, v);
}

/** What the billows take away. Air rising in a heap condenses at one height, so its foot is one flat, wide floor; the higher it gets, the deeper it is carved into turrets. */
fn carve(pr: Prof, e: vec4f, n: vec4f) -> f32 {
  let up = smoothstep(0.0, 0.17, pr.h); let deep = mix(vec2f(mix(0.62, 1.50, up), mix(1.25, 1.50, up)), vec2f(1.0), pr.st);
  // (the outline of that floor is ragged all the same: seen from the street, a smooth one makes a pancake)
  // (and what would be left all alone beside a heap, a popcorn of single billows, goes altogether)
  return mix(0.44 * e.x, e.x * (1.0 - n.r), deep.x) + mix(0.44 * e.y, e.y * (1.0 - n.g), deep.y) + 0.34 * (1.0 - smoothstep(0.10, 0.80, pr.p)) * (1.0 - pr.st);
}
/** How torn a heap is, 0..1: an old one all over, a growing one only a little around its foot. */
fn tornAt(pr: Prof, age: f32) -> f32 { return max(0.85 * (1.0 - smoothstep(30.0, 320.0, pr.y)), smoothstep(0.46, 0.70, age + 0.35 * (0.45 - pr.v)) * (1.0 - pr.st)); }

/** Only the heart of a heap is solid: fringes and small scraps are veils that let the sky through. d = depth inside the cloud. */
fn veilAt(d: f32, torn: f32, st: f32) -> f32 { return mix(0.045 + 0.955 * smoothstep(0.0, mix(0.300, 0.460, torn), d), 1.0, st); }

fn baseUV(p: vec3f) -> vec3f {
  let e = P_evol();
  return vec3f(p.x - P_drift().x - P_drift().z, p.y - e.x, p.z - P_drift().y - P_drift().w) / TILE_B;
}

/** Cheap density (0..1) for light transport: big shapes only. */
fn densityLo(p: vec3f, alt: f32, w: vec4f, lod: f32) -> f32 {
  let pr = profileAt(w, alt);
  let ec = P_eroC();
  let es = P_eroS();
  let e = mix(ec, es, pr.st);
  if (pr.p - 0.25 * (e.z + e.w) <= 0.0) { return 0.0; }
  let n = textureSampleLevel(baseTex, baseTexSampler, baseUV(p), lod);
  let d = pr.p - carve(pr, e, n) - 0.45 * (e.z + e.w);
  return smoothstep(-0.02, P_shape2().y * 1.6 + 0.02, d) * (0.45 + 0.55 * sat(pr.y / P_shape2().z));
}
