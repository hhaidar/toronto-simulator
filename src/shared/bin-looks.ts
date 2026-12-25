/**
 * The City's bins. All of them are called 'bin' in streets.json, which is all that people, dogs and raccoons ask for; the fifth number of an entry says
 * which one stands there, in the order of this list, and without a number it is the first. tools/data/bins.ts gives them out.
 */
export const BIN_LOOKS = ['bin', 'bin_steel', 'bin_pedal', 'bin_park'] as const;
export type BinLook = (typeof BIN_LOOKS)[number];
export const isBin = (id: string): id is BinLook => (BIN_LOOKS as readonly string[]).includes(id);
/** They are wider than deep: how far left and right of the middle a second and a third circle keep walkers out, and how wide all three are. */
export const BIN_SPAN: Record<BinLook, readonly [aside: number, r: number]> = { bin: [0.42, 0.28], bin_steel: [0.42, 0.28], bin_pedal: [0.4, 0.31], bin_park: [0.41, 0.38] };
/** Years in the sun and the salt make them paler or darker by a little; the plastic one comes in charcoal and, less often, in light grey with a green lid. `a`, `b`: 0..1 by place. */
export function binTone(id: BinLook, a: number, b: number): [number, number, number] {
  const w = 0.86 + 0.14 * a; return id === 'bin_pedal' && b < 0.7 ? [0.25 * w, 0.235 * w, 0.245 * w] : [w, w, w * (0.975 + 0.025 * b)];
}
