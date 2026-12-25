/**
 * The picture of the bare walls has black patches where furniture touches them: no light gets there. Seen past the furniture, such a
 * patch would look like a hole, so its light is filled in from around it. Works on light alone (colour ÷ albedo), patterns stay.
 */
export function heal(film: Float32Array, raw: Float32Array, n: number): Float32Array {
  const N = n * n, out = new Float32Array(film), L = new Float32Array(N * 3), al = new Float32Array(N * 3), lum: number[] = [];
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { al[i * 3 + c] = raw[N * 4 + i * 4 + c]! + 0.02; L[i * 3 + c] = film[i * 4 + c]! / al[i * 3 + c]!; }
  const light = (i: number) => 0.2126 * L[i * 3]! + 0.7152 * L[i * 3 + 1]! + 0.0722 * L[i * 3 + 2]!; for (let i = 0; i < N; i += 7) lum.push(light(i)); lum.sort((a, b) => a - b); const mid = lum[Math.floor(lum.length * 0.6)]!;
  // push-pull: averages of the well lit pixels in ever larger blocks, then back down into the patches
  interface Lev { m: number; v: Float32Array; w: Float32Array } const levs: Lev[] = [{ m: n, v: new Float32Array(N * 3), w: new Float32Array(N) }];
  for (let i = 0; i < N; i++) { const t = Math.min(1, Math.max(0, (light(i) / mid - 0.05) / 0.15)), w = t * t * (3 - 2 * t); levs[0]!.w[i] = w; for (let c = 0; c < 3; c++) levs[0]!.v[i * 3 + c] = L[i * 3 + c]! * w; }
  while (levs[levs.length - 1]!.m > 1) { const s = levs[levs.length - 1]!, m = s.m >> 1, v = new Float32Array(m * m * 3), w = new Float32Array(m * m); for (let y = 0; y < s.m; y++) for (let x = 0; x < s.m; x++) { const a = y * s.m + x, b = (y >> 1) * m + (x >> 1); if (b >= m * m) continue; w[b]! += s.w[a]! / 4; for (let c = 0; c < 3; c++) v[b * 3 + c]! += s.v[a * 3 + c]! / 4; } levs.push({ m, v, w }); }
  for (let l = levs.length - 2; l >= 0; l--) { const s = levs[l]!, p = levs[l + 1]!; for (let y = 0; y < s.m; y++) for (let x = 0; x < s.m; x++) { const a = y * s.m + x, k = Math.min(1, s.w[a]!); if (k >= 0.999) continue;
    const fx = Math.max(0, Math.min(p.m - 1, x / 2 - 0.25)), fy = Math.max(0, Math.min(p.m - 1, y / 2 - 0.25)), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(p.m - 1, x0 + 1), y1 = Math.min(p.m - 1, y0 + 1), tx = fx - x0, ty = fy - y0; let W = 0; const V = [0, 0, 0];
    for (const [i, q] of [[y0 * p.m + x0, (1 - tx) * (1 - ty)], [y0 * p.m + x1, tx * (1 - ty)], [y1 * p.m + x0, (1 - tx) * ty], [y1 * p.m + x1, tx * ty]] as const) { W += p.w[i]! * q; for (let c = 0; c < 3; c++) V[c]! += p.v[i * 3 + c]! * q; }
    if (W > 1e-6) { for (let c = 0; c < 3; c++) s.v[a * 3 + c]! += (V[c]! / W) * (1 - k); s.w[a] = k + (1 - k); } } }
  const f = levs[0]!; for (let i = 0; i < N; i++) if (f.w[i]! > 1e-6) for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.max(film[i * 4 + c]!, (f.v[i * 3 + c]! / f.w[i]!) * al[i * 3 + c]!); return out;
}
