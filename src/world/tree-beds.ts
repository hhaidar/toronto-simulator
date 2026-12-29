/** Which of the marks on the ground (src/world/ground.ts) are beds around street trees. */
import type { GroundData } from './ground.ts';
import type { TreeBed } from './planting.ts';

const BED = 11;
/** The beds around street trees, read from what the ground is marked with. */
export const bedsOf = (g: Pick<GroundData, 'marks' | 'markCount'>): TreeBed[] => { const f = new Float32Array(g.marks), u = new Uint32Array(g.marks), out: TreeBed[] = []; for (let i = 0; i < g.markCount; i++) { const o = i * 12; if (u[o + 7] !== BED) continue; const dx = f[o + 2]!, dz = f[o + 3]!, l = f[o + 4]! / 2, h = f[o + 5]!, east = Math.abs(dx) > 0.5; out.push({ x: f[o]! + dx * l, z: f[o + 1]! + dz * l, hx: east ? l : h, hz: east ? h : l, seed: f[o + 11]! }); } return out; };
