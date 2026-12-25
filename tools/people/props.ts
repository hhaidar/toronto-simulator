/** The phone that lives in every right hand and only unfolds in phone clips, and where props attach. */
import { N, type Rig, handFrame, palette } from './rig.ts';
import { fromAxes } from './shape.ts';
import type { Mesh } from './skin.ts';
import { handleAxis } from './venue.ts';
import { type Q4, type V3, add, cross, dot, mad, mul, norm, qrot, sub } from './math.ts';
import { helmetFill } from '../../src/models/props/helmet.ts';

const W = 0.0716, H = 0.1476, D = 0.0085;
/** Atlas patch: front on the left half, back on the right half. */
export const PHONE_PATCH = { w: 80, h: 80 };

/** Slab with bevelled long edges: 20 triangles, all on the phone node. Local axes: +y top of the phone, +z out of the screen. */
export function phoneMesh(rig: Rig, patch: { x: number; y: number }, atlas: number, scale: number): Mesh {
  const at = rig.bindPos[N.phone!]!, q = rig.bindRot[N.phone!]!, j = palette(N.phone!), P: number[] = [], NR: number[] = [], U: number[] = [], I: number[] = [];
  const half = PHONE_PATCH.w / 2, uv = (x: number, y: number, back: boolean): [number, number] => [(patch.x + (back ? half : 0) + 1 + (0.5 + (back ? -x : x) / W) * (half - 2)) / atlas, (patch.y + 1 + (0.5 - y / H) * (PHONE_PATCH.h - 2)) / atlas];
  const quad = (c: V3[], n: V3, back: boolean) => { const b = P.length / 3; for (const v of c) { const w = add(at, qrot(q, mul(add(v, [0, 0.022, 0]), scale))); P.push(...w); NR.push(...qrot(q, n)); U.push(...uv(v[0], v[1], back)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const x = W / 2, y = H / 2, z = D / 2, e = 0.0022;
  quad([[-x + e, -y, z], [x - e, -y, z], [x - e, y, z], [-x + e, y, z]], [0, 0, 1], false);
  quad([[x - e, -y, -z], [-x + e, -y, -z], [-x + e, y, -z], [x - e, y, -z]], [0, 0, -1], true);
  for (const s of [1, -1]) {
    const a: V3[] = [[s * (x - e), -y, s * z], [s * x, -y, 0], [s * x, y, 0], [s * (x - e), y, s * z]], b: V3[] = [[s * x, -y, 0], [s * (x - e), -y, -s * z], [s * (x - e), y, -s * z], [s * x, y, 0]];
    quad(a, norm([s, 0, s * 0.5]), true); quad(b, norm([s, 0, -s * 0.5]), true);
  }
  for (const s of [1, -1]) quad(s > 0 ? [[-x + e, y, z], [x - e, y, z], [x - e, y, -z], [-x + e, y, -z]] : [[-x + e, -y, -z], [x - e, -y, -z], [x - e, -y, z], [-x + e, -y, z]], [0, s, 0], true);
  const n = P.length / 3, joints = new Uint8Array(n * 4), weights = new Uint8Array(n * 4); for (let v = 0; v < n; v++) { joints[v * 4] = j; weights[v * 4] = 255; }
  return { positions: Float32Array.from(P), normals: Float32Array.from(NR), uvs: Float32Array.from(U), joints, weights, indices: Uint32Array.from(I) };
}

/** Draws screen and back of an invented phone: a message list on dark glass, plain metal behind. */
export function paintPhone(px: Uint8Array, size: number, x0: number, y0: number, tint: [number, number, number]): void {
  const half = PHONE_PATCH.w / 2, h = PHONE_PATCH.h;
  const put = (x: number, y: number, c: number[]) => { const o = ((y0 + y) * size + x0 + x) * 4; px[o] = c[0]!; px[o + 1] = c[1]!; px[o + 2] = c[2]!; px[o + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < half; x++) {
    const bezel = x < 3 || x > half - 4 || y < 3 || y > h - 4;
    let c = bezel ? [12, 12, 14] : [226, 231, 236];
    if (!bezel) {
      if (y < 12) c = [70, 104, 150]; else if (y > h - 12) c = y > h - 9 && y < h - 6 && x > 7 && x < half - 8 ? [255, 255, 255] : [206, 213, 220];
      else { const row = Math.floor((y - 14) / 10), yy = (y - 14) % 10, mine = row % 3 === 1, len = 14 + ((row * 7) % 11); if (row >= 0 && yy > 0 && yy < 8 && (mine ? x > half - 6 - len && x < half - 6 : x > 5 && x < 5 + len)) c = mine ? [92, 150, 214] : [255, 255, 255]; }
    }
    put(x, y, c);
    const cam = Math.hypot(x - 9, y - 9) < 4.2 || Math.hypot(x - 9, y - 19) < 4.2, plate = x > 3 && x < 16 && y > 3 && y < 25;
    put(half + x, y, cam ? [14, 15, 18] : plate ? tint.map((v) => v * 0.78) : tint);
  }
}

/** Attachment frames in bind space: +Y along a held `handle` (up), -Z towards the front, origin where the hand closes. `glass` is how the right hand holds one in `drink`. */
export function grips(rig: Rig, height: number, handle: V3): Record<string, { pos: V3; rot: Q4 }> {
  const one = (s: 'L' | 'R', up0 = handle) => {
    const h = handFrame(rig.bindPos, s), up: V3 = s === 'R' ? up0 : [-up0[0], up0[1], up0[2]], f = norm(mad(h.y, up, -dot(h.y, up))), z = mul(f, -1);
    return { pos: h.palm, rot: fromAxes(cross(up, z), up, z) };
  };
  const head = rig.bindPos[N.head!]!;
  return { rightHand: one('R'), leftHand: one('L'), glass: one('R', handleAxis(rig)), head: { pos: [0, height, head[2] - 0.01], rot: [0, 0, 0, 1] } };
}
/**
 * Where src/models/props/helmet.ts sits on somebody: rim two fingers above the eyebrows, as central on the skull as the hair allows.
 * Nothing for those whose hair or hat does not fit under it.
 */
export function helmetGrip(points: Float32Array, eyes: number, head: V3): { pos: V3; rot: Q4 } | undefined {
  const y0 = eyes + 0.042, above: V3[] = [];
  for (let i = 0; i < points.length; i += 3) if (points[i + 1]! > y0 - 0.035) above.push([points[i]!, points[i + 1]! - y0, points[i + 2]! - head[2]]);
  for (let d = 0; d < 0.03; d += 0.002) for (const z of [-0.008 + d, -0.008 - d]) if (above.every((p) => helmetFill([p[0], p[1], p[2] - z]) < 0.985)) return { pos: [0, y0, head[2] + z], rot: [0, 0, 0, 1] };
  return undefined;
}
export { sub };
