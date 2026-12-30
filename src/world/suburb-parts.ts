/** Garage doors, carports, little roofs, steps and lowered kerbs of the houses in the suburbs (suburb-types.ts), for the tiles of homes-parts.ts. The wall of the house is the plane z = 0. */
import type { V2, V3 } from '../core/geo.ts';
import { defineMaterial, M } from '../core/materials.ts';
import type { Kit } from '../models/props/kit.ts';
import { LAND, SPART, STEP } from './suburb-types.ts';

export type Part = (k: Kit, a: number, b: number, c: number, tint: number, seed: number) => void;
const bands = (c: number): [number, number, number] => [(c & 255) / 255, ((c >> 8) & 255) / 255, ((c >> 16) & 255) / 255], paint = (c: number): number => defineMaterial(`suburb.paint.${c}`, { color: bands(c), rough: 0.66 });
const stone = (c: number): number => defineMaterial(`suburb.stone.${c}`, { color: bands(c), rough: 0.9, tex: 'concrete' }), IRON = defineMaterial('home.iron', { color: [0.03, 0.03, 0.032], rough: 0.66 }), PANE = defineMaterial('suburb.pane', { color: [0.05, 0.06, 0.065], rough: 0.2, noSnow: true }), SHINGLE = defineMaterial('suburb.shingle', { color: [0.2, 0.18, 0.17], rough: 0.95, tex: 'roof_gravel' });
/** Garage doors are white or cream, some brown. */ const DOORS = [0xdce2e4, 0xb0c4d0, 0x3e5068];

/** A sectional door: four leaves, one above the other. */
function leaf(k: Kit, x: number, w: number, h: number, kind: number, col: number): void {
  const z = -0.022, n = Math.max(2, Math.round(w / 0.62)), q = h / 4; k.mat(paint(col)); if (!k.near) { k.box(x, h / 2, z / 2, w, h, -z, 0, 'yYZ'); if (k.mid && kind === 1) k.mat(PANE).box(x, h - q / 2, z - 0.002, w - 0.5, q * 0.5, 0.004, 0, 'yYZxX'); return; }
  for (let j = 0; j < 4; j++) k.slab(x, j * q + 0.006, (j + 1) * q - 0.006, z / 2, w, -z, 0, 'Z'); k.mat(M.rubber).box(x, h / 2, -0.004, w, h, 0.008, 0, 'yYZxX').box(x, 0.012, z - 0.004, w, 0.024, 0.01, 0, 'Z'); k.mat(paint(col));
  for (let j = 0; j < 4; j++) { const y0 = j * q, glass = kind === 1 && j === 3; if (kind === 2) { for (const f of [0.25, 0.5, 0.75]) k.box(x, y0 + q * f, z - 0.003, w - 0.02, 0.05, 0.006, 0, 'Z'); continue; } for (let i = 0; i < n; i++) { // raised panels, or panes in the topmost row
    const cx = x + ((i + 0.5) / n - 0.5) * w, hw = w / n / 2 - 0.07, y1 = y0 + 0.09, y2 = y0 + q - 0.09, e = 0.045; if (glass) { k.box(cx, (y1 + y2) / 2, z - 0.005, hw * 2 + 0.05, y2 - y1 + 0.05, 0.01, 0, 'Z').mat(PANE).box(cx, (y1 + y2) / 2, z - 0.011, hw * 2 - 0.02, y2 - y1 - 0.02, 0.003, 0, 'yYZxX').mat(paint(col)); continue; }
    const o: V3[] = [[cx + hw, y1, z], [cx - hw, y1, z], [cx - hw, y2, z], [cx + hw, y2, z]], p: V3[] = [[cx + hw - e, y1 + e, z - 0.014], [cx - hw + e, y1 + e, z - 0.014], [cx - hw + e, y2 - e, z - 0.014], [cx + hw - e, y2 - e, z - 0.014]]; k.g.quad(p[0]!, p[1]!, p[2]!, p[3]!); for (let m = 0; m < 4; m++) { const s = (m + 1) % 4; k.g.quad(o[m]!, o[s]!, p[s]!, p[m]!); }
  } }
  k.mat(IRON).box(x, q * 0.5, z - 0.03, 0.14, 0.03, 0.03, 0.004);
}
/** Iron posts of the fifties: two thin tubes with a wave between them. */
function post(k: Kit, x: number, z: number, y0: number, y1: number, c: number): void {
  if (!k.near) { k.mat(c < 0 ? IRON : paint(c)).slab(x, y0, y1, z, 0.075, 0.075, 0, 'yY'); return; } if (c >= 0) { k.mat(paint(c)).slab(x, y0, y1, z, 0.1, 0.1, 0.006, 'yY'); return; }
  k.mat(IRON); for (const s of [-1, 1]) k.slab(x + s * 0.06, y0, y1, z, 0.018, 0.018, 0, 'yY'); const n = Math.round((y1 - y0) / 0.28); k.tube(Array.from({ length: n * 2 + 1 }, (_, i): V3 => [x + (i % 2 ? (i % 4 === 1 ? 0.048 : -0.048) : 0), y0 + ((y1 - y0) * i) / (n * 2), z]), 0.007, 4); k.slab(x, y1 - 0.02, y1, z, 0.16, 0.05, 0, 'Y');
}

export const SUBURB: Record<number, Part> = {
  [SPART.Kerb]: (k, a, _b, c) => {
    const w = a / 2, f = 0.34, z0 = -0.5, z1 = -0.015, z2 = 0.3, y = 0.161, q = (p: V3[]): void => { k.g.quad(p[0]!, p[1]!, p[2]!, p[3]!); }; k.mat(c === 1 ? M.concrete : M.asphalt); q([[-w - f, 0.006, z0], [-w, y, z1], [w, y, z1], [w + f, 0.006, z0]]); q([[-w, y, z1], [-w, y, z2], [w, y, z2], [w, y, z1]]); k.g.face3([-w - f, 0.006, z0], [-w - f * 0.4, 0.006, z1], [-w, y, z1]); k.g.face3([w + f, 0.006, z0], [w, y, z1], [w + f * 0.4, 0.006, z1]);
  },
  [SPART.Garage]: (k, a, b, c, tint, seed) => {
    const two = c >= 4, kind = (c & 3) % 3, col = DOORS[Math.min(2, Math.floor(seed * 3))]!, w = a; if (two && kind === 2) for (const s of [-1, 1]) leaf(k, (s * (w + 0.2)) / 4, w / 2 - 0.1, b, 0, col); else leaf(k, 0, w, b, kind, col);
    k.mat(paint(tint)); for (const x of [-w / 2 - 0.05, w / 2 + 0.05, ...(two && kind === 2 ? [0] : [])]) k.slab(x, 0, b, -0.028, x ? 0.1 : 0.2, 0.056, 0.006, 'yZ'); k.slab(0, b, b + 0.12, -0.034, w + 0.26, 0.068, 0.006, 'Z');
  },
  [SPART.Hood]: (k, a, b, c, tint) => {
    const w = a / 2; if (c === 2) { // a small gable on two posts
      const y = 2.52, h = w * 0.55, o = 0.16, zf = -b - 0.02; for (const s of [-1, 1]) { post(k, s * (w - 0.1), -b + 0.1, 0, y, tint); k.mat(paint(tint)).box(s * (w - 0.06), y + 0.07, -b / 2, 0.12, 0.14, b, 0.006, 'Z'); }
      k.mat(paint(tint)).box(0, y + 0.07, -b + 0.05, a - 0.24, 0.14, 0.1, 0.006); const top = y + 0.14 + h, P = (x: number, yy: number, z: number): V3 => [x, yy, z]; k.g.face3(P(w, y + 0.14, zf + 0.04), P(-w, y + 0.14, zf + 0.04), P(0, top, zf + 0.04)); k.mat(M.concreteWhite).g.quad(P(-w, y + 0.012, 0), P(-w, y + 0.012, zf + 0.12), P(w, y + 0.012, zf + 0.12), P(w, y + 0.012, 0));
      for (const s of [-1, 1]) { const e = P(s * (w + o), y + 0.14 - o * 0.55 + 0.05, 0), r = P(0, top + 0.05, 0), z1 = zf - 0.06, at = (p: V3, z: number, d = 0): V3 => [p[0], p[1] + d, z]; k.mat(SHINGLE); if (s > 0) k.g.quad(at(e, z1), at(r, z1), at(r, 0), at(e, 0)); else k.g.quad(at(r, z1), at(e, z1), at(e, 0), at(r, 0)); k.mat(paint(tint)); if (s > 0) k.g.quad(at(e, z1, -0.1), at(r, z1, -0.1), at(r, z1), at(e, z1)); else k.g.quad(at(r, z1, -0.1), at(e, z1, -0.1), at(e, z1), at(r, z1)); if (k.mid) { if (s > 0) k.g.quad(at(e, 0, -0.1), at(e, z1, -0.1), at(e, z1), at(e, 0)); else k.g.quad(at(e, z1, -0.1), at(e, 0, -0.1), at(e, 0), at(e, z1)); } } return;
    }
    const y = c === 3 ? 2.5 : 2.58; k.mat(paint(tint)).slab(0, y, y + 0.12, -b / 2, a, b, 0.008, 'Z'); if (c === 3) { for (const s of [-1, 1]) post(k, s * (w - 0.12), -b + 0.12, 0, y, -1); return; } if (!k.mid) return; k.mat(paint(tint)); for (const s of [-1, 1]) { const x = s * (w - 0.16); k.slab(x, y - 0.34, y, -0.03, 0.05, 0.06, 0, 'Y').g.quad2([x, y - 0.32, -0.05], [x, y - 0.25, -0.05], [x, y, -b * 0.7], [x, y - 0.07, -b * 0.7]); }
  },
  [SPART.Stoop]: (k, a, b, c, tint) => {
    k.mat(stone(tint)); if (b < 0.2) { k.slab(0, -0.002, b, -0.5, a, 1, 0.006, 'yZ'); return; } const r = b / 3; k.slab(0, -0.002, b - 0.004, -LAND / 2, a, LAND, 0.012, 'yZ'); for (let i = 0; i < 2; i++) k.slab(0, -0.002, r * (2 - i) - 0.003, -LAND - STEP * (i + 0.5), a, STEP, 0.012, 'yZ'); if (c !== 1 || !k.mid) return;
    const z1 = -LAND - STEP * 1.6; for (const s of [-1, 1]) { const x = s * (a / 2 - 0.07); k.mat(IRON).tube(k.fillet([[x, b + 0.88, -0.04], [x, b + 0.88, -LAND + 0.1], [x, r + 0.88, z1], [x, r - 0.01, z1 - 0.02]], 0.04), 0.017, 7, true).cyl([x, b - 0.01, -LAND + 0.1], [x, b + 0.88, -LAND + 0.1], 0.013, 0.013, 6); if (k.near) for (let i = 1; i < 8; i++) k.slab(x, b + 0.02, b + 0.88, -((LAND - 0.1) * i) / 8, 0.011, 0.011, 0, 'yY'); }
  },
  [SPART.Carport]: (k, a, b, _c, tint) => {
    const y = 2.3, n = a > 5 ? 3 : 2; k.mat(paint(tint)).slab(0, y, y + 0.2, -b / 2, a, b, 0.008, 'Z').mat(M.asphalt).box(0, y + 0.203, -b / 2, a - 0.1, 0.004, b - 0.1, 0, 'xXyzZ'); for (let i = 0; i < n; i++) post(k, (i / (n - 1) - 0.5) * (a - 0.5), -b + 0.16, 0, y, tint); if (k.near) for (let i = 1; i < 6; i++) k.mat(paint(tint)).box((i / 6 - 0.5) * a, y - 0.05, -b / 2, 0.045, 0.1, b - 0.2, 0, 'YZ');
  },
  [SPART.Panel]: (k, a, b, _c, tint) => { if (!k.mid) return; k.mat(paint(tint)).box(0, 0, -0.02, a + 0.12, b, 0.04, 0, 'Z').box(0, b / 2 + 0.02, -0.035, a + 0.18, 0.045, 0.07, 0, 'Z'); if (k.near) for (let i = 1, n = Math.round(a / 0.3); i < n; i++) k.box((i / n - 0.5) * a, 0, -0.043, 0.022, b, 0.007, 0, 'yYZ'); },
  [SPART.Post]: (k, a, b, c, tint) => {
    if (c === 2) { k.mat(k.near || k.mid ? M.brickRed : paint(tint)).slab(0, 0, a, 0, b, b, 0, 'yY'); if (k.mid) k.mat(M.concrete).slab(0, 0, 0.24, 0, b + 0.07, b + 0.07, 0.012, 'y').slab(0, a - 0.16, a, 0, b + 0.07, b + 0.07, 0.012, 'Y'); return; }
    k.mat(paint(tint)); if (!k.mid) { k.box(0, a / 2, 0, b, a, b, 0, 'yY'); return; } if (c === 0) k.cyl([0, 0, 0], [0, a, 0], b / 2, b / 2, k.near ? 14 : 6); else k.slab(0, 0, a, 0, b, b, k.near ? 0.012 : 0, 'yY'); if (k.near) { k.mat(M.lampWhite).box(0, a - 0.012, 1.15, 0.9, 0.02, 0.16, 0, 'Y').mat(paint(tint)); k.slab(0, 0, 0.018, 0, b + 0.14, b + 0.14, 0, 'y').slab(0, a - 0.014, a, 0, b + 0.1, b + 0.1, 0, 'Y'); for (const x of [-1, 1]) for (const z of [-1, 1]) k.mat(M.steelDark).cyl([x * (b / 2 + 0.035), 0.018, z * (b / 2 + 0.035)], [x * (b / 2 + 0.035), 0.036, z * (b / 2 + 0.035)], 0.012, 0.012, 6); }
  },
  [SPART.Rim]: (k, a) => { k.mat(M.concrete).slab(0, -0.002, 0.13, 0, a, 0.15, k.near ? 0.012 : 0, 'y'); },
  [SPART.Pump]: (k, a) => {
    k.mat(M.concrete).slab(0, -0.002, 0.15, 0, a, 1.15, k.near ? 0.02 : 0, 'y'); for (const s of [-1, 1]) { const x = s * a * 0.24; k.mat(paint(0xdcdedf)).slab(x, 0.15, 1.72, 0, 0.92, 0.5, k.mid ? 0.03 : 0, 'y'); if (!k.mid) continue; k.mat(IRON).slab(x, 1.72, 1.98, 0, 1.0, 0.54, 0.02); for (const f of [-1, 1]) { k.mat(PANE).box(x, 1.38, f * 0.253, 0.56, 0.34, 0.008); k.mat(IRON).box(x, 0.86, f * 0.253, 0.7, 0.42, 0.008); if (k.near) for (const e of [-1, 1]) k.mat(M.rubber).tube(k.fillet([[x + e * 0.3, 1.05, f * 0.27], [x + e * 0.42, 0.5, f * 0.33], [x + e * 0.5, 0.62, f * 0.3], [x + e * 0.49, 1.5, f * 0.2]], 0.08), 0.014, 5); } }
    if (k.mid) for (const s of [-1, 1]) k.mat(paint(0x28b4e0)).cyl([s * (a / 2 - 0.25), 0.15, 0], [s * (a / 2 - 0.25), 1.05, 0], 0.07, 0.07, k.near ? 12 : 6);
  },
  [SPART.Shutters]: (k, a, b, _c, tint) => {
    if (!k.mid) return; const w = 0.38; for (const s of [-1, 1]) { const x = s * (a / 2 + w / 2 + 0.07); k.mat(paint(tint)).box(x, 0, -0.02, w, b, 0.04, 0, 'Z'); if (k.near) { k.box(x, 0, -0.043, w, 0.07, 0.008, 0, 'Z'); for (const e of [-1, 1]) k.box(x + e * (w / 2 - 0.025), 0, -0.043, 0.05, b, 0.008, 0, 'Z').box(x, e * (b / 2 - 0.035), -0.043, w, 0.07, 0.008, 0, 'Z'); const n = Math.floor(b / 0.09); for (let i = 1; i < n; i++) k.box(x, (i / n - 0.5) * b, -0.0415, w - 0.1, 0.03, 0.005, 0, 'xXZ'); } }
  },
};
