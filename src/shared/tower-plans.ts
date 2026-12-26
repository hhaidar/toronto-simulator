/**
 * Plans of towers that both their walls (tools/data/buildings-shapes.ts) and what is mounted on them (src/models/landmarks/tower-tops.ts) are made from,
 * measured in the City's 3-D models to a decimetre or two. World metres; corners run north-west, south-west, south-east, north-east.
 */
export type Plan = readonly (readonly [x: number, z: number])[];
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Corners joined by arcs: each one may say how far the side after it swells out, and into how many walls that is cut. */
export const swell = (...p: (readonly [x: number, z: number, out?: number, cuts?: number])[]): [number, number][] => p.flatMap(([x0, z0, out = 0, cuts = 4], i): [number, number][] => {
  if (!out) return [[x0, z0]]; const [x1, z1] = p[(i + 1) % p.length]!, L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, R = ((L * L) / 4 + out * out) / (2 * out), half = Math.asin(L / 2 / R);
  return Array.from({ length: cuts }, (_, k) => { const a = half * ((2 * k) / cuts - 1), u = L / 2 + R * Math.sin(a), d = R * Math.cos(a) - R + out; return [r2(x0 + tx * u - tz * d), r2(z0 + tz * u + tx * d)]; });
});
/** A shaft that swells or tapers: its plan at any height, run smoothly through the plans measured at a few. */
export const through = (...m: (readonly [y: number, plan: Plan])[]) => (y: number): [number, number][] => {
  const share = m.map(([a], i) => m.reduce((q, [b], j) => (j === i ? q : (q * (y - b)) / (a - b)), 1)), at = (k: number, c: 0 | 1) => m.reduce((sum, [, plan], i) => sum + plan[k]![c] * share[i]!, 0);
  return m[0]![1].map((_, k) => [at(k, 0), at(k, 1)]);
};
/** Corners `w` metres before and after some of the corners of a plan. */
export const flanked = (plan: Plan, at: readonly number[], w: number): [number, number][] => plan.flatMap(([x, z], i): [number, number][] => {
  if (!at.includes(i)) return [[x, z]]; const to = (j: number): [number, number] => { const [a, b] = plan[(j + plan.length) % plan.length]!, t = Math.min(0.96, w / Math.hypot(a - x, b - z)); return [x + (a - x) * t, z + (b - z) * t]; }; return [to(i - 1), [x, z], to(i + 1)];
});

/** TD Terrace, Front Street: the line its top falls along from west to east, and where its south and north side stand at a height above 92 m, their widest place. */
export const TERRACE: readonly (readonly [x: number, y: number])[] = [[-362.4, 232], [-361.4, 236.2], [-359.6, 238.8], [-356.6, 240], [-352.5, 240], [-346, 238], [-337.5, 233.6], [-329, 228.2], [-321.5, 222.2], [-315.6, 215.8], [-311.2, 208.8], [-308.2, 201], [-306.2, 192]];
export const terraceSide = (y: number, south: boolean): number => r2(south ? 132.7 - (y - 92) * 0.0189 : 88 + (y - 92) * 0.0203);

/** SkyTower: a barrel, widest at two thirds of its height. */
export const SKY = through(
  [32, [[347.9, 495.9], [341.8, 498], [338.8, 508.5], [339.3, 520.5], [343.1, 531], [350.4, 532.6], [354.9, 532.4], [361, 530.3], [364, 519.3], [363.6, 508.1], [359.4, 497.3], [353.9, 495.9]]],
  [100, [[348.1, 494.9], [340.9, 497.6], [337.6, 509.4], [338.2, 521.1], [342.9, 532.5], [349.4, 534.1], [355.8, 533.9], [362.5, 531.1], [365.6, 519.8], [365.1, 507.8], [360.4, 496.4], [353.8, 494.7]]],
  [200, [[348.4, 494.6], [341.2, 497.1], [337.4, 509.3], [337.9, 521.4], [342.5, 533], [349.9, 535.2], [355.8, 535], [363.2, 532.2], [366.6, 520.8], [366.1, 507.9], [361.6, 496.6], [354.3, 494.6]]],
  [345, [[349.6, 496.9], [343, 499.2], [340.1, 509.3], [340.4, 521.7], [344.5, 532.4], [349.9, 533.7], [356.1, 533.7], [362.4, 531.6], [365.4, 520.8], [364.9, 508.9], [360.7, 498.3], [355, 496.9]]],
);
/** The corners round which its pairs of white ribs climb, and how far from the corner they run. */
export const SKY_CORNERS = [1, 4, 7, 10], skyRib = (y: number): number => (y < 190 ? 6.5 : y < 262 ? 6.5 - ((y - 190) / 72) * 0.5 : Math.max(3.3, 6 - ((y - 262) / 87.5) * 2.5));

/** Aura: the curved sides, north to south and south to north. */
export const AURA_W: Plan = [[250.1, -1382.1], [246.1, -1377.2], [243.7, -1373.1], [241.1, -1366.7], [239.9, -1360], [240.1, -1352.5], [242.4, -1343.5]], AURA_E: Plan = [[263, -1342.7], [267.1, -1348.5], [269.8, -1354.7], [271.1, -1360.2], [271.4, -1368.2], [270.8, -1372.8], [267.9, -1380.9]];

/** Ten York: the glass ship in the middle, a post at either side of the slot in its bow. */
export const TEN_YORK: Plan = [[-236.1, 623.2], [-234.3, 622], [-233.7, 628], [-235.7, 627.3], [-231.4, 629.5], [-191.1, 632.2], [-189.3, 623.6], [-186.8, 623.4], [-187.8, 615.3], [-190.4, 615.5], [-194.1, 607.8], [-232.5, 620]];
/** Pier 27: the storeys of glass that lie across the tops of the houses. */
export const PIER_W: Plan = [[397.4, 791], [397.7, 804.4], [504, 802.3], [503.7, 789]], PIER_E: Plan = [[502.8, 754.5], [506.2, 767.9], [562.4, 755.1], [569.9, 801.9], [583.1, 799.7], [573, 737.3]];
/** CIBC Square: 81 Bay below and above the middle roof, 141 Bay above and below its own. */
export const CIBC_LOW: Plan = [[151.1, 350.4], [151.1, 352.8], [145.9, 352.8], [145.9, 382.8], [148.1, 384.5], [148.1, 390.3], [145.9, 392], [145.9, 415.4], [186.6, 415.4], [186.4, 392], [184.3, 390.3], [184.3, 384.5], [186.4, 382.8], [186.4, 352.8], [181.2, 352.8], [181.2, 350.4]];
export const CIBC_TOP: Plan = [[154.1, 350.4], [154.1, 355.7], [145.9, 355.7], [145.9, 380], [154.1, 380], [154.1, 385.2], [178.3, 385.2], [178.3, 380], [186.4, 380], [186.4, 355.7], [178.3, 355.7], [178.3, 350.4]];
export const CIBC2_LOW: Plan = [[151.7, 207.2], [151.2, 211.9], [149, 211.7], [148.3, 227.5], [145.3, 241.7], [147.2, 241.8], [146.6, 246.9], [161.8, 247.2], [176.4, 250.8], [177.9, 249], [184, 249.6], [183.8, 252], [200.3, 252.3], [215.1, 255.8], [215.8, 250.8], [218, 250.9], [218.4, 236.2], [221.6, 221.4], [219.3, 221.3], [220.4, 215.8], [205.6, 215.6], [189.1, 211.8], [188.9, 213.9], [182.7, 213.2], [181.6, 210.9], [166, 210.4]];
export const CIBC2_TOP: Plan = [[151.7, 207.2], [151.2, 211.9], [149, 211.7], [148.3, 227.5], [145.3, 241.7], [147.2, 241.8], [146.6, 246.9], [161.8, 247.2], [176.4, 250.8], [177.1, 245.7], [179.3, 246], [179.7, 232], [183.1, 216.2], [180.9, 215.8], [181.6, 210.9], [166, 210.4]];
