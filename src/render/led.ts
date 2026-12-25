/**
 * Running lines of lights, five by seven dots a letter: the canopy of the TIFF Lightbox. The words are packed for the shader here, four columns of dots in
 * a number, the top dot in the lowest bit; tickerAt() in hall.wgsl lets them run.
 */
export const DOTS: Record<string, string> = {
  A: '7e1111117e', B: '7f49494936', C: '3e41414122', D: '7f4141221c', E: '7f49494941', F: '7f09090901', G: '3e4149497a', H: '7f0808087f', I: '417f41', J: '2040413f01', K: '7f08142241', L: '7f40404040', M: '7f020c027f', N: '7f0408107f', O: '3e4141413e', P: '7f09090906',
  Q: '3e4151215e', R: '7f09192946', S: '4649494931', T: '01017f0101', U: '3f4040403f', V: '1f2040201f', W: '3f4038403f', X: '6314081463', Y: '0708700807', Z: '6151494543', 0: '3e5149453e', 1: '427f40', 2: '4261514946', 3: '2141454b31', 4: '1814127f10', 5: '2745454539', 6: '3c4a494930',
  7: '0171090503', 8: '3649494936', 9: '064949291e', ':': '3636', '.': '6060', ',': '5030', "'": '0503', '&': '3649552250', '-': '08080808', '*': '081c3e1c08', '(': '1c2241', ')': '41221c', ' ': '000000',
};
export function ledWgsl(text: string): string {
  const cols = [...text].flatMap((c) => { const h = DOTS[c]; if (!h) throw new Error(`no dots for "${c}"`); return [...h.match(/../g)!.map((q) => parseInt(q, 16)), 0]; }), n = Math.ceil(cols.length / 4);
  return `const LED_COLS: u32 = ${cols.length}u;\nconst LED_DOTS = array<u32, ${n}>(${Array.from({ length: n }, (_, i) => `${[0, 1, 2, 3].reduce((s, k) => (s | ((cols[i * 4 + k] ?? 0) << (8 * k))) >>> 0, 0)}u`).join(', ')});`;
}
