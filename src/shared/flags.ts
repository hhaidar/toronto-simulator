/**
 * The flags of the city. They all fly by one piece of code (src/world/flags.ts) and one wind: a model only says where a flag hangs and which one it is.
 * On a landmark that is `flag()` of models/landmarks/dress.ts; what flies on the flagpoles of the streets stands in streets.json.
 */
import type { StreetsFile } from './city-types.ts';

/** In the order of the pictures on public/textures/flags.webp, see tools/signs/flags.ts. New ones go to the end. */
export const FLAG_KINDS = [
  'canada', 'toronto', 'ontario', 'quebec', 'nova_scotia', 'new_brunswick', 'manitoba', 'british_columbia', 'prince_edward_island', 'saskatchewan', 'alberta', 'newfoundland',
  'northwest_territories', 'yukon', 'nunavut', 'haudenosaunee', 'metis', 'mississaugas', 'wendat', 'inuit', 'italy', 'france', 'germany', 'japan', 'united_kingdom', 'united_states', 'windsock',
] as const;
export type FlagKind = (typeof FLAG_KINDS)[number];
/** How many times longer than high, where it is not twice. */
export const LONG: Partial<Record<FlagKind, number>> = { quebec: 1.5, new_brunswick: 1.6, british_columbia: 5 / 3, prince_edward_island: 1.5, nunavut: 16 / 9, haudenosaunee: 5 / 3, italy: 1.5, france: 1.5, germany: 5 / 3, japan: 1.5, united_states: 1.9, windsock: 3.6 };
type P3 = [number, number, number];
/** `at` = lower end of the edge at the pole, `h` = height of the cloth (most are twice as long), `up` = the way the pole points if it leans. Metres, in the axes of the model. */
export interface FlagAt { at: P3; h: number; kind: FlagKind; up?: P3 }

const HUNG = new WeakMap<object, FlagAt[]>();
/** Hang a flag on a model; the mesh itself holds no cloth. */
export function hang(model: object, f: FlagAt): void { const l = HUNG.get(model); if (l) l.push(f); else HUNG.set(model, [f]); }
export const flagsOn = (model: object): readonly FlagAt[] => HUNG.get(model) ?? [];

/** Top of the pole beside a helipad (models/props/terrace.ts), and the wind sock on it. */
export const SOCK: P3 = [10.2, 6.8, -10.2];
export const sockOf = (s: number): FlagAt => ({ at: [SOCK[0] * s, SOCK[1] * s - 0.6, SOCK[2] * s], h: 0.6, kind: 'windsock' });

/** The flagpole of the props is this high, and flies a flag of this height. */
const POLE = 10.2, CLOTH = 1.375;
export interface Pole { x: number; z: number; yaw: number; /** Foot, if it does not stand on the ground. */ y?: number; /** Of the size of the prop. */ size: number; /** Null: flies one of its own that we do not have, so it stays bare. */ flag: FlagAt | null }
/** The poles along the streets, on squares and roofs, with what flies on them. Where they stand close together poles and flags are smaller, as in the two groups in front of City Hall; on roofs they are 7 m high. */
export function flagpoles(s: StreetsFile): Pole[] {
  const known = s.flags ?? [], ground = s.furniture.filter((f) => f[0] === 'flagpole').map(([, x, z, yaw]) => ({ x, z, yaw, kind: known.find((q) => q[3] === undefined && Math.hypot(q[0] - x, q[1] - z) < 0.1)?.[2] as FlagKind | undefined, y: undefined as number | undefined }));
  const all = [...ground, ...known.filter((q) => q[3] !== undefined).map(([x, z, kind, y]) => ({ x, z, yaw: 0, kind: kind as FlagKind, y }))];
  return all.map((p, i) => {
    let room = 99; all.forEach((q, k) => { if (k !== i) room = Math.min(room, Math.hypot(q.x - p.x, q.z - p.z)); });
    const size = p.y !== undefined ? 0.69 : room < 2.4 ? 0.76 : room < 5 ? 0.84 : 1, h = room < 2.4 ? 0.76 : room < 5 ? 1.05 : CLOTH, kind = p.kind ?? 'canada';
    return { x: p.x, z: p.z, yaw: p.yaw, y: p.y, size, flag: FLAG_KINDS.includes(kind) ? { at: [0, POLE * size - h - 0.12, 0], h, kind } : null };
  });
}
