// Colours of clothes, hair and skin. The word `look` of everybody (src/world/looks.ts) names four colours; wear.webp says where in the picture which of them goes.
// Needs `paintTex`, `wearTex` and `wearTexSampler`. (A texture for the table: a shader may have only eight storage buffers.)
const PAINT_ROWS = 120u;
fn paint(i: u32) -> vec4f { return textureLoad(paintTex, vec2u(i, 0u), 0); }
struct Dress { c: vec3f, /** how much of this spot is skin */ skin: f32 }
fn dressLum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
/** A colour of the picture in the colour `to`, where the whole garment was `mean`: its folds stay, and a little of its pattern. The same as `dyed` in looks.ts. */
fn dyed(c: vec3f, mean: vec3f, to: vec3f) -> vec3f {
  let m = max(dressLum(mean), 0.004); let l = max(dressLum(c), 0.0005); let g = pow(l / m, 0.5 + 0.38 * saturate((m - 0.015) / 0.12));
  return min(to * g * pow(clamp((c + 0.002) / l / ((mean + 0.002) / m), vec3f(0.6), vec3f(1.7)), vec3f(0.35)), vec3f(0.86));
}
/** The same for hair. A spot that is half hair and half forehead is many times brighter than the hair: it may shine half as much again, not more, or a fair seam runs along the hairline. */
fn combed(c: vec3f, mean: vec3f, to: vec3f) -> vec3f { let h = dyed(c, mean, to); let g = dressLum(h) / max(dressLum(to), 0.002); return h * select(1.0, (1.0 + 0.5 * (1.0 - exp(2.0 - 2.0 * g))) / max(g, 1.0), g > 1.0); }
/** Small flowers, dots or leaves on a summer dress: how much of the second colour is here. */
fn printed(uv: vec2f, kind: u32, seed: u32) -> f32 {
  let q = uv * select(44.0, 62.0, kind == 2u) + vec2f(0.5 * floor(uv.y * select(44.0, 62.0, kind == 2u)), 0.0); let cell = floor(q); var p = fract(q) - 0.5; let h = fract(sin(dot(cell, vec2f(12.99, 78.23)) + f32(seed)) * 43758.5); if (kind == 2u) { return 1.0 - smoothstep(0.2, 0.26, length(p)); }
  p += (vec2f(h, fract(h * 7.3)) - 0.5) * 0.3; let a = atan2(p.y, p.x) + h * 6.28; let r = length(p); if (kind == 3u) { let d = vec2f(cos(h * 6.28) * p.x + sin(h * 6.28) * p.y, -sin(h * 6.28) * p.x + cos(h * 6.28) * p.y); return 1.0 - smoothstep(0.8, 1.1, length(d / vec2f(0.34, 0.12))); }
  return (1.0 - smoothstep(0.8, 1.05, r / (0.2 + 0.1 * cos(a * 5.0)))) * smoothstep(0.05, 0.08, r);
}
fn dress(t: vec3f, uv: vec2f, dx: vec2f, dy: vec2f, layer: u32, look: u32) -> Dress {
  let o = PAINT_ROWS + layer * 5u; let skin0 = paint(o + 3u); let part = textureSampleGrad(wearTex, wearTexSampler, uv, layer, dx, dy).rgb;
  // like the skin of face and hands, in the full sharpness of the picture
  let away = length((t + 0.0) / (t.r + t.g + t.b + 0.004) - skin0.rgb / (skin0.r + skin0.g + skin0.b + 0.004)); let like = (1.0 - smoothstep(0.055, 0.105, away)) * (1.0 - smoothstep(1.6, 2.4, abs(log2((dressLum(t) + 0.004) / (dressLum(skin0.rgb) + 0.004)))));
  // red and green together: bare legs
  let limb = smoothstep(0.7, 0.92, min(part.r, part.g)); var w = smoothstep(vec3f(0.3), vec3f(0.62), part) * (1.0 - limb); w *= 1.0 - like * (1.0 - smoothstep(vec3f(0.72), vec3f(0.97), part)); var skin = like * (1.0 - min(w.r + w.g + w.b, 1.0));
  let to = paint(112u + (look & 7u)); var c = mix(t, t * to.rgb, skin * to.w); let shade = 0.88 + 0.035 * f32((look >> 26u) & 7u);
  let hair0 = paint(o + 2u); let wound = hair0.w > 1.5; /* a dastar: cloth with a palette of its own, DASTARS */ var hair = paint(select(96u, 48u, wound) + ((look >> 3u) & 15u)); if ((look & 0x60000078u) == 0x60000068u) { hair = vec4f(0.0125, 0.0042, 0.0185, 1.0); } else if ((look & 0x60000078u) == 0x60000048u) { hair = vec4f(0.046, 0.0055, 0.008, 1.0); } c = mix(c, select(combed(t, hair0.rgb, hair.rgb), dyed(t, hair0.rgb, hair.rgb), wound), w.b * hair.w * min(hair0.w, 1.0)); c.g = min(c.g, mix(c.g, max(mix(c.r, c.b, 0.25), c.b), select(w.b, 0.0, wound))); // no hair is green, not even its shine
  let upper = paint((look >> 15u) & 63u); let under = (look >> 21u) & 31u; var over = upper.rgb; let kind = ((look >> 7u) & 1u) | (((look >> 29u) & 3u) << 1u);
  if (kind != 0u && kind < 4u && upper.w > 0.0) { let wide = max(length(dx), length(dy)) * 50.0; let light = dressLum(over) > 0.3; let second = select(mix(vec3f(0.78, 0.74, 0.66), over, 0.12), over * vec3f(0.28, 0.22, 0.3), light); over = mix(over, second, mix(printed(uv, kind, look), 0.22, smoothstep(0.25, 0.8, wide))); }
  c = mix(c, mix(t, dyed(t, paint(o).rgb, over), upper.w * paint(o).w) * shade, w.r);
  var lower = paint(64u + under); if (under == 31u) { lower = vec4f(over, upper.w); } // a dress: the same cloth below
  c = mix(c, mix(t, dyed(t, paint(o + 1u).rgb, lower.rgb), lower.w * paint(o + 1u).w) * shade, w.g);
  if ((kind == 4u || kind == 7u || (kind == 6u && ((look >> 28u) & 1u) == 0u)) && limb > 0.0) { let q = select(fract(f32((look >> 26u) & 7u) * 0.37 + f32(look & 7u) * 0.21), 0.0, kind > 4u); let wool = select(select(vec3f(0.012, 0.012, 0.014), vec3f(0.035, 0.036, 0.042), q > 0.55), vec3f(0.032, 0.017, 0.012), q > 0.82); c = mix(c, wool * (0.75 + 0.6 * dressLum(t)), limb); skin *= 1.0 - limb; } // tights: black, grey, brown
  return Dress(c, skin);
}
