/** Draws the page of street art in the browser: see build.ts. */
import { loadFonts } from '../signs/draw.ts';
import type { FontDef } from '../signs/fonts.ts';
import { piece, tag, throwUp, type Look } from './letters.ts';
import { MURALS } from './murals.ts';
import { canvas, parseTtf, rng, type Face, type G, type R } from './paint.ts';
import { VALLEY_BANNERS } from '../valley/banners.ts';
import { BANNERS, path, POSTERS, STICKERS, wayIn } from './paper.ts';

const PAGE = 4096, GUT = 4;
/** w, h: picture in the page; W, H: the field its code draws on. */
interface Cell { id: string; w: number; h: number; W: number; H: number; cut: boolean; draw(g: G, r: R): void }
interface Placed extends Cell { x: number; y: number }

const LOOKS: Look[] = [
  { fill: ['#fff07a', '#ff9a2e', '#ff2e63'], line: '#1a0b2e', key: '#ffffff', block: ['#2f9bff', '#123a9c'], cloud: ['#7be3ff', '#1c78d6'], deco: 'bubbles' }, { fill: ['#c6ff6b', '#2fd67a', '#0b7a6b'], line: '#0d1326', key: '#fff27a', block: ['#ff5fa8', '#7a1470'], cloud: ['#ffb3de', '#e0408f'], deco: 'dots' },
  { fill: ['#e6fbff', '#58c9ff', '#1d4fd8'], line: '#0a1030', key: '#ffffff', block: ['#ff6a3d', '#8f1d1d'], cloud: ['#ffd76a', '#ff9a3c'], deco: 'cracks' }, { fill: ['#ffd9f2', '#ff6fc4', '#8a2be2'], line: '#1a0633', key: '#fffbd0', block: ['#35e0c8', '#0b5a7a'], cloud: ['#2b1a5e', '#5b3bb0'], deco: 'bands' },
  { fill: ['#ffffff', '#c9d2e3', '#6d7896'], line: '#14161f', key: '#ff3d5a', block: ['#ff3d5a', '#6e0f2b'], cloud: ['#1b1d2b', '#3c425e'], deco: 'cracks' }, { fill: ['#ffe46b', '#7ddc4a', '#119c8d'], line: '#10222e', key: '#ffffff', block: ['#7a4bff', '#2a1470'], cloud: ['#ff8f4a', '#ff4f6d'], deco: 'bubbles' },
];
const NAMES = ['KOMET', 'RUSH', 'OZONE', 'DRIFT', 'VELVET', 'MANGO', '416', 'NOVEL', 'ZEPHYR', 'LAKE'], FATS = ['MOKE', 'ZOOT', 'BLIP', 'SNUG', 'PEKO', 'GUSH', 'WEVO', 'TOAD', 'YOLK', 'HUM'];
const TAGS = ['moke', 'Zoot', 'peko', 'snug', 'Wevo', 'blip', 'NOVEL', 'gush', 'Rusk', 'toad', 'komet', 'yolk', 'Dune', 'onze', 'Fable9', 'hum', 'Kite', 'mango', 'SERA', 'vex', 'Orbit', 'loam', 'Tundra', 'plum', 'Echo7', 'wisp', 'Brio', 'neon', 'QUILL', 'fern', 'Gizmo', 'oh hi', 'zephyr', 'lumen', 'Tock', 'skiff'];
const INKS = ['#111115', '#f4f3ee', '#1f3fd1', '#d8232f', '#111115', '#c3c8d0', '#0f8f5a', '#ff4fa0', '#111115', '#7a2bd8', '#f4f3ee', '#ff7a1f'];

function cells(face: Record<string, Face>, valley = false, both = false): Cell[] {
  const o: Cell[] = [], add = (id: string, w: number, h: number, W: number, H: number, cut: boolean, draw: Cell['draw']) => o.push({ id, w: w - 2 * GUT, h: h - 2 * GUT, W, H, cut, draw });
  for (const id in MURALS) if (id !== 'shapes') add(`mural_${id}`, 1024, 512, 1024, 512, false, MURALS[id]!);
  NAMES.forEach((n, i) => add(`piece_${i}`, 768, 320, 1152, 480, true, (g, r) => { const s = (['wild', 'bubble', 'wild', 'wild', 'block', 'bubble', 'block', 'wild', 'wild', 'bubble'] as const)[i]!, f = { wild: ['bungee', 'dela', 'rubikmono'], bubble: ['chango', 'titan', 'chango'], block: ['alfa', 'anton', 'bowlby'] }[s][i % 3]!; piece(g, 1152, 480, r, n, face[f]!, LOOKS[i % LOOKS.length]!, s, 'sedgwick', ['moke one', 'night bus crew', "’26", 'for nana', 'wevo + peko'][i % 5]!); }));
  FATS.forEach((n, i) => add(`throw_${i}`, 384, 256, 576, 384, true, (g, r) => { const c = [['#e9ecf2', '#111115'], ['#ffd23f', '#1a0b2e'], ['#ff7fbf', '#5b0f3d'], ['#7fe0ff', '#0d2a6b'], ['#f4f3ee', '#d8232f'], ['#b6f36b', '#0c4a3a'], ['#c9ced8', '#1f3fd1'], ['#ff8a4d', '#2a0f3d'], ['#f4f3ee', '#111115'], ['#c5a3ff', '#24104f']][i]! as [string, string]; throwUp(g, 576, 384, r, n, face[i % 2 ? 'modak' : 'chango']!, c[0], c[1], { ...(i % 3 === 1 ? { shade: c[1] } : {}), chrome: i === 0 || i === 6 }); }));
  TAGS.forEach((n, i) => add(`tag_${i}`, 256, 160, 512, 320, true, (g, r) => tag(g, 512, 320, r, n, INKS[i % INKS.length]!, i)));
  for (const id in POSTERS) add(`poster_${id}`, 224, 320, 224, 320, ['lostcat', 'movers', 'drums', 'room'].includes(id), (g, r) => POSTERS[id]!(g, 224, 320, r)); const hung = both ? { ...VALLEY_BANNERS, ...BANNERS } : valley ? { ...VALLEY_BANNERS, holiday: BANNERS.holiday! } : BANNERS; for (const id in hung) add(`banner_${id}`, 168, 512, 168, 512, false, (g, r) => hung[id as keyof typeof hung]!(g, 168, 512, r));
  for (const id in STICKERS) add(`sticker_${id}`, 136, 104, 128, 96, true, (g, r) => STICKERS[id]!(g, 128, 96, r)); add('path', 512, 160, 504, 152, false, (g, r) => path(g, 504, 152, r)); add('wayin', 384, 128, 376, 120, false, (g, r) => wayIn(g, 376, 120, r));
  return o;
}
/** Lowest place first. */
function pack(list: Cell[]): Placed[] {
  let sky: [number, number, number][] = [[0, 0, PAGE]]; return [...list].sort((a, b) => b.h - a.h || b.w - a.w).map((c) => {
    const w = c.w + 2 * GUT, h = c.h + 2 * GUT; let best: [number, number] | null = null; for (let i = 0; i < sky.length; i++) { const x = sky[i]![0]; if (x + w > PAGE) continue; let y = 0; for (const s of sky) if (s[0] < x + w && s[0] + s[2] > x) y = Math.max(y, s[1]); if (y + h <= PAGE && (!best || y < best[1])) best = [x, y]; } if (!best) throw new Error(`no room for ${c.id}`);
    const [x, y] = best, next: typeof sky = []; for (const s of sky) { if (s[0] < x) next.push([s[0], s[1], Math.min(s[2], x - s[0])]); const e = s[0] + s[2]; if (e > x + w) { const f = Math.max(s[0], x + w); next.push([f, s[1], e - f]); } } next.push([x, y + h, w]); sky = next.sort((a, b) => a[0] - b[0]); return { ...c, x: x + GUT, y: y + GUT };
  });
}

(async () => {
  const opt = (await (await fetch('/options')).json()) as { fonts: FontDef[]; only?: string; valley?: boolean; both?: boolean }; await loadFonts(opt.fonts, (f) => `/font/${f.file}`); const face: Record<string, Face> = {};
  for (const k of ['bungee', 'dela', 'rubikmono', 'chango', 'titan', 'alfa', 'anton', 'bowlby', 'modak']) { const f = opt.fonts.find((q) => q.key === k)!; try { face[k] = parseTtf(await (await fetch(`/font/${f.file}`)).arrayBuffer()); } catch (e) { throw new Error(`${k}: ${String(e)}`); } }
  const list = pack(cells(face, opt.valley, opt.both)), out = new Uint8ClampedArray(PAGE * PAGE * 4); let n = 0;
  for (const c of list) {
    if (opt.only && !new RegExp(opt.only).test(c.id)) continue; const g = canvas(c.W * 1, c.H * 1), r = rng([...c.id].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7) >>> 0); c.draw(g, r); g.canvas; const q = canvas(c.w, c.h); q.imageSmoothingQuality = 'high'; q.drawImage(g.canvas, 0, 0, c.w, c.h); const d = q.getImageData(0, 0, c.w, c.h).data, { w, h } = c;
    if (c.cut) { // the nearest solid colour goes on under the transparent parts, so that filtering never picks up a dark fringe
      const ok = new Uint8Array(w * h), copy = (i: number, j: number) => { d[i * 4] = d[j * 4]!; d[i * 4 + 1] = d[j * 4 + 1]!; d[i * 4 + 2] = d[j * 4 + 2]!; ok[i] = 1; }; for (let i = 0; i < w * h; i++) if (d[i * 4 + 3]! > 20) ok[i] = 1;
      for (let pass = 0; pass < 2; pass++) { for (let y = 0; y < h; y++) { for (let x = 1; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i - 1]) copy(i, i - 1); } for (let x = w - 2; x >= 0; x--) { const i = y * w + x; if (!ok[i] && ok[i + 1]) copy(i, i + 1); } } for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i - w]) copy(i, i - w); } for (let y = h - 2; y >= 0; y--) for (let x = 0; x < w; x++) { const i = y * w + x; if (!ok[i] && ok[i + w]) copy(i, i + w); } }
    }
    for (let y = -GUT; y < h + GUT; y++) for (let x = -GUT; x < w + GUT; x++) { const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4, k = ((c.y + y) * PAGE + c.x + x) * 4, edge = x < 0 || y < 0 || x >= w || y >= h; out[k] = d[i]!; out[k + 1] = d[i + 1]!; out[k + 2] = d[i + 2]!; out[k + 3] = c.cut ? (edge ? 0 : d[i + 3]!) : 255; } n++;
  }
  await fetch('/page', { method: 'POST', body: out as BufferSource as Uint8Array<ArrayBuffer> }); await fetch('/done', { method: 'POST', body: JSON.stringify(list.map(({ id, x, y, w, h, cut }) => ({ id, x, y, w, h, cut }))) }); console.log(`${n} pictures`);
})().catch((e: Error) => fetch('/failed', { method: 'POST', body: String(e?.stack ?? e) }));
