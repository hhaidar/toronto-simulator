/** Ball courts: the lines of the game, the hoops and the net, laid into the ground that the map gives a court. For tools/data/yards.ts (downtown and the north) and tools/valley/courts.ts. */
export interface Court { /** x0, z0, x1, z1 */ lines: [number, number, number, number][]; hoops: { x: number; z: number; /** out of the court, away from its middle */ dx: number; dz: number }[]; /** from post to post, tennis only */ net: [number, number, number, number] | null; /** middle, direction of the long side, half the length and half the width of the ground */ x: number; z: number; ux: number; uz: number; a: number; b: number }

/** Its place and direction, from the longest side of its outline. */
function lie(ring: readonly number[]): Pick<Court, 'x' | 'z' | 'ux' | 'uz' | 'a' | 'b'> & { at(u: number, v: number): [number, number] } {
  let best = 0, ux = 1, uz = 0; for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, dx = ring[j]! - ring[i]!, dz = ring[j + 1]! - ring[i + 1]!, l = Math.hypot(dx, dz); if (l > best) { best = l; ux = dx / l; uz = dz / l; } }
  const us: number[] = [], vs: number[] = []; for (let i = 0; i < ring.length; i += 2) { us.push(ring[i]! * ux + ring[i + 1]! * uz); vs.push(ring[i + 1]! * ux - ring[i]! * uz); }
  const cu = (Math.min(...us) + Math.max(...us)) / 2, cv = (Math.min(...vs) + Math.max(...vs)) / 2, U = Math.max(...us) - Math.min(...us), V = Math.max(...vs) - Math.min(...vs), at = (u: number, v: number): [number, number] => [(cu + u) * ux - (cv + v) * uz, (cu + u) * uz + (cv + v) * ux], [x, z] = at(0, 0);
  return { x, z, ux, uz, a: U / 2, b: V / 2, at };
}

/** `whole`: the outline is that of the lines, not of the ground around them. `fits`: is there ground for it at this place? */
export function court(ring: readonly number[], sport: string, whole = false, fits: (x: number, z: number) => boolean = () => true): Court | null {
  const { at, ...o } = lie(ring), { ux, uz } = o, U = o.a * 2, V = o.b * 2, rim = (m: number): number => (whole ? 0 : m); if (![[0, 0], [U * 0.3, V * 0.3], [-U * 0.3, V * 0.3], [U * 0.3, -V * 0.3], [-U * 0.3, -V * 0.3]].every(([u, v]) => fits(...at(u!, v!)))) return null;
  const c: Court = { lines: [], hoops: [], net: null, ...o }, line = (a: number, b: number, d: number, e: number): void => void c.lines.push([...at(a, b), ...at(d, e)]), frame = (a: number, b: number): void => { line(-a, -b, a, -b); line(-a, b, a, b); line(-a, -b, -a, b); line(a, -b, a, b); };
  if (/tennis/.test(sport)) { const a = Math.min(11.885, U / 2 - rim(0.6)), b = Math.min(5.485, V / 2 - rim(0.5)); frame(a, b); for (const w of [-1, 1]) { line(-a, b * 0.75 * w, a, b * 0.75 * w); line(a * 0.539 * w, -b * 0.75, a * 0.539 * w, b * 0.75); } line(-a * 0.539, 0, a * 0.539, 0); c.net = [...at(0, -b - 0.6), ...at(0, b + 0.6)]; }
  else if (/basketball|multi/.test(sport)) { const a = Math.min(14, U / 2 - rim(1)), b = Math.min(7.5, V / 2 - rim(0.4)); frame(a, b); line(0, -b, 0, b); for (let i = 0; i < 20; i++) line(Math.cos(i * 0.31416) * 1.8, Math.sin(i * 0.31416) * 1.8, Math.cos((i + 1) * 0.31416) * 1.8, Math.sin((i + 1) * 0.31416) * 1.8); for (const w of [-1, 1]) { line(w * a, -2.45, w * (a - 5.8), -2.45); line(w * a, 2.45, w * (a - 5.8), 2.45); line(w * (a - 5.8), -2.45, w * (a - 5.8), 2.45); const [x, z] = at(w * (a + 0.35), 0); c.hoops.push({ x, z, dx: ux * w, dz: uz * w }); } }
  else if (/pickleball/.test(sport)) { const n = Math.max(1, Math.floor(U / 8.5)); for (let i = 0; i < n; i++) { const m = ((i + 0.5) / n - 0.5) * U, b = Math.min(6.7, V / 2 - rim(0.4)); for (const w of [-1, 1]) { line(m + 3.05 * w, -b, m + 3.05 * w, b); line(m - 3.05, b * w, m + 3.05, b * w); line(m - 3.05, 2.13 * w, m + 3.05, 2.13 * w); line(m, 2.13 * w, m, b * w); } } }
  return c;
}
