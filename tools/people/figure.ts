/** Other figures for people who exist, for the tools: src/world/figures.ts bends the meshes, here the skeleton goes with them. */
import { bend, type Figure } from '../../src/world/figures.ts';
import { type V3, qinv, qrot, sub } from './math.ts';
import { NODES, PARENT, type Rig } from './rig.ts';
import type { Mesh } from './skin.ts';

export type { Figure };
export interface Shaped { rig: Rig; /** a point on skin or clothes with its four joints and weights */ point: (p: V3, joints?: ArrayLike<number>, weights?: ArrayLike<number>, v?: number) => V3; mesh: <T extends Pick<Mesh, 'positions' | 'normals' | 'joints' | 'weights'>>(m: T) => T }

export function reshape(rig: Rig, f: Figure): Shaped {
  const b = bend(Object.fromEntries(NODES.map((n, i) => [n.name, rig.bindPos[i]!])), NODES.slice(1).map((n) => n.name), f), bindPos = NODES.map((n) => b.joints[n.name]!);
  return { rig: { bindPos, bindRot: rig.bindRot, offset: NODES.map((_, i): V3 => (PARENT[i]! < 0 ? [0, 0, 0] : qrot(qinv(rig.bindRot[PARENT[i]!]!), sub(bindPos[i]!, bindPos[PARENT[i]!]!)))) }, point: b.point, mesh: (m) => ({ ...m, ...b.skin(m) }) };
}
