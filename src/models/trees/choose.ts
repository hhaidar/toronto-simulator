/** Which model a surveyed tree gets and how it is stretched. The city and the tools that look for collisions have to agree. */
const rand = (x: number, z: number): number => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

/** @param opts models of the species, `h` their height @returns the model nearest in height, with the stretch sideways and up. */
export function chooseTree<T extends { h: number }>(opts: T[], x: number, z: number, height: number, crown: number): { best: T; sx: number; sy: number; yaw: number } {
  let best = opts[0]!, bd = 1e9; for (const q of opts) { const d = Math.abs(Math.log(height / q.h)) + rand(x + q.h, z) * 0.35; if (d < bd) { bd = d; best = q; } }
  const sy = Math.max(0.35, Math.min(1.7, height / best.h)), sx = Math.max(0.4, Math.min(1.6, sy * 0.6 + 0.4 * (crown / (best.h * 0.32)))); return { best, sx, sy, yaw: rand(x, z) * 6.283 };
}
