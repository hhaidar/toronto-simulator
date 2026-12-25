/**
 * Edge-aware clean-up of a path-traced film, so that a few hundred samples per pixel are enough. Works on light alone
 * (colour ÷ albedo): pictures, labels and timber grain stay exactly as traced, and light is only smoothed by as much as the
 * measured variance of each pixel allows. Pixels are matched by their distance from the surface's plane, which keeps walls and
 * ceilings seen at a slant as smooth as those seen square on.
 * Film layout: colour + distance | albedo | normal + variance, four floats per pixel each.
 */
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export function denoise(film: Float32Array, n: number, o: { room: [number, number, number]; /** eye point, if not the standard one */ eye?: [number, number, number]; levels?: number; k?: number }): Float32Array {
  const { levels = 5, k = 3 } = o, N = n * n, A = N * 4, Q = N * 8, [W, H, D] = o.room, [ex, ey, ez] = o.eye ?? [W / 2, H / 2, D];
  const nv = new Float32Array(N * 3), P = new Float32Array(N * 3), al = new Float32Array(N * 3); let L = new Float32Array(N * 3), V = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = film[Q + i * 4]!, b = film[Q + i * 4 + 1]!, c = film[Q + i * 4 + 2]!, l = Math.hypot(a, b, c) || 1; nv[i * 3] = a / l; nv[i * 3 + 1] = b / l; nv[i * 3 + 2] = c / l;
    // position in metres; the tracer starts its rays 2.2 m in front of the window
    const x = (((i % n) + 0.5) / n) * W, y = (1 - (Math.floor(i / n) + 0.5) / n) * H, dx = x - ex, dy = y - ey, q = Math.hypot(dx, dy, ez), t = film[i * 4 + 3]! - (2.2 * q) / ez; P[i * 3] = x + (dx / q) * t; P[i * 3 + 1] = y + (dy / q) * t; P[i * 3 + 2] = -(ez / q) * t;
    for (let j = 0; j < 3; j++) { al[i * 3 + j] = film[A + i * 4 + j]! + 0.02; L[i * 3 + j] = film[i * 4 + j]! / al[i * 3 + j]!; } const d = lum(al[i * 3]!, al[i * 3 + 1]!, al[i * 3 + 2]!); V[i] = film[Q + i * 4 + 3]! / (d * d);
  }
  const off = (i: number, j: number) => Math.abs((P[j * 3]! - P[i * 3]!) * nv[i * 3]! + (P[j * 3 + 1]! - P[i * 3 + 1]!) * nv[i * 3 + 1]! + (P[j * 3 + 2]! - P[i * 3 + 2]!) * nv[i * 3 + 2]!);
  const dot = (i: number, j: number) => nv[i * 3]! * nv[j * 3]! + nv[i * 3 + 1]! * nv[j * 3 + 1]! + nv[i * 3 + 2]! * nv[j * 3 + 2]!;

  // single odd pixels, bright or dark: brought within the range of their neighbours on the same surface, unless the pixel is known well
  for (let pass = 0; pass < 2; pass++) {
    const L2 = L.slice(), near: number[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, l = lum(L[i * 3]!, L[i * 3 + 1]!, L[i * 3 + 2]!); if (Math.sqrt(V[i]!) < 0.03 * l) continue; near.length = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if ((!a && !b) || X < 0 || Y < 0 || X >= n || Y >= n) continue; const j = Y * n + X; if (dot(i, j) > 0.8 && off(i, j) < 0.04) near.push(lum(L[j * 3]!, L[j * 3 + 1]!, L[j * 3 + 2]!)); }
      if (near.length < 4) continue; near.sort((a, b) => a - b); const e = near.length > 5 ? 2 : 1, to = Math.min(near[near.length - 1 - e]! * 1.02, Math.max(near[e]! * 0.98, l)); if (to !== l) { const f = to / Math.max(l, 1e-5); for (let c = 0; c < 3; c++) L2[i * 3 + c] = l > 1e-5 ? L[i * 3 + c]! * f : to; }
    }
    L = L2;
  }
  // variance is itself noisy: blur it a little
  const blur = (v: Float32Array) => { const w = new Float32Array(N); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, t = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; s += v[Y * n + X]!; t++; } w[y * n + x] = s / t; } return w; };
  const h = [1, 2 / 3, 1 / 6];
  for (let lev = 0; lev < levels; lev++) {
    const st = 1 << lev, sm = blur(V), L2 = new Float32Array(N * 3), V2 = new Float32Array(N);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, a0 = al[i * 3]!, a1 = al[i * 3 + 1]!, a2 = al[i * 3 + 2]!, li = lum(L[i * 3]!, L[i * 3 + 1]!, L[i * 3 + 2]!), si = sm[i]!; let s0 = L[i * 3]!, s1 = L[i * 3 + 1]!, s2 = L[i * 3 + 2]!, sw = 1, sv = V[i]!;
      for (let b = -2; b <= 2; b++) { const Y = y + b * st; if (Y < 0 || Y >= n) continue; for (let a = -2; a <= 2; a++) {
        const X = x + a * st; if ((!a && !b) || X < 0 || X >= n) continue; const j = Y * n + X, nd = dot(i, j); if (nd < 0.8) continue; const dz = off(i, j) / 0.012; if (dz > 4) continue;
        const da = Math.abs(a0 - al[j * 3]!) + Math.abs(a1 - al[j * 3 + 1]!) + Math.abs(a2 - al[j * 3 + 2]!), lj = lum(L[j * 3]!, L[j * 3 + 1]!, L[j * 3 + 2]!), dl = Math.abs(li - lj) / (k * Math.sqrt(si + sm[j]!) + 1e-5);
        const w = h[Math.abs(a)]! * h[Math.abs(b)]! * Math.pow(nd, 40) * Math.exp(-dl - dz * 0.6 - da * 5); s0 += L[j * 3]! * w; s1 += L[j * 3 + 1]! * w; s2 += L[j * 3 + 2]! * w; sv += V[j]! * w * w; sw += w;
      } }
      L2[i * 3] = s0 / sw; L2[i * 3 + 1] = s1 / sw; L2[i * 3 + 2] = s2 / sw; V2[i] = sv / (sw * sw);
    }
    L = L2; V = V2;
  }
  const out = new Float32Array(film); for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] = L[i * 3 + c]! * al[i * 3 + c]!; return out;
}
