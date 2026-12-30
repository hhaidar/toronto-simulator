/**
 * Side views of everything that the screen under the tilde key puts on the street (src/ui/stage.ts), drawn from the models themselves: seen from the right, so that the front is at the right.
 * Every area of one material becomes one path. The body as a whole comes first (class b), dark, with an outline that the page chooses. Paint has no colour of its own here either, the page
 * fills it in (class p), with what lies in the light and in the shade on top of it.
 *
 *   bun tools/ride-pictures.ts [--look file.png]     writes src/ui/ride-pictures.ts; --look: all of them on one picture, by day and by night, to be looked at
 *
 * To be run again when a vehicle has changed its shape or its livery.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { Geo } from '../src/core/geo.ts';
import { materialTable } from '../src/core/materials.ts';
import { rentalBike } from '../src/models/vehicles/rental.ts';
import { assembled, type ModelId } from '../src/models/vehicles/index.ts';
import { VM } from '../src/models/vehicles/kit/mats.ts';

/** Pixels per metre while it is looked at, and units per metre in what is written. */ const FINE = 120, UNIT = 40;
/** What is smaller than this, in square metres, is not drawn; white has to be larger, half a word on a door looks like dirt. And holes of that size are closed: a thin letter is one, and has to stay beside the others of its word. */ const SPECK = 0.006, WORD = 0.014, HOLE = 0.0035;
/** How far a line may leave the true one, in units. */ const LOOSE = 0.4;
/** Dark parts, glass, and the light and the shade on paint. */ const DARK = '#1d2024', GLASS = '#5b7384', SHINE = 'rgb(255 255 255 / .3)', SHADE = 'rgb(0 0 0 / .26)';
const RIDES: readonly [id: string, model: ModelId | 'share' | 'ebike'][] = [['sedan', 'sedan'], ['hatchback', 'hatch'], ['old-hatchback', 'tallhatch'], ['SUV', 'suv'], ['black-SUV', 'chauffeur'], ['pickup', 'pickup'], ['electric-sedan', 'electric'], ['electric-crossover', 'crossover'], ['electric-fastback', 'fastback'], ['sports-car', 'supergt'], ['supercar', 'supercar'], ['purrari', 'purrari'], ['van', 'van'], ['truck', 'boxtruck'], ['taxi', 'taxi'], ['bus', 'bus'], ['patrol-car', 'police'], ['ambulance', 'ambulance'], ['fire-engine', 'fireengine'], ['share', 'share'], ['ebike', 'ebike']];
const MATS = materialTable(), hex = (c: readonly number[]): string => `#${c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
/** Rental bikes are all of one colour at the docks. */ const DOCKED = '#ed6617', PALE = hex(MATS[VM.white]!.color as readonly number[]);

/** Which layer something belongs to: its fill, or `p` for paint. */
function layerOf(mat: number, up: number, bike: boolean): string {
  const m = MATS[mat]!; if (mat === VM.seam) return DARK; if (m.tint) return bike ? DOCKED : up > 0.42 ? 'p+' : up < -0.12 ? 'p-' : 'p'; if (m.glass) return GLASS; if (mat === VM.head || mat === VM.lens || mat === VM.back) return '#e9edf0'; if (mat === VM.tail || mat === VM.red2 || mat === VM.stop) return '#b3141c'; if (mat === VM.blinkL || mat === VM.blinkR) return '#e08a1c';
  const c = m.color as readonly number[] | undefined; if (!c) return DARK; const top = Math.max(...c); return top < 0.24 ? DARK : (mat === VM.alloy || mat === VM.chrome || mat === VM.steel) ? '#aab0b5' : hex(c);
}

interface View { w: number; h: number; layers: string[]; at: Int16Array; y0: number; z1: number }
/** Looks at it from the right: for every pixel the layer that is seen there, -1 = nothing. */
function look(g: Geo, bike: boolean): View {
  const { pos: p, nrm: n, mat, part, parts } = g, idx = g.idx.filter((_, i, all) => parts[part[all[i - (i % 3)]!]! - 1]?.when !== 2); let z0 /* (without what is only seen behind an open door) */ = 1e9, z1 = -1e9, y1 = -1e9; for (const i of idx) { z0 = Math.min(z0, p[i * 3 + 2]!); z1 = Math.max(z1, p[i * 3 + 2]!); y1 = Math.max(y1, p[i * 3 + 1]!); }
  const w = Math.ceil((z1 - z0) * FINE) + 4, h = Math.ceil(y1 * FINE) + 4, deep = new Float32Array(w * h).fill(-1e9), at = new Int16Array(w * h).fill(-1), layers: string[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t]!, idx[t + 1]!, idx[t + 2]!] as const, X = v.map((i) => (z1 - p[i * 3 + 2]!) * FINE + 2) as [number, number, number], Y = v.map((i) => (y1 - p[i * 3 + 1]!) * FINE + 2) as [number, number, number], area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(h - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(w - 1, Math.ceil(Math.max(...X))); x++) {
      const u = x + 0.5, q = y + 0.5, a = ((X[1] - u) * (Y[2] - q) - (X[2] - u) * (Y[1] - q)) / area, b = ((X[2] - u) * (Y[0] - q) - (X[0] - u) * (Y[2] - q)) / area, c = 1 - a - b; if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue;
      const near = a * p[v[0] * 3]! + b * p[v[1] * 3]! + c * p[v[2] * 3]!, k = y * w + x; if (near <= deep[k]!) continue; deep[k] = near; const l = layerOf(mat[v[0]]!, a * n[v[0] * 3 + 1]! + b * n[v[1] * 3 + 1]! + c * n[v[2] * 3 + 1]!, bike); let i = layers.indexOf(l); if (i < 0) i = layers.push(l) - 1; at[k] = i;
    }
  }
  return { w, h, layers, at, y0: y1, z1 };
}

/** Takes away what is too small to be seen, and closes holes of that size. */
function clean(on: Uint8Array, w: number, h: number, least: number, hole: number): Uint8Array {
  const out = on.slice(), seen = new Uint8Array(w * h), todo: number[] = [];
  for (let s = 0; s < out.length; s++) { if (seen[s]) continue; const v = out[s]!, l = [s]; seen[s] = 1; todo.push(s); while (todo.length) { const k = todo.pop()!, x = k % w; for (const q of [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < out.length && !seen[q] && out[q] === v) { seen[q] = 1; l.push(q); todo.push(q); } } if (l.length < (v ? least : hole)) for (const k of l) out[k] = 1 - v; }
  return out;
}
type P = [number, number];
/** The edges of what is on, as closed rings; what is on lies to the right of the way round. */
function rings(on: Uint8Array, w: number, h: number): P[][] {
  const get = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : on[y * w + x]!), next = new Map<number, P[]>(), key = (x: number, y: number): number => y * (w + 1) + x, add = (a: P, b: P): void => { const k = key(...a), l = next.get(k); if (l) l.push(b); else next.set(k, [b]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (get(x, y)) { if (!get(x, y - 1)) add([x, y], [x + 1, y]); if (!get(x + 1, y)) add([x + 1, y], [x + 1, y + 1]); if (!get(x, y + 1)) add([x + 1, y + 1], [x, y + 1]); if (!get(x - 1, y)) add([x, y + 1], [x, y]); }
  const out: P[][] = []; for (const [k0] of next) { for (;;) { const l = next.get(k0); if (!l?.length) break; const start: P = [k0 % (w + 1), Math.floor(k0 / (w + 1))], r: P[] = [start]; let q = l.pop()!; while (key(...q) !== k0) { r.push(q); q = next.get(key(...q))!.pop()!; } out.push(r); } }
  return out;
}
/** Halfway between the corners of the pixels a slanting line is straight. */
const smooth = (r: P[]): P[] => { let l = r; for (let k = 0; k < 2; k++) l = l.map((p, i) => { const q = l[(i + 1) % l.length]!; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }); return l; };
function thin(l: P[], e: number): P[] {
  if (l.length < 3) return l; const [a, b] = [l[0]!, l.at(-1)!], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy); let far = 0, at = 0; for (let i = 1; i < l.length - 1; i++) { const d = n < 1e-6 ? Math.hypot(l[i]![0] - a[0], l[i]![1] - a[1]) : Math.abs((l[i]![0] - a[0]) * dy - (l[i]![1] - a[1]) * dx) / n; if (d > far) { far = d; at = i; } }
  return far <= e ? [a, b] : [...thin(l.slice(0, at + 1), e).slice(0, -1), ...thin(l.slice(at), e)];
}
/** A closed ring in whole units, every point as a step from the one before. */
function write(r: P[]): string {
  const k = UNIT / FINE, pts = smooth(r); let far = 0, at = 0; pts.forEach((p, i) => { const d = Math.hypot(p[0] - pts[0]![0], p[1] - pts[0]![1]); if (d > far) { far = d; at = i; } }); // cut at two points that lie far apart, or a ring would shrink to a line
  const l = [...thin(pts.slice(0, at + 1), LOOSE / k).slice(0, -1), ...thin([...pts.slice(at), pts[0]!], LOOSE / k).slice(0, -1)].map(([x, y]) => [Math.round(x * k), Math.round(y * k)] as P).filter((p, i, a) => { const q = a[(i + a.length - 1) % a.length]!; return p[0] !== q[0] || p[1] !== q[1]; }); if (l.length < 3) return '';
  let d = `M${l[0]![0]} ${l[0]![1]}`, was = ''; for (let i = 1; i < l.length; i++) { const x = l[i]![0] - l[i - 1]![0], y = l[i]![1] - l[i - 1]![1], c = !y ? 'h' : !x ? 'v' : 'l', num = c === 'h' ? `${x}` : c === 'v' ? `${y}` : `${x}${y < 0 ? '' : ' '}${y}`; d += c === was ? `${num.startsWith('-') ? '' : ' '}${num}` : c + num; was = c; } return `${d}z`;
}
const trace = (on: Uint8Array, v: View, least = SPECK): string => rings(clean(on, v.w, v.h, least * FINE * FINE, HOLE * FINE * FINE), v.w, v.h).map(write).join('');

interface Picture { w: number; h: number; art: string }
function picture(g: Geo, bike: boolean): Picture {
  const v = look(g, bike), area = v.layers.map((_, i) => v.at.reduce((n, k) => n + (k === i ? 1 : 0), 0)), all = v.at.reduce((n, k) => n + (k >= 0 ? 1 : 0), 0), only = (f: (l: string) => boolean): Uint8Array => { const on = v.layers.map(f); return Uint8Array.from(v.at, (k) => (k >= 0 && on[k] ? 1 : 0)); }, put = (fill: string, d: string, cls = ''): string => (d ? `<path ${cls ? `class="${cls}"` : `fill="${fill}"`} d="${d}"/>` : '');
  // everything in dark first: what shows between two areas is a gap or a rubber seal
  let art = put('', trace(only(() => true), v), 'b'); const paint = trace(only((l) => l[0] === 'p'), v); art += put('', paint, 'p'); if (paint) art += put(SHINE, trace(only((l) => l === 'p+'), v)) + put(SHADE, trace(only((l) => l === 'p-'), v));
  for (const [l] of v.layers.map((l, i) => [l, area[i]!] as const).filter(([l, n]) => l[0] !== 'p' && l !== DARK && n > (bike ? 0.004 : 0.002) * all).sort((a, b) => b[1] - a[1])) art += put(l, trace(only((q) => q === l), v, l === PALE ? WORD : SPECK));
  return { w: Math.round((v.w * UNIT) / FINE), h: Math.round((v.h * UNIT) / FINE), art };
}

const made = RIDES.map(([id, model]) => { const bike = model === 'share' || model === 'ebike'; if (!bike) return [id, picture(assembled(model, 0), false)] as const; const g = new Geo(); rentalBike(g, 0, { electric: model === 'ebike' }); return [id, picture(g, true)] as const; });
const file = join(import.meta.dir, '../src/ui/ride-pictures.ts'), text = `/** Side views of all vehicles that one can ask for, ${UNIT} units to a metre. Written by tools/ride-pictures.ts from the models; class b = the whole body, p = paint: the page says in which colour. */\nexport const RIDE_PICTURES: Readonly<Record<string, readonly [width: number, height: number, art: string]>> = {\n${made.map(([id, p]) => `  '${id}': [${p.w}, ${p.h}, '${p.art}'],`).join('\n')}\n};\n`; writeFileSync(file, text);
for (const [id, p] of made) console.log(id.padEnd(20), `${p.w} × ${p.h}`, `${(p.art.length / 1000).toFixed(1)} kB`); console.log(`${(text.length / 1000).toFixed(1)} kB in all, ${(Bun.gzipSync(Buffer.from(text)).length / 1000).toFixed(1)} kB packed`);
const i = process.argv.indexOf('--look'); if (i > 0) {
  const W = 300, H = 150, n = 5, rows = Math.ceil(made.length / n), sheet = (bg: string, edge: string, paints: readonly string[]): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${W * n}" height="${H * rows}"><rect width="100%" height="100%" fill="${bg}"/>${made.map(([id, p], k) => { const s = Math.min((W - 40) / p.w, (H - 40) / p.h, 1.6); return `<g transform="translate(${(k % n) * W + (W - p.w * s) / 2} ${Math.floor(k / n) * H + H - 20 - p.h * s}) scale(${s})">${p.art.replace(/class="b"/g, `fill="${DARK}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"`).replace(/class="p"/g, `fill="${id === 'purrari' ? '#45c9f7' : id === 'black-SUV' ? '#1b1c1f' : id === 'patrol-car' ? '#5a5c61' : paints[k % paints.length]}"`)}</g>`; }).join('')}</svg>`;
  const [a, b] = await Promise.all([sharp(Buffer.from(sheet('#F4F0E4', DARK, ['#b3202a', '#e8e8e6', '#2c4f87', '#8b8e92', '#16181b', '#d9a21b', '#2f6b3f']))).png().toBuffer(), sharp(Buffer.from(sheet('#0F2A58', '#8fa3c6', ['#e8e8e6', '#16181b', '#b3202a', '#8b8e92', '#2c4f87', '#d9a21b', '#2f6b3f']))).png().toBuffer()]);
  await sharp({ create: { width: W * n, height: H * rows * 2, channels: 3, background: '#000' } }).composite([{ input: a, top: 0, left: 0 }, { input: b, top: H * rows, left: 0 }]).png().toFile(process.argv[i + 1]!);
}
