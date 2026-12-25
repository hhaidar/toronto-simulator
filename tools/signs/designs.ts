/**
 * The sign painter's pattern book. Each design turns one shop into sprites (atlas artwork) plus the hardware they hang on.
 *
 * There are thousands of shops, so a sign is built like a real one: a blank board that comes in a few proportions and is
 * shared by every shop using that pattern, with the shop's own lettering mounted on top.
 */
import type { Body, Face as FaceMat } from '../../src/world/signs.ts';
import { BODY } from '../../src/world/signs.ts';
import type { Parts, Sub } from './names.ts';
import { CJK, PLAINLY, TAG, titleCase, ZH_TRADE } from './names.ts';
import {
  acrylic, age, alpha, arcFit, arcText, at, border, brushed, bulbs, clamp, covers, diamond, fit, flourish, goldFill, icon, lockup, luma, mix, moveLock, neonPath, neonText, noise, panel, pick, put, range,
  resize, rr, screws, setCase, slate, star, tone, trackTo, vgrad, wood, type BorderKind, type Face, type Fx, type G, type Lock, type Rand, type Run,
} from './draw.ts';

export type { Body, FaceMat };
export { moveLock as moved } from './draw.ts';
export interface Sprite { w: number; h: number; ppm: number; /** alpha cut-out */ cut: boolean; /** colour under transparent pixels */ matte: string; paint(g: G, W: number, H: number, r: Rand): void; seed: number; key?: string }
export type Item =
  | { t: 'box'; s: Sprite; u: number; y: number; w: number; h: number; z: number; d: number; face: FaceMat; body: Body; /** 0 flat board, 1 aluminium retainer, 2 timber moulding */ frame: 0 | 1 | 2 }
  | { t: 'cut'; s: Sprite; u: number; y: number; w: number; h: number; z: number; d: number; /** slices behind the face */ n: number; face: FaceMat; ret?: 'dark' | 'light' | 'metal' }
  | { t: 'slab'; u: number; y: number; w: number; h: number; z: number; d: number; body: Body; prof?: 'cornice' }
  | { t: 'blade'; s: Sprite; u: number; y: number; w: number; h: number; d: number; shape: 'rect' | 'round'; face: FaceMat; body: Body; hang: 'arm' | 'scroll' | 'flange' | 'mast'; gap: number }
  | { t: 'awning'; u: number; w: number; y: number; drop: number; proj: number; val: number; fabric: string; form: 'slope' | 'dome' | 'retract'; edge: 'straight' | 'scallop' | 'wave' | 'band'; s?: Sprite; on?: 'valance' | 'slope'; lit?: boolean }
  | { t: 'canopy'; u: number; w: number; y: number; proj: number; h: number; body: Body; rods?: boolean; s?: Sprite; face?: FaceMat }
  | { t: 'marquee'; u: number; w: number; y: number; proj: number; h: number; s: Sprite; side: Sprite; body: Body }
  | { t: 'lamps'; u: number[]; y: number; reach: number; kind: 'goose' | 'bar'; body: Body }
  | { t: 'vinyl'; s?: Sprite; ref?: string; u: number; y: number; w: number; h: number; face: FaceMat };

export interface Shop {
  i: number; name: string; parts: Parts; sub: Sub; kind: string; chain: boolean; real: boolean;
  /** width along the wall, bottom and top of the sign band */ W: number; y0: number; y1: number;
  heritage: number; district: string; street: string; /** house number, empty when nobody knows it */ number: string; /** what the business list says it is (src/shared/shops.ts) */ type: string; H: number; seed: number;
  /** 4 = next to a famous corner, 3 = main shopping streets … 0 = back lanes */ rank: number;
}
export interface Made { id: string; items: Item[]; font: string; tint: string }
/** A sign that is known (brands.ts): what the pattern book would otherwise draw by lot. */
export interface Given { id: string; pal: Pal; mf: Face; sf: Face; sub?: string; edge?: BorderKind; fill?: Fx['fill'] }

// ---- type pairings -----------------------------------------------------------------------------------------------------
export type Mood = 'heritage' | 'elegant' | 'modern' | 'fun' | 'bold' | 'cheap' | 'hand' | 'chalk' | 'deco' | 'pub' | 'minimal' | 'neutral' | 'script';
interface Pair { m: Mood[]; mf: Face; sf: Face }
const S = {
  jost: { f: 'jost', w: 500, up: true, ls: 0.2 }, mont: { f: 'mont', w: 600, up: true, ls: 0.16 }, osw: { f: 'oswald', w: 500, up: true, ls: 0.14 }, arch: { f: 'archivo', w: 600, up: true, ls: 0.1 }, archN: { f: 'archivo', w: 700, st: 'condensed', up: true, ls: 0.08 },
  bebas: { f: 'bebas', up: true, ls: 0.12 }, grot: { f: 'grotesk', w: 500, ls: 0.03 }, cinz: { f: 'cinzel', w: 600, up: true, ls: 0.12 }, cas: { f: 'caslon', up: true, ls: 0.16 }, play: { f: 'playball', script: true }, frn: { f: 'fredoka', w: 600, up: true, ls: 0.08 },
} satisfies Record<string, Face>;
export const PAIRS: Pair[] = [
  { m: ['heritage', 'pub', 'elegant'], mf: { f: 'playfair', w: 900 }, sf: S.mont }, { m: ['heritage', 'elegant'], mf: { f: 'playfair', w: 800, up: true, ls: 0.03 }, sf: S.jost },
  { m: ['heritage', 'pub', 'bold'], mf: { f: 'alfa', up: true, ls: 0.02 }, sf: S.osw }, { m: ['heritage', 'fun'], mf: { f: 'alfa' }, sf: S.jost }, { m: ['heritage', 'elegant'], mf: { f: 'abril' }, sf: S.jost },
  { m: ['script', 'heritage', 'fun'], mf: { f: 'oleo', w: 700, script: true }, sf: S.osw }, { m: ['script', 'fun', 'heritage'], mf: { f: 'lobster', script: true }, sf: S.bebas }, { m: ['heritage', 'pub'], mf: { f: 'rye', up: true, ls: 0.02 }, sf: S.osw },
  { m: ['elegant', 'pub', 'minimal'], mf: { f: 'cinzel', w: 700, up: true, ls: 0.05 }, sf: S.cinz }, { m: ['elegant', 'heritage', 'minimal'], mf: { f: 'caslon' }, sf: S.cas }, { m: ['heritage', 'bold', 'pub', 'cheap'], mf: { f: 'bebas', up: true, ls: 0.05 }, sf: S.play },
  { m: ['script', 'heritage', 'fun'], mf: { f: 'grandhotel', script: true }, sf: S.jost }, { m: ['elegant', 'heritage', 'modern'], mf: { f: 'dmserif' }, sf: S.grot }, { m: ['deco', 'fun', 'modern'], mf: { f: 'righteous' }, sf: S.jost },
  { m: ['bold', 'cheap', 'pub', 'modern'], mf: { f: 'anton', up: true, ls: 0.02 }, sf: S.arch }, { m: ['pub', 'heritage'], mf: { f: 'gotisch', w: 700 }, sf: S.cinz }, { m: ['script', 'fun'], mf: { f: 'pacifico', script: true }, sf: S.mont },
  { m: ['deco'], mf: { f: 'limelight', up: true, ls: 0.03 }, sf: { f: 'jost', w: 500, up: true, ls: 0.26 } }, { m: ['deco', 'minimal'], mf: { f: 'poiret', w: 400, up: true, ls: 0.08 }, sf: S.jost }, { m: ['modern', 'minimal', 'neutral'], mf: { f: 'jost', w: 600, up: true, ls: 0.12 }, sf: { f: 'jost', w: 400, up: true, ls: 0.24 } },
  { m: ['modern', 'bold', 'neutral'], mf: { f: 'archivo', w: 800, st: 'expanded', up: true, ls: 0.01 }, sf: S.arch }, { m: ['script', 'hand', 'fun'], mf: { f: 'kaushan', script: true }, sf: S.osw }, { m: ['script', 'elegant'], mf: { f: 'playball', script: true }, sf: S.cinz },
  { m: ['modern', 'minimal'], mf: { f: 'unbounded', w: 600 }, sf: S.grot }, { m: ['modern', 'minimal', 'neutral'], mf: { f: 'grotesk', w: 700, ls: -0.01 }, sf: S.grot }, { m: ['fun', 'cheap', 'modern'], mf: { f: 'fredoka', w: 600 }, sf: S.frn }, { m: ['bold', 'fun'], mf: { f: 'bungee', up: true }, sf: S.arch },
  { m: ['modern', 'neutral', 'cheap'], mf: { f: 'mont', w: 800, up: true, ls: 0.02 }, sf: S.mont }, { m: ['cheap', 'bold', 'neutral'], mf: { f: 'oswald', w: 700, up: true, ls: 0.03 }, sf: S.osw }, { m: ['fun', 'modern', 'bold'], mf: { f: 'tiltwarp' }, sf: S.jost },
  { m: ['script', 'hand', 'pub'], mf: { f: 'dafoe', script: true }, sf: S.bebas }, { m: ['cheap', 'bold', 'neutral'], mf: { f: 'archivo', w: 900, st: 'extra-condensed', up: true, ls: 0.015 }, sf: S.archN }, { m: ['cheap', 'modern', 'neutral'], mf: { f: 'archivo', w: 800, up: true }, sf: S.arch },
  { m: ['chalk', 'hand'], mf: { f: 'fredericka' }, sf: { f: 'amatic', w: 700, up: true, ls: 0.08 } }, { m: ['chalk'], mf: { f: 'cabinsketch', w: 700, up: true, ls: 0.02 }, sf: { f: 'amatic', w: 700, up: true, ls: 0.08 } }, { m: ['chalk', 'hand'], mf: { f: 'caveat', w: 700 }, sf: { f: 'amatic', w: 700, up: true, ls: 0.1 } },
  { m: ['chalk'], mf: { f: 'amatic', w: 700, up: true, ls: 0.05 }, sf: { f: 'caveat', w: 700, ls: 0.02 } }, { m: ['bold', 'modern'], mf: { f: 'dela' }, sf: S.arch }, { m: ['minimal', 'elegant', 'neutral'], mf: { f: 'mont', w: 500, up: true, ls: 0.2 }, sf: S.mont }, { m: ['neutral', 'minimal'], mf: { f: 'archivo', w: 600 }, sf: S.arch },
];
/** How often a family stands over a door, as on the real streets: plain letters first, handwriting and fairground type seldom. */
const COMMON: Record<string, number> = { archivo: 2.6, mont: 3, oswald: 4, bebas: 3, jost: 3, grotesk: 2.6, anton: 1.7, playfair: 1.4, dmserif: 1.4, caslon: 1.4, cinzel: 1.1, abril: 0.7, oleo: 0.9, lobster: 0.5, pacifico: 0.6, kaushan: 0.5, dafoe: 0.35, grandhotel: 0.4, playball: 0.5, fredoka: 1.2, tiltwarp: 0.4, unbounded: 0.7, righteous: 0.4, alfa: 0.6, bungee: 0.15, rye: 0.12, gotisch: 0.1, limelight: 0.2, poiret: 0.3, dela: 0.25 };
/** How often each family was used, so none of them takes over a street. */
const used = new Map<string, number>();
/** Faces that would look like a joke over some doors: no blackletter on an insurance office. */
const SOBER = /^(office|bank|gallery|pharmacy|gym|hotel|electronics|jewelry)$/, LOUD = /^(gotisch|rye|bungee|lobster|pacifico|fredoka|kaushan|tiltwarp|alfa|righteous)$/, WEST = /^(gotisch|rye)$/;
let trade = 'other', craft: Sub = 'shop';
export const setTrade = (kind: string, sub: Sub): void => { trade = kind; craft = sub; };
const suits = (f: string): boolean => {
  if (WEST.test(f)) return f === 'rye' ? /^(bar|restaurant|fastfood|fashion|home)$/.test(trade) || craft === 'barber' : trade === 'bar' || craft === 'barber' || craft === 'tattoo';
  return !(LOUD.test(f) && SOBER.test(trade) && !(trade === 'electronics' && f !== 'lobster' && f !== 'pacifico'));
};
export const noteFont = (f: string) => used.set(f, (used.get(f) ?? 0) + 1);
export function pair(moods: Mood[], text: string, r: Rand): Pair {
  const shout = text === text.toUpperCase() && text.length > 4, n = 1 + [...used.values()].reduce((a, b) => a + b, 0);
  const ok = PAIRS.filter((p) => p.m.some((m) => moods.includes(m)) && suits(p.mf.f) && covers(p.mf.f, setCase(text, p.mf)) && !(p.mf.script && shout && /[&.\d]/.test(text)) && !(p.mf.f === 'poiret' && text.length > 12) && !(p.mf.f === 'gotisch' && shout));
  if (!ok.length) return { m: ['neutral'], mf: { f: 'archivo', w: 700 }, sf: S.arch };
  const wt = ok.map((p) => { const c = COMMON[p.mf.f] ?? 1; return ((moods.includes(p.m[0]!) ? 1.6 : 1) * c) / (1 + (40 * (used.get(p.mf.f) ?? 0)) / n / c); });
  let q = r() * wt.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ok.length; i++) if ((q -= wt[i]!) <= 0) return ok[i]!;
  return ok[ok.length - 1]!;
}

// ---- palettes ------------------------------------------------------------------------------------------------------------
export interface Pal { bg: string; fg: string; ac: string; body: Body }
const P = (s: string): Pal[] => s.trim().split(/\s*\n\s*/).map((l) => { const [bg, fg, ac, body] = l.split(' ') as [string, string, string, Body]; return { bg, fg, ac, body }; });
export const BOARD = P(`#1c3a2c #f0e4c4 #c9a24b forest
#571a1d #f3e6cb #d0a850 oxblood
#17263f #f2ead6 #c8a45a navy
#16161a #f1e7d0 #b5402f black
#d49a24 #2a1a10 #8a2a1c yellow
#1a5558 #f4ead2 #e7b04c teal
#eee4cb #1d3f31 #a5392b cream
#ebdfc4 #5a1f22 #2c3d3a cream
#a4bfca #1b2d4a #f4efe2 sage
#b24a27 #f7ecd2 #2a1712 orange
#43203c #f2d9d2 #d7a74f plum
#3b4a55 #f4f0e6 #e2a33a charcoal
#8b9c84 #1f2f26 #f3ecd8 sage
#e2aeb0 #5a1a30 #fbf3e6 pink
#26323a #e9c77b #e9e2d0 charcoal
#f3ede0 #23282c #c0392b white
#7a1f28 #f8e8c6 #e8b84a red
#0f4a63 #f6efd9 #f0b63c blue
#e8c65a #1f3550 #b13a2a yellow
#4b5a3a #f3ead0 #d9a441 forest
#6b3a22 #f4e3c0 #e0b25a walnut
#cfd8d2 #2b4a46 #c1552e white
#212121 #f5c542 #f5efe0 black
#e4d3b4 #7a2d1e #3b5c4c cream`);
const LIGHT = P(`#fbfaf4 #c9202b #1d3c8c alu
#fbfaf4 #1b3f94 #d8232a alu
#fbfaf4 #137a3e #e6a817 alu
#fcfbf6 #1c1c1e #e0531f black
#ffd21f #c21b22 #1a1a1a alu
#ffcf26 #17171a #c8202a black
#c91f28 #ffffff #ffd34d red
#c91f28 #ffd84a #ffffff alu
#1a4fa3 #ffffff #ffd23c blue
#17427f #ffe26a #ffffff navy
#157a43 #ffffff #ffd84a green
#f07d1a #ffffff #5a1e08 orange
#17171a #ffffff #ff4b38 black
#17171a #ffd23c #ffffff black
#6a2a82 #ffffff #ffcf3f plum
#0f8f93 #ffffff #ffe27a teal
#e8447a #ffffff #ffe6a8 pink
#fff4d2 #8a1f1f #2d6a3e cream
#fbfaf4 #6b2d8f #ef8a1d alu
#eaf4f7 #0f6f8c #e2562c alu`);
const PLAIN = P('#f7f6f0 #232427 #55585c alu\n#26282c #f7f6f0 #b9bcc0 black\n#e9e6dc #2b2d31 #77736a alu\n#3a4046 #f7f6f0 #c9c4b6 charcoal');
const ZHP = P(`#c4161c #ffd75a #ffffff red
#b8141a #f8e7b0 #f6c945 red
#ffd32e #c4161c #14653a yellow
#fbf7ea #c4161c #14653a alu
#0f6a3c #ffffff #ffd75a green
#f6c22a #1b1b1b #c4161c alu
#14377d #ffffff #ffd75a blue
#17171a #f3c84f #d9302b black
#fdf3d6 #a81419 #1b1b1b cream
#d9471f #fff3d0 #ffe26a orange`);
const CHANNEL = ['#f6f3ea', '#fff0d0', '#d9252d', '#ee7420', '#f6c11f', '#1f9e50', '#159c9c', '#2272d8', '#e94e8a', '#7f41bd'];
/** How often each of these is seen, in their order: most of what hangs over the doors of Toronto is black, white, red or dark. */
const OFTEN = {
  board: [8, 5, 8, 14, 2, 3, 5, 4, 1, 1.5, 1, 5, 2, 0.7, 6, 8, 4, 3, 1.5, 2, 4, 2, 6, 2], light: [12, 10, 6, 9, 5, 5, 8, 4, 6, 2, 5, 2.5, 14, 6, 1.5, 1.5, 1, 3, 2, 2], zh: [10, 8, 9, 9, 3, 5, 2, 7, 4, 2], channel: [58, 10, 14, 3, 4, 4, 1.5, 5, 1, 1],
  cloth: [8, 6, 7, 13, 2, 6, 4, 1.5, 1, 3, 1, 5, 1.5, 1.5, 1, 1.5, 0.5, 0.3, 0.3, 0.6, 0.5],
};
/** A place in a list, drawn by weight. */
const weighed = (r: Rand, w: readonly number[]): number => { let q = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((q -= w[i]!) <= 0) return i; return w.length - 1; };
const among = <T,>(r: Rand, l: readonly (readonly [T, number])[]): T => l[weighed(r, l.map((q) => q[1]))]![0];
const NEON = ['#ff3a4f', '#ffd8a6', '#35d6ff', '#5478ff', '#49ff92', '#ffcf3a', '#c763ff', '#ff7a2c', '#ff5fa8'];
export const bodyHex = (b: Body): string => BODY[b][0];

// ---- helpers ----------------------------------------------------------------------------------------------------------------
/** Nominal pixels per metre for lettering; the packer applies the final scale. */
const M = 100;
let serial = 1;
export const spr = (w: number, h: number, ppm: number, cut: boolean, matte: string, paint: Sprite['paint'], key?: string): Sprite => ({ w, h, ppm, cut, matte, paint, seed: serial++ * 7919, ...(key ? { key } : {}) });
const idx = <T>(r: Rand, a: readonly T[]) => Math.min(a.length - 1, Math.floor(r() * a.length));
export interface Panel { u: number; y: number; w: number; h: number; /** plane the lettering sits on */ z: number }

const ASPECTS = [2.3, 3.2, 4.4, 6.1, 8.6], NOM_H = 0.85, BLANK = 70;
/** Shared board artwork in the proportion closest to w × h. Painters get nominal pixels at 0.85 m height. */
export function blank(id: string, w: number, h: number, matte: string, paint: (g: G, W: number, H: number, m: number, q: Rand) => void, cut = false): Sprite {
  const a = Math.log(w / h); let k = 0; ASPECTS.forEach((v, i) => { if (Math.abs(Math.log(v) - a) < Math.abs(Math.log(ASPECTS[k]!) - a)) k = i; });
  return spr(ASPECTS[k]! * NOM_H, NOM_H, BLANK, cut, matte, (g, W, H, q) => paint(g, W, H, BLANK, q), `${id}|${k}`);
}
/** Lettering cut to its ink box (nominal px from the panel's top-left corner) and mounted just in front of the panel. */
export function ink(p: Panel, box: readonly number[], pad: number, matte: string, face: FaceMat, draw: (g: G, q: Rand) => void, o: { key?: string; ppm?: number; d?: number; n?: number; ret?: 'dark' | 'light' | 'metal'; z?: number } = {}): Item {
  const x = box[0]! - pad, y = box[1]! - pad, w = box[2]! + 2 * pad, h = box[3]! + 2 * pad;
  const s = spr(w / M, h / M, o.ppm ?? M, true, matte, (g, W, _H, q) => { const f = W / w; g.scale(f, f); g.translate(-x, -y); draw(g, q); }, o.key);
  return { t: 'cut', s, u: p.u - p.w / 2 + (x + w / 2) / M, y: p.y + p.h / 2 - (y + h / 2) / M, w: w / M, h: h / M, z: p.z + (o.z ?? 0), d: o.d ?? 0.008, n: o.n ?? 0, face, ...(o.ret ? { ret: o.ret } : {}) };
}
const CLAIM = /24|Since|Est\.|19\+|Licensed|Daily|Suite|Prime|Halal|7 Days|Low Price|Here|L\.L/;
/** The name already says it: "Gallery 248" needs no line reading "Gallery". */
const says = (s: Shop, t: string) => { const n = s.name.toLowerCase(); return t.toLowerCase().split(/[^a-zà-ÿ]+/).some((q) => q.length > 3 && n.includes(q.replace(/s$/, ''))); };
export function tagline(s: Shop, r: Rand): string | undefined {
  if (s.chain) return undefined;
  if (s.real) { const t = PLAINLY[s.type as keyof typeof PLAINLY]; return t && !says(s, t) ? t : undefined; } // a real shop says its name and what it is, nothing invented
  const all = TAG[s.sub].filter((t) => !CLAIM.test(t) && !says(s, t));
  return all.length ? pick(r, all) : undefined;
}
/** Text for the small line: from the name when it has one, else a generic trade word some of the time. */
const small = (s: Shop, r: Rand, p = 0.55): string | undefined => s.parts.sub ?? (r() < p * (s.real ? 0.4 : 1) ? tagline(s, r) : undefined);
/** "Queen Street West" as it is written on an address. */
const short = (street: string): string => street.replace(/ Street\b/, ' St').replace(/ Avenue\b/, ' Ave').replace(/ Road\b/, ' Rd').replace(/ Boulevard\b/, ' Blvd').replace(/ West$/, ' W').replace(/ East$/, ' E');
const forFace = (t: string, f: Face) => (f.script || f.f === 'gotisch' ? titleCase(t) : t);
export const contrast = (a: string, b: string) => { const p = luma(a) + 0.05, q = luma(b) + 0.05; return p > q ? p / q : q / p; };
export const readable = (c: string, on: string, min = 3) => (contrast(c, on) >= min ? c : luma(on) > 0.18 ? '#1a1a1c' : '#f6f1e4');
const sfFor = (sf: Face, t: string | undefined): Face => (t && !covers(sf.f, setCase(t, sf)) ? S.arch : sf);
/** Widest and tallest lettering worth its atlas space: real letters are 25-45 cm, bigger on the main strips. */
const reach = (s: Shop) => (s.chain ? 3.3 : [2.7, 3.1, 3.4, 4.1, 4.3][s.rank]!), tallest = (s: Shop) => (s.chain ? 0.52 : [0.44, 0.48, 0.52, 0.6, 0.64][s.rank]!);

function lockOn(s: Shop, p: Panel, pr: { mf: Face; sf: Face }, sub: string | undefined, ix: number, iy: number, o: { mode?: Lock['mode']; subH?: number; align?: -1 | 0; x0?: number; x1?: number } = {}): Lock {
  const x0 = (o.x0 ?? ix) * M, x1 = (o.x1 ?? p.w - ix) * M, w = Math.min(x1 - x0, reach(s) * M), x = o.align === -1 ? x0 : (x0 + x1 - w) / 2, h = Math.min(p.h - 2 * iy, tallest(s) * (sub ? 1.12 : 1)) * M;
  return lockup({ main: forFace(s.parts.main, pr.mf), ...(s.parts.lead ? { lead: s.parts.lead } : {}), ...(sub ? { sub } : {}), mf: pr.mf, sf: sfFor(pr.sf, sub), minPx: 8.5, ...(o.mode ? { mode: o.mode as 'line' } : {}), ...(o.subH ? { subH: o.subH } : {}), align: o.align ?? 0 }, x, (p.h * M - h) / 2, w, h);
}
export function drawLock(g: G, L: Lock, main: Fx, smallFx: Fx, rule: string, m = M): void {
  g.fillStyle = rule;
  for (const [a, b, c, d] of L.rules) {
    const t = Math.max(1.3, 0.012 * m);
    if (Math.abs(d - b) < 1) { g.fillRect(a, b - t / 2, c - a, t); const mid = L.box[0] + L.box[2] / 2, inner = Math.abs(a - mid) < Math.abs(c - mid) ? a : c; diamond(g, inner, b, t * 1.7); g.fill(); } else g.fillRect(a - t / 2, b, t, d - b);
  }
  for (const r of L.main) put(g, r, main);
  for (const r of L.small) put(g, r, smallFx);
}
const slabBehind = (s: Shop, r: Rand, u0: number, w: number, bw: number, y: number, h: number, body: Body, items: Item[]) => { if (bw < w * 0.86 && s.rank > 0 && r() < (s.rank > 2 ? 0.7 : 0.45)) items.unshift({ t: 'slab', u: u0 + w / 2, y, w, h, z: 0.02, d: 0.055, body }); };
export function goosenecks(s: Shop, u: number, w: number, y: number, reachM: number, body: Body): Item[] {
  if (s.rank < 1) return []; const n = Math.max(s.rank > 2 ? 2 : 1, Math.round(w / [9, 3, 2.6, 1.9, 1.7][s.rank]!)); return [{ t: 'lamps', u: Array.from({ length: n }, (_, i) => u + ((i + 0.5) / n - 0.5) * w), y, reach: reachM, kind: 'goose', body }];
}
/** Pair of shared scroll ornaments left and right of a lockup, when there is room. */
function scrolls(L: Lock, p: Panel, inset: number, c: string, style: number, face: FaceMat): Item[] {
  const W = p.w * M, side = Math.min(L.box[0], W - L.box[0] - L.box[2]) - inset * M; if (side < 0.42 * M || L.mode === 'side') return [];
  const len = Math.min(side * 0.72, p.h * M * 1.05, 0.95 * M), yy = L.main.length > 1 ? L.box[1] + L.box[3] / 2 : L.main[0]!.y - L.main[0]!.cap * 0.42, gap = 0.12 * M, k = len * 0.3;
  return ([-1, 1] as const).map((d) => { const x = d < 0 ? L.box[0] - gap : L.box[0] + L.box[2] + gap; return ink(p, [d < 0 ? x - len : x, yy - k, len, 2 * k], 1, c, face, (g) => flourish(g, x, yy, len, d, c, style), { key: `scroll|${d}|${style}|${c}` }); });
}

// ---- 1. painted board with moulding, lit by gooseneck lamps ---------------------------------------------------------------------
const BORDERS: BorderKind[] = ['pin', 'double', 'none', 'notch', 'none', 'pin', 'none'];
export function board(s: Shop, r: Rand, u0: number, w: number, o?: Given): Made {
  const pi = weighed(r, OFTEN.board), v = r() < 0.5 ? 0 : 1, pal = o?.pal ?? BOARD[pi]!, bk = o ? o.edge ?? 'pin' : BORDERS[(pi * 3 + v * 2) % 7]!, planks = !o && (pi + v) % 4 === 0, band = s.y1 - s.y0, h = clamp(band * range(r, 0.6, 0.72), 0.52, 0.94), y = s.y0 + band * 0.45, bw = r() < 0.7 ? Math.min(w, 7.4) : clamp(w * 0.72, 2.4, 5.4);
  const moods: Mood[] = s.kind === 'bar' ? ['pub', 'heritage'] : /cafe|bakery|other/.test(s.kind) ? ['heritage', 'script', 'fun'] : /jewelry|bank|hotel/.test(s.kind) ? ['elegant'] : ['heritage', 'elegant', 'bold'];
  const pr = o ?? pair(moods, s.parts.main, r), sub = o ? (h < 0.6 ? undefined : o.sub) : small(s, r, 0.7), shade = r(), fl = Math.floor(r() * 3), u = u0 + w / 2, p: Panel = { u, y, w: bw, h, z: 0.104 };
  const sheet = blank(`board|${o?.id ?? pi}|${v}`, bw, h, pal.bg, (g, W, H, m, q) => { if (planks) wood(g, W, H, pal.bg, m, q, 0.19); else { panel(g, W, H, pal.bg, m, q, 1.4); noise(g, 'wood', tone(pal.bg, -0.6), 0.055, 0, 0, W, H, 0.9, q); } border(g, W, H, m, bk, pal.ac); age(g, W, H, m, 0.35 + 0.5 * v, q); screws(g, W, H, m, 0.03 * m, Math.max(2, Math.round(W / (1.6 * m)))); });
  const L = lockOn(s, p, pr, sub, 0.16 + h * 0.12, h * 0.17), dark = tone(pal.bg, luma(pal.bg) > 0.25 ? -0.45 : -0.6), sz = L.main[0]!.size, d = Math.max(1.4, sz * 0.055), fx: Fx = { fill: o?.fill ?? pal.fg };
  if (shade < 0.36) fx.shade = { c: dark, dx: d, dy: d }; else if (shade < 0.54) { fx.lines = [{ c: pal.bg, w: 0.03 }]; fx.shade = { c: pal.ac, dx: d * 1.1, dy: d * 1.1 }; } else if (shade < 0.66) fx.lines = [{ c: pal.ac, w: 0.026 }]; else if (shade < 0.8 && sz > 34 && !pr.mf.script) fx.inline = { c: alpha(pal.bg, 0.75), gap: 0.045, w: 0.014 };
  const items: Item[] = [{ t: 'box', s: sheet, u, y, w: bw, h, z: 0.03, d: 0.07, face: 'lamp', body: pal.body, frame: 2 }], sc = !o && s.rank > 2 && r() < 0.16;
  if (sc) items.push(...scrolls(L, p, 0.2, pal.ac, fl, 'lamp'));
  items.push(ink(p, L.box, d + 3, fx.shade ? (fx.shade.c as string) : pal.fg, 'lamp', (g) => drawLock(g, L, fx, { fill: readable(pal.ac, pal.bg, 3.2) }, pal.ac)));
  slabBehind(s, r, u0, w, bw, y, h * 0.94, pal.body, items);
  const crown = s.heritage > 0.5 && s.rank > 0 && bw > w * 0.86 && r() < 0.6; if (crown) items.push({ t: 'slab', u, y: y + h / 2 + 0.09, w, h: 0.18, z: 0.02, d: 0.2, body: pal.body, prof: 'cornice' });
  if (r() < [0, 0.3, 0.5, 0.75, 0.9][s.rank]!) items.push(...goosenecks(s, u, bw, y + h / 2 + (crown ? 0.26 : 0.1), range(r, 0.42, 0.55), pick(r, ['black', 'black', 'forest', 'brass', 'oxblood'] as Body[])));
  return { id: 'board', items, font: pr.mf.f, tint: pal.bg };
}

// ---- 2. backlit acrylic box --------------------------------------------------------------------------------------------------------
const ICON: Partial<Record<Sub, string>> = {
  coffee: 'cup', tea: 'tea', bakery: 'wheat', pizza: 'pizza', burger: 'burger', sushi: 'fish', ramen: 'bowl', noodle: 'bowl', chinese: 'noodle', dimsum: 'bowl', viet: 'bowl', thai: 'bowl', korean: 'bowl', seafood: 'fish', icecream: 'cone', pub: 'mug', wine: 'wine', cocktail: 'martini', hair: 'scissors', barber: 'comb', nails: 'flower', spa: 'flower', tattoo: 'needle', optical: 'glasses',
  dental: 'tooth', medical: 'cross', pharmacy: 'mortar', phone: 'phone', computer: 'phone', camera: 'camera', cannabis: 'sprig', books: 'book', comics: 'star', records: 'disc', games: 'crown', flowers: 'flower', jewelry: 'gem', shoes: 'boot', fashion: 'hanger', vintage: 'dress', tailor: 'needle', bikes: 'bike', furniture: 'chair', kitchen: 'cup', hardware: 'key', gallery: 'palette', cleaners: 'hanger',
  travel: 'globe', gym: 'weights', yoga: 'flower', pet: 'paw', gift: 'gift', realty: 'house', breakfast: 'sun', juice: 'tea', liquor: 'wine', hotel: 'crown', levant: 'sun', grocery: 'leaf', herbs: 'sprig', exchange: 'crown',
};
const LB_KINDS = ['plain', 'bars', 'foot', 'block', 'slash'] as const;
/** Shared one-line text such as a trade word, reused wherever text, face and colour agree. */
function word(p: Panel, t: string, f: Face, c: string, cx: number, cy: number, w: number, h: number, face: FaceMat, track = 0): Item {
  let k = fit(t, f, w, h, 0.75); if (track) k = trackTo(k, w, track); const q = at(k, cx, cy); return ink(p, [q.x, q.y - q.a, q.w, q.a + q.d], 2, c, face, (g) => put(g, q, { fill: c }), { key: `word|${t}|${f.f}${f.w ?? ''}|${c}|${Math.round(q.size / 2)}|${Math.round(q.w / 12)}` });
}
const picture = (p: Panel, name: string, c: string, cx: number, cy: number, size: number, face: FaceMat): Item => ink(p, [cx - size / 2, cy - size / 2, size, size], 1.5, c, face, (g) => icon(g, name, cx, cy, size, c), { key: `icon|${name}|${c}` });
export function lightbox(s: Shop, r: Rand, u0: number, w: number): Made {
  const set = s.chain ? PLAIN : LIGHT, pi = s.chain ? idx(r, set) : weighed(r, OFTEN.light), v = r() < 0.5 ? 0 : 1, pal = set[pi]!, foot = s.parts.sub ?? tagline(s, r) ?? (s.number ? `${s.number} ${short(s.street)}` : undefined), kind0 = s.chain ? LB_KINDS[v]! : LB_KINDS[(pi + v * 2) % 5]!, kind = (kind0 === 'foot' && !foot) || (kind0 === 'block' && s.real && !s.number) ? 'plain' : kind0, band = s.y1 - s.y0, h = clamp(band * range(r, 0.7, 0.84), 0.62, 1.1), y = s.y0 + band * 0.49, bw = r() < 0.72 ? Math.min(w, 6.8) : clamp(w * 0.75, 2.4, 5), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.224 };
  const pr = pair(s.chain ? ['neutral'] : ['cheap', 'bold', 'neutral', ...(r() < 0.25 ? (['fun', 'script'] as Mood[]) : [])], s.parts.main, r), pic = s.real || s.chain ? undefined : ICON[s.sub], old = s.chain ? 0.1 : v ? 0.75 : 0.25, H = h * M;
  const sheet = blank(`lb${s.chain ? 'n' : ''}|${pi}|${v}|${kind}`, bw, h, pal.bg, (g, W, Hp, m, q) => {
    acrylic(g, W, Hp, pal.bg, m, q, old); const t = Hp * 0.055;
    if (kind === 'bars') { g.fillStyle = pal.ac; g.fillRect(0, Hp * 0.035, W, t); g.fillRect(0, Hp * 0.965 - t, W, t); if (!s.chain) { g.fillStyle = pal.fg; g.fillRect(0, Hp * 0.105, W, t * 0.35); g.fillRect(0, Hp * 0.895 - t * 0.35, W, t * 0.35); } }
    if (kind === 'foot') { g.fillStyle = pal.ac; g.fillRect(0, Hp * 0.75, W, Hp * 0.25); }
    if (kind === 'block') { g.fillStyle = pal.fg; g.fillRect(0, 0, Hp * 0.98, Hp); g.fillStyle = pal.ac; g.fillRect(Hp * 0.98, 0, 0.035 * m, Hp); }
    if (kind === 'slash') { g.fillStyle = pal.ac; g.beginPath(); g.moveTo(W, 0); g.lineTo(W, Hp); g.lineTo(W - Hp * 0.95, Hp); g.lineTo(W - Hp * 0.35, 0); g.fill(); g.fillStyle = mix(pal.ac, pal.bg, 0.5); g.beginPath(); g.moveTo(W - Hp * 0.47, 0); g.lineTo(W - Hp * 0.41, 0); g.lineTo(W - Hp * 1.01, Hp); g.lineTo(W - Hp * 1.07, Hp); g.fill(); }
    if (old > 0.5) age(g, W, Hp, m, 0.3, q);
  });
  const items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.19, face: 'acrylic', body: pal.body === 'alu' || r() < 0.5 ? 'alu' : pal.body, frame: 1 }];
  let sub = small(s, r, 0.8), x0 = 0.13, x1 = bw - 0.13, y0 = h * 0.14, y1 = h * 0.86;
  // the shared sheet is stretched a little to fit, so measure its features along the stretched width
  const stretch = (bw / h) / (sheet.w / sheet.h);
  if (kind === 'bars') { y0 = h * 0.2; y1 = h * 0.8; }
  if (kind === 'foot') { const t = foot; if (t) items.push(word(p, t, { ...S.archN, ls: 0.06 }, readable(pal.bg, pal.ac, 2.6), (bw / 2) * M, H * 0.875, Math.min(bw * 0.6, 2.2) * M, H * 0.12, 'acrylic', 0.2)); sub = undefined; y0 = h * 0.09; y1 = h * 0.68; }
  if (kind === 'block') { const b = h * 0.98 * stretch; if (pic) items.push(picture(p, pic, pal.bg, (b / 2) * M, H / 2, Math.min(H, b * M) * 0.62, 'acrylic')); else { const trade = (TAG[s.sub][0] ?? 'Open').split(' ')[0]!, nr = s.number ? s.number : trade.length < 8 && !(sub ?? s.name).toLowerCase().includes(trade.toLowerCase()) ? trade : s.parts.main[0]!.toUpperCase(); items.push(word(p, nr, { f: 'anton', up: true, ls: 0.02 }, pal.bg, (b / 2) * M, H / 2, b * 0.76 * M, H * 0.4, 'acrylic')); } x0 = b + 0.14; }
  if (kind === 'slash') x1 = bw - h * 0.95 * stretch - 0.1;
  const L = lockOn(s, { ...p, h }, { mf: pr.mf, sf: pr.sf.script ? S.arch : pr.sf }, sub, x0, y0, { x0, x1, subH: 0.19 }), M2 = kind === 'foot' ? moveLock(L, 0, ((y0 + y1) / 2 - h / 2) * M * 0) : L;
  const outline = !s.chain && r() < 0.22, fx: Fx = { fill: pal.fg, ...(outline ? { lines: [{ c: luma(pal.bg) > 0.5 ? pal.ac : tone(pal.bg, -0.55), w: 0.055 }, { c: luma(pal.bg) > 0.5 ? '#ffffff' : pal.ac, w: 0.026 }] } : {}) };
  // foot panels centre the name in the space above the strip
  const fitted = kind === 'foot' ? lockOn(s, { ...p, h: h * 0.75 }, pr, undefined, x0, h * 0.1, { x0, x1 }) : M2;
  items.push(ink(p, fitted.box, outline ? 6 : 2, outline ? (fx.lines![0]!.c as string) : pal.fg, 'acrylic', (g) => drawLock(g, fitted, fx, { fill: readable(pal.ac, pal.bg, 2.4) }, pal.ac), s.chain ? { key: `lb|${s.parts.main}|${pr.mf.f}${pr.mf.w}|${pal.fg}|${Math.round(fitted.box[2] / 14)}` } : {}));
  slabBehind(s, r, u0, w, bw, y, h * 0.9, pal.body === 'alu' ? 'white' : pal.body, items);
  return { id: `lightbox-${kind}`, items, font: pr.mf.f, tint: pal.bg };
}

// ---- 3. corner-store box: product words on the ends, name in the middle --------------------------------------------------------------
const GOODS = ['Lottery', 'ATM', 'Cold Drinks', 'Snacks', 'Ice', 'Newspapers', 'Phone Cards', 'Coffee', 'Magazines', 'Chocolate', 'Milk & Bread', 'Gifts', 'Batteries', 'Ice Cream', 'Umbrellas'];
const CORNER = [['#ffd21f', '#c21b22', '#1a4fa3'], ['#c91f28', '#ffffff', '#ffd21f'], ['#1a4fa3', '#ffffff', '#f07d1a'], ['#157a43', '#ffffff', '#ffd21f'], ['#fbfaf4', '#1b3f94', '#c91f28'], ['#f07d1a', '#ffffff', '#17427f']] as const;
export function corner(s: Shop, r: Rand, u0: number, w: number): Made {
  const ci = idx(r, CORNER), v = Math.floor(r() * 3), c = CORNER[ci]!, band = s.y1 - s.y0, h = clamp(band * 0.8, 0.7, 1.05), y = s.y0 + band * 0.49, bw = Math.min(w, 7), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.234 }, pr0 = pair(['cheap', 'bold'], s.parts.main, r), mf: Face = pr0.mf.script ? { f: 'oswald', w: 700, up: true } : pr0.mf, ends = bw / h > 3.8;
  const sheet = blank(`corner|${ci}|${ends ? v : 'x'}`, bw, h, c[0], (g, W, H, m, q) => {
    const e = ends ? Math.min(W * 0.2, 1.2 * m) : 0; acrylic(g, W, H, c[0], m, q, 0.3 + v * 0.25);
    if (e) for (const sd of [0, 1]) {
      const x = sd ? W - e : 0, bg = sd || c[0] === '#fbfaf4' ? c[2] : c[1]; g.fillStyle = bg; g.fillRect(x, 0, e, H); const on = readable(c[0], bg, 3);
      for (let i = 0; i < 3; i++) { const rh = H / 3, t = GOODS[(v * 6 + sd * 3 + i + ci) % GOODS.length]!; if (i % 2) { g.fillStyle = alpha('#ffffff', 0.16); g.fillRect(x, i * rh, e, rh); } put(g, at(fit(t, { f: 'archivo', w: 800, st: 'condensed', up: true, ls: 0.02 }, e * 0.86, rh * 0.42), x + e / 2, (i + 0.5) * rh), { fill: on }); }
      g.fillStyle = '#ffffff'; g.fillRect(sd ? x - 0.02 * m : x + e, 0, 0.02 * m, H);
    }
    age(g, W, H, m, 0.1 + v * 0.15, q);
  });
  const x = ends ? bw * 0.2 + 0.12 : 0.14, L = lockOn(s, p, { mf, sf: { ...S.archN, w: 800 } }, s.parts.sub ?? 'Convenience', x, h * 0.13, { subH: 0.22, mode: 'under' });
  const edge = luma(c[0]) > 0.4 ? '#ffffff' : tone(c[0], -0.5), items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.2, face: 'acrylic', body: 'alu', frame: 1 }, ink(p, L.box, 4, edge, 'acrylic', (g) => drawLock(g, L, { fill: c[1], lines: [{ c: edge, w: 0.03 }] }, { fill: readable(c[2], c[0], 2.5) }, c[2]))];
  return { id: 'corner', items, font: mf.f, tint: c[0] };
}

// ---- 4. blackboard fascia ------------------------------------------------------------------------------------------------------------
const SLATES = ['#23272a', '#1e2a27', '#2a2624', '#26303a'];
export function chalk(s: Shop, r: Rand, u0: number, w: number): Made {
  const bi = idx(r, SLATES), bg = SLATES[bi]!, band = s.y1 - s.y0, h = clamp(band * 0.68, 0.56, 0.95), y = s.y0 + band * 0.46, bw = Math.min(w, r() < 0.5 ? 6.4 : 4.6), pr = pair(['chalk'], s.parts.main, r), sub = small(s, r, 1), ac = pick(r, ['#f2d27a', '#f1a9a0', '#9fd3d8', '#f0efe6', '#c7dc9b']), pic = s.real ? undefined : ICON[s.sub], p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.094 };
  const sheet = blank(`chalk|${bi}`, bw, h, bg, (g, W, H, m, q) => { slate(g, W, H, bg, m, q); g.strokeStyle = 'rgba(247,245,236,.7)'; g.lineWidth = 0.011 * m; rr(g, 0.085 * m, 0.085 * m, W - 0.17 * m, H - 0.17 * m, 0.05 * m); g.stroke(); });
  const L = lockOn(s, p, pr, sub, 0.2, h * 0.17, { subH: 0.21 }), W = bw * M, H = h * M, box = L.box, side = (W - L.box[2]) / 2, withPic = pic && L.mode !== 'side' && H * 0.5 < side * 0.8 && r() < 0.6;
  const items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.06, face: 'lamp', body: pick(r, ['cedar', 'walnut', 'black'] as Body[]), frame: 2 }];
  if (!withPic && s.rank > 1) items.push(...scrolls(L, p, 0.16, '#e9e6dc', 1, 'lamp'));
  items.push(ink(p, box, 3, '#dcdad2', 'lamp', (g, q) => {
    drawLock(g, L, { fill: '#f7f5ec' }, { fill: ac }, ac);
    noise(g, 'chalk', bg, 0.62, box[0]! - 4, box[1]! - 4, box[2]! + 8, box[3]! + 8, 0.55, q, 'source-atop'); // dusty grain; holes would break up small letters
  }));
  if (withPic) for (const sd of [-1, 1] as const) items.push(picture(p, pic, sd < 0 ? '#f7f5ec' : ac, W / 2 + sd * (L.box[2] / 2 + side / 2), H / 2, Math.min(H * 0.52, side * 0.6), 'lamp'));
  slabBehind(s, r, u0, w, bw, y, h * 0.94, 'charcoal', items);
  if (r() < [0, 0.2, 0.35, 0.6, 0.8][s.rank]!) items.push(...goosenecks(s, p.u, bw, y + h / 2 + 0.1, 0.44, 'black'));
  return { id: 'chalk', items, font: pr.mf.f, tint: bg };
}

// ---- 5. gold leaf on gloss ----------------------------------------------------------------------------------------------------------------
export function gilt(s: Shop, r: Rand, u0: number, w: number, o?: Given): Made {
  const body = o?.pal.body ?? pick(r, ['gloss', 'gloss', 'gloss', 'gloss', 'gloss', 'winegloss', 'greengloss'] as Body[]), band = s.y1 - s.y0, h = clamp(band * 0.7, 0.55, 0.98), y = s.y0 + band * 0.46, bk = o ? o.edge ?? 'pin' : pick(r, ['double', 'pin', 'none', 'notch', 'none'] as BorderKind[]), silver = !o && r() < 0.14, col = silver ? '#d5d7da' : '#d3a64a', fl = Math.floor(r() * 3), bw = Math.min(w, 7), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.11 };
  const pr = o ?? pair(s.kind === 'bar' ? ['pub', 'heritage'] : ['elegant', 'heritage'], s.parts.main, r), sub = o ? o.sub : small(s, r, 0.75), L = lockOn(s, p, pr, sub, 0.24, h * 0.18), sc = !o && s.rank > 2 && r() < 0.25, f = silver ? vgrad([[0, '#f4f5f6'], [0.45, '#aeb3b8'], [0.55, '#d9dcdf'], [1, '#9fa4aa']]) : goldFill;
  const items: Item[] = [{ t: 'slab', u: p.u, y, w, h, z: 0.02, d: 0.09, body }];
  if (bk !== 'none' && s.rank > 0) items.push({ t: 'cut', s: blank(`gilt|${bk}|${silver}`, bw - 0.1, h - 0.1, col, (g, W, H, m) => { border(g, W, H, m, bk, col); }, true), u: p.u, y, w: bw - 0.1, h: h - 0.1, z: 0.11, d: 0.006, n: 0, face: 'gilt' });
  if (sc) items.push(...scrolls(L, p, 0.2, col, fl, 'gilt'));
  items.push(ink(p, L.box, 2.5, col, 'gilt', (g) => drawLock(g, L, { fill: f, ...(pr.mf.script || pr.mf.f === 'cinzel' ? { lines: [{ c: col, w: 0.008 }] } : {}) }, { fill: col, lines: [{ c: col, w: 0.012 }] }, col), { d: 0.01 }));
  const crown = s.heritage > 0.5 && s.rank > 0 && r() < 0.7, lift = crown ? 0.17 : 0; if (crown) items.push({ t: 'slab', u: p.u, y: y + h / 2 + 0.09, w, h: 0.18, z: 0.02, d: 0.2, body, prof: 'cornice' });
  if (r() < [0, 0.2, 0.35, 0.6, 0.8][s.rank]!) items.push(...(r() < 0.65 || crown ? goosenecks(s, p.u, bw, y + h / 2 + 0.1 + lift, 0.42, 'brass') : s.rank > 0 ? [{ t: 'lamps', u: bw > 4 ? [p.u - bw / 4, p.u + bw / 4] : [p.u], y: y + h / 2 + 0.04, reach: 0.3, kind: 'bar', body: 'brass' } as Item] : []));
  return { id: 'gilt', items, font: pr.mf.f, tint: bodyHex(body) };
}

// ---- 6. neon on a dark pan ------------------------------------------------------------------------------------------------------------------
const NEONFACE: { f: Face; k: number; outline?: boolean }[] = [{ f: { f: 'sacramento', script: true }, k: 1 }, { f: { f: 'grandhotel', script: true }, k: 0.55 }, { f: { f: 'tiltneon' }, k: 0.55 }, { f: { f: 'pacifico', script: true }, k: 1, outline: true }, { f: { f: 'bebas', up: true, ls: 0.1 }, k: 1, outline: true }, { f: { f: 'tiltneon', up: true, ls: 0.06 }, k: 0.55 }, { f: { f: 'kaushan', script: true }, k: 0.8, outline: true }, { f: { f: 'jost', w: 200, up: true, ls: 0.1 }, k: 1 }];
/** Families whose strokes are too wide for one tube: the tube follows their outline. */
const WIDE = /^(bebas|pacifico|kaushan|righteous|alfa|anton|playfair|limelight|lobster|oleo)$/;
export function neon(s: Shop, r: Rand, u0: number, w: number, o?: Given): Made {
  const nf = NEONFACE.filter((n) => covers(n.f.f, setCase(s.parts.main, n.f))), f = o ? { f: o.mf, k: WIDE.test(o.mf.f) ? 0.9 : 0.55, outline: WIDE.test(o.mf.f) } : nf.length ? pick(r, nf) : NEONFACE[2]!, c1 = o?.pal.fg ?? pick(r, NEON), c2 = o?.pal.ac ?? pick(r, NEON.filter((c) => c !== c1)), sub = o ? o.sub : small(s, r, 0.75), pan = o?.pal.bg ?? pick(r, ['#0c0c11', '#140d0d', '#0b1118', '#10100e']), t = f.f, band = s.y1 - s.y0, h = clamp(band * 0.8, 0.62, 1.05), y = s.y0 + band * 0.49, tube = 3.4;
  const ring = !o && r() < 0.4, max = Math.min(w, reach(s) + 0.7), L0 = lockup({ main: t.script ? titleCase(s.parts.main) : s.parts.main, ...(s.parts.lead ? { lead: s.parts.lead } : {}), ...(sub ? { sub } : {}), mf: t, sf: { f: 'tiltneon', up: true, ls: 0.14 }, subH: 0.2, minPx: 11 }, 0, 0, (max - (ring ? 0.62 : 0.5)) * M, Math.min(h - (ring ? 0.4 : 0.28), tallest(s) * 1.15) * M);
  const bw = clamp(L0.box[2] / M + (ring ? 0.74 : 0.62), Math.min(1.8, max), max), W = bw * M, H = h * M, L = moveLock(L0, W / 2 - (L0.box[0] + L0.box[2] / 2), H / 2 - (L0.box[1] + L0.box[3] / 2)), swash = !ring && !sub && !!t.script, p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.13 };
  const draw = (g: G, glow: number) => {
    for (const q of L.main) neonText(g, q, c1, tube * f.k, glow, !!f.outline); for (const q of L.small) neonText(g, q, c2, tube * 0.42, glow * 0.7);
    if (ring) { const q = new Path2D(); q.roundRect(7, 7, W - 14, H - 14, 16); neonPath(g, q, c2, tube * 0.8, glow); }
    if (swash) { const b = L.box, q = new Path2D(); q.moveTo(b[0] + b[2] * 0.12, b[1] + b[3] + 3); q.quadraticCurveTo(b[0] + b[2] * 0.6, b[1] + b[3] - 5, b[0] + b[2] * 0.96, b[1] + b[3] + 1.5); neonPath(g, q, c2, tube * 0.7, glow); }
  };
  const B = 44, back = spr(bw, h, B, false, pan, (g, w1, h1, q) => { panel(g, w1, h1, pan, B, q); g.save(); g.scale(B / M, B / M); g.filter = `blur(${B * 0.085}px)`; g.globalAlpha = 0.26; draw(g, 0); g.restore(); g.save(); g.scale(B / M, B / M); g.filter = `blur(${B * 0.025}px)`; g.globalAlpha = 0.24; draw(g, 0); g.restore(); });
  const box = ring ? [4, 4, W - 8, H - 8] : [L.box[0], L.box[1], L.box[2], L.box[3] + (swash ? 6 : 0)];
  const items: Item[] = [{ t: 'box', s: back, u: p.u, y, w: bw, h, z: 0.03, d: 0.1, face: 'neonback', body: 'black', frame: 1 }, ink(p, box, 4, tone(c1, -0.12), 'neon', (g) => draw(g, 0), { d: 0.045, ppm: 110 })];
  slabBehind(s, r, u0, w, bw, y, h * 0.9, pick(r, ['black', 'charcoal', 'walnut'] as Body[]), items);
  return { id: 'neon', items, font: t.f, tint: c1 };
}

// ---- 7. bilingual Chinatown signs ------------------------------------------------------------------------------------------------------------------
const ZF: Face[] = [{ f: 'tcserif', w: 900 }, { f: 'tckai', w: 700 }, { f: 'tcsans', w: 900 }, { f: 'tcserif', w: 900, ls: 0.12 }, { f: 'tckai', w: 700, ls: 0.1 }];
const zhFace = (t: string, r: Rand): Face => { const ok = ZF.filter((f) => covers(f.f, t)); return ok.length ? pick(r, ok) : { f: 'tcsans', w: 900 }; };
const zhLine = (s: Shop, r: Rand): string => s.parts.zh ?? (s.real ? '' : pick(r, ZH_TRADE[s.sub] ?? ZH_TRADE.shop!));
const ENF: Face[] = [{ f: 'archivo', w: 800, st: 'condensed', up: true, ls: 0.02 }, { f: 'oswald', w: 700, up: true, ls: 0.04 }, { f: 'dmserif' }, { f: 'playfair', w: 900 }, { f: 'anton', up: true, ls: 0.03 }, { f: 'mont', w: 800, up: true }, { f: 'cinzel', w: 800, up: true, ls: 0.02 }];
/** Newer places: lit characters on a dark or red front, the name in Latin letters below or beside. */
export function chinaLetters(s: Shop, r: Rand, u0: number, w: number): Made {
  const zh = zhLine(s, r).replace(/\s+/g, ' '), zf = zhFace(zh, r), [body, col] = among<[Body, string]>(r, [[['black', '#f6f3ea'], 6], [['charcoal', '#f6f3ea'], 5], [['black', '#d9252d'], 3], [['black', '#f6c11f'], 3], [['red', '#ffe08a'], 3], [['red', '#fff6e4'], 3], [['walnut', '#fff0d0'], 2], [['white', '#d9252d'], 3], [['gloss', '#fff0d0'], 2]]), only = CJK.test(s.parts.main), en = only ? PLAINLY[s.type as keyof typeof PLAINLY] ?? '' : [s.parts.main, s.parts.sub && s.parts.main.length + s.parts.sub.length < 28 ? s.parts.sub : ''].filter(Boolean).join(' ');
  const band = s.y1 - s.y0, h = clamp(band * 0.76, 0.6, 1.1), p = on(s, u0, w, h, false), items = field(s, r, u0, w, body), W = w * M, H = h * M, cap = Math.min(W - 0.3 * M, reach(s) * M), trim = luma(col) > 0.5 ? '#8a8c8f' : tone(col, -0.45), ef = pick(r, [ENF[0]!, ENF[1]!, ENF[5]!] as Face[]), lf = covers(ef.f, setCase(en, ef)) ? ef : ENF[0]!, side = !!en && w / h > 5 && zh.length < 5 && r() < 0.5;
  const put1 = (k: Run, d: number) => items.push(ink(p, [k.x, k.y - k.a, k.w, k.a + k.d], 3, trim, 'led', (g) => put(g, k, { fill: vgrad([[0, tone(col, 0.1)], [0.6, col], [1, tone(col, -0.06)]]), lines: [{ c: trim, w: 0.016 }] }), { d, n: d > 0.05 ? 4 : 2, ret: 'dark' }));
  if (side) { const z = fit(zh, zf, cap * 0.5, H * 0.62, 0.9), e = fit(en, lf, cap - z.w - 0.3 * M, H * 0.3, 0.75), x = (W - z.w - 0.3 * M - e.w) / 2; put1(at(z, x, H / 2, -1), 0.08); put1(at(e, x + z.w + 0.3 * M, H / 2, -1), 0.05); }
  else { const z = trackTo(fit(zh, zf, cap, H * (en ? 0.56 : 0.72), 0.9), Math.min(W * 0.5, cap), 0.3); put1(at(z, W / 2, H * (en ? 0.36 : 0.5)), 0.08); if (en) put1(at(trackTo(fit(en, lf, cap, H * 0.17, 0.75), Math.min(z.w * 1.05, cap), 0.2), W / 2, H * 0.83), 0.04); }
  return { id: 'zh-letters', items, font: zf.f + lf.f, tint: body === 'red' ? bodyHex(body) : col };
}
export function chinatown(s: Shop, r: Rand, u0: number, w: number): Made {
  if (r() < (s.heritage < 0.3 ? 0.5 : 0.3)) return chinaLetters(s, r, u0, w);
  const pi = weighed(r, OFTEN.zh), pal = ZHP[pi]!, zh = zhLine(s, r).replace(/\s+/g, ' '), en = s.parts, zf = zhFace(zh, r), band = s.y1 - s.y0, h = clamp(band * range(r, 0.76, 0.88), 0.75, 1.3), y = s.y0 + band * 0.49, bw = Math.min(w, r() < 0.7 ? 7 : 5), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.234 }, only = CJK.test(en.main), W = bw * M, H = h * M;
  const ef0 = pick(r, ENF), enText = only ? (TAG[s.sub][0] ?? 'Open') : en.main, ef = covers(ef0.f, setCase(enText, ef0)) ? ef0 : ENF[0]!, wide = bw / h, mode = pick(r, wide > 5 ? ['split', 'inline', 'over', 'over'] : wide > 3.4 ? ['over', 'over', 'inline'] : ['over']), edge = r() < 0.5 ? 1 : 0, sp = mode === 'split' ? (zh.length > 4 ? 0.46 : 0.34) : 0, bg2 = luma(pal.bg) > 0.4 ? pal.fg : pal.ac, sub = small(s, r, 0.8), pad = 0.13 * M;
  const sheet = blank(`zh|${pi}|${edge}|${sp}`, bw, h, pal.bg, (g, W1, H1, m, q) => {
    acrylic(g, W1, H1, pal.bg, m, q, 0.5); if (sp) { g.save(); g.beginPath(); g.rect(W1 * sp, 0, W1, H1); g.clip(); acrylic(g, W1, H1, bg2, m, q, 0.5); g.restore(); }
    if (edge && !sp) { g.strokeStyle = pal.ac; g.lineWidth = 0.02 * m; g.strokeRect(0.05 * m, 0.05 * m, W1 - 0.1 * m, H1 - 0.1 * m); const k = 0.09 * m; g.lineWidth = 0.014 * m; for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [W1, 0, -1, 1], [0, H1, 1, -1], [W1, H1, -1, -1]] as const) { g.beginPath(); const X = cx + sx * 0.085 * m, Y = cy + sy * 0.085 * m; g.moveTo(X, Y + sy * k * 1.3); g.lineTo(X, Y); g.lineTo(X + sx * k * 1.3, Y); g.moveTo(X + sx * k * 0.45, Y + sy * k * 0.9); g.lineTo(X + sx * k * 0.45, Y + sy * k * 0.45); g.lineTo(X + sx * k * 0.9, Y + sy * k * 0.45); g.stroke(); } }
    age(g, W1, H1, m, 0.2, q);
  });
  const items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.2, face: 'acrylic', body: r() < 0.55 ? 'alu' : pal.body, frame: 1 }], cap = reach(s) * M, gold = vgrad([[0, '#ffe9a6'], [0.5, '#f0bf3f'], [1, '#d9992a']]), hot = /ffd75a|f3c84f/.test(pal.fg), rim = r() < 0.4 ? (luma(pal.bg) > 0.4 ? '#ffffff' : tone(pal.bg, -0.5)) : '';
  const zfx: Fx = { fill: hot ? gold : pal.fg, ...(rim ? { lines: [{ c: rim, w: 0.04 }] } : {}) }, han = (k: Run) => items.push(ink(p, [k.x, k.y - k.a, k.w, k.a + k.d], rim ? 5 : 2.5, rim || pal.fg, 'acrylic', (g) => put(g, k, zfx), { key: `han|${zh}|${zf.f}${zf.ls ?? 0}|${pi}|${rim}|${Math.round(k.size / 3)}|${Math.round(k.w / 10)}` }));
  const latin = (L: Lock, c: string, c2: string) => items.push(ink(p, L.box, 2, c, 'acrylic', (g) => drawLock(g, L, { fill: c }, { fill: c2 }, c2)));
  if (mode === 'over') {
    const fr = edge && !sp, z = trackTo(fit(zh, zf, Math.min(W - (fr ? 3 : 2) * pad, cap), H * (fr ? 0.42 : 0.48), 0.85), Math.min(W * 0.6, cap), 0.35); han(at(z, W / 2, H * (fr ? 0.385 : 0.37))); const c = readable(pal.ac, pal.bg, 2.4);
    const e = trackTo(fit([enText, sub && enText.length + sub.length < 28 ? sub : ''].filter(Boolean).join(' '), ef, Math.min(W - (fr ? 3 : 2) * pad, cap), H * (fr ? 0.16 : 0.2), 0.75), Math.min(z.w * 1.05, W - 3 * pad), 0.22), k = at(e, W / 2, H * (fr ? 0.755 : 0.8)); items.push(ink(p, [k.x, k.y - k.a, k.w, k.a + k.d], 2, c, 'acrylic', (g) => put(g, k, { fill: c })));
  } else if (mode === 'inline') {
    const z = fit(zh, zf, Math.min(W * 0.46, cap * 0.6), H * 0.58, 0.85), gap = 0.22 * M, L = lockup({ main: enText, ...(sub ? { sub } : {}), mf: ef, sf: S.archN, subH: 0.2 }, 0, H * 0.19, Math.min(W - 2 * pad - z.w - gap, cap * 0.7), H * 0.62), x0 = (W - z.w - gap - L.box[2]) / 2;
    han(at(z, x0, H / 2, -1)); latin(moveLock(L, x0 + z.w + gap - L.box[0], 0), readable(pal.ac, pal.bg, 2.6), pal.fg);
  } else {
    const a = W * sp, on = readable(pal.bg, bg2, 2.6); han(at(fit(zh, zf, a - 1.6 * pad, H * 0.6, 0.8), a / 2, H / 2)); const lw = Math.min(W - a - 2 * pad, cap * 0.75); latin(lockup({ main: enText, ...(sub ? { sub } : {}), mf: ef, sf: S.archN, subH: 0.19 }, a + (W - a - lw) / 2, H * 0.17, lw, H * 0.66), on, on);
  }
  slabBehind(s, r, u0, w, bw, y, h * 0.9, pal.body === 'alu' ? 'white' : pal.body, items);
  return { id: `zh-${mode}`, items, font: zf.f + ef.f, tint: pal.bg };
}

// ---- 8. fifties two-tone ----------------------------------------------------------------------------------------------------------------------------------
const RETRO = [['#1d8a8f', '#f7f0dc', '#e8563a'], ['#d8452f', '#fbf2dc', '#1f3d4a'], ['#f2ead4', '#c8382c', '#2c7f86'], ['#22405f', '#f9efd8', '#f0a32c'], ['#e9a52f', '#fdf5e0', '#a5291f'], ['#7bb8ae', '#fdf6e4', '#c43f33'], ['#e78f8b', '#fff6e6', '#2f4858']] as const;
export function retro(s: Shop, r: Rand, u0: number, w: number): Made {
  const ci = idx(r, RETRO), c = RETRO[ci]!, v = r() < 0.5 ? 0 : 1, boom = (ci + v) % 2 === 0, band = s.y1 - s.y0, h = clamp(band * 0.76, 0.6, 1.05), y = s.y0 + band * 0.48, bw = Math.min(w, r() < 0.6 ? 6.6 : 4.6), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.154 }, main = titleCase(s.parts.main), W = bw * M, H = h * M;
  const ok = ([{ f: 'pacifico', script: true }, { f: 'lobster', script: true }, { f: 'oleo', w: 700, script: true }, { f: 'grandhotel', script: true }, { f: 'dafoe', script: true }, { f: 'righteous' }] as Face[]).filter((f) => covers(f.f, main)), mf = ok.length ? pick(r, ok) : ({ f: 'archivo', w: 900 } as Face), sub = small(s, r, 1);
  const sheet = blank(`retro|${ci}|${v}`, bw, h, c[0], (g, W1, H1, m, q) => {
    panel(g, W1, H1, c[0], m, q); if (boom) { g.fillStyle = c[2]; g.beginPath(); g.moveTo(0, H1); g.lineTo(0, H1 * 0.55); g.quadraticCurveTo(W1 * 0.3, H1 * 1.02, W1, H1 * 0.62); g.lineTo(W1, H1); g.fill(); } else { g.fillStyle = alpha(c[1], 0.95); g.fillRect(0, H1 * 0.055, W1, 0.02 * m); g.fillRect(0, H1 * 0.925, W1, 0.02 * m); }
    for (let i = 0; i < 12; i++) { const x = W1 * (0.03 + 0.94 * q()), yy = H1 * (0.14 + 0.24 * q()); if (Math.abs(x - W1 / 2) < W1 * 0.33) continue; star(g, x, yy, H1 * range(q, 0.07, 0.14), 4, 0.16, 0); g.fillStyle = i % 2 ? c[1] : tone(c[0], 0.5); g.fill(); } age(g, W1, H1, m, 0.5, q);
  });
  const cap = Math.min(W * 0.84, reach(s) * M), mm = fit(main, mf, cap, H * (sub ? 0.58 : 0.68), 0.86), R = at(mm, W / 2, sub ? H * 0.39 : H * 0.5), d = Math.max(1.6, mm.size * 0.06), items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.12, face: 'lamp', body: 'alu', frame: 1 }];
  if (sub) {
    const hs = H * 0.155, E = at(trackTo(fit(sub, { f: 'jost', w: 600, up: true, ls: 0.14 }, Math.min(cap, 2.4 * M), hs * 0.74, 0.85), Math.min(mm.w * 0.62, 2.4 * M), 0.36), W / 2, H * 0.83), on = readable(c[1], c[2], 2.4), px = hs * 0.8;
    items.push(ink(p, [E.x - px, H * 0.83 - hs * 0.8, E.w + 2 * px, hs * 1.6], 1, boom ? on : c[2], 'lamp', (g) => { if (!boom) { g.fillStyle = c[2]; rr(g, E.x - px, H * 0.83 - hs * 0.78, E.w + 2 * px, hs * 1.56, v ? hs : 2); g.fill(); } put(g, E, { fill: on }); }, { key: `tag|${sub}|${ci}|${v}|${Math.round(E.w / 12)}` }));
  }
  const sh = tone(c[2], -0.45); items.push(ink(p, [R.x, R.y - R.a, R.w, R.a + R.d], d + mm.size * 0.04 + 2, sh, 'lamp', (g) => put(g, R, { fill: c[1], lines: [{ c: c[2], w: 0.035 }], shade: { c: sh, dx: d, dy: d } }), { z: 0.004 }));
  slabBehind(s, r, u0, w, bw, y, h * 0.9, 'cream', items);
  return { id: 'retro', items, font: mf.f, tint: c[0] };
}

// ---- 9. deco ----------------------------------------------------------------------------------------------------------------------------------------------------
const DECO = [['#121214', '#e2bd68', '#8f6f2c'], ['#0f3f3f', '#e9cf8d', '#b98f3d'], ['#efe6cf', '#1c1c1e', '#b3863a'], ['#3b1226', '#e6bf8a', '#a8683f'], ['#17223f', '#e9dcb8', '#c59a4a']] as const;
export function deco(s: Shop, r: Rand, u0: number, w: number): Made {
  const ci = idx(r, DECO), c = DECO[ci]!, band = s.y1 - s.y0, h = clamp(band * 0.72, 0.56, 1), y = s.y0 + band * 0.47, bw = Math.min(w, 6), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.13 }, pr = pair(['deco'], s.parts.main, r), sub = small(s, r, 0.8);
  const sheet = blank(`deco|${ci}`, bw, h, c[0], (g, W, H, m, q) => { panel(g, W, H, c[0], m, q); const t = 0.014 * m, step = 0.055 * m, n = Math.max(3, Math.min(9, Math.floor((W * 0.115) / step))); g.fillStyle = c[2]; g.fillRect(0, H * 0.06, W, t); g.fillRect(0, H * 0.94 - t, W, t); g.fillStyle = c[1]; for (let i = 0; i < n; i++) { const hh = H * (0.68 - (0.5 * i) / (n - 1)); for (const x of [0.07 * m + i * step, W - 0.07 * m - i * step - t]) g.fillRect(x, H / 2 - hh / 2, t * 1.4, hh); } age(g, W, H, m, 0.3, q); });
  const L = lockOn(s, p, pr, sub, bw * 0.14 + 0.06, h * 0.18), fx: Fx = { fill: c[1], ...(pr.mf.f === 'poiret' ? { lines: [{ c: c[1], w: 0.017 }] } : {}) };
  const items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.1, face: 'lamp', body: luma(c[0]) > 0.3 ? 'cream' : 'gloss', frame: 0 }, ink(p, L.box, 2, c[1], 'lamp', (g) => drawLock(g, L, fx, { fill: c[1] }, c[1]))];
  slabBehind(s, r, u0, w, bw, y, h * 0.94, 'gloss', items); if (r() < 0.5 && s.rank > 0) items.push({ t: 'lamps', u: bw > 4 ? [p.u - bw * 0.24, p.u + bw * 0.24] : [p.u], y: y + h / 2 + 0.03, reach: 0.3, kind: 'bar', body: 'brass' });
  return { id: 'deco', items, font: pr.mf.f, tint: c[0] };
}

// ---- 10-13. letters standing off a panel or the wall -----------------------------------------------------------------------------------------------------------------
const field = (s: Shop, r: Rand, u0: number, w: number, body: Body | 'wall', k = 0.86): Item[] => (body === 'wall' ? [] : [{ t: 'slab', u: u0 + w / 2, y: s.y0 + (s.y1 - s.y0) * 0.5, w, h: (s.y1 - s.y0) * k, z: 0.02, d: 0.06, body }]);
const on = (s: Shop, u0: number, w: number, h: number, wall: boolean): Panel => ({ u: u0 + w / 2, y: s.y0 + (s.y1 - s.y0) * 0.49, w, h, z: wall ? 0.03 : 0.085 });
const faceKey = (f: Face) => `${f.f}${f.w ?? ''}${f.st ?? ''}${f.up ? 'u' : ''}`;
/** Small street number at the end of a plain front, as many shops have it. */
function numbered(items: Item[], s: Shop, r: Rand, p: Panel, L: Lock, c: string, face: FaceMat): void {
  const W = p.w * M, end = W - L.box[0] - L.box[2]; if (!s.number || r() > 0.2 || end < 1.1 * M) return;
  items.push(word(p, s.number, { f: 'archivo', w: 600 }, c, W - 0.36 * M, p.h * M * 0.5, 0.5 * M, 0.15 * M, face));
}
export function channel(s: Shop, r: Rand, u0: number, w: number): Made {
  const col = s.chain ? '#f6f3ea' : CHANNEL[weighed(r, OFTEN.channel)]!, wall = !s.chain && s.heritage > 0.5 && r() < 0.3, body: Body | 'wall' = wall ? 'wall' : s.chain ? pick(r, ['charcoal', 'black', 'bronze', 'grey'] as Body[]) : among(r, (luma(col) > 0.35 ? [['charcoal', 9], ['black', 11], ['bronze', 2], ['gloss', 3], ['navy', 2], ['walnut', 2], ['grey', 0.7]] : [['white', 8], ['black', 5], ['cream', 2], ['alu', 4], ['charcoal', 3]]) as [Body, number][]), bg = body === 'wall' ? '#2b2422' : bodyHex(body);
  const pr = pair(s.chain ? ['neutral'] : ['modern', 'bold', 'cheap', 'neutral', ...(r() < 0.22 ? (['script', 'fun'] as Mood[]) : [])], s.parts.main, r), mf: Face = pr.mf.f === 'poiret' ? { f: 'jost', w: 600, up: true, ls: 0.06 } : pr.mf, sub = small(s, r, 0.25), band = s.y1 - s.y0, h = clamp(band * 0.54, 0.36, 0.76), p = on(s, u0, w, h, wall), fc = contrast(col, bg) < 1.8 ? '#f6f3ea' : col, trim = luma(fc) > 0.6 ? pick(r, ['#2a2b2e', '#8a8c8f', '#f6f3ea']) : tone(fc, -0.45);
  const L = lockOn(s, p, { mf, sf: pr.sf.script ? S.arch : pr.sf }, sub, 0.15, 0.02), items = field(s, r, u0, w, body);
  items.push(ink({ ...p, z: wall ? 0.05 : p.z }, L.box, 3, trim, 'led', (g) => drawLock(g, L, { fill: vgrad([[0, tone(fc, 0.12)], [0.55, fc], [1, tone(fc, -0.05)]]), lines: [{ c: trim, w: 0.02 }] }, { fill: fc, lines: [{ c: fc, w: 0.012 }] }, fc), { d: 0.085, n: 4, ret: luma(fc) > 0.6 && r() < 0.35 ? 'light' : 'dark', key: `ch|${s.parts.main}|${s.parts.lead}|${faceKey(mf)}|${fc}|${trim}|${sub}|${Math.round(L.box[2] / 16)}` }));
  if (!wall) numbered(items, s, r, p, L, fc, 'led');
  return { id: 'channel', items, font: mf.f, tint: body === 'wall' ? fc : bg };
}
export function halo(s: Shop, r: Rand, u0: number, w: number): Made {
  const metal = pick(r, [['#c9ccd0', 'steel'], ['#d0a558', 'brass'], ['#1c1c1f', 'black'], ['#efece2', 'white']] as [string, string][]), black = metal[1] === 'black', body = pick(r, black ? (['cream', 'white', 'cream', 'pink'] as Body[]) : s.chain ? (['charcoal'] as Body[]) : (['charcoal', 'charcoal', 'charcoal', 'navy', 'forest'] as Body[])), paint = bodyHex(body), pr = pair(s.chain ? ['neutral', 'minimal'] : ['minimal', 'elegant', 'modern'], s.parts.main, r), sub = small(s, r, 0.3), h = clamp((s.y1 - s.y0) * 0.48, 0.32, 0.6), p = on(s, u0, w, h, false);
  const L = lockOn(s, p, pr, sub, 0.25, 0.03), thin = /poiret|cinzel|caslon|jost|mont/.test(pr.mf.f) ? 0.012 : 0.003, key = `${s.parts.main}|${s.parts.lead}|${faceKey(pr.mf)}|${sub}|${Math.round(L.box[2] / 16)}`, items = field(s, r, u0, w, body);
  // light on the panel, in two steps; painted in the panel's own colour so it only appears after dark
  const lit = (q: number): Fx => ({ fill: paint, lines: [{ c: paint, w: q }] }), sz = L.main[0]!.size, dk = black ? '' : 'dark';
  items.push(ink(p, L.box, sz * 0.2 + 3, paint, `glow${dk}far` as FaceMat, (g) => drawLock(g, L, lit(0.19), lit(0.34), paint), { key: `hc|${body}|${key}`, ppm: 36, d: 0 }));
  items.push(ink(p, L.box, sz * 0.1 + 3, paint, `glow${dk}` as FaceMat, (g) => drawLock(g, L, lit(0.085), lit(0.16), paint), { key: `hb|${body}|${key}`, ppm: 48, d: 0.005 }));
  items.push(ink(p, L.box, 2, metal[0], black || metal[1] === 'white' ? 'flat' : 'metal', (g) => drawLock(g, L, { fill: vgrad([[0, tone(metal[0], 0.22)], [0.5, metal[0]], [0.56, tone(metal[0], -0.18)], [1, tone(metal[0], 0.06)]]), lines: [{ c: metal[0], w: thin }] }, { fill: metal[0], lines: [{ c: metal[0], w: 0.012 }] }, metal[0]), { key: `ha|${metal[1]}|${key}`, z: 0.018, d: 0.04, n: 2, ret: black ? 'dark' : metal[1] === 'white' ? 'light' : 'metal' }));
  return { id: 'halo', items, font: pr.mf.f, tint: bodyHex(body) };
}
export function flatcut(s: Shop, r: Rand, u0: number, w: number): Made {
  const body: Body | 'wall' = !s.chain && s.heritage > 0.5 && r() < 0.25 ? 'wall' : s.chain ? pick(r, ['white', 'cream', 'charcoal', 'stone', 'black', 'grey', 'bronze'] as Body[]) : among(r, [['black', 16], ['charcoal', 15], ['white', 12], ['grey', 2.5], ['cream', 5], ['stone', 5], ['walnut', 6], ['cedar', 4], ['navy', 5], ['forest', 4], ['oxblood', 2], ['sage', 1.5], ['corten', 1.5], ['teal', 1], ['plum', 0.6]] as [Body, number][]), bg = body === 'wall' ? '#3a2822' : bodyHex(body), light = luma(bg) > 0.22;
  const col = s.chain ? (light ? '#17171a' : '#f4efe2') : pick(r, light ? ['#17171a', '#17171a', '#17171a', '#1f2f46', '#5a1c1f', '#20392d', '#2f2a26'] : ['#f4efe2', '#f4efe2', '#f4efe2', '#f4efe2', '#e9d4a0', '#d9dadc', '#f2c14a']), pr = pair(s.chain ? ['neutral', 'minimal'] : ['modern', 'neutral', 'elegant', 'heritage', 'minimal', ...(r() < 0.2 ? (['fun'] as Mood[]) : [])], s.parts.main, r), sub = small(s, r, 0.4), band = s.y1 - s.y0, h = clamp(band * 0.54, 0.34, 0.7), p = on(s, u0, w, h, body === 'wall');
  const L = lockOn(s, p, pr, sub, 0.2, 0.02), items = field(s, r, u0, w, body), lamps = r() < (s.heritage > 0.5 ? [0, 0.3, 0.5, 0.85, 1][s.rank]! : [0, 0.1, 0.25, 0.4, 0.5][s.rank]!);
  items.push(ink(p, L.box, 2, col, lamps ? 'lamp' : 'flat', (g) => drawLock(g, L, { fill: col, lines: [{ c: col, w: pr.mf.f === 'poiret' ? 0.018 : 0.002 }] }, { fill: col, lines: [{ c: col, w: 0.01 }] }, col), { key: `fc|${s.parts.main}|${s.parts.lead}|${faceKey(pr.mf)}|${col}|${sub}|${Math.round(L.box[2] / 16)}`, d: 0.035, n: 2, ret: luma(col) > 0.3 ? 'light' : 'dark' }));
  if (body !== 'wall') numbered(items, s, r, p, L, col, lamps ? 'lamp' : 'flat');
  if (lamps) { const lw = Math.max(L.box[2] / M, 1.6), top = p.y + p.h / 2 - L.box[1] / M; items.push(...(s.heritage > 0.5 ? goosenecks(s, p.u, lw, Math.max(p.y + band * 0.36, top + 0.2), 0.42, 'black') : s.rank > 0 ? [{ t: 'lamps', u: lw > 2.4 ? [p.u - lw / 4, p.u + lw / 4] : [p.u], y: Math.max(p.y + band * 0.36, top + 0.05), reach: 0.34, kind: 'bar', body: 'black' } as Item] : [])); }
  return { id: 'flatcut', items, font: pr.mf.f, tint: bg };
}
/** Contour-cut cabinet: the outline of the word is the shape of the box. */
export function cloud(s: Shop, r: Rand, u0: number, w: number): Made {
  const c = pick(r, [['#fbf7ea', '#c81f2a', '#1c1c1e'], ['#c81f2a', '#ffffff', '#5e0d12'], ['#17171a', '#ffd23c', '#c81f2a'], ['#ffd23c', '#1f2f6a', '#ffffff'], ['#0f6f74', '#ffffff', '#083c3f'], ['#ffffff', '#e8447a', '#5a1235'], ['#f07d1a', '#fff6df', '#6a2606'], ['#1d4f9c', '#ffffff', '#0b2450']] as [string, string, string][]), pr = pair(['script', 'fun', 'bold'], s.parts.main, r), band = s.y1 - s.y0, h = clamp(band * 0.8, 0.6, 1.02), body = pick(r, luma(c[0]) > 0.3 ? (['charcoal', 'black', 'bronze', 'gloss'] as Body[]) : (['white', 'cream', 'cedar'] as Body[])), p = on(s, u0, w, h, false);
  const L = lockOn(s, p, { mf: pr.mf, sf: S.arch }, undefined, 0.24, 0.12), sz = L.main[0]!.size, items = field(s, r, u0, w, body, 0.8);
  items.push(ink(p, L.box, sz * 0.16 + 2, c[2], 'cloud', (g) => { for (const q of [...L.main, ...L.small]) { const f = sz / q.size; put(g, q, { fill: c[0], lines: [{ c: c[2], w: 0.155 * f }, { c: c[0], w: 0.12 * f }] }); } for (const q of [...L.main, ...L.small]) put(g, q, { fill: c[1] }); }, { d: 0.11, n: 4, ret: 'dark', ppm: 92 }));
  return { id: 'cloud', items, font: pr.mf.f, tint: c[0] };
}
const MINIMAL: [Body, string][] = ([[14, 'black', '#f4efe2'], [11, 'white', '#17171a'], [10, 'charcoal', '#f4f1e8'], [2, 'grey', '#ffffff'], [3, 'cream', '#2d3a34'], [3, 'navy', '#f4efe2'], [2, 'forest', '#e9d8a8'], [2, 'charcoal', '#e9b64a'], [1, 'sage', '#f7f3e6'], [1, 'teal', '#f4efe2'], [1, 'yellow', '#1c1c1e'], [1, 'pink', '#4a1626'], [1, 'orange', '#fff5e2']] as [number, Body, string][]).flatMap(([n, b, c]) => Array.from({ length: n }, (): [Body, string] => [b, c]));
export function minimal(s: Shop, r: Rand, u0: number, w: number): Made {
  const c = pick(r, s.chain ? ([['white', '#232427'], ['charcoal', '#f4f1e8'], ['black', '#f4f1e8'], ['grey', '#ffffff'], ['cream', '#2b2a27'], ['bronze', '#f0e4c8']] as [Body, string][]) : MINIMAL);
  const pr = pair(s.chain ? ['neutral'] : ['minimal', 'neutral'], s.parts.main, r), h = clamp((s.y1 - s.y0) * 0.3, 0.2, 0.34), left = r() < 0.4, lower = !s.chain && r() < 0.35 && /grotesk|unbounded|archivo|jost/.test(pr.mf.f), mf: Face = lower ? { ...pr.mf, up: false, ls: 0 } : pr.mf, sub = small(s, r, 0.25), t: Shop = lower ? { ...s, parts: { ...s.parts, main: s.parts.main.toLowerCase() } } : s, p = on(s, u0, w, h + (sub ? 0.14 : 0.02), false);
  const L = lockOn(t, p, { mf, sf: pr.sf }, sub, 0.38, 0.01, { align: left ? -1 : 0 }), lit = r() < 0.5, items = field(s, r, u0, w, c[0], 0.9);
  items.push(ink(p, L.box, 2, c[1], lit && luma(c[1]) > 0.4 ? 'led' : 'flat', (g) => drawLock(g, L, { fill: c[1], ...(mf.f === 'poiret' ? { lines: [{ c: c[1], w: 0.017 }] } : {}) }, { fill: c[1] }, c[1]), { key: `mi|${t.parts.main}|${s.parts.lead}|${faceKey(mf)}|${c[1]}|${sub}|${left}|${Math.round(L.box[2] / 14)}`, ppm: 108, d: lit ? 0.03 : 0.012, n: lit ? 2 : 0, ret: 'dark' }));
  numbered(items, s, r, p, L, c[1], 'flat');
  return { id: 'minimal', items, font: mf.f, tint: bodyHex(c[0]) };
}
/** Fairground letters filled with lamp bulbs. */
const BULB = [['#7d1519', '#f6e6c4'], ['#15161a', '#f3d9a0'], ['#0f3d46', '#f8ecd0'], ['#efe3c6', '#b3261f'], ['#c98a1c', '#fff3d6']] as const;
export function bulbSign(s: Shop, r: Rand, u0: number, w: number, o?: Given): Made {
  const ci = o?.id ?? idx(r, BULB), c = o ? [o.pal.bg, o.pal.fg] as const : BULB[ci as number]!, band = s.y1 - s.y0, h = clamp(band * 0.78, 0.6, 1.05), y = s.y0 + band * 0.49, bw = Math.min(w, 5.8), p: Panel = { u: u0 + w / 2, y, w: bw, h, z: 0.19 }, f0 = pick(r, [{ f: 'anton', up: true, ls: 0.06 }, { f: 'alfa', up: true, ls: 0.04 }, { f: 'bungee', up: true, ls: 0.03 }] as Face[]), mf: Face = o ? o.mf : covers(f0.f, s.parts.main.toUpperCase()) ? f0 : { f: 'archivo', w: 900, up: true, ls: 0.05 }, sub = o ? o.sub : small(s, r, 0.6);
  const sheet = blank(`bulb|${ci}`, bw, h, c[0], (g, W, H, m, q) => { panel(g, W, H, c[0], m, q); g.strokeStyle = c[1]; g.lineWidth = 0.018 * m; g.strokeRect(0.05 * m, 0.05 * m, W - 0.1 * m, H - 0.1 * m); age(g, W, H, m, 0.45, q); }), L = lockOn(s, p, { mf, sf: S.osw }, sub, 0.22, h * 0.18, { subH: 0.15 }), sz = L.main[0]!.size, d = sz * 0.05, dark = tone(c[0], -0.6);
  const items: Item[] = [{ t: 'box', s: sheet, u: p.u, y, w: bw, h, z: 0.03, d: 0.16, face: 'lamp', body: luma(c[0]) > 0.3 ? 'cream' : 'black', frame: 0 }, ink(p, L.box, d + 2, dark, 'bulb', (g) => { drawLock(g, L, { fill: tone(c[1], -0.25), shade: { c: dark, dx: d, dy: d }, lines: [{ c: tone(c[0], -0.45), w: 0.02 }] }, { fill: c[1] }, c[1]); for (const k of L.main) bulbs(g, k, Math.max(6.2, sz * 0.125), Math.max(2, sz * 0.036), '#ffe9b0'); }, { ppm: 104, d: 0.05, n: 2, ret: 'dark' })];
  slabBehind(s, r, u0, w, bw, y, h * 0.9, 'black', items);
  return { id: 'bulb', items, font: mf.f, tint: c[0] };
}

// ---- 14. awnings -----------------------------------------------------------------------------------------------------------------------------------------
export interface Fabric { id: string; a: string; b?: string; stripe?: number; text: string }
export const FABRICS: Fabric[] = [
  { id: 'forest', a: '#1f4a35', text: '#f3ead2' }, { id: 'burgundy', a: '#6a1c26', text: '#f6e8cc' }, { id: 'navy', a: '#1c2f52', text: '#f5efe0' }, { id: 'black', a: '#1d1d20', text: '#f3eee0' }, { id: 'cream', a: '#e8dcc0', text: '#5a1f22' }, { id: 'red', a: '#b3242a', text: '#fff6e4' }, { id: 'royal', a: '#1f56a5', text: '#ffffff' }, { id: 'teal', a: '#1f7274', text: '#fdf5e2' }, { id: 'mustard', a: '#d39a27', text: '#2a1c12' }, { id: 'grey', a: '#6d7276', text: '#ffffff' }, { id: 'orange', a: '#cf5f22', text: '#fff4de' }, { id: 'green', a: '#2f8048', text: '#ffffff' },
  { id: 'st-red', a: '#b3242a', b: '#f4ecd9', stripe: 4, text: '#ffffff' }, { id: 'st-green', a: '#23573c', b: '#f1ead6', stripe: 4, text: '#ffffff' }, { id: 'st-navy', a: '#1f3560', b: '#f3eee0', stripe: 4, text: '#ffffff' }, { id: 'st-black', a: '#222225', b: '#efe9da', stripe: 4, text: '#ffffff' }, { id: 'st-yellow', a: '#e0a92c', b: '#f8f1de', stripe: 4, text: '#3a2a14' }, { id: 'st-teal', a: '#2a7f82', b: '#f4eedd', stripe: 5, text: '#ffffff' }, { id: 'st-pink', a: '#d98a92', b: '#fbf3e6', stripe: 5, text: '#4a1626' }, { id: 'pin-grey', a: '#a9a69c', b: '#5b5f5e', stripe: 9, text: '#26282a' }, { id: 'pin-wine', a: '#7a2430', b: '#d9c49a', stripe: 7, text: '#fff4de' },
];
/** Cloth in the colours of one house; never drawn by lot. */
export const HOUSE_FABRICS: Fabric[] = [{ id: 'market', a: '#1b4a3b', text: '#f0c43c' }];
/** Cloth for a shop, the usual colours most often. */
export const cloth = (r: Rand, ok: (f: Fabric) => boolean = () => true): Fabric => { const l = FABRICS.map((f, i) => [f, OFTEN.cloth[i] ?? 1] as const).filter(([f]) => ok(f)); return among(r, l); };
/** One metre of cloth: columns of the awning mesh repeat it, so stripes keep a constant width. */
export function fabricSprite(f: Fabric): Sprite {
  return spr(1, 1.35, 100, false, f.a, (g, W, H, q) => {
    g.fillStyle = f.a; g.fillRect(0, 0, W, H);
    if (f.b) { const n = f.stripe!; g.fillStyle = f.b; for (let i = 0; i < n; i++) g.fillRect(((i + (n > 6 ? 0.42 : 0.25)) / n) * W, 0, (W / n) * (n > 6 ? 0.16 : 0.5), H); }
    noise(g, 'grain', '#000000', 0.12, 0, 0, W, H, 0.6, q); noise(g, 'grain', '#ffffff', 0.08, 0, 0, W, H, 0.5, q); noise(g, 'streak', '#1c140c', 0.12, 0, 0, W, H, 0.6, q);
    const e = g.createLinearGradient(0, 0, 0, H); e.addColorStop(0, 'rgba(255,255,255,.1)'); e.addColorStop(0.45, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(24,18,10,.2)'); g.fillStyle = e; g.fillRect(0, 0, W, H);
  }, `fab|${f.id}`);
}
/** One metre of valance with scallops or a wave cut out below. */
export function valanceSprite(f: Fabric, edge: 'scallop' | 'wave' | 'band'): Sprite {
  if (edge === 'band') return spr(1, 0.26, 100, false, f.a, (g, W, H, q) => { // plain strip that carries the name on a striped awning
    g.fillStyle = f.a; g.fillRect(0, 0, W, H); g.fillStyle = f.b ?? f.text; g.fillRect(0, H * 0.05, W, H * 0.035); g.fillRect(0, H * 0.9, W, H * 0.035); noise(g, 'grain', '#000000', 0.12, 0, 0, W, H, 0.6, q);
  }, `val|${f.id}|${edge}`);
  return spr(1, 0.26, 100, true, f.a, (g, W, H, q) => {
    const n = edge === 'scallop' ? 4 : 2; g.beginPath(); g.moveTo(-2, 0); g.lineTo(W + 2, 0); g.lineTo(W + 2, H * 0.62); g.lineTo(W, H * 0.62);
    for (let i = n - 1; i >= 0; i--) { const x = (i / n) * W, k = W / n; if (edge === 'scallop') g.bezierCurveTo(x + k * 0.98, H * 1.12, x + k * 0.02, H * 1.12, x, H * 0.62); else { g.bezierCurveTo(x + k * 0.75, H * 0.62, x + k * 0.75, H * 0.96, x + k * 0.5, H * 0.96); g.bezierCurveTo(x + k * 0.25, H * 0.96, x + k * 0.25, H * 0.62, x, H * 0.62); } }
    g.lineTo(-2, H * 0.62); g.closePath(); g.save(); g.clip(); g.fillStyle = f.a; g.fillRect(0, 0, W, H);
    if (f.b) { const k = f.stripe!; g.fillStyle = f.b; for (let i = 0; i < k; i++) g.fillRect(((i + (k > 6 ? 0.42 : 0.25)) / k) * W, 0, (W / k) * (k > 6 ? 0.16 : 0.5), H); }
    noise(g, 'grain', '#000000', 0.12, 0, 0, W, H, 0.6, q); g.restore(); g.strokeStyle = f.b ? tone(f.a, -0.25) : mix(f.a, f.text, 0.75); g.lineWidth = 2.2; g.stroke();
  }, `val|${f.id}|${edge}`);
}
export function awningText(s: Shop, r: Rand, f: Fabric, w: number, val: number, big: boolean, slopeH = 0): Sprite {
  const col = f.text, pr = pair(big ? ['heritage', 'script', 'bold', 'elegant'] : ['neutral', 'heritage'], s.parts.main, r), name = s.parts.lead ? `${s.parts.lead} ${s.parts.main}` : s.parts.main;
  if (big) { const p: Panel = { u: 0, y: 0, w, h: slopeH, z: 0 }, L = lockOn(s, p, pr, small(s, r, 0.9), w * 0.09, 0.02); noteFont(pr.mf.f); return (ink(p, L.box, 2, col, 'print', (g) => drawLock(g, L, { fill: col }, { fill: col }, col)) as Extract<Item, { t: 'cut' }>).s; }
  const h = val * 0.5 * M, face: Face = pr.mf.script || pr.mf.f === 'gotisch' ? { f: 'jost', w: 600, up: true, ls: 0.14 } : pr.mf, text = name + (s.parts.sub && name.length + s.parts.sub.length < 26 ? ` ${s.parts.sub}` : ''), ff: Face = covers(face.f, text.toUpperCase()) ? face : { f: 'archivo', w: 700, up: true, ls: 0.08 };
  const k = fit(text, ff, Math.min(w * 0.86, 4.4) * M, h, 0.8), wM = k.w / M + 0.06, hM = val * 0.72;
  return spr(wM, hM, 108, true, col, (g, W, H) => { g.scale(W / (wM * M), W / (wM * M)); put(g, at(k, (wM * M) / 2, (H / W) * wM * M * 0.5), { fill: col }); });
}

// ---- 15. blades ---------------------------------------------------------------------------------------------------------------------------------------------
export type BladeItem = Extract<Item, { t: 'blade' }>;
export const BPM = 122;
/** Stack a name into 1-3 lines filling w × h. */
export function stackRuns(t: string, f: Face, w: number, h: number, maxLines = 3): Run[] {
  const words = t.split(' '), opts: string[][] = [[t]];
  if (words.length > 1 && maxLines > 1) for (let i = 1; i < words.length; i++) { opts.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]); if (maxLines > 2) for (let j = i + 1; j < words.length; j++) opts.push([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]); }
  let best: Run[] = [], score = -1;
  for (const o of opts) {
    const n = o.length, lh = h / (n + (n - 1) * 0.3), rs = o.map((l) => fit(l, f, w, lh, 0.85)), sz = Math.min(...rs.map((q) => q.size)), eq = rs.map((q) => resize(q, Math.min(q.size, sz * 1.25)));
    const area = eq.reduce((a, q) => a + q.w * q.cap, 0) * (o.some((l) => /^(&|and|of|the|on|de|du|la|\+)$/i.test(l)) ? 0.6 : 1); if (area > score) { score = area; best = eq; }
  }
  const tot = best.reduce((a, q) => a + q.cap, 0), n = best.length, gap = n > 1 ? Math.min((h - tot) / (n - 1), (tot / n) * 0.5) : 0; let y = (h - tot - gap * (n - 1)) / 2;
  return best.map((q) => { const o = at(q, w / 2, y + q.cap / 2); y += q.cap + gap; return o; });
}
export const shift = (rs: Run[], dx: number, dy: number) => rs.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy }));

export function bladePanel(s: Shop, r: Rand, u: number, y: number): BladeItem {
  const pal = s.chain ? pick(r, P('#26282c #f4f1e8 #9a9ca0 black\n#ecebe5 #2a2b2e #8a8b8d alu\n#3d3631 #f1e6d0 #b8a27c bronze')) : BOARD[weighed(r, OFTEN.board)]!, w = range(r, 0.62, 0.8), h = w * pick(r, [0.72, 0.86, 1, 1.25]), t = s.parts.main, pr = pair(s.chain ? ['neutral'] : ['heritage', 'pub', 'elegant', 'bold', 'fun'], t, r), sub = small(s, r, 0.6), bk = pick(r, ['pin', 'double', 'none', 'notch', 'none', 'none'] as BorderKind[]), ic = s.real ? undefined : ICON[s.sub], useIcon = !!ic && r() < 0.6 && h > w * 0.8, sf = sfFor(pr.sf.script ? S.jost : pr.sf, sub), shade = r() < 0.3;
  const sp = spr(w, h, BPM, false, pal.bg, (g, W, H, q) => {
    const m = BPM; panel(g, W, H, pal.bg, m, q); const b = border(g, W, H, m, bk, pal.ac), x = b + 0.035 * m; let y0 = b + 0.05 * m, y1 = H - y0;
    if (useIcon) { const k = (y1 - y0) * 0.44; icon(g, ic, W / 2, y0 + k / 2, k, pal.ac); y0 += k + 0.04 * m; }
    if (sub) { const sr = at(fit(sub, sf, W - 2 * x, Math.max(8, H * 0.075), 0.7), W / 2, y1 - H * 0.045); put(g, sr, { fill: readable(pal.ac, pal.bg, 3) }); y1 = sr.y - sr.cap - 0.045 * m; }
    for (const k of shift(stackRuns(forFace(t, pr.mf), pr.mf, W - 2 * x, y1 - y0), x, y0)) put(g, k, { fill: pal.fg, ...(shade ? { shade: { c: tone(pal.bg, -0.5), dx: k.size * 0.05, dy: k.size * 0.05 } } : {}) }); age(g, W, H, m, 0.55, q);
  }, s.chain ? `bp|${t}|${pal.bg}|${pr.mf.f}|${Math.round(h / w * 10)}` : undefined);
  return { t: 'blade', s: sp, u, y, w, h, d: 0.05, shape: 'rect', face: 'lamp', body: pal.body, hang: pick(r, ['arm', 'scroll', 'arm'] as const), gap: 0.14 };
}
export function bladeRound(s: Shop, r: Rand, u: number, y: number): BladeItem {
  const pal = BOARD[weighed(r, OFTEN.board)]!, D = range(r, 0.64, 0.8), ic = s.real ? undefined : ICON[s.sub], t = s.parts.main, pr = pair(['heritage', 'elegant', 'fun', 'bold'], t, r), around = t.length <= 22 && t.length >= 5 && r() < 0.6, sub = (s.parts.sub ?? tagline(s, r) ?? s.street.replace(/ (Street|Avenue|Road).*$/, '')).toUpperCase(), nr = s.number || t[0]!.toUpperCase();
  const sp = spr(D, D, BPM, true, pal.bg, (g, W, _H, q) => {
    const m = BPM, R = W / 2; g.save(); g.beginPath(); g.arc(R, R, R - 0.5, 0, 7); g.clip(); panel(g, W, W, pal.bg, m, q); g.strokeStyle = pal.ac; g.lineWidth = 0.016 * m; g.beginPath(); g.arc(R, R, R - 0.034 * m, 0, 7); g.stroke();
    if (around) {
      g.lineWidth = 0.011 * m; g.beginPath(); g.arc(R, R, R * 0.6, 0, 7); g.stroke(); const f: Face = { f: covers('jost', t.toUpperCase() + sub) ? 'jost' : 'archivo', w: 700, up: true, ls: 0.1 }, rad = R * 0.68, z1 = arcFit(t, f, rad, 2.9, R * 0.185), z2 = arcFit(sub, f, rad, 1.9, R * 0.14);
      arcText(g, t, f, z1, R, R, rad, -Math.PI / 2, false, pal.fg); if (sub.length < 20) arcText(g, sub, f, z2, R, R, rad + z2 * 0.72, Math.PI / 2, true, readable(pal.ac, pal.bg, 2.6));
      if (ic) icon(g, ic, R, R, R * 0.74, pal.fg); else put(g, at(fit(nr, pr.mf.script ? { f: 'playfair', w: 900 } : pr.mf, R * 0.86, R * 0.46), R, R), { fill: pal.fg });
    } else {
      for (const k of shift(stackRuns(forFace(t, pr.mf), pr.mf, R * 1.44, R * (sub ? 0.86 : 1.05)), R * 0.28, R * (sub ? 0.46 : 0.47))) put(g, k, { fill: pal.fg });
      if (sub) put(g, at(fit(sub, S.jost, R * 0.98, R * 0.12, 0.7), R, R * 1.52), { fill: readable(pal.ac, pal.bg, 2.6) }); star(g, R, R * 0.27, R * 0.075); g.fillStyle = pal.ac; g.fill();
    }
    age(g, W, W, m, 0.5, q); g.restore();
  });
  return { t: 'blade', s: sp, u, y, w: D, h: D, d: 0.05, shape: 'round', face: 'lamp', body: pal.body, hang: pick(r, ['arm', 'scroll'] as const), gap: 0.12 };
}
const ENAMEL = [['#f4f1e6', '#1d3f8f', '#1d3f8f'], ['#c3202a', '#ffffff', '#ffffff'], ['#1d3f8f', '#ffffff', '#ffd23c'], ['#0f5a3a', '#f7f2e0', '#f7f2e0'], ['#f2c230', '#1b1b1d', '#c3202a'], ['#17171a', '#f7f2e0', '#e0562a']] as const;
export function bladeEnamel(s: Shop, r: Rand, u: number, y: number): BladeItem {
  const ci = idx(r, ENAMEL), c = ENAMEL[ci]!, trade = (s.real ? PLAINLY[s.type as keyof typeof PLAINLY] : TAG[s.sub][0]) ?? 'Open', t = r() < (s.real ? 0.35 : 0.6) && !s.chain ? trade : s.parts.main, generic = t === trade, w = 0.66, ai = idx(r, [0, 0, 0]), h = w * [0.62, 0.74, 0.88][ai]!, ic = ICON[s.sub], withI = !!ic && generic && ai > 0, f0 = pair(['bold', 'cheap', 'neutral'], t, r).mf, f: Face = f0.script ? { f: 'archivo', w: 800, up: true } : f0;
  const sp = spr(w, h, BPM, false, c[0], (g, W, H, q) => {
    const m = BPM; panel(g, W, H, c[0], m, q, 0.4); g.strokeStyle = c[2]; g.lineWidth = 0.02 * m; rr(g, 0.026 * m, 0.026 * m, W - 0.052 * m, H - 0.052 * m, 0.04 * m); g.stroke(); let y0 = 0.09 * m; const x = 0.075 * m;
    if (withI) { const k = H * 0.42; icon(g, ic, W / 2, y0 + k / 2 - 0.01 * m, k, c[1]); y0 += k + 0.02 * m; }
    for (const k of shift(stackRuns(t, f, W - 2 * x, H - y0 - 0.09 * m, 2), x, y0)) put(g, k, { fill: c[1] });
    for (let i = 0; i < 5; i++) { const a = q() * W, b = q() < 0.5 ? q() * 0.05 * m : H - q() * 0.05 * m, R = range(q, 0.8, 0.02 * m); g.fillStyle = '#4a2a1a'; g.beginPath(); g.ellipse(a, b, R * 1.4, R, q() * 3, 0, 7); g.fill(); g.fillStyle = '#1c1512'; g.beginPath(); g.ellipse(a, b, R * 0.8, R * 0.6, 0, 0, 7); g.fill(); }
    const sh = g.createLinearGradient(0, 0, W, H); sh.addColorStop(0, 'rgba(255,255,255,.16)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  }, generic ? `en|${t}|${ci}|${ai}` : undefined);
  return { t: 'blade', s: sp, u, y, w, h, d: 0.03, shape: 'rect', face: 'paint', body: luma(c[0]) > 0.3 ? 'white' : 'black', hang: 'flange', gap: 0.06 };
}
export function bladeBox(s: Shop, r: Rand, u: number, y: number, zh: boolean): BladeItem {
  const pal = zh ? ZHP[weighed(r, OFTEN.zh)]! : s.chain ? pick(r, PLAIN) : LIGHT[weighed(r, OFTEN.light)]!, w = range(r, 0.66, 0.82), h = w * pick(r, [0.8, 1, 1.3, 1.5]), t = s.parts.main, z = zh ? zhLine(s, r).split(' ')[0]!.slice(0, 6) : '', f = pair(s.chain ? ['neutral'] : ['cheap', 'bold'], t, r).mf, sub = small(s, r, 0.8), zf = zh ? zhFace(z, r) : ZF[0]!, ic = s.real || zh ? undefined : ICON[s.sub], ef: Face = CJK.test(t) || f.script ? { f: 'archivo', w: 800, st: 'condensed', up: true } : f, en = CJK.test(t) ? (TAG[s.sub][0] ?? 'Open') : t;
  const sp = spr(w, h, BPM * 0.92, false, pal.bg, (g, W, H, q) => {
    const m = BPM * 0.92; acrylic(g, W, H, pal.bg, m, q, s.chain ? 0.1 : 0.5); const x = 0.07 * m; let y0 = x, y1 = H - x;
    if (zh) { const hz = (y1 - y0) * 0.5, lines = z.length > 3 ? [z.slice(0, Math.ceil(z.length / 2)), z.slice(Math.ceil(z.length / 2))] : [z]; lines.forEach((l, i) => put(g, at(fit(l, zf, W - 2 * x, (hz / lines.length) * 0.9, 0.9), W / 2, y0 + (hz * (i + 0.5)) / lines.length), { fill: pal.fg })); y0 += hz + 0.04 * m; }
    else if (sub) { const fh = H * 0.17; g.fillStyle = pal.ac; g.fillRect(0, H - fh, W, fh); put(g, at(fit(sub, { ...S.archN, ls: 0.04 }, W - 1.4 * x, fh * 0.48, 0.7), W / 2, H - fh / 2), { fill: readable(pal.bg, pal.ac, 2.6) }); y1 = H - fh - 0.04 * m; }
    if (ic && h > w) { const k = (y1 - y0) * 0.42; icon(g, ic, W / 2, y0 + k / 2, k, pal.ac); y0 += k + 0.04 * m; }
    for (const k of shift(stackRuns(en, ef, W - 2 * x, y1 - y0), x, y0)) put(g, k, { fill: zh ? readable(pal.ac, pal.bg, 2.4) : pal.fg });
  }, s.chain ? `bb|${t}|${pal.bg}|${f.f}|${Math.round((h / w) * 10)}` : undefined);
  return { t: 'blade', s: sp, u, y, w, h, d: 0.17, shape: 'rect', face: 'acrylic', body: 'alu', hang: 'arm', gap: 0.1 };
}
/** Tall projecting sign on the storeys above: stacked letters, or Chinese set vertically. */
export function bladeTall(s: Shop, r: Rand, u: number, y0: number, maxH: number, zh: boolean): BladeItem | null {
  const z = zh ? zhLine(s, r).replace(/\s/g, '') : '', word = zh ? z.slice(0, 6) : ([s.parts.main, s.real ? '' : (TAG[s.sub][0] ?? '').split(/[ ·&]/)[0]!, s.kind === 'hotel' ? 'Hotel' : ''].map((t) => t.toUpperCase().replace(/[^A-ZÀ-Ý0-9&']/g, '')).filter((t) => t.length >= 3 && t.length <= 9)[0] ?? '');
  const n = [...word].length; if (n < 2) return null;
  const style = zh ? 'box' : pick(r, ['neon', 'box', 'bulb', 'paint']), w = zh ? range(r, 0.8, 1) : range(r, 0.7, 0.92), cell = zh ? w * 0.8 : w * 0.68, foot = zh ? 0.5 : 0.35, h = Math.min(maxH, cell * n + foot + 0.3); if (h < 1.5) return null;
  const pal = pick(r, zh ? ZHP : style === 'box' ? LIGHT : BOARD.filter((b) => luma(b.bg) < 0.12)), f0 = zh ? zhFace(word, r) : pick(r, [{ f: 'anton', up: true }, { f: 'bebas', up: true }, { f: 'righteous', up: true }, { f: 'alfa', up: true }, { f: 'limelight', up: true }, { f: 'archivo', w: 900, up: true }] as Face[]), f: Face = covers(f0.f, word) ? f0 : { f: 'archivo', w: 900, up: true }, nc = pick(r, NEON), en = zh ? (CJK.test(s.parts.main) ? '' : s.parts.main) : (s.parts.sub ?? ''), m = 62;
  const sp = spr(w, h, m, false, pal.bg, (g, W, H, q) => {
    if (style === 'box') acrylic(g, W, H, pal.bg, m, q, 0.5); else panel(g, W, H, pal.bg, m, q);
    const p = 0.055 * m; g.strokeStyle = pal.ac; g.lineWidth = 0.02 * m; rr(g, p, p, W - 2 * p, H - 2 * p, 0.05 * m); g.stroke(); const y1 = H - (en ? foot * m : 0.15 * m), ch = (y1 - 0.15 * m) / n;
    // one size for the whole column, set by its widest letter
    const rs = [...word].map((c) => fit(c, f, W * (zh ? 0.76 : 0.68), ch * (zh ? 0.86 : 0.8), 0.9)), sz = Math.min(...rs.map((k) => k.size));
    rs.forEach((k0, i) => { const k = at(resize({ ...k0, w: k0.w / k0.sx, l: k0.l / k0.sx, sx: 1 }, sz), W / 2, 0.15 * m + (i + 0.5) * ch); if (style === 'neon') { put(g, k, { fill: alpha(nc, 0.16) }); neonText(g, k, nc, 0.032 * m, 4, true); } else { put(g, k, { fill: pal.fg, ...(style === 'paint' ? { shade: { c: pal.ac, dx: sz * 0.05, dy: sz * 0.05 } } : {}) }); if (style === 'bulb') bulbs(g, k, Math.max(5.5, sz * 0.13), Math.max(1.8, sz * 0.036)); } });
    if (en) { g.fillStyle = pal.ac; g.fillRect(p * 1.6, y1, W - 3.2 * p, 1.5); for (const k of shift(stackRuns(en, { f: 'archivo', w: 800, st: 'condensed', up: true }, W - 3.4 * p, H - y1 - 1.8 * p, 3), 1.7 * p, y1 + p * 0.55)) put(g, k, { fill: readable(pal.ac, pal.bg, 2.4) }); }
    if (style !== 'box') age(g, W, H, m, 0.5, q);
  });
  return { t: 'blade', s: sp, u, y: y0 + h / 2, w, h, d: 0.2, shape: 'rect', face: style === 'box' ? 'acrylic' : style === 'neon' ? 'neonback' : style === 'bulb' ? 'bulb' : 'lamp', body: style === 'box' ? 'alu' : pal.body, hang: 'mast', gap: 0.16 };
}

// ---- 16. theatre marquee, entrance canopy, brass plate ------------------------------------------------------------------------------------------------------------------------
const SHOWS = [['TONIGHT 8 PM', 'LIVE ON STAGE'], ['OPENING FRIDAY', 'TICKETS AT THE DOOR'], ['MATINEE SUNDAY 2 PM', 'ONE NIGHT ONLY'], ['HELD OVER 4TH WEEK', 'WED THRU SUN'], ['NEW COMEDY 9 PM', 'DOORS AT 8']];
export function marquee(s: Shop, r: Rand, u0: number, w: number): Made {
  const c = pick(r, ['#8f1a20', '#17171a', '#12384a']), mw = Math.min(w - 0.3, 7), h = clamp(s.y1 - s.y0, 0.85, 1.25), proj = 1.7, si = idx(r, SHOWS), show = SHOWS[si]!, main = s.parts.main, f = pick(r, [{ f: 'limelight', up: true, ls: 0.04 }, { f: 'anton', up: true, ls: 0.05 }, { f: 'righteous', up: true, ls: 0.03 }] as Face[]), ff: Face = covers(f.f, main.toUpperCase()) ? f : { f: 'archivo', w: 900, up: true, ls: 0.04 };
  const face = (name: boolean) => (g: G, W: number, H: number, q: Rand) => {
    const m = 100; panel(g, W, H, c, m, q); const top = name ? H * 0.42 : H * 0.12; g.fillStyle = '#fbf6e6'; g.fillRect(0.12 * m, top, W - 0.24 * m, H - top - 0.12 * m);
    const rows = name ? show : ['LIVE', 'ON', 'STAGE'], rh = (H - top - 0.12 * m) / rows.length; for (let i = 1; i < rows.length; i++) { g.fillStyle = 'rgba(80,70,60,.4)'; g.fillRect(0.12 * m, top + rh * i, W - 0.24 * m, 1.3); }
    rows.forEach((t, i) => put(g, at(fit(t, { f: 'bebas', up: true, ls: 0.09 }, W - 0.5 * m, rh * 0.68, 0.8), W / 2, top + rh * (i + 0.5)), { fill: i % 2 ? '#b3202a' : '#17171a' }));
    if (name) put(g, at(fit(main, ff, W - 0.7 * m, H * 0.25, 0.85), W / 2, H * 0.225), { fill: '#fff3cf', lines: [{ c: tone(c, -0.5), w: 0.03 }] });
    g.fillStyle = '#fff1c9'; for (let x = 0.055 * m; x < W; x += 0.105 * m) for (const y of [0.05 * m, H - 0.05 * m]) { g.beginPath(); g.arc(x, y, 0.022 * m, 0, 7); g.fill(); } for (let y = 0.15 * m; y < H - 0.1 * m; y += 0.105 * m) for (const x of [0.055 * m, W - 0.055 * m]) { g.beginPath(); g.arc(x, y, 0.022 * m, 0, 7); g.fill(); }
  };
  return { id: 'marquee', items: [{ t: 'marquee', u: u0 + w / 2, w: mw, y: s.y0 + h / 2 + 0.05, proj, h, s: spr(mw, h, 100, false, c, face(true)), side: spr(proj - 0.02, 1.05, 80, false, c, (g, W, H, q) => { g.scale(0.8, 0.8); face(false)(g, W / 0.8, H / 0.8, q); }, `mq|${c}`), body: c === '#17171a' ? 'black' : c === '#8f1a20' ? 'red' : 'navy' }], font: ff.f, tint: c };
}
export function canopyText(s: Shop, r: Rand, w: number, h: number, dark: boolean): { s: Sprite; face: FaceMat } {
  const lit = dark && r() < 0.65, col = !dark ? '#1c1d20' : lit ? '#fbf4e2' : '#d9dadc', f = pair(['minimal', 'elegant', 'neutral'], s.parts.main, r).mf, name = (s.parts.lead ? `${s.parts.lead} ` : '') + s.parts.main + (s.parts.sub && s.parts.sub.length < 14 ? ` ${s.parts.sub}` : ''), ff: Face = f.f === 'poiret' || f.script || !covers(f.f, setCase(name, f)) ? { f: 'jost', w: 600, up: true, ls: 0.16 } : f;
  const k = fit(name, ff, Math.min(w * 0.84, 4) * M, h * 0.6 * M, 0.82), wM = k.w / M + 0.05, hM = (k.a + k.d) / M + 0.05; noteFont(ff.f);
  return { s: spr(wM, hM, 106, true, col, (g, W) => { const q = W / (wM * M); g.scale(q, q); put(g, { ...k, x: 2.5, y: 2.5 + k.a }, { fill: col, lines: [{ c: col, w: 0.006 }] }); }, `cn|${name}|${faceKey(ff)}|${col}|${Math.round(k.size)}`), face: lit ? 'led' : dark ? 'metal' : 'flat' };
}
export function plaque(s: Shop, r: Rand): Sprite {
  const brass = r() < 0.55, c = brass ? '#b98d43' : '#c4c7ca', dark = brass ? '#2a1c0c' : '#1e2022', f = pair(['elegant', 'minimal'], s.parts.main, r).mf, ff: Face = f.script || f.f === 'poiret' ? { f: 'cinzel', w: 700, up: true, ls: 0.04 } : f, sub = s.parts.sub ?? tagline(s, r), m = 170;
  return spr(0.52, 0.34, m, false, c, (g, W, H, q) => { brushed(g, W, H, c, m, q); g.strokeStyle = dark; g.lineWidth = 1; g.strokeRect(0.02 * m, 0.02 * m, W - 0.04 * m, H - 0.04 * m); if (s.number) put(g, at(fit(s.number, { f: 'dmserif' }, W * 0.5, H * 0.2), W / 2, H * 0.21), { fill: dark }); for (const k of shift(stackRuns(s.parts.main, covers(ff.f, setCase(s.parts.main, ff)) ? ff : { f: 'archivo', w: 600 }, W * 0.82, H * 0.3, 2), W * 0.09, H * 0.38)) put(g, k, { fill: dark }); if (sub) put(g, at(fit(sub, { ...S.jost, ls: 0.1 }, W * 0.8, H * 0.08, 0.7), W / 2, H * 0.82), { fill: dark }); screws(g, W, H, m * 0.6, 0.035 * m, 2); });
}

/** House number for the glass over the door: white or gold letters, about 15 cm high. */
export function doorNumber(no: string, old: boolean, seed: number): Sprite & { style: string } {
  const style = old ? (seed % 3 === 0 ? 'gold' : 'serif') : seed % 4 === 0 ? 'thin' : 'plain', f: Face = style === 'gold' || style === 'serif' ? { f: 'dmserif' } : style === 'thin' ? { f: 'jost', w: 500 } : { f: 'archivo', w: 700 }, c = style === 'gold' ? '#d8b062' : '#f4f3ee', m = 130, k = fit(no, f, 0.8 * m, 0.145 * m), w = k.w / m + 0.03, h = 0.19;
  return { ...spr(w, h, m, true, c, (g, W, H) => put(g, at(k, W / 2, H / 2), { fill: c }), `nr|${no}|${style}`), style };
}
