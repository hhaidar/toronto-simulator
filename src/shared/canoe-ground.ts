/**
 * The hill of Canoe Landing Park, heaped up from what was dug out for the towers around it: a path climbs along its back to the red canoe, from where one looks over the
 * expressway to the lake. No imports, so that workers can use it. Course of the path, foot and edges of the hill from OpenStreetMap and Ontario's air photo of 2023; the
 * height beside the plaza follows from the 22 steps that lead up there, how much higher the canoe stands is a guess.
 */
/** The path on the back of the hill: x, z, metres above the pavement around the park. */
export const RIDGE: readonly (readonly [number, number, number])[] = [[-1522, 427, 0], [-1510.6, 459, 1.5], [-1503.4, 481, 3.3], [-1496.6, 504, 4.5], [-1490, 524, 5.3], [-1486.6, 541, 5.4]];
export const HILL_BOX = [-1547, 427, -1467, 552] as const;
/** The two flights of steps on the way across the hill: foot x, z, head x, z, height, half its width. */
export const STAIRS = [[-1470.7, 481.1, -1478.7, 481.2, 3.3, 1.35], [-1524.7, 481.7, -1514.2, 481.6, 3.3, 1.35]] as const;
/** Terrace of the canoe, level with the end of the path, and the ring of stone blocks that holds its southern end: x, z round about, both convex. West, south and east of them the hill falls away. */
export const TERRACE = [[-1492.7, 523.6], [-1487.2, 541.5], [-1478.8, 538.8], [-1484.4, 521]] as const, STONES = [[-1489.3, 539.4], [-1489.1, 543.9], [-1476.5, 540.1], [-1478.4, 536.2]] as const;
const clamp = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t), smooth = (t: number): number => { const v = clamp(t); return v * v * (3 - 2 * v); }, mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** How far inside such a ring a point lies, in metres; below 0 outside. */
const inside = (r: readonly (readonly [number, number])[], x: number, z: number): number => { let d = 99; for (let i = 0; i < r.length; i++) { const [ax, az] = r[i]!, [bx, bz] = r[(i + 1) % r.length]!, dx = bx - ax, dz = bz - az; d = Math.min(d, (dz * (x - ax) - dx * (z - az)) / Math.sqrt(dx * dx + dz * dz)); } return d; };
/** Metres that the park lies above the pavement, 0 outside the hill. */
export function hillHeight(x: number, z: number): number {
  if (x < HILL_BOX[0] || x > HILL_BOX[2] || z < HILL_BOX[1] || z > HILL_BOX[3]) return 0;
  let i = 0; while (i < RIDGE.length - 2 && z > RIDGE[i + 1]![1]) i++; const [ax, az, ay] = RIDGE[i]!, [bx, bz, by] = RIDGE[i + 1]!, t = clamp((z - az) / (bz - az)), rx = ax + (bx - ax) * t, top = ay + (by - ay) * t, flat = 2.6 + 2.6 * smooth((z - 512) / 10);
  // west: down to the path at the foot of the hill. East: the plate with the dog run ends at the planted bank above the playground, further south the lawn falls gently to the playing field
  const foot = z < 481 ? mix(-1539.5, -1526, (z - 426) / 55) : mix(-1526, -1511.5, (z - 481) / 70), plate = smooth((z - 451) / 9) * (1 - smooth((z - 484) / 13));
  const west = flat + 8.2 * smooth((z - 466) / 12) * (1 - smooth((z - 484) / 12)); // the way over the hill stays level up to the steps
  const edge = mix(rx + flat, -1480.8 + (z - 449) * 0.08, plate), end = z < 482 ? mix(-1479.5, -1474.4 + (z - 452.7) * 0.165, smooth((z - 446) / 9)) : mix(-1469.6, -1467.8, clamp((z - 482) / 12));
  let y = top * (x < rx ? 1 - smooth((rx - west - x) / Math.max(5, rx - west - foot)) : 1 - smooth((x - edge) / Math.max(4, end - edge)));
  if (z > 536) y *= 1 - smooth((z - 536) / 15.5);
  if (z > 520 && z < 545 && x > -1494 && x < -1475) y = mix(y, top, Math.max(clamp((inside(TERRACE, x, z) + 0.1) / 0.5), clamp((inside(STONES, x, z) - 0.53) / 0.22))); // level up to the railing
  for (const [x0, z0, x1, z1, h, half] of STAIRS) { const k = (x - x0) / (x1 - x0), off = Math.abs(z - (z0 + z1) / 2); if (k < 0 || k > 1 || off > half + 4) continue; y = mix(Math.max(0, h * k - 0.1), y, smooth((off - half - 1.55) / 2.45)); }
  return y;
}
