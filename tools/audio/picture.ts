/**
 * Pictures of sounds: bun tools/audio/picture.ts <folder for pictures> <file…> [--top 6000] [--from 0] [--to 12] [--window 4096] [--tall 420]
 * Time from left to right, frequency upwards (every octave equally tall with --log), loudness as brightness over 80 dB. What moves with the revs of an engine
 * climbs in them, what belongs to a pipe stays where it is, and a seam or a click is a bright line from top to bottom.
 */
import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import sharp from 'sharp';

export interface Look { /** Hz at the upper edge. */ top?: number; window?: number; tall?: number; wide?: number; log?: boolean; title?: string; /** Lines that are to be found in the picture, drawn as dots: Hz at a time in seconds. */ lines?: readonly ((t: number) => number)[] }
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, a = (-2 * Math.PI) / s; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), d = Math.sin(a * k); for (let i = k; i < n; i += s) { const p = i + h, x = re[p]! * c - im[p]! * d, y = re[p]! * d + im[p]! * c; re[p] = re[i]! - x; im[p] = im[i]! - y; re[i] = re[i]! + x; im[i] = im[i]! + y; } } }
}
/** Dark blue over red to white. */
const colour = (v: number): [number, number, number] => { const s = [[4, 6, 22], [38, 22, 98], [138, 32, 112], [226, 74, 66], [252, 172, 52], [255, 250, 205]], p = Math.max(0, Math.min(0.9999, v)) * 5, k = Math.floor(p), t = p - k; return [0, 1, 2].map((i) => Math.round(s[k]![i]! * (1 - t) + s[k + 1]![i]! * t)) as [number, number, number]; };

export async function picture(file: string, x: Float32Array, rate: number, o: Look = {}): Promise<void> {
  const { top = 6000, window: N = 4096, tall = 420, wide = 1200, log = false, title = '' } = o, hann = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), re = new Float64Array(N), im = new Float64Array(N), all = new Float64Array(wide * tall), low = 30, hz = (y: number): number => (log ? low * (top / low) ** (y / tall) : (y / tall) * top);
  let most = -200; for (let c = 0; c < wide; c++) {
    const a = Math.round((c / wide) * (x.length - 1) - N / 2); for (let i = 0; i < N; i++) { re[i] = (x[a + i] ?? 0) * hann[i]!; im[i] = 0; } fft(re, im);
    for (let y = 0; y < tall; y++) { const k0 = Math.max(1, Math.floor((hz(y) / rate) * N)), k1 = Math.max(k0 + 1, Math.ceil((hz(y + 1) / rate) * N)); let e = 0; for (let k = k0; k < k1 && k < N / 2; k++) e = Math.max(e, re[k]! ** 2 + im[k]! ** 2); const d = 10 * Math.log10(e / (N * N) + 1e-16); all[(tall - 1 - y) * wide + c] = d; most = Math.max(most, d); }
  }
  const px = new Uint8Array(wide * tall * 3); for (let i = 0; i < all.length; i++) px.set(colour((all[i]! - most + 80) / 80), i * 3);
  const seconds = x.length / rate, marks = log ? [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].filter((f) => f < top) : Array.from({ length: 9 }, (_, i) => (i + 1) * (top / 10)), at = (f: number): number => tall - (log ? (Math.log(f / low) / Math.log(top / low)) * tall : (f / top) * tall), step = seconds > 30 ? 5 : seconds > 6 ? 1 : seconds > 2 ? 0.5 : 0.1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide + 60}" height="${tall + 44}"><g font-family="Helvetica" font-size="12" fill="#222">${title ? `<text x="60" y="14">${title.replace(/[<&]/g, ' ')}</text>` : ''}${marks.map((f) => `<text x="54" y="${at(f) + 24}" text-anchor="end">${Math.round(f)}</text><line x1="60" x2="${wide + 60}" y1="${at(f) + 20}" y2="${at(f) + 20}" stroke="#fff" stroke-opacity="0.13"/>`).join('')}${Array.from({ length: Math.floor(seconds / step) + 1 }, (_, i) => `<text x="${60 + ((i * step) / seconds) * wide}" y="${tall + 36}" text-anchor="middle">${+(i * step).toFixed(1)}</text>`).join('')}${(o.lines ?? []).map((f) => Array.from({ length: 60 }, (_, i) => { const t = ((i + 0.5) / 60) * seconds, h = f(t); return h > low && h < top ? `<circle cx="${60 + (t / seconds) * wide}" cy="${at(h) + 20}" r="1.6" fill="#5ff" fill-opacity="0.8"/>` : ''; }).join('')).join('')}</g></svg>`;
  await sharp({ create: { width: wide + 60, height: tall + 44, channels: 3, background: '#fff' } }).composite([{ input: Buffer.from(px), raw: { width: wide, height: tall, channels: 3 }, left: 60, top: 20 }, { input: Buffer.from(svg), left: 0, top: 0 }]).png().toFile(file);
}
export async function read(file: string, rate: number, from = 0, to = 0): Promise<Float32Array> { const p = Bun.spawn(['ffmpeg', '-v', 'error', ...(from ? ['-ss', String(from)] : []), ...(to ? ['-t', String(to - from)] : []), '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-'], { stdout: 'pipe', stderr: 'inherit' }); return new Float32Array(await new Response(p.stdout).arrayBuffer()); }

if (import.meta.main) {
  const a = process.argv.slice(2), opt = (k: string, v: number): number => { const i = a.indexOf(k); return i < 0 ? v : +a.splice(i, 2)[1]!; }, top = opt('--top', 6000), from = opt('--from', 0), to = opt('--to', 0), window = opt('--window', 4096), tall = opt('--tall', 420), wide = opt('--wide', 1200), log = a.includes('--log'), [folder = '.', ...files] = a.filter((q) => !q.startsWith('--')); mkdirSync(folder, { recursive: true });
  for (const f of files) { const x = await read(f, 44100, from, to); await picture(join(folder, `${basename(f).replace(/\.\w+$/, '')}.png`), x, 44100, { top, window, tall, wide, log, title: `${basename(f)}  ${from ? `from ${from} s` : ''}` }); }
}
