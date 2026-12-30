/**
 * Ground floors without a shop and without a glazed lobby: what stands in which bay. Houses have their front door beside a wide window,
 * backs and sides of buildings get windows, steel doors, roller doors and grilles.
 *
 * It is decided once, here: packed into the wall record for facade.wgsl, and read by the tools that put porches, pipes and paint on walls
 * (tools/data/extras), which can hand back another pattern for a wall (`floors` in extras.json), say bare bays under a large painting or steps before a door.
 */
import { rng } from '../core/geo.ts';
import { WALL_WORDS } from './city.ts';
import { FacadeStyle as S, type BuildingRec } from '../shared/city-types.ts';

export const BAY = { Bare: 0, Window: 1, Door: 2, /** Louvres; on a house the little window of the cellar. */ Grille: 3 } as const;
/** The pattern of a long wall repeats after this many bays; that of a house front after six, which two, three and four windows a house divide well enough. */
export const bayRound = (front: boolean): number => (front ? 6 : 8);
/** How much higher the floor of a house lies when steps lead up to its door, in metres. The same number stands in facade.wgsl. */
export const STOOP = 0.51;

export interface GroundFloor {
  /** Bays along the wall and their width; the storeys above have the same ones, but for glass towers. */ n: number; w: number;
  /** One of BAY for each bay, at most bayRound of them, then from the start again. */ bays: number[];
  /** The side with the front door of a house. */ front: boolean;
  /** Steps lead up to the front door: floor, door and windows lie STOOP higher. */ raised: boolean;
}

/** Glass towers have wide panes down here. */
const glassy = (style: number): boolean => style === S.GlassCurtain || style === S.SteelGridDark || style === S.GoldGlass;
/** Is this ground floor glazed all along its front? Then it is a lobby, and none of this applies. */
export const isLobby = (b: BuildingRec, front: boolean): boolean => front && b.style !== S.Blank && b.style !== S.BrickHouse && b.style !== S.Mechanical && b.groundH > 3.2 && b.hall !== 'church';

/** Share of windows, doors and grilles on the back of each kind of building. */
const BACKS: Record<number, [number, number, number]> = {
  [S.GlassCurtain]: [0.62, 0.08, 0.24], [S.GoldGlass]: [0.7, 0.06, 0.2], [S.SteelGridDark]: [0.7, 0.06, 0.2], [S.GlassCondo]: [0.5, 0.09, 0.17], [S.StoneGrid]: [0.56, 0.08, 0.13], [S.GraniteRed]: [0.5, 0.06, 0.16],
  [S.ConcreteSlab]: [0.55, 0.09, 0.14], [S.BrickVictorian]: [0.54, 0.12, 0.07], [S.BrickWarehouse]: [0.6, 0.11, 0.08], [S.LimestoneClassic]: [0.6, 0.07, 0.08], [S.BrickHouse]: [0.42, 0.1, 0.22], [S.Blank]: [0, 0.1, 0.18], [S.ModernPodium]: [0.55, 0.09, 0.15],
};

/** Null where the wall has no such ground floor: upper parts, lobbies, slivers. `front` = the wall faces a street; walls with shops ask nobody. */
export function groundFloor(b: BuildingRec, edge: number, len: number, front: boolean): GroundFloor | null {
  const own = b.bays?.[edge]; if (own) return readFloor(b, len, own); // (told by the tool that made this house)
  if (b.tier !== 0 || b.y0 >= 1 || len < 1.9 || b.style === S.Mechanical || b.y1 - b.y0 < 2.5 || b.groundH < 2.4 || isLobby(b, front)) return null;
  const n = bayCount(b, len), w = len / n, home = b.style === S.BrickHouse && front, m = Math.min(n, bayRound(home)), R = rng(Math.imul(b.seed + 1, 0x9e3779b1) ^ Math.imul(edge + 1, 7919)), bays = new Array<number>(m).fill(BAY.Bare);
  if (home) { // one door to a house, doors of neighbours side by side
    if (n === 1) bays[0] = len > 1.5 && R() < 0.3 ? BAY.Door : BAY.Window;
    else {
      const alone = len < 9.6 || b.row?.n === 1, unit = alone ? n : Math.max(2, Math.min(4, Math.round(5.4 / w))), units = alone ? 1 : Math.max(1, Math.round(m / unit)), flip = R() < 0.5 ? 1 : 0, middle = alone && n % 2 === 1 && n > 2 && R() < 0.45;
      for (let k = 0; k < units; k++) { const a = Math.floor((k * m) / units), z = Math.floor(((k + 1) * m) / units) - 1; for (let i = a; i <= z; i++) bays[i] = BAY.Window; bays[middle ? (n - 1) / 2 : (k + flip) % 2 ? z : a] = BAY.Door; }
    }
    return { n, w, bays, front: true, raised: false };
  }
  if (b.hall === 'church') { // tall windows all round, the way in is in the middle of each side to the street
    for (let i = 0; i < m; i++) bays[i] = R() < 0.08 ? BAY.Bare : BAY.Window; if (front && len > 4) bays[Math.floor((n - 1) / 2) % m] = BAY.Door; return { n, w, bays, front: false, raised: false };
  }
  const small = b.style === S.Blank && b.y1 < 5.5 && len < 7.6 && len > 2.6; if (small) { bays.fill(BAY.Door); return { n, w, bays, front: false, raised: false }; } // garages
  const [pw, pd, pg] = BACKS[b.style] ?? [0.5, 0.08, 0.1]; let door = -9, plain = 0, grille = 0;
  for (let i = 0; i < m; i++) {
    let r = R(); const long = grille > 0 && glassy(b.style) && grille < 3; // the louvres of a plant room stand side by side
    let k: number = long ? BAY.Grille : r < pw ? BAY.Window : (r -= pw) < pd && i - door > 3 && (w > 1.4 || n === 1) ? BAY.Door : (r -= pd) < pg && r >= 0 ? BAY.Grille : BAY.Bare;
    if (k !== BAY.Window && k !== BAY.Door && plain >= 2 && pw > 0) k = BAY.Window; // no long dead walls
    if (k === BAY.Door) door = i; plain = k === BAY.Bare || k === BAY.Grille ? plain + 1 : 0; grille = k === BAY.Grille ? grille + 1 : 0; bays[i] = k;
  }
  if (door < 0 && len > 9 && m > 2 && R() < 0.75) bays[1 + Math.floor(R() * (m - 2))] = BAY.Door;
  if (b.style === S.BrickHouse) { let first = true; for (let i = 0; i < m; i++) if (bays[i] === BAY.Door) { if (!first) bays[i] = BAY.Window; first = false; } }
  return { n, w, bays, front: false, raised: false };
}

/** Bays along a wall and their width, the same sum as in facade.wgsl. */
const bayCount = (b: BuildingRec, len: number): number => Math.max(1, Math.round(len / (glassy(b.style) ? 2.6 : b.bayW)));
/** The bits of a wall record's last word that belong to the ground floor when bits 0-5 (number of shops) are zero. The top byte is somebody else's. */
const FLOOR = 0xffffc0;
/** Reads such a word back, null where it holds shops or nothing. */
export function readFloor(b: BuildingRec, len: number, word: number): GroundFloor | null {
  if (word & 63 || !(word & FLOOR)) return null; const n = bayCount(b, len), front = (word & 128) !== 0;
  return { n, w: len / n, bays: Array.from({ length: Math.min(n, bayRound(front)) }, (_, i) => (word >>> (8 + 2 * i)) & 3), front, raised: (word & 64) !== 0 };
}
/** The last word of a wall record without shops: number of shops (0) in bits 0-5, 6 raised, 7 front of a house, 8-23 two bits a bay. */
export const packFloor = (g: GroundFloor | null): number => (g ? ((g.raised ? 64 : 0) | (g.front ? 128 : 0) | g.bays.reduce((v, k, i) => v | (k << (8 + 2 * i)), 0)) >>> 0 : 0);

/** Puts what the tools decided about single walls into the records of the running city: [x, z of the wall's start, angle atan2(z, x) of its direction, word]. */
export function applyFloors(walls: ArrayBuffer, floors: readonly (readonly number[])[]): number {
  const f = new Float32Array(walls), u = new Uint32Array(walls), at = new Map<string, number[]>(), key = (x: number, z: number): string => `${Math.round(x * 10)},${Math.round(z * 10)}`; let done = 0;
  for (let i = 0; i < f.length; i += WALL_WORDS) { if (u[i + 7]! & 63 || !(u[i + 7]! & FLOOR)) continue; const k = key(f[i]!, f[i + 1]!), l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  for (const [x, z, a, word] of floors) for (const dx of [0, -0.05, 0.05]) { let hit = false; for (const dz of [0, -0.05, 0.05]) { const i = (at.get(key(x! + dx, z! + dz)) ?? []).find((q) => Math.hypot(f[q]! - x!, f[q + 1]! - z!) < 0.03 && f[q + 2]! * Math.cos(a!) + f[q + 3]! * Math.sin(a!) > 0.9995); if (i !== undefined) { u[i + 7] = ((u[i + 7]! & ~FLOOR) | word!) >>> 0; done++; hit = true; break; } } if (hit) break; }
  return done;
}

/** Where the openings are, in metres along the wall and above its foot; the shader draws them at the same places. */
export interface Opening { u0: number; u1: number; y0: number; y1: number; kind: number; bay: number }
export function openings(b: BuildingRec, g: GroundFloor): Opening[] {
  const F = Math.min(b.groundH, b.y1 - b.y0), rise = g.raised ? STOOP : 0, out: Opening[] = [];
  for (let i = 0; i < g.n; i++) {
    const kind = g.bays[i % g.bays.length]!, a = i * g.w; if (!kind) continue;
    // generous: whatever the shader varies stays inside
    if (kind === BAY.Door) { const wide = !g.front && g.w > 2.9 && F > 2.7, half = Math.min(g.w / 2, wide ? 1.75 : g.front ? 0.62 : 1.0); out.push({ u0: a + g.w / 2 - half, u1: a + g.w / 2 + half, y0: 0, y1: Math.min(F, (wide ? 3.5 : 2.75) + rise), kind, bay: i }); }
    else if (kind === BAY.Grille && b.style === S.BrickHouse) out.push({ u0: a + g.w / 2 - 0.45, u1: a + g.w / 2 + 0.45, y0: 0.2, y1: 0.7, kind, bay: i });
    else out.push({ u0: a + 0.1, u1: a + g.w - 0.1, y0: kind === BAY.Grille && !glassy(b.style) ? 1.7 : 0.3, y1: F - 0.2, kind, bay: i });
  }
  return out;
}
