/**
 * Boards of the two expressways, after photographs of them:
 *   "hwy|width|height|exit number|lines with ;|note|arrows|how many of them only lead off"   white on green, the number on a tab of its own on the upper right corner; lanes that only lead off have black arrows
 *                                                                                            on a yellow strip, other exits an arrow that bends to the right (ul, ur: a ramp that parts)
 *   "gore|exit number"   the small one in a fork          "route|dvp or gardiner|word or up"   the round badge of a road          "way|WEST"   the plate below it
 *   "blue|…" is taken, so "sight|lines with ;"   white on blue: what there is to see          "hosp|"   the way to a hospital          "cms|width|height|lines with ;"   amber lamps on black
 * Lettering after the Ontario Traffic Manual; drawn from scratch.
 */
import { plateSize, TAB, tabWidth } from '../../src/world/roadsigns-types.ts';
import { rr, type G } from './draw.ts';
import { BOLD, line, make, NAME, sheet, wear } from './road-kit.ts';
import { area, BLACK, BLUE, GREEN, spot, sym, WHITE, type Paint } from './traffic-art.ts';

/** Pixels per metre: letters are 38 cm high up there. */
const PPM = 110, BACK = GREEN, AMBER = '#f0a11c', SUN = '#ee8a22';
type P2 = readonly [number, number];
const turned = (p: readonly P2[], a: number): P2[] => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
/** An arrow that points down onto its lane, 0.46 high, broad and short as they are painted here. */
const down = (g: G, c: string): void => area(g, [[-0.065, -0.23], [0.065, -0.23], [0.065, -0.01], [0.2, -0.13], [0.2, 0.02], [0, 0.23], [-0.2, 0.02], [-0.2, -0.13], [-0.065, -0.01]], c);
/** Up, and then off to the right: 0.62 wide and 0.96 high around its middle. */
const off = (g: G, c: string): void => { area(g, [[-0.27, 0.48], [-0.27, 0.0], [-0.04, -0.25], [0.06, -0.155], [-0.12, 0.05], [-0.12, 0.48]], c); area(g, turned([[0, -0.21], [0.2, 0.09], [-0.2, 0.09]], Math.PI / 4).map(([x, y]): P2 => [x + 0.13, y - 0.3]), c); };
const rim = (g: G, W: number, H: number, m: number, c = WHITE, r = 0.1): void => { g.strokeStyle = c; g.lineWidth = 0.032 * m; rr(g, 0.04 * m, 0.04 * m, W - 0.08 * m, H - 0.08 * m, (r - 0.03) * m); g.stroke(); };
const WAY = /^(NORTH|SOUTH|EAST|WEST)$/;
/** Names below each other around cx, the block of them in the middle between y0 and y1 (m). Words for a direction are capitals. */
function names(g: G, m: number, l: readonly string[], cx: number, y0: number, y1: number, w: number): void { const each = 0.54, top = (y0 + y1) / 2 - (each * l.length) / 2; l.forEach((t, i) => { const way = WAY.test(t) || t === 'NEXT EXIT'; line(g, [{ t, f: way ? BOLD : NAME, cap: (way ? 0.3 : 0.36) * m }], 0, cx * m, (top + each * i + (way ? 0.42 : 0.45)) * m, w * m, way ? 0.98 : 0.94, WHITE); }); }
/** Letters along a ring: `mid` is where the middle of the word stands (0 = on top), and below it reads the other way round. */
function ring(g: G, t: string, r: number, cap: number, mid: number, each: number, c: string): void {
  const wide = (ch: string): number => (ch === ' ' ? 0.5 : ch === 'I' ? 0.55 : ch === 'W' ? 1.3 : ch === 'L' || ch === 'E' || ch === 'S' ? 0.9 : 1), arc = [...t].reduce((q, ch) => q + wide(ch) * each, 0), s = mid ? -1 : 1; let u = -arc / 2;
  for (const ch of t) { const w = wide(ch) * each, a = mid + s * (u + w / 2); u += w; if (ch === ' ') continue; g.save(); g.translate(Math.sin(a) * r, -Math.cos(a) * r); g.rotate(mid ? a + Math.PI : a); g.scale(0.01, 0.01); line(g, [{ t: ch, f: BOLD, cap: cap * 100 }], 0, 0, (cap / 2) * 100, 30, 0.86, c); g.restore(); }
}

export const HIGHWAY: Record<string, Paint> = {
  hwy: ([, , num, text, note, arrows, only], id) => {
    const [w, all] = plateSize(id), slant = arrows === 'ul' ? -1 : arrows === 'ur' ? 1 : 0, n = slant ? 0 : Number(arrows), lead = Number(only) > 0 && n > 0, tab = num ? TAB : 0, h = all - tab;
    return make(id, w, all, PPM, true, BACK, (g, W, A, m, q) => {
      if (num) { const tw = tabWidth(num) * m, th = (TAB + 0.03) * m; g.save(); g.translate(W - tw, 0); sheet(g, tw, th, m, BACK, '', 0.05); rim(g, tw, th, m, WHITE, 0.06); line(g, [{ t: num, f: BOLD, cap: 0.3 * m }], 0, tw / 2, 0.41 * m, tw - 0.16 * m, 0.95, WHITE); g.restore(); }
      g.save(); g.translate(0, tab * m); const H = h * m, l = text!.split(';'); sheet(g, W, H, m, BACK, '', 0.1); const strip = lead ? 0.62 : 0;
      if (lead) { g.save(); rr(g, 0, 0, W, H, 0.1 * m); g.clip(); g.fillStyle = AMBER; g.fillRect(0, H - strip * m, W, strip * m); g.restore(); g.save(); g.beginPath(); g.rect(0, 0, W, H - strip * m); g.clip(); rim(g, W, H + 0.2 * m, m); g.restore(); g.save(); g.beginPath(); g.rect(0, H - strip * m, W, strip * m); g.clip(); rim(g, W, H, m, BLACK); g.restore(); }
      else rim(g, W, H, m);
      const side = !lead && n > 0 ? 1.0 : 0; names(g, m, note ? [...l, note] : l, (w - side) / 2 + (side ? 0.04 : 0), 0.08, h - strip - 0.08 - (slant ? 0.62 : 0), w - side - 0.3);
      if (side) sym(g, W - 0.56 * m, H / 2, m, () => { const k = Math.min(1, (h - 0.24) / 0.98); g.scale(k, k); off(g, WHITE); });
      if (lead) for (let k = 0; k < n; k++) sym(g, (W * (k + 0.5)) / n, H - (strip / 2) * m, m, () => down(g, BLACK));
      if (slant) sym(g, W / 2 + slant * (w / 2 - 0.55) * m, H - 0.42 * m, m, () => { g.scale(1.1, 1.1); down(g, WHITE); }, Math.PI + slant * 0.8);
      g.restore(); wear(g, W, A, m, q, 1.1);
    });
  },
  gore: ([num], id) => {
    const [w, h] = plateSize(id);
    return make(id, w, h, 180, true, BACK, (g, W, H, m, q) => {
      sheet(g, W, H, m, BACK, WHITE, 0.06); line(g, [{ t: 'EXIT', f: BOLD, cap: 0.2 * m }], 0, W / 2, 0.36 * m, W - 0.2 * m, 0.88, WHITE); line(g, [{ t: num!, f: BOLD, cap: 0.22 * m }], 0, W / 2, 0.7 * m, W - 0.2 * m, 0.88, WHITE);
      sym(g, W / 2, 0.98 * m, m, () => { g.scale(0.8, 0.8); down(g, WHITE); }, (-3 * Math.PI) / 4); wear(g, W, H, m, q, 1.1); // up and to the right
    });
  },
  route: ([road, word], id) => {
    const [w, h] = plateSize(id);
    return make(id, w, h, 200, true, BACK, (g, W, H, m, q) => {
      sym(g, W / 2, H / 2, m * w, () => {
        spot(g, 0, 0, 0.5, WHITE); spot(g, 0, 0, 0.484, BACK); spot(g, 0, 0, 0.272, WHITE); spot(g, 0, 0, 0.258, BACK); spot(g, 0, 0, 0.248, SUN); const [a, b] = road === 'dvp' ? ['DON VALLEY', 'PARKWAY'] : ['GARDINER', 'EXPRESSWAY'];
        ring(g, a!, 0.378, 0.138, 0, 0.325, WHITE); ring(g, b!, 0.378, 0.138, Math.PI, 0.325, WHITE);
        if (word === 'up') area(g, turned([[-0.045, -0.17], [0.045, -0.17], [0.045, 0.03], [0.135, 0.03], [0, 0.19], [-0.135, 0.03], [-0.045, 0.03]], Math.PI), BLACK); else { g.save(); g.scale(0.01, 0.01); line(g, [{ t: word!, f: BOLD, cap: 13.5 }], 0, 0, 6.8, 43, 0.9, BLACK); g.restore(); }
      }); wear(g, W, H, m, q, 1.1);
    });
  },
  way: ([word], id) => { const [w, h] = plateSize(id); return make(id, w, h, 200, true, BACK, (g, W, H, m, q) => { sheet(g, W, H, m, BACK, WHITE, 0.04); line(g, [{ t: word!, f: BOLD, cap: 0.17 * m }], 0, W / 2, 0.235 * m, W - 0.1 * m, 0.92, WHITE); wear(g, W, H, m, q, 1.1); }); },
  sight: ([text], id) => {
    const [w, h] = plateSize(id);
    return make(id, w, h, 130, true, BLUE, (g, W, H, m, q) => {
      sheet(g, W, H, m, BLUE, '', 0.06); rim(g, W, H, m, WHITE, 0.07); g.fillStyle = WHITE; g.fillRect(W - 0.8 * m, 0.05 * m, 0.025 * m, H - 0.1 * m); const l = text!.split(';'), each = 0.27, top = (h - each * l.length) / 2;
      l.forEach((t, i) => line(g, [{ t, f: NAME, cap: 0.175 * m }], 0, ((w - 0.8) / 2 + 0.02) * m, (top + each * i + 0.22) * m, (w - 1) * m, 0.95, WHITE)); sym(g, W - 0.4 * m, H / 2, m, () => { const k = Math.min(0.75, (h - 0.16) / 0.98); g.scale(k, k); off(g, WHITE); }); wear(g, W, H, m, q, 1.1);
    });
  },
  hosp: (_, id) => { const [w, h] = plateSize(id); return make(id, w, h, 160, true, BLUE, (g, W, H, m, q) => { sheet(g, W, H, m, BLUE, WHITE, 0.05); line(g, [{ t: 'H', f: BOLD, cap: 0.4 * m }], 0, W / 2, 0.5 * m, W - 0.1 * m, 1.15, WHITE); g.fillStyle = WHITE; g.fillRect(0.02 * m, 0.6 * m, W - 0.04 * m, 0.016 * m); sym(g, W / 2, 0.81 * m, m, () => { g.scale(0.36, 0.36); off(g, WHITE); }); wear(g, W, H, m, q, 1.1); }); },
  /** Lamps in fields of five by seven: letters are set small, and every point of them becomes a lamp. */
  cms: ([, , text], id) => {
    const [w, h] = plateSize(id);
    return make(id, w, h, 90, true, '#121314', (g, W, H, m, q) => {
      g.fillStyle = '#b98a2c'; rr(g, 0, 0, W, H, 0.05 * m); g.fill(); g.fillStyle = '#121314'; rr(g, 0.07 * m, 0.07 * m, W - 0.14 * m, H - 0.14 * m, 0.03 * m); g.fill(); const l = text!.split(';'), most = Math.max(24, ...l.map((t) => t.length)), px = Math.min((W - 0.4 * m) / (most * 6), (H - 0.3 * m) / (l.length * 10));
      l.forEach((t, i) => { const y0 = H / 2 + (i - (l.length - 1) / 2) * 10 * px - 3.5 * px, x0 = W / 2 - (t.length * 6 * px) / 2; for (const [k, ch] of [...t].entries()) { const f = LAMPS[ch]; if (f) for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if ((f[r]! >> (4 - c)) & 1) spot(g, x0 + (k * 6 + c + 0.5) * px, y0 + (r + 0.5) * px, px * 0.52, '#ff9d1e'); } }); wear(g, W, H, m, q, 0.4);
    });
  },
};
/** Five by seven lamps, a row a number. */
const LAMPS: Record<string, readonly number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [1, 1, 1, 1, 1, 17, 14], K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14], '2': [14, 17, 1, 6, 8, 16, 31], '3': [30, 1, 1, 14, 1, 1, 30], '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14], '6': [14, 16, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8], '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 1, 14],
};
