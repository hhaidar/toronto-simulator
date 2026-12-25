//VERTEX
#include "frame"
attribute aPos: vec3f;
attribute aNormal: vec3f;
attribute aUv: vec2f;
attribute aSkin: vec4f;
uniform matrix_model: mat4x4f;
uniform before: mat4x4f;     // the same a frame ago
#ifdef HERD
var<storage, read> herd: array<vec4f>; // x, y, z, heading; size, random, share of the swell it rides, 0
var<storage, read> pick: array<u32>;   // the ones in sight
#endif
#ifdef FLEET
uniform deck: vec4f;                    // lamps on board light what lies between these heights, this far from the middle, this strongly
varying vLamp: f32;
var<storage, read> fleet: array<vec4f>; // eight per boat: three rows of its matrix, the same a frame ago; swing of the sails, their belly, kind of cloth, paint; 0
var<storage, read> pick: array<u32>;
#endif
varying vW: vec3f;
varying vOld: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vSkin: vec4f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput;
#ifdef HERD
  let who = pick[input.instanceIndex]; let a = herd[who * 2u]; let b = herd[who * 2u + 1u]; let cs = vec2f(cos(a.w), sin(a.w)); let t = frame.camPos.w * 1.15 + b.y * 40.0; let rock = b.z * vec2f(sin(t), cos(t * 0.83 + b.y * 9.0)) * clamp(frame.wx1.z * 0.005, 0.004, 0.05);
  var q = input.aPos * b.x; q += vec3f(q.y * rock.y * 0.5, q.z * rock.x - q.x * rock.y * 0.5, -q.y * rock.x); let w = vec4f(a.x + q.x * cs.x - q.z * cs.y, a.y + q.y + b.z * 0.05 * sin(t * 0.7), a.z + q.x * cs.y + q.z * cs.x, 1.0);
  let n = input.aNormal; o.vN = vec3f(n.x * cs.x - n.z * cs.y, n.y, n.x * cs.y + n.z * cs.x); o.vW = w.xyz; o.vOld = w.xyz; o.vUv = input.aUv; o.vSkin = input.aSkin; if (o.vSkin.y < 0.0) { let hue = fract(b.y * 13.7); o.vSkin = vec4f(o.vSkin.x, select(select(select(vec3f(0.62, 0.62, 0.61), vec3f(0.012, 0.03, 0.12), hue > 0.35), vec3f(0.22, 0.012, 0.012), hue > 0.62), vec3f(0.012, 0.012, 0.014), hue > 0.8)); } o.position = frame.viewProj * onLand(w.xyz); return o;
#else
#ifdef FLEET
  let who = pick[input.instanceIndex] * 8u; let rig = fleet[who + 6u]; var q = input.aPos; var n = input.aNormal; o.vUv = input.aUv; o.vSkin = input.aSkin;
  o.vLamp = uniform.deck.w * smoothstep(uniform.deck.x, uniform.deck.x + 0.05, q.y) * smoothstep(uniform.deck.y, uniform.deck.y - 0.05, q.y) * smoothstep(uniform.deck.z + 1.5, uniform.deck.z - 1.0, abs(q.x));
  if (input.aSkin.x > 15.5) { // sails and spars swing about their mast or stay; the wind fills them to leeward
    let ax = normalize(vec3f(-input.aSkin.z, 1.0, 0.0)); let a = rig.x * input.aSkin.w; let c = cos(a); let s = sin(a); var r = q - vec3f(input.aSkin.y, 0.0, 0.0); let belly = vec3f(1.0, 1.0, rig.y); r *= belly; n = normalize(n * vec3f(1.0, 1.0, select(rig.y, 0.05, abs(rig.y) < 0.05) ));
    q = vec3f(input.aSkin.y, 0.0, 0.0) + r * c + cross(ax, r) * s + ax * dot(ax, r) * (1.0 - c); n = n * c + cross(ax, n) * s + ax * dot(ax, n) * (1.0 - c); o.vSkin = vec4f(input.aSkin.x, select(select(vec3f(0.80, 0.79, 0.76), vec3f(0.66, 0.58, 0.43), rig.z > 0.72), vec3f(0.30, 0.31, 0.33), rig.z > 0.86));
  } else if (input.aSkin.y < 0.0) { o.vSkin = vec4f(o.vSkin.x, select(select(select(vec3f(0.62, 0.62, 0.61), vec3f(0.012, 0.03, 0.12), rig.w > 0.35), vec3f(0.22, 0.012, 0.012), rig.w > 0.62), vec3f(0.012, 0.012, 0.014), rig.w > 0.8)); }
  let p = vec4f(q, 1.0); let w = vec3f(dot(fleet[who], p), dot(fleet[who + 1u], p), dot(fleet[who + 2u], p)); o.vOld = vec3f(dot(fleet[who + 3u], p), dot(fleet[who + 4u], p), dot(fleet[who + 5u], p)); o.vN = vec3f(dot(fleet[who].xyz, n), dot(fleet[who + 1u].xyz, n), dot(fleet[who + 2u].xyz, n)); o.vW = w; o.position = frame.viewProj * onLand(w); return o;
#else
  let w = uniform.matrix_model * vec4f(input.aPos, 1.0); o.vW = w.xyz; o.vOld = (uniform.before * vec4f(input.aPos, 1.0)).xyz; o.vN = (uniform.matrix_model * vec4f(input.aNormal, 0.0)).xyz; o.vUv = input.aUv; o.vSkin = input.aSkin; o.position = frame.viewProj * onLand(w.xyz); return o;
#endif
#endif
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
varying vW: vec3f;
varying vOld: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vSkin: vec4f;
#ifdef FLEET
varying vLamp: f32;
#endif
/** How much of a pixel an opening covers that repeats every `p` metres and is `w` wide; its mean once pixels are too large. */
fn slot(x: f32, p: f32, w: f32, fp: f32) -> f32 { let d = abs(fract(x / p) - 0.5) * p; return mix(sat((w * 0.5 - d) / max(fp, 0.01) + 0.5), w / p, smoothstep(0.35, 0.9, fp / p)); }
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let uv = input.vUv; let k = input.vSkin; let kind = u32(k.x + 0.5); let fp = max(length(dpdx(w)), length(dpdy(w))) * 0.8; let to = normalize(frame.camPos.xyz - w); var n = normalize(input.vN); if (dot(n, to) < 0.0) { n = -n; }
  let dirt = grain(w, 0.045, fp); let fine = grain(w, 0.5, fp); let night = frame.sunDir.w; var s = Surf(vec3f(0.3), 0.85, n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
  if (kind <= 3u) { // walls with windows
    let r = k.y; let id = u32(r * 65535.0); let tall = k.w; let wide = k.z; var bay = 3.1; var win = vec2f(1.15, 1.35); var floor_ = 2.9; var sill = 0.55; var lit = 0.42; var wall = vec3f(0.0); var pane = vec3f(0.018, 0.022, 0.026);
    if (kind == 0u) { let c = hash1(id, 1u); wall = select(select(select(vec3f(0.52, 0.50, 0.45), vec3f(0.20, 0.27, 0.31), c > 0.3), vec3f(0.40, 0.33, 0.17), c > 0.5), select(vec3f(0.17, 0.24, 0.17), vec3f(0.34, 0.10, 0.075), c > 0.85), c > 0.7); wall *= 1.0 - 0.18 * slot(uv.y, 0.16, 0.035, fp); }
    else if (kind == 1u) { wall = mix(vec3f(0.36, 0.38, 0.40), select(vec3f(0.44, 0.42, 0.38), vec3f(0.20, 0.27, 0.36), hash1(id, 1u) > 0.6), 0.6); wall *= 0.88 + 0.24 * slot(uv.x, 0.3, 0.15, fp); bay = 7.0; win = vec2f(3.4, 0.9); floor_ = max(tall, 4.0); sill = floor_ * 0.68; lit = 0.5; }
    else if (kind == 2u) { wall = vec3f(0.30, 0.31, 0.32) * (0.7 + 0.6 * hash1(id, 1u)); bay = 1.6; win = vec2f(1.5, 2.45); floor_ = 3.6; sill = 0.7; lit = 0.08 + 0.4 * hash1(id, 8u); pane = vec3f(0.022, 0.034, 0.040); }
    else { let c = hash1(id, 1u); wall = select(select(vec3f(0.21, 0.088, 0.062), vec3f(0.27, 0.20, 0.145), c > 0.45), vec3f(0.36, 0.34, 0.31), c > 0.7) * (0.85 + 0.3 * grain(w, 1.7, fp)); bay = 3.4; win = vec2f(1.35, 1.7); floor_ = 3.4; sill = 0.85; lit = 0.38; }
    let bays = max(round(wide / bay), 1.0); let step_ = wide / bays; let u = uv.x; let fl = floor(uv.y / floor_); let fits = step((fl + 1.0) * floor_, tall + 0.4) * step(1.6, wide); let open = slot(u, step_, min(win.x, step_ * 0.94), fp) * slot(uv.y - fl * floor_ - sill - win.y * 0.5 + floor_ * 0.5, floor_, win.y, fp) * fits;
    let h = hashU3(id, u32(floor(u / step_)), u32(max(fl, 0.0))); let blur = smoothstep(step_ * 0.4, step_ * 1.2, fp); let on = mix(step(hash1(h, 3u), lit), lit, blur); let warm = mix(vec3f(1.0, 0.62, 0.32), vec3f(0.92, 0.95, 1.0), select(0.15 * hash1(h, 5u), 0.75, kind == 1u || kind == 2u));
    // close by: a frame, glazing bars, a blind drawn to some height, and a room that is brighter near its ceiling
    let q = vec2f((fract(u / step_) - 0.5) * step_ / win.x, (uv.y - fl * floor_ - sill) / win.y); let sharp_ = 1.0 - smoothstep(0.04, 0.16, fp); let bar_ = select(0.0, sharp_, kind == 0u || kind == 3u) * step(min(min(abs(q.x) * win.x, abs(q.y - 0.5) * win.y), 9.0), 0.028); let blind = step(1.0 - 0.75 * hash1(h, 6u) * step(0.45, hash1(h, 7u)), q.y) * sharp_;
    let rim = sharp_ * smoothstep(0.09 + fp, 0.09, max(abs(fract(u / step_) - 0.5) * step_ - win.x * 0.5, abs(uv.y - fl * floor_ - sill - win.y * 0.5) - win.y * 0.5)) * (1.0 - open) * fits * select(0.0, 1.0, kind == 0u || kind == 3u); wall = mix(wall, vec3f(0.5, 0.5, 0.48), rim); pane = mix(mix(pane, vec3f(0.42, 0.40, 0.36), blind * 0.8), vec3f(0.45), bar_);
    let room = mix(1.0, (0.35 + 0.9 * sq(sat(q.y))) * (0.7 + 0.6 * vnoise(q * vec2f(2.3, 1.7) + f32(h & 63u))) * (1.0 - 0.45 * blind) * (1.0 - 0.9 * bar_), sharp_);
    s.albedo = mix(wall * (0.72 + 0.5 * dirt) * mix(0.75, 1.0, smoothstep(0.0, 0.8, uv.y)), pane, open); s.rough = mix(0.88, 0.09, open); s.emissive = warm * room * on * open * night * (0.35 + 1.0 * mix(hash1(h, 4u), 0.5, blur)) * select(0.8, 0.42, kind == 2u); s.ao = mix(0.8, 1.0, smoothstep(0.0, 1.5, uv.y));
  } else if (kind == 4u) { s.albedo = vec3f(0.36, 0.35, 0.325) * (0.62 + 0.7 * dirt) * (0.94 + 0.12 * slot(uv.y, 2.4, 2.3, fp)) * (1.0 - 0.3 * smoothstep(0.55, 0.9, grain(vec3f(w.x, w.y * 0.08, w.z), 0.2, fp))); }
  else if (kind == 5u) { s.albedo = k.yzw * (0.75 + 0.5 * dirt) * (0.85 + 0.3 * fine); }
  else if (kind == 6u) { s.albedo = k.yzw * (0.7 + 0.6 * fine) * (0.86 + 0.14 * slot(uv.y, 0.24, 0.19, fp)); }
  else if (kind == 7u) { s.albedo = k.yzw * (0.8 + 0.4 * dirt) * (0.88 + 0.16 * slot(uv.x, 0.6, 0.52, fp)); s.rough = 0.42; }
  else if (kind == 8u) { s.albedo = k.yzw * (0.82 + 0.36 * dirt); s.rough = 0.75; }
  else if (kind == 9u) { s.albedo = k.yzw; s.rough = 0.22; }
  else if (kind == 10u) { s.albedo = vec3f(0.016, 0.022, 0.026); s.rough = 0.06; s.emissive = k.yzw * night; }
  else if (kind == 11u) { let board = floor(uv.x / 0.15); s.albedo = k.yzw * (0.62 + 0.75 * mix(hash1(u32(abs(board)) + 7u, 2u), 0.5, smoothstep(0.05, 0.2, fp))) * (1.0 - 0.6 * slot(uv.x, 0.15, 0.012, fp)) * (0.8 + 0.4 * fine); }
  else if (kind == 12u) { // aircraft: white hull, a row of cabin windows, cockpit glass drawn by the caller
    s.albedo = k.yzw; s.rough = 0.2; let row = slot(uv.y - 0.47 + 0.5, 1.0, 0.36, fp) * step(-0.2, uv.y) * step(uv.y, 1.1); let o = row * slot(uv.x, 0.78, 0.28, fp) * step(-9.6, uv.x) * step(uv.x, 9.8) * step(abs(n.y), 0.75); s.albedo = mix(s.albedo, vec3f(0.02, 0.025, 0.03), o); s.emissive = vec3f(1.0, 0.86, 0.66) * o * night * 1.3;
  } else if (kind == 13u) { // the Cinesphere: triangles of steel tube over white panels
    let q = vec2f(atan2(n.z, n.x) * 5.1, asin(clamp(n.y, -1.0, 1.0)) * 5.1); let a = min(min(abs(fract(q.y * 1.155) - 0.5), abs(fract(q.x + q.y * 0.577) - 0.5)), abs(fract(q.x - q.y * 0.577) - 0.5)); let line_ = 1.0 - smoothstep(0.03, 0.05 + fp * 0.35, a); s.albedo = mix(vec3f(0.62, 0.63, 0.64), vec3f(0.30, 0.31, 0.33), line_ * (1.0 - smoothstep(0.6, 2.0, fp))); s.rough = 0.4;
    let g = hashU2(bitcast<u32>(i32(floor(q.x + q.y * 0.577))), bitcast<u32>(i32(floor(q.x - q.y * 0.577)))); s.emissive = (vec3f(0.5, 0.65, 1.0) * 0.5 + 0.5 * vec3f(1.0, 0.5, 0.9) * (0.5 + 0.5 * sin(frame.camPos.w * 0.35 + n.y * 2.5 + f32(g & 7u)))) * night * 0.8 * (1.0 - line_);
  } else if (kind == 14u) { // a spinning propeller
    let r = length(uv); if (r > 1.0 || noise1(vec2u(input.position.xy), frame.count.x, 3u) > 0.16 + 0.5 * smoothstep(0.12, 0.05, r) + 0.12 * smoothstep(0.90, 0.95, r)) { discard; } s.albedo = mix(vec3f(0.05), vec3f(0.55, 0.42, 0.08), smoothstep(0.88, 0.92, r));
  } else if (kind == 16u) { // sailcloth: panels, battens, and the sun shining through
    let seam = 1.0 - 0.13 * slot(uv.y - uv.x * 0.35, 0.92, 0.035, fp); let batten = 1.0 - 0.10 * slot(uv.y + 0.5, 2.3, 0.05, fp) * smoothstep(0.3, 0.6, uv.x); let cloth = k.yzw * seam * batten * (0.95 + 0.1 * fine); s.albedo = cloth; s.rough = 0.62;
    let back = sat(-dot(n, frame.keyDir.xyz)); s.emissive = cloth * k.yzw * (frame.keyCol.rgb * back * 0.42 / PI + frame.amb.rgb * 0.16);
  } else if (kind == 17u) { s.albedo = vec3f(0.44, 0.45, 0.46); s.rough = 0.35;
  } else { s.albedo = k.yzw * (0.8 + 0.4 * dirt) * (0.88 + 0.24 * fine); s.rough = 0.86; }
#ifdef FLEET
  if (kind != 10u) { s.emissive += s.albedo * vec3f(1.0, 0.72, 0.44) * night * input.vLamp * (0.75 + 0.25 * n.y); }
#endif
  s = applyWeather(s, w, n, 1.0, fp); return writeSurf(s, s.n, velocityOf(w, input.vOld));
}
