/**
 * The titles of the trailer, in the look of the city's own interface: the enamel street sign of src/ui/sign.ts, eggshell by day and blue by night, with the place on its crown and a few words where the street stands.
 * Like there, the old words leave upwards while the new ones come. At the end the name, in the letters of the drawn wordmark, and the address.
 * Letters are drawn as outlines out of our own typefaces (Overpass and Jost, OFL), so nothing has to be installed. Every picture is drawn for itself.
 */
import { join } from 'node:path';
import sharp from 'sharp';
import { signPath } from '../../src/ui/sign.ts';
import { WORDMARK } from '../../src/ui/wordmark.ts';
import { Font } from '../landmarks/letters.ts';
import { at, FPS } from './beats.ts';
import { swell } from './moves.ts';

interface Words { at: number; crown: string; name: string }
/** One sign: from when to when it is there, in pictures of the film, and what it says in turn. */
export interface Title { from: number; to: number; night?: boolean; /** Size of text of the sign, px. */ em: number; /** At the right edge, high up: where Backstage has its place on the left. */ aside?: boolean; says: readonly Words[] }
/** They tell the story in a few words: so many kilometres to downtown, all the way down the parkway, until it goes wrong and there is only walking; and then that all of it can be had as one likes. */
export const TITLES: readonly Title[] = [
  { from: at(1, 2), to: at(4) - 6, em: 42, says: [{ at: 0, crown: 'In your browser', name: 'Toronto' }, { at: at(2, 2), crown: 'Don Valley Parkway', name: 'Downtown 8 km' }, { at: at(3) + 12, crown: 'Don Valley Parkway', name: 'Downtown 5 km' }] },
  { from: at(5, 3), to: at(8) - 6, em: 40, says: [{ at: 0, crown: 'Bloor Viaduct', name: 'Downtown 4 km' }, { at: at(7) + 8, crown: 'Riverdale Park', name: 'Downtown 3 km' }] },
  { from: at(8, 4), to: at(10, 2) - 8, em: 40, says: [{ at: 0, crown: 'Gardiner Expressway', name: 'Downtown 1 km' }] },
  { from: at(10, 4) + 12, to: at(12, 3) - 6, em: 40, says: [{ at: 0, crown: 'By the Don', name: 'Walk from here' }, { at: at(11, 3) + 6, crown: 'York & Lake Shore', name: 'Walk from here' }] },
  { from: at(13, 3), to: at(14) - 4, em: 40, says: [{ at: 0, crown: 'York & Lake Shore', name: 'Look up' }] },
  { from: at(14) + 24, to: at(16, 4), em: 40, night: true, says: [{ at: 0, crown: 'Queens Quay', name: 'After dark' }, { at: at(15) + 6, crown: 'Distillery District', name: 'After dark' }, { at: at(16) + 6, crown: 'Yonge Street', name: 'Meet the locals' }] },
  { from: at(17, 2), to: at(18) - 4, em: 40, night: true, aside: true, says: [{ at: 0, crown: 'Backstage', name: 'Run the city' }] },
  { from: at(18) + 10, to: at(21) - 6, em: 40, night: true, says: [{ at: 0, crown: 'Don Valley Parkway', name: 'Any car' }, { at: at(19) + 4, crown: 'Kensington Market', name: 'Any weather' }, { at: at(19, 3) + 2, crown: 'Yonge & Dundas', name: 'Any hour' }, { at: at(19, 4) + 2, crown: 'City Hall', name: 'Any hour' }, { at: at(20) + 6, crown: 'CN Tower', name: 'Any height' }] },
  { from: at(21, 4), to: at(23) - 6, night: true, em: 46, says: [{ at: 0, crown: 'The Danforth', name: 'The Toronto Experience' }] },
];
/** The last one: when the name comes, its second line, the address, and between which pictures it goes to the middle while the city goes dark. */
export const END = { from: at(23, 2), second: at(23, 3), address: at(24), dark: [at(25), at(25, 4)] as const, to: at(27) } as const;
/** What it goes dark to: the blue of the sign by night. */ export const NIGHT = '#0A1E43';
/** Where a sign stands: from the edges, px, and how large its picture is. */
export const BOX = { x: 40, y: 760, w: 1720, h: 300 } as const; /** The same for a sign aside. */ export const HIGH = { x: 160, y: 10 } as const; const EDGE = 40;

const FONTS = join(import.meta.dir, '../../public/fonts'), face = async (file: string, wght: number): Promise<Font> => new Font(await Bun.file(join(FONTS, file)).arrayBuffer(), { wght });
const sign = await face('Overpass[wght].ttf', 700), plain = await face('Overpass[wght].ttf', 600), brand = await face('Jost[wght].ttf', 600), r = (v: number): string => String(Math.round(v * 100) / 100);
/** A line of text as one outline, its ink beginning at 0 and its letters standing on 0. `px`: size of the type, `track`: more room between the letters, px. */
function line(font: Font, text: string, px: number, track = 0): { d: string; w: number; cap: number } {
  const upem = font.d.getUint16(font.at('head') + 18), k = px / upem, d: string[] = []; let x = 0, lo = Infinity, hi = -Infinity;
  [...text].forEach((ch, i, all) => {
    const { pts, ends, adv } = font.outline(ch); let s = 0; for (const e of ends) {
      const c = pts.slice(s, e + 1).flatMap((p, j, l) => { const q = l[(j + 1) % l.length]!; return p.on || q.on ? [p] : [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, on: true }]; }); s = e + 1; const f = c.findIndex((p) => p.on); if (f < 0) continue; const l = [...c.slice(f), ...c.slice(0, f)], X = (p: { x: number }): string => r(x + p.x * k), Y = (p: { y: number }): string => r(-p.y * k);
      for (const p of l) { lo = Math.min(lo, x + p.x * k); hi = Math.max(hi, x + p.x * k); } d.push(`M${X(l[0]!)} ${Y(l[0]!)}`); for (let j = 1; j <= l.length; j++) { const p = l[j % l.length]!; if (p.on) d.push(j < l.length ? `L${X(p)} ${Y(p)}` : 'Z'); else { const q = l[(j + 1) % l.length]!; d.push(`Q${X(p)} ${Y(p)} ${X(q)} ${Y(q)}`); if (++j >= l.length) d.push('Z'); } }
    }
    x += adv * k + track + (all[i + 1] ? font.kern(ch, all[i + 1]!) * k : 0);
  });
  return { d: `<g transform="translate(${r(-lo)} 0)"><path d="${d.join('')}"/></g>`, w: hi - lo, cap: font.cap * k };
}

/** The proportions of src/ui/sign.ts, in em. */ const NAME = 2.05, HEAD = 0.84, H_NAME = 3.2, H_CROWN = 1.02, SIDE = 1.45, ROUND = 0.5;
const DAY = { plate: '#F4F0E4', ink: '#16191C', crown: '#1A4C9C', on: '#FFFFFF', rim: '#16191C' }, DARK = { plate: '#0F2A58', ink: '#F4F1E8', crown: '#F4F0E4', on: '#0F2A58', rim: '#F4F0E4' };
/** The way things settle in the interface: quick at first, then softly. */ const settle = (t: number): number => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;

/** Picture n of the film for a sign, or null where there is none. */
export function sheet(t: Title, n: number): string | null {
  if (n < t.from || n >= t.to) return null; const e = t.em, C = t.night ? DARK : DAY, sets = t.says.map((w) => ({ from: w.at || t.from, name: line(sign, w.name.toUpperCase(), NAME * e, NAME * e * 0.02), head: line(sign, w.crown.toUpperCase(), HEAD * e, HEAD * e * 0.07) })), k = Math.max(0, sets.findLastIndex((s) => n >= s.from)), now = sets[k]!, was = sets[k - 1];
  const size = (s: typeof now): [number, number] => [Math.max(s.name.w + 2 * SIDE * e, s.head.w + 2 * (H_CROWN * 1.25 + ROUND + 0.35) * e, 9 * e), s.head.w + e * 0.7], [w1, c1] = size(now), [w0, c0] = was ? size(was) : [w1, c1], u = was ? 1 - (1 - Math.min(1, (n - now.from) / 27)) ** 3 : 1, w = w0 + (w1 - w0) * u, cw = c0 + (c1 - c0) * u;
  const ch = H_CROWN * e, body = H_NAME * e, h = ch + body, d = signPath(w, h, ROUND * e, cw, ch, 0, 0), cx = w / 2, come = settle((n - t.from) / 26), go = 1 - swell(t.to - 9, t.to, n), y0 = BOX.h - EDGE - ch - h + (1 - come) * e * 1.1;
  const crown = (s: typeof now, q: number, up: number): string => (q <= 0 ? '' : `<g opacity="${r(q)}" fill="${C.on}" transform="translate(${r(cx - s.head.w / 2)} ${r(ch + s.head.cap / 2 - 0.5 + up * s.head.cap * 0.7)})">${s.head.d}</g>`), name = (s: typeof now, q: number, up: number): string => (q <= 0 ? '' : `<g opacity="${r(q)}" fill="${C.ink}" transform="translate(${r(cx - s.name.w / 2)} ${r(2 * ch + body / 2 - 1 + s.name.cap / 2 + up * s.name.cap * 0.5)})">${s.name.d}</g>`);
  /** What says the same as before stays where it is. */ const a = (n - now.from) / FPS, off = Math.min(1, a / 0.18), on = settle((a - 0.11) / 0.3), text = [[crown, was?.head.d === now.head.d], [name, was?.name.d === now.name.d]].map(([f, same]) => { const g = f as typeof crown; return !was || same ? g(now, 1, 0) : g(was, 1 - off, -off) + g(now, on, 1 - on); }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX.w}" height="${BOX.h}"><defs><clipPath id="c"><path d="${d}"/></clipPath><filter id="s" x="-20%" y="-40%" width="140%" height="190%"><feGaussianBlur stdDeviation="${r(e * 0.34)}"/></filter></defs><g opacity="${r(Math.min(1, (n - t.from + 1) / 12) * go)}" transform="translate(${r(t.aside ? BOX.w - EDGE - w : EDGE)} ${r(y0)})"><path d="${d}" transform="translate(0 ${r(e * 0.16)})" fill="#000" fill-opacity=".38" filter="url(#s)"/><path d="${d}" fill="${C.plate}"/><rect clip-path="url(#c)" width="${r(w)}" height="${r(2 * ch)}" fill="${C.crown}"/><path d="${d}" fill="none" stroke="${C.rim}" stroke-width="${r(e * 0.1)}" stroke-linejoin="round"/>${text}</g></svg>`;
}

/** The end: name, second line, address, over the whole picture. */
export function ending(n: number, W = 1920, H = 1080): string | null {
  if (n < END.from || n >= END.to) return null; const wide = 720, k = wide / 696, mark = /<path[^>]*>/.exec(WORDMARK)![0].replace(/\/?>$/, '/>'), low = ((): { d: string; w: number; cap: number } => { let l = line(brand, 'SIMULATOR', 62), t = 0; for (let i = 0; i < 4; i++) { t += (wide - l.w) / 8; l = line(brand, 'SIMULATOR', 62, t); } return l; })(), url = line(plain, 'toronto.formandelement.com', 37, 0.6);
  const a = settle((n - END.from) / 50), b = settle((n - END.second) / 50), c = settle((n - END.address) / 50), over = swell(END.dark[0], END.dark[1], n), cx = W * (0.665 + (0.5 - 0.665) * over), y = H * (0.2 + (0.4 - 0.2) * over);
  const part = (q: number, y: number, inner: string): string => (q <= 0 ? '' : `<g opacity="${r(q)}" transform="translate(${r(cx - wide / 2)} ${r(y + (1 - q) * 18)})">${inner}</g>`), all = part(a, y, `<g transform="scale(${r(k * 1000) + 'e-3'})">${mark}</g>`) + part(b, y + 100 * k + 82, low.d) + part(c, y + 100 * k + 164, `<g transform="translate(${r((wide - url.w) / 2)} 0)">${url.d}</g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="s" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="16"/></filter></defs>${over > 0 ? `<rect width="${W}" height="${H}" fill="${NIGHT}" fill-opacity="${r(over)}"/>` : ''}<g fill="${NIGHT}" fill-opacity="${r(0.55 * (1 - over))}" filter="url(#s)">${all}</g><g fill="#F4F1E8">${all}</g></svg>`;
}

/** What stands in for a shot that has not been taken yet; `u` from 0 to 1 gives each its own colour. */
export function card(name: string, what: string, u: number, W = 1920, H = 1080): string {
  const a = line(sign, name.toUpperCase(), 150, 6), words = what.replace(/[^\x20-\x7e]/g, '').split(' '), rows: string[] = ['']; for (const w of words) if (`${rows.at(-1)} ${w}`.length > 62) rows.push(w); else rows[rows.length - 1] = `${rows.at(-1)} ${w}`.trim(); const h = Math.round(u * 330);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="hsl(${h} 34% 34%)"/><rect y="${H * 0.62}" width="${W}" height="${H * 0.38}" fill="hsl(${h} 30% 24%)"/><g fill="#F4F1E8"><g transform="translate(${r((W - a.w) / 2)} 470)">${a.d}</g>${rows.map((t, i) => { const l = line(plain, t, 40); return `<g transform="translate(${r((W - l.w) / 2)} ${560 + 58 * i})">${l.d}</g>`; }).join('')}</g></svg>`;
}

/** Pixels with their transparency, row by row. */
export const paint = async (svg: string): Promise<Buffer> => sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
