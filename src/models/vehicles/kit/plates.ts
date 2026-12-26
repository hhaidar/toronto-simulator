/** Letters for number plates, as the shader reads them (src/render/wgsl/plates.wgsl). Strokes come from the same table as the lettering on lorries. */
import { GLYPH } from './glyphs.ts';

/** Codes: 0 a gap, 1–10 the digits, 11–36 the letters, 37 an E with its accent. */
const code = (c: string): number => (c === ' ' ? 0 : c === 'É' ? 37 : c <= '9' ? 1 + Number(c) : 11 + c.charCodeAt(0) - 65);
/** Five letters to a number, up to twenty to a word. */
const word = (s: string): string => { const w = [0, 0, 0, 0]; [...s].forEach((c, i) => { w[Math.floor(i / 5)]! |= code(c) << ((i % 5) * 6); }); return `vec4u(${w.map((v) => (v >>> 0) + 'u').join(', ')})`; };
/** Up to eight strokes on a grid of 16 × 16, two to a number. */
const strokes = (l: number[][]): string => { const w = [0, 0, 0, 0]; l.forEach(([a, b, c, d], i) => { const x = (v: number) => Math.round((v / 0.6) * 15), y = (v: number) => Math.round(v * 15); w[i >> 1]! |= (x(a!) | (y(b!) << 4) | (x(c!) << 8) | (y(d!) << 12)) << ((i & 1) * 16); }); return `vec4u(${w.map((v) => (v >>> 0) + 'u').join(', ')})`; };

/** What stands above and below the number; the order is that of `plateAt`. */
const WORDS: [above: string, below: string][] = [['ONTARIO', 'YOURS TO DISCOVER'], ['QUÉBEC', 'JE ME SOUVIENS'], ['NEW YORK', 'EMPIRE STATE'], ['MICHIGAN', 'GREAT LAKES'], ['ALBERTA', 'WILD ROSE COUNTRY'], ['MANITOBA', 'FRIENDLY'], /** electric cars */ ['ONTARIO', 'GREEN VEHICLE']];
/** No vowels, so that chance spells nothing. */
const LETTERS = 'BCDFHJKLMNPRSTVWXZ';

export function platesWgsl(): string {
  const all: [string, number[][]][] = [...Object.entries(GLYPH), ['É', [[0.55, 0.78, 0.05, 0.78], [0.05, 0.78, 0.05, 0], [0.05, 0, 0.55, 0], [0.05, 0.4, 0.45, 0.4], [0.24, 0.9, 0.44, 1]]]];
  return `const PURRARI = ${word('PURRARI')};
fn glyphAt(c: u32) -> vec4u { switch (c) { ${all.map(([c, l]) => `case ${code(c)}u: { return ${strokes(l)}; }`).join(' ')} default: { return vec4u(0u); } } }
fn plateWord(k: u32) -> vec4u { switch (k) { ${WORDS.flat().map((s, i) => `case ${i}u: { return ${word(s)}; }`).join(' ')} default: { return ${word(LETTERS)}; } } }
fn plateLen(k: u32) -> f32 { switch (k) { ${WORDS.flat().map((s, i) => `case ${i}u: { return ${s.length}.0; }`).join(' ')} default: { return ${LETTERS.length}.0; } } }`;
}
