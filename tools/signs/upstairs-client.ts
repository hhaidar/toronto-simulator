/** Browser half of upstairs.ts: paints the signs of Chinatown onto one sheet and sends its pixels back. */
import { rng } from '../../src/core/geo.ts';
import { acrylic, age, alpha, at, canvas, covers, fit, loadFonts, luma, put, resize, rr, tone, type Face, type G, type Rand, type Run } from './draw.ts';
import type { FontDef } from './fonts.ts';
import { PALS, type Up } from './upstairs-list.ts';

export interface Job { s: Up & { zh: string }; x: number; y: number; w: number; h: number; ppm: number; seed: number }
const HAN: Face[] = [{ f: 'tcsans', w: 900 }, { f: 'tcserif', w: 900 }, { f: 'tckai', w: 700 }, { f: 'tcsans', w: 700 }], LATIN: Face[] = [{ f: 'archivo', w: 800, st: 'condensed', up: true, ls: 0.02 }, { f: 'oswald', w: 700, up: true, ls: 0.03 }, { f: 'mont', w: 800, up: true, ls: 0.02 }, { f: 'archivo', w: 800 }];
const some = (l: Face[], t: string, r: Rand): Face => { const ok = l.filter((f) => covers(f.f, f.up ? t.toUpperCase() : t)); return ok.length ? ok[Math.floor(r() * ok.length)]! : { f: 'tcsans', w: 900 }; };
const line = (g: G, t: string, f: Face, cx: number, cy: number, w: number, h: number, c: string): Run => { const k = at(fit(t, f, w, h, 0.72), cx, cy); put(g, k, { fill: c }); return k; };

function paint(g: G, j: Job): void {
  const { s, w: W, h: H, ppm: m } = j, r = rng(j.seed), p = PALS[s.pal], zh = s.zh, en = s.en ?? '';
  if (s.form === 'L') { const f = some(HAN.slice(0, 2), zh, r); line(g, zh, f, W / 2, H * 0.36, W * 0.96, H * 0.56, p.fg); line(g, en, LATIN[0]!, W / 2, H * 0.84, W * 0.94, H * 0.2, p.fg); return; }
  acrylic(g, W, H, p.bg, m, r, 0.35); const rim = 0.05 * m, two = r() < 0.4; g.strokeStyle = p.ac; g.lineWidth = 0.018 * m; if (r() < 0.65) { rr(g, rim, rim, W - 2 * rim, H - 2 * rim, 0.03 * m); g.stroke(); }
  if (s.form === 'V') {
    const word = [...zh.replace(/\s/g, '')], f = some(HAN, zh, r), foot = en ? 0.42 * m : 0.1 * m, top = 0.13 * m, ch = (H - top - foot) / word.length, ks = word.map((c) => fit(c, f, W * 0.78, ch * 0.88, 0.95)), size = Math.min(...ks.map((k) => k.size));
    ks.forEach((k, i) => put(g, at(resize({ ...k, w: k.w / k.sx, l: k.l / k.sx, sx: 1 }, size), W / 2, top + (i + 0.5) * ch), { fill: p.fg, ...(two ? { lines: [{ c: luma(p.bg) > 0.4 ? '#ffffff' : tone(p.bg, -0.45), w: 0.035 }] } : {}) }));
    if (en) { g.fillStyle = p.ac; g.fillRect(rim * 1.8, H - foot, W - rim * 3.6, 0.012 * m); line(g, en, some(LATIN, en, r), W / 2, H - foot * 0.52, W - 3.4 * rim, foot * 0.4, luma(p.bg) > 0.4 ? p.ac : p.ac); }
  } else if (zh) {
    const f = some(HAN, zh, r), side = W / H > 6; if (side) { line(g, zh, f, W * 0.27, H / 2, W * 0.44, H * 0.6, p.fg); line(g, en, some(LATIN, en, r), W * 0.74, H / 2, W * 0.42, H * 0.3, p.ac); }
    else { const k = fit(zh, f, W * 0.88, H * (s.sub ? 0.46 : 0.5), 0.9), n = [...zh].length, step = Math.min((W * 0.88) / n, k.size * 1.75), y = H * (s.sub ? 0.36 : 0.38); [...zh].forEach((c, i) => { const q = fit(c, f, 1e6, 10, 1); put(g, at(resize(q, k.size), W / 2 + (i - (n - 1) / 2) * step, y), { fill: p.fg }); }); line(g, en, some(LATIN, en, r), W / 2, H * (s.sub ? 0.735 : 0.79), W * 0.88, H * (s.sub ? 0.15 : 0.18), p.ac === p.bg ? p.fg : p.ac); if (s.sub) line(g, s.sub, { f: 'archivo', w: 600 }, W / 2, H * 0.905, W * 0.7, H * 0.085, p.fg); }
  } else {
    const f = some(LATIN, en, r), words = en.split(' '), long = W / H < 3 && words.length > 1; if (long) { let best = 1, d = 1e9; for (let i = 1; i < words.length; i++) { const q = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (q < d) { d = q; best = i; } } const u = H * (s.sub ? 0.84 : 1); line(g, words.slice(0, best).join(' '), f, W / 2, u * 0.3, W * 0.84, u * 0.25, p.fg); line(g, words.slice(best).join(' '), f, W / 2, u * 0.7, W * 0.84, u * 0.25, two ? p.ac : p.fg); if (s.sub) line(g, s.sub, { f: 'archivo', w: 600 }, W / 2, H * 0.89, W * 0.7, H * 0.09, p.ac); }
    else line(g, en, f, W / 2, H * (s.sub ? 0.42 : 0.5), W * 0.88, H * (s.sub ? 0.4 : 0.44), p.fg), s.sub && line(g, s.sub, { f: 'archivo', w: 600 }, W / 2, H * 0.8, W * 0.7, H * 0.12, p.ac);
  }
  age(g, W, H, m, 0.25, r); if (luma(p.bg) > 0.4) { g.fillStyle = alpha('#6b5a3a', 0.05); g.fillRect(0, 0, W, H); }
}
(async () => {
  const o = (await (await fetch('/options')).json()) as { jobs: Job[]; fonts: FontDef[]; W: number; H: number }; await loadFonts(o.fonts, (f) => `/font/${f.file}`);
  const missing = o.jobs.filter((j) => j.s.zh && !HAN.some((f) => covers(f.f, j.s.zh))).map((j) => j.s.zh); if (missing.length) throw new Error(`no font has: ${missing.join(' ')}`);
  const g = canvas(o.W, o.H); for (const j of o.jobs) { if (j.s.form !== 'L') { g.fillStyle = PALS[j.s.pal].bg; g.fillRect(j.x - 4, j.y - 4, j.w + 8, j.h + 8); } g.save(); g.beginPath(); g.rect(j.x, j.y, j.w, j.h); g.clip(); g.translate(j.x, j.y); paint(g, j); g.restore(); }
  await fetch('/sheet', { method: 'POST', body: g.getImageData(0, 0, o.W, o.H).data as BufferSource as Uint8Array<ArrayBuffer> });
})().catch((e) => fetch('/failed', { method: 'POST', body: String(e?.stack ?? e) }));
