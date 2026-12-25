/**
 * The fronts of the two synagogues of Kensington Market, after photographs (docs/credits/kensington.md): Anshei Minsk on St. Andrew Street, 1930, and the Kiever on Denison
 * Square, 1927. Each stands a hand's breadth before the walls of its house; the origin is the middle of the front between the towers, on the pavement, front to -Z.
 */
import { m4, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { Kit, PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

type C3 = [number, number, number]; const TAU = Math.PI * 2, mat = (n: string, color: C3, rough = 0.88, o: Record<string, unknown> = {}): number => defineMaterial(`shul.${n}`, { color, rough, ...o });
const TAN = mat('brick.tan', [0.53, 0.42, 0.3], 0.9, { tex: 'brick_buff' }), RED = mat('brick.red', [0.48, 0.273, 0.21], 0.88, { tex: 'brick_red' }), STONE = mat('stone', [0.7, 0.66, 0.57], 0.86, { tex: 'limestone' }), PLASTER = mat('plaster', [0.84, 0.81, 0.72], 0.9, { tex: 'plaster', texSize: 2 }), WHITE = mat('white', [0.86, 0.87, 0.86], 0.75), BLUE = mat('blue', [0.055, 0.17, 0.42], 0.68), DOOR = mat('door', [0.36, 0.1, 0.06], 0.7), OAK = mat('door.oak', [0.42, 0.2, 0.09], 0.7), SILVER = mat('dome', [0.5, 0.62, 0.58], 0.7), STEP = mat('step', [0.55, 0.54, 0.51], 0.92, { tex: 'concrete' }), GOLD = mat('gold', [0.62, 0.47, 0.2], 0.64, { metal: 0.8 }), DARK = mat('dark', [0.05, 0.05, 0.055], 0.8);
/** Leaded glass: dark by day, a warm glow in the evening. */ const PANE = mat('pane', [0.14, 0.17, 0.17], 0.64, { emissive: [1, 0.72, 0.4], emit: 0.7, channel: Emit.Night, noSnow: true }), /** and the clouded glass of the upper windows */ PALE = mat('pane.pale', [0.46, 0.5, 0.51], 0.66, { emissive: [1, 0.76, 0.46], emit: 0.7, channel: Emit.Night, noSnow: true });

/** Outline of an opening with a round head: middle x, sill, width, height to the top of the arch. */
const arch = (k: Kit, x: number, y: number, w: number, h: number): V2[] => { const r = w / 2, n = k.pick(12, 6, 3), o: V2[] = [[x - r, y], [x + r, y]]; for (let i = 0; i <= n; i++) o.push([x + Math.cos((i / n) * Math.PI) * r, y + h - r + Math.sin((i / n) * Math.PI) * r]); return o; };
const box = (x: number, y: number, w: number, h: number): V2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
const disc = (k: Kit, x: number, y: number, r: number, n = 20): V2[] => { const m = k.pick(n, 12, 8); return Array.from({ length: m }, (_, i): V2 => [x + Math.cos((i / m) * TAU) * r, y + Math.sin((i / m) * TAU) * r]); };
/** Everything here draws in the plane of a wall, +Z to whoever stands before it. A window: glass set back, lead in it, reveal, and a band around its head. */
function light(k: Kit, hole: V2[], o: { band?: number; bandW?: number; frame?: number; deep?: number; grid?: number; pane?: number; width?: number } = {}): void {
  const d = o.deep ?? 0.12; k.mat(o.pane ?? PANE).poly(hole, -d); if (!k.mid) return; const n = hole.length; k.mat(o.frame ?? WHITE); for (let i = 0; i < n; i++) { const a = hole[i]!, b = hole[(i + 1) % n]!; k.g.quad([b[0], b[1], 0], [a[0], a[1], 0], [a[0], a[1], -d], [b[0], b[1], -d]); k.g.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], -d], [a[0], a[1], -d]); }
  k.stroke([...hole], o.width ?? 0.09, -d + 0.02, true); if (!k.near) return; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of hole) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const g = o.grid ?? 0.3, within = (x: number, y: number): boolean => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = hole[i]!, b = hole[j]!; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }; k.mat(DARK);
  for (let x = x0 + g / 2; x < x1; x += g) for (let y = y0; y < y1; y += g) { if (within(x, y + g / 2)) k.rect(x - 0.008, y, 0.016, g, -d + 0.006); if (within(x + g / 2, y + g / 2)) k.rect(x, y - 0.008, g, 0.016, -d + 0.0065); }
}
/** White bars that part a round-headed window (middle x, sill y, half its width R, where its arch begins) into `n` narrow lights with round heads of their own; what is left above them is glass too. */
function parts(k: Kit, x: number, y: number, R: number, spring: number, n: number, bar = 0.075, d = 0.12): void {
  if (!k.mid) return; const r = R / n, m = k.pick(10, 5, 3), top = R - 0.05; k.mat(WHITE);
  for (let i = 0; i < n; i++) {
    const c = -R + (2 * i + 1) * r, far = Math.abs(c) + r, s = n === 2 ? 0 : Math.max(0.12, Math.min(Math.sqrt(Math.max(0, top * top - far * far)), Math.sqrt(top * top - c * c) - r)), line: V2[] = [[c - r, y - spring], [c - r, s]];
    for (let j = 1; j < m; j++) { const a = Math.PI - (j / m) * Math.PI; line.push([c + Math.cos(a) * r, s + Math.sin(a) * r]); } line.push([c + r, s], [c + r, y - spring]);
    const seen = line.filter(([px, py]) => Math.abs(px) < R - 0.03 && (py <= 0 || Math.hypot(px, py) < R - 0.02)); if (seen.length > 1) k.stroke(seen.map(([px, py]): V2 => [x + px, spring + py]), bar, -d + 0.026, false);
  }
}
/** Stone laid around the head of a round-arched opening. */
const hood = (k: Kit, x: number, y: number, r: number, w: number, m: number, out = 0.05): void => { k.mat(m).ring(x, y, r, r + w, out, 28, 0, Math.PI); if (!k.mid) return; const n = k.pick(16, 8, 4); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, q = r + w; k.g.quad([x + Math.cos(a) * q, y + Math.sin(a) * q, 0], [x + Math.cos(b) * q, y + Math.sin(b) * q, 0], [x + Math.cos(b) * q, y + Math.sin(b) * q, out], [x + Math.cos(a) * q, y + Math.sin(a) * q, out]); } };
/** Half of a flight and its landing, solid down to the ground: `n` steps from (x, z0) towards -Z. */
const flight = (k: Kit, x: number, w: number, y1: number, n: number, z0: number, tread: number): void => { const h = y1 / n, o: V2[] = [[z0, 0]]; for (let i = 0; i < n; i++) { const z = z0 - (n - i) * tread; o.push([z, i * h], [z, (i + 1) * h]); } o.push([z0, y1]); k.mat(STEP).prism('x', k.mid ? o : [[z0, 0], [z0 - n * tread, 0], [z0, y1]], x - w / 2, x + w / 2); };
const rail = (k: Kit, x: number, z0: number, y0: number, z1: number, y1: number): void => { if (!k.mid) return; k.mat(P.black).tube([[x, y0 + 0.92, z0], [x, y1 + 0.92, z1]], 0.022, 6, true); const n = k.pick(5, 3, 2); for (let i = 0; i <= n; i++) { const t = i / n; k.cyl([x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t], [x, y0 + (y1 - y0) * t + 0.92, z0 + (z1 - z0) * t], 0.016, 0.016, 5, false); } };
const star = (k: Kit, r: number): void => { for (const s of [1, -1]) k.stroke([0, 1, 2].map((i): V2 => [Math.sin((i / 3) * TAU) * r * s, Math.cos((i / 3) * TAU) * r * s]), r * 0.16, s * 0.002, true); };

export const mk_minsk: PropSpec = {
  lodDist: [28, 85], maxDist: 420, solid: 2,
  build(k) {
    const T = 3.6, C = 4.28, B = 1.12, H = 11.95, Z = -0.17, y0 = 3.02;
    for (const s of [-1, 1]) {
      k.front(s * C, 0, Z, (f) => {
        const top: V2[] = [[-T / 2, 0], [T / 2, 0], [T / 2, H], [1.05, H], [1.05, H + 0.35], [0.82, H + 0.4]]; const n = k.pick(10, 5, 3); for (let i = 0; i <= n; i++) top.push([Math.cos((i / n) * Math.PI) * 0.82, H + 0.45 + Math.sin((i / n) * Math.PI) * 0.72]); top.push([-0.82, H + 0.4], [-1.05, H + 0.35], [-1.05, H], [-T / 2, H]);
        const low = box(0, 0.85, 1.3, 1.35), foot = box(0, 4.05, 1.15, 1.35), tall = box(0, 5.75, 1.25, 2.75), rose = disc(f, 0, 9.35, 0.62); f.mat(TAN).poly(top, 0, [low, foot, tall, rose]); light(f, low, { frame: STONE, grid: 0.32 }); light(f, foot, { grid: 0.19 }); light(f, tall, { grid: 0.21 }); light(f, rose, { grid: 0.24 });
        f.mat(STONE).rect(-T / 2, y0 + 0.12, T, 0.24, 0.03).rect(-0.62, 5.42, 1.24, 0.3, 0.02).stroke([[-T / 2, 9.05], [-0.98, 9.05]], 0.24, 0.035).stroke([[0.98, 9.05], [T / 2, 9.05]], 0.24, 0.035); hood(f, 0, 9.35, 0.84, 0.24, STONE, 0.06); f.mat(STONE).stroke(top.slice(2), 0.2, 0.03); if (f.mid) for (const o of [-1, 1]) f.mat(STONE).rect(o * 0.72 - 0.05, 4.05, 0.1, 5.2, 0.015); f.mat(STONE).stroke(low, 0.18, 0.02, true);
        if (f.mid) f.mat(STONE).box(0, H + 1.2, -0.12, 0.9, 0.1, 0.34, 0.01);
      });
      k.mat(TAN).box(s * (C + T / 2 - 0.01), H / 2, 0.02, 0.02, H, 0.4, 0); k.g.quad([s * C - s * T / 2, 0, s > 0 ? Z : Z + B], [s * C - s * T / 2, 0, s > 0 ? Z + B : Z], [s * C - s * T / 2, H, s > 0 ? Z + B : Z], [s * C - s * T / 2, H, s > 0 ? Z : Z + B]); // the tower's cheek beside the doors
    }
    // the middle, set back: roses under an arch, a gabled portal of stone with two doors
    k.front(0, 0, Z + B, (f) => {
      const W = 2 * (C - T / 2) + 0.02, doors = [-1.13, 1.13], bow: V2[] = arch(f, 0, 8.35, 3.3, 1.65 + 0.35); f.mat(TAN).poly([[-W / 2, 7.1], [W / 2, 7.1], [W / 2, H + 0.1], [-W / 2, H + 0.1]], 0, [bow]).rect(-W / 2, y0, W / 2 - 2.36, 4.1).rect(2.36, y0, W / 2 - 2.36, 4.1); f.mat(STONE).poly(bow, -0.08, [[-1.0, 8.95], [0, 8.95], [1.0, 8.95], [-0.5, 9.72], [0.5, 9.72]].map(([x, y]) => disc(f, x!, y!, 0.4, 14).reverse())); for (const [x, y] of [[-1.0, 8.95], [0, 8.95], [1.0, 8.95], [-0.5, 9.72], [0.5, 9.72]] as const) f.mat(PANE).dot(x, y, 0.42, -0.13, 14); hood(f, 0, 8.7, 1.66, 0.28, STONE, 0.07); f.mat(STONE).rect(-1.95, 8.12, 3.9, 0.24, 0.06).rect(-W / 2, H - 0.1, W, 0.5, 0.05);
      const holes = doors.flatMap((x) => [box(x, y0 + 0.02, 1.62, 2.3), arch(f, x, y0 + 2.62, 1.62, 0.95)]); f.mat(STONE).poly([[-2.42, y0], [2.42, y0], [2.42, 7.15], [0, 7.95], [-2.42, 7.15]], 0.1, holes); f.stroke([[-2.5, 7.1], [0, 7.94], [2.5, 7.1]], 0.2, 0.16); for (const s of [-1, 1]) f.box(s * 2.42, y0 + 2.05, 0.05, 0.02, 4.1, 0.12, 0);
      for (const x of doors) { f.mat(DOOR).rect(x - 0.81, y0, 1.62, 2.32, -0.02); if (f.mid) { f.mat(DARK).rect(x - 0.012, y0, 0.024, 2.32, -0.012); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.mat(DARK).stroke(box(x + s * 0.41, y0 + 0.16 + i * 0.54, 0.6, 0.42), 0.016, -0.014, true); f.mat(GOLD).box(x + 0.1, y0 + 1.1, 0.01, 0.03, 0.22, 0.03, 0.005); } light(f, arch(f, x, y0 + 2.62, 1.62, 0.95), { grid: 0.27, deep: 0.08, frame: DARK }); hood(f, x, y0 + 2.76, 0.84, 0.16, STONE, 0.15); }
      if (f.near) { f.mat(P.ink); text(f, '1930', 0, 6.62, 0.19, { align: 'c', weight: 1.1 }); } for (const x of [-2.1, 0, 2.1]) if (f.mid) f.mat(STONE).box(x, y0 + 1.25, 0.16, 0.24, 2.5, 0.13, 0.01).box(x, y0 + 2.55, 0.18, 0.34, 0.16, 0.18, 0.01);
    });
    flight(k, 0, 4.1, y0, 16, Z + B - 0.55, 0.27); k.mat(STEP).slab(0, 0, y0, Z + B - 0.3, 2 * (C - T / 2), 0.62, 0); const zf = Z + B - 0.55 - 16 * 0.27; for (const s of [-1, 1]) { k.mat(STONE).slab(s * 2.32, 0, 3.34, -0.55, 0.5, 0.95, 0.02).slab(s * 2.32, 3.34, 3.51, -0.55, 0.64, 1.08, 0.02); /* so high that nobody walks over it and down the side */ k.prism('x', [[-0.9, 0], [zf + 0.1, 0], [zf + 0.1, 0.84], [-0.9, 2.95]], s * 2.2 - 0.12, s * 2.2 + 0.12); rail(k, s * 1.95, Z + B - 0.7, y0, zf + 0.1, 0.05); } rail(k, 0, Z + B - 0.7, y0, zf + 0.1, 0.05);
  },
};

/** Curved gable of plaster with a blue edge, between the towers. */
const crest = (k: Kit, W: number, y: number): V2[] => { const half: V2[] = [[W / 2, y], [W / 2 - 0.25, y + 0.32], [W * 0.33, y + 0.3], [W * 0.27, y + 0.55], [W * 0.21, y + 0.72]]; const n = k.pick(8, 5, 3), r = W * 0.17; for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); half.push([Math.cos(a) * r, y + 1.0 + Math.sin(a) * r * 0.95]); } return [...half, ...half.slice(0, -1).reverse().map(([a, b]): V2 => [-a, b])]; };
export const mk_kiever: PropSpec = {
  lodDist: [28, 90], maxDist: 460, solid: 2,
  build(k) {
    const T = 3.72, C = 5.1, B = 2.7, H = 10.1, W = 2 * (C - T / 2), Z = -0.17, y0 = 2.45;
    const bands = (f: Kit, w: number): void => { for (const [y, h] of [[0.02, 0.5], [3.75, 0.14], [6.75, 0.14]] as const) f.mat(y < 1 ? RED : STONE).rect(-w / 2, y, w, h, 0.02); };
    for (const s of [-1, 1]) {
      // four sides of a tower, a cornice, and a lantern with a dome and a star
      const face = (f: Kit, w: number, windows: boolean): void => { const a = arch(f, 0, 2.9, 1.5, 2.15), b = arch(f, 0, 6.95, 1.5, 2.05), c = box(0, 0.55, 1.7, 0.85); f.mat(RED).poly(box(0, 0, w, H), 0, windows ? [a, b, c] : []); bands(f, w); if (f.mid) for (let i = 0; i < 15; i++) f.mat(RED).box(-w / 2 + 0.12 + (i * (w - 0.24)) / 14, H - 0.52, 0.05, 0.12, 0.24, 0.1, 0); if (!windows) return; for (const [q, y] of [[a, 2.9 + 2.15 - 0.75], [b, 6.95 + 2.05 - 0.75]] as const) { light(f, q, { grid: 0.24, width: 0.13, pane: q === b ? PALE : PANE }); parts(f, 0, q[0]![1], 0.75, y, 2, 0.1); hood(f, 0, y, 0.77, 0.24, RED, 0.04); } light(f, c, { grid: 0.2, frame: DARK }); f.mat(STONE).rect(-0.9, 2.76, 1.8, 0.13, 0.05); };
      k.front(s * C, 0, Z, (f) => face(f, T, true)); k.at(m4.mul(m4.translate(s * (C + T / 2), 0, Z + T / 2), m4.rotY(s * Math.PI / 2)), (f) => face(f, T, true));
      k.at(m4.mul(m4.translate(s * (C - T / 2), 0, Z + B / 2), m4.rotY(-s * Math.PI / 2)), (f) => { const d = arch(f, 0, y0, 1.35, 2.7); f.mat(RED).poly([[-B / 2, 0], [B / 2, 0], [B / 2, H], [-B / 2, H]], 0, [d]); bands(f, B); f.mat(OAK).poly(d, -0.02); if (f.mid) { f.mat(DARK).rect(-0.012, y0, 0.024, 2.68, -0.012); hood(f, 0, y0 + 2.7 - 0.675, 0.7, 0.24, RED, 0.04); } });
      k.mat(RED).slab(s * C, H - 0.02, H + 0.02, Z + T / 2, T, T, 0); k.mat(BLUE).slab(s * C, H - 0.12, H + 0.14, Z + T / 2, T + 0.3, T + 0.3, 0.02).slab(s * C, H + 0.14, H + 0.42, Z + T / 2, T + 0.62, T + 0.62, 0.03);
      const cx = s * C, cz = Z + T / 2, yl = H + 0.42, n = 8; k.mat(WHITE).turn(cx, cz, [[1.32, yl], [1.32, yl + 0.3], [1.18, yl + 0.34], [1.18, yl + 0.36]], 8); for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, x = cx + Math.cos(a) * 1.12, z = cz + Math.sin(a) * 1.12; k.mat(WHITE).cyl([x, yl + 0.3, z], [x, yl + 1.62, z], 0.13, 0.12, k.pick(8, 5, 4), false); } k.mat(DARK).turn(cx, cz, [[0.72, yl + 0.3], [0.72, yl + 1.62]], 8); k.mat(WHITE).turn(cx, cz, [[1.24, yl + 1.42], [1.3, yl + 1.6], [1.42, yl + 1.66], [1.42, yl + 1.76], [1.2, yl + 1.78]], k.pick(24, 16, 8)); k.mat(SILVER).turn(cx, cz, [[1.24, yl + 1.76], [1.2, yl + 2.1], [1.0, yl + 2.52], [0.62, yl + 2.86], [0.16, yl + 3.02], [0, yl + 3.03]], k.pick(24, 14, 8)); if (k.near) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.tube([[1.25, 1.78], [1.2, 2.11], [1.0, 2.54], [0.62, 2.88], [0.14, 3.04]].map(([r, y]) => [cx + Math.cos(a) * r!, yl + y!, cz + Math.sin(a) * r!]), 0.022, 5); }
      k.mat(GOLD).cyl([cx, yl + 3, cz], [cx, yl + 3.4, cz], 0.03, 0.025, 6); if (k.mid) for (const q of [0, Math.PI]) k.at(m4.trs([cx, yl + 3.68, cz], q), (f) => { f.mat(GOLD); star(f, 0.3); });
    }
    k.front(0, 0, Z + B, (f) => {
      const big = arch(f, 0, 6.95, 3.7, 1.85), mid = arch(f, 0, 2.75, 2.3, 2.3), pairs = [-2.55, -2.05, 2.05, 2.55].map((x) => arch(f, x, 3.0, 0.34, 0.95)); f.mat(RED).poly(box(0, 0, W, 9.55), 0, [big, mid, ...pairs, box(0, 0.94, 1.0, 1.62)]); bands(f, W); f.mat(STONE).rect(-W / 2, 9.0, W, 0.14, 0.03); f.mat(DARK).rect(-0.5, 0.94, 1.0, 1.62, -0.1);
      light(f, big, { grid: 0.3, width: 0.13, pane: PALE }); parts(f, 0, 6.95, 1.85, 6.95, 5); light(f, mid, { grid: 0.26, width: 0.13 }); parts(f, 0, 2.75, 1.15, 3.9, 3, 0.09); for (const p of pairs) light(f, p, { grid: 0.17, width: 0.07 }); hood(f, 0, 6.95, 1.87, 0.26, RED, 0.04); hood(f, 0, 3.9, 1.17, 0.24, RED, 0.04); if (f.mid) for (let i = 0; i < 24; i++) f.mat(RED).box(-W / 2 + 0.15 + (i * (W - 0.3)) / 23, 9.38, 0.05, 0.13, 0.2, 0.1, 0);
      const c = crest(f, W, 9.55); f.mat(PLASTER).poly(c, 0.04).mat(BLUE).stroke(c, 0.2, 0.09); if (f.mid) f.box(0, 9.56, 0.05, W, 0.1, 0.16, 0);
    });
    // five steps up to a platform in the middle; from there a flight to either side, up to the doors in the towers, behind white cheeks
    const n = 13, m = 5, h = y0 / n, x1 = W / 2, land = 1.04, tread = 0.21, front = Z - 0.25, deep = 0.24, foot = x1 - land - (n - m) * tread, base = m * h; k.mat(STEP).slab(0, 0, 0.05, Z + 1.0, W, 3.3, 0);
    { const o: V2[] = [[Z + B, 0], [front, 0]]; for (let i = 0; i < m; i++) o.push([front + i * deep, (i + 1) * h], [i + 1 < m ? front + (i + 1) * deep : Z + B, (i + 1) * h]); k.prism('x', o, -foot, foot); }
    for (const s of [-1, 1]) {
      const o: V2[] = [[x1, 0], [foot, 0]]; for (let i = 0; i < n - m; i++) o.push([foot + i * tread, base + (i + 1) * h], [foot + (i + 1) * tread, base + (i + 1) * h]); o.push([x1, y0]); k.mat(STEP).prism('z', o.map(([x, y]): V2 => [x * s, y]), Z + 0.35, Z + B);
      k.mat(WHITE).prism('z', ([[x1, 0], [foot, 0], [foot, base + 0.22], [x1 - land, y0 + 0.1], [x1, y0 + 0.1]] as V2[]).map(([x, y]): V2 => [x * s, y]), Z + 0.12, Z + 0.35);
      if (k.mid) { k.mat(P.black).tube([[s * x1, y0 + 1.0, Z + 0.24], [s * (x1 - land), y0 + 1.0, Z + 0.24], [s * foot, base + 1.0, Z + 0.24]], 0.024, 6, true); const c = k.pick(16, 7, 2); for (let i = 0; i <= c; i++) { const x = x1 - (i / c) * (x1 - foot), y = x > x1 - land ? y0 + 0.08 : y0 + 0.08 - ((x1 - land - x) / (x1 - land - foot)) * (y0 - base - 0.1); k.cyl([s * x, y, Z + 0.24], [s * x, y + 0.92, Z + 0.24], 0.011, 0.011, 4, false); } }
    }
  },
};
