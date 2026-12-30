/**
 * What one will see from a spot, cut out of paper. Outlines and heights of all buildings are on the page long before the city stands, so the window in the card has
 * something to show from the first moment on, and the real picture lies exactly over it later: same eyes, same lens. One drawing takes a few milliseconds.
 */
import type { BuildingsFile, Poly, StreetsFile } from '../shared/city-types.ts';
import type { Stand } from './api.ts';
import { footing, valleyAt } from '../shared/valley.ts';
import { type Shades, valleyCuts } from './sketch-vale.ts';

type RGB = readonly [number, number, number];
interface Ink { sky: RGB; ground: string; road: string; bar: string; grass: string; water: string; rail: string; /** low houses to towers */ wall: readonly [RGB, RGB]; /** how much of its own colour a house keeps */ own: number; /** in the light, in the shade */ lit: number; dim: number; line: string; shop: string; /** windows: dark, and with somebody at home */ pane: string; lamp: string; trunk: string; leaf: RGB }
const DAY: Ink = { sky: [222, 233, 240], ground: '#EDE7D9', road: '#D3CDC0', bar: '#FBF8F0', grass: '#C9D9AF', water: '#BDD5EA', rail: '#A39B8C', wall: [[222, 212, 194], [172, 164, 152]], own: 0.34, lit: 1.05, dim: 0.8, line: 'rgba(40,34,26,.2)', shop: 'rgba(40,46,58,.34)', pane: 'rgba(48,60,80,.3)', lamp: 'rgba(48,60,80,.3)', trunk: '#8C7F6C', leaf: [150, 176, 122] };
const NIGHT: Ink = { sky: [9, 26, 60], ground: '#1B3159', road: '#122549', bar: '#50689A', grass: '#17404F', water: '#0B2350', rail: '#3C5488', wall: [[52, 78, 128], [84, 118, 178]], own: 0.12, lit: 1, dim: 0.7, line: 'rgba(5,12,30,.34)', shop: 'rgba(255,206,122,.62)', pane: 'rgba(5,12,30,.4)', lamp: 'rgba(255,206,122,.72)', trunk: '#2C4066', leaf: [40, 92, 98] };
const VALE: Shades = { sky: DAY.sky, grass: [186, 204, 152], leaf: [138, 166, 112], road: [198, 192, 180], stone: [214, 208, 196], water: [176, 205, 226], white: '#FBF8F0', yellow: '#EFC96E', rail: '#A39B8C' }, VALE_NIGHT: Shades = { sky: NIGHT.sky, grass: [23, 60, 72], leaf: [22, 72, 80], road: [24, 44, 86], stone: [62, 86, 134], water: [12, 38, 84], white: '#8FA3CC', yellow: '#B79A55', rail: '#3C5488' };
/** Eyes over the pavement, metres. */ const EYE = 1.83, FAR = 2600, /** From down in the valley one sees the towers of the whole city over its edge. */ VAST = 5600;

export class Sketch {
  /** Middle, half width and which way round the outline runs, for every building. */ private readonly mid: Float32Array;
  constructor(private readonly s: StreetsFile, private readonly b: BuildingsFile) {
    const B = b.buildings, m = (this.mid = new Float32Array(B.length * 4)); B.forEach(({ outer: r }, i) => {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, a = 0; for (let k = 0, n = r.length; k < n; k += 2) { const j = (k + 2) % n; x0 = Math.min(x0, r[k]!); x1 = Math.max(x1, r[k]!); z0 = Math.min(z0, r[k + 1]!); z1 = Math.max(z1, r[k + 1]!); a += r[k]! * r[j + 1]! - r[j]! * r[k + 1]!; }
      m[i * 4] = (x0 + x1) / 2; m[i * 4 + 1] = (z0 + z1) / 2; m[i * 4 + 2] = Math.hypot(x1 - x0, z1 - z0) / 2; m[i * 4 + 3] = a > 0 ? 1 : -1;
    });
  }

  /** `f` = focal length; (cx, cy) = the point of the canvas one looks at; all in pixels of a canvas of w × h. */
  draw(g: CanvasRenderingContext2D, w: number, h: number, f: number, cx: number, cy: number, at: Stand, night: boolean): void {
    const ink = night ? NIGHT : DAY, { x: ex, z: ez } = at, floor = at.level ?? footing(at.x, at.z), deep = !at.y && !at.deck && floor < -1 && valleyAt(at.x, at.z) < -1 /* (not a subway station) */, ey = at.y ?? (at.deck ? 348 : deep ? floor + EYE - (at.level === undefined ? 0 : 0.15) : EYE), sn = Math.sin(at.yaw), cs = Math.cos(at.yaw), th = at.pitch ?? 0, st = Math.sin(th), ct = Math.cos(th), near = 0.5 + (Math.max(0, st) * ((deep ? EYE : ey) + 0.2)) / ct, wide = Math.max(cx, w - cx) / f + 0.05, B = this.b.buildings, m = this.mid;
    /** to the right of the eyes, and ahead of them */ const right = (x: number, z: number) => (x - ex) * cs - (z - ez) * sn, ahead = (x: number, z: number) => -(x - ex) * sn - (z - ez) * cs;
    const X = (a: number, q: number, y: number) => cx + (f * a) / (q * ct + (y - ey) * st), Y = (q: number, y: number) => cy - (f * ((y - ey) * ct - q * st)) / (q * ct + (y - ey) * st);
    const level = cy + (f * st) / ct; g.fillStyle = `rgb(${ink.sky.join()})`; g.fillRect(0, 0, w, h); g.fillStyle = ink.ground; g.fillRect(0, Math.max(0, level), w, h); g.lineCap = 'butt';
    /** A shape on the ground, cut off where it passes under the feet. */
    const flat = (r: readonly number[], color: string, y = 0) => {
      const n = r.length; let pa = right(r[n - 2]!, r[n - 1]!), pq = ahead(r[n - 2]!, r[n - 1]!), open = false; g.beginPath(); const put = (a: number, q: number) => { if (open) g.lineTo(X(a, q, y), Y(q, y)); else { g.moveTo(X(a, q, y), Y(q, y)); open = true; } };
      for (let i = 0; i < n; i += 2) { const a = right(r[i]!, r[i + 1]!), q = ahead(r[i]!, r[i + 1]!); if (q > near !== pq > near) { const t = (near - pq) / (q - pq); put(pa + (a - pa) * t, near); } if (q > near) put(a, q); pa = a; pq = q; } if (open) { g.fillStyle = color; g.fill(); }
    };
    const s = this.s, close = (x: number, z: number, r: number) => Math.abs(x - ex) < r && Math.abs(z - ez) < r && ahead(x, z) > -30, some = (l: readonly Poly[] | undefined, color: string, r: number) => { for (const p of l ?? []) if (p.outer.length > 5 && close(p.outer[0]!, p.outer[1]!, r)) flat(p.outer, color); };
    if (!deep) { for (const p of s.lake) flat(p.outer, ink.water); some(s.grass, ink.grass, 260); some(s.yards?.grass, ink.grass, 160);
    for (const e of s.edges) { if (e.elev || e.cls === 'service' || e.cls === 'pedestrian') continue; const p = e.pts, k = e.width / 2; for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i]!, az = p[i + 1]!, bx = p[i + 2]!, bz = p[i + 3]!, l = Math.hypot(bx - ax, bz - az); if (l < 0.01 || (!close(ax, az, 700) && !close(bx, bz, 700))) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, x0 = ax - ux * 2, z0 = az - uz * 2, x1 = bx + ux * 2, z1 = bz + uz * 2; flat([x0 - uz * k, z0 + ux * k, x1 - uz * k, z1 + ux * k, x1 + uz * k, z1 - ux * k, x0 + uz * k, z0 - ux * k], ink.road); } }
    for (const q of s.markings) if (q.t === 2 && q.p.length === 8 && close(q.p[0]!, q.p[1]!, 90)) flat(q.p, ink.bar);
    g.strokeStyle = ink.rail; g.lineWidth = Math.max(1, w / 420); g.beginPath(); for (const l of s.tram) for (let i = 0; i + 3 < l.length; i += 2) { const ax = l[i]!, az = l[i + 1]!, bx = l[i + 2]!, bz = l[i + 3]!, k = Math.hypot(bx - ax, bz - az) || 1; if (!close(ax, az, 160)) continue; for (const o of [-0.75, 0.75]) { const nx = (-(bz - az) / k) * o, nz = ((bx - ax) / k) * o, a0 = right(ax + nx, az + nz), q0 = ahead(ax + nx, az + nz), a1 = right(bx + nx, bz + nz), q1 = ahead(bx + nx, bz + nz); if (q0 < near || q1 < near) continue; g.moveTo(X(a0, q0, 0), Y(q0, 0)); g.lineTo(X(a1, q1, 0), Y(q1, 0)); } } g.stroke(); }

    // walls and trees, from far to near
    const list: { d: number; i: number; a0: number; q0: number; a1: number; q1: number; lit: number; /** first bay of the piece, and how many */ v: number; n: number; cut?: () => void }[] = [], veil = deep ? 1500 : night ? 900 : 700, reach = deep ? VAST : FAR;
    for (let i = 0; i < B.length; i++) {
      const mx = m[i * 4]!, mz = m[i * 4 + 1]!, r = m[i * 4 + 2]!, q = ahead(mx, mz), a = right(mx, mz), D = Math.hypot(q, a), top = B[i]!.y1; if (q < -r || D - r > reach || top - ey < (D - r) * 0.03 || Math.abs(a) - r * 1.2 > wide * (q + r)) continue;
      const o = B[i]!.outer, turn = m[i * 4 + 3]!; for (let k = 0, n = o.length; k < n; k += 2) {
        const j = (k + 2) % n, x0 = o[k]!, z0 = o[k + 1]!, x1 = o[j]!, z1 = o[j + 1]!, l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.05) continue; const nx = ((z1 - z0) / l) * turn, nz = (-(x1 - x0) / l) * turn; if ((ex - x0) * nx + (ez - z0) * nz <= 0) continue; // turned away
        const c = Math.max(1, Math.round(l / Math.max(2, B[i]!.bayW))), by = Math.max(1, Math.round((Math.max(7, D * 0.12) * c) / l)), lit = 0.5 + 0.5 * (nx * -0.42 + nz * 0.9); for (let v = 0; v < c; v += by) { // in short pieces of whole bays, so that sorting by distance is enough
          const v1 = Math.min(c, v + by);
          let a0 = right(x0 + ((x1 - x0) * v) / c, z0 + ((z1 - z0) * v) / c), q0 = ahead(x0 + ((x1 - x0) * v) / c, z0 + ((z1 - z0) * v) / c), a1 = right(x0 + ((x1 - x0) * v1) / c, z0 + ((z1 - z0) * v1) / c), q1 = ahead(x0 + ((x1 - x0) * v1) / c, z0 + ((z1 - z0) * v1) / c);
          if (q0 < near && q1 < near) continue; const d = Math.hypot((a0 + a1) / 2, (q0 + q1) / 2), whole = q0 >= near && q1 >= near; if (q0 < near) { a0 += ((a1 - a0) * (near - q0)) / (q1 - q0); q0 = near; } else if (q1 < near) { a1 += ((a0 - a1) * (near - q1)) / (q0 - q1); q1 = near; } if ((a0 > wide * q0 && a1 > wide * q1) || (a0 < -wide * q0 && a1 < -wide * q1)) continue;
          list.push({ d, i, a0, q0, a1, q1, lit, v: v + k * 31, n: whole ? v1 - v : 0 });
        }
      }
    }
    s.trees.forEach((t, i) => { if (!close(t[0], t[1], 200)) return; const q = ahead(t[0], t[1]), a = right(t[0], t[1]); if (q > 2.5 && Math.abs(a) < wide * q + 5) list.push({ d: Math.hypot(a, q), i: -1 - i, a0: a, q0: q, a1: 0, q1: 0, lit: 0, v: 0, n: 0 }); });
    if (deep) for (const c of valleyCuts(g, s, { x: ex, z: ez, yaw: at.yaw, near, wide, X, Y, w, h, right, ahead }, night ? VALE_NIGHT : VALE, veil)) list.push({ d: c.d, cut: c.cut, i: 0, a0: 0, q0: 0, a1: 0, q1: 0, lit: 0, v: 0, n: 0 });
    list.sort((p, q) => q.d - p.d); const mix = (p: number, q: number, t: number) => p + (q - p) * t, px = Math.max(1, w / 360);
    for (const { d, i, a0, q0, a1, q1, lit, v, n, cut } of list) {
      if (cut) { cut(); continue; }
      const fog = 1 - Math.exp(-d / veil); if (i < 0) { // a tree: a stem and a crown
        const [tx, tz, tall, r] = s.trees[-1 - i]!, foot = deep ? footing(tx, tz) : 0, high = foot + tall, k = f / q0, x = X(a0, q0, high - r * 0.9), R = Math.min(r, tall * 0.42) * k; g.fillStyle = ink.trunk; g.fillRect(X(a0, q0, foot) - 0.13 * k, Y(q0, high - r), Math.max(0.6, 0.26 * k), Y(q0, foot) - Y(q0, high - r)); g.globalAlpha = 0.8; g.fillStyle = `rgb(${ink.leaf.map((v, c) => mix(v, ink.sky[c]!, fog) | 0).join()})`; g.beginPath(); g.ellipse(x, Y(q0, high - R / k), R, R * 1.05, 0, 0, 6.2832); g.fill(); g.globalAlpha = 1; continue;
      }
      const b = B[i]!, y0 = deep ? b.y0 : Math.max(0, b.y0), tall = Math.min(1, b.y1 / 150), k = (ink.dim + (ink.lit - ink.dim) * lit) * 1; let y1 = b.y1; if (st < 0) y1 = Math.min(y1, ey + (Math.min(q0, q1) * ct - 0.2) / -st); const xa = X(a0, q0, y0), xb = X(a1, q1, y0), ta = X(a0, q0, y1), tb = X(a1, q1, y1), o = xa < xb ? 0.35 : -0.35;
      g.fillStyle = `rgb(${[0, 1, 2].map((c) => Math.min(255, mix(mix(mix(ink.wall[0][c]!, ink.wall[1][c]!, tall), b.wall[c]!, ink.own) * k, ink.sky[c]!, fog)) | 0).join()})`; g.beginPath(); g.moveTo(xa - o, Y(q0, y0)); g.lineTo(ta - o, Y(q0, y1)); g.lineTo(tb + o, Y(q1, y1)); g.lineTo(xb + o, Y(q1, y0)); g.fill();
      if (d < 170 && b.floorH > 2) { // floors, windows, and shops at the bottom
        const band = (lo: number, hi: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(X(a0, q0, lo) - o, Y(q0, lo)); g.lineTo(X(a0, q0, hi) - o, Y(q0, hi)); g.lineTo(X(a1, q1, hi) + o, Y(q1, hi)); g.lineTo(X(a1, q1, lo) + o, Y(q1, lo)); g.fill(); }; g.globalAlpha = 1 - d / 170; if (b.y0 < 1 && b.y1 > 5) band(0.7, Math.max(2.6, b.groundH - 0.9), ink.shop);
        g.strokeStyle = ink.line; g.lineWidth = px * 0.8; g.beginPath(); for (let y = y0 + (b.y0 < 1 ? b.groundH : b.floorH); y < y1 - 1; y += b.floorH) { g.moveTo(X(a0, q0, y), Y(q0, y)); g.lineTo(X(a1, q1, y), Y(q1, y)); } g.stroke();
        if (n && d < 120) { const first = y0 + (b.y0 < 1 ? b.groundH : 0), F = Math.floor((y1 - first - 0.6) / b.floorH); for (const on of night ? [false, true] : [false]) { g.beginPath(); for (let c = 0; c < n; c++) { const u0 = (c + 0.2) / n, u1 = (c + 0.8) / n, la = mix(a0, a1, u0), lq = mix(q0, q1, u0), ra = mix(a0, a1, u1), rq = mix(q0, q1, u1); for (let e = 0; e < F; e++) { if (night && ((i * 7919 + (v + c) * 104729 + e * 1299709) % 97 < 34) !== on) continue; const lo = first + (e + 0.26) * b.floorH, hi = first + (e + 0.84) * b.floorH; g.moveTo(X(la, lq, lo), Y(lq, lo)); g.lineTo(X(la, lq, hi), Y(lq, hi)); g.lineTo(X(ra, rq, hi), Y(rq, hi)); g.lineTo(X(ra, rq, lo), Y(rq, lo)); g.closePath(); } } g.fillStyle = on ? ink.lamp : ink.pane; g.globalAlpha = 1 - d / 120; g.fill(); } }
        g.globalAlpha = 1;
      }
    }
  }
}
