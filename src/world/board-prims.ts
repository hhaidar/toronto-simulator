/** The LED boards on the walls of the city as rays find them. Free of engine imports. */
import { PrimKind, primFlags, type PrimList } from '../render/bvh.ts';
import { panelId, type ScreenPanel } from './screens.ts';

/** One quad per board, right and up as somebody in front of it sees them. Boards on landmarks are part of the landmark's own shape. */
export function boardPrims(panels: readonly ScreenPanel[], prims: PrimList): void {
  for (const p of panels) {
    const tx = -Math.cos(p.yaw), tz = Math.sin(p.yaw), W = p.w / 2;
    prims.push(p.x - tx * W, p.y - p.h / 2, p.z - tz * W, tx * p.w, 0, tz * p.w, 0, p.h, 0, primFlags(true, PrimKind.Screen, panelId(p)), 0);
  }
}
