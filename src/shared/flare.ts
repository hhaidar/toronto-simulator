/** Where a low road of the Don Valley goes on with fewer lanes, or gets more of them, the narrower of the two widens towards the other on its right-hand side, as a lane does that comes to its end. */
export interface FlareRoad { a: number; b: number; width: number; cls: string }
/** Metres over which it does. */
const FLARE = 52;
/** Metres that a road is wider at its beginning and at its end. `at`: the roads that meet at a node. */
export function flares<R extends FlareRoad>(e: R, at: (node: number) => readonly R[]): [number, number] {
  const more = (n: number): number => { const l = at(n); if (l.length !== 2) return 0; const f = l[0] === e ? l[1]! : l[0]!; return f !== e && f.cls === e.cls && f.width > e.width + 0.3 ? f.width - e.width : 0; }; return [more(e.a), more(e.b)];
}
export const flareReach = (f: readonly [number, number], L: number): number => Math.min(FLARE, L * (f[0] && f[1] ? 0.48 : 0.96));
/** Metres that it is wider s metres from its beginning, L being its length. */
export function widened(f: readonly [number, number], s: number, L: number): number {
  if (!f[0] && !f[1]) return 0; const far = flareReach(f, L), k = (d: number): number => { const t = 1 - Math.max(0, Math.min(1, d / far)); return t * t * (3 - 2 * t); }; return f[0] * k(s) + f[1] * k(L - s);
}
