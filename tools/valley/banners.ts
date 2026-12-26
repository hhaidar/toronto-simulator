/** Banners for the lamp posts of the Don Valley sheet, drawn on its own page of street art (tools/art/build.ts): blue and white along the Danforth, a steel bridge for Riverside, tiles and trees for Don Mills. */
import { at, curve, fill, ink, oval, poly, soft, type G, type P2 } from '../art/paint.ts';
import { cloth, type Draw } from '../art/paper.ts';

const BLUE = '#1f5fae', DEEP = '#123c78', WHITE = '#f7f8f6';
/** A band of the old key pattern, one turn after the other. */
function meander(g: G, W: number, y: number, h: number, c: string): void { const n = 5, w = W / n, t = h / 7; for (let i = 0; i < n; i++) { const x = i * w, q = (u: number, v: number): P2 => [x + u * w, y + v * h]; ink(g, poly([q(0, 0.93), q(0.16, 0.93), q(0.16, 0.07), q(0.86, 0.07), q(0.86, 0.68), q(0.44, 0.68), q(0.44, 0.4), q(0.62, 0.4)], false), t, c); ink(g, poly([q(0.16, 0.93), q(1, 0.93)], false), t, c); } }
/** A twig with leaves on both sides and a few olives. */
function olive(g: G, x: number, y: number, long: number, turn: number): void {
  at(g, x, y, () => { ink(g, curve([[0, 0], [long * 0.08, -long * 0.5], [0, -long]], false), 5, '#5c6b3a'); for (let i = 1; i < 8; i++) for (const s of [-1, 1]) at(g, long * 0.06 * Math.sin((i / 8) * Math.PI), (-long * i) / 8, () => fill(g, soft([[0, 0], [s * 24, -13], [s * 46, -20], [s * 26, 1]]), i & 1 ? '#7f9a4c' : '#5f7d3a')); for (const [u, v] of [[-13, 0.3], [15, 0.52], [-12, 0.74]] as P2[]) fill(g, oval(u, -long * v, 8, 10), '#33402a'); }, 1, turn);
}
export const VALLEY_BANNERS: Record<string, Draw> = {
  greektown: cloth(['GREEKTOWN'], 'ON THE DANFORTH', [WHITE, BLUE, WHITE], 'jost', (g, W, H) => {
    for (let i = 0; i < 5; i++) { g.fillStyle = i & 1 ? WHITE : BLUE; g.fillRect(0, H * (0.62 + i * 0.076), W, H * 0.077); } meander(g, W, H * 0.03, H * 0.1, BLUE); fill(g, oval(W / 2, H * 0.37, W * 0.33), BLUE); olive(g, W * 0.43, H * 0.53, H * 0.32, 0.24); olive(g, W * 0.57, H * 0.53, H * 0.26, -0.5);
  }, 700),
  danforth: cloth(['DANFORTH', 'AVENUE'], 'EAST OF THE VALLEY', ['#e9e4d6', DEEP, '#f2c14e'], 'anton', (g, W, H) => {
    fill(g, oval(W * 0.5, H * 0.34, W * 0.3), '#f2c14e'); for (const [x, w, h, c] of [[0.02, 0.2, 0.3, '#b5452f'], [0.22, 0.17, 0.38, '#2f6f7e'], [0.39, 0.22, 0.27, '#d08a3a'], [0.61, 0.17, 0.41, '#8c3b2f'], [0.78, 0.21, 0.31, '#3d5a80']] as [number, number, number, string][]) { g.fillStyle = c; g.fillRect(W * x, H * (0.86 - h), W * w, H * h); g.fillStyle = 'rgba(255,248,225,.85)'; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) g.fillRect(W * (x + w * (0.16 + i * 0.42)), H * (0.9 - h + j * 0.1), W * w * 0.26, H * 0.055); g.fillStyle = '#2b2b30'; g.fillRect(W * x, H * 0.77, W * w, H * 0.09); }
    g.fillStyle = '#5b5f66'; g.fillRect(0, H * 0.86, W, H * 0.14); for (let i = 0; i < 4; i++) { g.fillStyle = '#f2c14e'; g.fillRect(W * (0.06 + i * 0.25), H * 0.925, W * 0.13, H * 0.014); }
  }),
  riverside: cloth(['RIVERSIDE'], 'QUEEN STREET EAST', ['#cfe3da', '#1f4d40', '#f3efe0'], 'mont', (g, W, H) => {
    const a = H * 0.3, b = H * 0.62, G2 = '#2c6b58', n = 4, x = (i: number): number => W * (0.06 + (0.88 * i) / n); ink(g, poly([[x(0), b], [x(1) - 6, a], [x(3) + 6, a], [x(4), b]], false), 10, G2); ink(g, poly([[x(0) - 8, b], [x(4) + 8, b]], false), 12, G2); for (let i = 1; i < n; i++) ink(g, poly([[x(i), a], [x(i), b]], false), 6, G2); ink(g, poly([[x(1), a], [x(2), b], [x(3), a]], false), 6, G2); fill(g, oval(W / 2, a - 26, 24), '#f3efe0'); ink(g, oval(W / 2, a - 26, 24), 6, G2); ink(g, poly([[W / 2 + 12, a - 34], [W / 2, a - 26], [W / 2 - 4, a - 42]], false), 4, '#24302c');
    for (let i = 0; i < 5; i++) ink(g, curve(Array.from({ length: 9 }, (_, k): P2 => [(k * W) / 8, H * (0.72 + i * 0.06) + (k & 1 ? 5 : -5)]), false, 1), 5, i & 1 ? '#5f9ea0' : '#2f7f93');
  }, 800),
  donmills: cloth(['DON', 'MILLS'], '', ['#f1ead8', '#d2562f', '#f7f1e0'], 'jost', (g, W, H) => {
    const c = ['#2f7f7b', '#e3a23b', '#d2562f', '#33403c'], s = W / 3; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) { const x = i * s, y = j * s * 1.18 + 4, k = (i * 2 + j * 3) % 4; g.fillStyle = c[k]!; if ((i + j) % 3 === 0) { g.beginPath(); g.moveTo(x, y + s); g.arc(x, y + s, s, -Math.PI / 2, 0); g.closePath(); g.fill(); } else if ((i + j) % 3 === 1) { fill(g, oval(x + s / 2, y + s * 0.42, s * 0.36), c[k]!); g.fillStyle = '#5a4632'; g.fillRect(x + s / 2 - 3, y + s * 0.6, 6, s * 0.38); } else for (let q = 0; q < 4; q++) g.fillRect(x + 4 + (q * s) / 4, y + 4, s / 8, s - 8); }
  }, 800),
};
