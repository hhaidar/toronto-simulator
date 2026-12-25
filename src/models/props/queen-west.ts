/**
 * What makes some corner houses of Queen Street West, Spadina Avenue and John Street look like themselves, after photographs of 2025 and 2026
 * (docs/credits/places-queen-west.md): copper spire and oriels of the Oddfellows' Hall, the red ribs of the bank at McCaul Street, the slate spire of number 280, the
 * patterned slates of 133 John Street, the red panels of 283 Spadina Avenue, stair tower and awning of the food shop on Dundas Street, two painted walls with patterns of
 * our own. Front to -Z; the origin is the middle of the front on the pavement. Placed by tools/data/queen-street.ts.
 */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { mk_greens, mk_tropic } from './market.ts';
import { P } from './mats.ts';
import { arc, dormer, face, mansard, mansardOver, slates, TAU, type C3 } from './oldroofs.ts';
import { parasol } from './vendors.ts';

const mat = (n: string, color: C3, rough = 0.85, o: Record<string, unknown> = {}): number => defineMaterial(`qw.${n}`, { color, rough, ...o });
const PANE = mat('pane', [0.1, 0.12, 0.12], 0.25, { emissive: [1, 0.78, 0.5], emit: 0.3, channel: 1, noSnow: true }), PAINT = mat('paint', [1, 1, 1], 0.65, { tint: true });
/** The wall on the viewer's right (x < 0) or left (x > 0) of the front, as a front of its own: there, x runs from 0 at the corner to -length (right) or to +length (left). */
const right = (k: Kit, x: number, f: (k: Kit) => void, turn = 0): void => { k.at(m4.trs([x, 0, 0], Math.PI / 2 + turn), f); }, left = (k: Kit, x: number, f: (k: Kit) => void): void => { k.at(m4.trs([x, 0, 0], -Math.PI / 2), f); };

// ---- 441 Queen Street West, the Oddfellows' Hall -------------------------------------------------------------------------
const EMBER = mat('brick.ember', [0.6, 0.31, 0.2], 0.9, { tex: 'brick_red' }), SASH = mat('sash.green', [0.13, 0.19, 0.13], 0.6), CORNICE = mat('cornice', [0.11, 0.085, 0.075], 0.75), COPPER = mat('copper', [0.36, 0.47, 0.38], 0.7), COPPER2 = mat('copper.dark', [0.29, 0.39, 0.32], 0.72), LINTEL = mat('lintel', [0.4, 0.43, 0.41], 0.8), BLOCKS = mat('blocks', [0.6, 0.53, 0.4], 0.92, { tex: 'limestone' });
/** Oriel of dark green timber with a pediment: two lights in front, one at either side. */
function oriel(k: Kit, x: number, y: number, w: number): void {
  const h = 2.62, d = 0.36; if (!k.mid) { k.mat(SASH); face(k, x, y, -d, w, h + 0.4); return; }
  k.mat(PANE).slab(x, y + 0.45, y + h - 0.2, -d / 2 + 0.03, w - 0.1, d - 0.1, 0, 'ZyY'); k.mat(SASH).slab(x, y, y + 0.46, -d / 2, w, d, 0.01, 'Z').slab(x, y + h - 0.24, y + h, -d / 2 - 0.03, w + 0.14, d + 0.08, 0.01, 'Z');
  for (const q of [-1, 0, 1]) k.slab(x + q * (w / 2 - 0.08), y + 0.45, y + h - 0.2, -d + 0.05, q ? 0.16 : 0.1, 0.13, 0, 'yY'); k.slab(x, y + 1.42, y + 1.5, -d + 0.05, w - 0.1, 0.09, 0);
  k.prism('z', [[x - w / 2 - 0.13, y + h], [x + w / 2 + 0.13, y + h], [x, y + h + 0.5]], -d - 0.06, 0); if (k.near) { k.slab(x, y + 0.1, y + 0.36, -d - 0.012, w - 0.4, 0.03, 0.006); k.mat(EMBER).prism('z', [[x - w / 2 + 0.2, y + h + 0.07], [x + w / 2 - 0.2, y + h + 0.07], [x, y + h + 0.36]], -d - 0.075, -d - 0.05); }
}
/** Eight-sided roof that swings out at its foot: half its width at each height. */
function spire(k: Kit, x: number, z: number, prof: V2[], n: number, a0: number, tones: number[]): void {
  const at = (i: number, [r, y]: V2): V3 => { const a = a0 + (i / n) * TAU; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; }, l = k.near ? prof : k.mid ? prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1) : [prof[0]!, prof[Math.floor(prof.length / 2)]!, prof.at(-1)!];
  for (let j = 0; j + 1 < l.length; j++) for (let i = 0; i < n; i++) { k.mat(tones[(i + j) % tones.length]!); k.g.quad(at(i + 1, l[j]!), at(i, l[j]!), at(i, l[j + 1]!), at(i + 1, l[j + 1]!)); }
}
export const qw_hall: PropSpec = {
  lodDist: [45, 140], maxDist: 900, solid: 0,
  build(k) {
    const W = 7.67, D = 17.5, c = -W / 2, streets = (f: (g: Kit, L: number, s: 1 | -1) => void): void => { f(k, W, 1); right(k, c, (g) => f(g, D, -1)); }; // on Queen Street the corner lies at -W/2, on Spadina Avenue at 0
    streets((g, L, s) => {
      const mid = s === 1 ? 0 : -L / 2, near = s === 1 ? -W / 2 : 0, inn = s === 1 ? 1 : -1; // from the corner inwards
      g.mat(EMBER); if (g.mid) { g.slab(near + inn * 1.55, 4.6, 12.15, -0.03, 3.1, 0.1, 0, 'Z'); for (const o of [0.16, 2.94]) g.slab(near + inn * o, 4.6, 12.15, -0.07, 0.32, 0.14, 0, 'ZyY'); g.slab(mid, 8.36, 8.52, -0.04, L, 0.1, 0, 'ZxX'); }
      for (const y of [4.98, 8.78]) oriel(g, near + inn * 1.5, y, 2.1);
      g.mat(CORNICE); if (!g.mid) { face(g, mid, 12.15, -0.3, L, 0.85); g.mat(LINTEL); face(g, s === 1 ? 0 : -2.95, 4.5, -0.26, s === 1 ? W : 5.9, 0.4); return; }
      g.slab(mid, 12.15, 12.62, -0.08, L + 0.1, 0.22, 0.01, 'Z').slab(mid, 12.62, 13, -0.24, L + 0.9, 0.62, 0.015, 'Z'); const n = Math.round(L / (g.near ? 0.55 : 1.6)); for (let i = 0; i <= n; i++) g.slab(mid - L / 2 + (i / n) * L, 12.2, 12.63, -0.3, g.near ? 0.12 : 0.2, 0.26, 0, 'ZY');
      g.mat(LINTEL).slab(s === 1 ? 0 : -2.95, 4.5, 4.82, -0.14, s === 1 ? W + 0.1 : 5.9, 0.32, 0.01, 'Z').slab(s === 1 ? 0 : -2.95, 4.82, 4.92, -0.18, s === 1 ? W + 0.2 : 6, 0.42, 0.01, 'Z');
      if (g.near) { g.mat(SASH); for (const o of s === 1 ? [4.35, 6.2] : [6.56, 10.94, 15.3]) for (const y of [7.62, 11.32]) arc(g.mat(EMBER), near + inn * o, y, 0.62, 0.16, 0.2, -0.02); }
    });
    k.mat(BLOCKS); if (k.mid) { for (let i = 0; i < 8; i++) k.slab(c + 0.26, i * 0.56, i * 0.56 + 0.54, 0.26, 0.62 + (i % 2) * 0.05, 0.62 + (i % 2) * 0.05, 0.02); k.slab(c + 0.26, 4.36, 4.98, 0.26, 0.9, 0.9, 0.05); } else face(k, c + 0.26, 0, -0.06, 0.62, 4.5);
    // the tower over the corner: louvres, four small posts with knobs, the copper roof
    const X = c + 1.45, Z = 1.45; k.mat(CORNICE).slab(X, 12.9, 13.62, Z, 2.7, 2.7, 0.01); if (k.near) { k.mat(COPPER2); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.slab(X, 13.02 + i * 0.14, 13.08 + i * 0.14, Z + s * 1.36, 2.2, 0.03, 0); k.slab(X + s * 1.36, 13.02 + i * 0.14, 13.08 + i * 0.14, Z, 0.03, 2.2, 0); } }
    spire(k, X, Z, [[1.98, 13.6], [1.62, 13.95], [1.28, 14.5], [0.98, 15.1], [0.7, 15.75], [0.42, 16.5], [0.2, 17.2], [0.09, 17.75]], 8, Math.PI / 8, [COPPER, COPPER2]);
    if (!k.mid) return; k.mat(COPPER).ball([X, 17.92, Z], 0.19, 10, 8); for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = X + a * 1.32, z = Z + b * 1.32; k.mat(CORNICE).slab(x, 12.95, 13.75, z, 0.36, 0.36, 0.02); k.mat(COPPER).cyl([x, 13.75, z], [x, 14.1, z], 0.2, 0.09, 8, false).ball([x, 14.2, z], 0.14, 8, 6); }
    k.mat(COPPER2); for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) if (dz) k.prism('z', [[X - 0.52, 13.62], [X + 0.52, 13.62], [X, 14.42]], Z + dz * 1.5 - 0.06, Z + dz * 1.5 + 0.06); else k.prism('x', [[Z - 0.52, 13.62], [Z + 0.52, 13.62], [Z, 14.42]], X + dx * 1.5 - 0.06, X + dx * 1.5 + 0.06);
    k.mat(EMBER); for (const z of [4.6, 12.5]) { k.slab(c + 1.1, 12, 14.4, z, 0.62, 1.25, 0); k.slab(c + 1.1, 14.05, 14.3, z, 0.76, 1.4, 0.02); k.slab(c + 1.1, 14.4, 14.66, z, 0.7, 1.32, 0.02); }
  },
};

// ---- 222 Queen Street West, the bank at McCaul Street ---------------------------------------------------------------------
const FRAME = mat('frame', [0.84, 0.83, 0.8], 0.7), RIBS = mat('ribs', [0.78, 0.06, 0.06], 0.5), RIBS2 = mat('ribs.deep', [0.5, 0.03, 0.04], 0.6), REDS = [mat('red.a', [0.72, 0.05, 0.08], 0.4), mat('red.b', [0.56, 0.03, 0.07], 0.4), mat('red.c', [0.42, 0.02, 0.06], 0.4), mat('red.d', [0.84, 0.1, 0.12], 0.4)];
export const qw_bank: PropSpec = {
  lodDist: [40, 120], maxDist: 700, solid: 0,
  build(k) {
    const W = 24.62, D = 26.92, head = (g: Kit, mid: number, L: number, a: number, b: number): void => { // white edge, red ribs, white shelf; reaches a and b beyond the wall
      const x = mid + (b - a) / 2, w = L + a + b; if (!g.mid) { g.mat(RIBS); face(g, x, 7.3, -0.36, w, 1.75); g.mat(FRAME); face(g, x, 6.86, -0.75, w, 0.44); face(g, x, 9.05, -0.5, w, 0.36); return; }
      g.mat(FRAME).slab(x, 6.86, 7.3, -0.37, w, 0.76, 0.01).slab(x, 9.05, 9.41, -0.24, w, 0.52, 0.01); g.mat(RIBS2).slab(x, 7.3, 9.05, -0.13, w - 0.3, 0.26, 0, 'yYZ'); g.mat(RIBS); const n = Math.round(w / (g.near ? 0.3 : 0.6)); for (let i = 0; i < n; i++) g.slab(x - w / 2 + ((i + 0.5) / n) * w, 7.3, 9.05, -0.33, (w / n) * 0.42, 0.16, 0, 'yYZ'); };
    head(k, 0, W, 0, 0.5); left(k, W / 2, (g) => { head(g, D / 2, D, 0, 0);
      // McCaul Street: groups of tall slits between fins of stone in the buff brick
      for (const u of [3.2, 11.6, 20]) { if (!g.mid) { g.mat(PANE); face(g, u + 1.9, 4.05, -0.03, 3.9, 2.3); continue; } g.mat(PANE); face(g, u + 1.9, 4.05, -0.03, 3.9, 2.3); g.mat(BLOCKS); for (let i = 0; i <= 7; i++) g.slab(u + (i / 7) * 3.8, 3.95, 6.45, -0.12, 0.16, 0.26, 0, 'Z'); g.slab(u + 1.9, 3.72, 3.96, -0.13, 4.2, 0.3, 0.01, 'Z'); }
      if (g.mid) g.mat(BLOCKS).slab(D / 2, 0, 0.45, -0.03, D, 0.1, 0, 'Zy'); });
    for (const s of [-1, 1]) { k.mat(FRAME); if (k.mid) k.slab(s * (W / 2 - 0.35), 0, 6.86, -0.3, 0.7, 0.6, 0.01); else face(k, s * (W / 2 - 0.35), 0, -0.6, 0.7, 6.86); // piers, and red fields of our own triangles
      const x0 = s > 0 ? W / 2 - 6.4 : -W / 2 + 0.7, w = 5.7, R = rng(s > 0 ? 5 : 8), nx = k.pick(6, 3, 1), ny = k.pick(7, 3, 1), z = -0.09; k.mat(REDS[0]!); if (!k.mid) { face(k, x0 + w / 2, 0.12, z, w, 6.74); continue; }
      const q: V2[][] = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i): V2 => [x0 + (w * (i + (i && i < nx ? (R() - 0.5) * 0.7 : 0))) / nx, 0.12 + (6.74 * (j + (j && j < ny ? (R() - 0.5) * 0.7 : 0))) / ny])), tri = (a: V2, b: V2, c: V2): void => { k.mat(REDS[Math.floor(R() * 4)]!); k.g.quad([b[0], b[1], z], [a[0], a[1], z], [c[0], c[1], z], [c[0], c[1], z]); };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = q[j]![i]!, b = q[j]![i + 1]!, c = q[j + 1]![i + 1]!, d = q[j + 1]![i]!; if (R() < 0.5) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } }
    }
  },
};

// ---- 280 Queen Street West ----------------------------------------------------------------------------------------------
const PALE = [mat('slate.pale.a', [0.33, 0.345, 0.37], 0.66), mat('slate.pale.b', [0.38, 0.39, 0.41], 0.68), mat('slate.pale.c', [0.29, 0.3, 0.325], 0.66)], WHITE = mat('timber.white', [0.8, 0.79, 0.75], 0.7), CLARET = mat('brick.claret', [0.5, 0.2, 0.2], 0.85, { tex: 'brick_red' });
/** Steep roof over a square: courses of slate, white boards along the edges, a small flat top. */
function tent(k: Kit, x: number, z: number, y: number, r: number, h: number, top: number): void {
  const c = (s: number, t: number, q: number, yy: number): V3 => [x + s * q, yy, z + t * q], C = [[1, -1], [-1, -1], [-1, 1], [1, 1]] as const;
  for (let i = 0; i < 4; i++) { const [a, b] = C[i]!, [d, e] = C[(i + 1) % 4]!; slates(k, c(a, b, r, y), c(d, e, r, y), c(d, e, top, y + h), c(a, b, top, y + h), 90 + i, PALE); if (k.near) k.mat(WHITE).tube([c(a, b, r, y), c(a, b, top, y + h)], 0.07, 5); }
  k.mat(WHITE).slab(x, y + h - 0.05, y + h + 0.55, z, top * 2 + 0.12, top * 2 + 0.12, 0.02);
}
export const qw_spire: PropSpec = {
  lodDist: [45, 140], maxDist: 900, solid: 0,
  build(k) {
    const W = 9.36, D = 7.65, X = -W / 2 + 1.55; mansard(k, 0, 0, W, D, 8.6, 3.1, 0.95, 61, PALE); for (const x of [0.2, 2.7]) dormer(k, x, 8.85, -0.06, 0.95 / 3.1);
    // the tower at the corner of the front, a little before the wall
    k.mat(CLARET); if (k.mid) k.slab(X, 4.0, 11.5, 0.9, 2.9, 2.5, 0, 'yYZ'); else { face(k, X, 4.0, -0.35, 2.9, 7.5); }
    k.mat(WHITE); for (const [y, h, o] of [[4.05, 0.22, 0.1], [7.95, 0.3, 0.12], [8.55, 0.24, 0.2], [11.35, 0.3, 0.26]] as const) if (k.mid) k.slab(X, y, y + h, 0.9, 2.9 + o * 2, 2.5 + o * 2, 0.01); else face(k, X, y, -0.45, 2.9 + o, h);
    k.front(X, 0, -0.36, (f) => { for (const [y, h] of [[5, 2.35], [9.1, 1.75]] as const) for (const s of [-1, 1]) { f.mat(WHITE).rect(s * 0.62 - 0.46, y - 0.1, 0.92, h + 0.2, 0.004); f.mat(PANE).rect(s * 0.62 - 0.36, y, 0.72, h, 0.012); if (f.near) f.mat(WHITE).rect(s * 0.62 - 0.36, y + h * 0.5, 0.72, 0.06, 0.02); } });
    tent(k, X, 0.95, 11.6, 1.72, 4.0, 0.16);
    if (!k.mid) { return; } // the small gable before the spire, and the chimney at the other end
    k.mat(PALE[1]!).prism('z', [[X - 0.95, 11.6], [X + 0.95, 11.6], [X, 13.35]], -0.92, 0.7); k.mat(WHITE); k.front(X, 11.6, -0.93, (f) => { f.stroke([[-0.98, 0], [0, 1.8], [0.98, 0]], 0.13, 0.01); f.rect(-0.95, -0.04, 1.9, 0.14, 0.01); });
    k.mat(CLARET).slab(W / 2 - 0.55, 8.6, 13.3, 2.2, 0.75, 1.3, 0).slab(W / 2 - 0.55, 13.0, 13.35, 2.2, 0.95, 1.5, 0.02);
  },
};

// ---- 133 John Street ----------------------------------------------------------------------------------------------------
const MIXED = [mat('slate.mix.a', [0.36, 0.38, 0.35], 0.7), mat('slate.mix.b', [0.42, 0.4, 0.33], 0.72), mat('slate.mix.c', [0.3, 0.17, 0.17], 0.7)], BLACK = mat('black.timber', [0.035, 0.035, 0.04], 0.65), STACK = mat('brick.stack', [0.56, 0.36, 0.25], 0.92, { tex: 'brick_red' }), LEAF = mat('zinc', [0.36, 0.38, 0.4], 0.5, { metal: 0.4 });
/** Outline of the house from the middle of its front on John Street. */
const JOHN: V2[] = [[3.28, 0], [3.27, 8.6], [0.26, 8.6], [0.25, 12.1], [-3.3, 12.09], [-3.28, 0]];
export const qw_john: PropSpec = {
  lodDist: [45, 130], maxDist: 700, solid: 0,
  build(k) {
    mansardOver(k, JOHN, 8, 3.25, 0.95, 47, MIXED); const hood = (g: Kit, x: number): void => { dormer(g, x, 8.25, -0.05, 0.95 / 3.25); if (g.near) { g.mat(BLACK); g.front(x, 10.35, -0.24, (f) => f.stroke([[-1.05, 0.02], [-0.8, 0.36], [-0.4, 0.56], [0, 0.62], [0.4, 0.56], [0.8, 0.36], [1.05, 0.02]], 0.2, 0.01)); } };
    for (const x of [-1.55, 1.55]) hood(k, x); right(k, -3.28, (g) => { for (const x of [-5.6, -9.6]) hood(g, x); });
    for (const z of [2.9, 7.4]) { k.mat(STACK).slab(-3.05, 7.6, 12.7, z, 0.72, 1.15, 0); if (k.mid) { k.slab(-3.05, 12.3, 12.5, z, 0.86, 1.3, 0.02).slab(-3.05, 12.7, 13.2, z, 0.82, 1.24, 0.02); k.mat(BLACK).cyl([-3.05, 13.2, z], [-3.05, 13.65, z], 0.2, 0.24, 10, true); } }
    // the glass room before the house: heavy black edge, zinc boxes with tall herbs along it
    const e = (g: Kit, mid: number, L: number): void => { g.mat(BLACK); if (!g.mid) { face(g, mid, 4.05, -0.3, L, 0.85); return; } g.slab(mid, 4.05, 4.5, -0.08, L + 0.2, 0.2, 0.01, 'Z').slab(mid, 4.5, 4.9, -0.2, L + 0.5, 0.5, 0.015); if (g.near) for (const y of [4.18, 4.3, 4.42]) g.slab(mid, y, y + 0.05, -0.19, L + 0.24, 0.05, 0);
      g.mat(LEAF).slab(mid, 4.9, 5.22, 0.05, L - 0.3, 0.36, 0.01); const n = Math.round(L / (g.near ? 0.42 : 0.9)); for (let i = 0; i < n; i++) g.plant('boxwood', mid - L / 2 + 0.3 + ((i + 0.5) / n) * (L - 0.6), 5.2, 0.05, (i % 5 === 2 ? 0.75 : 0.5) * (g.near ? 1 : 1.35), g.pick(3, 2, 2), i * 1.3, 0.12); };
    k.move(-0.2, 0, -4.7, (g) => { e(g, 0, 6.7); right(g, -3.35, (h) => e(h, -2.35, 4.7)); });
  },
};

// ---- 283 Spadina Avenue, south-east corner of Dundas Street --------------------------------------------------------------
const CRIMSON = mat('panel.crimson', [0.56, 0.05, 0.19], 0.45), REDPANEL = mat('panel.red', [0.6, 0.06, 0.09], 0.45), REDJOINT = mat('panel.joint', [0.36, 0.03, 0.05], 0.6), BEIGE = mat('panel.beige', [0.5, 0.44, 0.39], 0.8), RIBGREY = mat('ribs.grey', [0.17, 0.17, 0.18], 0.6, { metal: 0.3 }), SHELF = mat('shelf.white', [0.78, 0.78, 0.77], 0.6), STRIP = mat('strip.glass', [0.07, 0.065, 0.06], 0.2, { emissive: [1, 0.8, 0.55], emit: 0.22, channel: 1, noSnow: true });
export const qw_corner: PropSpec = {
  lodDist: [45, 130], maxDist: 800, solid: 0,
  build(k) {
    const W = 13.28, c = -W / 2, S = 10.0; // on Spadina Avenue the red tower begins 10 m from the corner
    const side = (g: Kit, a: number, b: number, slope: V2[]): void => { // from a to b along the wall (b nearer to the corner on Dundas Street)
      const x = (a + b) / 2, w = Math.abs(b - a); g.mat(STRIP); face(g, x, 5.8, -0.06, w, 3.3); g.mat(BEIGE); if (g.mid) g.slab(x, 8.15, 9.85, -0.08, w, 0.2, 0, 'Z'); else face(g, x, 8.15, -0.18, w, 1.7);
      g.mat(SHELF); if (g.mid) g.slab(x, 4.62, 5.85, -0.4, w + 0.7, 0.84, 0.01); else face(g, x, 4.62, -0.82, w + 0.7, 1.23); g.mat(CRIMSON); if (g.mid) g.prism('z', slope, -0.34, 0); else { const xs = slope.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs); face(g, (lo + hi) / 2, 5.85, -0.34, hi - lo, 1.5); }
      if (g.near) { g.mat(RIBGREY); for (let u = Math.min(a, b) + 0.7; u < Math.max(a, b); u += 1.35) g.slab(u, 5.85, 8.15, -0.08, 0.07, 0.06, 0, 'yYZ'); g.mat(SHELF); } };
    side(k, W / 2, c, [[W / 2, 5.85], [c, 5.85], [c, 6.95], [c + 4.6, 6.95], [c + 4.6, 8.0], [c + 7.4, 8.45], [W / 2, 6.6]]);
    right(k, c, (g) => { side(g, -S, 0, [[0, 5.85], [-3.2, 5.85], [-3.2, 6.85], [-1.4, 7.5], [0, 7.5]]); g.mat(LEAF); if (g.mid) g.slab(-5, 6.85, 8.35, -0.2, 8.1, 0.38, 0.01, 'Z'); else face(g, -5, 6.85, -0.4, 8.1, 1.5); if (g.near) for (let i = 0; i < 10; i++) g.slab(-5, 6.91 + i * 0.14, 6.97 + i * 0.14, -0.4, 8.06, 0.02, 0); }, 0.0777);
    // the grey box with ribs, set back on the roof
    { const x0 = -2.6, x1 = 6.5, z0 = 4.2, z1 = 15.2; k.mat(RIBGREY).slab((x0 + x1) / 2, 9.8, 12.7, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, 'y'); if (k.near) { for (let x = x0; x <= x1; x += 0.45) k.slab(x, 9.8, 12.72, z0 - 0.03, 0.1, 0.08, 0, 'yYZ'); for (let z = z0; z <= z1; z += 0.45) k.slab(x0 - 0.03, 9.8, 12.72, z, 0.08, 0.1, 0, 'yYX'); } }
    // panels of the tower: a rounded corner, joints, the narrow windows
    k.at(m4.trs([-6.41, 0, 10.05], 0), (g) => { const w = 4.86, d = 5.4, H = 17.35, r = 1.0; g.mat(REDPANEL); if (!g.mid) { face(g, w / 2, 0, -0.06, w, H); right(g, 0, (q) => face(q, -d / 2, 0, -0.06, d, H)); return; }
      const o: V2[] = []; for (let i = 0, n = g.pick(6, 3, 1); i <= n; i++) { const a = (i / n) * (Math.PI / 2); o.push([-0.08 + r - Math.cos(a) * r, -0.08 + r - Math.sin(a) * r]); } o.push([w + 0.06, -0.08], [w + 0.06, d + 0.06], [-0.08, d + 0.06]); g.prism('y', o, 0, H);
      if (g.near) { g.mat(REDJOINT); for (let u = 1.35; u < d; u += 0.62) g.slab(-0.085, 0, H, u, 0.02, 0.03, 0, 'yY'); for (let u = 1.3; u < w; u += 0.62) g.slab(u, 0, H, -0.085, 0.03, 0.02, 0, 'yY'); }
      g.mat(BLACK).slab(-0.09, 7.2, 9.9, 3.9, 0.04, 0.5, 0).slab(-0.09, 13.6, 16.7, 4.6, 0.04, 0.3, 0); });
  },
};

// ---- 393 Dundas Street West ---------------------------------------------------------------------------------------------
const GREYBRICK = mat('brick.grey', [0.53, 0.51, 0.47], 0.92, { tex: 'brick_buff' }), RIBBON = mat('ribbon', [0.09, 0.1, 0.1], 0.2, { emissive: [1, 0.85, 0.62], emit: 0.35, channel: 1, noSnow: true }), BAR = mat('bar', [0.12, 0.12, 0.12], 0.6), CG = mat('awning.green', [0.04, 0.33, 0.15], 0.9, { translucent: 0.25 }), CB = mat('awning.beige', [0.7, 0.64, 0.48], 0.9, { translucent: 0.25 });
export const qw_moose: PropSpec = {
  lodDist: [45, 130], maxDist: 700, solid: 0,
  build(k) {
    const x0 = -8.97, x1 = 5.33, x = (x0 + x1) / 2, w = x1 - x0, rows: [number, number][] = [[6.35, 7.85], [10.9, 12.45]]; k.mat(GREYBRICK);
    const band = (a: number, b: number, o: number): void => { if (k.mid) k.slab(x, a, b, -o / 2, w, o, 0, 'ZxX'); else face(k, x, a, -o, w, b - a); }; band(4.75, 6.35, 0.3); band(7.85, 10.9, 0.3); band(12.45, 14.45, 0.3); if (k.mid) for (const s of [x0 + 0.2, x1 - 0.2]) k.slab(s, 4.75, 14.45, -0.15, 0.4, 0.3, 0, 'ZyY');
    for (const [a, b] of rows) { k.mat(RIBBON); face(k, x, a, -0.08, w - 0.8, b - a); if (k.mid) { k.mat(BAR); const n = k.pick(12, 6, 0); for (let i = 0; i <= n; i++) k.slab(x0 + 0.4 + (i / n) * (w - 0.8), a, b, -0.11, 0.07, 0.07, 0, 'yYZ'); } }
    // the round stair tower: glass below, brick above
    { const X = 7.15, Z = 0.75, r = 1.78, n = 20; k.mat(GREYBRICK).cyl([X, 10.6, Z], [X, 15.3, Z], r, r, n, 'top').cyl([X, 0, Z], [X, 1.1, Z], r, r, n, false); k.mat(RIBBON).cyl([X, 1.1, Z], [X, 10.6, Z], r - 0.05, r - 0.05, n, false); if (k.mid) { k.mat(BAR); for (let i = 0; i <= 7; i++) { const a = -Math.PI + (i / 7) * Math.PI; k.slab(X + Math.cos(a) * (r - 0.03), 1.1, 10.6, Z + Math.sin(a) * (r - 0.03), 0.07, 0.07, 0, 'yY'); } for (const y of [1.1, 3.4, 5.7, 8.05, 10.5]) k.cyl([X, y, Z], [X, y + 0.1, Z], r + 0.01, r + 0.01, n, true); } }
    // the long awning in green and beige
    { const a = x0 + 0.3, L = w - 0.35, out = 1.55, y0 = 2.42, y1 = 3.12, n = k.pick(24, 24, 1), z = -0.32; for (let i = 0; i < n; i++) { const u0 = a + (i / n) * L, u1 = a + ((i + 1) / n) * L; k.mat(i % 2 ? CB : CG); k.g.quad([u1, y0, z - out], [u0, y0, z - out], [u0, y1, z], [u1, y1, z]); if (!k.mid) continue; k.g.quad([u0, y0 - 0.005, z - out], [u1, y0 - 0.005, z - out], [u1, y1 - 0.02, z], [u0, y1 - 0.02, z]); k.g.quad([u1, y0 - 0.26, z - out], [u0, y0 - 0.26, z - out], [u0, y0, z - out], [u1, y0, z - out]); k.g.quad([u0, y0 - 0.26, z - out + 0.01], [u1, y0 - 0.26, z - out + 0.01], [u1, y0, z - out + 0.01], [u0, y0, z - out + 0.01]); }
      if (k.mid) { k.mat(BAR); for (const s of [a, a + L]) k.cyl([s, y0, z - out], [s, y1, z], 0.02, 0.02, 6, false); k.cyl([a, y0, z - out + 0.02], [a + L, y0, z - out + 0.02], 0.02, 0.02, 6, false); } }
  },
};
/** Umbrella of the market crates: one colour, by tint. */
export const qw_umbrella: PropSpec = { lodDist: [18, 55], maxDist: 220, solid: 0, build(k) { parasol(k, { r: 1.12, y0: 2.08, y1: 2.52, n: 8, cloth: [mat('umbrella', [1, 1, 1], 0.9, { tint: true, translucent: 0.3 })], frill: 0.1 }); k.mat(P.white).cyl([0, 0, 0], [0, 2.5, 0], 0.02, 0.02, 8, false); k.mat(P.black).cyl([0, 0, 0], [0, 0.08, 0], 0.22, 0.2, 14, true); } };

// ---- painted walls: patterns of our own ----------------------------------------------------------------------------------
const wash = (n: string, c: C3): number => mat(`wash.${n}`, c, 0.92), W_SKY = wash('sky', [0.32, 0.66, 0.74]), W_SUN = wash('sun', [0.86, 0.72, 0.2]), W_LEAF = [wash('leaf.a', [0.12, 0.5, 0.24]), wash('leaf.b', [0.22, 0.62, 0.3]), wash('leaf.c', [0.08, 0.36, 0.3]), wash('leaf.d', [0.5, 0.7, 0.24])], W_VEIN = wash('vein', [0.66, 0.84, 0.5]), W_ROSE = wash('rose', [0.9, 0.52, 0.5]), W_EMBER = wash('orange', [0.88, 0.36, 0.1]), W_CREAM = wash('cream', [0.88, 0.84, 0.72]), W_RED = wash('red', [0.74, 0.09, 0.08]), W_TURQ = wash('turquoise', [0.08, 0.56, 0.58]), W_NIGHT = wash('night', [0.08, 0.13, 0.22]);
/** A long leaf from a point, `a` = way it grows, bent a little, with a pale rib. */
function leaf(f: Kit, x: number, y: number, a: number, L: number, w: number, m: number, z: number, clip: (p: V2) => V2): void {
  const n = f.pick(7, 4, 2), l: V2[] = [], r: V2[] = [], rib: V2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, b = a + t * 0.35, px = x + Math.cos(b) * L * t, py = y + Math.sin(b) * L * t, h = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * w; l.push(clip([px - Math.sin(b) * h, py + Math.cos(b) * h])); r.push(clip([px + Math.sin(b) * h, py - Math.cos(b) * h])); rib.push(clip([px, py])); }
  f.mat(m); for (let i = 0; i < n; i++) f.g.quad([r[i]![0], r[i]![1], z], [r[i + 1]![0], r[i + 1]![1], z], [l[i + 1]![0], l[i + 1]![1], z], [l[i]![0], l[i]![1], z]); if (f.near) f.mat(W_VEIN).stroke(rib, 0.045, z + 0.002);
}
function bloom(f: Kit, x: number, y: number, r: number, m: number, heart: number, z: number): void { f.mat(m); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; f.dot(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, z + i * 0.0006, 12); } f.mat(heart).dot(x, y, r * 0.3, z + 0.005, 10); }
/** Garden on the upper storey of the corner house at Shaw Street: big leaves and flowers between sky and sun, below it bricks in bright green. */
const garden = (W: number, seed: number, foot: [number, number] | null): PropSpec => ({ lodDist: [35, 100], maxDist: 450, solid: 0, build(k) {
  const y0 = 3.12, y1 = 6.12, R = rng(seed), clip = ([x, y]: V2): V2 => [Math.max(-W / 2, Math.min(W / 2, x)), Math.max(y0, Math.min(y1, y))]; k.front(0, 0, -0.045, (f) => { f.mat(W_SKY).rect(-W / 2, y0, W, y1 - y0, 0); f.mat(W_SUN).poly([[W / 2 - 2.9, y0], [W / 2, y0], [W / 2, y1 - 0.5], [W / 2 - 1.1, y1 - 1.0]], 0.003); if (!f.mid) { f.mat(W_LEAF[1]!).rect(-W / 2, y0, W, 1.5, 0.004); return; }
    const n = f.near ? Math.round(W * 2.6) : Math.round(W * 1.3); for (let i = 0; i < n; i++) { const x = -W / 2 + ((i + 0.5) / n) * W + (R() - 0.5) * 0.7, a = Math.PI / 2 + (R() - 0.5) * 1.5; leaf(f, x, y0 - 0.1, a, 1.3 + R() * 1.7, 0.16 + R() * 0.24, W_LEAF[Math.floor(R() * 4)]!, 0.006 + i * 0.0007, clip); }
    for (let i = 0, m = Math.round(W / 1.7); i < m; i++) { const x = -W / 2 + 0.8 + ((i + 0.3 + R() * 0.4) / m) * (W - 1.6), y = y0 + 0.7 + R() * 1.5; bloom(f, x, y, 0.3 + R() * 0.2, [W_ROSE, W_CREAM, W_EMBER][i % 3]!, i % 3 === 2 ? W_SUN : W_EMBER, 0.03 + i * 0.002); } });
  k.mat(BLACK); if (k.mid) k.slab(0, 6.1, 6.32, -0.08, W, 0.2, 0.01); if (foot) { const [a, b] = foot, x = (a + b) / 2, w = b - a; k.mat(LIMEBRICK); if (k.mid) k.slab(x, 0, 3.06, -0.02, w, 0.06, 0, 'Zy'); else face(k, x, 0, -0.05, w, 3.06); } } });
const LIMEBRICK = mat('brick.lime', [0.26, 0.74, 0.1], 0.88, { tex: 'brick_buff' });
export const qw_garden = garden(10.16, 3, [1.8, 5.08]), qw_garden_b = garden(9.2, 12, [-4.6, 4.6]);
/** The wall on Claremont Street: rings, waves and steps in red, yellow, white and turquoise, over two storeys. */
export const qw_waves: PropSpec = { lodDist: [35, 100], maxDist: 450, solid: 0, build(k) {
  const W = 11.7, y0 = 4.15, y1 = 9.85, H = y1 - y0, R = rng(19), cut = ([x, y]: V2): V2 => [Math.max(-W / 2, Math.min(W / 2, x)), Math.max(y0, Math.min(y1, y))]; k.front(0, 0, -0.045, (f) => {
    f.mat(W_TURQ).rect(-W / 2, y0, W, H, 0); if (!f.mid) { f.mat(W_RED).rect(-W / 2 + 2, y0 + 0.8, 4.4, 4.2, 0.004); f.mat(W_SUN).rect(1.5, y0, W / 2 - 1.5, 2.6, 0.005); return; }
    const wave = (y: number, amp: number, len: number, ph: number, th: number, m: number, z: number): void => { const n = f.pick(26, 12, 4), o: V2[] = []; for (let i = 0; i <= n; i++) { const x = -W / 2 + (i / n) * W; o.push([x, y + Math.sin((x / len) * TAU + ph) * amp]); } f.mat(m); for (let i = 0; i < n; i++) { const [xa, ya] = cut(o[i]!), [xb, yb] = cut(o[i + 1]!), a2 = cut([xa, ya + th]), b2 = cut([xb, yb + th]); f.g.quad([xa, ya, z], [xb, yb, z], [b2[0], b2[1], z], [a2[0], a2[1], z]); } };
    [[0.1, W_NIGHT, 0.5], [0.62, W_RED, 0.55], [1.2, W_SUN, 0.42], [1.66, W_CREAM, 0.2], [4.6, W_SUN, 0.5], [5.12, W_RED, 0.7]].forEach(([y, m, t], i) => wave(y0 + y!, 0.42, 5.2 + i * 0.4, i * 0.5, t!, m!, 0.004 + i * 0.002));
    for (const [x, y, r] of [[-3.3, 7.3, 1.75], [1.1, 7.0, 1.2], [4.1, 7.6, 1.45]] as const) [W_CREAM, W_RED, W_SUN, W_NIGHT, W_CREAM].forEach((m, i) => { f.mat(m).dot(x, y, r * (1 - i * 0.2), 0.02 + i * 0.002, 28); });
    if (f.near) for (let i = 0; i < 16; i++) { const x = -W / 2 + 0.4 + R() * (W - 0.8), y = y0 + 0.4 + R() * (H - 0.8), s = 0.12 + R() * 0.14; f.mat([W_CREAM, W_SUN, W_RED][i % 3]!).poly([[x - s, y], [x, y - s], [x + s, y], [x, y + s]], 0.034 + i * 0.0004); } }); } };
/** Picnic table with painted legs and seats, colour by tint. */
export const qw_table: PropSpec = { lodDist: [14, 45], maxDist: 180, solid: 0.9, build(k) { const L = 1.75; k.mat(P.greyWood); if (k.near) for (let i = 0; i < 4; i++) k.slab(0, 0.72, 0.76, -0.27 + i * 0.18, L, 0.165, 0.005); else k.slab(0, 0.72, 0.76, 0, L, 0.72, 0); k.mat(PAINT); for (const s of [-1, 1]) k.slab(0, 0.42, 0.46, s * 0.62, L, 0.25, 0.005); if (!k.mid) return; for (const q of [-1, 1]) { const x = q * (L / 2 - 0.25); for (const s of [-1, 1]) k.tube([[x, 0.72, s * 0.2], [x, 0.0, s * 0.7]], 0.035, 4); k.slab(x, 0.36, 0.42, 0, 0.07, 1.45, 0.005); } } };

// ---- 310 Spadina Avenue: cream piers and a cream band round the ground floor -----------------------------------------------
const CREAM = mat('render.cream', [0.78, 0.74, 0.66], 0.88, { tex: 'plaster', texSize: 2 });
export const qw_cream: PropSpec = { lodDist: [35, 110], maxDist: 500, solid: 0, build(k) { const W = 20.18; k.mat(CREAM); if (!k.mid) { face(k, 0, 4.55, -0.2, W, 1.05); for (const x of [-W / 2 + 0.55, W / 2 - 1.6]) face(k, x, 0, -0.2, x < 0 ? 1.1 : 3.2, 4.55); return; } k.slab(0, 4.55, 5.6, -0.08, W, 0.24, 0.01, 'Z').slab(-W / 2 + 0.55, 0, 4.55, -0.08, 1.1, 0.24, 0.01, 'Z').slab(W / 2 - 0.5, 0, 4.55, -0.08, 1.0, 0.24, 0.01, 'Z').slab(W / 2 - 2.75, 0, 4.55, -0.08, 0.7, 0.24, 0.01, 'Z'); } };
/** Crates of the food shop on Dundas Street: the stalls of Kensington Market. */
export const qw_greens: PropSpec = mk_greens, qw_tropic: PropSpec = mk_tropic;
