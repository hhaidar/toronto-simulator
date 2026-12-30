/**
 * The valley of the Don for the drawing in the card (sketch.ts): hills cut out of paper, one behind the other, with their woods; the parkway with its lines, rails and barrier, bridges, the river. Only for somebody who stands below the
 * streets. Everything is a piece at a distance, to be painted from far to near together with the houses.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { inValley, spanned, V_BOX, valleyAt, valleyNow } from '../shared/valley.ts';

type RGB = readonly [number, number, number];
export interface Cut { d: number; cut(): void }
export interface Eye { x: number; z: number; yaw: number; near: number; /** Half of what is seen, at a distance of one. */ wide: number; X(a: number, q: number, y: number): number; Y(q: number, y: number): number; w: number; h: number; right(x: number, z: number): number; ahead(x: number, z: number): number }
export interface Shades { sky: RGB; grass: RGB; leaf: RGB; road: RGB; stone: RGB; water: RGB; white: string; yellow: string; rail: string }

/** Metres to a square of the plan of the woods. */ const CELL = 12, FAR = 2600, /** Nearer than this every tree is one by itself. */ SINGLE = 170;
let woods: { w: number; h: number; on: Uint8ClampedArray } | null = null;
/** Is that place under trees? Painted once as a small picture, then looked up. */
function wooded(x: number, z: number): boolean {
  if (!woods) {
    const w = Math.ceil((V_BOX.maxX - V_BOX.minX) / CELL), h = Math.ceil((V_BOX.maxZ - V_BOX.minZ) / CELL), c = document.createElement('canvas'), f = valleyNow()?.woods; c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; g.setTransform(1 / CELL, 0, 0, 1 / CELL, -V_BOX.minX / CELL, -V_BOX.minZ / CELL);
    g.beginPath(); for (const r of [...(f?.in ?? []), ...(f?.out ?? [])]) { for (let i = 0; i + 1 < r.length; i += 2) if (i) g.lineTo(r[i]!, r[i + 1]!); else g.moveTo(r[0]!, r[1]!); g.closePath(); } g.fill('evenodd'); woods = { w, h, on: g.getImageData(0, 0, w, h).data };
  }
  const i = Math.floor((x - V_BOX.minX) / CELL), j = Math.floor((z - V_BOX.minZ) / CELL); return i >= 0 && j >= 0 && i < woods.w && j < woods.h && woods.on[(j * woods.w + i) * 4 + 3]! > 127;
}
/** One number for a square of the ground, 0..1. */ const dice = (i: number, j: number): number => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

export function valleyCuts(g: CanvasRenderingContext2D, s: StreetsFile, e: Eye, ink: Shades, veil: number): Cut[] {
  const out: Cut[] = [], { X, Y, near, wide, right, ahead } = e, sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), haze = (c: RGB, d: number, k = 1): string => { const t = 1 - Math.exp(-d / veil); return `rgb(${c.map((v, i) => Math.min(255, v * k + (ink.sky[i]! - v * k) * t) | 0).join()})`; };
  const seen = (x: number, z: number, r: number): number => { const q = ahead(x, z), a = right(x, z), d = Math.hypot(a, q); return q < -4 || d > r || Math.abs(a) > wide * Math.max(q, 0) + 14 ? 0 : Math.max(d, 0.1); };
  // hills: the ground along one circle after the other, with the tops of its trees
  const turn = Math.atan(wide) + 0.04, N = 84; let k = 0;
  for (let D = FAR; D > 2.4; D /= D > 160 ? 1.13 : 1.24) {
    const land: number[] = [], tops: (number | null)[] = [], tone = 1 - (D > 90 ? 0.035 : 0.012) * (k++ % 2); let any = false;
    for (let i = 0; i <= N; i++) { const t = -turn + (2 * turn * i) / N, a = D * Math.sin(t), q = D * Math.cos(t), x = e.x + a * cs - q * sn, z = e.z - a * sn - q * cs, y = inValley(x, z) ? valleyAt(x, z) : 0; land.push(X(a, q, y), Y(q, y));
      let top: number | null = null; if (D > SINGLE && wooded(x, z) && !spanned(x, z)) { top = Y(q, y + 7 + 7 * dice(Math.floor(x / 9), Math.floor(z / 9))); any = true; } tops.push(top); }
    out.push({ d: D, cut: () => {
      if (any) { g.fillStyle = haze(ink.leaf, D, tone * (0.8 + 0.12 * (k % 3))); g.beginPath(); for (let i = 0; i <= N; i++) { const y = land[i * 2 + 1]!, t = tops[i], x = land[i * 2]!; if (t === null || t === undefined) { if (i && tops[i - 1] != null) g.lineTo(x, y + 1); else g.moveTo(x, y + 1); continue; } if (!i || tops[i - 1] == null) { g.moveTo(i ? land[i * 2 - 2]! : x, (i ? land[i * 2 - 1]! : y) + 1); g.lineTo(x, t); } else g.quadraticCurveTo((land[i * 2 - 2]! + x) / 2, Math.min(t, tops[i - 1]!) - Math.abs(t - tops[i - 1]!) * 0.2, x, t); if (i === N) g.lineTo(x, y + 1); } g.fill(); }
      g.fillStyle = haze(ink.grass, D, tone); g.beginPath(); g.moveTo(-9, e.h + 9); for (let i = 0; i <= N; i++) g.lineTo(land[i * 2]!, land[i * 2 + 1]!); g.lineTo(e.w + 9, e.h + 9); g.fill();
    } });
  }
  for (let u = Math.floor((e.x - SINGLE) / 8); u * 8 < e.x + SINGLE; u++) for (let v = Math.floor((e.z - SINGLE) / 8); v * 8 < e.z + SINGLE; v++) { // trees nearby
    const x = (u + 0.15 + 0.7 * dice(u, v)) * 8, z = (v + 0.15 + 0.7 * dice(v, u)) * 8, d = Math.hypot(x - e.x, z - e.z); if (d < 16 || d > SINGLE || !wooded(x, z) || spanned(x, z)) continue; const q = ahead(x, z), a = right(x, z); if (q < 6 || Math.abs(a) > wide * q + 6) continue;
    const y = valleyAt(x, z), h = 8 + 7 * dice(u + 7, v), r = 3 + 1.8 * dice(u, v + 5), m = (X(a + 1, q, y) - X(a, q, y)), tone = 0.86 + 0.2 * dice(u + 3, v + 9); out.push({ d, cut: () => { g.fillStyle = haze(ink.leaf, d, tone * 0.62); g.fillRect(X(a, q, y) - 0.16 * m, Y(q, y + h * 0.6), 0.32 * m, Y(q, y) - Y(q, y + h * 0.6)); g.fillStyle = haze(ink.leaf, d, tone); g.beginPath(); g.ellipse(X(a, q, y + h * 0.6), Y(q, y + h * 0.62), r * m, h * 0.4 * m, 0, 0, 6.2832); g.fill(); } });
  }
  /** How far the nearest point of a piece of road is: it covers the ground in front of its middle, and what is painted on it comes right after it. */
  const beds: { x: number; z: number; ux: number; uz: number; l: number; w: number; y: number; d: number }[] = [];
  /** A four-sided piece, cut off in front of the eyes. */
  const quad = (p: readonly (readonly [x: number, z: number, y: number])[], color: string, d: number): void => {
    const v = p.map(([x, z, y]) => [right(x, z), ahead(x, z), y] as const); if (v.every(([, q]) => q < near)) return;
    out.push({ d, cut: () => { g.fillStyle = color; g.beginPath(); let open = false, [pa, pq, py] = v[v.length - 1]!; for (const [a, q, y] of v) { if (q > near !== pq > near) { const t = (near - pq) / (q - pq); (open ? g.lineTo : g.moveTo).call(g, X(pa + (a - pa) * t, near, py + (y - py) * t), Y(near, py + (y - py) * t)); open = true; } if (q > near) { (open ? g.lineTo : g.moveTo).call(g, X(a, q, y), Y(q, y)); open = true; } [pa, pq, py] = [a, q, y]; } g.fill(); } });
  };
  // roads that have a height of their own, and streets on their way across
  for (const r of s.edges) {
    const p = r.pts, n = p.length / 2, w = r.width / 2; for (let i = 1; i < n; i++) {
      const ax = p[i * 2 - 2]!, az = p[i * 2 - 1]!, bx = p[i * 2]!, bz = p[i * 2 + 1]!, L = Math.hypot(bx - ax, bz - az) || 1; if (Math.min(Math.hypot(ax - e.x, az - e.z), Math.hypot(bx - e.x, bz - e.z)) - L > 1500) continue; const by = Math.min(Math.hypot((ax + bx) / 2 - e.x, (az + bz) / 2 - e.z), 400), m = Math.ceil(L / Math.max(3, by * 0.12)), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let j = 0; j < m; j++) {
        const t0 = j / m, t1 = (j + 1) / m, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1, d = seen((x0 + x1) / 2, (z0 + z1) / 2, 1500); if (!d) continue;
        if (r.elev) { const u = r.elev[i - 1]!, v = r.elev[i]!, y0 = u + (v - u) * t0, y1 = u + (v - u) * t1, o = L / m > 4 ? 0.6 : 0.2, q0 = [x0 - ((bx - ax) / L) * o, z0 - ((bz - az) / L) * o], q1 = [x1 + ((bx - ax) / L) * o, z1 + ((bz - az) / L) * o]; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ux = (bx - ax) / L, uz = (bz - az) / L, l = L / m / 2, dl = Math.max(0, Math.abs((e.x - mx) * ux + (e.z - mz) * uz) - l), dw = Math.max(0, Math.abs((e.x - mx) * nx + (e.z - mz) * nz) - w), d = Math.hypot(dl, dw) - 0.05; if (d < 220) beds.push({ x: mx, z: mz, ux, uz, l: l + 0.3, w, y: (y0 + y1) / 2, d }); quad([[q0[0]! + nx * w, q0[1]! + nz * w, y0], [q1[0]! + nx * w, q1[1]! + nz * w, y1], [q1[0]! - nx * w, q1[1]! - nz * w, y1], [q0[0]! - nx * w, q0[1]! - nz * w, y0]], haze(ink.road, d), d); if (Math.min(y0, y1) - valleyAt((x0 + x1) / 2, (z0 + z1) / 2) < 3) continue; } else if (!spanned((x0 + x1) / 2, (z0 + z1) / 2)) continue;
        const h0 = r.elev ? r.elev[i - 1]! : 0, k0 = (e.x - x0) * nx + (e.z - z0) * nz > 0 ? 1 : -1, X0 = x0 + nx * w * k0, Z0 = z0 + nz * w * k0, X1 = x1 + nx * w * k0, Z1 = z1 + nz * w * k0; quad([[X0, Z0, h0 + 1], [X1, Z1, h0 + 1], [X1, Z1, h0 - 1.6], [X0, Z0, h0 - 1.6]], haze(ink.stone, d, 0.92), d - w * 0.6); quad([[X0, Z0, h0 - 1.6], [X1, Z1, h0 - 1.6], [x1 - nx * w * k0, z1 - nz * w * k0, h0 - 1.6], [x0 - nx * w * k0, z0 - nz * w * k0, h0 - 1.6]], haze(ink.stone, d, 0.62), d);
      }
    }
  }
  for (const r of s.supports ?? []) { const [x, z, ux, uz, under] = r as [number, number, number, number, number]; for (let i = 6; i + 1 < r.length; i += 2) { const px = x + ux * r[i]!, pz = z + uz * r[i]!, foot = r[i + 1]!, d = seen(px, pz, 900); if (d) quad([[px - cs * 0.7, pz + sn * 0.7, foot], [px + cs * 0.7, pz - sn * 0.7, foot], [px + cs * 0.7, pz - sn * 0.7, under], [px - cs * 0.7, pz + sn * 0.7, under]], haze(ink.stone, d, 0.8), d); } }
  for (const r of valleyNow()?.river ?? []) for (let i = 5; i + 4 < r.length; i += 5) { const [x0, z0, y0, l0, r0, x1, z1, y1, l1, r1] = r.slice(i - 5, i + 5) as [number, number, number, number, number, number, number, number, number, number], d = seen((x0 + x1) / 2, (z0 + z1) / 2, 900); if (!d) continue; const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / L, nz = -(x1 - x0) / L; quad([[x0 + nx * l0, z0 + nz * l0, y0], [x1 + nx * l1, z1 + nz * l1, y1], [x1 - nx * r1, z1 - nz * r1, y1], [x0 - nx * r0, z0 - nz * r0, y0]], haze(ink.water, d), d); }
  /** A strip that stands upright along a line of `size` numbers a corner. */
  const strip = (l: readonly number[], from: number, size: number, lo: number, hi: number, c: RGB, reach: number, on: (i: number) => boolean = () => true): void => { for (let i = from; i + size + 2 < l.length; i += size) { if (!on(i)) continue; const x0 = l[i]!, y0 = l[i + 1]!, z0 = l[i + 2]!, x1 = l[i + size]!, y1 = l[i + size + 1]!, z1 = l[i + size + 2]!, d = seen((x0 + x1) / 2, (z0 + z1) / 2, reach); if (d) quad([[x0, z0, y0 + lo], [x1, z1, y1 + lo], [x1, z1, y1 + hi], [x0, z0, y0 + hi]], haze(c, d), d * 0.99 - 0.2); } };
  for (const l of s.barriers ?? []) strip(l, 0, 3, 0, 0.86, ink.stone, 700); for (const l of s.guards ?? []) { strip(l, 1, 4, 0.45, 0.78, ink.stone, 420, (i) => l[i + 3] === 0); strip(l, 1, 4, 0, 1.05, ink.stone, 600, (i) => l[i + 3] === 1); }
  for (const l of s.deckPaint?.lines ?? []) { // paint on the road: [colour, width, metres painted, metres left out, x, y, z, …]
    const [yellow, w, on, off] = l as [number, number, number, number]; let run = 0; for (let i = 4; i + 5 < l.length; i += 3) { const x0 = l[i]!, y0 = l[i + 1]!, z0 = l[i + 2]!, x1 = l[i + 3]!, y1 = l[i + 4]!, z1 = l[i + 5]!, L = Math.hypot(x1 - x0, z1 - z0); if (!L) continue; if (seen((x0 + x1) / 2, (z0 + z1) / 2, 260)) { const ux = (x1 - x0) / L, uz = (z1 - z0) / L, step = off ? on + off : 5; for (let a = off ? -(run % step) : 0; a < L; a += step) { const t0 = Math.max(0, a), t1 = Math.min(L, a + (off ? on : step)); if (t1 <= t0) continue; const X0 = x0 + ux * t0, Z0 = z0 + uz * t0, X1 = x0 + ux * t1, Z1 = z0 + uz * t1, d = seen((X0 + X1) / 2, (Z0 + Z1) / 2, 200), W = Math.max(w, d * 0.0016) / 2, mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2; let bed = 1e9; if (d) for (const b of beds) if (Math.abs(b.y - y0) < 1.5 && Math.abs((mx - b.x) * b.ux + (mz - b.z) * b.uz) < b.l + L && Math.abs((mz - b.z) * b.ux - (mx - b.x) * b.uz) < b.w) bed = Math.min(bed, b.d); if (d) quad([[X0 - uz * W, Z0 + ux * W, y0 + ((y1 - y0) * t0) / L + 0.02], [X1 - uz * W, Z1 + ux * W, y0 + ((y1 - y0) * t1) / L + 0.02], [X1 + uz * W, Z1 - ux * W, y0 + ((y1 - y0) * t1) / L + 0.02], [X0 + uz * W, Z0 - ux * W, y0 + ((y1 - y0) * t0) / L + 0.02]], yellow ? ink.yellow : ink.white, Math.min(bed, d) - 0.01); } } run += L; }
  }
  return out;
}
