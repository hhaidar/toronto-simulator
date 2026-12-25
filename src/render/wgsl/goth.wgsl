/** How even the skin is here, 0..1: the relief that crowd.wgsl reads out of the pictures would put pores and folds back. */ var<private> gEven: f32 = 0.0;
/**
 * What src/world/goth.ts asks for: young, even skin, dark eyes and lips, a black band around the neck or, in the cold, a high black collar, black tights or boots up to the knee, and nothing light or bright
 * in her clothes. Two small pictures behind the masks of the clothes say where (tools/people/makeup.ts); row 4 of a picture in the table of colours says which piece of it the first one shows and how high the
 * band lies. `ring`: how much the head moves this spot. `ball`: this is an eyeball, `lid`: a lid shut over it. `at`: where this is on the body at rest, metres, and more than 0.5 on the hands; `e`: height of a pixel there.
 */
fn goth(d: Dress, uv: vec2f, dx: vec2f, dy: vec2f, layer: u32, look: u32, ring: f32, ball: bool, lid: bool, at: vec4f, e: f32) -> Dress {
  let kind = ((look >> 7u) & 1u) | (((look >> 29u) & 3u) << 1u); let f = paint(PAINT_ROWS + layer * 5u + 4u); if (kind < 6u || f.w < 1.0 || (look & 0x4000u) != 0u) { return d; }
  if (ball) { let e = dressLum(d.c); let blue = smoothstep(0.95, 1.25, d.c.b / max(d.c.r, 0.002)); return Dress(min(d.c * (1.0 - 0.62 * blue) * mix(0.34, 0.5, smoothstep(0.14, 0.27, e)), vec3f(0.13)), 0.0); } // next to so much black the white of the eyes, as bright as everybody's, would glare, and so would light irises and the glints painted into them
  var c = d.c; var skin = d.skin; let cell = u32(f.w + 0.5); let big = 1.0 / 0.4375; let q = (uv - f.xy) * big; var m = textureSampleGrad(wearTex, wearTexSampler, q, cell, dx * big, dy * big).rgb; if (any(q < vec2f(0.0)) || any(q > vec2f(1.0))) { m = vec3f(0.0, 0.0, 0.4); }
  if (lid) { m = vec3f(0.0, 0.85, 0.4); } // the shadow goes with the lid when she blinks
  let whole = textureSampleGrad(wearTex, wearTexSampler, uv, cell + 1u, dx, dy).rgb; let shade = (look >> 26u) & 7u;
  // pores, freckles and folds out of the face, and the shadows below the eyes and beside the mouth as light as makeup.ts found right
  let dyed = textureSampleGrad(wearTex, wearTexSampler, uv, layer, dx, dy).b; let locks = smoothstep(0.3, 0.6, dyed); let missed = smoothstep(0.08, 0.45, whole.b) * (1.0 - smoothstep(0.88, 0.98, dyed)); // (dress() leaves fair hair alone up to there, it could be skin)
  if (missed > 0.02) { let tone = (look >> 3u) & 15u; let hair = select(select(paint(96u + tone).rgb, vec3f(0.0125, 0.0042, 0.0185), tone == 13u), vec3f(0.046, 0.0055, 0.008), tone == 9u); c = mix(c, hair * (0.4 + 1.3 * sqrt(dressLum(c))), missed); skin *= 1.0 - missed; }
  gEven = 0.8 * whole.g * skin; if (gEven > 0.02) { let e = 6.0 / 1024.0; let own = textureSampleGrad(peopleTex, peopleTexSampler, uv, layer, dx, dy).rgb; let soft = textureSampleGrad(peopleTex, peopleTexSampler, uv, layer, vec2f(max(length(dx), e), 0.0), vec2f(0.0, max(length(dy), e))).rgb; c *= mix(vec3f(1.0), clamp((soft + 0.002) / (own + 0.002), vec3f(0.6), vec3f(1.7)), gEven) * mix(1.0, m.b * 2.5, whole.g * skin); }
  let l0 = dressLum(c); c = mix(c, l0 * vec3f(1.07, 0.98, 0.95), select(0.18, 0.08, kind == 7u) * skin * smoothstep(0.12, 0.3, l0)); let l = dressLum(c); // a little paler, if she is fair
  let lip = select(select(vec3f(0.03, 0.006, 0.014) + l * vec3f(0.075, 0.02, 0.05), vec3f(0.035, 0.004, 0.007) + l * vec3f(0.2, 0.018, 0.03), shade % 3u == 1u), vec3f(0.012, 0.007, 0.01) + l * vec3f(0.05, 0.028, 0.04), shade % 3u == 2u); // plum, dark red, nearly black
  c = mix(c, lip, 0.92 * m.r); c = mix(c, c * vec3f(0.13, 0.1, 0.13) + vec3f(0.004, 0.002, 0.004), 0.92 * m.g);
  // the band, or when it is cool a high collar and sleeves down to the hands; hair stays in front of it
  let high = at.y - 0.3 * at.z - f.z; let edge = max(e, 0.0006); let wide = 0.007 + 0.004 * f32((look >> 27u) & 1u); let hair = max(whole.b, locks);
  let band = (1.0 - hair) * select((1.0 - smoothstep(wide - edge, wide + edge, abs(high))) * step(abs(at.x), 0.085), (1.0 - smoothstep(0.014 - edge, 0.014 + edge, high)) * step(at.w, 0.5), kind == 7u);
  c = mix(c, vec3f(0.012, 0.011, 0.013), band); skin *= 1.0 - max(band, 0.8 * m.r);
  // white boots, a bright shirt under a jacket, coloured belts and earrings: black as well, with the folds they have
  var odd = select(smoothstep(0.7, 0.9, c.g / max(c.b, 0.001)) * (1.0 - smoothstep(0.7, 0.95, c.r / max(c.g, 0.001))), max(1.0 - smoothstep(1.3, 1.6, c.r / max(c.b, 0.001)), 1.0 - smoothstep(0.24, 0.32, c.g / max(c.r, 0.001))), ring < 0.3); if (kind == 7u && ring < 0.3 && at.w < 0.5) { odd = max(odd, 1.0 - smoothstep(0.014 - edge, 0.014 + edge, high)); } odd *= smoothstep(0.02, 0.05, l); let black = vec3f(0.013, 0.0125, 0.0145) * (0.55 + 1.2 * sqrt(l));
  c = mix(c, black, odd); skin *= 1.0 - odd;
  if (at.y < 0.75 && at.w < 0.5) { let above = select(0.0, 1.0, kind == 6u && shade > 3u) * smoothstep(0.44 - edge, 0.44 + edge, at.y); c = mix(c, black * (0.8 + 0.4 * skin), 1.0 - above * skin); skin *= above; } // the picture of the tights ends a finger below the hem, and a pale rim showed there at every step
  return Dress(c, skin);
}
