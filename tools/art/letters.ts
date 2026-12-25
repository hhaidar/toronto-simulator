/** Names on walls: pieces with depth and shine, quick two-colour throw-ups, and tags. All names are invented. */
import { alpha, at, blurred, canvas, contour, curve, dense, drip, fill, fog, glint, ink, inside, mix, oval, pick, poly, ramp, shapeOf, span, specks, TAU, type Face, type G, type P2, type R } from './paint.ts';

export interface Look { fill: [string, string, string]; line: string; key: string; block: [string, string]; cloud: [string, string]; deco: 'dots' | 'cracks' | 'bands' | 'bubbles' | 'none' }

/** Letters set side by side and pushed into each other, fitted into a box; y down. */
function setWord(r: R, word: string, face: Face, W: number, H: number, box: { w: number; h: number; dy?: number }, style: 'wild' | 'bubble' | 'block'): P2[][][] {
  let x = 0; const raw = [...word].map((ch, i, all) => {
    const { c, adv } = face.glyph(ch), n = all.length, u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, rot = style === 'block' ? 0 : span(r, -0.1, 0.1) + u * (style === 'bubble' ? 0.12 : 0.03), sh = style === 'wild' ? span(r, -0.16, 0.2) : 0, sy = style === 'block' ? 0.82 + 0.36 * u * u : span(r, 0.94, 1.1), up = style === 'bubble' ? span(r, -0.07, 0.07) : style === 'wild' ? span(r, -0.04, 0.04) : 0, kick = style === 'wild' ? (r() < 0.5 ? -1 : 1) * span(r, 0.14, 0.34) : 0, brow = style === 'wild' ? span(r, -0.2, 0.2) : 0, wob = r() * 9, tuck = style === 'bubble' ? 0.86 : style === 'wild' ? 0.93 : 0.97;
    const q = c.map((p) => dense(p).map(([a, b]): P2 => { let X = a - adv / 2, Y = b - 0.36; const lo = Math.max(0, -Y - 0.12), hi = Math.max(0, Y - 0.14); X += Math.sign(X + 0.001) * lo * lo * 3 * Math.abs(kick) + lo * lo * 4 * kick + hi * hi * 3.4 * brow; Y -= lo * lo * 1.3 * Math.abs(kick) * (Math.sign(X) === Math.sign(kick) ? 1 : 0); X += Y * sh + 0.018 * Math.sin(Y * 9 + wob) * (style === 'wild' ? 1 : 0.2); Y *= sy; const cs = Math.cos(rot), sn = Math.sin(rot); return [X * cs - Y * sn, X * sn + Y * cs + up]; }));
    const o = q.map((p) => p.map(([a, b]): P2 => [a + x + adv / 2, -b])); x += adv * tuck; return o;
  });
  const all = raw.flat(2), X0 = Math.min(...all.map((p) => p[0])), X1 = Math.max(...all.map((p) => p[0])), Y0 = Math.min(...all.map((p) => p[1])), Y1 = Math.max(...all.map((p) => p[1])), sx = box.w / (X1 - X0), sy = Math.min(box.h / (Y1 - Y0), sx * 1.7), s = Math.min(sx, sy * 1.35);
  return raw.map((l) => l.map((p) => p.map(([a, b]): P2 => { const px = (a - (X0 + X1) / 2) * s, bow = 0.0002 * px * px * (style === 'block' ? 0 : 0.35); return [W / 2 + px, H / 2 + (box.dy ?? 0) + (b - (Y0 + Y1) / 2) * sy + bow]; })));
}

export function piece(g: G, W: number, H: number, r: R, word: string, face: Face, k: Look, style: 'wild' | 'bubble' | 'block', tagFont = 'sedgwick', small = ''): void {
  const L = setWord(r, word, face, W, H, { w: W * 0.84, h: H * 0.62, dy: -H * 0.02 }, style), paths = L.map(shapeOf), all = new Path2D(); paths.forEach((p) => all.addPath(p)); const lw = H * 0.02, D = H * (style === 'block' ? 0.13 : 0.085), side = r() < 0.5 ? -1 : 1, dx = side * D * 0.75, dy = D * 0.8;
  // cloud behind the name
  const puffs: P2[] = Array.from({ length: 17 }, (_, i) => { const u = i / 16; return [W * (0.05 + 0.9 * u), H * (0.5 + (i % 2 ? 0.2 : -0.2) + span(r, -0.07, 0.07))]; }), cloud = new Path2D(); for (const [x, y] of puffs) cloud.addPath(oval(x, y, H * span(r, 0.16, 0.25)));
  blurred(g, 7, () => { ink(g, cloud, 16, alpha(k.cloud[0], 0.5)); }); fill(g, cloud, k.cloud[0]); inside(g, cloud, () => { for (let i = 0; i < 26; i++) fog(g, r() * W, H * span(r, 0.35, 1), H * span(r, 0.1, 0.32), k.cloud[1], 0.55); });
  for (let i = 0; i < 7; i++) { const p = pick(r, puffs); drip(g, p[0] + span(r, -20, 20), p[1] + H * 0.1, H * span(r, 0.08, 0.24), span(r, 2, 4.5), k.cloud[0]); }
  for (let i = 0; i < 9; i++) { const x = r() * W, y = pick(r, [0.12, 0.2, 0.82, 0.9]) * H + span(r, -10, 10), q = oval(x, y, span(r, 4, 15)); fill(g, q, pick(r, [k.key, k.fill[0], k.cloud[1]])); if (r() < 0.6) ink(g, q, 2.5, k.line); }
  // depth: the dark silhouette first, then its lit side, darker towards the back
  const n = Math.ceil(D / 1.2); for (let i = n; i >= 0; i--) { g.save(); g.translate((dx * i) / n, (dy * i) / n); ink(g, all, lw * 2.6, k.line); fill(g, all, k.line); g.restore(); }
  for (let i = n; i >= 1; i--) { g.save(); g.translate((dx * i) / n, (dy * i) / n); const c = mix(k.block[0], k.block[1], i / n); ink(g, all, lw * 1.05, c); fill(g, all, c); g.restore(); }
  ink(g, all, lw * 4.6, k.line); ink(g, all, lw * 3.5, k.key);
  const order = paths.map((_, i) => i).sort((a, b) => (r() < 0.75 ? a - b : b - a));
  for (const i of order) {
    const p = paths[i]!, c = L[i]!.flat(), x0 = Math.min(...c.map((q) => q[0])), x1 = Math.max(...c.map((q) => q[0])), y0 = Math.min(...c.map((q) => q[1])), y1 = Math.max(...c.map((q) => q[1])), w = x1 - x0, h = y1 - y0;
    ink(g, p, lw * 1.9, k.line); fill(g, p, ramp(g, y0, y1, ...k.fill));
    inside(g, p, () => {
      blurred(g, 9, () => { g.fillStyle = alpha(k.fill[2], 0.85); for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x0 + w * r(), y1 - h * span(r, -0.02, 0.16), w * 0.24, h * 0.14, 0, 0, TAU); g.fill(); } g.fillStyle = alpha(k.fill[0], 0.8); g.beginPath(); g.ellipse(x0 + w * 0.4, y0 + h * 0.08, w * 0.5, h * 0.12, 0, 0, TAU); g.fill(); });
      if (k.deco === 'dots') for (let j = 0; j < 16; j++) { const t = r(); g.fillStyle = alpha(k.key, 0.85); g.beginPath(); g.arc(x0 + w * r(), y0 + h * (0.45 + 0.55 * t), 1.5 + 7 * t * r(), 0, TAU); g.fill(); }
      if (k.deco === 'bubbles') for (let j = 0; j < 7; j++) { const x = x0 + w * r(), y = y0 + h * r(), q = span(r, 4, 13); ink(g, oval(x, y, q), 2, alpha(k.key, 0.9)); g.fillStyle = alpha('#ffffff', 0.85); g.beginPath(); g.arc(x - q * 0.35, y - q * 0.35, q * 0.22, 0, TAU); g.fill(); }
      if (k.deco === 'bands') { g.fillStyle = alpha(k.fill[0], 0.75); for (let j = -2; j < 9; j++) { g.beginPath(); const X = x0 + j * w * 0.22; g.moveTo(X, y1); g.lineTo(X + w * 0.1, y1); g.lineTo(X + w * 0.1 + h * 0.3, y0 + h * 0.5); g.lineTo(X + h * 0.3, y0 + h * 0.5); g.fill(); } }
      if (k.deco === 'cracks') for (let j = 0; j < 4; j++) { let x = x0 + w * r(), y = y0 + h * span(r, 0.1, 0.8); const q: P2[] = [[x, y]]; for (let m = 0; m < 5; m++) q.push([(x += span(r, -14, 14)), (y += span(r, 5, 17))]); ink(g, poly(q, false), 2.2, alpha(k.line, 0.8)); }
      g.save(); g.translate(lw * 0.95, lw * 1.05); ink(g, p, lw * 0.42, alpha('#ffffff', 0.9)); g.restore(); // shine along the upper edges
      g.save(); g.translate(-lw * 0.6, -lw * 0.8); blurred(g, 3, () => ink(g, p, lw * 0.9, alpha(k.line, 0.35))); g.restore();
    });
    ink(g, p, lw * 0.75, k.line);
  }
  for (const i of [0, Math.floor(L.length / 2), L.length - 1]) { const c = L[i]!.flat(), y = Math.min(...c.map((q) => q[1])), q = c.find((v) => v[1] === y)!; if (r() < 0.75) glint(g, q[0] - 6, y + 10, H * span(r, 0.07, 0.11)); }
  if (style === 'wild') for (const s of [-1, 1]) { const x = W / 2 + s * W * 0.43, y = H * span(r, 0.32, 0.6), a = poly([[0, -8], [34, -8], [34, -22], [66, 2], [34, 26], [34, 12], [0, 12]]); at(g, x, y, () => { contour(g, a, 7, k.line); fill(g, a, k.fill[1]); inside(g, a, () => { g.translate(3, 4); ink(g, a, 2.5, alpha('#ffffff', 0.8)); }); }, s * (H / 420), span(r, -0.5, 0.3), H / 420); }
  specks(g, r, W * r(), H * 0.5, H * 0.5, 60, alpha(k.key, 0.7), 1.5); if (small) { g.fillStyle = k.line; g.font = `${H * 0.085}px ${tagFont}`; g.textAlign = 'right'; at(g, W * 0.965, H * 0.94, () => { g.lineWidth = 5; g.strokeStyle = alpha(k.key, 0.9); g.lineJoin = 'round'; g.strokeText(small, 0, 0); g.fillText(small, 0, 0); }, 1, -0.05); }
}

/** Two colours, a minute of work: rolled fill that misses the outline here and there. */
export function throwUp(g: G, W: number, H: number, r: R, word: string, face: Face, body: string, line: string, o: { shade?: string; chrome?: boolean } = {}): void {
  const L = setWord(r, word, face, W, H, { w: W * 0.88, h: H * 0.72 }, 'bubble').map(shapeOf), all = new Path2D(); L.forEach((p) => all.addPath(p)); const lw = H * 0.034;
  if (o.shade) for (let i = 9; i > 0; i--) { g.save(); g.translate(i * lw * 0.16, i * lw * 0.16); ink(g, all, lw * 1.3, o.shade); fill(g, all, o.shade); g.restore(); }
  const q = canvas(W, H); q.translate(span(r, -3, 3), span(r, -2, 3)); ink(q, all, lw * 0.9, body); fill(q, all, body); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 8; i++) { const x = r() * W, y = r() * H; ink(q, poly([[x, y], [x + span(r, 20, 70), y + span(r, -16, 16)]], false), span(r, 1, 4), 'rgba(0,0,0,.7)'); } g.drawImage(q.canvas, 0, 0);
  if (o.chrome) inside(g, all, () => { blurred(g, 5, () => { g.fillStyle = 'rgba(30,40,60,.5)'; g.fillRect(0, H * 0.52, W, H * 0.09); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, H * 0.24, W, H * 0.08); }); });
  for (const p of L) { ink(g, p, lw, line); blurred(g, 2.5, () => ink(g, p, lw * 1.2, alpha(line, 0.25))); }
  for (let i = 0; i < 4; i++) drip(g, W * span(r, 0.12, 0.88), H * span(r, 0.6, 0.78), H * span(r, 0.06, 0.2), span(r, 1.6, 3), line); for (let i = 0; i < 3; i++) if (r() < 0.6) glint(g, W * span(r, 0.12, 0.85), H * span(r, 0.18, 0.36), H * 0.07);
}

const HANDS = ['sedgwick', 'protest', 'knewave', 'grace', 'sedgwick', 'reenie'];
/** One stroke of one colour, with what writers add around it. */
export function tag(g: G, W: number, H: number, r: R, word: string, c: string, i: number): void {
  const font = HANDS[i % HANDS.length]!, spray = i % 3 !== 1; g.save(); g.translate(W / 2, H * 0.54); g.rotate(span(r, -0.14, 0.05)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `100px ${font}`; const m = g.measureText(word), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, s = Math.min((W * 0.78) / w, (H * 0.58) / h); g.font = `${100 * s}px ${font}`; const fat = H * (spray ? 0.015 : 0.009), half = (w * s) / 2, hh = (h * s) / 2;
  const draw = (gain: number, col: string) => {
    g.strokeStyle = g.fillStyle = col; g.lineJoin = g.lineCap = 'round'; g.lineWidth = fat * gain; g.strokeText(word, 0, 0); g.fillText(word, 0, 0); const line = (p: P2[], closed = false, k2 = 1) => ink(g, curve(p, closed, 1), H * 0.036 * gain * k2, col);
    if (i % 4 === 0) line([[-half * 0.9, hh * 1.12], [-half * 0.1, hh * 1.3], [half * 0.95, hh * 1.02], [half * 0.5, hh * 1.36], [half * 1.02, hh * 1.3]]);
    if (i % 5 === 1) { const x = -half * 0.55, y = -hh * 1.18, q = H * 0.1; ink(g, poly([[x - q, y], [x - q * 1.1, y - q * 0.9], [x - q * 0.4, y - q * 0.35], [x, y - q * 1.1], [x + q * 0.4, y - q * 0.35], [x + q * 1.1, y - q * 0.9], [x + q, y]]), H * 0.026 * gain, col); }
    if (i % 5 === 3) { line([[half * 0.8, hh * 0.9], [half * 1.02, hh * 0.2], [half * 1.08, -hh * 0.9]]); ink(g, poly([[half * 1.08 - H * 0.07, -hh * 0.62], [half * 1.08, -hh * 1.05], [half * 1.08 + H * 0.06, -hh * 0.55]], false), H * 0.034 * gain, col); }
    if (i % 5 === 4) ink(g, oval(half * 0.7, -hh * 1.2, H * 0.12, H * 0.04), H * 0.022 * gain, col); if (i % 6 === 2) for (const d of [-1, 0, 1]) { g.beginPath(); g.arc(half * 1.03 + d * H * 0.05, hh * 0.8, H * 0.016 * gain, 0, TAU); g.fill(); }
  };
  if (spray) blurred(g, H * 0.022, () => draw(1.9, alpha(c, 0.24))); draw(1, c); if (spray) { for (let k = 0; k < 3; k++) drip(g, span(r, -half * 0.8, half * 0.8), hh * span(r, 0.2, 0.8), H * span(r, 0.08, 0.26), H * 0.012, c); specks(g, r, 0, 0, Math.max(half, hh) * 1.05, 46, alpha(c, 0.55), H * 0.006); }
  g.restore()
}
